// A still landscape in metres. The ground carries the small patterns, while
// solid streets, trees and ridges give each setting its profile at eye level.
import {
  AdditiveBlending, Box3, BoxGeometry, BufferAttribute, BufferGeometry, Color, ConeGeometry,
  CylinderGeometry, FramebufferTexture, Group, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh,
  Matrix4, MeshStandardMaterial, PlaneGeometry, ShaderMaterial, SphereGeometry, Vector2, Vector4,
} from "three";
import { HOUR } from "./hour.ts";
import type { Surroundings } from "./types.ts";

/**
 * What kind of ground a thing stands on.
 *
 * @example
 * ```ts no-run
 * import type { PlaceChoice } from "@johnmorrisdotca/tatemono-towers/three";
 *
 * const choice: PlaceChoice = { clear: 40, height: 540, surroundings: "waterfront" };
 * ```
 */
export interface PlaceChoice {
  /** Half the greater of the subject’s width and depth, in metres. */
  clear: number;
  /** Height in metres of the subject at the centre. */
  height: number;
  /** The setting, defaulting to a city. Water along a shore or in a pool lies towards +z. */
  surroundings?: Surroundings;
  seed?: number;
}

/**
 * The ground, water and skyline around a subject at the origin.
 *
 * @example
 * ```ts no-run
 * import { createPlace, type Place } from "@johnmorrisdotca/tatemono-towers/three";
 *
 * declare const scene: import("three").Scene;
 *
 * const place: Place = createPlace({ clear: 40, height: 540 });
 * scene.add(place.object);
 * ```
 */
export interface Place {
  readonly object: Group;
  /** Take down whatever stands between a viewer and the middle, before a picture is drawn from there. */
  clearFor(eye: { x: number; y: number; z: number }): void;
  dispose(): void;
}

const coordinates = `
varying vec3 site;
varying vec3 localPoint;
uniform float nightAmount, lampAmount;
uniform vec3 skyDirection, skyLight;
uniform vec3 squareSize;
uniform float waterfront, shore, haze;
uniform vec4 basin;
`;

const filters = `
float sampleLot(vec2 p) {
  vec3 q = fract(p.xyx * vec3(.1031, .1030, .0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float band(float d, float radius, float pixel) {
  float w = max(.0001, pixel);
  return clamp((radius - abs(d)) / w + .5, 0., min(1., 2. * radius / w));
}
float repeatBand(float phase, float radius, float pixel) {
  float d = abs(fract(phase + .5) - .5);
  float line = radius > .25 ? 1. - band(.5 - d, .5 - radius, pixel) : band(d, radius, pixel);
  return mix(line, 2. * radius, smoothstep(.28, .85, pixel));
}
`;

const air = `
  float distanceToEye = length(vViewPosition);
  float veil = 1. - exp(-haze * max(0., distanceToEye - 65.));
  float towards = max(0., dot(normalize(-vViewPosition), mat3(viewMatrix) * skyDirection));
  vec3 horizon = mix(vec3(.42, .52, .66), vec3(.014, .016, .028), 1. - (1. - nightAmount) * (1. - nightAmount));
  horizon += .12 * skyLight * towards * towards * (1. - nightAmount);
  outgoingLight = mix(outgoingLight, horizon, veil);
`;

// The first two coordinates count bays and storeys. Keep the roof distance
// separate so a cornice stays the same depth when the building is shortened.
const wallVertex = `
  vec3 size = vec3(instanceMatrix[0].x, instanceMatrix[1].y, instanceMatrix[2].z);
  vec2 extent = vec2(mix(size.x, size.z, abs(normal.x)), size.y);
  vec2 bays = max(vec2(1.), floor(extent / profile.yz + .5));
  wall = vec4(uv * bays, (1. - uv.y) * size.y, 1. - abs(normal.y));
  address = vec2(profile.x, profile.w + 31. * normal.x + 17. * normal.z);
`;

const facade = `
  vec2 span = wall.xy;
  vec2 pixel = fwidth(span);
  vec2 metres = fwidth(vec2(site.y, wall.z));
  float kind = floor(address.x + .5);
  bool loft = kind == 1. || kind == 5.;
  bool stone = kind == 2. || kind == 7.;
  bool ribbon = kind == 3. || kind == 8.;
  bool balcony = kind == 4.;
  bool glass = kind >= 8.;
  float bayWidth = loft ? .39 : stone ? .29 : glass ? .48 : .245;
  float paneHeight = loft ? .34 : ribbon ? .31 : glass ? .443 : .29;
  float bay = repeatBand(span.x - .5, bayWidth, pixel.x);
  float strip = repeatBand(span.y - .54, paneHeight, pixel.y);
  float bar = repeatBand(span.x - .5, .018, pixel.x);
  float rail = repeatBand(span.y - .36, .018, pixel.y);
  float sill = repeatBand(span.y - .18, .037, pixel.y);
  float edge = repeatBand(span.y, balcony ? .069 : .024, pixel.y);
  float shop = (1. - smoothstep(3.25 - .5 * metres.x, 3.65 + .5 * metres.x, site.y))
    * smoothstep(-.1 - .5 * metres.x, .42 + .5 * metres.x, site.y);
  float shopBay = repeatBand(span.x - .5, .437, pixel.x);
  float lintel = band(site.y - 3.73, .19, metres.x);
  float coping = band(wall.z - .58, .29, metres.y);
  float detail = 1. - smoothstep(.23, .91, max(pixel.x, pixel.y));
  float floorDetail = 1. - smoothstep(.24, .92, pixel.y);
  vec2 room = floor(span);
  float building = fract(address.y * .173);
  float blind = mix(.5, sampleLot(room + address.y), detail);
  float storey = sampleLot(vec2(room.y, address.y));
  float floorTone = mix(.5, storey, floorDetail);
  float run = glass || ribbon ? 5. : 2.;
  float suite = sampleLot(vec2(floor(room.x / run), room.y) + address.y);
  float tenant = mix(.5, suite, 1. - smoothstep(.24, .86, max(pixel.x / run, pixel.y)));
  float pane = strip * (ribbon || balcony ? 1. - .68 * bar : bay);
  if (loft || stone) pane *= (1. - .76 * bar) * (1. - .57 * rail);
  if (kind == 9.) pane *= 1. - .42 * repeatBand(span.x / 4., .045, pixel.x / 4.);
  pane = mix(pane, shopBay * (1. - .65 * bar), shop);

  vec3 masonry = diffuseColor.rgb;
  float baseShade = exp(-.074 * max(site.y, 0.));
  masonry *= (.96 - .44 * baseShade) * (.94 + .12 * floorTone);
  masonry *= 1. - .44 * edge - .48 * lintel;
  if (stone || loft) masonry *= 1. + .42 * sill + .32 * coping;
  if (balcony) masonry *= 1. + .85 * sill - .52 * strip;
  vec3 glazing = glass ? diffuseColor.rgb : vec3(.049, .082, .115);
  glazing *= (.41 + .81 * smoothstep(0., 125., site.y)) * (.48 + .54 * blind + .48 * floorTone);
  if (balcony) glazing *= 1. - .63 * rail;
  vec3 toEye = inverseTransformDirection(vViewPosition, viewMatrix);
  float facingSky = smoothstep(-.18, .43, -toEye.y);
  glazing += vec3(.055, .089, .14) * facingSky * (.5 + blind);
  diffuseColor.rgb = mix(diffuseColor.rgb * .62, mix(masonry, glazing, pane), wall.w);
  if (glass) {
    vec3 mirror = reflect(-toEye, inverseTransformDirection(normalize(vNormal), viewMatrix));
    float glint = pow(max(0., dot(mirror, skyDirection)), 24.);
    float sheen = (.025 + .095 * facingSky + .035 * floorTone) * (1. - .81 * baseShade);
    vec3 sky = vec3(.48, .69, .91) * sheen + skyLight * .34 * glint;
    totalEmissiveRadiance += wall.w * pane * sky * (1. - nightAmount);
  }

  bool homes = kind == 0. || balcony || kind == 6.;
  float late = smoothstep(.62, 1., nightAmount);
  float occupancy = homes ? .29 + .29 * building : .21 + .19 * building - .16 * late;
  occupancy = mix(occupancy, .51 + .27 * building, shop);
  float rowOn = step(1. - occupancy * .28, storey);
  float suiteOn = step(1. - occupancy * .76, suite);
  float suitesVisible = 1. - smoothstep(.22, .94, pixel.x / run);
  float lit = mix(occupancy, max(rowOn, mix(occupancy * .76, suiteOn, suitesVisible)), floorDetail);
  vec3 warm = vec3(1., .58, .255);
  vec3 cool = vec3(.68, .841, 1.);
  vec3 bulb = mix(warm, cool, (homes ? .23 : .78) * (.33 * building + .67 * floorTone));
  float glow = lit * (.29 + .85 * blind) * (1. + .47 * shop);
  vec3 spill = vec3(.19, .083, .024) * exp(-.195 * max(0., site.y)) * (.46 + tenant);
  totalEmissiveRadiance += lightsOn * wall.w * (bulb * pane * glow + spill);
`;

const pavement = `
  vec2 p = abs(site.xz);
  vec2 pixel = fwidth(site.xz);
  float plaza = squareSize.x;
  float radius = max(p.x, p.y);
  vec2 inset = p - (plaza + 7.);
  float pitch = 80. * (1. + step(640., max(inset.x, inset.y)) + 2. * step(1600., max(inset.x, inset.y)));
  vec2 roads = abs(inset - pitch * max(vec2(0.), floor(inset / pitch + .5)));
  float avenue = abs(site.x + plaza + 87.);
  roads.x = min(roads.x, max(0., avenue - 5.));
  bool alongZ = roads.x < roads.y;
  float crossRoad = min(roads.x, roads.y);
  float along = alongZ ? p.y : p.x;
  float dx = alongZ ? pixel.x : pixel.y;
  float dz = alongZ ? pixel.y : pixel.x;
  float asphalt = band(crossRoad, 7., dx);
  float curb = band(crossRoad - 7.17, .17, dx);
  float slab = repeatBand(site.x / 1.2, .012, pixel.x / 1.2);
  slab += repeatBand(site.z / .8, .016, pixel.y / .8);
  float stone = sampleLot(floor(site.xz / vec2(1.2, .8))) - .5;
  float grain = stone * (1. - smoothstep(.22, .8, max(pixel.x, pixel.y)));
  vec3 paving = mix(vec3(.205, .209, .213), vec3(.335, .322, .303), 1. - step(plaza, radius));
  paving *= 1. + grain * .105 - slab * .24;
  float lane = band(crossRoad, .072, dx) * step(5., avenue)
    + band(crossRoad - 3.45, .066, dx) * repeatBand(along / 7., .21, dz / 7.);
  float junction = max(roads.x, roads.y);
  float crossing = band(junction - 9.5, 1.6, dz) * repeatBand(crossRoad / .94, .245, dx);
  float paint = (lane * smoothstep(10., 13., junction) + .67 * crossing)
    * (1. - smoothstep(130., 330., radius - plaza));
  diffuseColor.rgb = mix(paving, vec3(.051, .057, .066) + .27 * paint, asphalt) + .09 * curb;
  float stride = squareSize.y;
  float offset = min(min(p.x, p.y), plaza - .5 * stride);
  float tangent = (fract(offset / stride) - .5) * stride + max(0., min(p.x, p.y) - offset);
  vec2 toLamp = vec2(radius - plaza + .45, tangent);
  float pool = 1. / (1. + .045 * dot(toLamp, toLamp));
  float apron = 1. - smoothstep(plaza - 4., plaza + 1., radius);
  float verge = exp(-.19 * abs(crossRoad - 9.));
  float avenuePool = band(avenue - 13., 8., dx) * repeatBand(site.z / 20., .32, pixel.y / 20.);
  float quayPool = band(site.z - (shore - 4.), 5., pixel.y)
    * repeatBand(site.x / 18., .34, pixel.x / 18.) * waterfront;
  totalEmissiveRadiance += lightsOn * vec3(1., .56, .225)
    * (.36 * pool * pool + .023 * apron + .042 * verge + .097 * (avenuePool + quayPool));
`;

const ripples = `
float swell(vec2 p) {
  vec2 cell = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  float n = mix(mix(sampleLot(cell), sampleLot(cell + vec2(1., 0.)), f.x),
                mix(sampleLot(cell + vec2(0., 1.)), sampleLot(cell + 1.), f.x), f.y);
  return (n - .5) * (1. - smoothstep(.35, 1.2, length(fwidth(p))));
}
`;

const waterFragment = `
  uniform vec4 skyline[6];
  uniform float shore, extent;
  varying vec3 site;
  varying vec3 ray;
  varying vec3 mirror;
  #ifndef POOL
  varying float clipDepth;
  #endif
  uniform float night, lamps, captured;
  uniform sampler2D picture;
  uniform vec3 sun, light;
  ${filters}
  ${ripples}
  void main() {
    #ifndef POOL
    gl_FragDepth = clamp(.5 + .5 * clipDepth * gl_FragCoord.w, 0., 1.);
    #endif
    vec3 view = normalize(ray);
    #ifdef HARBOUR
    float inland = max(.08, -view.z);
    float front = smoothstep(.02, .5, -view.z);
    float distanceToBank = site.z - shore;
    float bank = site.x + distanceToBank * view.x / inland;
    float depth = log(1. + max(0., distanceToBank) * .035);
    vec2 wash = vec2(bank * .08 + depth * .52, depth * 15.);
    float swellA = swell(wash * vec2(.39, .43));
    float swellB = swell(wash + vec2(3.2, 7.4));
    float chop = swell(site.xz * vec2(.63, 2.7) + wash);
    float ripple = .58 * swellA + .74 * swellB + .52 * chop;
    float bend = (2. + min(24., distanceToBank * .053)) * ripple;
    #else
    vec2 p = site.xz;
    #ifdef POOL
    p *= 2.7;
    #else
    p *= .083;
    #endif
    float swellB = swell(p * vec2(.31, .67));
    float ripple = .78 * swellB + .64 * swell(p * vec2(.73, 2.6)) + .45 * swell(p * vec2(2., 9.));
    #endif
    vec3 normalWater = normalize(vec3(.095 * swellB, 1., .16 * ripple));
    vec3 reflected = reflect(view, normalWater);
    float sunlit = max(0., dot(reflected, sun));
    float grazing = 1. - abs(view.y);
    vec3 daylight = mix(vec3(.026, .088, .097), vec3(.131, .211, .302), grazing * grazing);
    daylight *= 1. + .57 * ripple;
    daylight += light * (.38 * pow(sunlit, 48.) + 1.4 * pow(sunlit, 180.));
    #ifdef HARBOUR
    float quayside = bank + bend;
    float pixel = fwidth(bank);
    float shine = repeatBand(quayside / 18., .072, pixel / 18.);
    float washout = 1. / (1. + distanceToBank * .009);
    vec3 streaks = vec3(.38, .193, .069) * (.085 + shine) * washout * (1. - smoothstep(380., 420., abs(bank)));
    float shade = 0.;
    for (int i = 0; i < 6; i++) {
      vec4 block = skyline[i];
      float run = (site.z - block.y) / inland;
      float x = site.x + run * view.x + bend;
      float width = max(.01, block.z + .45 * pixel + .011 * run);
      float offset = (x - block.x) / width;
      float column = step(.1, block.z) / (1. + offset * offset * 4.);
      float reach = 1. - smoothstep(.52, 1.12, (-view.y * run + 4. * ripple) / block.w);
      shade += column * reach;
      vec3 tint = mix(vec3(.78, .49, .236), vec3(.62, .71, .78), fract(block.x * .161));
      streaks += tint * column * column * reach * .39;
    }
    daylight *= 1. - .46 * min(1., shade * front);
    #endif
    vec3 water = mix(daylight, vec3(.006, .009, .016) * (1. + .54 * ripple), night);
    #ifdef HARBOUR
    water += lamps * smoothstep(.27, .95, night) * front * streaks * max(.04, .65 + 1.42 * ripple);
    #endif
    float radius = length(ray.xz) / extent;
    float haze = smoothstep(.32, .96, radius);
    vec3 horizon = mix(vec3(.42, .52, .66), vec3(.014, .016, .028), night * (2. - night));
    gl_FragColor = vec4(mix(water, horizon, haze), 1. - smoothstep(.78, .99, radius));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>

    // The picture has already been exposed and converted for the screen.
    vec2 uv = .5 + .5 * mirror.xy / max(.0001, mirror.z);
    #ifdef POOL
    float blur = .002;
    float strength = .66;
    #else
    float blur = .005;
    float strength = .47;
    #endif
    uv += blur * vec2(2.4 * swellB, 8. * ripple);
    vec2 rim = min(uv, 1. - uv);
    float visible = captured * step(.001, mirror.z) * smoothstep(0., .055, min(rim.x, rim.y));
    visible *= 1. - smoothstep(.01, .09, length(fwidth(uv)));
    if (visible > 0.) {
      vec2 dx = vec2(blur, 0.);
      vec2 dy = vec2(0., 1.5 * blur);
      vec3 colour = .36 * texture2D(picture, uv).rgb;
      colour += .16 * (texture2D(picture, uv - dx).rgb + texture2D(picture, uv + dx).rgb
        + texture2D(picture, uv - dy).rgb + texture2D(picture, uv + dy).rgb);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, colour * vec3(.81, .9, .95),
        visible * strength * (1. - haze) * (.58 + .42 * grazing));
    }
  }
`;

const setts = `
  vec2 p = site.xz;
  float wear = swell(p * .084) + .55 * swell(p * .37);
  vec2 cell = p / vec2(.29, .17) + vec2(.46 * wear, .38 * swell(p * .24));
  vec2 pixel = fwidth(cell);
  cell.x += .5 * mod(floor(cell.y), 2.) + .27 * sampleLot(vec2(floor(cell.y), 7.));
  float course = repeatBand(cell.y, .031, pixel.y);
  float joint = repeatBand(cell.x, .021, pixel.x);
  float detail = 1. - smoothstep(.27, .86, max(pixel.x, pixel.y));
  float block = sampleLot(floor(cell)) - .5;
  float grain = 1. + .26 * wear + .13 * swell(p * 1.8)
    + detail * (.31 * block - .32 * (max(course, joint) - .1));
  diffuseColor.rgb = vec3(.278, .243, .199) * grain;
  float radius = max(abs(p.x), abs(p.y));
  float distanceToRim = radius - squareSize.x;
  float t = min(abs(p.x), abs(p.y));
  float nearest = min(floor(t / squareSize.y) + .5, squareSize.x / squareSize.y - .5);
  vec2 toLamp = vec2(distanceToRim + .49, t - nearest * squareSize.y);
  float blur = length(fwidth(p));
  float glow = 1. / (1. + .023 * dot(toLamp, toLamp) + .003 * blur * blur);
  float apron = max(0., length(p) - squareSize.z);
  float bounce = 1. / (1. + .002 * apron * apron);
  totalEmissiveRadiance += lightsOn * grain * vec3(1., .61, .31)
    * (.028 + .57 * glow * glow + .21 * bounce * (1. + .48 * wear));
`;

const meadow = `
  vec2 p = site.xz;
  float dry = .44 + .63 * swell(p * .039) + .42 * swell(p * .28);
  float tuft = swell(p * vec2(2.3, 4.)) + .54 * swell(p * 17.);
  diffuseColor.rgb = mix(vec3(.046, .119, .026), vec3(.244, .27, .076), dry);
  diffuseColor.rgb *= 1. + .4 * tuft;
`;

const parterre = meadow + `
  float stripe = p.x / 5.;
  diffuseColor.rgb *= .75 + .11 * repeatBand(stripe, .25, fwidth(stripe));
  vec2 dx = fwidth(p);
  float axis = abs(p.x);
  float path = band(axis - basin.x - 2.8, 2.55, dx.x);
  float returnPath = repeatBand((p.y - basin.y) / 48., .043, dx.y / 48.);
  float outside = band(axis - basin.w - 28., 2.2, dx.x);
  float terrace = band(max(axis, abs(p.y)) - basin.y + 3.5, 3.5, max(dx.x, dx.y));
  float gravel = max(max(path, outside), max(terrace, returnPath));
  vec3 grit = vec3(.485, .396, .278) * (1. + .21 * tuft + .1 * swell(p * 1.3));
  float edge = max(axis - basin.x, max(basin.y - p.y, p.y - basin.z));
  float lip = band(edge - .36, .38, fwidth(edge));
  diffuseColor.rgb = mix(mix(diffuseColor.rgb, grit, gravel), vec3(.63, .57, .46), lip);
  float shade = band(axis - basin.w, 2.1, dx.x);
  diffuseColor.rgb *= 1. - .25 * shade;
  totalEmissiveRadiance += lightsOn * vec3(.057, .033, .016) * exp(-.081 * max(edge, 0.));
`;

const sandFloor = `
  vec2 p = site.xz;
  float drift = swell(p * .032);
  float phase = 2.1 * p.y + .48 * p.x + 1.3 * swell(p * .49) + 2.9 * drift;
  float wave = sin(6.283 * phase) * (1. - smoothstep(.18, .72, fwidth(phase)));
  float grit = swell(p * 7.);
  float textureSand = 1. + .058 * wave + .15 * grit + .14 * swell(p * .43) + .19 * drift;
  diffuseColor.rgb = mix(vec3(.52, .252, .064), vec3(.83, .51, .164), .5 + drift) * textureSand;
  float radius = max(abs(p.x), abs(p.y)) - squareSize.z - 9.;
  float along = min(abs(p.x), abs(p.y)) / 52.;
  float pools = .5 + .5 * cos(6.283 * along) * (1. - smoothstep(.2, .75, fwidth(along)));
  float spill = (.18 + pools * pools) / (1. + .0021 * radius * radius);
  totalEmissiveRadiance += textureSand * (nightAmount * vec3(.023, .024, .033)
    + lightsOn * vec3(.22, .092, .024) * spill);
`;

const bedrock = `
  vec2 p = site.xz;
  float seam = p.x * .44 + p.y * .13 + swell(p * .72) + swell(p * .24);
  float split = repeatBand(seam, .032, fwidth(seam));
  float dust = swell(p * .08) + .42 * swell(p * .6);
  diffuseColor.rgb = mix(vec3(.23, .159, .11), vec3(.527, .384, .26), .5 + dust);
  diffuseColor.rgb *= 1. - .38 * split + .24 * swell(p * 5.7);
  float apron = max(0., length(p) - squareSize.z);
  totalEmissiveRadiance += lightsOn * vec3(.12, .048, .012) * (1. + dust) / (1. + .026 * apron * apron);
`;

const oldWalls = `
  vec2 p = vec2(site.x + site.z, site.y) / vec2(2.74, 3.27);
  vec2 pixel = fwidth(p);
  float reveal = repeatBand(p.x, .208, pixel.x) * repeatBand(p.y - .52, .299, pixel.y);
  float sill = repeatBand(p.y - .2, .034, pixel.y);
  float shutters = repeatBand(p.x, .322, pixel.x) * repeatBand(p.y - .5, .27, pixel.y);
  float detail = 1. - smoothstep(.26, .88, max(pixel.x, pixel.y));
  float tenant = mix(.5, sampleLot(floor(p + vec2(.5, 0.))), detail);
  float eave = smoothstep(.28, .52, localPoint.y);
  float brick = repeatBand(site.y / .25, .048, pixel.y * 13.);
  diffuseColor.rgb *= (.72 + .26 * smoothstep(0., 6., site.y)) * (1. - .33 * shutters
    - .4 * eave + .23 * sill - .16 * brick + .1 * swell(p));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.046, .04, .035) * (.42 + tenant), reveal);
  totalEmissiveRadiance += lightsOn * vec3(.85, .435, .16) * reveal
    * mix(.32, smoothstep(.57, .75, tenant), detail);
`;

const tiles = `
  float row = site.y / .18;
  float ridge = (site.x + site.z) / .21;
  diffuseColor.rgb *= .91 + .19 * repeatBand(ridge, .19, fwidth(ridge))
    - .29 * repeatBand(row, .053, fwidth(row)) + .19 * swell(site.xz * .53);
`;

const headlights = `
  vec2 pixel = fwidth(localPoint.xy);
  float bulb = band(abs(localPoint.x) - .66, .16, pixel.x) * band(localPoint.y - .63, .09, pixel.y);
  vec3 lens = localPoint.z > 0. ? vec3(2., 1.84, 1.53) : vec3(1.1, .038, .009);
  float endFace = step(2.16, abs(localPoint.z));
  totalEmissiveRadiance += lightsOn * lens * bulb * endFace * (1. - smoothstep(.6, 2., max(pixel.x, pixel.y)));
`;

function surface(kind: string, colour: string, plaza: number, stride: number, clear: number, waterfront: boolean, shore: number, pool: Vector4, haze: number): MeshStandardMaterial {
  const building = kind === "buildings";
  const material = new MeshStandardMaterial({
    roughness: .84,
    vertexColors: kind === "traffic" || kind === "people",
  });
  material.customProgramCacheKey = () => "place-" + kind;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.nightAmount = HOUR.night;
    shader.uniforms.lampAmount = HOUR.lamps;
    shader.uniforms.skyDirection = HOUR.sun;
    shader.uniforms.skyLight = HOUR.light;
    shader.uniforms.squareSize = { value: [plaza, stride, clear] };
    shader.uniforms.waterfront = { value: Number(waterfront) };
    shader.uniforms.shore = { value: shore };
    shader.uniforms.basin = { value: pool };
    shader.uniforms.haze = { value: haze };
    const shared = coordinates + (building ? "varying vec4 wall; varying vec2 address;\n" : "");
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\n" + shared + (building ? "attribute vec4 profile;\n" : ""))
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        localPoint = position;
        site = (instanceMatrix * vec4(position, 1.)).xyz;
        ${building ? wallVertex : ""}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\n" + shared + filters + ripples)
      .replace("#include <color_fragment>", `#include <color_fragment>
        {
          float lightsOn = lampAmount * smoothstep(.24, .95, nightAmount);
          ${colour}
        }`)
      .replace("#include <opaque_fragment>", `${air}
        #include <opaque_fragment>`);
  };
  return material;
}

type Point = [number, number, number];

// One little solid per silhouette. The same vertex colours work under
// different coats of paint or clothing on each instance.
function silhouette(kind: "people" | "car" | "bus"): BufferGeometry {
  const positions: number[] = [];
  const colours: number[] = [];
  const shade = new Color();
  function face(tint: number, points: Point[]): void {
    shade.setHex(tint);
    for (let i = 2; i < points.length; i++) {
      positions.push(...points[0]!, ...points[i - 1]!, ...points[i]!);
      for (let j = 0; j < 3; j++) colours.push(shade.r, shade.g, shade.b);
    }
  }
  function rim(x: number, y: number, z: number): Point[] {
    return [[-x, y, -z], [-x, y, z], [x, y, z], [x, y, -z]];
  }
  function sides(bottom: Point[], top: Point[], tint: number): void {
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      face(tint, [bottom[i]!, bottom[j]!, top[j]!, top[i]!]);
    }
  }
  if (kind === "people") {
    for (const s of [-1, 1]) {
      const foot: Point = [s * .105, 0, s * .145];
      const x = s * .092;
      const hip: Point[] = [[x - .092, .88, -.09], [x, .88, .13], [x + .092, .88, -.09]];
      for (let j = 0; j < 3; j++) face(0x484953, [foot, hip[(j + 1) % 3]!, hip[j]!]);
    }
    const shoulders = rim(.226, 1.43, .113);
    sides(rim(.177, .78, .12), shoulders, 0xc6cad0);
    face(0xc6cad0, shoulders);
    const head = rim(.094, 1.59, .1);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      face(0x59483b, [head[i]!, head[j]!, [0, 1.76, 0]]);
      face(0xe9b78c, [head[j]!, head[i]!, [0, 1.39, 0]]);
    }
  } else {
    const bus = kind === "bus";
    const belt = rim(.91, .92, 2.17);
    sides(rim(.88, .2, 2.17), belt, 0xffffff);
    face(0xe5e6e7, belt);
    const roof = bus ? rim(.88, 2.38, 2.1) : rim(.715, 1.5, 1.02);
    sides(rim(.86, .92, bus ? 2.13 : 1.57), roof, 0x465361);
    face(0xe9e9e7, roof);
    for (const s of [-1, 1]) {
      for (const axle of [-1.37, 1.37]) {
        const tyre: Point[] = [];
        for (let i = 0; i < 8; i++) {
          const a = i * Math.PI / 4;
          tyre.push([s * .915, .31 + .31 * Math.cos(a), axle + s * Math.sin(a) * (bus ? .15 : .31)]);
        }
        face(0x24272c, tyre);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("color", new BufferAttribute(new Float32Array(colours), 3));
  geometry.computeVertexNormals();
  return geometry;
}

// Brick, warehouse, limestone, ribbon office, flats, gable, mansard,
// stepped stone, blue slab, teal tower, smoked glass and silver setbacks.
const districts = [
  [0x8b5343, 0x79433a, 0xa06a52], [0x895846, 0x786352, 0x9b7861],
  [0xb7ac96, 0xa19681, 0x938e85], [0x889195, 0x737e89, 0x999994],
  [0xb7aa94, 0xa8a39d, 0xafa08a], [0x804839, 0x98644b, 0x785448],
  [0xbbab94, 0x928778, 0xab8772], [0xb8ae99, 0x999892, 0xb09e83],
  [0x49728f, 0x61839e, 0x365979], [0x396563, 0x41696e, 0x558085],
  [0x374350, 0x484b51, 0x354b60], [0x778995, 0x657d92, 0x80969f],
];
const bayWidths = [2.6, 4.1, 2.35, 2.1, 3.8, 3.2, 2.55, 2.18, 1.72, 1.68, 1.83, 1.58];
const greens = [0x485c32, 0x2b4935, 0x5b713a, 0x395939, 0x344d2e, 0x657544];
const coats = [0x525766, 0x454954, 0x908a81, 0xc3b19a, 0x967263, 0x546b78];
const paint = [0xc8c8c2, 0x66737c, 0x3b434a, 0x86544c, 0xa6a7a5, 0x526779];

/**
 * Make a still neighbourhood centred on the origin, with the ground at 0.
 *
 * @param choice - The subject’s size, its surroundings and an optional seed.
 * @returns The group to add, and `dispose`.
 * @example
 * ```ts no-run
 * import { createPlace } from "@johnmorrisdotca/tatemono-towers/three";
 *
 * const place = createPlace({ clear: 40, height: 540, surroundings: "waterfront" });
 * place.dispose();
 * ```
 */
export function createPlace({ clear, height, surroundings = "city", seed = 17 }: PlaceChoice): Place {
  const object = new Group();
  const water = surroundings === "waterfront";
  const city = surroundings === "city" || water;
  const garden = surroundings === "garden";
  const sea = surroundings === "water";
  const sand = surroundings === "desert";
  const rock = surroundings === "rock";
  const plaza = Math.max(0, clear) + (city ? 24 : 34);
  const poolStart = clear + 7;
  const poolEnd = poolStart + Math.min(900, Math.max(280, height * 2.5));
  const poolHalf = Math.min(11, Math.max(4, clear * .12));
  const pool = new Vector4(poolHalf, poolStart, poolEnd, poolHalf + 7);
  const centre = plaza + 7;
  const edge = sea ? Math.max(9000, 8 * clear) : centre + 3840;
  const shore = water ? plaza + (height < 100 ? 18 : 260) : edge;
  const pairs = Math.min(7, Math.max(1, Math.round(plaza / 26)));
  const stride = plaza / pairs;
  let state = seed >>> 0;
  function random(): number {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  }
  const pick = (palette: number[]): number => palette[Math.floor(random() * palette.length)]!;
  const geometry = new Set<BufferGeometry>();
  const materials = new Set<MeshStandardMaterial | ShaderMaterial>();
  const instances: InstancedMesh[] = [];
  const transform = new Matrix4();
  const tint = new Color();
  const box = new BoxGeometry();
  const road = new PlaneGeometry().rotateX(-Math.PI / 2);
  const pieces: { mesh: InstancedMesh; at: number; built: Matrix4 }[] = [];
  const stands: { first: number; end: number; bounds: Box3; clearance: number; hidden: boolean }[] = [];
  const bounds = new Box3();
  function together(first: number, clearance = 0) {
    const extent = new Box3();
    for (let i = first; i < pieces.length; i++) {
      const { mesh, built } = pieces[i]!;
      const shape = mesh.geometry;
      if (!shape.boundingBox) shape.computeBoundingBox();
      extent.union(bounds.copy(shape.boundingBox!).applyMatrix4(built));
    }
    const stand = { first, end: pieces.length, bounds: extent, clearance, hidden: false };
    stands.push(stand);
    return stand;
  }
  function finish(kind: string, colour = ""): MeshStandardMaterial {
    const material = surface(kind, colour, plaza, stride, clear, water, shore, pool, sea ? .00009 : garden ? .00042 : city ? .00024 : .00075);
    materials.add(material);
    return material;
  }
  function batch(shape: BufferGeometry, material: MeshStandardMaterial | ShaderMaterial, limit: number, near = true, fixed = false) {
    const mesh = new InstancedMesh(shape, material, limit);
    mesh.count = 0;
    mesh.receiveShadow = mesh.castShadow = near;
    geometry.add(shape);
    instances.push(mesh);
    object.add(mesh);
    const put = (x: number, y: number, z: number, w: number, h: number, d: number, colour: number, turn = 0): number => {
      const c = Math.cos(turn), s = Math.sin(turn);
      transform.set(c * w, 0, s * d, x, 0, h, 0, y, -s * w, 0, c * d, z, 0, 0, 0, 1);
      mesh.setMatrixAt(mesh.count, transform);
      mesh.setColorAt(mesh.count, tint.setHex(colour));
      if (!fixed) pieces.push({ mesh, at: mesh.count, built: transform.clone() });
      return mesh.count++;
    };
    return Object.assign(put, { mesh });
  }
  const solid = finish("solid");
  const lamps = city ? 125 : surroundings === "plaza" ? 56 : 0;
  const trees = city ? 184 : garden ? 308 : surroundings === "grass" ? 140 : 0;
  const fittings = batch(box, solid, trees + lamps);
  const lots: { x: number; z: number; w: number; stand: ReturnType<typeof together> }[] = [];
  const skyline = Array.from({ length: 6 }, () => new Vector4(0, 0, 0, 1));

  let frame: FramebufferTexture | undefined;
  function waterSurface(y: number, start: number, end: number, half: number): void {
    const size = new Vector2(), allocated = new Vector2();
    const picture = { value: null as FramebufferTexture | null };
    const captured = { value: 0 };
    const material = new ShaderMaterial({
      defines: water ? { HARBOUR: 1 } : garden ? { POOL: 1 } : {},
      transparent: true,
      uniforms: { ...HOUR, shore: { value: shore }, skyline: { value: skyline }, picture, captured, extent: { value: edge } },
      vertexShader: `
        varying vec3 ray, site, mirror;
        #ifndef POOL
        varying float clipDepth;
        #endif
        void main() {
          vec4 point = instanceMatrix * vec4(position, 1.);
          #if !defined(POOL) && !defined(HARBOUR)
          point.xz += cameraPosition.xz;
          #endif
          site = point.xyz;
          ray = site - cameraPosition;
          gl_Position = projectionMatrix * modelViewMatrix * point;
          #ifndef POOL
          // Bring the near clip inside eye height, keeping the original depth for occlusion.
          clipDepth = gl_Position.z;
          gl_Position.z = mix(gl_Position.w, clipDepth, .01);
          #endif
          // Intersect the reflected ray with a vertical plane through the
          // subject. Keep the denominator until after interpolation.
          vec2 axis = cameraPosition.xz / max(length(cameraPosition.xz), .001);
          #if !defined(POOL) && !defined(HARBOUR)
          if (abs(axis.y) > .35) axis = vec2(0., sign(axis.y));
          #endif
          float distanceToPlane = dot(site.xz, axis);
          float approach = -dot(ray.xz, axis);
          vec4 hit = point * approach + vec4(ray.x, -ray.y, ray.z, 0.) * distanceToPlane;
          mirror = (projectionMatrix * modelViewMatrix * hit).xyw;
        }
      `,
      fragmentShader: waterFragment,
    });
    materials.add(material);
    const sheet = batch(road, material, 1, false, true);
    if (sea) sheet.mesh.frustumCulled = false;
    if (water) {
      end += edge;
      half += edge;
    }
    sheet(0, y, (start + end) / 2, 2 * half, 1, end - start, 0xffffff);
    sheet.mesh.renderOrder = -1;
    sheet.mesh.onBeforeRender = (renderer, scene) => {
      captured.value = 0;
      if (scene.overrideMaterial || renderer.getRenderTarget()) return;
      renderer.getDrawingBufferSize(size);
      if (!frame || !allocated.equals(size)) {
        allocated.copy(size);
        frame?.dispose();
        frame = new FramebufferTexture(size.x, size.y);
        picture.value = frame;
      }
      renderer.copyFramebufferToTexture(frame);
      captured.value = 1;
    };
  }

  const lamp = batch(box, finish("lamps", `
    float lens = 1. - smoothstep(-.38, .28, localPoint.y);
    totalEmissiveRadiance += lightsOn * lens * vec3(5., 3.65, 1.94);
  `), lamps);
  const bloom = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { night: HOUR.night, lamps: HOUR.lamps },
    vertexShader: `
      varying vec2 disc;
      void main() {
        disc = position.xy * 2.;
        vec4 centre = modelViewMatrix * instanceMatrix[3];
        centre.xy += position.xy * length(instanceMatrix[0].xyz);
        gl_Position = projectionMatrix * centre;
      }
    `,
    fragmentShader: `
      uniform float night, lamps;
      varying vec2 disc;
      void main() {
        float r = dot(disc, disc);
        float falloff = max(0., 1. - r) / (1. + 28. * r);
        float width = length(fwidth(disc));
        gl_FragColor = vec4(1., .63, .28, lamps * smoothstep(.24, .95, night)
          * falloff * (1. - smoothstep(.68, 2., width)));
        #include <colorspace_fragment>
      }
    `,
  });
  materials.add(bloom);
  const halo = batch(new PlaneGeometry(), bloom, lamps, false);
  function lantern(x: number, y: number, z: number, turn: number): void {
    const first = pieces.length;
    fittings(x, y + 3.2, z, .135, 6.4, .135, 0x444849);
    const u = x + .61 * Math.sin(turn), v = z + .61 * Math.cos(turn);
    lamp(u, y + 6.42, v, .46, .25, 1.58, 0x818787, turn);
    halo(u, y + 6.32, v, 6, 6, 6, 0xffffff);
    together(first);
  }

  const foliage = new SphereGeometry(1, 6, 4);
  const vertices = foliage.getAttribute("position");
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i), y = vertices.getY(i), z = vertices.getZ(i);
    const r = 1 + .15 * Math.sin(5 * x + 7 * z) * Math.cos(4 * y - x) + .08 * Math.sin(9 * y + 4 * z);
    vertices.setXYZ(i, x * r + .08 * y, y * r, z * r);
  }
  const leaves = finish("leaves", `
    vec2 p = site.xz + vec2(.73, -.48) * site.y;
    float clusters = swell(p * 1.35) + .55 * swell(p * 4.1);
    float shade = .78 + .31 * localPoint.y + .46 * clusters;
    diffuseColor.rgb *= shade;
    totalEmissiveRadiance += nightAmount * shade * vec3(.009, .021, .016)
      + lightsOn * vec3(.016, .009, .002) * exp(-.29 * site.y);
  `);
  const crown = batch(foliage, leaves, trees * 4);
  const belt = garden || surroundings === "grass" ? 180 : 0;
  const canopy = batch(foliage, leaves, belt * 2, false);
  const trunks = batch(new CylinderGeometry(.34, .57, 1, 6), solid, belt, false);
  function tree(x: number, z: number, y: number, size: number, narrow = false, far = false): void {
    const first = pieces.length;
    const h = size * (narrow ? 2.55 + .36 * random() : .89 + .55 * random());
    const top = y + (narrow ? 1.08 : 1.91) + h;
    const bark = (narrow ? .16 : .11) * size;
    const stem = far ? trunks : fittings;
    const cluster = far ? canopy : crown;
    stem(x, (y + top) / 2, z, bark, top - y, bark, 0x504236);
    const green = pick(greens);
    const theta = random() * 6.28;
    cluster(x, top + .23 * h, z, .76 * size, .84 * h, .72 * size, green, theta);
    const count = far ? 1 : 3;
    for (let j = 0; j < count; j++) {
      const r = size * (.46 + random() * .26);
      const angle = theta + j * 6.28 / count + random() * .42;
      const spread = size * (narrow ? .37 : .65);
      cluster(x + spread * Math.cos(angle), top - (.12 + .36 * random()) * h,
        z + spread * Math.sin(angle), r, h * (.46 + .24 * random()), .94 * r,
        random() < .68 ? green : pick(greens), angle);
    }
    together(first, 9 * Math.max(size, h));
  }

  function oldTown(): void {
    const cap = Math.min(30, height);
    const rows = garden ? 1 : 2;
    const count = garden ? 36 : 24;
    const lots = 4 * rows * count;
    const walls = batch(box, finish("masonry", oldWalls), lots);
    const tile = finish("tile", tiles);
    const hip = new BoxGeometry();
    const vertices = hip.getAttribute("position");
    for (let i = 0; i < vertices.count; i++) {
      if (vertices.getY(i) < 0) continue;
      vertices.setX(i, vertices.getX(i) * .61);
      vertices.setZ(i, vertices.getZ(i) * .025);
    }
    hip.computeVertexNormals();
    const roofs = batch(hip, tile, lots);
    const trim = batch(box, solid, lots * 2);
    const drum = batch(new CylinderGeometry(.45, .5, 1, 12), solid, 8);
    const dome = batch(new SphereGeometry(.5, 12, 5, 0, 2 * Math.PI, 0, Math.PI / 2), solid, 8);
    const spire = batch(new ConeGeometry(.72, 1, 4), tile, 8);
    for (let side = 0; side < 4; side++) {
      const turn = side * Math.PI / 2;
      const c = Math.cos(turn), s = Math.sin(turn);
      for (let layer = 0; layer < rows; layer++) {
        const radius = garden ? Math.max(490, poolEnd + 42) : plaza + 19 + 32 * layer;
        const pitch = 2 * radius / count;
        for (let i = 0; i < count; i++) {
          if (i === count / 2 || i === 0) continue;
          const first = pieces.length;
          const t = (i + .5) * pitch;
          const r = radius + random() * 4;
          const x = (t - radius) * c + r * s;
          const z = r * c - (t - radius) * s;
          const church = i === 5 + side * 2;
          const bell = i === count - 5 - side;
          const w = Math.min(pitch - .35, bell ? 6 : pitch * (.8 + .18 * random()));
          const d = bell || church ? w : 11 + random() * 9;
          const h = cap * (church ? .56 : bell ? .74 : .25 + random() * .31);
          const rise = Math.min(.17 * cap, .27 * d, .35 * w);
          const stone = pick([0xb6997f, 0xcbb28e, 0x975d4e, 0xd2c2a7, 0xb88866, 0x998b7c]);
          const clay = pick([0x994f36, 0x834836, 0xb76842, 0x79443a, 0x684239]);
          walls(x, h / 2, z, w, h, d, stone, turn);
          trim(x, h, z, w + .42, .44, d + .42, 0xd3bf9e, turn);
          if (church) {
            const span = Math.min(w, cap * .53);
            drum(x, h + cap * .07, z, span, cap * .14, span, 0xb69d7e);
            dome(x, h + cap * .14, z, span, cap * .46, span, pick([0x607871, 0x776861, 0x586064]));
            trim(x, .962 * cap, z, .32, .072 * cap, .32, 0x766650);
          } else if (bell) {
            trim(x, h - cap * .13, z, w + .35, .39, d + .35, 0xcebc9f);
            spire(x, h + .11 * cap, z, w, .22 * cap, d, clay, turn + Math.PI / 4);
          } else {
            roofs(x, h + rise / 2, z, w + .62, rise, d + .62, clay, turn);
            if (random() < .57) {
              trim(x + .27 * w * c, h + .56 * rise, z - .27 * w * s, .73, rise * 1.36, .82, 0x865544);
            }
          }
          together(first);
        }
      }
    }
  }

  function square(): void {
    oldTown();
    const bollard = batch(new CylinderGeometry(.1, .14, 1, 6), solid, 4 * 48);
    const walkers = batch(silhouette("people"), finish("people"), 32);
    const posts = Math.min(24, Math.ceil(plaza / 4));
    for (let side = 0; side < 4; side++) {
      const turn = side * Math.PI / 2;
      const c = Math.cos(turn), s = Math.sin(turn);
      for (let i = -pairs; i < pairs; i++) {
        const t = (i + .5) * stride, r = plaza - 1.1;
        lantern(c * t + s * r, 0, c * r - s * t, turn);
      }
      for (let i = -posts; i < posts; i++) {
        const t = (i + .5) * (plaza - 4) / posts, r = plaza - 3.6;
        if (Math.abs(t) < 5) continue;
        bollard(c * t + s * r, .45, c * r - s * t, 1, .9, 1, 0x464342);
        together(pieces.length - 1);
      }
      for (let i = 0; i < 4; i++) {
        const t = (random() - .5) * 1.8 * plaza;
        const r = clear + 5 + 19 * random();
        const visitors = random() < .48 ? 2 : 1;
        for (let j = 0; j < visitors; j++) {
          const size = .86 + .21 * random();
          walkers(c * t + s * r + j * .83, 0, c * r - s * t + j * .45, size, size, size, pick(coats), 6.28 * random());
          together(pieces.length - 1);
        }
      }
    }
  }

  function parkland(): void {
    const hedge = garden ? batch(box, finish("hedge", `
      diffuseColor.rgb *= .89 + .52 * localPoint.y + .23 * swell(site.xz * 4.);
    `), 152) : undefined;
    if (hedge) {
      oldTown();
      for (const side of [-1, 1]) {
        const count = Math.min(50, Math.round((poolEnd - poolStart) / 16));
        const step = (poolEnd - poolStart) / count;
        for (let i = 0; i < count; i++) {
          const z = poolStart + (i + .5) * step;
          const x = side * pool.w;
          hedge(x, .54, z, 1.5, 1.08, step - (i % 4 === 0 || i % 4 === 3 ? 2.5 : 0), 0x3e5828);
          together(pieces.length - 1);
          tree(x, z, 0, 1.18 + .31 * random(), true);
          if (i % 2 === 0) tree(side * (pool.w + 33), z, 0, 3.4 + random() * 1.3);
        }
      }
    }
    const groups = garden ? 16 : 28;
    for (let i = 0; i < groups; i++) {
      const angle = (i + random()) * 2 * Math.PI / groups;
      const range = clear + 26 + random() * (garden ? 155 : 98);
      for (let j = 0; j < 5; j++) {
        const x = Math.sin(angle) * range + 23 * (random() - .5);
        const z = Math.cos(angle) * range + 19 * (random() - .5);
        if (Math.max(Math.abs(x), Math.abs(z)) < clear + 10) continue;
        if (garden && z > poolStart - 9 && Math.abs(x) < pool.w + 42) continue;
        const size = 2.8 + 3.3 * random();
        if (i % 4 === 0) tree(x, z, 0, .48 * size, true);
        else tree(x, z, 0, size);
      }
    }
    for (let i = 0; i < belt; i++) {
      const a = i * 2 * Math.PI / belt;
      const r = clear + 207 + 34 * Math.sin(5 * a) + 58 * random();
      const x = Math.sin(a) * r, z = Math.cos(a) * r;
      if (garden && z > 0 && Math.abs(x) < pool.w + 44) continue;
      tree(x, z, 0, 3.3 + random() * 3.8 + .9 * Math.cos(17 * a), false, true);
    }
  }

  function ridges(): void {
    const shape = new PlaneGeometry(1, 1, 42, 9).rotateX(-Math.PI / 2);
    const v = shape.getAttribute("position");
    for (let i = 0; i < v.count; i++) {
      const x = 2 * v.getX(i), z = 2 * v.getZ(i);
      const crest = .21 * Math.sin(x * 4) - .13;
      const across = (z - crest) / (1 - Math.sign(z - crest) * crest);
      const fall = Math.max(0, 1 - across * across);
      const profile = Math.max(0, 1 - x ** 4) * fall ** (across > 0 ? 2.1 : 1.35);
      const folds = .16 * Math.sin(8 * x + z) + .12 * Math.cos(17 * x - 2 * z)
        + .066 * Math.sin(32 * x + 4 * z) + .14 * (random() - .5);
      const high = profile * (.82 + (sand ? .38 : 1) * folds);
      v.setY(i, high - .058);
    }
    shape.computeVertexNormals();
    const slope = finish("ridge-" + surroundings, sea ? `
      float trees = swell(site.xz * .064) + .4 * swell(site.xz * .34);
      float coast = smoothstep(3., 29., site.y + 16. * trees);
      diffuseColor.rgb = mix(vec3(.115, .099, .081), diffuseColor.rgb, coast) * (1. + .63 * trees);
    ` : sand ? `
      diffuseColor.rgb *= .86 + .27 * localPoint.y + .15 * swell(site.xz * .016);
    ` : `
      float tier = site.y * .37 + .53 * swell(site.xz * .14);
      diffuseColor.rgb *= .85 + .36 * swell(site.xz * .063) + .21 * swell(site.xz * .4)
        - .12 * repeatBand(tier, .061, fwidth(tier));
    `);
    const hill = batch(shape, slope, 20, false);
    const woods = sea ? batch(foliage, finish("headland", `
      diffuseColor.rgb *= .72 + .37 * localPoint.y + swell(site.xz * .16) * .56;
    `), 10 * 36, false) : undefined;
    const distance = sea ? Math.max(3500, clear * 3.15) : clear + (sand ? 427 : 173);
    for (let i = 0; i < 20; i++) {
      const a = (i + .48 * random()) * Math.PI / 10;
      const outer = i % 2 === 0;
      const r = distance * ((outer ? 1.48 : 1) + random() * .22);
      const x = r * Math.sin(a), z = r * Math.cos(a);
      const w = r * (.92 + .56 * random());
      const d = r * (.32 + .29 * random());
      const high = sea ? r * (.016 + .056 * random()) * (.46 + .54 * Math.abs(Math.sin(a * 2)))
        : sand ? r * (.017 + .035 * random()) : r * (.052 + .086 * random());
      const colour = sea ? pick([0x354d3c, 0x4c633b, 0x30463a]) : sand ? pick([0xd0a56a, 0xe6c08b, 0xdcb17a])
        : pick([0x99816d, 0x866e57, 0xb69a77]);
      const turn = a + Math.PI + (random() - .5) * .43;
      const first = pieces.length;
      hill(x, 0, z, w, high, d, colour, turn);
      if (woods && !outer) {
        const c = Math.cos(turn), s = Math.sin(turn);
        for (let j = 0; j < 36; j++) {
          const u = (j - 17.5) * w * .022;
          const v = d * (.23 + .08 * random());
          const h = 8 + 19 * random();
          woods(x + u * c + v * s, h * .42, z + v * c - u * s, w * .012, h, 34, pick(greens), turn);
        }
      }
      together(first);
    }
  }

  function stones(): void {
    const shape = new IcosahedronGeometry(1, 0);
    const v = shape.getAttribute("position");
    for (let i = 0; i < v.count; i++) {
      const x = v.getX(i), y = v.getY(i), z = v.getZ(i);
      const cut = .92 + .13 * Math.sin(4 * x - 6 * y + 13 * z);
      v.setXYZ(i, Math.min(.76 + .2 * z, x * cut + .14 * y),
        Math.min(.69 + .22 * x - .13 * z, y * cut), z * cut - .09 * x);
    }
    shape.computeVertexNormals();
    const boulder = batch(shape, finish("boulder", `
      float seam = site.y * 5.4 - .62 * site.x + .77 * swell(site.xz * 1.32);
      diffuseColor.rgb *= .82 + .36 * localPoint.y + .27 * swell(site.xz * 3.)
        - .19 * repeatBand(seam, .069, fwidth(seam));
    `), 700);
    const scrub = rock ? batch(foliage, finish("scrub", `
      diffuseColor.rgb *= .72 + .35 * localPoint.y + .37 * swell(site.xz * 7.);
    `), 210) : undefined;
    const palette = sand ? [0xb99669, 0x957252, 0x735438] : [0x826956, 0xb39277, 0xc5aa8f, 0x8b7566];
    const clumps = sand ? 38 : 70;
    for (let i = 0; i < clumps; i++) {
      const angle = i * 2.4;
      const r = (clear + 6 + 86 * random() ** 2) / Math.max(Math.abs(Math.sin(angle)), Math.abs(Math.cos(angle)));
      const x = Math.sin(angle) * r, z = Math.cos(angle) * r;
      const large = rock && i % 3 === 0;
      const size = large ? 2.8 + 4.3 * random() : .25 + 1.49 * random();
      for (let j = 0; j < 10; j++) {
        const w = size * (j === 0 ? 1 : .056 + random() ** 3 * .65);
        const h = w * (large ? .65 + .42 * random() : .49 + .44 * random());
        const u = x + (random() - .5) * 11, v = z + (random() - .5) * 10;
        if (Math.max(Math.abs(u), Math.abs(v)) < clear + 1.5 * w) continue;
        boulder(u, .14 * h, v, w, h, w * (.55 + .42 * random()), pick(palette), 6.28 * random());
        together(pieces.length - 1);
      }
      if (scrub) {
        for (let j = 0; j < 3; j++) {
          scrub(x + random() * 4, .27, z - random() * 4, .64, .32 + .54 * random(), .67, pick([0x747141, 0x706237, 0x535c38]), angle);
          together(pieces.length - 1);
        }
      }
    }
    if (sand) {
      const people = batch(silhouette("people"), finish("people"), 12);
      for (let i = 0; i < 12; i++) {
        const a = Math.floor(i / 3) * Math.PI / 2 + .76;
        const r = (clear + 13) / Math.cos(.76);
        const size = .9 + .19 * random();
        people(r * Math.sin(a) + (i % 3) * 1.6, 0, r * Math.cos(a) + random() * 2, size, size, size, pick(coats), a);
        together(pieces.length - 1);
      }
    }
  }

  if (city) {
    const ground = finish("ground", pavement);
    const apron = batch(box, ground, 1, true, true);
    apron(0, -.1, 0, 2 * plaza, .2, 2 * plaza, 0xffffff);
    const reach = centre + 320;
    const nearEnd = Math.min(reach, shore);
    const nearRoad = batch(road, ground, 4, true, true);
    const farRoad = batch(road, ground, 4, false, true);
    nearRoad(0, -.15, -(reach + plaza) / 2, 2 * reach, 1, reach - plaza, 0xffffff);
    nearRoad(0, -.15, (nearEnd + plaza) / 2, 2 * reach, 1, nearEnd - plaza, 0xffffff);
    farRoad(0, -.15, -(edge + reach) / 2, 2 * edge, 1, edge - reach, 0xffffff);
    if (!water) farRoad(0, -.15, (edge + reach) / 2, 2 * edge, 1, edge - reach, 0xffffff);
    for (const side of [-1, 1]) {
      nearRoad(side * (reach + plaza) / 2, -.15, 0, reach - plaza, 1, 2 * plaza, 0xffffff);
      farRoad(side * (edge + reach) / 2, -.15, (nearEnd - reach) / 2, edge - reach, 1, reach + nearEnd, 0xffffff);
    }

    if (water) {
      waterSurface(-1.35, shore, edge, edge);
      batch(box, solid, 1, false, true)(0, -.8, shore - .45, 2 * edge, 1.52, .9, 0x737679);
      for (let i = -22; i <= 22; i++) lantern(i * 18, -.15, shore - 4, 0);
      for (let i = 0; i < 12; i++) {
        const x = (i - 5.5) * 56 + 24 * (random() - .5);
        for (let j = -1; j <= 1; j++) {
          tree(x + j * (4 + 4 * random()), shore - 6 - 3 * random(), -.15, 2.8 + 2.5 * random());
        }
      }
    }
    const avenue = -centre - 80;
    for (const side of [-1, 1]) {
      for (let i = -6; i < 6; i++) {
        if (i * 20 > shore - 2) continue;
        lantern(avenue + side * 13, -.15, i * 20, -side * Math.PI / 2);
      }
      for (let i = -8; i < 8; i++) {
        if (i * 18 > shore - 16 || random() < .24) continue;
        tree(avenue + side * 14, i * 18 + random() * 9, -.15, 2.8 + random() * 1.72);
      }
    }
    const park = batch(road, solid, 2, true, true);
    const roof = finish("roof");
    const plant = batch(box, roof, 240 * 4 + 64);
    const tanks = batch(new CylinderGeometry(.5, .5, 1, 8), roof, 16);
    const lids = batch(new ConeGeometry(.5, 1, 8), roof, 16);
    function slope(top: number) {
      const shape = new BoxGeometry();
      const vertices = shape.getAttribute("position");
      for (let i = 0; i < vertices.count; i++) {
        if (vertices.getY(i) < 0) continue;
        vertices.setX(i, vertices.getX(i) * top);
        vertices.setZ(i, vertices.getZ(i) * (top > .1 ? .78 : 1));
      }
      shape.computeVertexNormals();
      return batch(shape, roof, 240);
    }
    const gable = slope(.005), mansard = slope(.68);
    const buildings = finish("buildings", facade);
    function streets(limit: number, near: boolean) {
      const shape = new BoxGeometry();
      const profile = new InstancedBufferAttribute(new Float32Array(limit * 4), 4);
      shape.setAttribute("profile", profile);
      const put = batch(shape, buildings, limit, near);
      return Object.assign(put, { profile });
    }
    // At most 240 inner lots with seven boxes each, including setbacks
    // and plant. Tank legs and the two round pieces are budgeted separately.
    const close = streets(240 * 3, true);
    const middle = streets(336 + 416 + 152 + 504, false);
    function develop(x: number, z: number, w: number, d: number, ring: number, pitch: number): void {
      const near = pitch === 80 && ring <= 5;
      const range = Math.hypot(x, z);
      const cluster = .5 + .25 * Math.sin(.016 * x + .007 * z) + .25 * Math.cos(.018 * z - .006 * x);
      const roll = random();
      const tall = pitch === 80 && ring > 1 && roll < .025 + .19 * cluster ** 2;
      const mid = !tall && roll < .23 + .43 * cluster;
      const styles = tall ? [7, 8, 9, 10, 11] : mid ? [2, 3, 4, 4, 7, 8, 10] : [0, 0, 1, 2, 4, 5, 6];
      const kind = pick(styles);
      const colour = pick(districts[kind]!);
      const floor = kind === 1 ? 4.55 : kind === 4 || kind === 0 ? 3.16 : 3.86;
      const scale = Math.min(650, Math.max(48, height));
      const peak = tall ? scale * (.245 + .23 * random()) : mid ? scale * (.064 + .147 * random()) : 10 + 23 * random();
      const taper = pitch === 80 ? 1 : Math.min(.65, 640 / range);
      const storeys = Math.max(2, Math.round(Math.min(scale * .48, peak) * taper / floor));
      const stepped = near && (kind === 7 || kind === 11) && storeys >= 10;
      const h = floor * (stepped ? Math.round(storeys * .72) : storeys);
      const code = random() * 901;
      const first = pieces.length;
      let top = h;
      function section(put: typeof close, base: number, height: number, width: number, depth: number): void {
        const at = put(x, base + height / 2 - .15, z, width, height, depth, colour);
        put.profile.setXYZW(at, kind, bayWidths[kind]!, floor, code + base);
      }
      section(near ? close : middle, 0, h, w, d);

      if (near) {
        function block(dx: number, dz: number, base: number, width: number, height: number, depth: number, tint: number): void {
          plant(x + dx, base + height / 2 - .15, z + dz, width, height, depth, tint);
        }
        if (stepped) {
          const neck = Math.round(storeys * .91) * floor;
          section(close, h, neck - h, .8 * w, .84 * d);
          top = storeys * floor;
          section(close, neck, top - neck, .59 * w, .61 * d);
        }
        if (kind === 5 || kind === 6) {
          const shape = kind === 5 ? gable : mansard;
          const rise = Math.min(.26 * w, 6.1);
          shape(x, h + rise / 2 - .15, z, w + .62, rise, d + .56, pick([0x454954, 0x63443d, 0x48595a]));
          block(.21 * w, -.18 * d, h, 1.25, rise + .82, 1.3, 0x754d41);
        } else {
          const base = top;
          if (kind === 2 || kind === 7 || kind === 0) {
            block(0, 0, h - .39, w + .99, .76, d + .99, kind === 0 ? 0x674f46 : 0xb4a993);
          }
          const cap = Math.min(5, 1.6 + h * .038);
          block(-.09 * w, -.07 * d, base, .29 * w, cap, .25 * d, 0x707677);
          block(.13 * w, .06 * d, base, .19 * w, cap * .42, 1.46, 0x9b9b92);
          if (kind < 3 && tanks.mesh.count < 16 && random() < .36) {
            const u = .26 * w, v = -.22 * d;
            for (const a of [-1, 1]) {
              for (const b of [-1, 1]) block(u + a * 1.09, v + b * 1.09, base, .23, 2.48, .23, 0x38363a);
            }
            tanks(x + u, base + 4.35, z + v, 4.3, 4.1, 4.3, 0x715541);
            lids(x + u, base + 6.95, z + v, 4.67, 1.1, 4.67, 0x46454a);
          } else if (random() < (tall ? .76 : .18)) {
            block(-.1 * w, 0, base + cap, .26, 3.6 + 9 * random(), .26, 0x495056);
          }
        }
      }
      const stand = together(first, Math.min(4 * h, .28 * range));
      if (water) lots.push({ x, z, w, stand });
    }

    function district(first: number, last: number, pitch: number): void {
      function start(i: number): number {
        return i === 0 ? -centre : i > 0 ? centre + (i - 1) * pitch : -centre + i * pitch;
      }
      for (let i = -last; i <= last; i++) {
        for (let j = -last; j <= last; j++) {
          const ring = Math.max(Math.abs(i), Math.abs(j));
          if (ring <= first) continue;
          const left = start(i), back = start(j);
          const right = left + (i === 0 ? 2 * centre : pitch);
          const x0 = left + (i === -2 && pitch === 80 ? 18 : 10), z0 = back + 10;
          const width = right - (i === -1 && pitch === 80 ? 18 : 10) - x0;
          const depth = Math.min(back + (j === 0 ? 2 * centre : pitch) - 10, shore - 11) - z0;
          if (depth < 18) continue;
          if (pitch === 80 && ((i === 1 && j === -2) || (i === -2 && j === 1))) {
            park(x0 + width / 2, -.11, z0 + depth / 2, width, 1, depth, 0x536540);
            for (let group = 0; group < 6; group++) {
              const x = x0 + (.12 + .76 * random()) * width;
              const z = z0 + (.12 + .76 * random()) * depth;
              for (let n = 0; n < 5; n++) {
                tree(x + 13 * (random() - .5), z + 13 * (random() - .5), -.11, 2.5 + 3.36 * random());
              }
            }
            continue;
          }
          const split = pitch === 80 || (pitch === 160 && ring <= 8);
          const across = width > depth || (width === depth && random() < .5);
          const dx = split && across ? width / 2 : width;
          const dz = split && !across ? depth / 2 : depth;
          for (let k = 0; k < (split ? 2 : 1); k++) {
            if (random() < (pitch === 80 ? .089 : .038)) continue;
            const w = (pitch === 80 ? dx : Math.min(dx, 96)) * (.68 + .29 * random());
            const d = (pitch === 80 ? dz : Math.min(dz, 96)) * (.68 + .29 * random());
            const x = x0 + (across ? k * dx : 0) + w / 2 + (dx - w) * random();
            const z = z0 + (across ? 0 : k * dz) + d / 2 + (dz - d) * random();
            develop(x, z, w, d, ring, pitch);
          }
        }
      }
    }
    district(0, 8, 80);
    district(4, 10, 160);
    district(5, 12, 320);

    const walker = batch(silhouette("people"), finish("people"), 64);
    const traffic = finish("traffic", headlights);
    const car = batch(silhouette("car"), traffic, 32);
    const bus = batch(silhouette("bus"), traffic, 2);
    for (let side = 0; side < 4; side++) {
      const turn = side * Math.PI / 2;
      const c = Math.cos(turn), s = Math.sin(turn);
      function at(put: typeof car, t: number, y: number, r: number, w: number, h: number, d: number, colour: number, angle = 0): void {
        put(c * t + s * r, y, c * r - s * t, w, h, d, colour, turn + angle);
        together(pieces.length - 1);
      }
      for (let i = -pairs; i < pairs; i++) {
        const t = (i + .5) * stride;
        lantern(c * t + s * (plaza - 1.1), 0, c * (plaza - 1.1) - s * t, turn);
        if (random() < .18) continue;
        const trunk = t + (random() - .5) * 8;
        const r = plaza - 6 - random() * 2;
        tree(c * trunk + s * r, c * r - s * trunk, 0, 2.22 + random() * 1.82);
      }
      const groups = Math.min(8, pairs + 2);
      for (let i = 0; i < groups; i++) {
        const t = ((i + .23 + .54 * random()) / groups * 2 - 1) * plaza;
        const r = plaza - 11 - 7 * random();
        const people = random() < .48 ? 2 : 1;
        for (let j = 0; j < people; j++) {
          const scale = .88 + .2 * random();
          at(walker, t + j * .78, 0, r + j * .38, scale, scale, scale, pick(coats), random() * 6.28);
        }
      }
      const slots = Math.min(4, Math.floor(plaza / 12));
      for (const lane of [-1, 1]) {
        for (let i = 0; i < slots; i++) {
          const t = ((i + .35 + .3 * random()) / slots * 2 - 1) * plaza;
          const r = centre + lane * (random() < .55 ? 1.74 : 5.1);
          const angle = lane * Math.PI / 2;
          if (side % 2 === 0 && lane === -1 && i === 0) {
            at(bus, t, -.15, r, 1.34, 1.31, 2.56, 0xb6b6a9, angle);
          } else {
            at(car, t, -.15, r, 1, .94 + .17 * random(), .94 + .13 * random(), pick(paint), angle);
          }
        }
      }
    }
  } else if (sea) {
    waterSurface(0, -edge, edge, edge);
    ridges();
  } else {
    const colour = garden ? parterre : sand ? sandFloor : rock ? bedrock : surroundings === "grass" ? meadow : setts;
    const land = batch(road, finish(surroundings, colour), 4, true, true);
    land.mesh.castShadow = false;
    if (garden) {
      land(0, 0, (poolStart - edge) / 2, 2 * edge, 1, edge + poolStart, 0xffffff);
      land(0, 0, (poolEnd + edge) / 2, 2 * edge, 1, edge - poolEnd, 0xffffff);
      for (const side of [-1, 1]) {
        land(side * (edge + poolHalf) / 2, 0, (poolStart + poolEnd) / 2, edge - poolHalf, 1, poolEnd - poolStart, 0xffffff);
      }
      waterSurface(0, poolStart, poolEnd, poolHalf);
    } else land(0, 0, 0, 2 * edge, 1, 2 * edge, 0xffffff);
    if (garden || surroundings === "grass") parkland();
    else if (sand || rock) {
      ridges();
      stones();
    } else square();
  }

  for (const mesh of instances) {
    if (mesh.count) mesh.computeBoundingSphere();
    else object.remove(mesh);
  }
  function reflections(): void {
    for (const point of skyline) point.set(0, 0, 0, 1);
    for (const lot of lots) {
      const stood = lot.stand.hidden ? 0 : lot.stand.bounds.max.y;
      if (lot.z < -280 || Math.abs(lot.x) >= 330 || stood <= 0) continue;
      const point = skyline[Math.floor((lot.x + 330) / 110)]!;
      if (stood + .16 * lot.z > point.w + .16 * point.y) {
        point.set(lot.x, lot.z, Math.min(33, lot.w * .51), stood);
      }
    }
  }
  if (water) reflections();

  // At fraction t from the square to the eye, the sight lines to its
  // four corners enclose a square of half-width (1 - t) * clear.
  function clearFor(eye: { x: number; y: number; z: number }): void {
    const dirty = new Set<InstancedMesh>();
    const margin = Math.max(1.5, Math.hypot(eye.x, eye.y, eye.z) * .006);
    const width = clear + .35;
    let first = 0, last = 1;
    function clip(rate: number, limit: number): void {
      if (rate > 0) last = Math.min(last, limit / rate);
      else if (rate < 0) first = Math.max(first, limit / rate);
      else if (limit < 0) last = -1;
    }
    for (const stand of stands) {
      const { min, max } = stand.bounds;
      first = 0;
      last = 1;
      clip(eye.x + width, max.x + width);
      clip(-eye.x + width, -min.x + width);
      clip(eye.z + width, max.z + width);
      clip(-eye.z + width, -min.z + width);
      clip(eye.y, max.y + .2);
      const gap = Math.max(margin, stand.clearance);
      const inside = eye.x >= min.x - gap && eye.x <= max.x + gap
        && eye.z >= min.z - gap && eye.z <= max.z + gap && eye.y <= max.y + gap;
      const hidden = inside || first <= last;
      if (hidden === stand.hidden) continue;
      stand.hidden = hidden;
      for (let i = stand.first; i < stand.end; i++) {
        const { mesh, at, built } = pieces[i]!;
        mesh.setMatrixAt(at, hidden ? transform.makeScale(0, 0, 0) : built);
        dirty.add(mesh);
      }
    }
    if (water && dirty.size) reflections();
    for (const mesh of dirty) mesh.instanceMatrix.needsUpdate = true;
  }
  return {
    object,
    clearFor,
    dispose() {
      object.removeFromParent();
      frame?.dispose();
      for (const mesh of instances) mesh.dispose();
      for (const shape of geometry) shape.dispose();
      for (const material of materials) material.dispose();
      object.clear();
    },
  };
}
