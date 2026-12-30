// A still city in metres. The inner blocks carry the rooflines and street life.
// Beyond them the lots widen and the windows merge into the colour of the wall.
import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, Color, ConeGeometry,
  CylinderGeometry, Group, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh,
  Matrix4, MeshStandardMaterial, PlaneGeometry, ShaderMaterial, Vector4,
} from "three";
import { HOUR } from "./hour.ts";

/**
 * What kind of ground a thing stands on.
 *
 * @example
 * ```ts
 * import type { PlaceChoice } from "@johnmorrisdotca/tatemono-towers/three";
 *
 * const choice: PlaceChoice = { clear: 40, height: 540, water: true };
 * ```
 */
export interface PlaceChoice {
  /** Half the width and depth reserved at the centre, in metres. */
  clear: number;
  /** Height in metres of the subject at the centre. */
  height: number;
  /** Put the waterfront on the positive z side. */
  water?: boolean;
  seed?: number;
}

/**
 * A square, streets and a skyline around the middle of a scene.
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
uniform vec2 squareSize;
uniform float waterfront;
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
  float rangeToEdge = length(site.xz);
  float veil = 1. - exp(-.00052 * max(0., rangeToEdge - 230.));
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
  float quayPool = band(site.z - (plaza + 256.), 5., pixel.y)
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


// Project the reflected ray onto the quay and six actual groups of buildings.
// Broad swells bend their images even where the little wavelets average out.
const waterFragment = `
  uniform vec4 skyline[6];
  uniform float shore;
  varying vec3 site;
  varying vec3 ray;
  uniform float night, lamps;
  uniform vec3 sun, light;
  ${filters}
  ${ripples}
  void main() {
    vec3 view = normalize(ray);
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
    vec3 normalWater = normalize(vec3(.095 * swellB, 1., .16 * ripple));
    vec3 reflected = reflect(view, normalWater);
    float sunlit = max(0., dot(reflected, sun));
    vec3 daylight = mix(vec3(.041, .081, .101), vec3(.119, .178, .247), 1. - abs(view.y));
    daylight *= 1. + .56 * ripple;
    daylight += light * (.38 * pow(sunlit, 48.) + 1.4 * pow(sunlit, 180.));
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
    vec3 water = mix(daylight, vec3(.006, .0065, .009) * (1. + .54 * ripple), night);
    water += lamps * smoothstep(.27, .95, night) * front * streaks * max(.04, .65 + 1.42 * ripple);
    gl_FragColor = vec4(water, 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const headlights = `
  vec2 pixel = fwidth(localPoint.xy);
  float bulb = band(abs(localPoint.x) - .66, .16, pixel.x) * band(localPoint.y - .63, .09, pixel.y);
  vec3 lens = localPoint.z > 0. ? vec3(2., 1.84, 1.53) : vec3(1.1, .038, .009);
  float endFace = step(2.16, abs(localPoint.z));
  totalEmissiveRadiance += lightsOn * lens * bulb * endFace * (1. - smoothstep(.6, 2., max(pixel.x, pixel.y)));
`;


function surface(kind: string, colour: string, plaza: number, stride: number, water: boolean): MeshStandardMaterial {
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
    shader.uniforms.squareSize = { value: [plaza, stride] };
    shader.uniforms.waterfront = { value: Number(water) };
    const shared = coordinates + (building ? "varying vec4 wall; varying vec2 address;\n" : "");
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\n" + shared + (building ? "attribute vec4 profile;\n" : ""))
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        localPoint = position;
        site = (instanceMatrix * vec4(position, 1.)).xyz;
        ${building ? wallVertex : ""}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\n" + shared + filters)
      .replace("#include <color_fragment>", `#include <color_fragment>
        {
          float lightsOn = lampAmount * smoothstep(.24, .95, nightAmount);
          ${colour}
        }`)
      .replace("#include <opaque_fragment>", `${building || kind === "ground" || kind === "far" || kind === "roof" ? air : ""}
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
 * @param choice - The room to leave in the middle, the height of what stands there, and whether there is water.
 * @returns The group to add, and `dispose`.
 * @example
 * ```ts no-run
 * import { createPlace } from "@johnmorrisdotca/tatemono-towers/three";
 *
 * const place = createPlace({ clear: 40, height: 540, water: true });
 * place.dispose();
 * ```
 */
export function createPlace({ clear, height, water = false, seed = 17 }: PlaceChoice): Place {
  const object = new Group();
  const plaza = Math.max(0, clear) + 24;
  const centre = plaza + 7;
  const edge = centre + 3840;
  const shore = water ? plaza + 260 : edge;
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
  function finish(kind: string, colour = ""): MeshStandardMaterial {
    const material = surface(kind, colour, plaza, stride, water);
    materials.add(material);
    return material;
  }
  function batch(shape: BufferGeometry, material: MeshStandardMaterial | ShaderMaterial, limit: number, near = true) {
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
      return mesh.count++;
    };
    return Object.assign(put, { mesh });
  }
  const ground = finish("ground", pavement);
  const apron = batch(box, ground, 1);
  apron(0, -.1, 0, 2 * plaza, .2, 2 * plaza, 0xffffff);
  const reach = centre + 320;
  const nearEnd = Math.min(reach, shore);
  const road = new PlaneGeometry().rotateX(-Math.PI / 2);
  const nearRoad = batch(road, ground, 4);
  const farRoad = batch(road, ground, 4, false);
  nearRoad(0, -.15, -(reach + plaza) / 2, 2 * reach, 1, reach - plaza, 0xffffff);
  nearRoad(0, -.15, (nearEnd + plaza) / 2, 2 * reach, 1, nearEnd - plaza, 0xffffff);
  farRoad(0, -.15, -(edge + reach) / 2, 2 * edge, 1, edge - reach, 0xffffff);
  if (!water) farRoad(0, -.15, (edge + reach) / 2, 2 * edge, 1, edge - reach, 0xffffff);
  for (const side of [-1, 1]) {
    nearRoad(side * (reach + plaza) / 2, -.15, 0, reach - plaza, 1, 2 * plaza, 0xffffff);
    farRoad(side * (edge + reach) / 2, -.15, (nearEnd - reach) / 2, edge - reach, 1, reach + nearEnd, 0xffffff);
  }

  const solid = finish("solid");
  const fittings = batch(box, solid, 184 + 125);
  const lamp = batch(box, finish("lamps", `
    float lens = 1. - smoothstep(-.38, .28, localPoint.y);
    totalEmissiveRadiance += lightsOn * lens * vec3(5., 3.65, 1.94);
  `), 125);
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
  const halo = batch(new PlaneGeometry(), bloom, 125, false);
  function lantern(x: number, y: number, z: number, turn: number): void {
    fittings(x, y + 3.2, z, .135, 6.4, .135, 0x444849);
    const u = x + .61 * Math.sin(turn), v = z + .61 * Math.cos(turn);
    lamp(u, y + 6.42, v, .46, .25, 1.58, 0x818787, turn);
    halo(u, y + 6.32, v, 6, 6, 6, 0xffffff);
  }

  const foliage = new IcosahedronGeometry(1, 0);
  const vertices = foliage.getAttribute("position");
  foliage.setAttribute("normal", vertices.clone());
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i), y = vertices.getY(i), z = vertices.getZ(i);
    const r = 1 + .19 * Math.sin(5 * x + 7 * z) * Math.cos(4 * y - x);
    vertices.setXYZ(i, x * r + .13 * y, y * r, z * r);
  }
  const crown = batch(foliage, finish("leaves", `
    diffuseColor.rgb *= .83 + .38 * localPoint.y;
    totalEmissiveRadiance += lightsOn * vec3(.011, .006, .001) * (1. - localPoint.y);
  `), 184 * 3);
  function tree(x: number, z: number, y: number, size: number): void {
    const height = size * (.79 + random() * .85);
    const top = y + 2.05 + height;
    const bark = .086 * size;
    fittings(x, (y + top) / 2, z, bark, top - y, bark, 0x504236);
    const green = pick(greens);
    const theta = random() * Math.PI;
    crown(x, top, z, size, height, size * .86, green, theta);
    for (const side of [-1, 1]) {
      const r = size * (.53 + random() * .35);
      const angle = theta + random() * .68;
      crown(x + side * size * .63 * Math.cos(angle), top - .38 * height * random(),
        z + side * size * .63 * Math.sin(angle), r, height * (.49 + .36 * random()), .92 * r,
        random() < .68 ? green : pick(greens), angle);
    }
  }

  const skyline = Array.from({ length: 6 }, () => new Vector4(0, 0, 0, 1));
  if (water) {
    const river = new ShaderMaterial({
      uniforms: { ...HOUR, shore: { value: shore }, skyline: { value: skyline } },
      vertexShader: `
        varying vec3 ray;
        varying vec3 site;
        void main() {
          vec4 point = instanceMatrix * vec4(position, 1.);
          site = point.xyz;
          vec4 seen = modelViewMatrix * point;
          ray = seen.xyz * mat3(modelViewMatrix);
          gl_Position = projectionMatrix * seen;
        }
      `,
      fragmentShader: waterFragment,
    });
    materials.add(river);
    batch(road, river, 1, false)(0, -1.35, (shore + edge) / 2, 2 * edge, 1, edge - shore, 0xffffff);
    batch(box, solid, 1, false)(0, -.8, shore - .45, 2 * edge, 1.52, .9, 0x737679);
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
      lantern(avenue + side * 13, -.15, i * 20, -side * Math.PI / 2);
    }
    for (let i = -8; i < 8; i++) {
      if (random() < .24) continue;
      tree(avenue + side * 14, i * 18 + random() * 9, -.15, 2.8 + random() * 1.72);
    }
  }
  const park = batch(road, solid, 2);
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
  const middle = streets(336, false);
  const distant = batch(box, finish("far", `
    diffuseColor.rgb *= .39 + .27 * smoothstep(0., 90., site.y);
    totalEmissiveRadiance += vec3(.024, .017, .01) * lightsOn;
  `), 416 + 152 + 504, false);
  type Part = { mesh: InstancedMesh; at: number; built: Matrix4 };
  const lots: {
    mesh: InstancedMesh; at: number; x: number; z: number; h: number;
    w: number; d: number; stood: number; top: number; parts: Part[];
  }[] = [];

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
    const taper = pitch === 80 ? 1 : Math.min(1, 1100 / range);
    const storeys = Math.max(2, Math.round(Math.min(scale * .48, peak) * taper / floor));
    const stepped = near && (kind === 7 || kind === 11) && storeys >= 10;
    const h = floor * (stepped ? Math.round(storeys * .72) : storeys);
    const code = random() * 901;
    const parts: Part[] = [];
    let top = h;
    function attach(put: typeof plant, at: number, high: number): void {
      const built = new Matrix4();
      put.mesh.getMatrixAt(at, built);
      parts.push({ mesh: put.mesh, at, built });
      top = Math.max(top, high);
    }
    function section(put: typeof close, base: number, height: number, width: number, depth: number): number {
      const at = put(x, base + height / 2 - .15, z, width, height, depth, colour);
      put.profile.setXYZW(at, kind, bayWidths[kind]!, floor, code + base);
      return at;
    }
    const walls = near ? close : middle;
    const mesh = pitch === 80 ? walls.mesh : distant.mesh;
    const at = pitch === 80 ? section(walls, 0, h, w, d) : distant(x, h / 2 - .15, z, w, h, d, colour);

    if (near) {
      function block(dx: number, dz: number, base: number, width: number, height: number, depth: number, tint: number): void {
        attach(plant, plant(x + dx, base + height / 2 - .15, z + dz, width, height, depth, tint), base + height);
      }
      if (stepped) {
        const neck = Math.round(storeys * .91) * floor;
        attach(close, section(close, h, neck - h, .8 * w, .84 * d), neck);
        attach(close, section(close, neck, storeys * floor - neck, .59 * w, .61 * d), storeys * floor);
      }
      if (kind === 5 || kind === 6) {
        const shape = kind === 5 ? gable : mansard;
        const rise = Math.min(.26 * w, 6.1);
        attach(shape, shape(x, h + rise / 2 - .15, z, w + .62, rise, d + .56, pick([0x454954, 0x63443d, 0x48595a])), h + rise);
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
          attach(tanks, tanks(x + u, base + 4.35, z + v, 4.3, 4.1, 4.3, 0x715541), base + 6.55);
          attach(lids, lids(x + u, base + 6.95, z + v, 4.67, 1.1, 4.67, 0x46454a), base + 7.65);
        } else if (random() < (tall ? .76 : .18)) {
          block(-.1 * w, 0, base + cap, .26, 3.6 + 9 * random(), .26, 0x495056);
        }
      }
    }
    lots.push({ mesh, at, x, z, h, w, d, stood: top, parts, top });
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
          const w = dx * (.68 + .29 * random()), d = dz * (.68 + .29 * random());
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

  const small = [crown, lamp, halo, walker, fittings, car, bus].map(({ mesh }) => ({
    mesh, built: Float32Array.from(mesh.instanceMatrix.array), hidden: new Uint8Array(mesh.count),
  }));
  // A view can be cleared before the first draw. Keep bounds for the full city.
  for (const mesh of instances) mesh.computeBoundingSphere();

  function reflections(): void {
    for (const point of skyline) point.set(0, 0, 0, 1);
    for (const lot of lots) {
      if (lot.z < -280 || Math.abs(lot.x) >= 330 || lot.stood <= 0) continue;
      const point = skyline[Math.floor((lot.x + 330) / 110)]!;
      if (lot.stood + .16 * lot.z > point.w + .16 * point.y) {
        point.set(lot.x, lot.z, Math.min(33, lot.w * .51), lot.stood);
      }
    }
  }
  if (water) reflections();
  const step = (a: number, b: number, v: number): number => {
    const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };

  function clearFor(eye: { x: number; y: number; z: number }): void {
    const away = Math.hypot(eye.x, eye.z);
    const ax = away > 0 ? eye.x / away : 0;
    const az = away > 0 ? eye.z / away : 1;
    const share = .06 + .22 * step(1.5 * height, Math.max(1, 5 * height), away);
    const width = Math.max(1, clear + Math.min(86, .045 * away));
    const dirty = new Set<InstancedMesh>();
    for (const lot of lots) {
      const along = lot.x * ax + lot.z * az;
      const radius = (lot.w * Math.abs(ax) + lot.d * Math.abs(az)) / 2 + .5;
      const off = Math.abs(lot.x * az - lot.z * ax) - (lot.w * Math.abs(az) + lot.d * Math.abs(ax)) / 2 - .5;
      let allowed = lot.top;
      if (away > 0 && along + radius > 0 && along - radius < away && off < 1.5 * width) {
        const edge = along + (eye.y < share * height ? radius : -radius);
        const t = Math.max(0, Math.min(1, edge / away));
        const sight = Math.max(0, share * height * (1 - t) + eye.y * t);
        if (sight < allowed) {
          const crop = sight - Math.min(.25 * sight, allowed - sight) * Math.abs(Math.sin(lot.x + lot.z));
          allowed = crop + step(width, 1.5 * width, off) * (allowed - crop);
        }
      }
      const dx = Math.max(0, Math.abs(lot.x - eye.x) - lot.w / 2);
      const dz = Math.max(0, Math.abs(lot.z - eye.z) - lot.d / 2);
      if (Math.hypot(dx, dz) < 70 && eye.y < lot.top + 40) allowed = 0;
      if (allowed < lot.top) allowed = Math.min(allowed, lot.h);
      if (allowed === lot.stood) continue;
      lot.stood = allowed;
      const h = Math.min(allowed, lot.h);
      transform.makeScale(lot.w, h, lot.d).setPosition(lot.x, h / 2 - .15, lot.z);
      if (h === 0) transform.makeScale(0, 0, 0);
      lot.mesh.setMatrixAt(lot.at, transform);
      dirty.add(lot.mesh);
      for (const part of lot.parts) {
        part.mesh.setMatrixAt(part.at, allowed === lot.top ? part.built : transform.makeScale(0, 0, 0));
        dirty.add(part.mesh);
      }
    }
    if (water && dirty.size) reflections();
    for (const { mesh, built, hidden } of small) {
      for (let i = 0; i < mesh.count; i++) {
        const offset = 16 * i;
        const near = Number(Math.hypot(built[offset + 12]! - eye.x, built[offset + 13]! - eye.y, built[offset + 14]! - eye.z) < 80);
        if (near === hidden[i]) continue;
        hidden[i] = near;
        mesh.setMatrixAt(i, near ? transform.makeScale(0, 0, 0) : transform.fromArray(built, offset));
        dirty.add(mesh);
      }
    }
    for (const mesh of dirty) mesh.instanceMatrix.needsUpdate = true;
  }
  return {
    object,
    clearFor,
    dispose() {
      object.removeFromParent();
      for (const mesh of instances) mesh.dispose();
      for (const shape of geometry) shape.dispose();
      for (const material of materials) material.dispose();
      object.clear();
    },
  };
}
