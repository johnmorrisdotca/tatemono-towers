// What a flat colour cannot say: the streaks and pour lines of concrete, the uneven shine of metal, and the dim rooms behind a pane of glass.
import type { MeshStandardMaterial } from "three";

const NOISE = `
varying vec3 vAt;
varying vec2 vPane;
varying vec3 vCorner;
float hashAt(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float noiseAt(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hashAt(i), hashAt(i + vec3(1,0,0)), f.x), mix(hashAt(i + vec3(0,1,0)), hashAt(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hashAt(i + vec3(0,0,1)), hashAt(i + vec3(1,0,1)), f.x), mix(hashAt(i + vec3(0,1,1)), hashAt(i + vec3(1,1,1)), f.x), f.y), f.z); }
// noise that fades to its middle value where it would be finer than a pixel
float fine(vec3 p){ return mix(noiseAt(p), 0.5, clamp(length(fwidth(p)) - 0.4, 0.0, 1.0)); }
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
  colour?: string;
  rough?: string;
  lean?: string;
  glow?: string;
  last?: string;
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
const LEDGE = `
  float below = vAt.y < 10.5 ? 10.5 - vAt.y : vAt.y < 22.3 ? 22.3 - vAt.y : vAt.y < 33.9 ? 33.9 - vAt.y : 48.0 - vAt.y;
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

// soapstone laid as a mosaic of small irregular triangles, faintly stained where the rain runs
const SOAPSTONE: Surface = {
  colour: `{
  vec2 at = vec2(vAt.x + vAt.z * 0.8, vAt.y) / 0.075 + (vec2(noiseAt(vAt * 11.0), noiseAt(vAt * 11.0 + 7.0)) - 0.5) * 0.9;
  vec2 skew = vec2(at.x - at.y * 0.577, at.y * 1.155);
  vec2 f = fract(skew);
  float upper = step(1.0, f.x + f.y);
  float tile = hashAt(vec3(floor(skew), upper)) - 0.5;
  float edge = mix(min(min(f.x, f.y), 1.0 - f.x - f.y), min(min(1.0 - f.x, 1.0 - f.y), f.x + f.y - 1.0), upper);
  float wide = max(fwidth(at.x), fwidth(at.y));
  float near = 1.0 - smoothstep(0.35, 0.8, wide);
  float joint = (1.0 - smoothstep(0.0, max(0.09, wide), edge)) * near;
  float stain = smoothstep(0.5, 0.85, fine(vec3(vAt.x * 1.3, vAt.y * 0.11, vAt.z * 1.3)));
  diffuseColor.rgb *= 1.0 + tile * 0.24 * near - joint * 0.17 + (fine(vAt * 0.6) - 0.5) * 0.14 + (fine(vAt * 2.4) - 0.5) * 0.1 - stain * 0.14;
}`,
};

// polished black stone, faintly speckled
const GRANITE: Surface = {
  colour: "diffuseColor.rgb *= 1.0 + (fine(vAt * 14.0) - 0.5) * 0.35 + (fine(vAt * 1.2) - 0.5) * 0.18;",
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

/** A pane of glass, with so many of its rooms showing a blind, and how bright that blind is. */
const glass = (share: number, blind: number): Surface => ({
  // no two panes of a real wall lie quite flat together, so each takes a slightly different piece of the sky; where a pane is only a pixel or two
  // across, they lie flat, or the wall would turn to speckle
  lean: `if (vPane.x >= 0.0) {
  float near = 1.0 - smoothstep(0.035, 0.11, max(fwidth(vPane.x), fwidth(vPane.y)));
  vec3 upward = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
  vec3 across = normalize(cross(upward, normal) + vec3(1e-5));
  normal = normalize(normal + (across * (hashAt(vCorner * 0.53 + 11.0) - 0.5) + upward * (hashAt(vCorner * 0.47 + 23.0) - 0.5)) * 0.008 * near);
}`,
  glow: `if (vPane.x >= 0.0) {
  // the room behind: dark, the ceiling at the head of each floor, and here and there a blind let down
  float lot = hashAt(vCorner * 0.37 + 5.0);
  float far = clamp((max(fwidth(vPane.x), fwidth(vPane.y)) - 0.04) * 12.0, 0.0, 1.0);
  vec3 room = vec3(0.010, 0.012, 0.016) * mix(0.6 + 0.8 * hashAt(vCorner * 0.61), 1.0, far);
  room = mix(room, vec3(0.055, 0.050, 0.040), mix(smoothstep(0.80, 0.86, vPane.y), 0.17, far));
  if (lot < ${share}) room = mix(room, vec3(${blind}, ${blind * 0.95}, ${blind * 0.86}), mix(step(1.0 - lot * 5.0, vPane.y), lot * 5.0, far));
  totalEmissiveRadiance += room;
} else totalEmissiveRadiance += vec3(0.012, 0.013, 0.016);`,
  // seen almost edge on, glass would mirror the sky at its full strength and go white: held down, the clouds still show in it
  last: "outgoingLight = mix(outgoingLight, outgoingLight * 0.85 / (1.0 + 1.1 * outgoingLight), smoothstep(0.35, 0.75, 1.0 - abs(dot(normal, normalize(vViewPosition)))));",
});
const GLASS = glass(0.16, 0.11);

const SURFACES: Readonly<Record<string, Surface>> = {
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
  christStone: SOAPSTONE,
  christShade: SOAPSTONE,
  christGranite: GRANITE,
  operaGranite: PANELLED,
  operaQuay: PANELLED,
  basilBrick: SMALL_BRICK,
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
  glassSilver: GLASS,
  glassBlue: GLASS,
  glassGreen: GLASS,
  glassBronze: GLASS,
  glassAmber: GLASS,
  glassJade: GLASS,
  glassDeck: glass(0.04, 0.05),
  glassPale: glass(0.03, 0.12),
  glassDeep: glass(0.03, 0.06),
  glassSmoke: glass(0.05, 0.07),
  glassSlate: glass(0.001, 0.05),
  glassTeal: glass(0.001, 0.05),
  glassPearl: glass(0.001, 0.05),
  glassSage: glass(0.001, 0.05),
};

/** Gives a material the detail its name calls for, if any. */
export function dress(material: MeshStandardMaterial, name: string): void {
  const surface = SURFACES[name];
  if (!surface) return;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt;\nvarying vec2 vPane;\nvarying vec3 vCorner;").replace("#include <begin_vertex>", PLACE);
    let fragment = shader.fragmentShader.replace("#include <common>", `#include <common>\n${NOISE}`);
    if (surface.colour) fragment = fragment.replace("#include <color_fragment>", `#include <color_fragment>\n${surface.colour}`);
    if (surface.rough) fragment = fragment.replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\n${surface.rough}`);
    if (surface.lean) fragment = fragment.replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${surface.lean}`);
    if (surface.glow) fragment = fragment.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${surface.glow}`);
    if (surface.last) fragment = fragment.replace("#include <opaque_fragment>", `${surface.last}\n#include <opaque_fragment>`);
    shader.fragmentShader = fragment;
  };
  material.customProgramCacheKey = () => name;
}
