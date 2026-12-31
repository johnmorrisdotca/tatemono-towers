// Weathering and joints on solid surfaces, and the reflection and rooms seen together in a sheet of glass.
import { Color, type MeshStandardMaterial, type Texture } from "three";
import { HOUR } from "./hour.ts";
import type { Setting } from "./types.ts";

const VARYINGS = `
varying vec3 vAt;
varying vec2 vPane;
flat varying vec3 vCorner;
`;

const NOISE = `
float hashAt(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float noiseAt(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hashAt(i), hashAt(i + vec3(1,0,0)), f.x), mix(hashAt(i + vec3(0,1,0)), hashAt(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hashAt(i + vec3(0,0,1)), hashAt(i + vec3(1,0,1)), f.x), mix(hashAt(i + vec3(0,1,1)), hashAt(i + vec3(1,1,1)), f.x), f.y), f.z); }
// noise that fades to its middle value where it would be finer than a pixel
float fine(vec3 p){ return mix(noiseAt(p), 0.5, clamp(length(fwidth(p)) - 0.4, 0.0, 1.0)); }
// which way a rough surface leans at this point
vec3 bumps(vec3 p){ return mat3(viewMatrix) * (vec3(fine(p), fine(p + 17.0), fine(p + 31.0)) - 0.5); }
`;

const PLACE = `#include <begin_vertex>
{ vec4 at = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  at = instanceMatrix * at;
  vCorner = instanceMatrix[3].xyz;
  vPane = position.xy;
#else
  vCorner = vec3(0.0);
  vPane = vec2(-1.0);
#endif
  vAt = (modelMatrix * at).xyz; }`;

interface Surface {
  windows?: boolean;
  colour?: string;
  rough?: string;
  lean?: string;
  glow?: string;
  last?: string;
  /** What it gives off of itself once the lamps are on. */
  lit?: string;
}

const CONCRETE: Surface = {
  colour: `{
  float blot = fine(vAt * 0.11) - 0.5;
  float grit = fine(vAt * 1.7) - 0.5;
  // rain streaks run down it
  float streak = smoothstep(0.52, 0.85, fine(vec3(vAt.x * 0.8, vAt.y * 0.025, vAt.z * 0.8)));
  // and it was poured in lifts, which shows as a line at each
  float foot = fwidth(vAt.y);
  float line = (1.0 - smoothstep(0.0, max(0.12, foot * 1.2), abs(fract(vAt.y / 6.1 + 0.5) - 0.5) * 6.1)) * min(1.0, 0.5 / max(foot, 0.001));
  float lift = hashAt(vec3(floor(vAt.y / 6.1), 3.0, 7.0)) - 0.5;
  diffuseColor.rgb *= 1.0 + blot * 0.34 + grit * 0.22 + lift * 0.13 - streak * 0.22 - line * 0.28;
}`,
};

// copper gone green: mottled pale and dark, streaked where the rain runs down it, and showing the seams between its sheets
const PATINA: Surface = {
  colour: `{
  float blot = fine(vAt * 0.35) - 0.5;
  float run = smoothstep(0.55, 0.85, fine(vec3(vAt.x * 2.1, vAt.y * 0.11, vAt.z * 2.1)));
  float pale = smoothstep(0.52, 0.86, fine(vec3(vAt.x * 1.2 + 9.0, vAt.y * 0.07, vAt.z * 1.2)));
  float grime = smoothstep(0.64, 0.88, fine(vec3(vAt.x * 1.6 + 3.0, vAt.y * 0.09, vAt.z * 1.6 + 7.0)));
  // the sheets: courses of them, each course stepped along from the one below, the joints never quite straight
  float high = vAt.y / 1.7 + (noiseAt(vAt * 0.6) - 0.5) * 0.22;
  float along = (vAt.x + vAt.z * 0.73) / 1.35 + hashAt(vec3(floor(high), 5.0, 1.0)) + (noiseAt(vAt * 0.8 + 4.0) - 0.5) * 0.16;
  vec2 wide = fwidth(vec2(high, along));
  float seam = max((1.0 - smoothstep(0.0, max(0.012, wide.x), abs(fract(high) - 0.5))) * min(1.0, 0.02 / max(wide.x, 0.001)),
                   (1.0 - smoothstep(0.0, max(0.015, wide.y), abs(fract(along) - 0.5))) * min(1.0, 0.025 / max(wide.y, 0.001)));
  diffuseColor.rgb *= 1.0 + blot * 0.24 - run * 0.14 - seam * 0.2;
  diffuseColor.rgb *= mix(vec3(1.0), vec3(1.22, 1.17, 1.13), pale * 0.75);
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.66, 0.68, 0.71), grime * 0.8);
}`,
};

const METAL: Surface = {
  colour: "diffuseColor.rgb *= 0.95 + 0.1 * fine(vec3(vAt.x * 0.6, vAt.y * 0.09, vAt.z * 0.6));",
  rough: "roughnessFactor = clamp(roughnessFactor + (fine(vec3(vAt.x * 0.9, vAt.y * 0.12, vAt.z * 0.9)) - 0.5) * 0.22, 0.05, 1.0);",
};

// weathered building stone: its colour drifting over many stones in patches and streaks, gritty close to, and each block worn at the edges, pale
// and dusty along its top where it has rounded off, dark in the joint along its foot
const WORN = `
  float ragged = fine(vAt * 1.7 + 11.0) - 0.5;
  float crown = smoothstep(0.58, 0.8, vPane.y + ragged * 0.45);
  float joint = 1.0 - smoothstep(0.02, 0.2, vPane.y + ragged * 0.22);
  float side = min(vPane.x, 1.0 - vPane.x);
  float chip = 1.0 - smoothstep(0.1, 0.34, length(vec2(side * 2.2, min(vPane.y, 1.0 - vPane.y))) + ragged * 0.55);
  float edge = 1.0 - smoothstep(0.0, 0.09, side + ragged * 0.14);
  // a block only a pixel or two high shows none of this
  float near = 1.0 - smoothstep(0.3, 0.8, fwidth(vPane.y));`;
const BLOTCHED = `
  float patches = fine(vAt * 0.06) - 0.5;
  float drift = fine(vAt * 0.017 + 7.0) - 0.5;
  float streak = smoothstep(0.5, 0.82, fine(vec3(vAt.x * 0.3, vAt.y * 0.028, vAt.z * 0.3)));
  diffuseColor.rgb *= 1.0 + patches * 0.24 + drift * 0.18 - streak * 0.14 + (fine(vAt * 2.8) - 0.5) * 0.3 + (fine(vAt * 0.9 + 3.0) - 0.5) * 0.2;
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.88, 0.89, 0.94), smoothstep(0.46, 0.74, fine(vAt * 0.028 + 19.0)));`;
const STONE: Surface = {
  colour: `{${BLOTCHED}
  if (vPane.x >= 0.0) {${WORN}
    diffuseColor.rgb *= mix(vec3(1.0), vec3(1.26, 1.23, 1.17), crown * near);
    diffuseColor.rgb *= 1.0 - (joint * 0.38 + max(chip * 0.2, edge * 0.18)) * near;
  }
}`,
  // the worn top turns up to the sky, and takes the sun as a ledge does
  lean: `if (vPane.x >= 0.0) {${WORN}
  normal = normalize(normal + normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz) * (crown * 0.9 - joint * 0.35) * near);
}`,
};
const DUST: Surface = { colour: `{${BLOTCHED}\n}` };

// white marble gone uneven: each block of its courses a touch warmer or greyer than the next, rain stains running down, and the joints between
const coursed = (joint: number, wide: number): string => `{
  // the courses lean with the tower they are laid in
  float up = vAt.y * 0.9976 - vAt.x * 0.0692;
  float course = up / 0.52;
  float along = atan(vAt.x, vAt.z) * 9.0 + hashAt(vec3(floor(course), 2.0, 5.0));
  float block = hashAt(vec3(floor(course), floor(along), 4.0)) - 0.5;
  float foot = fwidth(course);
  float joint = (1.0 - smoothstep(0.0, max(${wide}, foot), abs(fract(course) - 0.5) * 2.0)) * min(1.0, 0.12 / max(foot, 0.001));
  float stain = smoothstep(0.52, 0.85, fine(vec3(vAt.x * 1.1, vAt.y * 0.09, vAt.z * 1.1)));
  diffuseColor.rgb *= 1.0 + block * 0.16 * min(1.0, 0.4 / max(foot, 0.001)) + (fine(vAt * 0.5) - 0.5) * 0.14 - joint * ${joint} - stain * 0.13;
}`;

const MARBLE: Surface = { colour: coursed(0.12, 0.05) };

// the wall in the back of an open gallery: its joints show clearly, and the pale floor throws light back up on it
const GALLERY_WALL: Surface = { colour: coursed(0.45, 0.14), glow: `totalEmissiveRadiance += diffuseColor.rgb * vec3(0.36, 0.33, 0.28);` };

// dressed marble in level courses two feet high, block beside block, no two quite the same tone
const ASHLAR: Surface = {
  colour: `{
  float course = vAt.y / 0.61;
  float along = (vAt.x + vAt.z) / 1.5 + hashAt(vec3(floor(course), 3.0, 9.0)) * 3.0;
  float foot = fwidth(course);
  float near = min(1.0, 0.45 / max(foot, 0.001));
  float block = hashAt(vec3(floor(course), floor(along), 8.0)) - 0.5;
  float joint = max((1.0 - smoothstep(0.0, max(0.07, foot), 0.5 - abs(fract(course) - 0.5))) * min(1.0, 0.1 / max(foot, 0.001)),
                    (1.0 - smoothstep(0.0, max(0.03, fwidth(along)), 0.5 - abs(fract(along) - 0.5))) * min(1.0, 0.05 / max(fwidth(along), 0.001)));
  float stain = smoothstep(0.5, 0.85, fine(vec3(vAt.x * 0.5, vAt.y * 0.04, vAt.z * 0.5)));
  diffuseColor.rgb *= 1.0 + block * 0.19 * near + (fine(vAt * 0.17) - 0.5) * 0.1 - joint * 0.2 - stain * 0.07;
}`,
};

// the white marble of Agra: blocks a little warmer, greyer or paler than their neighbours, faintly veined
const MAKRANA: Surface = {
  colour: `{
  float course = vAt.y / 0.55;
  float along = (vAt.x + vAt.z) / 1.25 + hashAt(vec3(floor(course), 5.0, 2.0)) * 3.0;
  float foot = max(fwidth(course), fwidth(along));
  float near = 1.0 - smoothstep(0.25, 0.9, foot);
  float tone = hashAt(vec3(floor(course), floor(along), 3.0)) - 0.5;
  float warm = hashAt(vec3(floor(along), floor(course), 11.0)) - 0.5;
  float joint = max(1.0 - smoothstep(0.0, max(0.05, fwidth(course)), 0.5 - abs(fract(course) - 0.5)),
                    1.0 - smoothstep(0.0, max(0.025, fwidth(along)), 0.5 - abs(fract(along) - 0.5))) * near;
  float vein = smoothstep(0.56, 0.8, fine(vec3(vAt.x * 0.7, vAt.y * 1.9, vAt.z * 0.7)));
  diffuseColor.rgb *= 1.0 + tone * 0.17 * near + (fine(vAt * 0.21) - 0.5) * 0.13 - joint * 0.1 - vein * 0.07;
  diffuseColor.rgb *= mix(vec3(1.0), vec3(1.03, 0.99, 0.91), clamp(warm * near + fine(vAt * 0.09 + 5.0) - 0.3, 0.0, 1.0));
}`,
};

// the Colosseum's ledges stand at these heights, and the rain that runs off them leaves the wall below each one darker
const TO_LEDGE = `
  float below = vAt.y < 10.5 ? 10.5 - vAt.y : vAt.y < 22.3 ? 22.3 - vAt.y : vAt.y < 33.9 ? 33.9 - vAt.y : 48.0 - vAt.y;`;
const LEDGE = TO_LEDGE + `
  float stain = (1.0 - smoothstep(0.5, 3.6, below)) * smoothstep(0.36, 0.74, fine(vec3(vAt.x * 0.9, vAt.y * 0.07, vAt.z * 0.9)));`;

// Roman brickwork and its patching: thin courses, each a little its own tone, in soft patches from rose to buff
const BRICK: Surface = {
  colour: `{${LEDGE}
  float course = vAt.y / 0.3;
  float foot = fwidth(course);
  float line = (1.0 - smoothstep(0.0, max(0.12, foot), 0.5 - abs(fract(course) - 0.5))) * min(1.0, 0.18 / max(foot, 0.001));
  float patches = fine(vAt * 0.23) - 0.5;
  float grit = fine(vAt * 1.9) - 0.5;
  float run = fine(vec3(vAt.x * 0.17, vAt.y * 1.6, vAt.z * 0.17)) - 0.5;
  float buff = smoothstep(0.5, 0.78, fine(vec3(vAt.x * 0.11, vAt.y * 0.19, vAt.z * 0.11)));
  diffuseColor.rgb *= 1.0 + patches * 0.2 + grit * 0.18 + run * 0.24 - line * 0.22 - stain * 0.24;
  diffuseColor.rgb *= mix(vec3(1.0), vec3(1.09, 1.11, 1.1), buff);
}`,
};

// travertine: one warm stone, finely pitted in level beds, its blocks parted by thin joints and hardly differing from each other
const TRAVERTINE: Surface = {
  colour: `{${LEDGE}
  float patches = fine(vAt * 0.13) - 0.5;
  float grit = fine(vAt * 2.2) - 0.5;
  float beds = smoothstep(0.66, 0.84, fine(vec3(vAt.x * 0.9, vAt.y * 3.4, vAt.z * 0.9)));
  diffuseColor.rgb *= 1.0 + patches * 0.24 + grit * 0.22 - beds * 0.12 - stain * 0.24;
  if (vPane.x >= 0.0) {
    diffuseColor.rgb *= 0.95 + 0.1 * hashAt(vCorner * 0.73 + 2.0);
    float edge = 1.0 - smoothstep(0.0, max(0.035, fwidth(vPane.x)), min(vPane.x, 1.0 - vPane.x));
    float joint = 1.0 - smoothstep(0.0, max(0.05, fwidth(vPane.y)), min(vPane.y, 1.0 - vPane.y));
    diffuseColor.rgb *= 1.0 - max(edge, joint) * 0.2 * (1.0 - smoothstep(0.3, 0.8, fwidth(vPane.y)));
  }
}`,
};

// Gaudí's stonework: rough courses of small blocks, each its own tone, a shadow under each course
const GAUDI: Surface = {
  colour: `{
  float course = vAt.y / 0.62 + (noiseAt(vAt * 0.9) - 0.5) * 0.3;
  float along = (vAt.x + vAt.z * 0.81) / 0.95 + hashAt(vec3(floor(course), 7.0, 1.0)) * 5.0;
  float foot = fwidth(course);
  float near = 1.0 - smoothstep(0.3, 1.0, foot);
  float block = hashAt(vec3(floor(course), floor(along), 2.0)) - 0.5;
  float joint = (1.0 - smoothstep(0.0, max(0.16, foot), fract(course))) * near;
  float soot = smoothstep(0.5, 0.82, fine(vec3(vAt.x * 0.35, vAt.y * 0.06, vAt.z * 0.35)));
  diffuseColor.rgb *= 1.0 + block * 0.34 * near + (fine(vAt * 1.6) - 0.5) * 0.3 + (fine(vAt * 0.16) - 0.5) * 0.16 - joint * 0.3 - soot * 0.14;
}`,
};

// the Opera House's podium: tall granite panels side by side, each a little its own tone, fine grained
const PANELLED: Surface = {
  colour: `{
  float along = (vAt.x + vAt.z) / 1.25;
  float foot = fwidth(along);
  float near = 1.0 - smoothstep(0.25, 0.8, foot);
  float joint = (1.0 - smoothstep(0.0, max(0.03, foot), 0.5 - abs(fract(along) - 0.5))) * near;
  float panel = hashAt(vec3(floor(along), floor(vAt.y / 4.2), 9.0)) - 0.5;
  diffuseColor.rgb *= 1.0 + panel * 0.13 * near + (fine(vAt * 3.1) - 0.5) * 0.2 + (fine(vAt * 0.11) - 0.5) * 0.1 - joint * 0.28;
}`,
};

// small red bricks in fine courses, pale in the joints, a little uneven from brick to brick
const SMALL_BRICK: Surface = {
  colour: `{
  float course = vAt.y / 0.14;
  float foot = fwidth(course);
  float near = 1.0 - smoothstep(0.25, 0.7, foot);
  float joint = (1.0 - smoothstep(0.0, max(0.1, foot), 0.5 - abs(fract(course) - 0.5))) * near;
  float brick = hashAt(vec3(floor(course), floor((vAt.x + vAt.z) / 0.3 + floor(course) * 0.5), 4.0)) - 0.5;
  diffuseColor.rgb *= 1.0 + brick * 0.24 * near + (fine(vAt * 0.3) - 0.5) * 0.18 + (fine(vAt * 2.0) - 0.5) * 0.12 + joint * 0.3;
}`,
};

const WINDOWS = `
flat varying vec3 vBase;
uniform float glassNight;
uniform float glassLamps;
uniform vec3 glassSun;
uniform vec3 glassLight;
// no floor to sit in above this, so the glass there only mirrors
uniform float glassTop, glassBusy;

float resolved(float span) { return 1.0 - smoothstep(0.22, 0.55, span); }

// A row of fittings, tending to its area coverage as it recedes.
float fittings(float at, float width, float span) {
  float d = abs(fract(at) - 0.5);
  float blur = max(0.002, span * 0.5);
  float cover = 1.0 - smoothstep(width * 0.5 - blur, width * 0.5 + blur, d);
  return mix(width, cover, resolved(span));
}
`;

// Invert the pane's screen derivatives to find its axes in metres. On a continuous
// sheet, use the longer horizontal projection so the grid also works on a round wall.
const FRAME = `
  vec3 wall = normalize(normal * mat3(viewMatrix));
  vec3 eye = normalize((isOrthographic ? vec3(0.0, 0.0, 1.0) : vViewPosition) * mat3(viewMatrix));
  vec3 rightward = abs(wall.x) > abs(wall.z) + 0.0001 ? vec3(0.0, 0.0, -sign(wall.x)) : vec3(sign(wall.z), 0.0, 0.0);
  vec3 across = abs(wall.y) < 0.9999 ? normalize(vec3(wall.z, 0.0, -wall.x)) : vec3(1.0, 0.0, 0.0);
  vec3 upward = cross(wall, across);
  vec2 dx = dFdx(vPane), dy = dFdy(vPane);
  vec3 px = dFdx(vAt), py = dFdy(vAt);
  float det = dx.x * dy.y - dx.y * dy.x;
  bool framed = vPane.x >= 0.0 && abs(det) > 1e-12;
  if (framed) {
    across = normalize((px * dy.y - py * dx.y) * sign(det));
    upward = normalize((py * dx.x - px * dy.x) * sign(det));
  }
  vec3 place = vAt - vBase;
  vec2 grid = vec2(dot(place, rightward) / 1.65, place.y / 4.2);
  vec2 span = fwidth(grid);
  if (framed) span = abs(dx) + abs(dy);
  vec2 pane = framed ? vPane : fract(grid);
  float column = framed ? floor(dot(vCorner, rightward) / 1.65 + 0.5) : floor(grid.x);
  float sill = framed ? vCorner.y : 4.2 * floor(grid.y);
  float level = floor(sill * 4.0 + 0.5);
  float site = hashAt(floor(vBase * 2.0 + 0.5) + 7.0);
  float faceKey = dot(rightward, vec3(3.0, 0.0, 7.0));
  vec3 key = framed ? floor(vCorner * 10.0 + 0.5) : vec3(column, level, faceKey);
  float detail = 1.0 - smoothstep(0.11, 0.42, max(span.x, span.y));
  float floors = 1.0 - smoothstep(0.09, 0.46, span.y);
  float facade = 1.0 - smoothstep(0.55, 0.85, abs(wall.y));
  float facing = clamp(abs(dot(wall, eye)), 0.0, 1.0);
  float lot = hashAt(key + 5.0);
  float late = smoothstep(0.58, 1.0, glassNight);
`;

const REFLECTION = `
  vec2 tilt = fract(lot * vec2(17.0, 31.0)) - 0.5;
  vec2 slope = (tilt * 0.004 + (pane - 0.5) * 0.006) * detail * facade;
  normal = normalize(normal + mat3(viewMatrix) * (across * slope.x + upward * slope.y));
  #ifdef USE_ENVMAP
    // Let the standard environment lookup handle rotation, intensity and filtering.
    // Apply the coating and Fresnel once, after sampling it as a neutral mirror.
    vec3 coating = mix(diffuse, diffuseColor.rgb, framed ? 0.45 * detail : 1.0);
    diffuseColor.rgb = vec3(1.0);
    metalnessFactor = 1.0;
    roughnessFactor = clamp(roughnessFactor, 0.04, 0.105);
  #endif
`;

const OPENING = `
  float blur = max(0.004, 0.85 * span.y);
  float opening = smoothstep(0.07 - blur, 0.07 + blur, pane.y) * (1.0 - smoothstep(0.84 - blur, 0.84 + blur, pane.y));
  float clearPart = mix(0.77, opening, floors);`;

const ROOMS = `${OPENING}
  float roomDetail = 1.0 - smoothstep(0.08, 0.46, max(span.x * 0.25, span.y));
  float transmission = facade * step(sill, glassTop) * (0.32 + 0.68 * smoothstep(0.0, 0.65, facing));
  float tenancy = hashAt(vec3(level, site, 13.0));
  float bay = column + floor(4.0 * fract(tenancy * 11.0));

  // Four bays to an office. Intersect the ray with the first side, slab or back wall.
  vec2 ray = -vec2(dot(eye, across), dot(eye, upward)) / max(facing, 0.035);
  vec2 start = vec2((mod(bay, 4.0) + pane.x) * 1.65, clamp(pane.y - 0.07, 0.0, 0.77) * 4.2);
  vec2 reach = mix(start, vec2(6.6, 3.234) - start, step(vec2(0.0), ray)) / max(abs(ray), vec2(0.0001));
  float depth = min(6.0, min(reach.x, reach.y));
  vec2 hit = start + ray * depth;
  float slab = step(reach.y, depth);
  float ceiling = slab * step(0.0, ray.y);
  float back = step(6.0, depth);
  float shade = (0.016 + 0.012 * back + 0.028 * ceiling - 0.009 * slab) * (1.0 - 0.085 * depth);
  float blind = step(lot, blindShare) * smoothstep(0.94 - lot * 4.8 - blur, 0.94 - lot * 4.8 + blur, pane.y) * detail;
`;

const LAMPS = `
  // Tenants keep different hours. Each office switches on separately.
  vec3 lease = vec3(level, floor(bay / 4.0), site + faceKey + 29.0);
  float litShare = mix(0.13, 0.43, late);
  // whole runs of floors keep the same hours, some dark and some busy, and fewer are in late high up
  float run = hashAt(vec3(floor(sill / 4.2 / 6.0 + site * 9.0), site, 41.0));
  float runs = run < 0.3 ? 0.12 : run > 0.78 ? 2.1 : 0.9;
  float highUp = glassTop < 1e5 ? mix(1.12, 0.55, smoothstep(0.3, 0.95, sill / glassTop)) : 1.0;
  litShare *= runs * highUp * glassBusy;
  float activity = litShare * (0.18 + 1.64 * tenancy);
  float occupied = smoothstep(-0.025, 0.025, activity - hashAt(lease));
  float dimmer = hashAt(lease + 71.0);
  float power = mix(litShare, occupied * (0.28 + 2.16 * dimmer * dimmer), roomDetail);
  float warmth = mix(0.5, hashAt(lease + 47.0), roomDetail);
  float lobby = 1.0 - step(9.0, sill);
  power = mix(power, 1.4, lobby);
  warmth = mix(warmth, 0.85, lobby);
  vec3 bulb = mix(vec3(0.58, 0.80, 1.0), vec3(1.18, 0.65, 0.24), warmth);

  float depthSpan = 4.2 * span.y / max(abs(ray.y), 0.001);
  float rows = fittings(depth / 2.0, 0.19, depthSpan / 2.0)
             * fittings(hit.x / 2.2, 0.65, (1.65 * span.x + abs(ray.x) * depthSpan) / 2.2);
  float light = (0.105 + 0.08 * back + ceiling * (0.11 + 2.3 * rows)) * (1.0 - 0.12 * depth);
  light = mix(light, 0.14, blind);
  // When the fittings merge, keep the pool of light between the office walls.
  float centre = start.x / 6.6 - 0.5;
  float pool = mix(1.0, 1.5 - 6.0 * centre * centre, roomDetail);
  float meanLight = 0.10 + 0.15 * clamp(ray.y, 0.0, 1.0);
  light = mix(meanLight * pool, light, detail);
  outgoingLight += bulb * (glassLamps * power * clearPart * light * transmission
                          * (0.035 + 0.42 * glassNight + 1.15 * late));
`;

const OFFICES = `if (glassLamps > 0.0) {
    ${LAMPS}
  }`;

const glass = (share: number, blind: number, blue = false): Surface => ({
  windows: true,
  lean: FRAME + REFLECTION,
  last: `{
  float blindShare = ${share};
  ${ROOMS}
  float sunward = max(dot(wall, glassSun), 0.0);
  float grazing = (1.0 - facing) * (1.0 - facing);
  float twilight = smoothstep(0.16, 0.55, glassNight);
  #ifdef USE_ENVMAP
    vec3 sky = reflectedLight.indirectSpecular;
    // Bright clouds and grazing reflections show the clear outer surface.
    // a glass that is hardly any colour of its own throws the sky back silver, a little green, not blue
    float hue = max(coating.r, max(coating.g, coating.b));
    float muted = 1.0 - smoothstep(0.16, 0.42, (hue - min(coating.r, min(coating.g, coating.b))) / max(hue, 0.001));
    sky = mix(sky, dot(sky, vec3(0.21, 0.72, 0.07)) * vec3(0.95, 1.04, 0.98), 0.72 * muted);
    vec3 tint = mix(${blue ? "vec3(0.009, 0.055, 0.095) + coating * vec3(0.65, 1.0, 0.94)" : "vec3(0.035, 0.105, 0.14) + 0.95 * coating"}, 0.04 + 1.1 * coating, muted);
    float cloud = smoothstep(0.38, 1.24, min(sky.r, sky.g));
    float horizon = 1.0 - smoothstep(0.0, 0.18, abs(reflect(-eye, wall).y));
    float sunset = horizon * twilight * (1.0 - late) * smoothstep(0.0, 0.25, sky.r - sky.b);
    tint = mix(tint, vec3(0.94), max(max(cloud, 0.55 * sunset), grazing * grazing));
    vec3 mirror = sky * tint * (0.68 + 0.54 * sunward + 0.65 * grazing) + reflectedLight.directSpecular * 0.32;
    mirror *= mix(0.55, 1.0, smoothstep(0.0, 115.0, place.y));
    float peak = max(mirror.r, max(mirror.g, mirror.b));
    outgoingLight = mirror / (1.0 + (0.48 + 1.5 * late) * max(0.0, peak - 0.35));
  #endif
  vec3 sheen = mix(vec3(0.022, 0.044, 0.095), vec3(0.014, 0.024, 0.048), late);
  outgoingLight += sheen * twilight * (0.65 + 0.78 * sunward + 0.9 * grazing);
  float recess = (1.0 - smoothstep(0.0, 0.06, min(pane.x, 1.0 - pane.x))) * detail;
  outgoingLight *= 1.0 - transmission * (0.09 * (1.0 - clearPart) + 0.07 * recess);
  vec3 daylight = vec3(0.12, 0.23, 0.38) + 0.16 * glassLight * sunward;
  float room = mix(0.018, shade, detail);
  room = mix(room, ${blind}, blind);
  outgoingLight += daylight * (room * clearPart * transmission * (1.0 - glassNight));
  // a deep blue face turned from the sky still shows its blue, never a black panel
  ${blue ? "outgoingLight = max(outgoingLight, diffuse * 0.45 * (1.0 - glassNight));" : ""}
  ${OFFICES}
}`,
});
const GLASS = glass(0.16, 0.11);
const FAR: Surface = {
  windows: true,
  last: `if (glassLamps > 0.0) {
  ${FRAME}
  float blindShare = 0.0;
  ${ROOMS}
  ${LAMPS}
}`,
};

// lamps of the building's own, as its night photographs show them
const STRIP: Surface = { ...METAL, lit: "vec3(6.0, 5.1, 5.5)" };
const FLOODED: Surface = { lit: "vec3(0.14, 0.17, 0.23) * (0.5 + fine(vec3(vAt.y * 0.05)))" };
// gilding is lit from below: bright at its foot, and still warm at the top
const GOLD: Surface = { lit: "diffuseColor.rgb * vec3(1.0, 0.8, 0.5) * (0.2 + 0.9 * exp(-max(vAt.y - 8.0, 0.0) * 0.11))" };

// the white floor of the mosque's courtyard is lit almost as bright as day, the terraces round it less, and the roofs least
const COURTYARD: Surface = { lit: "diffuseColor.rgb * vec3(1.0, 0.95, 0.85) * (vAt.y < 21.5 && length(vAt.xz) < 100.0 ? 0.6 : vAt.y < 22.5 && length(vAt.xz) < 175.0 ? 0.34 : 0.14)" };

// a tree crown: leaves in clumps, dark between them, and a ragged edge where the crown turns away
const LEAVES: Surface = {
  colour: `{
  float clump = fine(vAt * 0.42);
  float leaf = fine(vAt * 1.5 + 5.0);
  float twig = fine(vAt * 3.7 + 11.0);
  float facing = abs(dot(normalize(vNormal), normalize(vViewPosition)));
  if (leaf * 0.6 + twig * 0.4 < 0.46 - facing * 0.62) discard;
  float light = clump * 0.35 + leaf * 0.4 + twig * 0.25;
  diffuseColor.rgb *= mix(0.3, 1.55, smoothstep(0.22, 0.78, light));
  diffuseColor.rgb *= mix(vec3(0.92, 0.98, 1.06), vec3(1.16, 1.04, 0.76), fine(vAt * 0.13 + 3.0));
}`,
  lean: "normal = normalize(normal * 0.3 + mat3(viewMatrix) * vec3(0.0, 0.42, 0.0) + bumps(vAt * 0.7) * 1.7 + bumps(vAt * 2.3) * 1.2);",
};

// bare rock: beds of it, cracks down it, and lichen in patches
const ROCK: Surface = {
  colour: `{
  float bed = fine(vec3(vAt.x * 0.05, vAt.y * 0.42 + fine(vAt * 0.09) * 3.0, vAt.z * 0.05));
  float crack = 1.0 - smoothstep(0.0, 0.07, abs(fine(vec3(vAt.x * 0.34, vAt.y * 0.09, vAt.z * 0.34)) - 0.5));
  float grit = fine(vAt * 1.6) * 0.6 + fine(vAt * 4.1) * 0.4 - 0.5;
  diffuseColor.rgb *= 1.0 + (bed - 0.5) * 0.5 + grit * 0.42 - crack * 0.24;
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.86, 0.94, 0.74), smoothstep(0.55, 0.8, fine(vAt * 0.11 + 23.0)));
}`,
  lean: "normal = normalize(normal * 0.62 + bumps(vec3(vAt.x * 0.3, vAt.y * 0.5, vAt.z * 0.3)) * 1.1 + bumps(vAt * 1.3) * 0.8);",
};

// open water: small waves, darker looking down into it and paler where it mirrors the sky
const WATER: Surface = {
  colour: `{
  float facing = abs(dot(normalize(vNormal), normalize(vViewPosition)));
  diffuseColor.rgb *= 0.62 + (fine(vAt * 0.05) - 0.5) * 0.3;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.56, 0.64), pow(1.0 - facing, 3.0) * 0.8);
}`,
  rough: "roughnessFactor = 0.16;",
  lean: "normal = normalize(normal + bumps(vec3(vAt.x * 0.35, 0.0, vAt.z * 0.35)) * 0.16 + bumps(vec3(vAt.x * 1.4, 0.0, vAt.z * 1.4)) * 0.1);",
};

// falling water broken into spray: soft, torn into shreds, with no faces of its own
const spray = (torn: number): Surface => ({
  colour: `{
  vec3 fall = vec3(vAt.x, vAt.y * 0.45, vAt.z * 0.45);
  float puff = noiseAt(fall * 0.16) * 0.4 + noiseAt(fall * 0.42 + 5.0) * 0.32 + noiseAt(fall * 1.15 + 9.0) * 0.28;
  float facing = abs(dot(normalize(vNormal), normalize(vViewPosition)));
  if (puff + facing * 0.12 < ${torn.toFixed(2)}) discard;
  diffuseColor.rgb = vec3(mix(0.66, 1.0, smoothstep(0.3, 0.68, puff))) * vec3(0.95, 0.98, 1.0);
}`,
  lean: "normal = normalize(normal * 0.12 + mat3(viewMatrix) * vec3(0.0, 0.7, 0.0) + bumps(vAt * 0.3) * 0.9 + bumps(vAt * 0.9) * 0.5);",
});
const FALLS = spray(0.2);
const SPRAY = spray(0.56);

// every dam names its materials alike: its own name, then what the part is
const DAM: Readonly<Record<string, Surface>> = {
  Glass: GLASS, Lamp: STRIP, Face: CONCRETE, Pier: CONCRETE,
  Leaves: LEAVES, Wood: LEAVES, Brush: LEAVES, Scrub: LEAVES, Shade: LEAVES, Pine: LEAVES, Fir: LEAVES, Forest: LEAVES,
  Rock: ROCK, Gneiss: ROCK, Granite: ROCK, Cleft: ROCK, Riprap: ROCK, Basalt: ROCK, Ledge: ROCK, Shelf: ROCK, Grass: DUST, Moss: DUST, Sand: DUST, Gravel: DUST, Garden: LEAVES,
  Lake: WATER, River: WATER, Water: WATER, Ripple: WATER, Jet: FALLS, Mist: SPRAY, Foam: SPRAY,
};
const SURFACES: Readonly<Record<string, Surface>> = {
  lamps: STRIP,
  // its panes are too small for rooms behind them: some simply stay lit
  chryslerGlass: { lit: "vec3(1.0, 0.64, 0.28) * step(0.46, hashAt(floor(vec3((vAt.x + vAt.z) / 2.4, vAt.y / 3.4, (vAt.x - vAt.z) / 7.0)))) * (0.25 + 0.85 * hashAt(floor(vAt * 0.4)))" },
  spireFar: FLOODED,
  gilt: GOLD,
  pyramid: STONE,
  pyramidDark: STONE,
  pyramidPale: DUST,
  pyramidDust: DUST,
  pyramidJoint: DUST,
  marble: MARBLE,
  marbleShade: MARBLE,
  marbleColumn: MARBLE,
  marbleWall: GALLERY_WALL,
  obelisk: ASHLAR,
  operaGranite: PANELLED,
  operaQuay: PANELLED,
  basilBrick: SMALL_BRICK,
  basilTent: SMALL_BRICK,
  hagiaBrick: SMALL_BRICK,
  hagiaPink: DUST,
  hagiaRed: DUST,
  hagiaStone: DUST,
  parthenonWall: ASHLAR,
  castilloStone: DUST,
  castilloPale: DUST,
  castilloTemple: DUST,
  castilloRubble: DUST,
  parthenonRock: DUST,
  parthenonEarth: DUST,
  gaudiOld: GAUDI,
  gaudiStone: GAUDI,
  gaudiPale: GAUDI,
  travertine: TRAVERTINE,
  travertineShade: TRAVERTINE,
  romanBrick: BRICK,
  romanBrickDark: BRICK,
  tufa: DUST,
  tajMarble: MAKRANA,
  tajShade: MAKRANA,
  obeliskBand: ASHLAR,
  obeliskLower: ASHLAR,
  copper: PATINA,
  copperDark: PATINA,
  letter: PATINA,
  concrete: CONCRETE,
  concreteWarm: CONCRETE,
  steel: METAL,
  aluminium: METAL,
  stainless: METAL,
  louvre: METAL,
  glass: GLASS,
  glassLit: GLASS,
  glassRuby: GLASS,
  glassDusk: GLASS,
  glassSilver: GLASS,
  shardBlue: GLASS,
  shardSky: GLASS,
  shardSlate: GLASS,
  shardMist: GLASS,
  glassBlue: glass(0.16, 0.11, true),
  glassGreen: GLASS,
  glassBronze: GLASS,
  glassAmber: GLASS,
  glassJade: GLASS,
  glassDeck: glass(0.04, 0.05),
  glassPale: glass(0.03, 0.12),
  glassDeep: glass(0.03, 0.06, true),
  glassSpire: { ...glass(0.03, 0.06, true), lit: FLOODED.lit! },
  glassSmoke: glass(0.05, 0.07),
  glassSlate: glass(0.001, 0.05),
  glassTeal: glass(0.001, 0.05),
  glassPearl: glass(0.001, 0.05),
  glassSage: glass(0.001, 0.05),
  glassCyan: glass(0.001, 0.05),
  glassAzure: glass(0.001, 0.05, true),
  mbsGlass: glass(0.09, 0.08),
  mbsGlassDark: glass(0.06, 0.07),
  cgyGlass: GLASS,
  hogwartsGlass: { lit: "vec3(1.0, 0.55, 0.18) * step(0.3, hashAt(floor(vec3((vAt.x + vAt.z) / 3.2, vAt.y / 4.6, (vAt.x - vAt.z) / 3.2)))) * (0.55 + 0.6 * hashAt(floor(vAt * 0.3)))" },
  hogwartsGlassBlue: { lit: "vec3(0.95, 0.6, 0.28) * step(0.2, hashAt(floor(vec3((vAt.x + vAt.z) / 3.2, vAt.y / 4.6, (vAt.x - vAt.z) / 3.2)))) * (0.55 + 0.6 * hashAt(floor(vAt * 0.3)))" },
  hogwartsGlassWine: { lit: "vec3(1.0, 0.34, 0.16) * step(0.1, hashAt(floor(vec3((vAt.x + vAt.z) / 3.2, vAt.y / 4.6, (vAt.x - vAt.z) / 3.2)))) * (0.55 + 0.6 * hashAt(floor(vAt * 0.3)))" },
  lvpGlass: GLASS,
  baradDurGlass: GLASS,
  baradDurEmber: { lit: "vec3(1.05, 0.27, 0.05)" },
  baradDurFire: { lit: "vec3(1.7, 0.95, 0.32)" },
  theIllinoisGlass: GLASS,
  theIllinoisPearlGlass: GLASS,
  theIllinoisSmokeGlass: GLASS,
  jeddahTowerGlass: GLASS,
  jeddahTowerSky: GLASS,
  jeddahTowerBay: GLASS,
  jeddahTowerSpandrel: GLASS,
  chicagoSpireGlass: GLASS,
  chicagoSpireSkyGlass: GLASS,
  chicagoSpireSilverGlass: GLASS,
  chicagoSpireLobbyGlass: GLASS,
  avengersTowerGlass: GLASS,
  avengersTowerSkyGlass: GLASS,
  avengersTowerLobbyGlass: GLASS,
  avengersTowerSpandrel: GLASS,
  skyTowerAucklandGlass: GLASS,
  skyTowerAucklandBelt: GLASS,
  skyTowerAucklandLift: GLASS,
  ryugyongHotelGlass: GLASS,
  ryugyongHotelBlue: GLASS,
  ryugyongHotelSky: GLASS,
  ryugyongHotelShade: GLASS,
  tatlinsTowerGlass: GLASS,
  tatlinsTowerSkyGlass: GLASS,
  tatlinsTowerSmokeGlass: GLASS,
  emeraldCityGlass: GLASS,
  emeraldCitySkyGlass: GLASS,
  cathedralOfBrasiliaClerestory: GLASS,
  kuwaitTowersGlass: GLASS,
  kuwaitTowersSkyGlass: GLASS,
  skyMileTowerGlass: GLASS,
  skyMileTowerSkyGlass: GLASS,
  skyMileTowerBayGlass: GLASS,
  skyMileTowerAtriumGlass: GLASS,
  greatMosqueOfMeccaMarble: COURTYARD,
  greatMosqueOfMeccaTile: COURTYARD,
  greatMosqueOfMeccaIvory: COURTYARD,
  greatMosqueOfMeccaLamp: STRIP,
};

const surfaceOf = (name: string): Surface | undefined => SURFACES[name] ?? DAM[/Dam([A-Z][a-z]+)$/.exec(name)?.[1] ?? ""];

export function hasWindows(name: string): boolean {
  if (name === "glassSpire") return false;
  return name === "chryslerGlass" || surfaceOf(name)?.windows === true ||
    (name.startsWith("far") && !name.endsWith("Line") && !["farLimestone", "farStone", "farBrown", "farSandstone"].includes(name));
}

export interface WindowLight {
  picture: { value: Texture | null };
  strength: { value: number };
  height: { value: number };
  top: { value: number };
  /** A tower full of glass: its floodlights go down while a picture plays, except above the windows. */
  tall?: boolean;
  boxes?: boolean;
  sheets?: boolean;
}

const PICTURE_VERTEX = `
varying vec3 vLocal;
flat varying vec3 vMiddle;
flat varying float vRise, vSheet;
`;

const PICTURE_PLACE = `
  vLocal = at.xyz;
  vSheet = 0.0;
  #ifdef USE_INSTANCING
    vMiddle = (instanceMatrix * vec4(0.5, 0.5, 0.0, 1.0)).xyz;
    vRise = instanceMatrix[1].y;
    #ifdef WINDOW_SHEETS
      vSheet = windowSheet;
    #endif
  #elif defined(WINDOW_BOXES)
    vMiddle = windowCentre.xyz;
    vRise = windowCentre.w;
  #else
    vMiddle = vec3(0.0);
    vRise = 0.0;
  #endif
`;

const PICTURE = `${PICTURE_VERTEX}
uniform sampler2D windowPicture;
uniform float windowHeight, windowTop, windowStrength;

vec2 windowUV(vec3 p) {
  return vec2(fract(atan(p.x, p.z) / 6.2831853), clamp(p.y / windowHeight, 0.0, 1.0));
}

vec3 windowTap(vec2 p, float lod) {
  return textureLod(windowPicture, vec2(fract(p.x), clamp(p.y, 0.0, 1.0)), lod).rgb;
}

// Average adjacent texels before sampling a wide footprint. This also works
// with a live texture that has only level zero and uses nearest filtering.
vec3 windowPair(vec2 p, vec2 size, vec2 width, float lod) {
  vec2 wide = step(vec2(4.0), width);
  vec2 edge = mix(p, floor(p * size) / size, wide);
  vec2 halfTexel = 0.5 * wide / size;
  return 0.25 * (windowTap(edge - halfTexel, lod) + windowTap(edge + halfTexel, lod)
    + windowTap(edge + vec2(halfTexel.x, -halfTexel.y), lod)
    + windowTap(edge + vec2(-halfTexel.x, halfTexel.y), lod));
}

vec3 windowColour(vec2 pitch, float top, bool small) {
  // Work in the building's own metres even when the whole group turns or moves.
  vec3 dx = dFdx(vLocal), dy = dFdy(vLocal);
  vec3 face = normalize(cross(dx, dy));
  vec3 side = abs(face.x) > abs(face.z) + 0.0001 ? vec3(0,0,1) : vec3(1,0,0);
  vec2 grid = vec2(small ? vLocal.x + vLocal.z : dot(vLocal, side), vLocal.y) / pitch;
  vec2 span = fwidth(grid);
  vec3 centre = vLocal;
  vec2 shift = (0.5 - fract(grid)) * pitch;
  centre += side * shift.x;
  centre.y += shift.y;
  vec3 other = vec3(side.z, 0.0, side.x);
  if (small) other -= side;
  if (abs(dot(face, other)) > 0.001) centre -= other * dot(face, centre - vLocal) / dot(face, other);
  // A broad sheet in the light mesh stands in for many panes.
  bool framed = vPane.x >= 0.0 && vSheet == 0.0;
  bool box = vPane.x < 0.0 && vRise > 0.0;
  if (framed || box) centre = vMiddle;
  vec2 pane = framed ? vPane : fract(grid);
  vec2 framedSpan = fwidth(vPane);
  if (framed) span = framedSpan;
  float sill = framed || box ? vMiddle.y - 0.5 * vRise : floor(grid.y) * pitch.y;
  if (box) {
    pane = vec2(0.5, (vLocal.y - sill) / vRise);
    span = vec2(0.0, (abs(dx.y) + abs(dy.y)) / vRise);
  }
  vec2 uv = windowUV(centre);
  vec3 colour = textureLod(windowPicture, uv, 0.0).rgb;
  float tiny = smoothstep(0.45, 1.0, max(span.x, span.y));
  if (tiny > 0.0) {
    // Differentiate the unbroken angle, never the jump from 1 back to 0.
    vec2 tangent = vec2(vLocal.z, -vLocal.x) / max(0.001, 6.2831853 * dot(vLocal.xz, vLocal.xz));
    vec2 footprint = vec2(dot(abs(tangent), abs(dx.xz) + abs(dy.xz)), (abs(dx.y) + abs(dy.y)) / windowHeight);
    vec2 size = vec2(textureSize(windowPicture, 0));
    vec2 width = footprint * size;
    float lod = log2(max(1.0, max(width.x, width.y) * 0.25));
    vec3 sum = vec3(0.0);
    vec2 at = windowUV(vLocal);
    for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++) {
      vec2 p = at + (vec2(i,j) - 1.5) * footprint * 0.25;
      sum += lod > 0.0 ? windowPair(p, size, width, lod) : windowTap(p, lod);
    }
    colour = mix(colour, sum / 16.0, tiny);
  }
  float detail = 1.0 - smoothstep(0.11, 0.42, max(span.x, span.y));
  float floors = 1.0 - smoothstep(0.09, 0.46, span.y);
  vec2 edge = smoothstep(vec2(0.0), vec2(0.09) + span * 0.5, min(pane, 1.0 - pane));
  ${OPENING}
  float mask = small ? mix(0.81, edge.x * edge.y, detail) : clearPart * mix(0.89, edge.x, detail);
  return colour * mask * step(sill, top) * windowStrength * mix(0.045, 2.4, glassNight);
}
`;

const PANE_LIGHT = `
  outgoingLight += windowColour(vec2(1.65, 4.2), windowTop, false) * facade;
`;

const DIMMED = "mix(.1, 1., smoothstep(windowTop, windowTop + 12., vAt.y))";

const SMALL_LIGHT = `outgoingLight += windowColour(vec2(2.4, 3.4), windowHeight, true);`;

const OWN_UNIFORMS = `
uniform float lampsOn, lampNight, lampHeight;
uniform vec3 lampColour;
`;

const CROWN = `
  float above = vAt.y - crownFrom;
  float blur = max(.3, .55 * fwidth(vAt.y));
  float start = smoothstep(-blur, blur, above);
  float fullWash = 1. - smoothstep(0., .5, crownFrom / lampHeight);
  float level = clamp(above / max(1., lampHeight - crownFrom), 0., 1.);
  float storey = vAt.y / 4.2;
  float line = mix(smoothstep(.15, .38, abs(fract(storey) - .5)), .47, smoothstep(.12, .62, fwidth(storey)));
  float relief = .16 + 1.62 * tone + .43 * max(0., -face.y);
  float direction = .45 + .55 * abs(dot(face, vec3(.54, -.31, .78)));
  float pool = .68 + .88 * exp(-max(above, 0.) * .035) + .41 * line;
  float wash = .34 + .12 * rise + .4 * exp(-rise * 4.5) + .24 * smoothstep(.85, 1., rise) + .46 * max(0., -face.y);
  float violet = smoothstep(.16, .32, lampColour.r - lampColour.g) * smoothstep(.28, .5, lampColour.b - lampColour.r);
  float finial = violet * smoothstep(.58, .76, level);
  vec3 tint = mix(lampColour, vec3(1., .46, .056), finial);
  // a red shaft turns violet as it climbs
  if (lampColour.r - lampColour.g > .8) tint = mix(lampColour, vec3(.32, .07, 1.), smoothstep(.2, .72, rise));
  outgoingLight += lampsOn * tint * direction * start * mix(pool * relief, wash * max(relief, .75), fullWash) * (1. + .9 * finial);
`;

// Grazing light reaches the underside of a ledge and leaves its top in shade.
const FLOOD = `
  float outward = dot(face.xz, vAt.xz) / max(1., length(vAt.xz));
  float ledge = max(0., -face.y);
  float skyward = max(0., face.y);
  float aim = .29 + .83 * smoothstep(-.25, .96, outward) + 1.27 * ledge;
  float spread = clamp(lampHeight * .19, 5., 24.);
  float beam = fine(vAt * vec3(1., .26, 1.) / spread);
  float pools = .62 + .76 * smoothstep(.16, .86, beam);
  float intensity = max(lampColour.r, max(lampColour.g, lampColour.b));
  float reach = mix(.105, .52, smoothstep(.18, .85, intensity));
  float falloff = .33 * intensity + 1.22 * exp(-rise / reach);
  float steel = smoothstep(.37, .76, metalness);
  float reflection = pow(abs(dot(face, normalize(vec3(.68, -.19, .71)))), 9.);
  float sheen = .19 + 1.86 * reflection + .84 * ledge;
  vec3 stone = mix(pigment, vec3(tone), .26);
  float direct = aim * pools * falloff * (1. - .76 * skyward);
  vec3 flood = stone * lampColour * mix(direct, sheen * (.79 + .42 * beam), steel);
`;

const ARCADE = `
  ${TO_LEDGE}
  float detail = 1. - smoothstep(1., 5., fwidth(vAt.y));
  float band = mix(.1, 1. - smoothstep(.1, 2.2, abs(below)), detail);
  float vault = (1. - smoothstep(.8, 1., outward)) * (1. - skyward);
  float recess = 1. - smoothstep(.18, .46, tone);
  float gallery = (1. - smoothstep(32., 34., vAt.y)) * mix(.76, smoothstep(.45, 4., 11. - below), detail);
  flood *= .68 + .69 * band;
  flood += vec3(1., .39, .085) * gallery * (.05 + .43 * recess + 1.6 * vault + .84 * ledge)
    * (.35 + beam) * smoothstep(.012, .13, tone);
`;

const LATTICE = `
  vec3 tint = lampColour;
  float power = .78 + .31 * rise;
  if (lampColour.b > lampColour.r && lampColour.g < .35) {
    float purple = .5 + .5 * cos(18. * rise + .34);
    tint = mix(tint, vec3(.95, .15, 1.), max(.52 * purple, smoothstep(.79, .94, rise)));
    float decks = smoothstep(.48, .57, rise) * (1. - smoothstep(.71, .82, rise));
    power *= 1. - .83 * decks;
  } else if (lampColour.r > .8 && lampColour.b > .24 && lampColour.g < .23) {
    float phase = 6.283 * (.15 - 2.62 * rise + .18 * (vAt.x + vAt.z) / lampHeight);
    vec3 spectrum = .5 + .5 * cos(phase + vec3(0., -2.094, 2.094));
    tint = mix(.09 + spectrum * spectrum, vec3(1., .97, .86), smoothstep(.75, .79, rise));
  }
  float beam = .66 + .79 * fine(vAt * vec3(.038, .022, .038));
  float relief = .27 + .92 * sqrt(max(0., tone)) + .29 * max(0., -face.y);
  outgoingLight += lampsOn * smoothstep(.2, .8, lampNight) * tint * beam * power * relief;
`;

/**
 * Gives a material the detail its name calls for, if any. `top` is the height of the highest floor, in metres above the ground: glass higher than it
 * has no rooms behind it. `own` is how the landmark the material belongs to is lit after dark, and how tall it is.
 */
export function dress(material: MeshStandardMaterial, name: string, top = 1e6, own?: { setting: Setting; height: number }, windows?: WindowLight): void {
  const light = own?.setting.light ?? "offices";
  const surface = surfaceOf(name) ?? (name.startsWith("far") ? FAR : light === "offices" ? undefined : {});
  if (!surface) return;
  const glass = hasWindows(name);
  const washed = own && (light === "flood" || (light === "crown" && (own.setting.from ?? own.height * 0.9) < own.height / 2));
  const dimmed = (): boolean => Boolean(washed && windows?.tall && windows.picture.value);
  material.onBeforeCompile = (shader) => {
    const picture = glass && windows?.picture.value ? windows : undefined;
    let base = surface.windows ? "flat varying vec3 vBase;" : "";
    let place = surface.windows ? `${PLACE}\nvBase = modelMatrix[3].xyz;\nvCorner = mat3(modelMatrix) * vCorner;` : PLACE;
    if (picture) {
      if (picture.boxes) base += "\n#define WINDOW_BOXES\nattribute vec4 windowCentre;\n";
      if (picture.sheets) base += "\n#define WINDOW_SHEETS\nattribute float windowSheet;\n";
      base += PICTURE_VERTEX;
      place = place.replace("vAt =", `${PICTURE_PLACE}  vAt =`);
      shader.uniforms.windowPicture = picture.picture;
      shader.uniforms.windowHeight = picture.height;
      shader.uniforms.windowTop = picture.top;
      shader.uniforms.windowStrength = picture.strength;
      shader.uniforms.glassNight = HOUR.night;
    }
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\n${VARYINGS}${base}`).replace("#include <begin_vertex>", place);
    if (surface.windows) {
      shader.uniforms.glassNight = HOUR.night;
      // nobody works late in a floodlit monument
      shader.uniforms.glassLamps = light === "flood" ? { value: 0 } : HOUR.lamps;
      shader.uniforms.glassSun = HOUR.sun;
      shader.uniforms.glassLight = HOUR.light;
      shader.uniforms.glassTop = { value: top };
      shader.uniforms.glassBusy = { value: own?.setting.offices ?? 1 };
    }
    if (surface.lit) shader.uniforms.glassLamps = HOUR.lamps;
    let added = "";
    let shine = surface.lit ? `\noutgoingLight += glassLamps * ${surface.lit};` : "";
    let last = name.startsWith("far") && !glass && windows?.picture.value ? "" : surface.last ?? "";
    if (picture) {
      if (surface === FAR) last = `{${FRAME}${PANE_LIGHT}}`;
      else if (surface.windows) last = last.replace(OFFICES, PANE_LIGHT);
      else shine = SMALL_LIGHT;
      added = (surface.windows ? "" : "uniform float glassNight;\n") + PICTURE;
    }
    if (own && light !== "offices") {
      shader.uniforms.lampsOn = HOUR.lamps;
      shader.uniforms.lampNight = HOUR.night;
      shader.uniforms.lampColour = { value: new Color(own.setting.lamp) };
      shader.uniforms.lampHeight = { value: Math.max(1, own.height) };
      added += OWN_UNIFORMS;
      // The mirror pass can replace the glass colour with white.
      shine += `\nif (lampsOn > 0.) {
        vec3 pigment = ${surface.windows ? "diffuse" : "diffuseColor.rgb"};
        float tone = max(0., dot(pigment, vec3(.21, .72, .07)));
        vec3 face = normalize(normal * mat3(viewMatrix));
        float rise = clamp(vAt.y / lampHeight, 0., 1.);
      `;
      if (light === "crown") {
        shader.uniforms.crownFrom = { value: own.setting.from ?? own.height * 0.9 };
        added += "uniform float crownFrom;\n";
        shine += CROWN;
      } else if (light === "flood") {
        shine += FLOOD;
        if (surface === TRAVERTINE || surface === BRICK) shine += ARCADE;
        shine += "outgoingLight += lampsOn * smoothstep(.2, .8, lampNight) * flood;";
      } else shine += LATTICE;
      shine += "\n}";
      if (dimmed()) {
        shader.uniforms.windowTop = windows!.top;
        if (!picture) added += "uniform float windowTop;\n";
        shine = shine.replace("outgoingLight += lampsOn", `outgoingLight += ${DIMMED} * lampsOn`);
      }
    }
    const lit = !surface.windows && surface.lit ? "uniform float glassLamps;" : "";
    let fragment = shader.fragmentShader.replace("#include <common>", `#include <common>\n${VARYINGS}${NOISE}${surface.windows ? WINDOWS : lit}${added}`);
    if (surface.colour) fragment = fragment.replace("#include <color_fragment>", `#include <color_fragment>\n${surface.colour}`);
    if (surface.rough) fragment = fragment.replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\n${surface.rough}`);
    if (surface.lean) fragment = fragment.replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${surface.lean}`);
    if (surface.glow) fragment = fragment.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${surface.glow}`);
    last += shine;
    if (last) fragment = fragment.replace("#include <opaque_fragment>", `${last}\n#include <opaque_fragment>`);
    shader.fragmentShader = fragment;
  };
  const key = light === "offices" ? name : `${name}+${light}`;
  material.customProgramCacheKey = () => windows?.picture.value ? `${key}+picture${dimmed() ? "+dimmed" : ""}${windows.boxes ? "+boxes" : ""}${windows.sheets ? "+sheets" : ""}` : key;
}
