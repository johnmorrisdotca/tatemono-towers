// CITIC Tower: a rounded square that pinches to a waist and opens out again like the wine vessel it is named after, ribbed from foot to crown with
// metal fins, cut by eight bands of dark slots, with a wavy parapet highest at the corners and the foot lifted into an arch over each way in.
// The outline is traced from the engineers' paper, the plant floors, crown and foot from photographs (NOTICE.md).
import { Builder, type Mesh } from "../mesh.ts";
import { striped } from "../parts/facade.ts";
import type { Point } from "../parts/plan.ts";
import type { Detail, Landmark } from "../types.ts";
import { hash, type Vec3 } from "../vec.ts";

const TOP = 527.7;
/** The highest floor, the number of floors, and the roof behind the parapet. */
const [HIGHEST, FLOORS, ROOF] = [515.5, 109, 505];
/** How far the parapet and the foot rise and fall between a corner and the middle of a face. */
const [DIP, ARCH] = [6, 16];
/** The bays between one fin and the next, all the way round, and the panes in each. */
const [BAYS, PANES] = [56, 3];

/** The width across the flat faces going up. */
const WIDTH: readonly Point[] = [[0, 78], [14, 76], [25, 74.4], [47, 71.3], [70, 68.6], [93, 66], [138, 62.4], [183, 59.3], [229, 57.1], [285, 54.9], [335, 54], [415, 54.1], [448, 55.3], [471, 56.7], [482, 57.6], [494, 59.3], [505, 62], [516, 64.8], [TOP, 69.5]];
/** The plant floors: the middle of each band of slots and its height. */
const PLANT: readonly Point[] = [[45, 11], [92, 8.4], [147, 8.4], [209, 8.4], [278, 8.4], [354, 8.4], [416, 8.4], [486, 8.4]];

function width(y: number): number {
  let i = 0;
  while (i + 2 < WIDTH.length && y > WIDTH[i + 1]![0]) i++;
  const [[y0, a], [y1, b]] = [WIDTH[i]!, WIDTH[i + 1]!];
  return a + ((b - a) * (y - y0)) / (y1 - y0);
}

/** 0 at the middle of a face, 1 at a corner, for a place `u` of the way round. */
const toCorner = (u: number): number => 1 - Math.abs(2 * ((((4 * u) % 1) + 1) % 1) - 1);
const swell = (u: number): number => (1 + Math.cos(Math.PI * toCorner(u))) / 2;
/** The top of the parapet and the lower edge of the glass above a place. */
const crest = (u: number): number => TOP - DIP * swell(u);
const sill = (u: number): number => 0.15 + ARCH * swell(u) ** 1.5;

/** The wall at a height: `u` of the way round from the middle of the front face, `off` metres proud of it. */
function pos(u: number, y: number, off = 0): Vec3 {
  const a = width(y) / 2;
  const r = 0.42 * a;
  const s = a - r;
  const quarter = 2 * s + (r * Math.PI) / 2;
  const turns = (((u % 1) + 1) % 1) * 4;
  const q = Math.floor(turns);
  let d = (turns - q) * quarter;
  let x: number, z: number, nx: number, nz: number;
  if (d < s) [x, z, nx, nz] = [d, a, 0, 1];
  else if (d < s + (r * Math.PI) / 2) {
    const t = (d - s) / r;
    [nx, nz] = [Math.sin(t), Math.cos(t)];
    [x, z] = [s + r * nx, s + r * nz];
  } else {
    d -= s + (r * Math.PI) / 2;
    [x, z, nx, nz] = [a, s - d, 1, 0];
  }
  // the wall kicks out over each arch
  const kick = 3.5 * swell(u) * Math.max(0, 1 - Math.max(0, y - sill(u)) / 24) ** 2;
  x += nx * (off + kick);
  z += nz * (off + kick);
  for (let i = 0; i < q; i++) [x, z, nx, nz] = [z, -x, nz, -nx];
  return [x, y, z];
}

/** Which way the wall faces at a place. */
function facing(u: number, y: number): Vec3 {
  const [a, b] = [pos(u, y), pos(u, y, 1)];
  return [b[0] - a[0], 0, b[2] - a[2]];
}

/** A height held between the foot and the parapet above a place. */
const held = (u: number, y: number, short = 0): number => Math.min(crest(u) - short, Math.max(sill(u), y));

/** A panel of the wall between two places and two heights, cut to the wavy edges. */
function panel(out: Builder, material: Parameters<Builder["quad"]>[0], u0: number, u1: number, y0: number, y1: number, off: number, shade = 1): void {
  const [a, b, c, d] = [held(u0, y0, 2), held(u1, y0, 2), held(u1, y1, 2), held(u0, y1, 2)];
  if (d - a < 0.02 && c - b < 0.02) return;
  out.quad(material, pos(u0, a, off), pos(u1, b, off), pos(u1, c, off), pos(u0, d, off), shade);
}

const floorAt = (i: number): number => (HIGHEST * i) / FLOORS;

/** The glass with its floor lines, mullions, fins and the dark slots of the plant floors. */
function skin(out: Builder): void {
  const around = BAYS * PANES;
  const heights = [0, ...Array.from({ length: FLOORS }, (_, i) => floorAt(i + 1)), 520, TOP];
  for (let k = 0; k < around; k++) {
    const [u0, u1] = [k / around, (k + 1) / around];
    for (let f = 0; f + 1 < heights.length; f++) {
      const [y0, y1] = [heights[f]!, heights[f + 1]!];
      panel(out, "glassBlue", u0, u1, y0, y1, 0, 0.92 + 0.07 * hash(19, k, f));
      if (f > 0 && y0 < crest(u0) - 3 && y0 > sill(u0) + 1) panel(out, "steelShade", u0, u1, y0, y0 + 0.22, 0.07);
    }
    if (k % PANES !== 0)
      for (let f = 0; f + 1 < heights.length; f += 3) panel(out, "steelShade", u0 - 0.00022, u0 + 0.00022, heights[f]!, heights[Math.min(heights.length - 1, f + 3)]!, 0.1);
  }
  // two slots in each bay of the flat of a face
  for (let bay = 0; bay < BAYS; bay++) {
    if (toCorner((bay + 0.5) / BAYS) > 0.66) continue;
    for (const [middle, tall] of PLANT)
      for (const from of [0.2, 0.62]) panel(out, "anodized", (bay + from) / BAYS, (bay + from + 0.17) / BAYS, middle - tall / 2, middle + tall / 2, 0.14);
  }
  for (let bay = 0; bay < BAYS; bay++) {
    const u = bay / BAYS;
    const [low, high] = [sill(u), crest(u) - 0.5];
    const ys = [low, ...heights.filter((y, i) => i % 3 === 0 && y > low + 4 && y < high - 4), high];
    // closer lengths where the foot bends
    for (let i = 1; i < 7; i++) ys.push(low + i * 3);
    ys.sort((a, b) => a - b);
    for (let i = 0; i + 1 < ys.length; i++)
      if (ys[i + 1]! - ys[i]! > 0.4) out.rib("steelWarm", pos(u, ys[i]!), pos(u, ys[i + 1]!), 0.34, 0.65, facing(u, ys[i]!));
  }
}

/** The wavy parapet, and the roof sunk behind it. */
function crown(out: Builder, parts: number): void {
  const middle: Vec3 = [0, ROOF, 0];
  for (let k = 0; k < parts; k++) {
    const [u0, u1] = [k / parts, (k + 1) / parts];
    const at = (u: number, down: number, off: number): Vec3 => pos(u, crest(u) - down, off);
    out.quad("steelWarm", at(u0, 2.3, 0.45), at(u1, 2.3, 0.45), at(u1, 0, 0.45), at(u0, 0, 0.45));
    out.quad("steelShade", at(u0, 2.3, 0), at(u1, 2.3, 0), at(u1, 2.3, 0.45), at(u0, 2.3, 0.45));
    out.quad("steelWarm", at(u0, 0, 0.45), at(u1, 0, 0.45), at(u1, 0, -1), at(u0, 0, -1));
    out.quad("cladding", at(u1, 0, -1), pos(u1, ROOF, -1), pos(u0, ROOF, -1), at(u0, 0, -1));
    out.tri("roof", middle, pos(u0, ROOF, -0.9), pos(u1, ROOF, -0.9));
  }
  // the plant on the roof
  out.box("cladding", [-13, ROOF, -13], [13, ROOF + 9, 13]);
  out.box("louvre", [-9, ROOF + 9, -9], [9, ROOF + 12, 9]);
}

/** The foot: a canopy rising over the middle of each face, and the glass of the entrance halls set back beneath it. */
function foot(out: Builder, parts: number): void {
  for (let k = 0; k < parts; k++) {
    const [u0, u1] = [k / parts, (k + 1) / parts];
    const at = (u: number, up: number, off: number): Vec3 => pos(u, Math.max(0, sill(u) + up), off);
    out.quad("stainless", at(u0, -0.15, 2.6), at(u1, -0.15, 2.6), at(u1, 1.1, 2.6), at(u0, 1.1, 2.6));
    out.quad("steelShade", at(u0, 1.1, 2.6), at(u1, 1.1, 2.6), at(u1, 2, 0), at(u0, 2, 0));
    if (sill(u0) < 1.4 && sill(u1) < 1.4) continue;
    out.quad("blackMetal", at(u0, -0.15, -5), at(u1, -0.15, -5), at(u1, -0.15, 2.6), at(u0, -0.15, 2.6));
    out.quad("glassSmoke", pos(u0, 0, -5), pos(u1, 0, -5), pos(u1, sill(u1), -5), pos(u0, sill(u0), -5), 0.9 + 0.15 * hash(23, k, 0));
    if (parts > 60 && k % 3 === 0) out.stick("aluminium", pos(u0, 0.15, -4.8), pos(u0, sill(u0), -4.8), 0.3);
  }
}

/** The whole tower as flat stripes, for seeing from far off. */
function far(out: Builder): void {
  const around = 32;
  const stops = [0, 25, 70, 140, 230, 335, 415, 471, 494, 515, TOP];
  for (let k = 0; k < around; k++) {
    const [u0, u1] = [k / around, (k + 1) / around];
    for (let i = 0; i + 1 < stops.length; i++) {
      const [y0, y1] = [stops[i]!, stops[i + 1]!];
      const [a, b, c, d] = [held(u0, y0, 2), held(u1, y0, 2), held(u1, y1, 2), held(u0, y1, 2)];
      if (d - a < 0.02 && c - b < 0.02) continue;
      striped(out, [pos(u0, a), pos(u1, b), pos(u1, c), pos(u0, d)], { glass: "farSky", line: "farSkyLine", share: 0.2 }, Math.max(1, Math.round((y1 - y0) / 19)), 0, 0.84);
    }
  }
  for (let k = 0; k < 16; k++) {
    const u = k / 16;
    const ys = [sill(u), ...stops.filter((y) => y > sill(u) + 6 && y < crest(u) - 6), crest(u) - 0.5];
    for (let i = 0; i + 1 < ys.length; i++) out.rib("steelWarm", pos(u, ys[i]!), pos(u, ys[i + 1]!), 0.8, 0.6, facing(u, ys[i]!));
  }
  for (let face = 0; face < 4; face++)
    for (const [middle, tall] of PLANT)
      for (let i = 0; i < 6; i++) {
        const u = face / 4 - 0.082 + (0.164 * i) / 6;
        panel(out, "farBronze", u, u + 0.016, middle - tall / 2, middle + tall / 2, 1.1);
      }
}

function build(detail: Detail): Mesh {
  const full = detail === "full";
  const out = new Builder();
  if (full) skin(out);
  else far(out);
  crown(out, full ? BAYS * PANES : 32);
  foot(out, full ? BAYS * PANES : 32);
  return out.done();
}

export const citicTower: Landmark = {
  id: "citic-tower",
  name: { en: "CITIC Tower", ja: "中信タワー" },
  place: { en: "Beijing, China", ja: "中国・北京" },
  year: 2018,
  height: TOP,
  heights: { architectural: TOP, floor: HIGHEST },
  heightSource: { en: "CTBUH, the council that keeps tall-building records: architectural height 527.7 m, the same to the tip, highest floor 515.5 m", ja: "高層ビル・都市居住協議会（CTBUH）：建築上の高さ527.7m（先端まで同じ）、最上階515.5m" },
  at: { lon: 116.4603, lat: 39.9114 },
  turn: 180,
  shape: {
    licence: { en: "Made for this package (MIT), traced from the engineers' paper and photographs", ja: "技術者の論文と写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Bairuilong, 維基小霸王, N509FZ and Bigorre (CC BY-SA 4.0), Wikimedia Commons; no image is included",
      ja: "Bairuilong、維基小霸王、N509FZ、Bigorre（CC BY-SA 4.0）の写真（ウィキメディア・コモンズ）をなぞって作成。画像は含まれません",
    },
    basedOn: {
      en: "The outline and corner-rounded plan from the engineers' published paper, plant floors, crown and foot from photographs, scaled to the published height",
      ja: "輪郭と角の丸い平面は技術者が公表した論文をもとにし、設備階、最上部、足元は写真から取り、公表されている高さに合わせています",
    },
  },
  tags: ["skyscraper", "glass", "asia"],
  status: "real",
  setting: { surroundings: "city", light: "crown", lamp: "#fff0d2" },
  build,
};
