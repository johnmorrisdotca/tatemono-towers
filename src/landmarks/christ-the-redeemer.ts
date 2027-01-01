import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

const stone = "christTheRedeemerSoapstone";
const granite = "christTheRedeemerGranite";
const joint = "christTheRedeemerJoint";
const coping = "christTheRedeemerCoping";
const pi = Math.PI;
const sides = [-1, 1];
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const bump = (x: number) => Math.exp(-x * x);
type Section = readonly [number, number, number, number, number];
type Tone = (row: number, column: number) => number;

function ring(n: number, point: (a: number) => Vec3): Vec3[] {
  return Array.from({ length: n }, (_, i) => point(2 * pi * i / n));
}

function solid(out: Builder, rows: Vec3[][], flip = false, shade: Tone = () => 1): void {
  out.skin(stone, rows, { flip, shade });
  for (const k of [0, rows.length - 1]) {
    const row = rows[k]!;
    const mean = (j: 0 | 1 | 2) => row.reduce((sum, p) => sum + p[j], 0) / row.length;
    const centre: Vec3 = [mean(0), mean(1), mean(2)];
    row.forEach((p, i) => {
      const q = row[(i + 1) % row.length]!;
      if ((k === 0) !== flip) out.tri(stone, centre, q, p, shade(k, i));
      else out.tri(stone, centre, p, q, shade(k, i));
    });
  }
}

function interpolate(points: readonly (readonly number[])[], t: number, j: number): number {
  const i = Math.floor(t);
  const f = t - i;
  const at = (k: number) => points[Math.max(0, Math.min(points.length - 1, i + k))]![j]!;
  const a = at(-1), b = at(0), c = at(1), d = at(2);
  return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
}

function sweep(out: Builder, path: readonly Section[], axis: "x" | "y" | "z" | "fold", n: number, steps: number, side = 1, tone = 1): void {
  const rows = Array.from({ length: (path.length - 1) * steps + 1 }, (_, i) => {
    const t = i / steps;
    const read = (j: number) => interpolate(path, t, j);
    const x = read(0), y = read(1), z = read(2), w = read(3), h = read(4);
    const tangent = (j: number) => interpolate(path, t + 0.01, j) - interpolate(path, t - 0.01, j);
    const angle = axis === "fold" ? Math.atan2(tangent(0), tangent(1)) : 0;
    return ring(n, (a) => {
      const u = w * Math.sin(a), v = h * Math.cos(a);
      if (axis === "x") return [side * x, y + w * Math.cos(a), z + h * Math.sin(a)];
      if (axis === "z") return [side * (x + w * Math.cos(a)), y + h * Math.sin(a), z];
      return [side * (x + u * Math.cos(angle)), y - u * Math.sin(angle), z + v];
    });
  });
  solid(out, rows, side < 0, () => tone);
}

function pedestal(out: Builder, full: boolean): void {
  const plan = (r: number): [number, number][] => {
    const c = r * 0.64, d = r * 0.93, e = r * 0.58;
    return [[-c, d], [c, d], [r, e], [r, -e], [c, -d], [-c, -d], [-r, -e], [-r, e]];
  };
  out.prism(granite, plan(4.48), 0, 1.19, { shade: 0.86 });
  out.prism(granite, plan(4.56), 1.19, 1.32);
  out.prism(full ? joint : granite, plan(4.19), 1.32, 7.15, { flare: 4.43 / 4.19 });
  out.prism(granite, plan(4.24), 7.15, 7.26, { top: joint });
  out.prism(granite, plan(3.86), 7.26, 7.93);
  out.prism(coping, plan(3.94), 7.93, 8, { top: stone });
  if (!full) return;
  for (let row = 0; row < 9; row++) {
    const course = (t: number, offset: number) => {
      const k = (row + t) / 8;
      const r = row === 8 ? 3.86 : 4.43 - 0.24 * k;
      const y = row === 8 ? 7.26 + 0.67 * t : 1.32 + 5.83 * k;
      return plan(r + offset).map(([x, z]): Vec3 => [x, y, z]);
    };
    const bottom = course(0.01, 0.016), top = course(0.99, 0.016);
    const innerBottom = course(0.01, -0.016), innerTop = course(0.99, -0.016);
    bottom.forEach((a, i) => {
      const next = (i + 1) % 8;
      const count = i % 2 ? 3 : 8;
      const p = (line: Vec3[], f: number): Vec3 => [
        mix(line[i]![0], line[next]![0], f), line[i]![1], mix(line[i]![2], line[next]![2], f),
      ];
      for (let j = 0; j < count; j++) {
        const u = (j + 0.007) / count, v = (j + 0.993) / count;
        const tone = 0.95 + 0.05 * Math.sin(28 * row + 5 * j + a[0]);
        const front = [p(bottom, u), p(bottom, v), p(top, v), p(top, u)] as const;
        const back = [p(innerBottom, u), p(innerBottom, v), p(innerTop, v), p(innerTop, u)] as const;
        out.quad(granite, ...front, tone);
        out.quad(granite, back[3], back[2], back[1], back[0], tone);
        front.forEach((corner, edge) => {
          const end = (edge + 1) % 4;
          out.quad(granite, corner, back[edge]!, back[end]!, front[end]!, tone);
        });
      }
    });
  }
}

// The flutes continue up the exposed triangle of the tunic on the back.
function tunic(out: Builder, full: boolean): void {
  const levels = full ? [8, 8.12, 8.33, 8.48, 11, 15, 19, 24, 28, 30, 32.6] : [8, 17, 28, 32.6];
  const n = full ? 252 : 16;
  const flute = (a: number) => {
    const phase = 42 * a + 0.31 * Math.sin(8 * a) + 0.19 * Math.sin(13 * a);
    return ((1 + Math.cos(phase)) / 2) ** 2;
  };
  const rows = levels.map((y) => ring(n, (a) => {
    const s = Math.sin(a), c = Math.cos(a);
    const f = clamp((y - 8) / 11), shoulder = clamp((y - 28) / 4.6);
    const r = (s ** 4 + c ** 4) ** -0.25;
    const cut = full ? (0.089 * flute(a) + 0.027 * Math.cos(13 * a)) * clamp((y - 8) / 0.33) : 0;
    const base = full ? 0.05 * Math.cos(14 * a) * bump((y - 8.33) / 0.14) : 0;
    return [0.31 - 0.14 * f + (2.99 - 0.19 * f - cut) * s * r, y + base,
      (2.23 - 0.15 * f - cut - 0.19 * shoulder) * c * r];
  }));
  solid(out, rows, false, (i, j) => full ? 0.99 - 0.085 * flute(2 * pi * j / n) - (i === 0 ? 0.09 : 0) : 0.96);
  if (!full) return;
  for (const side of sides) {
    sweep(out, [
      [1.24, 8.19, 1.72, 0.76, 0.17], [1.26, 8.24, 2.21, 0.86, 0.24],
      [1.31, 8.2, 2.48, 0.81, 0.19], [1.33, 8.15, 2.65, 0.74, 0.12],
    ], "z", 20, 3, side);
    for (let i = 0; i < 5; i++) {
      const x = [0.77, 1.16, 1.47, 1.75, 2.01][i]!;
      const w = [0.235, 0.17, 0.155, 0.14, 0.126][i]!;
      const end = 3.04 - 0.022 * i * i;
      sweep(out, [
        [x, 8.18, 2.3, w, w * 0.73], [x, 8.16, end - 0.18, w, w * 0.68],
        [x, 8.13, end - 0.055, w * 0.93, w * 0.53], [x, 8.11, end, w * 0.47, w * 0.28],
      ], "z", 12, 3, side);
    }
  }
}

// A narrow cut on the high side of each broad plane of cloth.
function crease(d: number, width: number): number {
  const t = d / width;
  return 0.24 * bump((t - 0.76) / 1.13) - 0.17 * bump((t + 0.31) / 0.4);
}

function mantle(out: Builder, full: boolean): void {
  const n = full ? 196 : 16;
  const count = full ? 92 : 3;
  const levels = Array.from({ length: count + 1 }, (_, i) => i / count);
  const rows = levels.map((t) => ring(n, (a) => {
    const s = Math.sin(a), c = Math.cos(a);
    const r = (s ** 4 + c ** 4) ** -0.25;
    const u = s * r, v = c * r;
    const b = (1 - u) / 2;
    const front = 16.16 - 1.53 * u + 0.32 * u * u - 0.64 * clamp((u - 0.49) * 7);
    const back = 14.32 + 10.2 * b + 7.93 * b ** 6 + 6.4 * b * (1 - b);
    const hem = mix(front, back, clamp(0.52 - v * 1.1));
    const y = mix(hem, 33.3, t);
    const waist = clamp((y - 15) / 13), chest = clamp((y - 28) / 4);
    const neck = clamp((y - 32) / 1.3);
    const x = 0.29 * (1 - waist) + u * (3.05 + 0.29 * waist + 0.27 * (chest - neck));
    let relief = 0;
    if (full && c > 0) {
      const k = clamp((25.65 - y) / 9.72);
      const fold = x + 2.03 - 3.52 * k ** 1.78;
      const fall = x + 1.98 - 7.69 * k ** 1.68;
      relief = (1.17 * crease(-fold, 0.49) + 0.84 * crease(-fall, 0.56))
        * clamp(k * 4.7) * clamp((1 - k) * 5.7);
      const cross = y - 25.18 + 0.91 * x - 0.11 * x * x;
      relief += crease(cross, 0.62) * bump((x + 0.66) / 1.72);
      relief += 0.125 * bump((x - 1.71) / 0.21) * clamp((22 - y) / 3);
      for (let j = 0; j < 3; j++) {
        const dx = x + 0.14 - j * 0.44;
        const line = y - 27.57 + 1.02 * dx - 0.18 * dx * dx - 0.12 * j;
        relief += 0.51 * crease(line, 0.31) * clamp(dx * 2.8) * clamp((2.4 - x) * 2);
      }
    } else if (c < 0) {
      // The border climbs from the left ankle side of the back to the opposite shoulder.
      const slope = (16.6 - 12.8 * b + 47.58 * b ** 5) / 6.35;
      const seam = (y - back) / Math.hypot(1, slope);
      relief = 0.15 * bump((seam - 0.39) / 0.5);
      if (full) {
        relief += 0.78 * crease(0.91 - seam, 0.43);
        const across = 3.24 - x;
        const upper = y - 29.02 - 0.76 * across - 0.118 * across * across;
        const lower = y - 26.74 - 1.46 * across + 0.115 * across * across;
        const sweep = y - 20.38 - 1.71 * across + 0.08 * across * across;
        relief += clamp((seam - 1) * 1.7) * (
          1.19 * crease(upper, 0.71) + crease(lower, 0.63)
          + 0.83 * crease(sweep, 0.87) + 0.6 * crease(sweep - 3.12, 0.66)
          + 0.56 * crease(upper - 1.74, 0.72));
      }
    }
    const depth = 2.39 + 0.09 * waist - 0.11 * chest - 0.38 * neck;
    return [x, y, v * (depth + relief * clamp(Math.abs(v) * 2) * clamp((33.3 - y) * 1.8))];
  }));
  for (const [y, w, d] of [[33.86, 2.99, 1.68], [34.12, 2.37, 1.36], [34.31, 1.42, 1.06]] as const) {
    rows.push(ring(n, (a) => {
      const s = Math.sin(a), c = Math.cos(a);
      const r = (s ** 4 + c ** 4) ** -0.25;
      return [w * s * r, y - 0.26 * Math.max(0, c) ** 5, d * c * r];
    }));
  }
  const edge = rows[0]!;
  rows.unshift(edge.map(([x, y, z]): Vec3 => [x * 0.82, y + 0.015, z * 0.78]));
  solid(out, rows, false, (i) => i === 0 ? 0.51 : i === 1 ? 0.87 : 0.99);
}

// The two hanging ends turn over the shoulders. The shorter one curls back at the hip.
function stole(out: Builder, full: boolean, side: number): void {
  const long = side > 0;
  const hem: Section[] = long ? [
    [1.43, 17.43, 2.29, 1.58, 2.45], [1.46, 17.36, 2.75, 1.62, 2.87],
    [1.54, 17.27, 2.94, 1.73, 2.95], [1.68, 17.17, 2.82, 1.85, 2.79],
    [2.01, 17.1, 2.97, 2.13, 2.91], [2.69, 17.23, 2.8, 2.73, 2.67],
    [2.97, 17.1, 2.51, 3.04, 2.39], [3.21, 17.24, 2.46, 3.27, 2.28],
    [3.54, 17.4, 1.96, 3.48, 1.78], [3.61, 17.38, 1.28, 3.58, 1.18],
    [3.68, 17.14, 0.2, 3.74, 0.22], [3.48, 17.21, -0.93, 3.55, -1.1],
    [2.86, 17.32, -1.54, 2.78, -1.78], [2.67, 17.28, 0.84, 2.6, 0.82],
    [1.69, 17.26, 2.06, 1.82, 2.14],
  ] : [
    [1.83, 20.23, 2.34, 1.84, 2.38], [1.82, 20.41, 2.77, 1.85, 2.69],
    [2.07, 20.69, 2.83, 2.14, 2.74], [2.74, 20.91, 2.46, 2.69, 2.5],
    [2.91, 21.02, 2.15, 2.98, 2.29], [2.89, 21.62, 1.89, 3.09, 2.04],
    [3.31, 21.78, 1.85, 3.42, 1.95], [3.58, 21.81, 1.42, 3.57, 1.63],
    [3.56, 21.76, 0.3, 3.67, 0.23], [3.41, 21.72, -1.19, 3.58, -1.14],
    [2.69, 21.67, -1.47, 2.67, -1.64], [2.55, 21.53, 1.47, 2.49, 1.46],
    [2.11, 20.06, 2.19, 2.02, 2.19],
  ];
  const outline = full ? hem : hem.filter((_, i) => i % 2 === 0 || i === 1);
  const cols = outline.length * (full ? 4 : 1);
  const levels: Section[] = [
    [0, 0, 1, 1, 0], [0.08, 0, 1.01, 1.01, 0], [0.31, 0, 0.99, 1, 0],
    [0.58, 0, 0.985, 1.025, 0], [0.82, 0, 1, 1.015, 0], [1, 28.65, 1, 1, 0],
    [1, 31.34, 0.99, 0.98, 0], [1, 32.75, 0.96, 0.86, 0],
    [1, 33.74, 0.91, 0.65, -0.04], [1, 34.21, 0.81, 0.36, -0.13],
    [1, 34.36, 0.69, 0.12, -0.17],
  ];
  const extended = [outline.at(-1)!, ...outline, outline[0]!, outline[1]!];
  const rows = levels.filter((_, i) => full || [0, 5, 7, 9].includes(i)).map(([t, level, width, depth, shift]) =>
    Array.from({ length: cols }, (_, j): Vec3 => {
      const get = (k: number) => interpolate(extended, 1 + j * outline.length / cols, k);
      const x = mix(get(0), get(3), t) * width;
      const z = mix(get(2), get(4), t) * depth + shift;
      const y = level || mix(get(1), 28.65, t);
      const roll = long ? 0.12 * bump((x - 2.35) / 0.38) : 0.14 * bump((x - 2.4) / 0.31);
      return [side * x, y - clamp((y - 33) / 1.2) * (x - 1.6) * 0.19, z + roll * clamp(z - 1.6)];
    }));
  solid(out, rows, side < 0, (i) => i === 0 ? 0.82 : 1);
}

function drapery(out: Builder, full: boolean): void {
  for (const s of sides) stole(out, full, s);
  // Upper edge, lower edge, centre depth and projection of the breast fold.
  const breast: Section[] = [
    [-6.43, 32.84, 32.34, 0.83, 0.27], [-5.76, 33.04, 31.19, 1.29, 0.58],
    [-4.43, 33.18, 29.4, 1.7, 0.69], [-3.09, 32.16, 28.23, 2.12, 0.77],
    [-2.1, 31.1, 27.67, 2.39, 0.76], [-1.18, 30.39, 27.5, 2.55, 0.68],
    [-0.36, 30.07, 27.55, 2.56, 0.66], [0.58, 30.12, 27.74, 2.47, 0.52],
    [1.42, 30.64, 27.96, 2.35, 0.39], [2.08, 31.04, 28.28, 2.14, 0.25],
  ];
  const steps = full ? 6 : 1;
  const rows = Array.from({ length: 9 * steps + 1 }, (_, i) => {
    const val = (j: number) => interpolate(breast, i / steps, j);
    const x = val(0), top = val(1), bottom = val(2), z = val(3), depth = val(4);
    return ring(full ? 40 : 7, (a) => {
      const s = Math.sin(a), y = mix(bottom, top, (1 + Math.cos(a)) / 2);
      const line = y - 29.05 - 0.22 * (x + 0.41) ** 2;
      const lap = y - 28.13 - 0.94 * (x + 0.24);
      const relief = s > 0 ? crease(line, 0.48) * clamp((0.22 - x) * 2.3)
        + crease(lap, 0.42) * clamp((x + 0.3) * 3.7) * clamp((1.82 - x) * 2) : 0;
      return [x, y, z + s * (depth + relief)];
    });
  });
  solid(out, rows, false, (_, j) => full ? 1 - 0.15 * bump((j - 19) / 2.3) : 1);
  if (!full) return;
  const fold = (path: Section[], tone = 1) => sweep(out, path, "fold", 14, 5, 1, tone);
  fold([
    [1.66, 15.23, 2.26, 0.052, 0.09], [2.35, 15.58, 2.18, 0.16, 0.24],
    [2.86, 16.03, 2.01, 0.18, 0.32], [3.24, 16.26, 1.54, 0.22, 0.29],
    [3.29, 16.55, 1.02, 0.18, 0.24], [3.19, 17.61, 0.58, 0.12, 0.21],
  ]);
  fold([
    [-2.74, 19.14, 1.8, 0.04, 0.09], [-2.56, 19.81, 2.17, 0.19, 0.24],
    [-1.99, 20.07, 2.43, 0.12, 0.22], [-1.86, 20.43, 2.51, 0.1, 0.15],
  ]);
  for (const s of sides) {
    sweep(out, [
      [0.63, 30.19, 2.4, 0.07, 0.1], [0.97, 31.11, 2.36, 0.13, 0.15],
      [1.17, 32.68, 2.09, 0.15, 0.14], [1.45, 33.72, 1.74, 0.13, 0.12],
      [1.67, 34.3, 1.04, 0.09, 0.12],
    ], "fold", 12, 4, s);
    sweep(out, [
      [0.012, 30.71, 2.51, 0.022, 0.06], [0.078, 30.96, 2.51, 0.15, 0.1],
      [0.105, 31.2, 2.49, 0.16, 0.11], [0.125, 31.31, 2.46, 0.09, 0.08],
    ], "y", 14, 3, s);
  }
}

// Each cuff recedes towards the elbow below the wrist.
function sleeve(out: Builder, full: boolean, side: number): void {
  const sections = [
    [0.28, 34.15, 0.28, 27.87, 2.2], [2.97, 33.87, 3.22, 27.69, 2.18],
    [4.2, 33.56, 4.09, 27.89, 2.02], [5.63, 33.02, 4.88, 28.16, 1.81],
    [6.7, 32.75, 5.76, 28.41, 1.62], [7.89, 32.56, 6.61, 28.46, 1.39],
    [9.23, 32.32, 7.55, 28.35, 1.17], [10.48, 32.28, 8.26, 28.33, 0.89],
  ];
  const n = full ? 72 : 10;
  const count = full ? 98 : 7;
  const rows: Vec3[][] = [];
  const tones: number[][] = [];
  for (let i = 0; i <= count; i++) {
    const k = i / count;
    const val = (j: number) => interpolate(sections, 7 * k, j);
    const tone: number[] = [];
    rows.push(ring(n, (a) => {
      const v = (1 - Math.cos(a)) / 2;
      const x = mix(val(0), val(2), v) + 0.67 * v * (1 - v) * k;
      const y = mix(val(1), val(3), v);
      const z = Math.sin(a);
      let depth = val(4), shadow = 0;
      const folds = z >= 0 ? [
        [4.72, 1.51, 0.51, 0.7], [6.48, 3.12, 0.68, 1.04],
        [7.88, 4.13, 0.59, 1.23], [9.47, 4.28, 0.53, 1.31],
      ] as const : [
        [4.11, 1.36, 0.48, 0.88], [5.44, 2.98, 0.56, 1.14],
        [7.21, 3.86, 0.65, 1.33], [9.29, 4.73, 0.61, 1.38],
      ] as const;
      for (const [start, run, width, power] of folds) {
        const d = x - start + run * v ** power;
        const weight = clamp((k - 0.11) * 5) * clamp((1 - k) * 10) * Math.abs(z);
        depth += crease(d, width) * weight;
        shadow += (full ? 0.14 : 0.21) * bump((d / width + 0.31) / (full ? 0.38 : 0.81)) * weight;
      }
      tone.push(1 - shadow - 0.13 * v ** 3);
      return [side * x, y, z * depth + 0.16 * k];
    }));
    tones.push(tone);
  }
  if (full) {
    for (const [r, inset, tone] of [[0.975, 0.017, 0.95], [0.92, 0.066, 0.79], [0.69, 0.23, 0.64], [0.35, 0.41, 0.55]] as const) {
      rows.push(ring(n, (a) => {
        const v = (1 - r * Math.cos(a)) / 2;
        return [side * (mix(10.48, 8.26, v) + 0.67 * v * (1 - v) - inset),
          mix(32.28, 28.33, v), 0.16 + 0.89 * r * Math.sin(a)];
      }));
      tones.push(Array<number>(n).fill(tone));
    }
  }
  solid(out, rows, side < 0, (i, j) => tones[i]![j]!);
}

function hand(out: Builder, full: boolean, side: number): void {
  const palm: Section[] = [
    [9.48, 31.55, 0.14, 0.53, 0.49], [10.48, 31.62, 0.16, 0.51, 0.47],
    [10.91, 31.63, 0.18, 0.54, 0.43], [11.42, 31.59, 0.19, 0.66, 0.41],
    [11.97, 31.57, 0.2, 0.68, 0.37], [12.36, 31.59, 0.22, 0.59, 0.32],
    [12.52, 31.59, 0.23, 0.49, 0.23],
  ];
  if (!full) palm.push([13.62, 31.63, 0.36, 0.48, 0.2], [14, 31.68, 0.4, 0.17, 0.09]);
  sweep(out, palm, "x", full ? 24 : 6, full ? 4 : 1, side);
  sweep(out, [
    [10.85, 31.75, 0.27, 0.21, 0.2], [11.34, 31.93, 0.45, 0.36, 0.31],
    [11.82, 32.12, 0.6, 0.26, 0.24], [12.24, 32.19, 0.68, 0.18, 0.19],
    [12.71, 32.17, 0.72, 0.13, 0.15], [12.86, 32.2, 0.73, 0.063, 0.09],
  ], "x", full ? 16 : 5, full ? 4 : 1, side);
  if (!full) return;
  for (let i = 0; i < 4; i++) {
    const y = 31.99 - 0.263 * i;
    const end = [13.79, 14, 13.8, 13.44][i]!;
    const r = 0.154 - 0.006 * i;
    const z = 0.18 + 0.04 * i;
    const tilt = 0.025 + 0.031 * i;
    sweep(out, [
      [11.96, y, z, r * 1.13, 0.235], [12.45, y, z + 0.03, r, 0.217],
      [12.85, y + 0.02, z + 0.05, r, 0.194],
      [end - 0.33, y + tilt, z + 0.11, r * 0.97, 0.18],
      [end - 0.09, y + tilt, z + 0.14, r * 0.87, 0.151],
      [end, y + tilt - 0.012, z + 0.15, 0.054, 0.078],
    ], "x", 14, 3, side);
  }
  sweep(out, [
    [10.94, 31.42, 0.41, 0.08, 0.13], [11.44, 31.23, 0.45, 0.24, 0.16],
    [11.95, 31.23, 0.47, 0.25, 0.18], [12.36, 31.39, 0.48, 0.13, 0.11],
  ], "fold", 14, 4, side);
  sweep(out, [
    [11.47, 31.56, 0.47, 0.081, 0.082], [11.75, 31.68, 0.54, 0.13, 0.093],
    [12.07, 31.66, 0.56, 0.104, 0.08], [12.29, 31.56, 0.5, 0.058, 0.064],
  ], "fold", 10, 3, side, 0.95);
}

function bowed(x: number, y: number, z: number): Vec3 {
  const front = clamp(z / 1.45);
  return [x, y - 0.167 * front * clamp(38 - y), z + (0.39 + 0.117 * (y - 34)) * front];
}

// The face narrows in two stages, at the cheekbones and again at the squared beard.
function face(out: Builder, full: boolean): void {
  const profile: Section[] = [
    [33.72, 0.28, 1.08, 1.35, 0], [33.81, 0.43, 0.92, 1.5, 0],
    [34.16, 0.57, 0.67, 1.59, 0], [34.47, 0.72, 0.52, 1.54, 0],
    [34.72, 0.82, 0.45, 1.57, 0], [34.96, 0.89, 0.42, 1.59, 0.02],
    [35.07, 0.93, 0.41, 1.6, 0.18], [35.15, 0.955, 0.41, 1.62, 0.51],
    [35.25, 0.99, 0.42, 1.64, 0.55], [35.53, 1.06, 0.43, 1.7, 0.36],
    [35.83, 1.09, 0.43, 1.74, 0.21], [36.04, 1.1, 0.45, 1.82, 0.09],
    [36.25, 1.12, 0.47, 1.86, 0.02], [36.67, 1.13, 0.49, 1.89, 0],
    [36.95, 1.08, 0.48, 1.85, 0], [37.3, 0.94, 0.47, 1.59, 0],
  ];
  const steps = full ? 6 : 1;
  const n = full ? 152 : 12;
  const rows: Vec3[][] = [];
  const shades: number[][] = [];
  for (let i = 0; i <= (profile.length - 1) * steps; i++) {
    if (!full && ![0, 2, 4, 7, 10, 11, 13, 15].includes(i)) continue;
    const get = (k: number) => interpolate(profile, i / steps, k);
    const y = get(0), width = get(1), side = get(2), mid = get(3), nose = get(4);
    const tones: number[] = [];
    rows.push(ring(n, (a) => {
      const x = width * Math.sin(a), u = Math.abs(x), c = Math.cos(a);
      if (c <= 0) {
        tones.push(0.92);
        return bowed(x, y, side + width * c);
      }
      let z = side + (mid - side) * c ** 0.62;
      const eye = (u - 0.494) / 0.32;
      const lid = 35.84 + 0.053 * (1 - eye * eye) + 0.044 * eye;
      const brow = 36.016 + 0.15 * u - 0.23 * Math.max(0, u - 0.67);
      const socket = bump(eye * 0.89) * bump((y - 35.86) / 0.18);
      const ridge = bump((y - brow) / 0.088) * bump(eye * 0.74);
      z += nose * clamp(1.62 - u / (0.136 + 0.044 * bump((y - 35.2) / 0.16)));
      z += 0.126 * ridge - 0.168 * socket;
      let shade = 1 - 0.21 * socket;
      if (full) {
        const mask = clamp((1 - Math.abs(eye)) * 4);
        const seam = bump((y - lid) / 0.023) * mask;
        const lip = y - 34.79 + 0.077 * (u / 0.38) ** 2;
        const mouth = bump(lip / 0.027) * clamp((0.41 - u) * 14);
        const wing = bump((u - 0.173) / 0.085) * bump((y - 35.17) / 0.087);
        const nostril = bump((u - 0.164) / 0.058) * bump((y - 35.104) / 0.042);
        z += 0.14 * wing - 0.079 * nostril - 0.044 * seam;
        z += mask * (0.069 * bump((y - lid - 0.061) / 0.058) + 0.063 * bump((y - lid + 0.059) / 0.054));
        z += 0.106 * bump((u - 0.67) / 0.225) * bump((y - 35.52) / 0.25);
        z -= 0.09 * bump((u - 0.59) / 0.19) * bump((y - 35) / 0.35);
        z += (0.086 * bump((lip + 0.079) / 0.059) + 0.099 * bump((lip - 0.07) / 0.068)) * bump(u / 0.315) - 0.055 * mouth;
        z += 0.072 * bump((y - 35.01 + 0.57 * u) / 0.09) * bump((u - 0.21) / 0.23);
        z += 0.13 * bump((u - 0.292) / 0.143) * bump((y - 34.12) / 0.312);
        z -= 0.067 * bump(x / 0.075) * bump((y - 34.13) / 0.31);
        shade -= 0.32 * seam + 0.37 * mouth + 0.31 * nostril + 0.15 * bump((y - 35.065) / 0.073) * bump(x / 0.24);
      }
      tones.push(shade);
      return bowed(x, y, z);
    }));
    shades.push(tones);
  }
  solid(out, rows, false, (i, j) => shades[i]![j]!);
}

function hair(out: Builder, full: boolean): void {
  // The centre part opens out into two long locks lying on the shoulders.
  const profile = [
    [33.57, 1.55, 0.21, 0.9, 0.63, -1.13], [33.97, 1.49, 0.24, 1.09, 0.54, -1.18],
    [34.72, 1.415, 0.28, 1.2, 0.48, -1.17], [35.58, 1.37, 0.34, 1.41, 0.55, -1.12],
    [36.21, 1.32, 0.39, 1.59, 0.89, -1.05], [36.56, 1.29, 0.39, 1.72, 1.39, -1],
    [36.79, 1.24, 0.4, 1.77, 1.78, -0.93], [36.97, 1.18, 0.4, 1.73, 1.95, -0.84],
    [37.31, 1.17, 0.41, 1.54, 1.86, -0.72], [37.63, 0.99, 0.43, 1.29, 1.61, -0.53],
    [37.86, 0.69, 0.46, 1.01, 1.24, -0.23], [37.974, 0.31, 0.49, 0.71, 0.84, 0.16],
    [38, 0.07, 0.51, 0.56, 0.57, 0.45],
  ];
  const rows: Vec3[][] = [];
  const steps = full ? 4 : 1;
  const n = full ? 112 : 12;
  for (let i = 0; i <= (profile.length - 1) * steps; i++) {
    if (!full && ![0, 3, 5, 7, 9, 12].includes(i)) continue;
    const get = (j: number) => interpolate(profile, i / steps, j);
    const y = get(0), w = get(1), side = get(2), lock = get(3), front = get(4), back = get(5);
    rows.push(ring(n, (a) => {
      const s = Math.sin(a), c = Math.cos(a), u = Math.abs(s);
      const k = clamp((37.6 - y) / 0.85);
      const ridge = full ? 0.029 * Math.cos(24 * a + 0.67 * Math.sin(2.1 * y) * s) * k * clamp(u + 0.42 - c) : 0;
      const x = (w + ridge) * s;
      let z = side + (side - back) * c;
      if (c > 0) {
        const fringe = mix(front, lock, clamp(u / 0.76) ** 2);
        const ends = mix(fringe, side, 1 - clamp(c / 0.65) ** 0.67);
        z = mix(side + (front - side) * c, ends, k);
        z -= 0.045 * bump(x / 0.054) * bump((y - 37.22) / 0.43);
      }
      return bowed(x, y, z + c * ridge);
    }));
  }
  solid(out, rows, false, (i) => i === 0 ? 0.77 : 0.976);
  if (!full) return;
  for (const s of sides) {
    for (let i = 0; i < 4; i++) {
      const k = i * 0.105;
      const lock: Section[] = [
        [0.038, 36.99 + k, 1.94 - k * 0.19, 0.035, 0.059],
        [0.28, 36.83 + k, 1.93 - k * 0.21, 0.074, 0.085],
        [0.77, 36.69 + k, 1.77 - k * 0.49, 0.076, 0.097],
        [1.02 + k * 0.38, 36.44 + k, 1.52 - k * 0.81, 0.093, 0.12],
        [1.11 + k * 0.51, 35.98, 1.42 - 1.64 * k, 0.102, 0.131],
        [1.09 + k * 0.71, 35.29, 1.29 - 1.43 * k, 0.119, 0.14],
        [1.12 + k * 0.81, 34.67, 1.12 - 1.39 * k, 0.127, 0.15],
        [1.24 + k * 0.67, 34.18, 1.06 - 1.26 * k, 0.105, 0.135],
        [1.4 + k * 0.48, 33.85, 0.88 - 1.31 * k, 0.064, 0.091],
      ];
      sweep(out, lock.map(([x, y, z, w, h]): Section => [...bowed(x, y, z), w, h]),
        "fold", 12, 4, s, 0.988 - 0.016 * i);
    }
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  pedestal(out, full);
  tunic(out, full);
  mantle(out, full);
  for (const s of sides) {
    sleeve(out, full, s);
    hand(out, full, s);
  }
  drapery(out, full);
  sweep(out, [
    [0, 32.87, 0.38, 1.64, 1.52], [0, 33.81, 0.27, 1.18, 1.14],
    [0, 34.67, 0.14, 0.96, 0.94], [0, 35.39, 0.18, 0.92, 0.89],
  ], "y", full ? 36 : 8, full ? 4 : 1);
  hair(out, full);
  face(out, full);
  return out.done();
}

export const christTheRedeemer: Landmark = {
  id: "christ-the-redeemer",
  name: { en: "Christ the Redeemer", ja: "コルコバードのキリスト像" },
  place: { en: "Rio de Janeiro, Brazil", ja: "ブラジル・リオデジャネイロ" },
  year: 1931,
  height: 38,
  heights: { architectural: 38 },
  heightSource: {
    en: "English Wikipedia gives 38 m including the 8 m pedestal and the 30 m statue.",
    ja: "ウィキペディア英語版によると、台座が8m、像が30mで、合わせて38mです。",
  },
  at: { lon: -43.21055556, lat: -22.95194444 },
  turn: 104,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Arne Müseler (CC BY-SA 3.0 de), Donatas Dabravolskas (CC BY-SA 4.0), Núcleo de digitalização / IMS (Public domain), KátiaLira (CC BY-SA 3.0), Isac Nóbrega/PR (CC BY 2.0), Jim Killock (CC BY-SA 2.0), Yeuxpapilon (CC BY-SA 4.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのArne Müseler（CC BY-SA 3.0 de）、Donatas Dabravolskas（CC BY-SA 4.0）、Núcleo de digitalização / IMS（パブリックドメイン）、KátiaLira（CC BY-SA 3.0）、Isac Nóbrega/PR（CC BY 2.0）、Jim Killock（CC BY-SA 2.0）、Yeuxpapilon（CC BY-SA 4.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "The bowed head, open hands, robe folds and clipped corners of the pedestal follow the photographs, including the third photo of visiting students (photograph by Augusto Malta, digitization by Núcleo de digitalização / IMS).",
      ja: "見学に来た学生たちが写る3枚目の写真（撮影はAugusto Malta、デジタル化はNúcleo de digitalização / IMS）などをもとに、少しうつむいた顔、開いた手、衣のひだ、台座の角を切り落とした形をなぞりました。",
    },
  },
  tags: ["statue", "monument", "rio-de-janeiro", "brazil"],
  status: "real",
  setting: { surroundings: "plaza", light: "flood", lamp: "#ffe5b8" },
  build,
};
