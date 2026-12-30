import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import { dome } from "../parts/dome.ts";
import type { Detail, Landmark } from "../types.ts";

const stone = "christStone";
const hollow = "christShade";
const granite = "christGranite";
const { PI, sin, cos, abs, sqrt, exp } = Math;
const turn = 2 * PI;
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const bell = (x: number, width: number): number => exp(-((x / width) ** 2));
function ease(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function points(n: number, point: (i: number) => Vec3): Vec3[] {
  return Array.from({ length: n }, (_, i) => point(i));
}

type Sections = readonly (readonly [number, number, number, number, number])[];

function section(keys: Sections, t: number): [number, number, number, number] {
  let i = 0;
  while (i + 2 < keys.length && keys[i + 1]![0] < t) i++;
  const b = keys[i]!;
  const c = keys[i + 1]!;
  const a = keys[i - 1] ?? b;
  const d = keys[i + 2] ?? c;
  const gap = c[0] - b[0];
  const u = Math.min(1, Math.max(0, (t - b[0]) / gap));
  const slope = (p: number, q: number): number => p * q <= 0 ? 0 : 2 * p * q / (p + q);
  function value(k: 1 | 2 | 3 | 4): number {
    const m = (c[k] - b[k]) / gap;
    const left = a === b ? m : slope((b[k] - a[k]) / (b[0] - a[0]), m);
    const right = d === c ? m : slope(m, (d[k] - c[k]) / (d[0] - c[0]));
    return mix(b[k], c[k], u * u * (3 - 2 * u)) + gap * u * (1 - u) * ((1 - u) * left - u * right);
  }
  return [value(1), value(2), value(3), value(4)];
}

function end(out: Builder, row: Vec3[], centre: Vec3, reverse = false): void {
  row.forEach((p, i) => {
    const q = row[(i + 1) % row.length]!;
    out.tri(stone, centre, reverse ? q : p, reverse ? p : q);
  });
}

function pedestal(out: Builder, full: boolean): void {
  const octagon = (r: number, f: number): [number, number][] => [
    [-f, r], [f, r], [r, f], [r, -f], [f, -r], [-f, -r], [-r, -f], [-r, f],
  ];
  out.prism(granite, octagon(4.7, 2.92), 0, 0.6, { shade: 0.91 });
  out.prism(granite, octagon(4.5, 2.8), 0.6, 7.5, { shade: full ? 1.21 : 1 });
  out.prism(granite, octagon(3.99, 2.56), 7.5, 7.91);
  out.prism("christCap", octagon(3.54, 2.31), 7.91, 8);
  if (!full) return;
  out.prism(granite, octagon(4.74, 2.95), 0.54, 0.64, { shade: 1.08 });
  out.prism(granite, octagon(4.58, 2.85), 7.39, 7.5, { shade: 1.1 });
  const plan = octagon(4.5, 2.8);
  plan.forEach(([x, z], i) => {
    const [bx, bz] = plan[(i + 1) % 8]!;
    const length = Math.hypot(bx - x, bz - z);
    const dx = (bx - x) / length;
    const dz = (bz - z) / length;
    const count = i % 2 ? 3 : 7;
    const pitch = length / count;
    for (let j = 0; j < 9; j++) {
      const shift = j % 2 ? 0.5 : 0;
      for (let k = 0; k < count + shift; k++) {
        const l = Math.max(0, (k - shift) * pitch) + 0.007;
        const r = Math.min(length, (k + 1 - shift) * pitch) - 0.007;
        out.block(granite, [x + dx * l, 0.645 + j * 0.75, z + dz * l],
          [dx * (r - l), 0, dz * (r - l)], [0, 0.737, 0], [-dz * 0.017, 0, dx * 0.017],
          0.99 + 0.034 * sin(24 * j + 13 * i + 4 * k));
      }
    }
  });
}

// The tunic shows all the way up the back on one side of the falling mantle.
const torso: Sections = [
  [8, 3.1, 2.3, 3.65, 0], [10, 3.1, 2.24, 3.6, 0], [14, 2.95, 2.14, 3.55, 0],
  [17, 3.1, 2.05, 3.5, 0], [19, 3.3, 2.02, 3.45, 0], [21, 3.6, 2, 3.4, 0],
  [26, 3.7, 1.91, 3.35, 0], [28, 3.7, 1.8, 3.2, 0.04], [31, 3.78, 1.72, 2.9, 0.08],
  [32.8, 3.68, 1.39, 2.65, 0.09], [33.55, 3.06, 1.12, 2.45, 0.09],
  [34.3, 1.6, 0.91, 2.25, 0.1], [34.52, 0.74, 0.69, 2, 0.12],
];

function robe(a: number, y: number, extra: number): Vec3 {
  const [width, depth, power, z] = section(torso, y);
  const s = sin(a);
  const c = cos(a);
  const scale = (abs(s) ** power + abs(c) ** power) ** (-1 / power);
  return [(width + extra) * scale * s, y, z + (depth + extra) * scale * c];
}

function hem(a: number): number {
  const s = sin(a);
  const c = cos(a);
  const u = (s + 1) / 2;
  const front = 17.5 - 3.1 * u - 0.48 * sin(PI * u) + 0.38 * bell(s - 0.51, 0.19);
  const back = 14.4 + 10.1 * (1 - u) ** 1.36;
  return mix(front, back, ease(0.18, -0.44, c)) + 0.055 * sin(13 * a);
}

function tunic(out: Builder, full: boolean): void {
  const folds = full ? 48 : 16;
  const steps = full ? 8 : 2;
  const count = folds * steps;
  const rows = (full ? [8, 8.06, 8.24, 8.47, 8.78, 10, 12, 14, 16, 18, 21, 24, 26] : [8, 10, 14, 20, 26]).map(y =>
    points(count, j => {
      const a = turn * j / count;
      const angle = a + 0.012 * sin(9 * a) + 0.006 * sin(17 * a + 0.19 * y) + 0.004 * sin(21 * a);
      const ridge = ((1 - cos(turn * j / steps)) / 2) ** 1.65;
      const depth = (full ? 0.109 + 0.017 * sin(7 * a) + 0.011 * cos(13 * a) : 0.09) * (1 - ridge);
      const cover = ease(hem(angle) - 0.13, hem(angle) + 0.44, y);
      const foot = ease(0.35, 0.13, abs(abs(sin(angle)) - 0.425)) * ease(0.45, 0.78, cos(angle));
      const lift = foot * ease(9.05, 8, y);
      const h = y + 0.425 * lift + 0.034 * ridge * ease(8.9, 8, y);
      return robe(angle, h, -depth * (1 - 0.82 * lift) - cover * 0.42 + 0.21 * lift);
    }));
  out.skin(stone, rows, { shade: (_, j) => 0.97 - 0.03 * cos(turn * j / steps) });
  end(out, rows[0]!, [0, 8, 0], true);
}

const fold = (d: number, w: number): number => 0.109 * bell(d - 1.24 * w, 1.68 * w) - 0.088 * bell(d, 0.68 * w);

function mantle(out: Builder, full: boolean): void {
  const n = full ? 160 : 20;
  const levels = full ? 60 : 4;
  const rows: Vec3[][] = [];
  const row = (t: number, over: number, lip: number, height?: number): Vec3[] => points(n, j => {
    // Two fixed columns run from the left armpit to the opposite hem.
    const d = 1 - t;
    const inner = -0.59 + 0.13 * d + 0.98 * d * d;
    const outer = -0.43 + 0.82 * d + 0.89 * d * d;
    const a = !full ? turn * j / n : j <= 36 ? mix(-PI / 2, inner, j / 36)
      : j <= 72 ? mix(inner, outer, (j - 36) / 36)
      : j <= 108 ? mix(outer, PI / 2, (j - 72) / 36) : PI / 2 + PI * (j - 108) / 52;
    const bottom = hem(a);
    const arch = 1.28 * ease(0.48, -0.51, a) * ease(-1.49, -0.65, a);
    const front = 28 - 12 * d + (bottom - 16) * ease(0.44, 1, d)
      + arch * ease(0, 0.2, d) * ease(0.49, 0.2, d);
    const y = height ?? mix(mix(bottom, 28, t), front, full ? ease(0, 0.42, cos(a)) : 0) + lip;
    const [x, , z] = robe(a, y, 0);
    const c = cos(a);
    const f = ease(0.05, 0.63, c);
    const b = ease(-0.08, -0.58, c);
    const fall = ease(28.8, 26.9, y);
    let relief = 0;
    if (full) {
      const tuck = ease(2.1, 1.48, x) * ease(-1.78, -0.35, x);
      const waist = 12 * d;
      relief = f * (fall * (fold(a - inner, 0.111) * ease(1, 0.87, d)
        + 0.79 * fold(a - outer, 0.098) * ease(0.83, 0.59, d))
        + tuck * (0.71 * fold(waist - 2.2, 0.34) + 0.53 * fold(waist - 1.4, 0.3)
          + 0.4 * fold(waist - 0.6, 0.29)) * ease(28, 27.5, y)
        + 0.079 * bell(x + 2.8, 0.48) * fall);
      const back = x - 2.83 + 0.17 * (y - 19) + 0.013 * (y - 19) ** 2;
      const edge = y - bottom;
      relief += b * (fold(edge - 0.94, 0.63) + 0.55 * fold(edge - 2.53, 0.81)
        + fold(back, 0.86) * ease(19, 27, y) + fold(back + 1.28, 0.72) * ease(25, 30, y));
      relief *= ease(34, 32, y);
    }
    const rim = 0.12 * ease(1.15, 0, y - bottom);
    return [x + sin(a) * over, y, z + c * (over + rim) + Math.sign(c) * relief];
  });
  rows.push(row(0, -0.63, 0.08), row(0, 0.02, 0));
  if (full) rows.push(row(0, 0.04, 0.08));
  for (let i = 1; i <= levels; i++) rows.push(row(i / levels, 0, 0));
  const upper = full ? 20 : 5;
  for (let i = 1; i <= upper; i++) rows.push(row(1, 0, 0, 28 + 6.52 * i / upper));
  out.skin(stone, rows);
  end(out, rows.at(-1)!, [0, 34.53, 0.12]);
}

// Lower edge, neckline and their depths along the sweep to the hanging stole.
const sweep: Sections = [
  [-6.72, 32.02, 32.43, 0.71, 0.54], [-5.96, 31.19, 32.91, 1.16, 0.52],
  [-4.68, 29.86, 33.35, 1.44, 0.57], [-3.55, 28.86, 33.7, 1.67, 0.54],
  [-2.7, 28.16, 33.91, 1.89, 0.65], [-1.92, 27.77, 33.96, 2.04, 0.84],
  [-1.56, 27.68, 32.83, 2.09, 1.26], [-1.22, 27.63, 31.48, 2.11, 1.59],
  [-0.74, 27.62, 30.33, 2.12, 1.74], [-0.31, 27.64, 29.65, 2.11, 1.79],
  [0, 27.68, 29.46, 2.1, 1.79], [0.38, 27.75, 29.83, 2.09, 1.78],
  [0.86, 27.86, 30.98, 2.07, 1.71], [1.21, 27.96, 32.39, 2.05, 1.45],
  [1.54, 28.04, 34.03, 2.01, 0.87], [2.22, 28.18, 33.89, 1.86, 0.66],
];

function collar(out: Builder, full: boolean): void {
  const width = full ? 112 : 14;
  const height = full ? 34 : 4;
  const rows: Vec3[][] = [];
  for (let i = -2; i <= height; i++) {
    const t = Math.max(0, i / height);
    rows.push(points(width + 1, j => {
      const x = mix(-6.72, 2.22, j / width);
      const [bottom, top, lo, hi] = section(sweep, x);
      const crease = 28.99 + 0.264 * (x + 0.54) ** 2;
      const mid = mix(mix(bottom, top, 0.51), crease, ease(-4.2, -2.85, x) * ease(1.7, 1.15, x));
      const h = t <= 0.5 ? mix(bottom, mid, t * 2) : mix(mid, top, 2 * t - 1);
      const drape = fold(0.5 - t, 0.096) * ease(-4.95, -3.3, x) * ease(0.75, -0.25, x);
      const turnUp = fold(t - 0.235, 0.087) * ease(-0.57, 0.29, x);
      const rise = ease(-6.72, -5.54, x) * ease(2.22, 1.54, x);
      const swell = 0.205 * sin(PI * t) ** 0.72 + drape + turnUp + 0.054 * bell(t - 0.86, 0.09);
      const z = mix(lo, hi, t ** 1.56) + swell * rise;
      const inset = i === -2 ? 1.13 : i === -1 ? 0.16 : 0;
      return [x, h + (i === -2 ? 0.32 : i === 0 ? 0.047 : 0), z - inset];
    }));
  }
  out.skin(stone, rows, { closed: false });
}

function stole(out: Builder, full: boolean): void {
  const n = full ? 36 : 6;
  const h = full ? 28 : 5;
  const rows: Vec3[][] = [];
  for (let i = 0; i <= h; i++) {
    const t = i / h;
    const front = points(n + 1, j => {
      const u = j / n;
      const y = mix(17.08 - 0.31 * sin(PI * u) - 0.08 * sin(3 * PI * u), 34.37 - 0.86 * u, t);
      const shoulder = ease(30, 34.4, y);
      const x = 1.56 + 2.19 * u + 0.09 * sin(PI * t) - shoulder * (0.24 + 0.13 * u);
      const z = 2.3 - 0.23 * u - 0.83 * u ** 3 - (1.51 - 0.49 * u) * shoulder
        + 0.16 * bell(y - 28.5, 2.75) + 0.08 * cos(turn * (u - 0.22))
        + 0.047 * bell(u - 0.12, 0.072) - 0.041 * bell(u - 0.052, 0.04) - 0.074 * bell(u - 0.72, 0.086);
      return [x, y, z];
    });
    const back = [...front].reverse().map(([x, y, z]): Vec3 => [x - 0.23, y + 0.04 - 0.48 * t ** 8, z - 1.16]);
    rows.push([...front, ...back]);
  }
  out.skin(stone, rows);
  for (const i of [0, h]) {
    const row = rows[i]!;
    const back = row.slice(n + 1).reverse();
    out.skin(stone, [row.slice(0, n + 1), back], { closed: false, flip: i === 0 });
  }
}

// The short return on the opposite hip curls back under itself at the lower corner.
function returnFold(out: Builder): void {
  const edge: Sections = [
    [0, -3.34, 21.85, -0.72, -3.43], [0.14, -3.62, 21.72, 0.62, -3.78],
    [0.27, -3.5, 21.65, 1.19, -3.7], [0.42, -3.07, 21.5, 1.51, -3.16],
    [0.49, -3.03, 20.93, 1.42, -3.11], [0.57, -2.88, 20.77, 1.76, -3.03],
    [0.72, -2.1, 20.39, 2.08, -2.47], [0.81, -1.98, 20.17, 1.94, -2.25],
    [0.92, -2.7, 19.87, 1.74, -2.17], [1, -2.87, 19.12, 0.57, -1.89],
  ];
  const rows = Array.from({ length: 26 }, (_, i) => points(49, j => {
    const u = j / 48;
    const t = i / 25;
    const [x, y, z, high] = section(edge, u);
    const top = 2.07 - 1.73 * (1 - u) ** 3 + 0.16 * sin(5 * PI * u) - 0.74 * ease(0.83, 1, u);
    return [mix(x, high, t), mix(y, 29.38, t), mix(z, top, ease(0, 0.71, t))];
  }));
  out.skin(stone, rows, { closed: false });
  const rim = rows[0]!;
  out.skin(stone, [rim.map(([x, y, z]): Vec3 => [x + 0.35, y + 0.09, z * 0.66]), rim],
    { closed: false });
}

// The cut across each sleeve is oblique. Its low point lies well inside the wrist.
const sleeves: Sections = [
  [0, 34.36, 27.92, 1.43, 0], [0.05, 34.3, 27.72, 1.49, 0.01],
  [0.23, 33.79, 27.56, 1.41, 0.05], [0.39, 33.2, 27.61, 1.26, 0.11],
  [0.54, 32.87, 27.88, 1.14, 0.17], [0.69, 32.6, 28.27, 0.99, 0.21],
  [0.87, 32.19, 28.26, 0.84, 0.28], [1, 32, 28.1, 0.72, 0.3],
];

function sleeve(out: Builder, side: number, full: boolean): void {
  const n = full ? 68 : 10;
  const length = full ? 84 : 7;
  const ring = (i: number, scale: number, inset: number): Vec3[] =>
    points(n, j => {
      const a = !full ? j * turn / n : j <= 42 ? PI * j / 42 : PI + PI * (j - 42) / 26;
      const v = cos(a);
      const w = sin(a);
      const q = (1 + v) / 2;
      const shift = (side < 0 ? -0.017 : 0.009) * sin(PI * q);
      const first = 0.291 + 0.436 * q - 0.139 * q * q + shift;
      const second = 0.394 + 0.642 * q - 0.246 * q * q - shift;
      const third = 0.606 + 0.752 * q - 0.417 * q * q + shift;
      const t = !full ? i / length : i <= 22 ? first * i / 22
        : i <= 42 ? mix(first, second, (i - 22) / 20)
        : i <= 64 ? mix(second, third, (i - 42) / 22) : mix(third, 1, (i - 64) / 20);
      const [top, base, deep, z] = section(sleeves, t);
      const y = mix(base, top, (1 + v * scale) / 2);
      const r = mix(1.1, 9.85 + 1.25 * v * scale, t) - inset;
      const relief = full ? (fold(first - t, 0.052) * ease(1, 0.72, q)
        + 0.91 * fold(second - t, 0.059) * ease(0.88, 0.56, q)
        + 0.86 * fold(third - t, 0.066) * ease(0.72, 0.41, q)) * ease(1, 0.88, t) : 0;
      return [side * r, y, z + scale * w * (deep * (1 + 0.17 * v) + relief)];
    });
  const rows = Array.from({ length: length + 1 }, (_, i) => ring(i, 1, 0));
  const flip = side < 0;
  out.skin(stone, rows, { flip });
  const lip = ring(length, 0.916, 0.018);
  out.skin(stone, [rows.at(-1)!, lip], { flip });
  const inside = ring(length, 0.82, full ? 1.12 : 0.32);
  out.skin(hollow, [lip, inside], { flip });
  for (let i = 0; i < n; i++) {
    const p = inside[i]!;
    const q = inside[(i + 1) % n]!;
    out.tri(hollow, [side * (full ? 8.65 : 9.46), 30.05, 0.3], flip ? q : p, flip ? p : q);
  }
}

const palm: Sections = [
  [9.53, 31.36, 0.27, 0.42, 0.33], [10.63, 31.4, 0.29, 0.49, 0.37],
  [11.18, 31.4, 0.34, 0.455, 0.34], [11.52, 31.41, 0.36, 0.52, 0.36],
  [11.98, 31.42, 0.38, 0.58, 0.38], [12.38, 31.41, 0.4, 0.57, 0.33],
  [12.72, 31.42, 0.41, 0.525, 0.26], [12.89, 31.43, 0.4, 0.4, 0.16],
];

function hand(out: Builder, side: number, full: boolean): void {
  const n = full ? 40 : 8;
  const steps = full ? 46 : 6;
  const flip = side < 0;
  const rows = Array.from({ length: steps + 1 }, (_, i) => {
    const r = mix(9.53, 12.89, i / steps);
    const [y, z, h, d] = section(palm, r);
    return points(n, j => {
      const a = turn * j / n;
      const v = cos(a);
      const w = sin(a);
      const crease = v - 0.03 + 0.84 * Math.max(0, r - 12.18);
      const relief = 0.17 * bell(r - 11.83, 0.43) * bell(v - 0.48, 0.47)
        + 0.07 * bell(v + 0.52, 0.3) - 0.087 * bell(crease, 0.1) * bell(r - 12.12, 0.27)
        + 0.024 * cos(v * 19) * bell(r - 11.07, 0.31);
      return [side * r, y + v * h, z + w * (d + (w > 0 ? relief : 0))];
    });
  });
  out.skin(stone, rows, { flip });
  end(out, rows.at(-1)!, [side * 12.91, 31.43, 0.4], flip);
  const digits = full ? [
    [12.4, 13.86, 31.78, 31.72, 0.143], [12.42, 14, 31.53, 31.48, 0.145],
    [12.38, 13.87, 31.29, 31.23, 0.132], [12.31, 13.59, 31.06, 31.01, 0.12],
  ] as const : [[12.38, 14, 31.43, 31.43, 0.49]] as const;
  for (const [start, tip, root, y, radius] of digits) {
    const sections = full ? 15 : 3;
    const finger = Array.from({ length: sections + 1 }, (_, i) => {
      const t = i / sections;
      const r = mix(start, tip, t);
      const size = (1 - t * 0.16 + 0.037 * cos(5 * PI * t)) * sqrt(1 - 0.91 * t ** 16);
      return points(full ? 14 : 6, j => {
        const a = turn * j / (full ? 14 : 6);
        return [side * r, mix(root, y, t) + 0.026 * sin(PI * t) + radius * size * cos(a),
          0.404 + 0.062 * t + size * (full ? 0.177 : 0.22) * sin(a)];
      });
    });
    out.skin(stone, finger, { flip });
    end(out, finger.at(-1)!, [side * tip, y, 0.466], flip);
  }
  const thumb: Sections = [
    [11.45, 31.59, 0.56, 0.18, 0.18], [11.83, 31.75, 0.695, 0.29, 0.235],
    [12.19, 31.94, 0.767, 0.21, 0.2], [12.59, 31.98, 0.776, 0.166, 0.18],
    [12.96, 31.99, 0.753, 0.132, 0.148], [13.09, 32.022, 0.73, 0.05, 0.07],
  ];
  const parts = full ? 18 : 3;
  const thumbRows = Array.from({ length: parts + 1 }, (_, i) => {
    const r = mix(11.45, 13.09, i / parts);
    const [y, z, h, d] = section(thumb, r);
    return points(full ? 16 : 6, j => {
      const a = turn * j / (full ? 16 : 6);
      return [side * r, y + h * cos(a), z + d * sin(a)];
    });
  });
  out.skin(stone, thumbRows, { flip, shade: (_, j) => 0.94 + 0.06 * cos(turn * j / (full ? 16 : 6)) });
  end(out, thumbRows.at(-1)!, [side * 13.11, 32.026, 0.73], flip);
}

function foot(out: Builder, side: number, full: boolean): void {
  const n = full ? 18 : 8;
  const instep = [
    [1.47, 0.69, 0.82], [2.05, 0.86, 0.6], [2.42, 0.86, 0.41], [2.61, 0.79, 0.32],
  ] as const;
  const rows = instep.map(([z, radius, h]) => points(n, j => {
    const a = turn * j / n;
    return [side * 1.48 + radius * sin(a), 8 + h * (1 - cos(a)) / 2, z];
  }));
  out.skin(stone, rows);
  end(out, rows.at(-1)!, [side * 1.48, 8.15, 2.66]);
  if (!full) return;
  for (const [x, width, tip] of [[0.91, 0.244, 3.21], [1.32, 0.178, 3.17], [1.64, 0.154, 3.09],
    [1.91, 0.13, 2.96], [2.14, 0.114, 2.83]] as const) {
    const toe = Array.from({ length: 10 }, (_, i) => {
      const t = i / 9;
      const scale = sqrt(1 - 0.92 * t ** 6);
      const r = width * (1.06 - 0.11 * t);
      return points(14, j => {
        const a = turn * j / 14;
        return [side * (x + 0.072 * t) + r * sin(a) * scale,
          8 + r * 0.87 * (1 - cos(a) * scale), mix(2.25, tip, t)];
      });
    });
    out.skin(stone, toe);
    end(out, toe.at(-1)!, [side * (x + 0.072), 8 + width * 0.83, tip + 0.012]);
  }
}

function heart(out: Builder): void {
  const rows = Array.from({ length: 9 }, (_, i) => points(48, j => {
    const a = turn * j / 48;
    const r = cos(1.51 * i / 8);
    const x = 0.34 * r * sin(a) * (1 + 0.38 * cos(a));
    const y = r * (0.4 * cos(a) - 0.09 * bell(1 - cos(a), 0.11));
    return [x, 30.95 + y, 1.8 - 0.024 * y + 0.12 * sin(1.51 * i / 8)];
  }));
  out.skin(stone, rows, { flip: true });
  end(out, rows.at(-1)!, [0, 30.95, 1.92], true);
}

// At each height the jaw, temples and brow have separate front, side and rear depths.
const skull: Sections = [
  [33.1, 0.24, 1.39, 1.18, 0.99], [33.22, 0.45, 1.62, 1.05, 0.59],
  [33.58, 0.67, 1.71, 0.82, 0.12], [34.02, 0.82, 1.73, 0.67, -0.28],
  [34.52, 0.942, 1.8, 0.58, -0.53], [35.23, 1.07, 1.91, 0.54, -0.72],
  [35.73, 1.147, 1.962, 0.57, -0.78], [36.22, 1.14, 1.981, 0.6, -0.73],
  [36.61, 1.1, 1.91, 0.61, -0.59], [37.04, 0.96, 1.68, 0.61, -0.39],
  [37.43, 0.68, 1.28, 0.59, -0.08], [37.62, 0.1, 0.69, 0.57, 0.45],
];

const nose: Sections = [
  [34.73, 0, 0.138, 0, 0], [34.79, 0.21, 0.162, 0.063, 0.048],
  [34.9, 0.54, 0.181, 0.17, 0.072], [35, 0.515, 0.175, 0.135, 0.063],
  [35.19, 0.399, 0.156, 0.027, 0.046], [35.54, 0.24, 0.132, 0, 0],
  [35.79, 0.14, 0.165, 0, 0], [36.07, 0, 0.21, 0, 0],
];

const lid = (x: number): number => 35.515 + 0.49 * (x - 0.52) ** 2 + 0.062 * (x - 0.52);
const lip = (x: number): number => 34.482 + 0.029 * sin(7.9 * x) - 0.11 * ease(0.39, 0.53, x);

function features(x: number, y: number): number {
  const [projection, width, wing, breadth] = section(nose, y);
  const bridge = projection * Math.max(0, 1 - (x / width) ** 2) ** 0.62;
  const nostril = wing * bell(x - 0.163, breadth + 0.006) - 0.07 * bell(x - 0.145, 0.054) * bell(y - 34.815, 0.037);
  const brow = 35.756 + 0.18 * x ** 1.7 + 0.042 * ease(0.79, 1.01, x);
  const eye = bell(x - 0.54, 0.34);
  const line = y - lid(x);
  const orbit = 0.165 * bell(y - brow, y < brow ? 0.085 : 0.196) * bell(x - 0.49, 0.52)
    - 0.18 * bell(y - brow + 0.162, 0.171) * eye + eye * (0.113 * bell(line - 0.068, 0.077)
      - 0.049 * bell(line, 0.027) + 0.055 * bell(line + 0.05, 0.056));
  const cheek = 0.112 * bell(x - 0.735, 0.28) * bell(y - 35.16, 0.32)
    - 0.059 * bell(x - 0.5, 0.24) * bell(y - 34.84, 0.27);
  const mouth = y - lip(x);
  const beard = 0.133 * bell(x - 0.28, 0.198) * bell(y - 33.59, 0.41)
    - 0.043 * bell(x, 0.103) * bell(y - 33.38, 0.34)
    + 0.069 * bell(x - 0.52 - (y - 33.72) * 0.34, 0.116) * bell(y - 34.07, 0.48);
  const moustache = 0.156 * bell(mouth - 0.114, 0.112) * bell(x - 0.204, 0.26)
    - 0.048 * bell(x - 0.49 + (y - 34.51) * 0.58, 0.044) * bell(y - 34.51, 0.172);
  return bridge + nostril + orbit + cheek + beard + moustache
    + bell(x, 0.394) * (0.086 * bell(mouth + 0.061, 0.067) - 0.066 * bell(mouth, 0.031) - 0.046 * bell(mouth + 0.176, 0.05));
}

function face(out: Builder, full: boolean): void {
  const across = full ? 96 : 12;
  const back = full ? 20 : 6;
  const levels = full ? 124 : 10;
  const rows = Array.from({ length: levels + 1 }, (_, i) => {
    const level = !full ? mix(33.1, 37.62, i / levels)
      : i <= 22 ? mix(33.1, 34.3, i / 22) : i <= 76 ? mix(34.3, 35.515, (i - 22) / 54)
      : i <= 98 ? mix(35.515, 36.03, (i - 76) / 22) : mix(36.03, 37.62, (i - 98) / 26);
    const [radius, front, side, rear] = section(skull, level);
    const width = radius * 0.949;
    const h = 33.4 + (level - 33.1) - 0.3 * ease(36.03, 37.62, level);
    return points(across + back, j => {
      if (j > across) {
        const a = PI * (j - across) / back;
        return [width * cos(a), h, side + (rear - side) * sin(a)];
      }
      const u = 2 * j / across - 1;
      const s = u * (1.25 - 0.25 * u ** 4);
      const x = width * s;
      const offset = (lid(abs(x)) - 35.515) * ease(0.28, 0.07, abs(level - 35.515))
        * ease(1, 0.79, abs(u)) * ease(0.08, 0.23, abs(x));
      const z = side + (front - side) * Math.max(0, 1 - (x / width) ** 2) ** 0.35;
      return [x, h + offset, z + features(abs(x), level + offset) * ease(1, 0.8, abs(u))];
    });
  });
  out.skin(stone, rows, { shade: (i, j) => {
    const [x, h] = rows[i]![j]!;
    if (j > across) return 0.92;
    const y = h - 0.3;
    const r = abs(x);
    return 1 - 0.28 * bell(r - 0.512, 0.381) * bell(y - 35.654 - 0.14 * r * r, 0.139)
      - 0.49 * bell(y - lid(r), 0.025) * bell(r - 0.534, 0.288)
      - 0.42 * bell(y - lip(r), 0.031) * bell(r, 0.48)
      - 0.23 * bell(y - 34.801, 0.05) * bell(r, 0.234) - 0.13 * ease(33.59, 33.1, y);
  } });
  end(out, rows[0]!, [0, 33.4, 1.18], true);
  end(out, rows.at(-1)!, [0, 37.64, 0.57]);
}

// The centre part rises above three scalloped waves, then turns down at the temples.
function hair(out: Builder, full: boolean): void {
  const n = full ? 128 : 16;
  const temple = n / 8;
  const height = full ? 42 : 5;
  const fringe = (a: number): number => 36.21 + 0.532 * ease(1.03, 0.24, abs(a))
    + 0.173 * bell(a, 0.14) + 0.031 * sin(11 * abs(a) - 0.87) * bell(a, 0.94);
  const angle = (j: number): number => turn * (j / n - 0.5);
  const cap = Array.from({ length: height + 1 }, (_, i) => {
    const t = !full ? i / height : i <= 18 ? 0.22 * i / 18 : mix(0.22, 1, (i - 18) / 24);
    const rise = sin(t * 1.549);
    return points(n, j => {
      const a = angle(j);
      const edge = fringe(a);
      const part = bell(a, 0.052) * ease(1, 0.43, t);
      const wave = cos(turn * (i - 0.8) / 6);
      const comb = full ? 0.023 * wave * ease(19, 11, i) * ease(1.18, 0.69, abs(a)) : 0;
      const strand = 0.017 * cos(24 * a + 2.1 * sin(4 * t)) * ease(0.67, 1.26, abs(a));
      const r = cos(t * 1.549) ** 0.74 * (1 + comb + strand * (1 - rise) - 0.043 * part
        + 0.017 * bell(abs(a) - 0.12, 0.086) - 0.058 * rise);
      const y = mix(edge, 38, rise) - 0.043 * part * rise
        + 0.039 * sin(9 * abs(a) + 0.5) * ease(0, 0.21, t) * ease(0.71, 0.24, t);
      return [1.39 * r * sin(a), y, 0.525 + 1.57 * r * cos(a)];
    });
  });
  out.skin(stone, cap, { shade: (i, j) => 1 - 0.18 * bell(angle(j), 0.058) * ease(height, 0, i) });
  end(out, cap.at(-1)!, [0, 38, 0.525]);
  const outer = cap[0]!;
  const brow = outer.slice(n / 2 - temple, n / 2 + temple + 1);
  out.skin(hollow, [brow.map(([x, y, z]): Vec3 => [x * 0.93, y - 0.044, z - 0.37]), brow], { closed: false });
  const locks = full ? 39 : 4;
  const rows = Array.from({ length: locks + 1 }, (_, i) => {
    const t = 1 - i / locks;
    return points(n - 2 * temple + 1, j => {
      const k = (n / 2 + temple + j) % n;
      const a = angle(k);
      const [x, y, z] = outer[k]!;
      const side = abs(sin(a));
      const w = abs(a) + (0.073 * sin(8 * t + 1.8 * abs(a)) + 0.031 * sin(15 * t - a)) * ease(0, 0.36, t);
      const fluting = full ? (0.053 * cos(24 * w) + 0.039 * cos(12 * w + 0.4)) * ease(0, 0.18, t) : 0;
      const fall = 33.94 - 0.49 * side + 0.074 * cos(12 * a);
      const flow = 0.123 * t + 0.057 * sin(9 * t) * t - 0.088 * sin(PI * t);
      return [x + sin(a) * (flow + fluting), mix(y, fall, t),
        z - t * (0.27 + 0.18 * cos(a)) + (fluting + 0.054 * sin(10 * t) * t) * cos(a)];
    });
  });
  out.skin(stone, rows, { closed: false });
  const inner = rows.map(row => row.map(([x, y, z]): Vec3 => [0.58 * x, y, 0.52 * z]));
  out.skin(hollow, inner.filter((_, i) => !full || i % 13 === 0), { closed: false, flip: true });
  for (const side of [0, n - 2 * temple]) {
    out.skin(stone, rows.map((row, i) => [inner[i]![side]!, row[side]!]), { closed: false, flip: side !== 0 });
  }
  out.skin(hollow, [inner[0]!, rows[0]!], { closed: false });
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  pedestal(out, full);
  tunic(out, full);
  mantle(out, full);
  collar(out, full);
  stole(out, full);
  if (full) {
    returnFold(out);
    heart(out);
  }
  for (const side of [-1, 1]) {
    foot(out, side, full);
    sleeve(out, side, full);
    hand(out, side, full);
  }
  dome(out, stone, [[1.28, 32.76], [1.09, 33.26], [0.8, 33.86], [0.75, 34.61], [0.78, 35.44]],
    0, 0.28, detail, { segs: 40, shade: i => i > 1 ? 0.82 : 0.94 });
  face(out, full);
  hair(out, full);
  return out.done();
}

export const christTheRedeemer: Landmark = {
  id: "christ-the-redeemer",
  name: { en: "Christ the Redeemer", ja: "コルコバードのキリスト像" },
  place: { en: "Rio de Janeiro, Brazil", ja: "ブラジル・リオデジャネイロ" },
  year: 1931,
  height: 38,
  heightSource: { en: "English Wikipedia: statue 30 m on an 8 m pedestal", ja: "ウィキペディア英語版：像30mと台座8m" },
  at: { lon: -43.210556, lat: -22.951944 },
  turn: 90,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Arne Müseler (CC BY-SA 3.0 de), MPMrocha (CC BY-SA 4.0), Grandmaster Huon (CC0), Mucio Scorzelli (CC BY-SA 4.0) and Thaismay (CC BY-SA 4.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズにあるArne Müseler（CC BY-SA 3.0 de）、MPMrocha（CC BY-SA 4.0）、Grandmaster Huon（CC0）、Mucio Scorzelli（CC BY-SA 4.0）、Thaismay（CC BY-SA 4.0）の写真をなぞって作成。寸法はウィキペディア英語版によります",
    },
    basedOn: {
      en: "The statue on Corcovado, with its bowed head, open palms, heart in relief and mantle falling diagonally across the pleated tunic",
      ja: "コルコバードの丘に立つ像。少しうつむき、両手を開いています。胸にはハートが浮き出ていて、ひだのある服の上にマントが斜めにかかっています",
    },
  },
  tags: ["monument", "statue", "brazil"],
  build,
};
