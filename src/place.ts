// A square of paving, streets and a skyline in metres. The lots grow coarser
// towards the horizon. Only the first few streets take part in the shadow map.
import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, Group, IcosahedronGeometry,
  InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry,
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
 * ```ts
 * import { createPlace, type Place } from "@johnmorrisdotca/tatemono-towers/three";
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
  float line = band(fract(phase + .5) - .5, radius, pixel);
  return mix(line, 2. * radius, smoothstep(.28, .85, pixel));
}
`;

const air = `
  float rangeToEdge = length(site.xz);
  float veil = 1. - exp(-.00042 * max(0., rangeToEdge - 170.));
  float towards = max(0., dot(normalize(-vViewPosition), mat3(viewMatrix) * skyDirection));
  vec3 horizon = mix(vec3(.49, .59, .72), vec3(.013, .023, .049), nightAmount);
  horizon += .13 * skyLight * towards * towards * (1. - nightAmount);
  outgoingLight = mix(outgoingLight, horizon, veil);
`;

const facade = `
  vec2 span = wall.xy;
  vec2 pixel = fwidth(span);
  float bay = repeatBand(span.x - .5, mix(.29, .45, wall.z), pixel.x);
  float floorGlass = mix(.27, .39, wall.z);
  float strip = repeatBand(span.y - .54, floorGlass, pixel.y);
  float pane = bay * strip * wall.w;
  vec2 room = floor(span) + floor(wall.z * 857.);
  float detail = 1. - smoothstep(.22, .85, max(pixel.x, pixel.y));
  float blind = mix(.5, sampleLot(room), detail);
  float cornice = repeatBand(span.y, .042, pixel.y);
  diffuseColor.rgb *= 1. - wall.w * (.15 * cornice + .24 * exp(-site.y * .11));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.068, .102, .135) * (.73 + .54 * blind), pane);
  float suite = sampleLot(vec2(floor(room.x / 3.), room.y));
  float power = smoothstep(.72, .82, .78 * suite + .22 * blind);
  float occupied = mix(.154, power, detail);
  vec3 lampTint = mix(vec3(.64, .47, .29), vec3(.4, .48, .53), wall.z);
  totalEmissiveRadiance += lampTint * occupied * pane * lightsOn;
`;

const pavement = `
  vec2 p = abs(site.xz);
  vec2 pixel = fwidth(site.xz);
  float plaza = squareSize.x;
  float radius = max(p.x, p.y);
  vec2 inset = p - (plaza + 7.);
  float pitch = 80. * (1. + step(640., max(inset.x, inset.y)) + 2. * step(1600., max(inset.x, inset.y)));
  vec2 roads = abs(inset - pitch * max(vec2(0.), floor(inset / pitch + .5)));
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
  float lane = band(crossRoad, .072, dx)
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
  totalEmissiveRadiance += lightsOn * vec3(1., .73, .45) * (.18 * pool * pool + .032 * apron);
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

const waterNormal = `
  vec2 wave = site.xz * vec2(.18, .86);
  float chop = swell(wave * .16);
  vec3 slope = vec3(.054 * swell(wave.yx * vec2(.51, 1.4)) + .026 * chop, 0.,
                    .12 * swell(wave) + .072 * chop);
  normal = normalize(normal + mat3(viewMatrix) * slope);
`;

const headlights = `
  vec2 pixel = fwidth(localPoint.xy);
  float bulb = band(abs(localPoint.x) - .66, .16, pixel.x) * band(localPoint.y - .63, .09, pixel.y);
  vec3 lens = localPoint.z > 0. ? vec3(2., 1.84, 1.53) : vec3(1.1, .038, .009);
  float endFace = step(2.16, abs(localPoint.z));
  totalEmissiveRadiance += lightsOn * lens * bulb * endFace * (1. - smoothstep(.6, 2., max(pixel.x, pixel.y)));
`;

// Each kind has its own program key. Dimensions and the hour stay uniforms.
function surface(kind: string, colour: string, plaza: number, stride: number): MeshStandardMaterial {
  const water = kind === "water";
  const building = kind === "buildings";
  const material = new MeshStandardMaterial({
    roughness: water ? 0.105 : 0.82,
    metalness: water ? 0.32 : 0,
    color: water ? 0x264052 : 0xffffff,
    vertexColors: kind === "traffic" || kind === "people",
  });
  material.customProgramCacheKey = () => "place-" + kind;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.nightAmount = HOUR.night;
    shader.uniforms.lampAmount = HOUR.lamps;
    shader.uniforms.skyDirection = HOUR.sun;
    shader.uniforms.skyLight = HOUR.light;
    shader.uniforms.squareSize = { value: [plaza, stride] };
    const shared = coordinates + (building ? "varying vec4 wall;\n" : "");
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\n" + shared)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        localPoint = position;
        site = position;
        #ifdef USE_INSTANCING
          site = (instanceMatrix * vec4(position, 1.)).xyz;
        #endif
        ${building ? `
          vec3 size = vec3(instanceMatrix[0].x, instanceMatrix[1].y, instanceMatrix[2].z);
          float style = fract(dot(instanceMatrix[3].xz, vec2(.153, .279)));
          vec2 extent = vec2(mix(size.x, size.z, abs(normal.x)), size.y);
          vec2 bays = max(vec2(1.), floor(extent / vec2(2.1 + style, 3.5) + .5));
          wall = vec4(uv * bays, style, 1. - abs(normal.y));
        ` : ""}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\n" + shared + filters + (water ? ripples : ""))
      .replace("#include <color_fragment>", `#include <color_fragment>
        float lightsOn = lampAmount * smoothstep(0., .65, nightAmount);
        ${colour}`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${water ? waterNormal : ""}`)
      .replace("#include <opaque_fragment>", `${building || kind === "ground" ? air : water ? "outgoingLight *= 1. - .8 * nightAmount;" : ""}\n#include <opaque_fragment>`);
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

const walls = [0x968c81, 0x827d75, 0x8f7469, 0x78838c, 0x698197, 0x89979f, 0xa29e92, 0x747c83];
const coats = [0x525766, 0x454954, 0x908a81, 0xc3b19a, 0x967263, 0x546b78];
const paint = [0xc8c8c2, 0x66737c, 0x3b434a, 0x86544c, 0xa6a7a5, 0x526779];


/**
 * Make a still neighbourhood centred on the origin, with the ground at 0.
 *
 * @param choice - The room to leave in the middle, the height of what stands there, and whether there is water.
 * @returns The group to add, and `dispose`.
 * @example
 * ```ts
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
  const materials = new Set<MeshStandardMaterial>();
  const instances: InstancedMesh[] = [];
  const transform = new Matrix4();
  const tint = new Color();
  const box = new BoxGeometry();
  function finish(kind: string, colour = ""): MeshStandardMaterial {
    const material = surface(kind, colour, plaza, stride);
    materials.add(material);
    return material;
  }
  function batch(shape: BufferGeometry, material: MeshStandardMaterial, limit: number, near = true) {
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
  // the buildings, so that those in the way of a viewer can be cut down, each with the plant room on its roof
  const lots: { mesh: InstancedMesh; at: number; x: number; z: number; h: number; half: number; roof?: number; stood: number }[] = [];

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
  const foliage = new IcosahedronGeometry(1, 1);
  const vertices = foliage.getAttribute("position");
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i), y = vertices.getY(i), z = vertices.getZ(i);
    const r = 1 + .105 * Math.sin(6 * x + 5 * z) * Math.cos(7 * y - 2 * x);
    vertices.setXYZ(i, x * r, y * r, z * r);
  }
  const leaves = finish("leaves", "diffuseColor.rgb *= .86 + .26 * localPoint.y;");
  const greens = [0x526244, 0x40563f, 0x62734a, 0x465d49];
  const solid = finish("solid");
  if (water) {
    const sea = new PlaneGeometry(2 * edge, edge - shore).rotateX(-Math.PI / 2).translate(0, -1.35, (edge + shore) / 2);
    geometry.add(sea);
    object.add(new Mesh(sea, finish("water")));
    const quay = batch(box, solid, 45, false);
    quay(0, -.8, shore - .45, 2 * edge, 1.52, .9, 0x737679);
    const row = batch(foliage, leaves, 44, false);
    for (let i = -22; i < 22; i++) {
      const x = (i + .5) * 13 + 4 * (random() - .5);
      const r = 2.1 + 1.25 * random();
      // trees come in clumps with gaps between, not as a row of dots
      if (random() < .3) continue;
      const size = r * (.7 + .9 * random());
      quay(x, 1.75, shore - 3.4, .31, 3.8, .31, 0x504940);
      row(x, 1.6 + size, shore - 3.4, size * 1.3, size, .9 * size, pick(greens), random() * 6.28);
    }
  }

  const fittings = batch(box, solid, 242 + 112);
  const buildings = finish("buildings", facade);
  const close = batch(box, buildings, 242);
  const distant = batch(box, buildings, 3312, false);
  // Three nested grids, with two lots per inner block and four on the outskirts.
  function district(first: number, last: number, pitch: number): void {
    function start(i: number): number {
      return i === 0 ? -centre : i > 0 ? centre + (i - 1) * pitch : -centre + i * pitch;
    }
    for (let i = -last; i <= last; i++) {
      for (let j = -last; j <= last; j++) {
        const ring = Math.max(Math.abs(i), Math.abs(j));
        if (ring <= first) continue;
        const x0 = start(i) + 10, z0 = start(j) + 10;
        const width = (i === 0 ? 2 * centre : pitch) - 20;
        const depth = Math.min((j === 0 ? 2 * centre : pitch) - 20, shore - 9 - z0);
        if (depth < 18) continue;
        const outer = pitch === 320;
        const divideX = outer || width > depth || (width === depth && random() < .5);
        const nx = divideX ? 2 : 1, nz = outer || !divideX ? 2 : 1;
        const near = pitch === 80 && ring <= 5;
        const put = near ? close : distant;
        for (let a = 0; a < nx; a++) {
          for (let b = 0; b < nz; b++) {
            const w = width / nx * ((outer ? .79 : .59) + .18 * random());
            const d = depth / nz * ((outer ? .79 : .59) + .18 * random());
            const x = x0 + width / nx * a + w / 2 + (width / nx - w) * random();
            const z = z0 + depth / nz * b + d / 2 + (depth / nz - d) * random();
            const range = Math.hypot(Math.max(0, Math.abs(x) - w / 2), Math.max(0, Math.abs(z) - d / 2));
            if (range < 150 || (pitch === 80 && random() < .09)) continue;
            const high = range > 310 && range < 950 && random() < .064;
            const fraction = high ? .24 + .11 * random() : .029 + .15 * random() ** 2;
            const taper = Math.min(1, 850 / range);
            const h = Math.min(height, 650) * fraction * taper;
            const at = put(x, h / 2 - .15, z, w, h, d, pick(walls));
            const lot: (typeof lots)[number] = { mesh: put.mesh, at, x, z, h, half: Math.max(w, d) / 2, stood: h };
            lots.push(lot);
            if (near && h > 6) {
              const cap = Math.min(3.4, h * .1);
              lot.roof = fittings(x + .11 * w, h + cap / 2 - .15, z - .13 * d, .32 * w, cap, .27 * d, 0x707476);
            }
          }
        }
      }
    }
  }
  district(0, 8, 80);
  district(4, 10, 160);
  district(5, 12, 320);

  const count = pairs * 8;
  const crown = batch(foliage, leaves, count);
  const lamp = batch(box, finish("lamps", `
    float lens = 1. - smoothstep(-.4, .05, localPoint.y);
    float footprint = length(fwidth(localPoint));
    totalEmissiveRadiance += lightsOn * lens * vec3(3., 2.38, 1.62) * (1. - smoothstep(.85, 4., footprint));
  `), count);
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
      at(fittings, t, 3.2, plaza - 1.1, .13, 6.4, .13, 0x5d6467);
      at(lamp, t, 6.42, plaza - .45, .43, .22, 1.57, 0x939795);
      const trunk = t + (random() - .5) * 5;
      const r = plaza - 6 - random() * 1.8;
      const size = 2.15 + random() * 1.1;
      at(fittings, trunk, 1.94, r, .28, 3.88, .28, 0x58493e);
      at(crown, trunk, 2.4 + size, r, size, size * 1.07, size * .91, pick(greens), random() * 6.28);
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
  // the roofs as built, to put back
  const roofs = new Map<number, Matrix4>();
  for (const { roof } of lots) {
    if (roof === undefined) continue;
    const built = new Matrix4();
    fittings.mesh.getMatrixAt(roof, built);
    roofs.set(roof, built);
  }
  const small = [crown.mesh, lamp.mesh, walker.mesh, fittings.mesh].map((mesh) => ({ mesh, built: Float32Array.from(mesh.instanceMatrix.array) }));
  const step = (a: number, b: number, v: number): number => {
    const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  // A sight line runs from the eye to a little way up the thing in the middle, low for a viewer in the streets and higher for one far off, as
  // photographs have it; a building in its path is no taller than the line, and one the eye would be standing in is gone.
  function clearFor(eye: { x: number; y: number; z: number }): void {
    const away = Math.hypot(eye.x, eye.z);
    const [ax, az] = away > 1 ? [eye.x / away, eye.z / away] : [0, 1];
    const share = .06 + .22 * step(1.5 * height, 5 * height, away);
    const width = Math.max(0, clear) + .06 * away;
    for (const lot of lots) {
      const along = lot.x * ax + lot.z * az;
      const off = Math.abs(lot.x * az - lot.z * ax) - lot.half;
      let allowed = lot.h;
      if (along > -clear && along < away + lot.half && off < 1.5 * width) {
        const sight = Math.max(3, eye.y + (share * height - eye.y) * Math.max(0, Math.min(1, (away - along) / away)));
        if (lot.h > sight) allowed = sight + step(width, 1.5 * width, off) * (lot.h - sight);
      }
      if (Math.hypot(lot.x - eye.x, lot.z - eye.z) - lot.half < 70 && eye.y < lot.h + 40) allowed = 0;
      if (Math.abs(allowed - lot.stood) < .01) continue;
      lot.stood = allowed;
      lot.mesh.getMatrixAt(lot.at, transform);
      transform.elements[5] = allowed;
      transform.elements[13] = allowed / 2 - .15;
      lot.mesh.setMatrixAt(lot.at, transform);
      lot.mesh.instanceMatrix.needsUpdate = true;
      if (lot.roof === undefined) continue;
      if (allowed < lot.h - .01) fittings.mesh.setMatrixAt(lot.roof, transform.makeScale(0, 0, 0));
      else fittings.mesh.setMatrixAt(lot.roof, roofs.get(lot.roof)!);
      fittings.mesh.instanceMatrix.needsUpdate = true;
    }
    // posts, trees, people and cars right in front of the lens
    for (const { mesh, built } of small) {
      for (let i = 0; i < mesh.count; i++) {
        if (mesh === fittings.mesh && roofs.has(i)) continue;
        transform.fromArray(built, 16 * i);
        const [x, y, z] = [transform.elements[12]!, transform.elements[13]!, transform.elements[14]!];
        if (Math.hypot(x - eye.x, y - eye.y, z - eye.z) < 30) transform.makeScale(0, 0, 0);
        mesh.setMatrixAt(i, transform);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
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
