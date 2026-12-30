// Tianjin CTF Finance Centre: a full foot, a long narrow waist and a rounded, open crown. Two silver lines on each face draw together
// above the entrances, spread apart and cross high in the screen. The outline, columns, dark plant floors and arches are traced from
// photographs, scaled to the published height and the mapped footprint.
import { Builder, type Mesh } from "../mesh.ts";
import { striped, type Far } from "../parts/facade.ts";
import type { Point } from "../parts/plan.ts";
import type { Detail, Landmark } from "../types.ts";
import { add, hash, scale, sub, type Vec3 } from "../vec.ts";

const [HIGHEST, SCREEN, ROOF, CROSSING, TOP] = [439.4, 470, 480, 505, 530.4];
const WIDTH: readonly Point[] = [
  [0, 70], [29, 69.5], [59, 69], [88, 67], [117, 65], [146, 62.5], [176, 59], [205, 53.5],
  [234, 48], [264, 45], [322, 43], [381, 42], [431, 40], [469, 33.5], [498, 27], [523, 20.5], [TOP, 18],
];
const COLUMN: readonly Point[] = [
  [0, 0.7], [15, 0.66], [59, 0.48], [90, 0.32], [117, 0.2], [150, 0.18], [200, 0.38],
  [240, 0.5], [300, 0.6], [380, 0.55], [430, 0.4], [470, 0.25], [CROSSING, 0], [TOP, -0.55],
];
const PLANT = [30, 92, 163, 243, 311, 381, 441];

/** Cubic through the readings, with a level tangent wherever the curve turns back. */
function curve(points: readonly Point[], y: number): number {
  const slope = (i: number): number => {
    const [a, b] = [points[i]!, points[i + 1]!];
    return (b[1] - a[1]) / (b[0] - a[0]);
  };
  const tangent = (i: number): number => {
    if (i === 0) return slope(0);
    if (i === points.length - 1) return slope(i - 1);
    const [a, b] = [slope(i - 1), slope(i)];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  };
  let i = 0;
  while (i + 2 < points.length && points[i + 1]![0] < y) i++;
  const [[lo, a], [hi, b]] = [points[i]!, points[i + 1]!];
  const t = (y - lo) / (hi - lo);
  return a + (b - a) * t * t * (3 - 2 * t) + (hi - lo) * t * (1 - t) * ((1 - t) * tangent(i) - t * tangent(i + 1));
}

// Two tangent arcs from the middle to the diagonal, in units of half the width.
const TURN = 0.06;
const CORNER = 0.4;
const CENTRE = (1 - CORNER) / (1 + Math.tan(TURN / 2));
const BELLY = CORNER + CENTRE / Math.sin(TURN);
const LENGTH = BELLY * TURN + CORNER * (Math.PI / 4 - TURN);

function rotate(face: number, x: number, y: number, z: number): Vec3 {
  for (let i = 0; i < face; i++) [x, z] = [z, -x];
  return [x, y, z];
}

/** u runs from -1 to 1 between the two corners, with zero at the centre of the entrance. */
function pos(face: number, u: number, y: number, off = 0): Vec3 {
  const half = curve(WIDTH, y) / 2;
  const d = Math.abs(u) * LENGTH;
  const round = d > BELLY * TURN;
  const angle = round ? TURN + (d - BELLY * TURN) / CORNER : d / BELLY;
  const r = half * (round ? CORNER : BELLY) + off;
  const x = (round ? CENTRE * half : 0) + r * Math.sin(angle);
  const z = (round ? CENTRE : 1 - BELLY) * half + r * Math.cos(angle);
  return rotate(face, Math.sign(u) * x, y, z);
}

function normal(face: number, u: number): Vec3 {
  return sub(pos(face, u, 0, 1), pos(face, u, 0));
}

/** Four lobby tiers and 93 further floors, with the plant bands fitted between their own floor lines. */
function levels(): number[] {
  const ys = [0, 7.2, 11.5, 15.75, 20];
  const rise = (to: number, count: number): void => {
    const from = ys[ys.length - 1]!;
    for (let i = 1; i <= count; i++) ys.push(from + ((to - from) * i) / count);
  };
  const runs = [2, 13, 15, 17, 14, 14];
  runs.forEach((count, i) => {
    rise(PLANT[i]! - 2.5, count);
    ys.push(PLANT[i]! + 2.5);
  });
  rise(HIGHEST, 12);
  ys.push(443.5);
  rise(SCREEN, 6);
  return ys;
}

function plantWidth(y: number): number {
  return Math.max(0.22, curve(COLUMN, y) - 0.025);
}

function skin(out: Builder, face: number, ys: readonly number[]): void {
  const bays = 30;
  for (let f = 0; f + 1 < ys.length; f++) {
    const [low, high] = [ys[f]!, ys[f + 1]!];
    const head = high - (low < 20 ? 0.24 : 0.16);
    const mid = (low + high) / 2;
    const plant = PLANT.some((y) => Math.abs(mid - y) < 1);
    const lobby = low < 20;
    for (let i = 0; i < bays; i++) {
      const [u, v] = [(2 * i) / bays - 1, (2 * (i + 1)) / bays - 1];
      const a = pos(face, u, low), b = pos(face, v, low);
      const c = pos(face, v, head), d = pos(face, u, head);
      const left = pos(face, u, high), right = pos(face, v, high);
      const centre = (u + v) / 2;
      const vent = plant && Math.abs(centre) < plantWidth(mid);
      if (vent) {
        out.quad("louvre", a, b, c, d);
        for (let j = 1; j <= 6; j++) {
          const y = low + ((head - low) * j) / 7;
          out.quad("steelShade", pos(face, u, y, 0.12), pos(face, v, y, 0.12), pos(face, v, y + 0.22, -0.02), pos(face, u, y + 0.22, -0.02));
        }
      } else {
        // Centre the slight excess width at the head of each pane behind the two mullions.
        const rise = scale(add(sub(d, a), sub(c, b)), 0.5);
        const glass = lobby ? "glassSlate" : "glassPale";
        const shade = (lobby ? 0.68 : 0.91) + 0.09 * hash(face + 17, i, f);
        out.pane(glass, a, sub(b, a), rise, shade);
      }
      out.quad("aluminium", d, c, right, left, 0.9);
      const foot = Math.max(low, 0.01);
      if (lobby || vent || (f + i) % 2 === 0) {
        out.rib(lobby || vent ? "stainless" : "aluminium", pos(face, u, foot), left, lobby ? 0.15 : 0.105, lobby ? 0.27 : 0.17, normal(face, u));
      } else {
        const w = 0.08 / (LENGTH * curve(WIDTH, mid));
        out.quad("cladding", pos(face, u - w, low, -0.01), pos(face, u + w, low, 0.06), pos(face, u + w, high, 0.06), pos(face, u - w, high, -0.01));
      }
      if (lobby) out.rib("aluminium", pos(face, centre, foot), pos(face, centre, high), 0.085, 0.15, normal(face, centre));
    }
  }
}

function far(out: Builder, face: number): void {
  const ys = [0, 20, 59, 117, 176, 205, 234, 264, 322, 431, SCREEN, ...PLANT.flatMap((y) => [y - 2.5, y + 2.5])].sort((a, b) => a - b);
  for (let i = 0; i < 6; i++) {
    const [u, v] = [i / 3 - 1, (i + 1) / 3 - 1];
    for (let j = 0; j + 1 < ys.length; j++) {
      const [low, high] = [ys[j]!, ys[j + 1]!];
      const mid = (low + high) / 2;
      const band = PLANT.includes(mid);
      const dark = low === 0 || (band && Math.abs((u + v) / 2) < plantWidth(mid));
      const colours: Far = dark ? { glass: "farSlate", line: "farSlateLine" } : { glass: "farSage", line: "farSageLine" };
      const wall = [pos(face, u, low), pos(face, v, low), pos(face, v, high), pos(face, u, high)] as const;
      striped(out, wall, { ...colours, share: 0.16 }, Math.round((high - low) / 27), 0, dark ? 0.78 : 0.96);
    }
  }
}

const crest = (u: number): number => TOP - 8.4 * Math.sin((Math.PI * u) / 2) ** 2;

function columns(out: Builder, face: number, full: boolean): void {
  for (const sign of [-1, 1]) {
    const at = (h: number): Vec3 => {
      const u = sign * curve(COLUMN, h);
      // Above the crossing the last run ends against the arch at the local height of the rim.
      const y = h <= CROSSING ? h : CROSSING + ((h - CROSSING) * (crest(0.55) - 0.35 - CROSSING)) / (TOP - CROSSING);
      return pos(face, u, Math.max(0.12, y), full && h >= SCREEN ? 0.22 : -0.09);
    };
    for (let i = 0; i + 1 < COLUMN.length; i++) {
      const [lo, hi] = [COLUMN[i]![0], COLUMN[i + 1]![0]];
      const steps = Math.ceil((hi - lo) / (full ? 10 : 37));
      for (let j = 0; j < steps; j++) {
        const a = lo + ((hi - lo) * j) / steps, b = lo + ((hi - lo) * (j + 1)) / steps;
        const facing = normal(face, sign * curve(COLUMN, (a + b) / 2));
        if (a >= SCREEN && full) out.stick("stainless", at(a), at(b), 0.68, sign > 0 ? 0.8 : 0.68, facing);
        else out.rib("white", at(a), at(b), full ? 0.82 - 0.00035 * a : 1.05, 0.66, facing);
      }
    }
  }
}

/** A recessed drum closes the roof behind the first two tiers of the open screen. */
function crown(out: Builder, face: number, full: boolean): void {
  const bays = full ? 16 : 6;
  const rings = full ? [475, 480, 485, 490, 495, 500, 505, 510, 515, 520] : [486, 505];
  for (let i = 0; i < bays; i++) {
    const [u, v] = [(2 * i) / bays - 1, (2 * (i + 1)) / bays - 1];
    const p = (y: number, off = 0): Vec3 => pos(face, u, y, off);
    const q = (y: number, off = 0): Vec3 => pos(face, v, y, off);
    const inset = -2.2;
    out.quad("roof", p(SCREEN), q(SCREEN), q(SCREEN, inset), p(SCREEN, inset));
    out.quad("louvre", p(SCREEN, inset), q(SCREEN, inset), q(ROOF, inset), p(ROOF, inset));
    out.tri("roof", [0, ROOF, 0], p(ROOF, inset), q(ROOF, inset));

    const [a, b] = [crest(u), crest(v)];
    const stops = full ? [SCREEN, ROOF, 498, 513, a - 0.48] : [SCREEN, 498, a - 0.48];
    for (let j = 1; j < stops.length; j++) {
      const low = p(stops[j - 1]!), high = p(stops[j]!);
      if (full) out.stick(i % 2 === 0 ? "aluminium" : "cladding", low, high, 0.22, 0.38, normal(face, u));
      else out.rib("cladding", low, high, 0.52, 0.32, normal(face, u));
    }
    for (const y of rings) {
      if (full) out.stick("cladding", p(y), q(y), 0.32, 0.21);
      else out.quad("farSilverLine", p(y), q(y), q(y + 0.75), p(y + 0.75));
    }
    if (full) out.stick("aluminium", p(a - 3), q(b - 3), 0.36, 0.25);
    out.quad("stainless", p(a - 0.85, 0.36), q(b - 0.85, 0.36), q(b, 0.36), p(a, 0.36));
    out.quad("aluminium", p(a, 0.36), q(b, 0.36), q(b, -0.48), p(a, -0.48));
    out.quad("cladding", q(b - 0.85, -0.48), p(a - 0.85, -0.48), p(a, -0.48), q(b, -0.48));
    out.quad("steelShade", p(a - 0.85, -0.48), q(b - 0.85, -0.48), q(b - 0.85, 0.36), p(a - 0.85, 0.36));
  }
}

function entrance(out: Builder, face: number, full: boolean): void {
  const parts = full ? 18 : 6;
  const edge = (t: number, y: number): Vec3 => pos(face, 0.57 * t, y, 1.2 + 6.2 * (1 - t * t));
  for (let i = 0; i < parts; i++) {
    const [s, t] = [(2 * i) / parts - 1, (2 * (i + 1)) / parts - 1];
    const a = edge(s, 7.2), b = edge(t, 7.2);
    if (full) {
      const back = rotate(face, 0, 0, -(1.6 + 6.2 * (1 - Math.min(s * s, t * t))));
      out.pane("glassPearl", a, sub(b, a), back);
      out.pane("glassPearl", add(a, [0, -0.08, 0]), back, sub(b, a), 0.74);
      out.stick("stainless", a, b, 0.25, 0.34);
      out.stick("steel", pos(face, 0.57 * s, 7.05, -0.1), edge(s, 7.05), 0.14, 0.3);
      if (i % 2 === 1) out.stick("steel", pos(face, 0.57 * s, 5.8), edge(s, 7.05), 0.12);
    } else {
      out.quad("farPearl", a, b, pos(face, 0.57 * t, 7.2, -0.2), pos(face, 0.57 * s, 7.2, -0.2));
      out.quad("aluminium", edge(s, 6.6), edge(t, 6.6), b, a);
    }
  }
  if (!full) return;
  for (let i = -4; i <= 4; i++) {
    const u = i / 20;
    const a = pos(face, u, 0), b = pos(face, u, 3.6);
    out.rib("stainless", pos(face, u, 0.01), b, 0.14, 0.45, normal(face, u));
    if (i === 4) break;
    const next = pos(face, u + 0.05, 0);
    out.pane("glassTeal", add(a, rotate(face, 0, 0, 0.31)), sub(next, a), sub(b, a), 0.82);
    out.stick("aluminium", pos(face, u, 3.6, 0.22), pos(face, u + 0.05, 3.6, 0.22), 0.5, 0.18);
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  const ys = levels();
  for (let face = 0; face < 4; face++) {
    if (full) skin(out, face, ys);
    else far(out, face);
    columns(out, face, full);
    crown(out, face, full);
    entrance(out, face, full);
  }
  return out.done();
}

export const tianjinCtfFinanceCentre: Landmark = {
  id: "tianjin-ctf-finance-centre",
  name: { en: "Tianjin CTF Finance Centre", ja: "天津周大福金融中心" },
  place: { en: "Tianjin, China", ja: "中国・天津" },
  year: 2019,
  height: TOP,
  heights: { architectural: 530, floor: HIGHEST },
  heightSource: {
    en: "CTBUH, the council that keeps tall-building records: architectural height 530 m, 530.4 m to the tip, highest floor 439.4 m",
    ja: "高層ビル・都市居住協議会（CTBUH）：建築上の高さ530m、先端まで530.4m、最上階439.4m",
  },
  at: { lon: 117.6984, lat: 39.0215 },
  turn: 204,
  shape: {
    licence: { en: "Made for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by KangTyngrwey and BD2412 (CC BY-SA 4.0), Wikimedia Commons; no image is included",
      ja: "KangTyngrweyとBD2412（CC BY-SA 4.0）の写真（ウィキメディア・コモンズ）をなぞって作成。画像は含まれません",
    },
    basedOn: {
      en: "The outline, the eight megacolumn lines, the plant floors and the open crown from photographs, scaled to the published height and the mapped footprint",
      ja: "輪郭、8本の巨大な柱の線、設備階、透けた最上部は写真から取り、公表されている高さと地図上の建物の大きさに合わせています",
    },
  },
  tags: ["skyscraper", "glass", "asia"],
  build,
};
