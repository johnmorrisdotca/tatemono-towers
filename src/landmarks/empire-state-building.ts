// Empire State Building: a five-storey base over the whole lot, wings stepping back at the 21st, 25th and 30th floors, a shaft with a deep bay up its
// north and south faces, the steps at the top, the mooring mast and the antenna. Limestone piers, with strips of windows and aluminium between.
// The massing and its levels are traced from the architects' isometric drawing, the windows and the mast from photographs (NOTICE.md).
// Looking at the front (the south face, on 33rd Street), Fifth Avenue is to the right.
import { Builder, type Mesh } from "../mesh.ts";
import { mast, roundLattice, striped } from "../parts/facade.ts";
import type { Detail, Landmark } from "../types.ts";
import { hash, type Vec3 } from "../vec.ts";

const FT = 0.3048;
/** A level as the drawing gives it, in feet above the street. */
const LEVEL = { base: 73.5, f21: 250.17, f25: 299.67, f30: 362.67, f72: 862, f81: 968.17, deck: 1055 };
/** Across: feet from Fifth Avenue, turned so that the middle of the shaft is at 0 and Fifth Avenue is to the right. Deep: feet from 33rd Street. */
const x = (fromFifth: number): number => (243 - fromFifth) * FT;
const z = (fromStreet: number): number => (99 - fromStreet) * FT;
const FLOOR = 3.72;

/** A face of wall from left to right as seen from outside, and the way it looks. */
interface Face {
  at: Vec3;
  along: Vec3;
  wide: number;
  from: number;
  to: number;
  out: Vec3;
}

/**
 * The windows of a face: between broad piers at the corners, strips in pairs, each with a pier between. A window and the aluminium under it make a floor;
 * a steel mullion runs up each side of a strip, and the limestone piers stand proud of the glass.
 */
function windows(out: Builder, face: Face, detail: Detail, seed: number, crown = false): void {
  const full = detail === "full";
  const { at, along, wide, from, to, out: n } = face;
  if (to - from < 3 || wide < 4) return;
  const on = (s: number, y: number, proud: number): Vec3 => [at[0] + along[0] * s + n[0] * proud, y, at[2] + along[2] * s + n[2] * proud];
  const step = (s: number): Vec3 => [along[0] * s, 0, along[2] * s];
  const [strip, mullion, pier] = [1.35, 0.28, 1.45];
  const pair = strip * 2 + mullion;
  const groups = Math.max(1, Math.floor((wide - 3.2 + pier) / (pair + pier)));
  const gap = groups > 1 ? Math.min(3, (wide - 3.2 - groups * pair) / (groups - 1)) : 0;
  const start = (wide - groups * pair - (groups - 1) * gap) / 2;
  const floors = Math.max(1, Math.round((to - from) / FLOOR));
  const high = (to - from) / floors;
  for (let g = 0; g < groups; g++) {
    const left = start + g * (pair + gap);
    if (!full) {
      // far off, a pair of strips reads as one, dotted by its windows and the metal under them
      const quad = (s0: number, s1: number): [Vec3, Vec3, Vec3, Vec3] => [on(s0, from, 0.3), on(s1, from, 0.3), on(s1, to, 0.3), on(s0, to, 0.3)];
      striped(out, quad(left + 0.25, left + pair - 0.25), { glass: "farWindow", line: "farSlateLine", share: 0.4 }, Math.max(1, Math.round((to - from) / (FLOOR * 2.4))));
      continue;
    }
    for (const s of [left, left + strip + mullion]) {
      for (let f = 0; f < floors; f++) {
        const y = from + f * high;
        out.pane("glassSmoke", on(s, y + high * 0.42, 0.06), step(strip), [0, high * 0.58, 0], 0.82 + 0.3 * hash(seed + g, f, Math.round(s)));
        out.pane("antenna", on(s, y, 0.09), step(strip), [0, high * 0.42, 0], 0.8);
      }
    }
    if (!full) continue;
    for (const s of [left, left + strip + mullion / 2, left + pair]) out.rib("antenna", on(s, from, 0), on(s, to, 0), 0.22, 0.3, n);
    // the fan of metal that closes each pair of strips under the crown
    if (crown) for (let k = -2; k <= 2; k++) out.stick("aluminium", on(left + pair / 2, to - 0.3, 0.3), on(left + pair / 2 + k * 0.62, to + 2.4 - Math.abs(k) * 0.55, 0.3), 0.3, 0.3, n);
  }
  if (!full) return;
  // the piers between the groups stand forward of the windows
  for (let g = 0; g + 1 < groups; g++) {
    const s = start + g * (pair + gap) + pair + gap / 2;
    out.rib("limestone", on(s, from, 0), on(s, to, 0), Math.max(0.5, gap - 0.25), 0.34, n);
  }
  for (const [s, w] of [
    [start / 2, start - 0.2],
    [wide - start / 2, start - 0.2],
  ] as const)
    if (w > 0.3) out.rib("limestone", on(s, from, 0), on(s, to, 0), w, 0.34, n);
}

/** A block of wall from x0 to x1 and z0 to z1 between two heights, its roof and coping, and the windows on all four sides. */
function block(out: Builder, x0: number, x1: number, z0: number, z1: number, from: number, to: number, detail: Detail, seed: number, sides = "fblr", crown = false): void {
  out.box(detail === "full" ? "limestone" : "farLimestone", [x0, from, z0], [x1, to, z1], 1, "-y +y");
  out.quad("roof", [x0, to - 0.02, z1], [x1, to - 0.02, z1], [x1, to - 0.02, z0], [x0, to - 0.02, z0]);
  const faces: Readonly<Record<string, Face>> = {
    f: { at: [x0, 0, z1], along: [1, 0, 0], wide: x1 - x0, from, to: to - 1.2, out: [0, 0, 1] },
    b: { at: [x1, 0, z0], along: [-1, 0, 0], wide: x1 - x0, from, to: to - 1.2, out: [0, 0, -1] },
    l: { at: [x0, 0, z0], along: [0, 0, 1], wide: z1 - z0, from, to: to - 1.2, out: [-1, 0, 0] },
    r: { at: [x1, 0, z1], along: [0, 0, -1], wide: z1 - z0, from, to: to - 1.2, out: [1, 0, 0] },
  };
  [..."fblr"].forEach((side, i) => {
    if (sides.includes(side)) windows(out, faces[side]!, detail, seed + i * 17, crown);
  });
  if (detail !== "full") return;
  for (const [a, b] of [
    [[x0, z0], [x1, z0]],
    [[x1, z0], [x1, z1]],
    [[x1, z1], [x0, z1]],
    [[x0, z1], [x0, z0]],
  ] as const)
    out.stick("limestone", [a[0], to + 0.4, a[1]], [b[0], to + 0.4, b[1]], 0.6, 0.8);
}

/** A stretch of the shaft: a wing at each end and, between them, the bay set back on the north and south faces. */
function shaft(out: Builder, west: number, east: number, south: number, north: number, from: number, to: number, detail: Detail, seed: number, crown = false): void {
  const [x0, x1, z0, z1] = [x(west), x(east), z(north), z(south)];
  const [bay, deep] = [56 * FT / 2, 15 * FT];
  block(out, x0, -bay, z0, z1, from, to, detail, seed, "fbl");
  block(out, bay, x1, z0, z1, from, to, detail, seed + 100, "fbr");
  block(out, -bay, bay, z0 + deep, z1 - deep, from, to + 0.6, detail, seed + 200, "fb", crown);
  // the windows on the two walls that look into each bay
  for (const [front, back] of [
    [z1, z1 - deep],
    [z0 + deep, z0],
  ] as const) {
    windows(out, { at: [-bay, 0, front], along: [0, 0, -1], wide: front - back, from, to: to - 1.2, out: [1, 0, 0] }, detail, seed + 300);
    windows(out, { at: [bay, 0, back], along: [0, 0, 1], wide: front - back, from, to: to - 1.2, out: [-1, 0, 0] }, detail, seed + 400);
  }
}

/** The mast: a round tower of metal and glass between four stepped wings, the rings and dome of the top floor, and the antenna. */
function top(out: Builder, detail: Detail): void {
  const full = detail === "full";
  const deck = LEVEL.deck * FT;
  // the observation floor's own storey above the roof, and its steps
  for (const [w, d, y0, y1] of [
    [15, 11, deck, deck + 5],
    [11.5, 9, deck + 5, deck + 8],
    [9, 9, deck + 8, deck + 10],
  ] as const)
    block(out, -w, w, -d, d, y0, y1, detail, 900 + w, w > 12 ? "fblr" : "");
  const foot = deck + 10;
  out.turned("aluminium", [[5.6, foot], [5.2, 366], [5.6, 367]], 0, 0, full ? 32 : 8, () => 0.8);
  // the four wings, stepping in as they rise
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const [c, s] = [Math.sin(a), Math.cos(a)];
    for (const [r, w, high] of [
      [9.6, 1.3, foot + 9],
      [8.4, 1.6, foot + 17],
      [7.2, 1.9, foot + 24],
      [6.3, 2.1, 363],
    ] as const)
      out.stick("aluminium", [(c * (4 + r)) / 2, foot, (s * (4 + r)) / 2], [(c * (4 + r)) / 2, high, (s * (4 + r)) / 2], r - 4, w, [c, 0, s]);
  }
  if (full)
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      // the dark strips of glass up the middle of each face
      for (const off of [-0.16, 0, 0.16]) out.rib("glassDeck", [5.55 * Math.sin(a + off), foot, 5.55 * Math.cos(a + off)], [5.2 * Math.sin(a + off), 365, 5.2 * Math.cos(a + off)], 0.62, 0.12, [Math.sin(a + off), 0, Math.cos(a + off)]);
    }
  // the 102nd floor: rings, a band of windows and the dome
  out.turned("aluminium", [[6.6, 366], [6.8, 368.5], [5.8, 369]], 0, 0, full ? 32 : 8);
  out.turned("glassDeck", [[5.4, 369], [5.4, 373]], 0, 0, full ? 32 : 8);
  out.turned("aluminium", [[6, 373], [6.1, 374.2], [4.6, 374.6], [4.4, 376], [3.6, 378.6], [2, 380.4], [1.1, 381]], 0, 0, full ? 32 : 8);
  if (full)
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      out.stick("frame", [5.45 * Math.sin(a), 369, 5.45 * Math.cos(a)], [5.45 * Math.sin(a), 373, 5.45 * Math.cos(a)], 0.14);
    }
  antenna(out, detail);
}

/**
 * The broadcast antenna: a steel lattice in steps, thickest just above the dome, hung unevenly with panels and arms, under a thin needle. The steps and
 * their widths are traced from photographs.
 */
function antenna(out: Builder, detail: Detail): void {
  /** Foot, head and half-width of each stretch of the lattice. */
  const steps = [
    [381, 389, 1.7],
    [389, 400, 2.3],
    [400, 418, 1.25],
    [418, 434, 0.75],
  ] as const;
  if (detail !== "full") {
    for (const [y0, y1, r] of steps) out.turned("frame", [[r, y0], [r, y1]], 0, 0, 6);
    mast(out, "louvre", [[0.35, 434], [0.12, 443.2]], 0, 0, detail);
    return;
  }
  for (const [k, [y0, y1, r]] of steps.entries()) {
    const bays = Math.round((y1 - y0) / (r * 1.3));
    const levels = Array.from({ length: bays + 1 }, (_, i) => y0 + ((y1 - y0) * i) / bays);
    roundLattice(out, "frame", { radius: () => r, levels, posts: 4, thick: () => 0.12 + r * 0.08, turn: Math.PI / 4 });
    out.turned("louvre", [[r * 0.45, y0], [r * 0.45, y1]], 0, 0, 10);
    // a platform at the head of each stretch
    out.turned("frame", [[r * 0.5, y1], [r * 1.45, y1], [r * 1.45, y1 + 0.25], [r * 0.5, y1 + 0.3]], 0, 0, 12);
    // panels and arms, no two bays alike
    for (let y = y0 + 0.8; y < y1 - 0.8; y += 1.5) {
      for (let side = 0; side < 4; side++) {
        const seed = Math.round(y * 10);
        if (hash(k + 3, seed, side) < 0.42) continue;
        const a = (side / 4) * Math.PI * 2 + (hash(k + 11, seed, side) - 0.5) * 0.7;
        const reach = r + 0.15 + hash(k + 19, seed, side) * 0.9;
        const [cx, cz] = [reach * Math.sin(a), reach * Math.cos(a)];
        const [wide, tall] = [0.14 + 0.2 * hash(k + 23, seed, side), 0.35 + 1.5 * hash(k + 29, seed, side) ** 2];
        out.stick("frame", [0, y, 0], [cx, y, cz], 0.1);
        out.box(hash(k + 31, seed, side) > 0.72 ? "white" : hash(k + 37, seed, side) > 0.5 ? "louvre" : "frame", [cx - wide, y - tall / 2, cz - wide], [cx + wide, y + tall / 2, cz + wide]);
      }
    }
  }
  // the long pale housings on the thick stretch
  for (const [a, y0, y1] of [
    [1.1, 390.2, 398.6],
    [4.2, 391.5, 396],
    [2.7, 402, 407],
  ] as const) {
    const r = y0 < 400 ? 2.75 : 1.65;
    out.turned("white", [[0.34, y0], [0.34, y1], [0.05, y1 + 0.2]], r * Math.sin(a), r * Math.cos(a), 8);
  }
  mast(out, "louvre", [[0.45, 434], [0.3, 438], [0.16, 438.3], [0.1, 443.2]], 0, 0, detail, 8);
  out.turned("frame", [[0.2, 435.5], [0.75, 435.8], [0.2, 436.1]], 0, 0, 8);
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const at = (level: number): number => level * FT;
  // the base over the whole lot, with its stone cornice
  block(out, x(424), x(0), z(197), z(0), 0, at(LEVEL.base), detail, 1);
  // floors 6 to 30: the wings step back towards the shaft
  block(out, x(379), x(62), z(166), z(32), at(LEVEL.base), at(LEVEL.f21), detail, 11);
  block(out, x(354), x(100), z(165), z(33), at(LEVEL.f21), at(LEVEL.f25), detail, 21);
  block(out, x(345), x(121), z(164), z(34), at(LEVEL.f25), at(LEVEL.f30), detail, 31);
  // the lower towers that stand forward of the wings on the north and south
  for (const [west, east, level] of [
    [352, 304, LEVEL.f25],
    [182, 134, LEVEL.f25],
  ] as const) {
    block(out, x(west), x(east), z(34), z(22), at(LEVEL.base), at(level), detail, 41 + east, "flr");
    block(out, x(west), x(east), z(176), z(164), at(LEVEL.base), at(level), detail, 43 + east, "blr");
  }
  // the shaft, narrowing at the 72nd and 81st floors
  shaft(out, 333, 153, 34, 164, at(LEVEL.f30), at(LEVEL.f72), detail, 51);
  shaft(out, 323, 163, 40, 158, at(LEVEL.f72), at(LEVEL.f81), detail, 61, true);
  block(out, -22, 22, -14, 14, at(LEVEL.f81), at(LEVEL.deck) - 6, detail, 71);
  block(out, -20, 20, -13, 13, at(LEVEL.deck) - 6, at(LEVEL.deck), detail, 81, "");
  top(out, detail);
  return out.done();
}

export const empireStateBuilding: Landmark = {
  id: "empire-state-building",
  name: { en: "Empire State Building", ja: "エンパイアステートビル" },
  place: { en: "New York, United States", ja: "アメリカ・ニューヨーク" },
  year: 1931,
  height: 443.2,
  heights: { architectural: 381, floor: 373.1 },
  heightSource: { en: "CTBUH, the council that keeps tall-building records: 381 m architectural, 443.2 m to the tip, highest floor 373.1 m", ja: "高層ビル・都市居住協議会（CTBUH）：建築上の高さ381m、先端まで443.2m、最上階373.1m" },
  at: { lon: -73.9860, lat: 40.7485 },
  turn: 209,
  shape: {
    licence: { en: "Made for this package (MIT), traced from the architects' drawing and photographs", ja: "設計図と写真をなぞって、このパッケージ用に作成（MITライセンス）" },
    credit: { en: "Isometric drawing by Shreve, Lamb & Harmon; photographs by Jiuguang Wang and Sam Valadi (all public domain), Wikimedia Commons", ja: "設計事務所Shreve, Lamb & Harmonの立体図、Jiuguang WangとSam Valadiの写真（すべてパブリックドメイン、ウィキメディア・コモンズ）" },
    basedOn: { en: "The massing and levels from the architects' drawing, the windows and mast from photographs", ja: "全体の形と階の高さは設計図、窓とマストは写真" },
  },
  tags: ["skyscraper", "stone", "art-deco", "new-york"],
  status: "real",
  setting: { surroundings: "city", light: "crown", lamp: "#fffcf4", from: 270, offices: 3 },
  build,
};
