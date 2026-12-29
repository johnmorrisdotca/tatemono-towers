// The copper figure of the Statue of Liberty. Its robe's outline and every fold line are read off the National Park Service's measured drawings (liberty-data.ts, traced by
// scripts/trace-liberty.mjs); the head, arms, hands, torch, crown and tablet are built to the sizes those drawings and the Park Service's published dimensions give.
// Heights here are the sheet's: metres above the fort's entrance, the figure's feet at 43.49. `LIFT` takes them to the ground.
import type { Builder } from "../mesh.ts";
import { add, cross, dot, hash, scale, sub, unit, type Vec3 } from "../vec.ts";
import { FOLD_MAP, FOLDS, STATIONS } from "./liberty-data.ts";
import type { Detail } from "../types.ts";

/** The sheet's flame tip stands at 88.42 m; the Park Service gives 92.99 m from the ground. */
export const LIFT = 92.99 - 88.42;
const at = (x: number, h: number, z: number): Vec3 => [x, h + LIFT, z];

const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const bump = (dx: number, dy: number): number => Math.exp(-(dx * dx + dy * dy));

/** A fold map blurred: how much of each neighbourhood the drawing inks. */
function blurred(bits: string, radius: number): Float32Array {
  const bytes = Uint8Array.from(atob(bits), (c) => c.charCodeAt(0));
  const { cols, rows } = FOLD_MAP;
  const raw = new Float32Array(cols * rows);
  for (let i = 0; i < raw.length; i++) raw[i] = (bytes[i >> 3]! >> (i & 7)) & 1;
  const reach = Math.ceil(radius * 2);
  const weights = Array.from({ length: reach * 2 + 1 }, (_, i) => Math.exp(-(((i - reach) / radius) ** 2)));
  const total = weights.reduce((a, b) => a + b, 0);
  const pass = (from: Float32Array, dx: number, dy: number): Float32Array => {
    const to = new Float32Array(cols * rows);
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        let sum = 0;
        for (let k = -reach; k <= reach; k++) {
          const x = i + k * dx;
          const y = j + k * dy;
          if (x >= 0 && y >= 0 && x < cols && y < rows) sum += from[y * cols + x]! * weights[k + reach]!;
        }
        to[j * cols + i] = sum / total;
      }
    return to;
  };
  return pass(pass(raw, 1, 0), 0, 1);
}

function sample(map: Float32Array, u: number, h: number): number {
  const { u0, h0, cell, cols, rows } = FOLD_MAP;
  const x = clamp((u - u0) / cell, 0, cols - 1.001);
  const y = clamp((h - h0) / cell, 0, rows - 1.001);
  const i = Math.floor(x);
  const j = Math.floor(y);
  const fx = x - i;
  const fy = y - j;
  const a = map[j * cols + i]! * (1 - fx) + map[j * cols + i + 1]! * fx;
  const b = map[(j + 1) * cols + i]! * (1 - fx) + map[(j + 1) * cols + i + 1]! * fx;
  return a * (1 - fy) + b * fy;
}

type Views = Record<keyof typeof FOLDS, Float32Array>;
const cache = new Map<number, Views>();
function maps(radius: number): Views {
  let views = cache.get(radius);
  if (!views) {
    views = { south: blurred(FOLDS.south, radius), north: blurred(FOLDS.north, radius), west: blurred(FOLDS.west, radius), east: blurred(FOLDS.east, radius) };
    cache.set(radius, views);
  }
  return views;
}

/** The ink at a point of the robe, seen from the sides its surface faces. */
function ink(views: Views, x: number, h: number, z: number, nx: number, nz: number): number {
  const s = Math.max(0, nz) ** 4;
  const n = Math.max(0, -nz) ** 4;
  const w = Math.max(0, nx) ** 4;
  const e = Math.max(0, -nx) ** 4;
  const total = s + n + w + e || 1;
  let v = 0;
  if (s > 0.001) v += s * sample(views.south, x, h);
  if (n > 0.001) v += n * sample(views.north, -x, h);
  if (w > 0.001) v += w * sample(views.west, -z, h);
  if (e > 0.001) v += e * sample(views.east, z, h);
  return v / total;
}

// The outer cloak (the himation) as it lies on the front and on the back, [x, h]: it stands proud of the dress under it.
const CLOAK_FRONT: readonly (readonly [number, number])[] = [
  [2.3, 70.5], [1.1, 69.4], [-1.6, 67.1], [-3.4, 65.2], [-4.8, 62.6], [-4.3, 60.8], [-3.9, 57.6], [-3.9, 53.2], [-4.6, 47.6], [-3.6, 46.9], [-1.6, 47.9], [2.6, 50.6],
  [1.55, 51.2], [6.0, 53.8], [5.9, 60], [5.2, 63.5], [4.1, 68.3],
];
const CLOAK_BACK: readonly (readonly [number, number])[] = [
  [2.6, 70.6], [0.6, 71], [-4.4, 62.6], [-4.2, 59], [-4.4, 50.5], [-2.0, 48.6], [-0.4, 51.2], [1.4, 49.0], [3.4, 46.8], [5.0, 48.5], [5.6, 56], [5.2, 66],
];

/** How far inside an outline a point is: negative outside, in metres. */
function inside(outline: readonly (readonly [number, number])[], x: number, y: number): number {
  let within = false;
  let nearest = Infinity;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [ax, ay] = outline[i]!;
    const [bx, by] = outline[j]!;
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) within = !within;
    const t = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1));
    nearest = Math.min(nearest, Math.hypot(x - ax - (bx - ax) * t, y - ay - (by - ay) * t));
  }
  return within ? nearest : -nearest;
}

/** The outline at a height, smoothed over a metre so no station shows as a ledge. */
function station(h: number): [number, number, number, number] {
  const near = [-0.5, -0.25, 0, 0.25, 0.5].map((d) => between(Math.max(43.6, h + d)));
  const weight = [1, 2, 3, 2, 1];
  return [0, 1, 2, 3].map((k) => near.reduce((sum, row, i) => sum + row[k]! * weight[i]!, 0) / 9) as [number, number, number, number];
}

function between(h: number): [number, number, number, number] {
  const table = STATIONS as readonly (readonly number[])[];
  const last = table.length - 1;
  if (h >= table[last]![0]!) {
    // the shoulders closing to the neck
    const t = clamp((h - table[last]![0]!) / (72.7 - table[last]![0]!));
    const top = table[last]!;
    return [top[1]! + (-0.7 - top[1]!) * t, top[2]! + (1.5 - top[2]!) * t, top[3]! + (2.6 - top[3]!) * t, top[4]! + (0.3 - top[4]!) * t];
  }
  let i = 0;
  while (i < last - 1 && table[i + 1]![0]! < h) i++;
  const a = table[i]!;
  const b = table[i + 1]!;
  const t = clamp((h - a[0]!) / (b[0]! - a[0]!));
  return [a[1]! + (b[1]! - a[1]!) * t, a[2]! + (b[2]! - a[2]!) * t, a[3]! + (b[3]! - a[3]!) * t, a[4]! + (b[4]! - a[4]!) * t];
}

function robe(out: Builder, detail: Detail): void {
  const full = detail === "full";
  const step = full ? 0.11 : 0.5;
  const segs = full ? 260 : 60;
  const views = maps(full ? 1.7 : 3);
  const wide = maps(full ? 4.2 : 5.5);
  const rows: Vec3[][] = [];
  const shades: number[][] = [];
  for (let h = 43.5; ; h = Math.min(72.7, h + step)) {
    const [xl, xr, zf, zb] = station(h);
    const cx = (xl + xr) / 2;
    const cz = (zf + zb) / 2;
    const a = Math.max(0.05, (xr - xl) / 2);
    const b = Math.max(0.05, (zf - zb) / 2);
    const row: Vec3[] = [];
    const tone: number[] = [];
    for (let c = 0; c < segs; c++) {
      const t = (c / segs) * Math.PI * 2;
      const sin = Math.sin(t);
      const cos = Math.cos(t);
      // a squarish oval: the robe is broader across its corners than an ellipse
      const px = Math.sign(sin) * Math.abs(sin) ** 0.86;
      const pz = Math.sign(cos) * Math.abs(cos) ** 0.86;
      const x = cx + a * px;
      const z = cz + b * pz;
      const nl = Math.hypot(sin / a, cos / b) || 1;
      const nx = sin / a / nl;
      const nz = cos / b / nl;
      const near = ink(views, x, h, z, nx, nz);
      const around = ink(wide, x, h, z, nx, nz);
      // a drawn line is the bottom of a fold, and the cloth rises beside it
      const hollow = smooth(0.04, 0.4, near);
      const ridge = smooth(0.02, 0.2, around) * (1 - hollow);
      const cloak = nz >= 0 ? inside(CLOAK_FRONT, x, h) : inside(CLOAK_BACK, x, h);
      const proud = smooth(-0.08, 0.1, cloak) * smooth(0, 0.35, Math.abs(nz));
      // the dress under the cloak hangs in upright pleats, deepest towards the feet
      const pleat = (1 - proud) * smooth(56, 46, h) * (Math.abs(Math.sin(t * 17 + Math.sin(t * 5) * 2 + h * 0.08)) - 0.6);
      const swell = Math.sin(t * 9 + h * 0.42) * 0.07 + Math.sin(t * 23 - h * 0.9) * 0.035;
      // the side drawings are busier than the front: they are pressed less deeply
      const depth = 0.65 + 0.35 * nz * nz;
      const collar = 1 - 0.75 * smooth(69.4, 70.6, h);
      const out_ = ((ridge * 0.11 - hollow * 0.24) * depth + proud * 0.24) * collar + pleat * 0.34 + swell;
      row.push(at(x + nx * out_, h, z + nz * out_));
      const streak = 1 + (hash(Math.floor(c / (full ? 5 : 2))) - 0.5) * 0.09 + Math.sin(h * 1.3 + c * 0.11) * Math.sin(h * 0.47 - c * 0.07) * 0.035;
      tone.push(streak * (1 - 0.24 * hollow * depth * collar) * (1 + 0.05 * proud) * (1 - 0.18 * Math.max(0, -pleat)) * (1 - 0.12 * smooth(0.0, -0.12, cloak) * smooth(-0.45, -0.1, cloak)));
    }
    rows.push(row);
    shades.push(tone);
    if (h >= 72.7) break;
  }
  out.skin("copper", rows, { shade: (r, c) => shades[r]![c]! });
  // the foot of the robe is closed, so nothing shows through from below
  const foot = rows[0]!;
  const mid = foot.reduce((sum, p) => add(sum, scale(p, 1 / foot.length)), [0, 0, 0] as Vec3);
  for (let c = 0; c < foot.length; c++) out.tri("copper", mid, foot[(c + 1) % foot.length]!, foot[c]!);
}

/** A point on a smooth curve through the control points, t from 0 to 1. */
function curve(points: readonly (readonly number[])[], t: number): number[] {
  const last = points.length - 1;
  const s = clamp(t) * last;
  const i = Math.min(last - 1, Math.floor(s));
  const f = s - i;
  const p = (k: number): readonly number[] => points[Math.max(0, Math.min(last, k))]!;
  return p(i).map((v, axis) => {
    const [a, b, c, d] = [p(i - 1)[axis]!, v, p(i + 1)[axis]!, p(i + 2)[axis]!];
    return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - 3 * c + d - a) * f * f * f);
  });
}

/**
 * A limb, a sleeve or a lock of hair: rings along a curve. Each control point is [x, h, z, radius]; `ripple(angle, t)` moves the surface in or out, as a share of the
 * radius, and darkens its hollows.
 */
function sweep(out: Builder, material: "copper" | "copperDark" | "gilt", control: readonly (readonly [number, number, number, number])[], rings: number, segs: number, ripple?: (angle: number, t: number) => number): void {
  const rows: Vec3[][] = [];
  const shades: number[][] = [];
  let side: Vec3 = [1, 0, 0];
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const [x, h, z, r] = curve(control, t) as [number, number, number, number];
    const ahead = curve(control, Math.min(1, t + 0.01));
    const behind = curve(control, Math.max(0, t - 0.01));
    const along = unit([ahead[0]! - behind[0]!, ahead[1]! - behind[1]!, ahead[2]! - behind[2]!]);
    side = unit(sub(side, scale(along, dot(side, along))));
    const other = cross(along, side);
    const row: Vec3[] = [];
    const tone: number[] = [];
    for (let c = 0; c < segs; c++) {
      const a = (c / segs) * Math.PI * 2;
      const wave = ripple ? ripple(a, t) : 0;
      const radius = Math.max(0.01, r * (1 + wave));
      row.push(at(x + (side[0] * Math.cos(a) + other[0] * Math.sin(a)) * radius, h + (side[1] * Math.cos(a) + other[1] * Math.sin(a)) * radius, z + (side[2] * Math.cos(a) + other[2] * Math.sin(a)) * radius));
      tone.push(1 + Math.min(0, wave) * 1.1);
    }
    rows.push(row);
    shades.push(tone);
  }
  // columns go round about the curve; seen from outside the skin must face out
  out.skin(material, rows, { shade: (r, c) => shades[r]![c]! });
  for (const [row, flip] of [
    [rows[0]!, true],
    [rows[rows.length - 1]!, false],
  ] as const) {
    const mid = row.reduce((sum, p) => add(sum, scale(p, 1 / row.length)), [0, 0, 0] as Vec3);
    for (let c = 0; c < row.length; c++) {
      const [p, q] = [row[c]!, row[(c + 1) % row.length]!];
      if (flip) out.tri(material, mid, q, p);
      else out.tri(material, mid, p, q);
    }
  }
}

/** The head's outline station by station: [h, left x, right x, front z, back z]. */
const HEAD: readonly (readonly [number, number, number, number, number])[] = [
  [72.3, 0.1, 0.72, 2.8, 2.1],
  [72.5, -0.22, 1.04, 3.18, 1.5],
  [72.9, -0.58, 1.4, 3.3, 0.8],
  [73.4, -0.86, 1.68, 3.36, 0.3],
  [74.0, -1.02, 1.84, 3.36, -0.1],
  [74.7, -1.1, 1.92, 3.34, -0.45],
  [75.3, -1.14, 1.96, 3.42, -0.6],
  [75.9, -1.1, 1.92, 3.3, -0.66],
  [76.5, -0.96, 1.78, 3.02, -0.52],
  [77.0, -0.66, 1.48, 2.5, -0.22],
  [77.31, -0.05, 0.87, 1.8, 0.5],
];
const FACE_X = 0.41;

function head(out: Builder, detail: Detail): void {
  const full = detail === "full";
  const rowsCount = full ? 120 : 24;
  const segs = full ? 132 : 30;
  const rows: Vec3[][] = [];
  const shades: number[][] = [];
  for (let i = 0; i <= rowsCount; i++) {
    const h = 72.3 + ((77.31 - 72.3) * i) / rowsCount;
    let k = 0;
    while (k < HEAD.length - 2 && HEAD[k + 1]![0] < h) k++;
    const [p, q] = [HEAD[k]!, HEAD[k + 1]!];
    const t = clamp((h - p[0]) / (q[0] - p[0]));
    const [xl, xr, zf, zb] = [1, 2, 3, 4].map((j) => p[j]! + (q[j]! - p[j]!) * t) as [number, number, number, number];
    const row: Vec3[] = [];
    const tone: number[] = [];
    for (let c = 0; c < segs; c++) {
      const a = (c / segs) * Math.PI * 2;
      const sin = Math.sin(a);
      const cos = Math.cos(a);
      let x = (xl + xr) / 2 + ((xr - xl) / 2) * sin;
      let z = (zf + zb) / 2 + ((zf - zb) / 2) * Math.sign(cos) * Math.abs(cos) ** 0.9;
      const u = x - FACE_X;
      const au = Math.abs(u);
      const front = smooth(0.3, 0.65, cos);
      // hair: parted in the middle, drawn down to each side in waves, covering the ears
      const hairline = 75.78 - 0.62 * u * u;
      const hair = Math.max(smooth(-0.03, 0.09, h - hairline), smooth(1.12, 1.24, au) * smooth(73.0, 73.5, h), smooth(0.25, -0.1, cos) * smooth(73, 73.5, h));
      const wave = Math.sin((h + au * 0.75) * 15 + Math.sin(a * 5) * 0.8);
      const part = Math.exp(-((u / 0.07) ** 2)) * smooth(75.7, 75.9, h) * front;
      let push = hair * (0.17 + 0.07 * wave) - 0.14 * part;
      let tint = 1 - hair * (0.13 - 0.11 * wave) - 0.3 * part;
      if (front > 0 && hair < 0.9) {
        const face = front * (1 - hair);
        const bridge = smooth(75.1, 74.1, h) * smooth(73.84, 74.0, h);
        push += face * 0.46 * bridge * Math.exp(-((u / (0.12 + 0.11 * smooth(74.6, 74.05, h))) ** 2));
        const nostril = bump((au - 0.17) / 0.11, (h - 73.98) / 0.09);
        const socket = bump((au - 0.53) / 0.34, (h - 74.82) / 0.21);
        const eye = bump((au - 0.53) / 0.24, (h - 74.76) / 0.1);
        const lid = bump((au - 0.53) / 0.28, (h - 74.9) / 0.045);
        // the long straight brow that runs into the nose
        const browLine = 75.1 + 0.08 * Math.sin(clamp((au - 0.1) / 0.95) * Math.PI);
        const brow = Math.exp(-(((h - browLine) / 0.085) ** 2)) * smooth(0.08, 0.22, au) * smooth(1.12, 0.85, au);
        const upper = bump(u / 0.42, (h - 73.57) / 0.075);
        const parting = bump(u / 0.48, (h - 73.41) / 0.045);
        const lower = bump(u / 0.34, (h - 73.23) / 0.085);
        const under = bump(u / 0.34, (h - 73.02) / 0.07);
        const chin = bump(u / 0.42, (h - 72.72) / 0.2);
        const under_nose = bump(u / 0.2, (h - 73.84) / 0.06);
        push += face * (-0.24 * socket + 0.15 * eye + 0.07 * lid + 0.18 * brow + 0.09 * nostril + 0.15 * upper - 0.1 * parting + 0.13 * lower - 0.07 * under + 0.13 * chin);
        tint *= 1 - face * Math.min(0.62, 0.42 * eye + 0.16 * socket + 0.32 * Math.max(0, brow - 0.3) + 0.5 * parting + 0.2 * upper + 0.3 * under_nose + 0.16 * under + 0.2 * nostril);
        tint *= 1 + face * (0.12 * lid + 0.07 * bridge * Math.exp(-((u / 0.14) ** 2)));
      }
      x += sin * push;
      z += cos * push;
      row.push(at(x, h, z));
      tone.push(tint);
    }
    rows.push(row);
    shades.push(tone);
  }
  out.skin("copper", rows, { shade: (r, c) => shades[r]![c]! });
  // the knot of hair at the nape, and the two locks that fall beside the neck
  const lock = (angle: number, t: number): number => 0.1 * Math.sin(t * 38 + angle * 3) + 0.05 * Math.sin(angle * 9 + t * 9);
  sweep(out, "copper", [[0.41, 75.2, -0.3, 0.55], [0.41, 74.3, -0.85, 1.05], [0.41, 73.3, -0.8, 0.95], [0.41, 72.5, -0.45, 0.35]], full ? 34 : 8, full ? 36 : 10, lock);
  sweep(out, "copper", [[-0.75, 74.4, 1.5, 0.3], [-0.95, 73.1, 1.55, 0.42], [-1.05, 71.9, 1.7, 0.34], [-1.3, 70.9, 1.9, 0.16]], full ? 30 : 6, full ? 18 : 6, lock);
  sweep(out, "copper", [[1.6, 74.4, 1.4, 0.3], [1.82, 73.0, 1.4, 0.42], [1.95, 71.7, 1.5, 0.34], [2.25, 70.6, 1.6, 0.16]], full ? 30 : 6, full ? 18 : 6, lock);
  // neck
  sweep(out, "copper", [[0.35, 70.6, 1.1, 1.2], [0.4, 71.5, 1.45, 1.05], [0.41, 72.6, 1.85, 1.02], [0.41, 73.4, 1.9, 0.95]], full ? 14 : 4, full ? 32 : 10);
}

/** The diadem, tilted back on the head, its twenty-five windows and its seven rays. */
function crown(out: Builder, detail: Detail): void {
  const full = detail === "full";
  const tilt = (34 * Math.PI) / 180;
  const centre: Vec3 = [0.39, 76.05, 1.45];
  const forward: Vec3 = [0, Math.sin(tilt), Math.cos(tilt)];
  const up: Vec3 = [0, Math.cos(tilt), -Math.sin(tilt)];
  const spot = (angle: number, radius: number, rise: number): Vec3 => {
    const p = add(centre, add(add(scale([1, 0, 0], Math.cos(angle) * radius), scale(forward, Math.sin(angle) * radius * 0.96)), scale(up, rise)));
    return at(p[0], p[1], p[2]);
  };
  const from = (-42 * Math.PI) / 180;
  const to = (222 * Math.PI) / 180;
  const steps = full ? 72 : 20;
  const profile: [number, number][] = [[1.9, -0.45], [2.07, -0.45], [2.1, -0.25], [2.02, 0.42], [2.12, 0.5], [2.05, 0.66], [1.8, 0.62], [1.75, -0.3], [1.9, -0.45]];
  const rows = profile.map(([radius, rise]) => Array.from({ length: steps + 1 }, (_, i) => spot(from + ((to - from) * i) / steps, radius, rise)));
  out.skin("copper", rows, { closed: false, flip: true });
  // the twenty-five windows round its front
  for (let i = 0; i < 25; i++) {
    const a = (8 * Math.PI) / 180 + ((164 * Math.PI) / 180) * (i / 24);
    const half = (2.1 * Math.PI) / 180;
    out.quad("opening", spot(a + half, 2.13, -0.18), spot(a - half, 2.13, -0.18), spot(a - half, 2.075, 0.34), spot(a + half, 2.075, 0.34), 1.3);
  }
  // the seven rays
  for (let i = 0; i < 7; i++) {
    const a = ((-6 + 32 * i) * Math.PI) / 180;
    const half = (8 * Math.PI) / 180;
    const tip = spot(a, 4.95, 0.3);
    const corners = [spot(a - half, 2.02, 0.08), spot(a, 2.1, -0.16), spot(a + half, 2.02, 0.08), spot(a, 2.0, 0.42)];
    for (let c = 0; c < 4; c++) out.tri("copper", corners[c]!, tip, corners[(c + 1) % 4]!, c % 2 ? 1.06 : 0.86);
  }
}

const TORCH_X = -4.85;
const TORCH_Z = 6.62;

function arms(out: Builder, detail: Detail): void {
  const full = detail === "full";
  const rings = full ? 80 : 16;
  const segs = full ? 56 : 12;
  // the raised right arm: bare from the sleeve to the hand
  sweep(out, "copper", [[-2.9, 69.6, 0.6, 1.5], [-3.75, 72.6, 1.9, 1.32], [-4.15, 75.3, 3.2, 1.06], [-4.25, 77.6, 4.4, 1.08], [-4.45, 79.9, 5.4, 0.8], [-4.55, 81.2, 5.95, 0.57], [-4.7, 82.1, 6.2, 0.66]], rings, segs, (a, t) => (t < 0.28 ? 0.09 * Math.sin(a * 7 + t * 30) * (1 - t / 0.28) : 0));
  // the wide sleeve falling back from it
  sweep(out, "copper", [[-4.12, 75.7, 3.4, 0.7], [-4.15, 74.4, 2.5, 1.55], [-4.05, 72.3, 1.5, 1.85], [-3.75, 70.2, 0.7, 1.95], [-3.4, 68.4, 0.3, 1.55], [-2.7, 66.6, 0.2, 0.7]], rings, full ? 80 : 16, (a, t) => (0.11 * Math.sin(a * 7 + 1.4 * Math.sin(t * 7)) ** 3 + 0.06 * Math.sin(a * 12 - 2 * Math.sin(t * 4 + a)) + 0.04 * Math.sin(t * 19 + a * 2)) * smooth(0, 0.15, t));
  // the right hand round the torch: the palm behind, four fingers and the thumb
  sweep(out, "copper", [[-4.7, 81.6, 6.05, 0.55], [-4.55, 82.5, 6.1, 0.72], [-4.5, 83.3, 6.25, 0.5]], full ? 12 : 4, segs);
  for (let i = 0; i < 4; i++) {
    const h = 81.75 + i * 0.5;
    sweep(out, "copper", [[-4.3, h, 6.1, 0.24], [-4.2, h + 0.05, 6.9, 0.23], [-4.75, h + 0.08, 7.3, 0.22], [-5.35, h + 0.1, 7.05, 0.2], [-5.5, h + 0.1, 6.55, 0.15]], full ? 24 : 6, full ? 12 : 6);
  }
  sweep(out, "copper", [[-4.4, 82.3, 5.9, 0.34], [-5.05, 83.1, 5.85, 0.27], [-5.4, 83.75, 6.35, 0.17]], full ? 10 : 4, full ? 12 : 6);
  // the left arm, bent to hold the tablet, under the cloak's folds
  const cloth = (a: number, t: number): number => 0.09 * Math.sin(a * 6 + 1.3 * Math.sin(t * 6)) ** 3 + 0.05 * Math.sin(t * 26 + 1.5 * Math.sin(a * 2));
  sweep(out, "copper", [[2.6, 70.0, 0.1, 1.3], [4.3, 66.4, -0.9, 1.45], [5.0, 63.0, -1.7, 1.45], [5.7, 62.3, -1.5, 0.95]], rings, full ? 56 : 14, cloth);
  sweep(out, "copper", [[5.5, 62.4, -1.7, 0.95], [6.7, 62.4, -0.9, 0.75], [7.7, 62.7, -0.1, 0.5], [8.3, 63.1, 0.45, 0.45]], full ? 40 : 8, segs);
  // the cloak gathered over the elbow and hanging from it
  sweep(out, "copper", [[4.0, 66.6, -1.5, 0.7], [5.1, 63.6, -2.1, 1.55], [5.25, 61.0, -2.2, 1.7], [4.95, 58.6, -2.1, 1.25], [4.5, 56.4, -1.9, 0.35]], rings, full ? 72 : 14, cloth);
}

/** Stroke letters in a cell 4 wide and 6 high. */
const LETTERS: Record<string, string> = {
  J: "1636 3631 3120 2010 1001", U: "0601 0110 1030 3041 4146", L: "0600 0040", Y: "0623 4623 2320", I: "2026 1636 1030", V: "0620 2046", M: "0006 0623 2346 4640", D: "0006 0626 2644 4442 4220 2000", C: "4536 3616 1605 0501 0110 1030 3041", X: "0046 0640",
};

function tablet(out: Builder, detail: Detail): void {
  const centre: Vec3 = [7.55, 64.35, 1.0];
  const tall = unit([0.34, 0.94, 0]);
  const rough = unit([0.64, -0.42, 0.64]);
  const wide = unit(sub(rough, scale(tall, dot(rough, tall))));
  const face = cross(wide, tall);
  const spot = (u: number, v: number, w: number): Vec3 => {
    const p = add(centre, add(add(scale(wide, u), scale(tall, v)), scale(face, w)));
    return at(p[0], p[1], p[2]);
  };
  const [hw, hh, ht] = [4.14 / 2, 7.19 / 2, 0.61 / 2];
  // a notched upper corner, as on the drawing
  const outline: [number, number][] = [[-hw, -hh], [hw, -hh], [hw, hh - 0.75], [hw - 0.3, hh - 0.75], [hw - 0.3, hh], [-hw, hh]];
  for (let i = 0; i < outline.length; i++) {
    const [a, b] = [outline[i]!, outline[(i + 1) % outline.length]!];
    out.quad("copper", spot(a[0], a[1], -ht), spot(b[0], b[1], -ht), spot(b[0], b[1], ht), spot(a[0], a[1], ht), 0.93);
  }
  // the two faces in small panels, the upper corner notched
  const [across, up] = [8, 14];
  for (let i = 0; i < across; i++)
    for (let j = 0; j < up; j++) {
      const u0 = -hw + (2 * hw * i) / across;
      const u1 = -hw + (2 * hw * (i + 1)) / across;
      const v0 = -hh + (2 * hh * j) / up;
      const v1 = -hh + (2 * hh * (j + 1)) / up;
      const top = j === up - 1 && i === across - 1 ? hh - 0.75 : v1;
      const right = v0 >= hh - 0.75 ? Math.min(u1, hw - 0.3) : u1;
      out.quad("copper", spot(u0, v0, ht), spot(right, v0, ht), spot(right, top, ht), spot(u0, top, ht));
      out.quad("copper", spot(right, v0, -ht), spot(u0, v0, -ht), spot(u0, top, -ht), spot(right, top, -ht), 0.9);
    }
  if (detail !== "full") return;
  const word = (text: string, v: number, size: number): void => {
    const advance = size * 0.82;
    let u = -((text.length - 1) * advance + size * 0.66) / 2;
    for (const letter of text) {
      for (const stroke of (LETTERS[letter] ?? "").split(" ")) {
        const [x0, y0, x1, y1] = [...stroke].map((d) => (Number(d) / 6) * size) as [number, number, number, number];
        out.beam("letter", spot(u + x0, v + y0, ht + 0.05), spot(u + x1, v + y1, ht + 0.05), size * 0.13, 0.08, face);
      }
      u += advance;
    }
  };
  word("JULY", 1.3, 0.85);
  word("IV", 0.05, 0.85);
  word("MDCCLXXVI", -1.15, 0.46);
  // the fingers over its outer edge and the thumb across its face
  for (let i = 0; i < 4; i++) {
    const v = -0.45 - i * 0.48;
    const path: [number, number, number][] = [[hw + 0.1, v - 0.2, -0.7], [hw + 0.45, v, 0], [hw + 0.05, v + 0.1, ht + 0.25], [hw - 0.8, v + 0.15, ht + 0.18]];
    sweep(out, "copper", path.map(([u, vv, w], k): [number, number, number, number] => {
      const p = add(centre, add(add(scale(wide, u), scale(tall, vv)), scale(face, w)));
      return [p[0], p[1], p[2], 0.23 - k * 0.022];
    }), 20, 12);
  }
}

function torch(out: Builder, detail: Detail): void {
  const full = detail === "full";
  const segs = full ? 48 : 12;
  const shape = (profile: readonly (readonly [number, number])[], shade?: (row: number, col: number) => number): void => out.turned("copperDark", profile.map(([r, h]) => [r, h + LIFT] as const), TORCH_X, TORCH_Z, segs, shade);
  shape([[0.02, 79.33], [0.3, 79.42], [0.46, 79.75], [0.3, 80.05], [0.62, 80.25], [0.66, 80.55], [0.45, 80.68]]);
  shape([[0.45, 80.68], [0.6, 83.35]], (_, c) => (c % 4 < 2 ? 1.25 : 0.8));
  shape([[0.6, 83.35], [0.8, 83.55], [0.62, 83.8], [0.9, 84.05], [1.55, 84.36], [1.68, 84.55], [1.36, 84.75], [1.42, 85.25], [1.68, 85.42], [1.66, 85.6], [0.6, 85.62]], (row, c) => (row === 6 && c % 3 === 0 ? 0.55 : 1.05));
  shape([[0.6, 85.62], [0.52, 85.9], [0.66, 86.02], [0.5, 86.15]]);
  // the balcony's rail
  const posts = full ? 24 : 10;
  const rim = (i: number, h: number): Vec3 => at(TORCH_X + 1.62 * Math.sin((i / posts) * Math.PI * 2), h, TORCH_Z + 1.62 * Math.cos((i / posts) * Math.PI * 2));
  for (let i = 0; i < posts; i++) {
    out.beam("copperDark", rim(i, 85.55), rim(i, 86.15), 0.09);
    out.beam("copperDark", rim(i, 86.15), rim(i + 1, 86.15), 0.11);
  }
  // the flame: tongues of gilded copper leaning with the wind
  const tongue = (dx: number, dz: number, from: number, to: number, fat: number, lean: number, turn: number): void => {
    const count = full ? 30 : 8;
    const around = full ? 36 : 10;
    const rows: Vec3[][] = [];
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const r = fat * (0.55 + 1.7 * t - 2.2 * t * t) * (1 - t ** 5);
      const x = TORCH_X + dx + lean * t * t + 0.12 * Math.sin(t * 7 + turn);
      const z = TORCH_Z + dz - lean * 0.7 * t * t;
      rows.push(Array.from({ length: around }, (_, c): Vec3 => {
        const a = (c / around) * Math.PI * 2;
        const lick = 1 + 0.24 * Math.sin(a * 4 + t * 6 + turn) * Math.sin(Math.PI * t);
        return at(x + Math.max(0.01, r * lick) * Math.sin(a), from + (to - from) * t, z + Math.max(0.01, r * lick) * Math.cos(a));
      }));
    }
    out.skin("gilt", rows, { shade: (row, c) => 0.92 + 0.22 * Math.sin((c / around) * Math.PI * 8 + (row / count) * 6 + turn) });
  };
  tongue(0, 0, 86.1, 88.1, 1.02, 0.45, 0);
  tongue(0.45, -0.15, 86.6, 88.42, 0.42, 0.75, 2);
  tongue(-0.45, 0.2, 86.5, 87.75, 0.38, -0.25, 4);
}

function feet(out: Builder, detail: Detail): void {
  const full = detail === "full";
  const segs = full ? 24 : 8;
  const rings = full ? 14 : 5;
  // the left foot forward, the right heel raised behind as she steps
  const rows = Array.from({ length: rings + 1 }, (_, i) => {
    const t = i / rings;
    const [wide, high] = [0.5 - 0.04 * t, 0.3 - 0.17 * t];
    return Array.from({ length: segs }, (_, c): Vec3 => {
      const a = (c / segs) * Math.PI * 2;
      return at(1.75 + 0.2 * t + wide * Math.cos(a), 43.7 + high + high * Math.sin(a), 4.2 + 1.85 * t);
    });
  });
  out.skin("copper", rows);
  const end = at(1.95, 43.83, 6.05);
  for (let c = 0; c < segs; c++) out.tri("copper", end, rows[rings]![c]!, rows[rings]![(c + 1) % segs]!);
  for (let i = 0; i < 5; i++) {
    const x = 1.6 + i * 0.18;
    sweep(out, "copper", [[x, 43.81, 5.9, 0.1], [x + 0.02, 43.8, 6.32 - i * 0.05, 0.085]], full ? 4 : 1, full ? 10 : 5);
  }
  sweep(out, "copper", [[-2.2, 46.1, -4.3, 0.55], [-2.45, 45.0, -5.0, 0.62], [-2.6, 44.2, -5.05, 0.55], [-2.7, 43.75, -4.55, 0.4]], rings, segs);
  out.box("copperDark", [1.1, 43.49 + LIFT, 3.9], [2.75, 43.72 + LIFT, 6.6]);
  // the broken chain at her feet
  const links = full ? 16 : 0;
  for (let i = 0; i < links; i++) {
    const centre: Vec3 = [-3.6 + i * 0.36 + Math.sin(i) * 0.1, 43.72, 5.55 + Math.sin(i * 0.5) * 0.35];
    for (let k = 0; k < 10; k++) {
      const [a, b] = [(k / 10) * Math.PI * 2, ((k + 1) / 10) * Math.PI * 2];
      const spot = (angle: number): Vec3 => (i % 2 ? at(centre[0] + Math.cos(angle) * 0.26, centre[1] + Math.sin(angle) * 0.17, centre[2]) : at(centre[0] + Math.cos(angle) * 0.26, centre[1], centre[2] + Math.sin(angle) * 0.2));
      out.beam("copperDark", spot(a), spot(b), 0.09);
    }
  }
}

export function libertyFigure(out: Builder, detail: Detail): void {
  robe(out, detail);
  head(out, detail);
  crown(out, detail);
  arms(out, detail);
  tablet(out, detail);
  torch(out, detail);
  feet(out, detail);
}
