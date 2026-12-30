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
    const count = i % 2 ? 2 : 4;
    const pitch = length / count;
    for (let j = 0; j < 5; j++) {
      const shift = j % 2 ? 0.5 : 0;
      for (let k = 0; k < count + shift; k++) {
        const l = Math.max(0, (k - shift) * pitch) + 0.007;
        const r = Math.min(length, (k + 1 - shift) * pitch) - 0.007;
        out.block(granite, [x + dx * l, 0.645 + j * 1.35, z + dz * l],
          [dx * (r - l), 0, dz * (r - l)], [0, 1.338, 0], [-dz * 0.017, 0, dx * 0.017],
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
  const n = full ? 180 : 20;
  const levels = full ? 60 : 4;
  const rows: Vec3[][] = [];
  const row = (t: number, over: number, lip: number, height?: number): Vec3[] => points(n, j => {
    // Two fixed columns run from the left armpit to the opposite hem.
    const d = 1 - t;
    const inner = -0.59 + 0.13 * d + 0.98 * d * d;
    const outer = -0.43 + 0.82 * d + 0.89 * d * d;
    const a = !full ? turn * j / n : j <= 36 ? mix(-PI / 2, inner, j / 36)
      : j <= 72 ? mix(inner, outer, (j - 36) / 36)
      : j <= 108 ? mix(outer, PI / 2, (j - 72) / 36) : PI / 2 + PI * (j - 108) / (n - 108);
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
      // Seen from behind, positive x is on the left. The folds spread as
      // they cross the back from the high shoulder to the opposite hip.
      const drop = 33.9 - y;
      const spread = 0.67 + 0.064 * drop;
      const sweep = x + 1.24 - 0.94 * drop + 0.023 * drop ** 2;
      const edge = y - bottom;
      const band = 1.24 * fold(sweep, 0.45) + 1.16 * fold(sweep + spread, 0.44)
        + 1.21 * fold(sweep + 2.08 * spread, 0.5) + 1.08 * fold(sweep + 3.34 * spread, 0.57)
        + fold(sweep + 4.8 * spread, 0.64);
      relief += b * (ease(0, 0.9, edge) * ease(18, 24, y) * (0.095 + band)
        + 1.08 * fold(edge - 1.17, 0.56) + 0.68 * fold(edge - 2.87, 0.8));
      relief *= ease(34, 32, y);
    }
    const rim = 0.12 * ease(1.15, 0, y - bottom);
    return [x + sin(a) * over, y, z + c * (over + rim) + Math.sign(c) * relief];
  });
  rows.push(row(0, -0.63, 0.08), row(0, 0.02, 0));
  if (full) rows.push(row(0, 0.04, 0.08));
  for (let i = 1; i <= levels; i++) rows.push(row(i / levels, 0, 0));
  const upper = full ? 28 : 5;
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
  const n = full ? 32 : 6;
  const h = full ? 38 : 5;
  const rows: Vec3[][] = [];
  for (let i = 0; i <= h; i++) {
    const t = i / h;
    const front = points(n + 1, j => {
      const u = j / n;
      const bottom = 17.08 - 0.31 * sin(PI * u) - 0.08 * sin(3 * PI * u);
      const y = mix(bottom, 34.32 - 0.82 * u, t);
      const [width, depth, power, centre] = section(torso, y);
      const shoulder = ease(30, 34.3, y);
      const join = ease(0.92, 1, t);
      const inner = 1.5 + 0.085 * sin(PI * t) - 0.32 * shoulder;
      const s = mix(inner / width, 0.985, u);
      const surface = centre + depth * (1 - s ** power) ** (1 / power);
      const across = u + 0.044 * sin(5.1 * t + 2 * u) * sin(PI * u);
      const flutes = 0.063 * cos(turn * (across - 0.27))
        - 0.074 * bell(across - 0.19, 0.057) - 0.067 * bell(across - 0.69, 0.081)
        + 0.043 * bell(across - 0.83, 0.084);
      const roll = 0.085 * bell(u - 0.071, 0.058) - 0.108 * bell(u, 0.035);
      const overlap = 0.325 * bell(y - 29.24, 1.95) * ease(0.66, 0, u);
      const lift = 0.19 + flutes + roll + overlap;
      const x = s * width + (0.105 - 0.23 * join) * u ** 3;
      return [x, y, surface + mix(lift, -0.14, join)];
    });
    const back = [...front].reverse().map(([x, y, z], j): Vec3 => {
      const u = 1 - j / n;
      return [x - 0.17 * u ** 2, y + 0.046 - 0.39 * t ** 8, z - 0.39 - 0.28 * bell(y - 29, 2)];
    });
    const [x, y, z] = front[0]!;
    const inside = back[n]![2];
    rows.push([...front, ...back, [x - 0.061, y, mix(inside, z, 0.6)], [x - 0.046, y, z - 0.045]]);
  }
  out.skin(stone, rows);
  for (const i of [0, h]) {
    const row = rows[i]!;
    const back = row.slice(n + 1, 2 * n + 2).reverse();
    out.skin(stone, [row.slice(0, n + 1), back], { closed: false, flip: i === 0 });
    out.skin(stone, [[back[0]!, row[0]!], [row[2 * n + 2]!, row[2 * n + 3]!]],
      { closed: false, flip: i !== 0 });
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
      const rear = full && w < 0 ? 0.38 * relief + 0.115 * fold(first - t - 0.076, 0.046)
        * ease(0.28, 0.68, q) : 0;
      return [side * r, y, z + scale * w * (deep * (1 + 0.17 * v) + relief + rear)];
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

// Width and front, side and rear depths at finished heights above the ground.
const skull: Sections = [
  [34.31, 0.36, 1.57, 1.39, 1.04], [34.36, 0.425, 1.69, 1.21, 0.76],
  [34.51, 0.523, 1.765, 0.96, 0.32], [34.82, 0.66, 1.796, 0.75, -0.19],
  [35.12, 0.76, 1.83, 0.67, -0.46], [35.28, 0.87, 1.84, 0.61, -0.56],
  [35.61, 0.964, 1.893, 0.57, -0.68], [35.9, 1, 1.921, 0.56, -0.73],
  [36.22, 1.034, 1.96, 0.58, -0.72], [36.61, 1.03, 1.929, 0.6, -0.59],
  [37.04, 0.9, 1.68, 0.61, -0.39], [37.43, 0.62, 1.28, 0.59, -0.08],
  [37.62, 0.1, 0.69, 0.57, 0.45],
];

const nose: Sections = [
  [35.28, 0, 0.103, 0, 0.052], [35.3, 0.155, 0.12, 0.038, 0.054],
  [35.36, 0.327, 0.15, 0.105, 0.068], [35.43, 0.364, 0.149, 0.083, 0.064],
  [35.52, 0.339, 0.137, 0.018, 0.061], [35.84, 0.188, 0.12, 0, 0.058],
  [36.02, 0.102, 0.158, 0, 0.058], [36.22, 0, 0.25, 0, 0.058],
];

const lid = (x: number): number => 35.9 + 0.036 * Math.min(1, ((x - 0.56) / 0.22) ** 2);
const lip = (x: number): number => 35.12 + 0.009 * (1 - bell(x, 0.145));

function features(x: number, y: number): number {
  const [projection, width, wing, breadth] = section(nose, y);
  const bridge = projection * bell((x / width) ** 1.36, 1);
  const nostril = wing * bell(x - 0.158, breadth) - 0.023 * bell(x - 0.132, 0.05) * bell(y - 35.314, 0.028);
  const brow = 36.015 + 0.105 * ease(0.22, 0.65, x);
  const eye = bell((abs(x - 0.56) / 0.221) ** 1.5, 1);
  const line = y - lid(x);
  const orbit = 0.083 * bell(y - brow, y < brow ? 0.087 : 0.195) * ease(0.02, 0.34, x) * ease(1, 0.8, x)
    - 0.069 * bell(y - 35.946, 0.139) * bell(x - 0.549, 0.32)
    + eye * (0.075 * bell(line - 0.045, 0.075) - 0.008 * bell(line, 0.019) + 0.07 * bell(line + 0.1, 0.07));
  const cheek = 0.066 * bell(x - 0.655, 0.31) * bell(y - 35.595, 0.326);
  const mouth = y - lip(x);
  const lips = ease(0.435, 0.265, x) * (0.024 * bell(mouth - 0.041, 0.043)
    + 0.03 * bell(mouth + 0.052, 0.057) - 0.014 * bell(mouth, 0.02));
  const moustache = 0.026 * bell(y - 35.228 + 0.165 * (x / 0.485) ** 2, 0.063)
    * ease(0.575, 0.422, x) * (1 - 0.38 * bell(x, 0.084));
  const tuft = 0.33 - 0.085 * ease(34.56, 34.31, y);
  const beard = (0.112 * bell(x - tuft, 0.19) - 0.028 * bell(x, 0.092))
    * ease(35, 34.78, y) * ease(34.31, 34.43, y) * ease(0.55, 0.45, x);
  return bridge + nostril + orbit + cheek + lips + moustache + beard;
}

function face(out: Builder, full: boolean): void {
  const across = full ? 92 : 12;
  const back = full ? 16 : 6;
  const heights = [34.31, 34.46, 34.82, 35.12, 35.28, 35.43, 35.9, 36.12, 36.42, 36.86, 37.62];
  const levels = full ? 114 : heights.length - 1;
  const rows = Array.from({ length: levels + 1 }, (_, i) => {
    const y = !full ? heights[i]! : i <= 18 ? mix(34.31, 34.99, i / 18)
      : i <= 54 ? mix(34.99, 35.53, (i - 18) / 36) : i <= 72 ? mix(35.53, 35.9, (i - 54) / 18)
      : i <= 90 ? mix(35.9, 36.17, (i - 72) / 18) : mix(36.17, 37.62, (i - 90) / 24);
    const [width, front, side, rear] = section(skull, y);
    return points(across + back, j => {
      if (j > across) {
        const a = PI * (j - across) / back;
        return [width * cos(a), y, side + (rear - side) * sin(a)];
      }
      const u = 2 * j / across - 1;
      const s = u * (1.25 - 0.25 * u ** 4);
      const x = width * s;
      const r = abs(x);
      const h = y + (lid(r) - 35.9) * ease(0.15, 0.04, abs(y - 35.9))
        * ease(0.22, 0.35, r) * ease(0.94, 0.8, r);
      const z = side + (front - side) * Math.max(0, 1 - s * s) ** 0.315;
      return [x, h, z + features(r, h) * ease(1, 0.8, abs(u))];
    });
  });
  out.skin(stone, rows, { shade: (i, j) => {
    if (j > across) return 0.94;
    const [x, y] = rows[i]![j]!;
    const r = abs(x);
    const brow = 36.015 + 0.105 * ease(0.22, 0.65, r);
    const inBrow = ease(0.16, 0.3, r) * ease(1.0, 0.86, r);
    return 1 - 0.3 * bell(y - brow + 0.085, 0.052) * inBrow - 0.12 * bell(r - 0.55, 0.26) * bell(y - 35.98, 0.1)
      - 0.24 * bell(y - lid(r), 0.024) * ease(0.3, 0.2, abs(r - 0.56))
      - 0.14 * bell(y - lid(r) + 0.13, 0.045) * ease(0.28, 0.18, abs(r - 0.56))
      - 0.24 * bell(y - lip(r), 0.022) * ease(0.45, 0.33, r)
      - 0.2 * bell(y - 35.29, 0.05) * bell(r, 0.3)
      - 0.2 * bell(y - 35.19 + 0.17 * (r / 0.485) ** 2, 0.035) * ease(0.56, 0.4, r)
      - 0.24 * bell(x, 0.11) * ease(35.0, 34.82, y) - 0.22 * bell(y - 34.96, 0.07) * ease(0.5, 0.36, r)
      - 0.3 * bell(r - 0.6, 0.1) * ease(35.1, 34.8, y) - 0.12 * ease(35.05, 34.85, y) * bell(r - 0.3, 0.3);
  } });
  end(out, rows[0]!, [0, 34.31, 1.39], true);
  end(out, rows.at(-1)!, [0, 37.64, 0.57]);
}

// Squared radii let the last rings turn smoothly over the summit.
const crown: Sections = [
  [36.2, 1.27 ** 2, 1.59 ** 2, 1.55 ** 2, 0.53], [36.4, 1.26 ** 2, 1.58 ** 2, 1.55 ** 2, 0.53],
  [37, 1.13 ** 2, 1.46 ** 2, 1.43 ** 2, 0.53], [37.6, 0.94 ** 2, 1.05 ** 2, 1.04 ** 2, 0.53],
  [37.8, 0.69 ** 2, 0.78 ** 2, 0.78 ** 2, 0.53], [38, 0, 0, 0, 0.53],
];

const tresses: Sections = [
  [34.25, 1.29, 1.01, 0.78, -0.69], [34.7, 1.4, 1.04, 1.046, -1.016],
  [35.3, 1.37, 0.956, 1.318, -1.08], [35.9, 1.28, 1.008, 1.415, -1.076],
  [36.42, 1.26, 1, 1.486, -1.02],
];

function hair(out: Builder, full: boolean): void {
  const n = full ? 144 : 16;
  const temple = full ? 21 : 2;
  const height = full ? 38 : 5;
  const angle = (j: number): number => {
    const k = j - n / 2;
    return abs(k) <= temple ? 0.92 * k / temple
      : Math.sign(k) * mix(0.92, PI, (abs(k) - temple) / (n / 2 - temple));
  };
  const cap = Array.from({ length: height + 1 }, (_, i) => {
    return points(n, j => {
      const a = angle(j);
      const r = abs(a);
      const edge = 36.83 - 0.128 * ease(0, 0.29, r) - 0.122 * ease(0.25, 0.74, r)
        - 0.38 * ease(0.67, 1.22, r);
      const y = !full ? mix(edge, 37.999, sin(1.57 * i / height))
        : i <= 18 ? edge + 0.318 * i / 18
        : mix(edge + 0.318, 37.999, sin(1.57 * (i - 18) / 20));
      const [width, depth, rear, centre] = section(crown, y);
      const part = 0.033 * bell(a, 0.058) * ease(37.32, 36.83, y);
      const wave = full ? (0.012 - 0.036 * bell(cos(PI * (i - 1) / 6), 0.437))
        * ease(19, 13, i) * ease(1.27, 0.85, r) * ease(0, 0.145, r) : 0;
      const radius = sqrt(cos(a) < 0 ? rear : depth);
      return [(sqrt(width) + wave) * sin(a), y, centre + (radius + wave - part) * cos(a)];
    });
  });
  out.skin(stone, cap, { shade: (i, j) => {
    const a = angle(j);
    return 1 - (full ? 0.2 * bell(cos(PI * (i - 1) / 6), 0.437) * ease(19, 13, i) * ease(1.27, 0.85, abs(a)) : 0)
      - 0.12 * bell(a, 0.04) * ease(37.3, 36.83, cap[i]![j]![1]);
  } });
  end(out, cap.at(-1)!, [0, 38, 0.53]);
  const outer = cap[0]!;
  const brow = outer.slice(n / 2 - temple, n / 2 + temple + 1);
  const turns = full ? 7 : 1;
  const tuck = ([x, y, z]: Vec3, u: number): Vec3 => {
    const bend = sin(PI * u / 2);
    const depth = 1 - cos(PI * u / 2);
    return [x * (1 - 0.42 * bend), y - 0.046 * bend, z - (0.24 * bend + 0.56 * depth)];
  };
  out.skin(stone, Array.from({ length: turns + 1 }, (_, i) =>
    brow.map(p => tuck(p, 1 - i / turns))), { closed: false });

  const locks = full ? 34 : 4;
  const rows = Array.from({ length: locks + 1 }, (_, i) => {
    const t = 1 - i / locks;
    return points(n - 2 * temple + 1, j => {
      const k = (n / 2 + temple + j) % n;
      const a = angle(k);
      const r = abs(a);
      const [x, top, z] = outer[k]!;
      const fall = 34.26 + 0.068 * cos(13 * a) + 0.12 * ease(1.7, PI, r);
      const y = mix(top, fall, t);
      const [width, cheek, front, rear] = section(tresses, y);
      const sway = 0.048 * sin(8.7 * t + 2 * r) + 0.023 * sin(14 * t - 3 * r);
      const phase = 10 * PI * (r - 0.92 + sway * ease(PI, 2.68, r)) / (PI - 0.92);
      const groove = ((1 - cos(phase)) / 2) ** 2;
      const relief = full ? (0.012 - 0.103 * groove) * ease(1.01, 0.85, t) : 0;
      const join = ease(0, 0.24, t);
      const curl = ease(1.57, 0.92, r);
      const dx = (cheek - width * sin(0.92) + 0.49 * sway) * curl;
      const dz = (front - 0.53) / cos(0.92);
      const radius = mix(0.53 - rear, dz, ease(1.98, 1.15, r));
      return [mix(x, (width + relief) * sin(a) + Math.sign(a) * dx, join), y,
        mix(z, 0.53 + (radius + relief) * cos(a), join)];
    });
  });
  // Deep partings between the falling strands, as they read from the front and the sides.
  out.skin(stone, rows, { closed: false, shade: (i, j) => {
    if (!full) return 1;
    const [x, y, z] = rows[i]![j]!;
    const run = abs(x) + 0.55 * (0.53 - Math.min(0.53, z)) + 0.045 * sin(4.2 * y);
    return 1 - 0.36 * bell(cos(PI * run / 0.21), 0.42) * ease(36.3, 35.8, y);
  } });
  const last = n - 2 * temple;
  for (const side of [0, last]) {
    out.skin(stone, rows.map(row => points(turns + 1, j => tuck(row[side]!, 1 - j / turns))),
      { closed: false, flip: side !== 0 });
  }
  const inner = rows.filter((_, i) => i === 0 || i === locks || i === locks / 2).map(row =>
    row.map((p, j): Vec3 => j === 0 || j === last ? tuck(p, 1) : [0.58 * p[0], p[1], 0.52 * p[2]]));
  out.skin(stone, inner, { closed: false, flip: true });
  out.skin(stone, [inner[0]!, rows[0]!], { closed: false });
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
