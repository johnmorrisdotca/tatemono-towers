import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

const concrete = "kuwaitTowersConcrete";
const plinth = "kuwaitTowersPlinth";
const steel = "kuwaitTowersSteel";
const rim = "kuwaitTowersRim";
const frame = "kuwaitTowersFrame";
const glass = "kuwaitTowersGlass";
const sky = "kuwaitTowersSkyGlass";
const enamel = "kuwaitTowersEnamel";
const scales = [
  enamel, "kuwaitTowersSea", "kuwaitTowersMist", "kuwaitTowersTurquoise",
  "kuwaitTowersBlue", enamel, "kuwaitTowersJade", "kuwaitTowersSilver",
  "kuwaitTowersIndigo", "kuwaitTowersMist", "kuwaitTowersSea", enamel,
] as const;
const tau = 2 * Math.PI;
const lightSides = 10;

type Axis = readonly [x: number, z: number];
type Profile = readonly (readonly [radius: number, y: number])[];
const main: Axis = [24, -4];
const water: Axis = [-26.7, -9];
const lights: Axis = [-13.6, 19.5];

function point([x, z]: Axis, r: number, y: number, angle: number): Vec3 {
  return [x + r * Math.sin(angle), y, z + r * Math.cos(angle)];
}

interface Sphere {
  axis: Axis;
  centre: number;
  radius: number;
}

const restaurant: Sphere = { axis: main, centre: 75.2, radius: 17.25 };
const lookout: Sphere = { axis: main, centre: 125.4, radius: 9.55 };
const tank: Sphere = { axis: water, centre: 70.3, radius: 14.55 };

function section({ centre, radius }: Sphere, y: number): number {
  return Math.sqrt(radius ** 2 - (y - centre) ** 2);
}

// The enamel discs lap over the course below, with the rounded edges standing proud.
function cladding(out: Builder, full: boolean, sphere: Sphere, low: number, high: number): void {
  const { axis, centre, radius } = sphere;
  const start = Math.asin((low - centre) / radius);
  const sweep = Math.asin((high - centre) / radius) - start;
  const rows = Math.ceil(full ? sweep * radius / 1.18 : sweep / (Math.PI / 6));
  const sides = full ? 80 : lightSides;
  const rings = Array.from({ length: rows + 1 }, (_, i) => {
    const a = start + sweep * i / rows;
    return Array.from({ length: sides }, (_, j) =>
      point(axis, radius * Math.cos(a), centre + radius * Math.sin(a), tau * j / sides));
  });
  out.skin(enamel, rings, { shade: () => full ? 0.51 : 1 });
  if (!full) return;

  const courses = Math.round(sweep * radius / 0.425);
  const pitch = sweep / courses;
  for (let i = 0; i < courses; i++) {
    const latitude = start + i * pitch;
    const count = Math.round(tau * radius * Math.cos(latitude + pitch / 2) / 0.64);
    const step = tau / count;
    for (let j = 0; j < count; j++) {
      const bearing = step * (j + (i % 2) / 2);
      const at = (u: number, v: number, lift: number): Vec3 => {
        const a = latitude + pitch * v;
        const r = radius + lift;
        return point(axis, r * Math.cos(a), centre + r * Math.sin(a), bearing + step * u);
      };
      const noise = Math.sin(71.13 * i + 91.37 * j + centre) * 43758.5453;
      const tile = scales[Math.floor((noise - Math.floor(noise)) * scales.length)]!;
      const shade = 0.94 + 0.06 * Math.cos(13 * j + 19 * i);
      const left = at(-0.498, 0.32, 0.05);
      const right = at(0.498, 0.32, 0.05);
      const top = i === courses - 1 ? 1 : 1.33;
      out.quad(tile, left, at(-0.19, 0, 0.058), at(0.19, 0, 0.058), right, shade * 0.94);
      out.quad(tile, left, right, at(0.498, top, -0.035), at(-0.498, top, -0.035), shade);
    }
  }
}

// The viewing room has alternating rows of triangular panes and six-way joints.
function windows(out: Builder, full: boolean, sphere: Sphere, low: number, high: number, rows: number): void {
  const { axis } = sphere;
  const bays = full ? (rows === 1 ? 56 : 30) : lightSides;
  const r = (y: number) => section(sphere, y);
  if (!full) {
    out.turned(glass, [[r(low), low], [r(high), high]], ...axis, bays);
    return;
  }
  const node = (i: number, j: number, offset = 0): Vec3 => {
    const y = low + (high - low) * i / rows;
    return point(axis, r(y) + offset, y, tau * (j + i / 2) / bays);
  };
  for (let i = 0; i <= rows; i++) {
    for (let j = 0; j < bays; j++) {
      const a = node(i, j);
      const b = node(i, j + 1);
      out.stick(rim, a, b, 0.085, 0.105);
      if (rows > 1) out.tube(steel, node(i, j, -0.04), node(i, j, 0.12), 0.32);
      if (i === rows) continue;
      const c = node(i + 1, j);
      const d = node(i + 1, j - 1);
      const shade = 0.87 + 0.12 * Math.sin(4.2 * j + i + low);
      out.tri(glass, a, b, c, shade);
      out.tri(rows > 1 ? sky : glass, a, c, d, shade * 0.9);
      out.stick(rim, a, c, 0.075, 0.095);
      out.stick(rim, a, d, 0.075, 0.095);
    }
  }
  for (const y of [low, high]) {
    const edge = r(y);
    out.turned(frame, [
      [edge - 0.32, y - 0.14], [edge + 0.17, y - 0.14],
      [edge + 0.17, y + 0.11], [edge - 0.32, y + 0.11],
    ], ...axis, bays);
    out.turned(rim, [[edge + 0.18, y + 0.02], [edge + 0.18, y + 0.09]], ...axis, bays);
  }
}

function diningBelt(out: Builder, full: boolean): void {
  windows(out, full, restaurant, 76.9, 80, 1);
  windows(out, full, restaurant, 81.55, 84.15, 1);
  const profile: Profile = full ? [
    [16.45, 80], [17.44, 80.09], [17.51, 80.24], [17.42, 80.39],
    [16.59, 80.6], [16.33, 81.23], [16.72, 81.31], [16.72, 81.5], [15.8, 81.55],
  ] : [[section(restaurant, 80), 80], [section(restaurant, 81.55), 81.55]];
  out.turned(rim, profile, ...main, full ? 112 : lightSides, (i) => i === 0 && full ? 0.56 : 1);
  if (!full) return;
  out.turned(steel, [[16.57, 80.7], [16.4, 81.11]], ...main, 112);
  for (let j = 0; j < 56; j++) {
    const a = tau * j / 56;
    out.stick(frame, point(main, 16.52, 80, a), point(main, 17.41, 80.13, a), 0.09);
  }
}

function foot(out: Builder, axis: Axis, radius: number): void {
  const front = axis === main;
  const wide = radius + (front ? 2.1 : 0.62);
  out.turned(plinth, [
    [wide + 0.48, 0], [wide + 0.48, 0.16], [wide + 0.2, 0.16],
    [wide + 0.2, 0.32], [wide, 0.32], [wide, 0.48], [radius - 0.1, 0.48],
  ], ...axis, 64);
  if (!front) {
    out.turned(concrete, [[wide - 0.1, 0.48], [radius - 0.1, 2.55]], ...axis, 64);
    const z = axis[1] + radius;
    out.box(frame, [axis[0] - 0.91, 0.48, z - 0.3], [axis[0] + 0.91, 2.98, z + 0.44]);
    for (const s of [-1, 1]) {
      out.pane(steel, [axis[0] + s * 0.43 - 0.41, 0.51, z + 0.45], [0.82, 0, 0], [0, 2.4, 0]);
      out.stick(rim, [axis[0] + s * 0.12, 1.37, z + 0.47], [axis[0] + s * 0.12, 1.85, z + 0.47], 0.045);
    }
    return;
  }
  const wall = radius + 0.89;
  for (let j = 0; j < 36; j++) {
    const a = tau * j / 36;
    const b = tau * (j + 1) / 36;
    const left = point(axis, wall, 0.48, a);
    const right = point(axis, wall, 0.48, b);
    const edge: Vec3 = [right[0] - left[0], 0, right[2] - left[2]];
    out.pane(j % 9 < 2 ? sky : glass, left, edge, [0, 3.36, 0], 0.78);
    out.stick(rim, left, point(axis, wall, 3.84, a), 0.105);
    out.stick(steel, point(axis, wall, 3.02, a), point(axis, wall, 3.02, b), 0.1);
    if (j % 9 < 2) out.stick(rim, point(axis, wall, 0.5, a), point(axis, wall, 0.5, b), 0.11);
  }
  out.turned(concrete, [
    [wall - 0.2, 3.76], [wide + 0.6, 3.76], [wide + 0.6, 4.08],
    [radius + 0.5, 4.51], [radius - 0.25, 6.22],
  ], ...axis, 72, (i) => i === 0 ? 0.58 : 1);
  out.turned(steel, [[wide + 0.61, 3.83], [wide + 0.61, 3.92]], ...axis, 72);
}

// A projecting flange and short braces mark the change from white concrete to metal.
function shaft(out: Builder, full: boolean, axis: Axis, base: number, neck: number, joint: number, tip: number): void {
  if (!full) {
    const sides = 8;
    out.turned(concrete, [[base, 0], [neck, joint]], ...axis, sides);
    for (let i = 0; i < sides; i++) {
      out.tri(steel, point(axis, neck, joint, tau * i / sides),
        point(axis, neck, joint, tau * (i + 1) / sides), [axis[0], tip, axis[1]]);
    }
    return;
  }
  foot(out, axis, base);
  const radius = (y: number) => base + (neck - base) * y / joint;
  const spans = axis === main ? [[0, 60], [91, 118], [133, joint]] as const
    : axis === water ? [[0, 57], [84, joint]] as const : [[0, joint]] as const;
  for (const [bottom, top] of spans) {
    const count = Math.ceil((top - bottom) / 4);
    const profile = Array.from({ length: count + 1 }, (_, i): [number, number] => {
      const y = bottom + (top - bottom) * i / count;
      return [radius(y), y];
    });
    out.turned(concrete, profile, ...axis, 48, (i, j) => 0.985 + 0.014 * Math.cos(i * 19 + Math.floor(j / 3) * 7));
  }
  out.turned(frame, [
    [neck - 0.1, joint - 0.13], [neck * 1.3, joint - 0.08],
    [neck * 1.3, joint + 0.04], [neck * 0.94, joint + 0.04],
  ], ...axis, 48);
  for (let i = 0; i < 12; i++) {
    const a = tau * i / 12;
    out.stick(steel, point(axis, neck, joint - 0.69, a), point(axis, neck * 1.24, joint - 0.06, a), 0.07);
  }
  const mast: Profile = [
    [neck, joint], [neck * 0.79, joint + (tip - joint) * 0.27],
    [neck * 0.5, joint + (tip - joint) * 0.59], [0.21, tip - 3.6],
    [0.21, tip - 3.36], [0.095, tip - 3.36], [0.095, tip - 0.18],
  ];
  out.turned(steel, mast, ...axis, 32, (i, j) => 0.9 + 0.09 * Math.cos(3 * i + Math.floor(j / 4)));
  for (let i = 0; i < 16; i++) {
    out.tri(rim, point(axis, 0.095, tip - 0.18, tau * i / 16),
      point(axis, 0.095, tip - 0.18, tau * (i + 1) / 16), [axis[0], tip, axis[1]]);
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  shaft(out, full, main, 7.65, 1.48, 166, 187);
  shaft(out, full, water, 6.08, 1.52, 122, 147);
  shaft(out, full, lights, 3.55, 0.98, 83, 113);
  cladding(out, full, tank, 56.2, 84.55);
  cladding(out, full, restaurant, 58.7, 76.9);
  diningBelt(out, full);
  cladding(out, full, restaurant, 84.15, 91.95);
  cladding(out, full, lookout, 116.35, 121.9);
  windows(out, full, lookout, 121.9, 128.1, 3);
  cladding(out, full, lookout, 128.1, 134.65);
  return out.done();
}

export const kuwaitTowers: Landmark = {
  id: "kuwait-towers",
  name: { en: "Kuwait Towers", ja: "クウェート・タワー" },
  place: { en: "Kuwait City, Kuwait", ja: "クウェート・クウェート市" },
  year: 1976,
  status: "real",
  height: 187,
  heights: { architectural: 187 },
  heightSource: { en: "English Wikipedia: 187 m", ja: "ウィキペディア英語版：187m" },
  at: { lon: 48.00305556, lat: 29.39 },
  turn: 203,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Mikael Lindmark (CC BY-SA 2.5 se), Evan Hemingway (CC BY-SA 4.0), Los viajeros 77 (CC BY-SA 4.0), Zairon (CC BY 4.0), Ahmed Al Baqami (CC BY 2.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのMikael Lindmark（CC BY-SA 2.5 se）、Evan Hemingway（CC BY-SA 4.0）、Los viajeros 77（CC BY-SA 4.0）、Zairon（CC BY 4.0）、Ahmed Al Baqami（CC BY 2.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "We followed the taper of the three towers, the positions of the spheres, the bands of windows and the triangular frames around the viewing deck.",
      ja: "写真を見ながら、上に行くほど細くなる3本の塔の形、球の位置、帯のように並ぶ窓、展望台の三角形の窓枠をなぞりました。",
    },
  },
  tags: ["tower", "water", "observation", "kuwait"],
  setting: { surroundings: "waterfront", light: "flood", lamp: "#ffda94" },
  build,
};
