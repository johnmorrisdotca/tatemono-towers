import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

const { abs, sin, cos, sqrt, exp, PI } = Math;
const tau = 2 * PI;
const sides = [-1, 1];
const bronze = "kmkBronze";
const robe = "kmkRobe";
const pale = "kmkPatina";
const cast = "kmkCast";
const dark = "kmkCrease";
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (t: number) => Math.max(0, Math.min(1, t));
const bell = (t: number) => exp(-t * t);
const rise = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t));
const samples = <T>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i));

type Section = readonly [y: number, radius: number, front: number, back: number];
type Path = readonly Vec3[];
type Tint = (p: Vec3, t: number, u: number) => number;

function spline(points: Path, t: number): Vec3 {
  const v = clamp(t) * (points.length - 1);
  const i = Math.min(Math.floor(v), points.length - 2);
  const f = v - i;
  const a = points[Math.max(0, i - 1)]!;
  const b = points[i]!;
  const c = points[i + 1]!;
  const d = points[Math.min(i + 2, points.length - 1)]!;
  function at(k: 0 | 1 | 2): number {
    return mix(b[k], c[k], rise(f)) + f * (1 - f) * mix(c[k] - a[k], b[k] - d[k], f) / 2;
  }
  return [at(0), at(1), at(2)];
}

function section(table: readonly Section[], y: number): Vec3 {
  let i = 0;
  while (i + 2 < table.length && table[i + 1]![0] < y) i++;
  const a = table[Math.max(0, i - 1)]!;
  const b = table[i]!;
  const c = table[i + 1]!;
  const d = table[Math.min(i + 2, table.length - 1)]!;
  const dy = c[0] - b[0];
  const t = clamp((y - b[0]) / dy);
  function at(k: 1 | 2 | 3): number {
    const m = (c[k] - a[k]) / (c[0] - a[0]);
    const n = (d[k] - b[k]) / (d[0] - b[0]);
    return mix(b[k], c[k], rise(t)) + dy * t * (1 - t) * mix(m, -n, t);
  }
  return [at(1), at(2), at(3)];
}

function weather([x, y, z]: Vec3): number {
  const q = x + 0.63 * z + 0.014 * sin(2.8 * y + 3 * x);
  const rain = sin(29 * q + sin(13 * q)) + 0.55 * sin(57 * q + y);
  const wash = sin(4.4 * x - z + y) * cos(2.7 * z + 1.6 * y);
  const streak = sin(9 * q + sin(4 * q) + 0.38 * sin(2 * y)) * cos(1.3 * y + z);
  return 0.92 + 0.064 * rain + 0.126 * wash + 0.134 * streak + 0.041 * sin(92 * x + 31 * y + 8 * z);
}

function surface(out: Builder, mat: MaterialName, h: number, w: number,
  point: (t: number, u: number) => Vec3, closed = true, flip = false, tint?: Tint): void {
  const rows = samples(h + 1, i => samples(closed ? w : w + 1, j => point(i / h, j / w)));
  out.skin(mat, rows, { closed, flip, shade: (i, j) => {
    const p = rows[i]![j]!;
    return weather(p) * (tint ? tint(p, i / h, j / w) : 1);
  } });
}

function pedestal(out: Builder, full: boolean): void {
  const courses: Section[] = [
    [0, 6, 5, 0.16], [0.16, 5.92, 4.93, 0.38],
    [0.38, 5.14, 4.19, 0.78], [0.78, 5.12, 4.17, 1.17],
    [1.17, 5.1, 4.15, 1.56], [1.56, 5.22, 4.27, 1.89], [1.89, 4.97, 4.04, 2.05],
  ];
  courses.forEach(([lo, rx, rz, hi], k) => {
    const mat = k < 2 || k > 4 ? "kmkCap" : "kmkGranite";
    const n = full ? (k < 2 ? 16 : 40) : 16;
    const offset = (full && k % 2 && k > 1 ? 0 : 0.5) * tau / n;
    const corner = (i: number, y: number, inset: number): Vec3 => {
      const a = tau * i / n + offset;
      return [(rx - inset) * sin(a), y, (rz - inset) * cos(a)];
    };
    for (let j = 0; j < n; j++) {
      const a = corner(j, lo, 0.022);
      const b = corner(j + 1, lo, 0.022);
      const c = corner(j + 1, hi, 0.022);
      const d = corner(j, hi, 0.022);
      out.quad(full ? "kmkMortar" : mat, a, b, c, d, k === 4 ? 0.81 : 1);
      out.tri(mat, [0, hi, 0], d, c);
      if (k === 5) out.tri("kmkMortar", [0, lo, 0], b, a);
      if (!full) continue;
      const shade = 0.95 + 0.155 * sin(j * 47 + k) + 0.108 * cos(j * 7 - k * 23);
      const edge = [a, b, c, d];
      const face = [corner(j + 0.009, lo + 0.009, 0), corner(j + 0.991, lo + 0.009, 0),
        corner(j + 0.991, hi - 0.009, 0), corner(j + 0.009, hi - 0.009, 0)];
      out.quad(mat, face[0]!, face[1]!, face[2]!, face[3]!, shade);
      for (let m = 0; m < 4; m++) {
        const next = (m + 1) % 4;
        out.quad(mat, edge[m]!, edge[next]!, face[next]!, face[m]!, shade * (m === 2 ? 1 : 0.83));
      }
    }
  });
}

const knees: Section[] = [
  [2.05, 4.35, 3.56, -2.94], [2.16, 4.47, 3.7, -3.04], [2.49, 4.55, 3.76, -3.12],
  [2.97, 4.49, 3.69, -3.08], [3.46, 4.29, 3.48, -2.92], [3.86, 3.96, 3.19, -2.68],
  [4.1, 3.61, 2.88, -2.47], [4.25, 3.12, 2.44, -2.18], [4.33, 2.54, 1.75, -1.83],
  [4.38, 1.63, 1.08, -1.23], [4.4, 0, 0, 0],
];

function lap(out: Builder, full: boolean): void {
  // The ridges under the shins turn almost vertically at the ends of the knees.
  function pleat(a: number, y: number): number {
    const v = abs(a);
    const dx = 1.54 * Math.max(0, v - 0.338);
    const dy = Math.max(0, 3.56 - y);
    const distance = (dx ** 2.45 + dy ** 2.45) ** (1 / 2.45);
    const phase = tau * (4.55 * distance + 0.084 * sin(6 * a + y) + 0.22 * dy);
    const amount = rise((v - 0.26) / 0.18) * rise((1.53 - distance) / 0.23) *
      rise((distance - 0.38) / 0.26) * rise((3.72 - y) / 0.38) * rise((y - 2.16) / 0.22);
    return amount * (0.74 * cos(phase) + 0.26 * cos(2 * phase) - 0.19);
  }
  const angle = (u: number) => {
    const k = 2 * u - 1;
    const v = abs(k);
    return Math.sign(k) * (!full ? PI * v : v < 0.8 ? 1.75 * v : mix(1.4, PI, (v - 0.8) * 5));
  };
  surface(out, pale, full ? 54 : 9, full ? 184 : 20, (t, u) => {
    const y = 2.05 + 2.35 * (full ? t : sin(PI * t / 2));
    const [r, f, b] = section(knees, y);
    const a = angle(u);
    const c = cos(a);
    const x = r * sin(a);
    const roll = bell((y - 2.19 - 0.028 * cos(7 * x)) / 0.067) * rise(2 * c);
    const folds = full ? 0.133 * pleat(a, y) + 0.095 * roll : 0;
    const z = mix(b, f, (1 + c) / 2) + c * sin(a) ** 2 * (f - b) * 0.16;
    const dip = rise((y - 3.5) / 0.78) * (0.25 * bell(x / 1.75) + 0.065 * sin(a * 5) ** 2);
    return [x + folds * sin(a) * 0.64, y - dip, z + folds * c];
  }, true, false, ([, y], t, u) => (0.62 + 0.64 * rise((y - 2.29) / 1.4)) *
    (full ? 1 + 0.39 * pleat(angle(u), 2.05 + 2.35 * t) - 0.19 * bell((y - 3.36) / 0.029) : 1));

  const hem: Path = [[1.86, 2.068, 3.62], [1.78, 2.26, 3.82], [1.66, 2.62, 3.835],
    [1.81, 3.02, 3.775], [1.95, 3.36, 3.65], [2, 3.65, 3.465], [1.99, 3.87, 3.265],
    [1.89, 4.052, 2.95], [1.72, 4.13, 2.39]];
  const fall = (t: number, v: number) => tau * (4.68 * t + 1.36 * t * t -
    (0.85 + 1.25 * t) * v * v * sin(PI * t) + 0.028 * sin(6 * v + 8 * t));
  surface(out, pale, full ? 52 : 6, full ? 54 : 10, (t, u) => {
    const v = 2 * u - 1;
    const [w, y, z] = spline(hem, t);
    const side = abs(v);
    const phase = fall(t, v);
    const fold = (0.096 * cos(phase) + 0.026 * cos(2 * phase)) * rise((0.86 - side) / 0.35);
    const edge = side - 0.92 + 0.195 * bell((t - 0.23) / 0.235);
    const border = 0.143 * bell(edge / 0.047) - 0.072 * bell((edge - 0.061) / 0.042);
    const relief = (border + (full ? fold : 0)) * sin(PI * t) ** 0.6 + 0.031;
    const turn = rise((t - 0.32) / 0.69) * PI / 2;
    return [v * w, y + 0.16 * v * v * sin(PI * t) + relief * sin(turn) + 0.014 * cos(12 * v) * (1 - t),
      z - 0.232 * v * v + relief * cos(turn) - 0.27 * rise((side - 0.94) / 0.06)];
  }, false, false, ([, y], t, u) => 0.74 + 0.4 * rise((y - 2.57) / 1.21) +
    (full ? 0.29 * cos(fall(t, 2 * u - 1)) * sin(PI * t) * rise((0.85 - abs(2 * u - 1)) / 0.23) : 0));
}

const trunk: Section[] = [
  [3.3, 2.35, 1.8, -2.48], [4.18, 2.13, 1.78, -2.45], [4.9, 1.83, 1.71, -2.24],
  [5.55, 1.72, 1.67, -2.11], [6.26, 1.81, 1.58, -2.05], [7.1, 1.99, 1.58, -1.98],
  [7.94, 2.2, 1.53, -1.87], [8.53, 2.34, 1.42, -1.69], [8.93, 2.31, 1.29, -1.46],
  [9.25, 2.06, 1.06, -1.17], [9.52, 1.58, 0.82, -0.97], [9.73, 1.03, 0.59, -0.81],
  [9.81, 0, 0, 0],
];

function torso(out: Builder, full: boolean): void {
  const breast = (x: number) => 6.29 + 0.405 * bell(x / 0.559);
  const sash = (x: number) => 5.794 - 0.122 * x * x;
  const chest = (level: number, a: number): Vec3 => {
    const c = cos(a);
    const cross = section(trunk, level)[0] * sin(a);
    const y = level + rise(c * 2) * ((breast(cross) - 6.29) * rise(1 - abs(level - 6.29) / (level > 6.29 ? 0.89 : 0.48)) +
      (sash(cross) - 5.794) * rise(1 - abs(level - 5.794) / 0.45) * rise(1.95 - abs(cross)));
    const [r, f, b] = section(trunk, y);
    const x = r * sin(a);
    const v = abs(x);
    const dy = y - breast(x);
    const muscle = 0.203 * bell((v - 0.67) / 0.59) * bell((y - 6.88) / 0.83) * rise((dy + 0.036) / 0.15)
      - 0.065 * bell(dy / 0.039) * rise(v / 0.3) + 0.105 * bell((y - sash(x) + 0.083) / 0.086)
      - 0.036 * bell((y - sash(x)) / 0.03) - 0.044 * bell(x / 0.13) * bell((y - 7) / 0.61);
    return [x, y, mix(b, f, (1 + c) / 2) + 0.39 * c * sin(a) ** 2 + muscle * rise(c * 2)];
  };
  const tint = ([x, y, z]: Vec3) => 1.02 - 0.18 * bell((y - 7.983) / 0.026) - 0.28 * rise((y - 8.56) / 0.85)
    + rise(z) * (0.23 * bell((y - 8.13) / 0.59) + 0.135 * bell((abs(x) - 0.949) / 0.078)
      - 0.28 * bell((y - breast(x)) / 0.04) * rise(abs(x) / 0.28) - 0.21 * bell((y - sash(x)) / 0.032)
      - 0.19 * bell((y - 6.96) / 0.55) * rise(abs(x) / 0.32));
  if (full) {
    // The two openings follow the curve of the shoulder blades.
    const rear = (a: number, y: number) => chest(y, PI + a);
    const cuts = [-0.57, -0.226, 0.226, 0.57];
    const lower = [3.3, 3.89, 4.29, 4.7, 5.04, 5.29, 5.47, 5.58, 5.65, 5.702, 5.753, 5.794,
      5.837, 5.92, 6.013, 6.108, 6.188, 6.249, 6.29, 6.331, 6.376, 6.433, 6.5, 6.584,
      6.685, 6.792, 6.9, 7.01, 7.116, 7.22];
    for (const [lo, hi, count] of [[3.3, 7.22, lower.length - 1], [7.22, 8.11, 7], [8.11, 9.81, 14]] as const) {
      const strip = (a: number, b: number, n: number) =>
        surface(out, bronze, count, n, (t, u) => rear(mix(a, b, u),
          lo === 3.3 ? lower[Math.round(t * count)]! : mix(lo, hi, t)), false, false, tint);
      strip(0.57, PI - 0.8, 18);
      strip(PI - 0.8, PI + 0.8, 38);
      strip(PI + 0.8, tau - 0.57, 18);
      for (let j = 0; j < 3; j++) {
        if (lo !== 7.22 || j === 1) strip(cuts[j]!, cuts[j + 1]!, 5);
      }
    }
    for (const s of sides) {
      const edge = (u: number, v: number, d: number): Vec3 => {
        const a = s * 0.398 + (u - 0.5) * 0.344;
        const [x, y, z] = rear(a, 7.22 + v * 0.89);
        return [x, y, z + d];
      };
      surface(out, dark, 7, 5, (t, u) => edge(u, t, 0.19), false, false, () => 0.42);
      for (const k of [0, 1]) {
        surface(out, cast, 7, 1, (t, u) => edge(k, t, u * 0.19), false, k === 1);
        surface(out, cast, 1, 5, (t, u) => edge(u, k, t * 0.19), false, k === 1);
      }
      const a = edge(0, 1, -0.018);
      const b = edge(1, 1, -0.018);
      out.block(robe, a, [b[0] - a[0], 0, b[2] - a[2]], [-0.14 * s, -0.38, -0.76], [0, 0.048, -0.024]);
      out.stick(cast, a, b, 0.082);
    }
  } else surface(out, bronze, 12, 16, (t, u) => chest(mix(3.3, 9.81, t), tau * u));

  const neck: Section[] = [
    [8.87, 1.14, 1.09, -0.92], [9.26, 1.05, 1.22, -0.84], [9.78, 0.895, 1.26, -0.66],
    [10.2, 0.864, 1.32, -0.49], [10.65, 0.917, 1.36, -0.434],
  ];
  const rings = (y: number) => bell((y - 9.52) / 0.052) + bell((y - 9.771) / 0.052) + bell((y - 10.02) / 0.052);
  surface(out, cast, full ? 28 : 5, full ? 52 : 10, (t, u) => {
    const y = mix(8.87, 10.65, t);
    const [r, f, b] = section(neck, y);
    const a = tau * u;
    const roll = full ? -0.034 * rings(y) : 0;
    return [(r + roll) * sin(a), y - 0.135 * cos(a), mix(b, f, (1 + cos(a)) / 2) + roll * cos(a)];
  }, true, false, (_, t) => 0.66 - 0.148 * rings(8.87 + 1.78 * t));
}

// The inner selvage drops nearly straight before turning under the belly.
const inner: Path = [
  [0, 5.44, 1.85], [0.485, 5.53, 1.8], [0.883, 5.885, 1.635], [1.064, 6.43, 1.537],
  [1.132, 7.16, 1.563], [1.143, 8.03, 1.45], [1.116, 8.86, 1.319], [1.086, 9.432, 1.026],
  [1.067, 9.736, 0.392], [1.068, 9.719, -0.369], [1.081, 9.43, -0.997], [1.104, 8.93, -1.21],
];
const outer: Path = [
  [0, 4.425, 2.21], [0.838, 4.536, 2.069], [1.344, 4.939, 1.82], [1.689, 5.726, 1.54],
  [1.869, 6.8, 1.218], [1.925, 7.78, 1.13], [1.993, 8.57, 1.014], [2.071, 9.107, 0.726],
  [2.076, 9.347, 0.215], [2.004, 9.339, -0.499], [1.86, 9.06, -1.02], [1.715, 8.53, -1.15],
];

function mantle(out: Builder, full: boolean): void {
  const phase = (v: number, u: number) => tau * (4.62 * v + 0.57 * v * v +
    (0.205 * sin(9 * u + 4 * v) - 0.142 * cos(15 * u - 6 * v)) * sin(PI * v));
  const gather = (u: number) => 1 - 0.925 * rise((abs(2 * u - 1) - 0.259) / 0.372);
  surface(out, robe, full ? 48 : 5, full ? 96 : 18, (v, u) => {
    const k = 2 * u - 1;
    const t = abs(k);
    const a = spline(inner, t);
    const b = spline(outer, t);
    const p = phase(v, u);
    const curl = 0.092 * cos(p) + 0.027 * cos(2 * p);
    const lip = 0.084 * bell((v - 0.045) / 0.04) + 0.031 * bell((v - 0.166) / 0.018);
    const ridge = (full ? curl : 0.042 * cos(4 * PI * v)) * gather(u) + lip;
    const turn = PI * rise((t - 0.534) / 0.467);
    const depth = 0.045 + ridge + 0.09 * sin(PI * v) - 0.277 * (bell(v / 0.021) + bell((1 - v) / 0.045));
    const sway = sin(9 * u + 5 * v);
    return [Math.sign(k) * mix(a[0], b[0], v) + 0.049 * sway * sin(PI * v),
      mix(a[1], b[1], v) + depth * sin(turn) + 0.041 * sway,
      mix(a[2], b[2], v) + depth * cos(turn) + 0.039 * sin(12 * u + 3 * v)];
  }, false, true, ([, y], v, u) => 0.86 + 0.32 * cos(phase(v, u)) * gather(u) +
    0.213 * bell(v / 0.155) + 0.326 * rise((y - 8.46) / 0.91) - 0.12 * bell((y - 7.98) / 0.041));
}

function sleeve(out: Builder, full: boolean, side: number): void {
  const arm: Path = [[2.07, 3.78, 0.14], [2.14, 4.36, 0.12], [2.23, 5.04, 0.04],
    [2.28, 5.93, -0.035], [2.25, 6.96, -0.097], [2.16, 7.98, -0.1],
    [2.076, 8.58, -0.1], [1.927, 9.014, -0.13], [1.68, 9.329, -0.18], [1.36, 9.55, -0.2]];
  const widths: Path = [[0.64, 0.95, 0], [0.78, 1.21, 0], [0.883, 1.235, 0], [0.888, 1.16, 0],
    [0.863, 1.12, 0], [0.889, 1.094, 0], [0.881, 1.013, 0], [0.806, 0.848, 0], [0.607, 0.61, 0], [0, 0, 0]];
  const angle = (u: number) => full ? (u < 0.65 ? mix(-1.1, 1.69, u / 0.65) :
    mix(1.69, tau - 1.1, (u - 0.65) / 0.35)) : tau * u;
  // The vertical folds fan out from a pinch just above the wrists.
  const sweep = (y: number, a: number) => {
    const bend = Math.max(0, 6.34 - y);
    const r = Math.hypot(a + 0.87, bend * (0.74 + 0.464 * rise((0.58 - a) / 1.12)));
    const p = 13.9 * r + 0.62 * sin(3 * a + 0.9 * y) + side * 0.46;
    return (cos(p) * 0.74 + 0.26 * cos(2 * p)) * rise((a + 1.08) / 0.46) *
      rise((1.66 - a) / 0.57) * rise((y - 4.34) / 0.58) * rise((9.13 - y) / 1.37);
  };
  surface(out, cast, full ? 48 : 9, full ? 76 : 10, (t, u) => {
    const level = full ? t - 0.079 * sin(PI * t) : t;
    const [x, y, z] = spline(arm, level);
    const [w, d] = spline(widths, level);
    const a = angle(u);
    const ridge = full ? 0.107 * sweep(y, a) : 0;
    return [side * (x + (w + ridge) * sin(a)), y, z + (d + ridge) * cos(a)];
  }, true, side < 0, ([, y], _, u) => 0.875 + (full ? 0.31 * sweep(y, angle(u)) : 0) +
    0.397 * rise((y - 8.16) / 0.81) + 0.22 * rise((6.29 - y) / 1.22)
    - 0.136 * bell((y - 6.31) / 0.046) - 0.119 * bell((y - 8) / 0.053));

  const forearm: Path = [[2.23, 4.694, 0.23], [2.26, 4.639, 0.9], [2.17, 4.615, 1.44],
    [1.92, 4.558, 1.94], [1.53, 4.514, 2.36], [1.25, 4.473, 2.57], [1.16, 4.45, 2.64]];
  const cuff: Path = [[0.76, 0.733, 0], [0.81, 0.624, 0], [0.72, 0.528, 0],
    [0.647, 0.431, 0], [0.558, 0.374, 0], [0.503, 0.343, 0], [0.326, 0.238, 0]];
  const fold = (a: number, t: number) => 29 * t + 3.4 * sin(a) - 1.37 * cos(2 * a + t) + 0.68 * side;
  surface(out, pale, full ? 24 : 6, full ? 48 : 8, (t, u) => {
    const [x, y, z] = spline(forearm, t);
    const [w, h] = spline(cuff, t);
    const a = tau * u;
    const bend = 1.03 * rise((t - 0.08) / 0.73);
    const drape = (0.061 * cos(fold(a, t)) * (1 - rise((t - 0.44) / 0.31)) +
      0.049 * sin(6 * a + 3 * t) + 0.074 * bell((t - 0.831) / 0.044)) * sin(PI * t);
    const r = (w + drape) * sin(a);
    return [side * (x - r * cos(bend)), y + (h + drape) * cos(a) - 0.245 * rise(-sin(a)) * sin(PI * t),
      z - r * sin(bend)];
  }, true, side < 0, (_, t, u) => 0.951 + 0.183 * cos(tau * u) + 0.146 * cos(fold(tau * u, t)) *
    (1 - rise((t - 0.44) / 0.31)) - 0.32 * rise((t - 0.83) / 0.17));
}

// The thumbs meet above the bent first fingers, leaving two holes through the hands.
function strand(out: Builder, mat: MaterialName, side: number, path: Path, radii: readonly number[],
  depth: number, h: number, w: number, shade = 1): void {
  surface(out, mat, h, w, (t, u) => {
    const [x, y, z] = spline(path, t);
    const a = spline(path, t - 0.002);
    const b = spline(path, t + 0.002);
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const v = t * (radii.length - 1);
    const i = Math.min(radii.length - 2, Math.floor(v));
    const r = mix(radii[i]!, radii[i + 1]!, v - i);
    const q = r * sin(tau * u) / Math.max(0.000001, Math.hypot(dx, dy));
    return [side * (x + dy * q), y - dx * q, z + r * depth * cos(tau * u)];
  }, true, side < 0, (_, t, u) => shade * (0.92 + 0.08 * cos(tau * u) - 0.07 * cos(6 * PI * t)));
}

function hands(out: Builder, full: boolean, s: number): void {
  strand(out, bronze, s, [[1.49, 4.47, 2.38], [1.21, 4.43, 2.63], [0.94, 4.426, 2.78],
    [0.711, 4.4, 2.878], [0.548, 4.336, 2.93], [0.355, 4.237, 2.97]],
  [0.26, 0.283, 0.307, 0.31, 0.242, 0.117], 1.39, full ? 16 : 5, full ? 28 : 8);
  strand(out, bronze, s, [[1.09, 4.46, 2.78], [0.827, 4.64, 2.96], [0.573, 4.728, 3.04],
    [0.301, 4.757, 3.08], [0.135, 4.772, 3.09], [0.038, 4.773, 3.09], [-0.006, 4.773, 3.09]],
  [0.19, 0.183, 0.154, 0.136, 0.142, 0.123, 0.09], 1.12, full ? 19 : 5, full ? 16 : 6);
  strand(out, bronze, s, [[0.84, 4.36, 2.92], [0.57, 4.252, 3.04], [0.34, 4.222, 3.11],
    [0.15, 4.267, 3.12], [0.102, 4.44, 3.1], [0.121, 4.61, 3.08], [0.149, 4.69, 3.045]],
  [0.154, 0.149, 0.146, 0.127, 0.114, 0.111, 0.081], 1.09, full ? 20 : 6, full ? 14 : 6);
  if (!full) return;
  for (let i = 0; i < 3; i++) {
    const z = 2.94 - i * 0.183;
    const dy = i * 0.044 + s * 0.032;
    strand(out, bronze, s, [[0.83, 4.29, z], [0.6, 4.18, z], [0.34, 4.13 + dy, z],
      [0.12, 4.13 + dy, z], [-0.12, 4.18 + dy, z - s * 0.041], [-0.38, 4.26 + dy, z - 0.05]],
    [0.138, 0.124, 0.103, 0.108, 0.092, 0.056], 1.08, 14, 12, 0.9);
  }
  surface(out, pale, 6, 8, (t, u) => {
    const v = 2 * u - 1;
    const r = 0.079 * sqrt(Math.max(0, 1 - v * v));
    return [s * (0.128 + 0.082 * v), 4.773 + (2 * t - 1) * r, 3.255 - 0.036 * (v * v + (2 * t - 1) ** 2)];
  }, false, s < 0);
  for (let i = 0; i < 5; i++) {
    const x = 1.806 + 0.222 * i;
    const y = 4.316 - 0.029 * i;
    const z = 2.526 - 0.126 * i;
    strand(out, bronze, s, [[x - 0.29, y - 0.27, z - 0.65], [x - 0.126, y - 0.045, z - 0.19],
      [x, y + 0.036, z], [x + 0.076, y + 0.023, z + 0.053], [x + 0.115, y, z + 0.05]],
    [0.222, 0.191, 0.174 - 0.009 * i, 0.129, 0], 1.19, 9, 10);
  }
}

const skull: Section[] = [
  [10.2, 0, 1.08, 1.08], [10.24, 0.367, 1.305, 0.29], [10.33, 0.637, 1.418, -0.105],
  [10.53, 0.892, 1.458, -0.391], [10.84, 1.028, 1.475, -0.559],
  [11.22, 1.109, 1.502, -0.628], [11.56, 1.146, 1.536, -0.672],
  [11.94, 1.148, 1.597, -0.673], [12.28, 1.128, 1.636, -0.609],
  [12.55, 1.099, 1.666, -0.535], [12.719, 1.044, 1.609, -0.477],
  [12.855, 0.939, 1.502, -0.37], [12.966, 0.751, 1.317, -0.185],
  [13.027, 0.695, 1.261, -0.129], [13.118, 0.58, 1.146, -0.014],
  [13.207, 0.368, 0.934, 0.198], [13.246, 0, 0.566, 0.566],
];

// The plane of the face inclines towards the visitors below.
function bow([x, y, z]: Vec3): Vec3 {
  const lean = 0.177 * (1 - rise((y - 12.55) / 0.8));
  const crown = 0.043 * bell((y - 12.977) / 0.061) * rise((13.35 - y) / 0.14);
  return [x, y - lean * (z - 0.566) - crown, z + 0.172 + 0.165 * (y - 11.45)];
}

function lips(x: number): number {
  return 10.644 + 0.011 * bell((abs(x) - 0.118) / 0.069) - 0.016 * bell((abs(x) - 0.28) / 0.092) + 0.009 * (x / 0.41) ** 2;
}

function faceZ(x: number, y: number): number {
  const [r, f, b] = section(skull, y);
  const v = abs(x);
  const s = clamp(v / Math.max(0.001, r));
  const c = sqrt(1 - s * s);
  const base = mix(b, f, (1 + c) / 2) + 0.305 * c * s * s;
  const cheek = 0.107 * bell((v - 0.654) / 0.353) * bell((y - 11.17) / 0.345);
  const eye = -0.097 * bell((v - 0.498) / 0.368) * bell((y - 11.59) / 0.17);
  const arch = 0.073 * bell((v - 0.427) / 0.484) * bell((y - 11.847) / 0.153);
  const width = 0.111 + 0.057 * rise((11.71 - y) / 0.65);
  const bridge = (0.101 + 0.253 * rise((11.882 - y) / 0.865)) * rise((12.052 - y) / 0.37) *
    rise((y - 10.93 + v * 0.134) / 0.103) * exp(-((v / width) ** 2.76));
  const wings = 0.226 * bell((v - 0.204) / 0.084) * bell((y - 11.017) / 0.089);
  const muzzle = 0.05 * bell(v / 0.412) * bell((y - 10.725) / 0.198);
  const chin = 0.075 * bell(v / 0.421) * bell((y - 10.35) / 0.114);
  const mouth = (0.059 * bell((y - lips(x) - 0.038) / 0.049) +
    0.068 * bell((y - lips(x) + 0.047) / 0.042)) * rise((0.419 - v) / 0.19);
  return base + rise(c * 4) * (cheek + eye + arch + bridge + wings + muzzle + chin + mouth);
}

function face(out: Builder, full: boolean): void {
  const levels = full ? [10.2, 10.219, 10.24, 10.28, 10.32, ...samples(51, i => 10.36 + 0.02 * i),
    ...samples(24, i => 11.39 + 0.032 * i), 12.18, 12.24, 12.31, 12.38, 12.45, 12.5, 12.55]
    : [10.2, 10.28, 10.5, 10.67, 10.89, 11.03, 11.28, 11.52, 11.72, 11.94, 12.21, 12.55];
  const rows = levels.map(y => {
    const [r, f, b] = section(skull, y);
    const n = full ? 112 : 12;
    const m = full ? 32 : 8;
    return samples(n + m, (i): Vec3 => {
      const a = i < n ? PI * (i / n - 0.5) : PI * (0.5 + (i - n) / m);
      const x = r * sin(a);
      return [x, y, i < n ? faceZ(x, y) : mix(b, f, (1 + cos(a)) / 2)];
    });
  });
  out.skin(bronze, rows.map(row => row.map(bow)), { shade: (i, j) => {
    const p = rows[i]![j]!;
    const [x, y, z] = p;
    const socket = bell((abs(x) - 0.521) / 0.38) * bell((y - 11.486) / 0.13);
    const seam = bell((y - 10.92 + 0.019 * x * x) / 0.014);
    const temple = rise((abs(x) - 0.715) / 0.358);
    return weather(p) * (0.926 - 0.222 * seam - 0.24 * rise((10.4 - y) / 0.21) -
      0.168 * temple - 0.19 * rise((y - 12.349) / 0.201) + rise(z) *
      (0.194 * bell(x / 0.177) - 0.446 * socket - 0.28 * bell((y - 10.92) / 0.043) * bell(x / 0.27)));
  } });
  for (const s of sides) {
    // The lid projects over a narrow slit and turns up at the temple.
    const lid = (u: number) => 11.563 - 0.024 * sin(PI * u) + 0.058 * u ** 3 - 0.047 * bell(u / 0.064);
    const brow = (u: number) => 11.678 + 0.245 * (1 - exp(-7.7 * u)) - 0.113 * u ** 2;
    function ribbon(mat: MaterialName, start: number, end: number, h: number, w: number,
      line: (u: number) => number, shape: (t: number, u: number) => readonly [number, number], shade = 1): void {
      surface(out, mat, h, w, (t, u) => {
        const x = s * mix(start, end, u);
        const [dy, dz] = shape(t, u);
        const y = line(u) + dy;
        return bow([x, y, faceZ(x, y) + dz]);
      }, false, s < 0, () => shade);
    }
    const fullness = (u: number) => sin(PI * u) ** 0.47 * (1.14 - 0.38 * u);
    ribbon(dark, 0.159, 0.977, full ? 4 : 1, full ? 28 : 5, lid,
      (t, u) => [(t - 1) * (full ? 0.054 : 0.079) * fullness(u), 0.006 + 0.089 * t * fullness(u)], 0.57);
    ribbon(bronze, 0.159, 0.977, full ? 9 : 2, full ? 28 : 5, lid, (t, u) => {
      const bulge = fullness(u);
      return [t * 0.232 * bulge, (0.095 * (1 - t) + 0.029 * sin(t * PI)) * bulge - 0.005 * t];
    });
    ribbon(bronze, 0.078, 1.004, full ? 5 : 1, full ? 31 : 5, brow, (t, u) =>
      [(t - 0.5) * 0.048 * (1 - u ** 3), (0.002 + 0.034 * sin(t * PI)) * (1 - u ** 3)], 1.04);
    if (!full) continue;
    ribbon(pale, 0.159, 0.977, 2, 28, lid, (t, u) => [0.009 * t * fullness(u), 0.095 * fullness(u) + 0.002]);
    ribbon(cast, 0.078, 1.004, 3, 31, brow, (t, u) => [(0.024 + t * 0.014) * (1 - u ** 3), 0.006 * (1 - u)], 0.84);
    ribbon(dark, 0.101, 0.239, 3, 13, u => 10.962 + 0.015 * sin(PI * u),
      (t, u) => [(t - 0.5) * 0.026 * sin(PI * u), 0.011], 0.64);
    ribbon(cast, 0.004, 0.453, 5, 24, u => 10.745 + 0.059 * sin(PI * 1.85 * u) - 0.044 * u,
      (t, u) => [0.032 * (t - 0.5) * (1 - u ** 3), 0.004 + 0.015 * sin(PI * t) * (1 - u)], 0.95);
  }
  surface(out, dark, full ? 2 : 1, full ? 32 : 8, (t, u) => {
    const x = 0.82 * (u - 0.5);
    const y = lips(x) + (t - 0.5) * (full ? 0.026 : 0.046) * sin(PI * u) ** 0.48;
    return bow([x, y, faceZ(x, y) + 0.01]);
  }, false);
  const z = faceZ(0, 11.986);
  surface(out, "kmkCopper", full ? 10 : 3, full ? 22 : 6, (t, u) => {
    const a = tau * u;
    const r = 0.088 * cos(t * PI / 2);
    return bow([r * cos(a), 11.986 + r * sin(a), z + 0.094 * sin(t * PI / 2) - 0.015 + 0.006 * sin(22 * t + a) * (1 - t)]);
  });
}

function ear(out: Builder, full: boolean, s: number): void {
  const rim: Path = [[1.045, 11.83, 0.606], [1.165, 11.941, 0.478], [1.243, 11.876, 0.307],
    [1.267, 11.57, 0.242], [1.237, 11.184, 0.278], [1.158, 10.788, 0.347],
    [1.109, 10.612, 0.396], [1.136, 10.349, 0.439], [1.129, 10.191, 0.485],
    [1.007, 10.179, 0.541], [0.94, 10.344, 0.556], [0.979, 10.609, 0.617], [1.035, 10.823, 0.688]];
  const edge = rim.map(bow);
  strand(out, bronze, s, edge, [0.071, 0.082, 0.063, 0.055, 0.061, 0.072, 0.054, 0.063, 0.071, 0.079, 0.068, 0.067, 0.086],
    1.36, full ? 42 : 10, full ? 12 : 5);
  surface(out, cast, full ? 20 : 4, full ? 14 : 4, (t, u) => {
    const [x, y, z] = spline(edge, mix(0.49, 0.105, t));
    const a = tau * u;
    const width = 0.112 + 0.067 * sin(PI * t);
    return [s * (x - width + width * sin(a)), y, z + 0.065 * cos(a) + 0.109 * (1 - sin(a))];
  }, true, s < 0, (_, t) => 0.98 - 0.36 * sin(PI * t));
  if (full) strand(out, bronze, s, ([[1.126, 11.73, 0.602], [1.189, 11.606, 0.467], [1.157, 11.374, 0.465],
    [1.091, 11.212, 0.558], [1.069, 10.934, 0.546], [1.1, 10.556, 0.454]] as Path).map(bow),
  [0.032, 0.047, 0.036, 0.057, 0.048, 0.029], 1.25, 21, 8);
}

// A low second dome rises behind the jewel. The rows continue down behind the ears.
function hair(out: Builder, full: boolean): void {
  const rows = full ? [12.55, 12.64, 12.719, 12.79, 12.855, 12.922, 12.966, 13.027, 13.118, 13.17, 13.207, 13.23, 13.246]
    : [12.55, 12.552, 12.75, 12.93, 13.027, 13.118, 13.207, 13.246];
  out.skin(cast, rows.map((y, i) => {
    const [r, f, b] = section(skull, y);
    return samples(full ? 52 : 16, (j): Vec3 => {
      const a = j * tau / (full ? 52 : 16);
      const extra = full || i === 0 || i === rows.length - 1 ? 0 : 0.078;
      const height = full ? y : i === rows.length - 1 ? 13.35 : y + 0.083 * rise((y - 12.65) / 0.34);
      const temple = 0.305 * Math.max(0, cos(a)) * sin(a) ** 2 * (1 - rise((y - 12.55) / 0.31));
      return bow([(r + extra) * sin(a), height, mix(b, f, (1 + cos(a)) / 2) + extra * cos(a) + temple]);
    });
  }), { shade: () => full ? 0.63 : 0.89 });
  if (!full) return;
  const locks: readonly [number, number, number][] = [
    [11.29, 51, -0.19], [11.429, 51, -0.024], [11.568, 51, 0.135], [11.707, 51, 0.296],
    [11.846, 51, 0.419], [11.985, 51, 0.474], [12.124, 51, 0.492], [12.263, 51, 0.51],
    [12.402, 51, 0.542], [12.541, 51, 1], [12.679, 49, 1], [12.798, 46, 1],
    [12.889, 41, 1], [12.957, 35, 1], [13.04, 31, 1], [13.127, 26, 1],
    [13.19, 19, 1], [13.228, 13, 1], [13.241, 6, 1], [13.246, 1, 1],
  ];
  locks.forEach(([y, n, limit], row) => {
    const [r, f, b] = section(skull, y);
    const slope = (section(skull, y - 0.015)[0] - section(skull, y + 0.015)[0]) / 0.03;
    const angle = n === 1 ? PI / 2 : Math.atan(slope);
    const up = sin(angle);
    const forward = cos(angle);
    for (let i = 0; i < n; i++) {
      const a = (i + 0.5 * (row % 2)) * tau / n;
      if (cos(a) > limit || (cos(a) > 0.94 && Math.hypot(r * sin(a), 1.54 * (y - 12.889)) < 0.194)) continue;
      const x = r * sin(a);
      const z = mix(b, f, (1 + cos(a)) / 2) +
        0.305 * Math.max(0, cos(a)) * sin(a) ** 2 * (1 - rise((y - 12.55) / 0.31));
      const seed = sin(i * 47 + row * 19);
      const mat = seed > 0.69 ? bronze : seed < -0.82 ? cast : robe;
      const w = 0.078 + 0.003 * seed;
      const front = cos(a) > 0.32 && y < 13.04;
      const count = front ? 8 : 6;
      const profile: readonly (readonly [number, number])[] = front
        ? [[0.88, -0.028], [1.026, 0.04], [0.858, 0.084], [0.542, 0.098], [0.349, 0.121], [0, 0.126]] as const
        : [[0.88, -0.028], [1.024, 0.039], [0.79, 0.081], [0.41, 0.099], [0, 0.104]] as const;
      const ring = profile.map(([radius, lift], k) => samples(count, (j): Vec3 => {
        const p = tau * j / count;
        const spiral = cos(1.85 * k - p);
        const q = radius * w * (1 + 0.078 * spiral);
        const u = q * cos(p) + 0.009 * sin(1.4 * k);
        const v = q * sin(p) + 0.007 * cos(1.4 * k);
        const d = lift + 0.013 * spiral * radius;
        const radial = forward * d - up * v;
        return bow([x + u * cos(a) + radial * sin(a), n === 1 && k === 4 ? 13.35 : Math.min(13.348, y + forward * v + up * d),
          z - u * sin(a) + radial * cos(a)]);
      }));
      out.skin(mat, ring, { shade: (k, j) => 0.661 + 0.104 * k + 0.115 * cos(1.85 * k - tau * j / count) +
        seed * 0.076 + 0.138 * rise((y - 12.49) / 0.53) });
    }
  });
  const jewel: Path = [[0.196, -0.09, 0], [0.197, 0.058, 0], [0.193, 0.071, 0], [0.124, 0.099, 0], [0, 0.108, 0]];
  surface(out, pale, 8, 28, (t, u) => {
    const [r, d] = spline(jewel, t);
    const v = r * sin(tau * u);
    return bow([r * cos(tau * u), 12.89 + 0.654 * v + 0.757 * d, 1.525 - 0.757 * v + 0.654 * d]);
  });
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  pedestal(out, full);
  lap(out, full);
  torso(out, full);
  mantle(out, full);
  for (const s of sides) {
    sleeve(out, full, s);
    hands(out, full, s);
    ear(out, full, s);
  }
  face(out, full);
  hair(out, full);
  return out.done();
}

export const kamakuraBuddha: Landmark = {
  id: "kamakura-buddha",
  name: { en: "Great Buddha of Kamakura", ja: "鎌倉大仏" },
  place: { en: "Kamakura, Japan", ja: "日本・神奈川県鎌倉市" },
  year: 1252,
  height: 13.35,
  heights: { architectural: 13.35 },
  heightSource: { en: "English Wikipedia: 13.35 m with the base", ja: "ウィキペディア英語版：台座を含め13.35m" },
  at: { lon: 139.5357, lat: 35.3167 },
  turn: 189,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Anagoria (CC BY-SA 4.0), GRoith (CC0), lumoplank (CC0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのAnagoria（CC BY-SA 4.0）、GRoith（CC0）、lumoplank（CC0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "I followed the rows of curls, lowered eyelids, touching thumbs and folds of the robe across the knees in the photographs.",
      ja: "写真を見ながら、並んだ螺髪（らほつ）、伏せたまぶた、先を合わせた親指、ひざにかかる衣のひだをなぞりました。",
    },
  },
  tags: ["monument", "statue", "kamakura", "japan"],
  status: "real",
  setting: { surroundings: "garden", light: "flood", lamp: "#ffc070" },
  build,
};
