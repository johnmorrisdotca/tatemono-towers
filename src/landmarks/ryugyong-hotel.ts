import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

const glass = "ryugyongHotelGlass";
const skyGlass = "ryugyongHotelSky";
const shadeGlass = "ryugyongHotelShade";
const opening = "ryugyongHotelOpening";
const alloy = "ryugyongHotelAlloy";
const blue = "ryugyongHotelBlue";
const vent = "ryugyongHotelVent";
const joint = "ryugyongHotelJoint";
const silver = "ryugyongHotelSilver";
const edge = "ryugyongHotelEdge";
const steel = "ryugyongHotelSteel";
const stone = "ryugyongHotelStone";
const roof = "ryugyongHotelRoof";
const height = 330.02;
const shoulder = 249;
const apex = 311.6;
const pi = Math.PI;
const root = 16.2;
const half = root * Math.sqrt(3) / 2 - 4.5;
const throat = root / 2 + 9 * Math.sqrt(3) / 2;
const signs = [-1, 1];
type Point = (x: number, y: number, z: number) => Vec3;
type Pair = readonly [number, number];

function facing(angle: number): Point {
  const s = Math.sin(angle);
  const c = Math.cos(angle);
  return (x, y, z) => [c * x + s * z, y, c * z - s * x];
}

function delta(a: Vec3, b: Vec3): Vec3 {
  return [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

// Each concrete floor shows through two courses of reflective glass.
function glazing(out: Builder, p: Point, dir: number, bottom: number, top: number, left: Pair, right: Pair, full: boolean, core = false): void {
  const at = ([a, b]: Pair, y: number) => mix(a, b, (y - bottom) / (top - bottom));
  const a = p(left[0], bottom, 0);
  const b = p(right[0], bottom, 0);
  const c = p(right[1], top, 0);
  const d = p(left[1], top, 0);
  const face = dir < 0 ? skyGlass : shadeGlass;
  const backing = full ? joint : core ? glass : face;
  if (dir > 0) out.quad(backing, a, b, c, d);
  else out.quad(backing, b, a, d, c);
  if (!full) return;

  const pitch = shoulder / (2 * (105 - 14));
  const bay = core ? half / 5 : 2.25;
  const origin = core ? -half : root;
  const outward = delta(p(0, 0, 0), p(0, 0, 1));
  for (let row = Math.floor(bottom / pitch); row * pitch < top - 0.001; row++) {
    const y = Math.max(bottom, row * pitch) + 0.017;
    const h = Math.min(top, (row + 1) * pitch) - 0.017;
    if (h <= y) continue;
    const l = at(left, y);
    const r = at(right, y);
    const end = at(right, h);
    const start = at(left, h);
    const service = row === 7 || row === 9 || row === 60 || row === 62 || row === 110 || row === 112 || row === 170;
    const sky = 0.51 + 0.47 * Math.sin(Math.min(1, y / 210) * pi / 2);
    for (let k = Math.floor((Math.min(l, start) - origin) / bay); origin + k * bay < Math.max(r, end); k++) {
      const x = origin + k * bay;
      const lo = Math.max(l, x + 0.018);
      const hi = Math.min(r, x + bay - 0.018);
      const u = Math.max(start, x + 0.018);
      const v = Math.min(end, x + bay - 0.018);
      if (hi <= lo || v <= u) continue;
      const centre = core && (k === 4 || k === 5);
      const dark = service && (core ? [1, 4, 5, 8].includes(k) : k % 2 === 0);
      const collar = row >= 177 && !(core && k >= 3 && k <= 6);
      const slot = collar && row === 179 && (core ? k === 2 || k === 7 : k === 0);
      const mat = collar ? (slot ? vent : silver) : dark ? opening : core ? (centre ? glass : shadeGlass) : face;
      const ripple = 0.013 * Math.sin(k * 78.13 + row * 37.3 + k * row * 1.62);
      const wash = 0.016 * Math.cos(k * 0.43 + y / 29) + 0.01 * Math.sin(k * 0.87 - y / 15);
      const tone = collar ? (row > 179 ? 0.59 : 0.96) + ripple
        : dark ? 0.84 : (sky + ripple + wash) * (core ? 0.94 : 1);
      const x0 = dir > 0 ? lo : hi;
      const x1 = dir > 0 ? hi : lo;
      const foot = p(x0, y, 0.043);
      if (lo === u && hi === v) {
        out.pane(mat, foot, delta(foot, p(x1, y, 0.043)), [0, h - y, 0], tone);
      } else {
        out.quad(mat, foot, p(x1, y, 0.043), p(dir > 0 ? v : u, h, 0.043), p(dir > 0 ? u : v, h, 0.043), tone);
      }
      if ((dark || slot) && hi - lo > 1.8) {
        out.rib(steel, p(lo, y + 0.09, 0.04), p(hi, y + 0.09, 0.04), 0.076, 0.09, outward);
      }
    }
    if (row % 2 === 0 && y > 0.1) out.rib(joint, p(l, y, 0.016), p(r, y, 0.016), 0.047, 0.046, outward);
  }
  for (let x = origin + bay; x < Math.max(...right); x += bay) {
    const cut = ([a0, a1]: Pair) => mix(bottom, top, (x - a0) / (a1 - a0));
    const y = left[0] > x ? cut(left) : bottom;
    const h = right[1] < x ? cut(right) : top;
    if (h > y + 0.1 && x > left[1]) out.rib(joint, p(x, y, 0.015), p(x, h, 0.015), 0.041, 0.049, outward);
  }
}

// The centre of each sloping end rises above the two smaller shoulders at the notch.
const flank = [[111.4, 0], [88.47, 85.6], [80.95, 85.6], [78, 74.5], [71.2, 74.5], [23.4, shoulder]] as const;
const ridge = [[114.2, 0], [89.16, 93.5], [80.55, 93.5], [76.47, 78.3], [73.16, 78.3], [26.2, shoulder]] as const;
const border = [[109.83, 0], [87.27, 84.34], [82.19, 84.34], [79.24, 73.24], [70, 73.24], [21.85, shoulder]] as const;

function wing(out: Builder, p: Point, full: boolean): void {
  for (const s of signs) {
    const wall: Point = (r, y, d) => p(s * (9 + d), y, r);
    const knee = mix(flank[0][0], flank[1][0], 74.5 / 85.6);
    glazing(out, wall, -s, 0, 74.5, [root, root], [111.4, knee], full);
    glazing(out, wall, -s, 74.5, shoulder, [root, root], [71.2, 23.4], full);
    glazing(out, wall, -s, 74.5, 85.6, [78, 80.95], [knee, 88.47], full);
    for (let i = 0; i < flank.length - 1; i++) {
      const [r, y] = flank[i]!;
      const [r1, h] = flank[i + 1]!;
      const [u, v] = border[i]!;
      const [u1, v1] = border[i + 1]!;
      const lip = (t: number, d: number, end: boolean) => end
        ? wall(mix(r1, u1, t), mix(h, v1, t), d)
        : wall(mix(r, u, t), mix(y, v, t), d);
      const strip = (m: MaterialName, t: number, d: number, t1: number, d1: number) => {
        out.quad(m, lip(t, d, s > 0), lip(t, d, s < 0), lip(t1, d1, s < 0), lip(t1, d1, s > 0));
      };
      if (full) {
        strip(steel, 0, 0, 0.08, 0.23);
        strip(alloy, 0.08, 0.23, 0.83, 0.23);
        strip(silver, 0.83, 0.23, 0.94, 0.14);
        strip(steel, 0.94, 0.14, 1, 0);
      } else strip(edge, 0, 0.06, 1, 0.06);
    }
    if (full) {
      const openingFace = (r: number, y: number, w: number, h: number) => {
        const a = wall(r + s * w / 2, y, 0.26);
        out.pane(vent, a, delta(a, wall(r - s * w / 2, y, 0.26)), [0, h, 0]);
      };
      openingFace(76.7, 73.66, 1.83, 1.17);
      openingFace(84.62, 81.44, 1.23, 0.71);
      openingFace(24.23, 239.2, 1.19, 3.05);
      out.stick(steel, wall(71.2, 74.55, -0.22), wall(78, 74.55, -0.22), 0.34, 0.16);
    }
  }

  const folds: readonly [number, number, MaterialName][] = full ? [
    [-9, 0, silver], [-8.6, 0, steel], [-7.95, 0, shadeGlass], [-5.6, 0, joint], [-5.25, 0, blue],
    [-5.25, 0.91, edge], [-4.94, 1, silver], [-3.54, 1, steel], [-3.32, 0.93, alloy],
    [-1.65, 0.93, edge], [-1.44, 1, joint], [-1.21, 0.78, blue], [1.21, 0.78, joint],
    [1.44, 1, edge], [1.65, 0.93, alloy], [3.32, 0.93, steel], [3.54, 1, silver],
    [4.94, 1, edge], [5.25, 0.91, blue], [5.25, 0, joint], [5.6, 0, shadeGlass],
    [7.95, 0, steel], [8.6, 0, silver], [9, 0, silver],
  ] : [[-9, 0, blue], [-5.25, 0, steel], [-5.25, 1, silver], [5.25, 1, steel], [5.25, 0, blue], [9, 0, blue]];
  const fold = (i: number, j: number): Vec3 => {
    const [x, t] = folds[j]!;
    const [r, y] = flank[i]!;
    const [u, v] = ridge[i]!;
    return p(x, mix(y, v, t), mix(r, u, t));
  };
  for (let i = 0; i < flank.length - 1; i++) {
    for (let j = 0; j < folds.length - 1; j++) {
      const mat = folds[j]![2];
      const a = fold(i, j);
      const b = fold(i, j + 1);
      const c = fold(i + 1, j + 1);
      const d = fold(i + 1, j);
      const panels = full && (mat === silver || mat === alloy || mat === shadeGlass)
        ? Math.max(1, Math.ceil(Math.abs(d[1] - a[1]) / 1.62)) : 1;
      const point = (l: Vec3, r: Vec3, t: number): Vec3 => [mix(l[0], r[0], t), mix(l[1], r[1], t), mix(l[2], r[2], t)];
      for (let k = 0; k < panels; k++) {
        const t = k / panels;
        const e = (k + 1) / panels;
        const end = panels > 1 ? e - 0.016 / panels : e;
        const shade = (i === 2 || i === 3 ? 0.68 : 0.97) + 0.03 * Math.sin(42 * k + j);
        out.quad(mat, point(a, d, t), point(b, c, t), point(b, c, end), point(a, d, end), shade);
        if (end < e) out.quad(joint, point(a, d, end), point(b, c, end), point(b, c, e), point(a, d, e));
      }
    }
  }
  if (full) {
    for (const s of signs) {
      out.stick(steel, p(s * 3, 93.51, 81), p(s * 3, 93.51, 88.6), 0.27, 0.18);
      out.stick(steel, p(s * 3, 93.51, 84), p(s * 3, 94.7, 84), 0.094);
    }
    out.stick(edge, p(-3, 94.6, 84), p(3, 94.6, 84), 0.078);
  }
  out.quad(steel, p(-9, shoulder, 23.4), p(9, shoulder, 23.4), p(9, shoulder, root), p(-9, shoulder, root));
  for (let j = 0; j < folds.length - 1; j++) {
    const [x, t] = folds[j]!;
    const [u, v] = folds[j + 1]!;
    if (x !== u && (t || v)) out.quad(steel, fold(5, j), fold(5, j + 1), p(u, shoulder, 23.4), p(x, shoulder, 23.4));
  }
}

function valley(out: Builder, p: Point, full: boolean): void {
  const wall: Point = (x, y, d) => p(x, y, throat + d);
  glazing(out, wall, 1, 0, shoulder, [-half, -half], [half, half], full, true);
  for (const s of signs) {
    const post = (x: number, w: number, d: number, m: MaterialName) => {
      const a = wall(s * x - w / 2, 0, -0.08);
      out.block(m, a, delta(a, wall(s * x + w / 2, 0, -0.08)), [0, shoulder, 0], delta(a, wall(s * x - w / 2, 0, d)));
    };
    post(2.91, 1.83, 0.55, alloy);
    if (!full) continue;
    post(2.08, 0.17, 0.63, edge);
    post(3.75, 0.16, 0.61, steel);
    post(3.97, 0.28, 0.13, joint);
    post(half - 0.18, 0.36, 0.2, blue);
    const facet = (x: number, y: number) => wall(s * x, y, mix(0.43, 0.05, (x - 4) / (half - 4)));
    for (let k = 1; k < 91; k++) {
      const y = k * shoulder / 91;
      out.rib(steel, wall(s * 2.2, y, 0.55), wall(s * 3.59, y, 0.55), 0.029, 0.034, p(0, 0, 1));
    }
    for (let k = 0; k < 177; k++) {
      const y = k * shoulder / 182 + 0.022;
      const h = (k + 1) * shoulder / 182 - 0.022;
      if ([7, 9, 60, 62, 110, 112, 170].includes(k)) continue;
      for (let i = 0; i < 3; i++) {
        const l = mix(4, half, i / 3) + 0.019;
        const r = mix(4, half, (i + 1) / 3) - 0.019;
        const a = facet(s > 0 ? l : r, y);
        out.pane(i === 0 ? shadeGlass : glass, a, delta(a, facet(s > 0 ? r : l, y)), [0, h - y, 0],
          0.64 + 0.27 * y / shoulder + 0.017 * Math.cos(37 * k + i));
      }
    }
  }
}

function circle(a: number, r: number, y: number, z = 0): Vec3 {
  return [r * Math.sin(a), y, z + r * Math.cos(a)];
}

function disk(out: Builder, mat: MaterialName, r: number, y: number, n: number, down = false): void {
  const step = (down ? -2 : 2) * pi / n;
  for (let i = 0; i < n; i++) out.tri(mat, [0, y, 0], circle(i * step, r, y), circle((i + 1) * step, r, y));
}

// Five dark ribbons wind round the cone between the three continuous edge beams.
function cone(out: Builder, full: boolean): void {
  const n = full ? 84 : 15;
  const radius = (y: number) => 20 - (y - shoulder) * 0.279;
  disk(out, joint, 20, shoulder, n, true);
  const levels = [shoulder, 253.7, 256.55, 259.57, 262.42, 265.44, 268.29, 271.31, 274.16, 277.18, 280.03, 289.1];
  for (let i = 1; i < levels.length; i++) {
    const lo = levels[i - 1]!;
    const hi = levels[i]!;
    const window = i % 2 === 0;
    const m = window ? blue : alloy;
    const r = (y: number) => radius(y) - (window && full ? 0.21 : 0);
    if (!full) {
      out.turned(m, [[r(lo), lo], [r(hi), hi]], 0, 0, n);
      continue;
    }
    if (window) out.turned(steel, [[radius(lo), lo], [r(lo), lo]], 0, 0, n);
    if (window) out.turned(joint, [[r(hi), hi], [radius(hi), hi]], 0, 0, n);
    const rows = Math.round((hi - lo) / 1.5);
    out.turned(window ? joint : steel, [[r(lo) - 0.04, lo], [r(hi) - 0.04, hi]], 0, 0, n);
    for (let j = 0; j < rows; j++) {
      const y = mix(lo, hi, j / rows) + 0.014;
      const h = mix(lo, hi, (j + 1) / rows) - 0.014;
      for (let k = 0; k < n; k++) {
        const a = (k + 0.011) * 2 * pi / n;
        const b = (k + 0.989) * 2 * pi / n;
        const sheen = Math.cos(3 * (a - 0.21));
        const shade = 0.83 + 0.15 * sheen + 0.012 * Math.cos(2.4 * k) + 0.008 * Math.sin(k * 74 + j * 9);
        out.quad(m, circle(a, r(y), y), circle(b, r(y), y), circle(b, r(h), h), circle(a, r(h), h), shade);
      }
    }
  }
  out.turned(vent, [[radius(289.1), 289.1], [7.92, 289.1], [7.92, 290.4], [5.6, 290.4]], 0, 0, n);
  disk(out, joint, 5.6, 290.4, n);
  if (full) {
    out.turned(joint, [[18.9, 248.35], [20.09, shoulder]], 0, 0, n);
    out.turned(edge, [[20.09, shoulder], [20.09, 249.31], [19.89, 249.42]], 0, 0, n);
    out.turned(steel, [[17.4, 248.35], [17.4, 248.8], [18.9, 248.8]], 0, 0, n);
    for (let i = 0; i < 30; i++) {
      const a = 2 * pi * i / 30;
      out.stick(steel, circle(a, 7.95, 289.1), circle(a, 7.95, 290.4), 0.15);
    }
  }
}

function pinnacle(out: Builder, p: Point, fin: Point, full: boolean): void {
  const top = (t: number, u: number) => {
    const r = mix(12.4, 6.52, t);
    return p(u * r * Math.sqrt(3) / 2, mix(290.4, apex, t), r / 2);
  };
  const rows = full ? 14 : 1;
  const cols = full ? 12 : 1;
  for (let j = 0; j < rows; j++) {
    const t = j / rows;
    const h = (j + 1) / rows;
    for (let k = 0; k < cols; k++) {
      const a = 2 * k / cols - 1;
      const b = 2 * (k + 1) / cols - 1;
      out.quad(shadeGlass, top(t, a), top(t, b), top(h, b), top(h, a), 0.95 + 0.025 * Math.cos(k + 13.4 * j));
    }
    if (full && j) out.rib(joint, top(t, -1), top(t, 1), 0.045, 0.035, p(0, 0, 1));
  }
  if (full) {
    for (let k = 1; k < cols; k++) {
      const x = 2 * k / cols - 1;
      out.rib(joint, top(0, x), top(1, x), 0.034, 0.026, p(0, 0, 1));
    }
  }
  out.tri(joint, [0, 290.4, 0], top(0, 1), top(0, -1));
  out.tri(roof, [0, apex, 0], top(1, -1), top(1, 1));
  const rail = (x: number, t: number, recess = 0) => fin(x * mix(3.05, 1.38, t), mix(shoulder, apex, t), mix(26.2, 6.57, t) - recess);
  const cuts: readonly [number, number, MaterialName][] = full ? [
    [-1, 0.32, steel], [-0.91, 0, edge], [-0.68, 0, silver], [-0.31, 0, joint],
    [-0.26, 0.26, blue], [0.26, 0.26, joint], [0.31, 0, silver], [0.68, 0, edge], [0.91, 0, steel], [1, 0.32, steel],
  ] : [[-1, 0, silver], [1, 0, silver]];
  for (let i = 1; i < cuts.length; i++) {
    const [x, d, m] = cuts[i - 1]!;
    const [u, e] = cuts[i]!;
    out.quad(m, rail(x, 0, d), rail(u, 0, e), rail(u, 1, e), rail(x, 1, d));
    out.quad(steel, rail(x, 1, d), rail(u, 1, e), rail(u, 1, 4.2), rail(x, 1, 4.2));
  }
  for (const s of signs) {
    const a = rail(s, 0, full ? 0.32 : 0);
    const b = rail(s, 1, full ? 0.32 : 0);
    const c = rail(s, 1, 4.2);
    const d = rail(s, 0, 9);
    if (s > 0) out.quad(steel, a, d, c, b);
    else out.quad(steel, d, a, b, c);
    if (full) {
      out.rib(joint, rail(s, 0, 1.02), rail(s, 1, 0.82), 0.37, 0.07, fin(s, 0, 0));
      out.rib(edge, rail(s, 0, 1.44), rail(s, 1, 1.24), 0.19, 0.09, fin(s, 0, 0));
      out.rib(silver, rail(s, 0, 3.25), rail(s, 1, 2.04), 0.86, 0.07, fin(s, 0, 0));
    }
  }
}

function aerial(out: Builder, full: boolean): void {
  const n = full ? 36 : 8;
  out.turned(steel, [[1.57, apex], [1.57, 314], [1.04, 314], [0.85, 325.9], [0.19, 325.9], [0.19, height]], 0, 0, n);
  disk(out, steel, 0.19, height, n);
  for (const [y, r] of [[314.2, 4.36], [318.3, 3.44], [322.1, 2.43]] as const) {
    out.turned(joint, [[0.9, y], [r, y + 0.25]], 0, 0, n);
    out.turned(silver, [[r, y + 0.25], [r * 0.8, y + 1.88], [0.78, y + 1.88]], 0, 0, n);
    if (!full) continue;
    out.turned(vent, [[r * 0.74, y + 1.87], [r * 0.68, y + 3.5], [0.78, y + 3.5]], 0, 0, n);
    out.turned(edge, [[r + 0.04, y + 0.23], [r + 0.04, y + 0.42]], 0, 0, n);
    for (let k = 0; k < 12; k++) {
      const a = k * pi / 6;
      out.stick(steel, circle(a, r * 0.76, y + 1.86), circle(a, r * 0.7, y + 3.5), 0.098);
      out.stick(steel, circle(a, r * 0.7, y + 3.5), circle(a + pi / 6, r * 0.7, y + 3.5), 0.08);
    }
  }
  if (!full) return;
  out.turned("ryugyongHotelBeacon", [[0.19, 326.08], [0.49, 326.19], [0.49, 326.93], [0.19, 327.01]], 0, 0, n);
  for (const s of signs) {
    out.tube(steel, [s * 1.78, 322.52, 0], [s * 1.78, 326.36, 0], 0.094);
    out.stick(steel, [0, 324.83, 0], [s * 1.78, 324.83, 0], 0.12);
  }
}

function skylight(out: Builder, full: boolean): void {
  const steps = full ? 8 : 1;
  const peak: Vec3 = [0, 30.5, 51];
  for (let i = 0; i < 4; i++) {
    const p = facing((i + 0.5) * pi / 2);
    const at = (j: number, k: number): Vec3 => {
      const w = 14.65 * j / steps;
      const v = p((2 * k - j) * 14.65 / steps, 30.5 - 12.1 * j / steps, w);
      return [v[0], v[1], v[2] + 51];
    };
    out.tri(blue, at(steps, 0), at(steps, steps), peak, 0.73);
    if (!full) continue;
    out.stick(edge, peak, at(steps, 0), 0.32);
    out.stick(steel, at(steps, 0), at(steps, steps), 0.62);
    for (let j = 1; j <= steps; j++) {
      out.stick(alloy, at(j, 0), at(j, j), 0.17);
      for (let k = 0; k < j; k++) {
        if (k > 0) out.stick(alloy, at(j - 1, k), at(j, k), 0.15);
        if (k < j - 1) out.stick(alloy, at(j - 1, k), at(j, k + 1), 0.15);
      }
    }
  }
}

// A curved entrance hall fills the space between the two wings on the avenue.
function podium(out: Builder, full: boolean): void {
  const n = full ? 96 : 12;
  const angle = (i: number) => (2 * i / n - 1) * 1.89;
  const point = (i: number, r: number, y: number): Vec3 => [1.09 * r * Math.sin(angle(i)), y, 38 + 0.67 * r * Math.cos(angle(i))];
  const rear = (y: number): Vec3 => [0, y, 8];
  const bands: readonly [number, number, MaterialName][] = full ? [
    [58, 0, stone], [58, 1.4, stone], [56.7, 1.4, vent], [56.7, 7.45, steel],
    [59.1, 7.45, stone], [59.1, 8.1, joint], [57.8, 8.1, blue], [57.8, 11.26, joint],
    [60.5, 11.26, stone], [60.5, 14.5, roof], [60.5, 14.58, stone], [60.5, 17.92, silver],
    [60.58, 18.4, silver], [60.58, 18.98, stone], [60.05, 18.98, roof], [60.05, 18.4, roof],
  ] : [[57, 0, vent], [57, 11.26, joint], [60.5, 11.26, stone], [60.5, 18.4, roof]];
  for (let k = 1; k < bands.length; k++) {
    const [r, y, m] = bands[k - 1]!;
    const [u, h] = bands[k]!;
    for (let i = 0; i < n; i++) {
      const shade = u > r ? 0.61 : 0.963 + 0.032 * Math.sin(i * 73.6 + y);
      out.quad(m, point(i, r, y), point(i + 1, r, y), point(i + 1, u, h), point(i, u, h), shade);
      if (!full) continue;
      if (m === vent || m === blue || (m === stone && y > 10)) {
        out.rib(m === stone ? roof : steel, point(i, r, y), point(i, u, h), m === stone ? 0.027 : 0.13, 0.08, circle(angle(i), 1, 0));
      }
      if (m === vent && i % 4 === 0) out.stick(stone, point(i, 57.58, 1.38), point(i, 57.58, 7.46), 1.24, 1.24, circle(angle(i), 1, 0));
    }
    if (h !== y) {
      out.quad(m, point(n, r, y), rear(y), rear(h), point(n, u, h), 0.78);
      out.quad(m, rear(y), point(0, r, y), point(0, u, h), rear(h), 0.78);
    } else {
      out.tri(m, point(n, r, y), rear(y), point(n, u, h));
      out.tri(m, rear(y), point(0, r, y), point(0, u, h));
    }
  }
  const r = full ? 60.05 : 60.5;
  const hub: Vec3 = [0, 18.4, 38];
  for (let i = 0; i < n; i++) {
    out.tri(roof, hub, point(i, r, 18.4), point(i + 1, r, 18.4), 0.91 + 0.025 * Math.cos(i));
    if (!full) continue;
    if (i % 3 === 0) out.rib(steel, point(i, 18, 18.4), point(i, r, 18.4), 0.11, 0.07, [0, 1, 0]);
    for (const radius of [34, 45, 56]) {
      out.rib(steel, point(i, radius, 18.4), point(i + 1, radius, 18.4), 0.13, 0.07, [0, 1, 0]);
    }
  }
  out.tri(roof, hub, point(n, r, 18.4), rear(18.4));
  out.tri(roof, hub, rear(18.4), point(0, r, 18.4));
  skylight(out, full);
  out.box(stone, [-20.5, 6.48, 71], [20.5, 9.15, 83.5]);
  for (const s of signs) {
    out.turned(stone, [[2.83, 0], [2.83, 6.49]], s * 17.5, 80.6, full ? 24 : 6);
  }
  if (!full) return;
  for (let i = 0; i < 9; i++) {
    out.box(stone, [-22, 0, 72], [22, (i + 1) * 1.4 / 9, 89 - i * 0.56], 0.91 + 0.009 * i, "-y");
  }
  out.box(steel, [-20.4, 6.29, 71.2], [20.4, 6.48, 83.42], 0.7);
  out.box(silver, [-20.56, 9.15, 71], [20.56, 9.33, 83.56]);
  for (const s of signs) {
    const x = 17.5 * s;
    out.turned(steel, [[2.9, 1.4], [2.9, 1.62], [2.83, 1.68]], x, 80.6, 24);
    out.turned(silver, [[2.83, 6.06], [2.95, 6.23], [2.95, 6.48]], x, 80.6, 24);
    out.stick(stone, [s * 20, 7.62, 79.6], [s * 52, 7.62, 60.5], 5.2, 2.32);
    for (let k = 0; k < 4; k++) {
      out.stick(stone, [s * (25 + k * 8), 0, 76.6 - k * 4.775], [s * (25 + k * 8), 6.52, 76.6 - k * 4.775], 1.55);
    }
  }
  for (let i = -5; i <= 5; i++) {
    const x = i * 2.46;
    const z = 38 + 0.67 * Math.sqrt(56.7 ** 2 - (x / 1.09) ** 2);
    out.box(joint, [x - 1.2, 1.4, z - 0.52], [x + 1.2, 5.62, z + 0.48]);
    for (const s of signs) {
      out.pane(blue, [x + 0.59 * s - 0.54, 1.59, z + 0.51], [1.08, 0, 0], [0, 3.86, 0], 0.72);
      out.stick(silver, [x + s * 0.16, 2.43, z + 0.58], [x + s * 0.16, 3.52, z + 0.58], 0.06);
    }
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  for (let i = 0; i < 3; i++) {
    const front = facing(i * 2 * pi / 3);
    const arm = facing((i * 2 + 1) * pi / 3);
    valley(out, front, full);
    wing(out, arm, full);
    pinnacle(out, front, arm, full);
  }
  cone(out, full);
  aerial(out, full);
  podium(out, full);
  return out.done();
}

export const ryugyongHotel: Landmark = {
  id: "ryugyong-hotel",
  name: { en: "Ryugyong Hotel", ja: "柳京ホテル" },
  place: { en: "Pyongyang, North Korea", ja: "北朝鮮・平壌" },
  year: 2011,
  status: "cancelled",
  statusNote: {
    en: "The exterior was finished in 2011, but the hotel still stands unfinished and has never opened.",
    ja: "2011年に外側はできあがりましたが、今もホテルは未完成のままで、一度も営業していません。",
  },
  height,
  heights: { architectural: height, roof: height },
  heightSource: { en: "English Wikipedia", ja: "ウィキペディア英語版" },
  at: { lon: 125.73083333, lat: 39.03666667 },
  turn: 107,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Timur at Danish Wikipedia (Public domain), Joseph Ferris III (CC BY 2.0), John Pavelka from Austin, TX, USA (CC BY 2.0), Mark Scott Johnson from Sydney, Australia (CC BY 2.0), Martin Cígler (CC BY-SA 3.0), Laika ac from USA (CC BY-SA 2.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのTimur at Danish Wikipedia（パブリックドメイン）、Joseph Ferris III（CC BY 2.0）、John Pavelka from Austin, TX, USA（CC BY 2.0）、Mark Scott Johnson from Sydney, Australia（CC BY 2.0）、Martin Cígler（CC BY-SA 3.0）、Laika ac from USA（CC BY-SA 2.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "We traced the notches and silver edges of the three glass wings, the bands around the cone and the curved entrance facing the avenue.",
      ja: "写真を見ながら、三方に伸びるガラスの壁のくぼみと銀色の縁、上の円すいを囲む帯、大通りに面した丸い入り口をなぞりました。",
    },
  },
  tags: ["hotel", "skyscraper", "pyongyang", "north-korea"],
  setting: { surroundings: "city", light: "crown", from: shoulder, lamp: "#d9edff", offices: 0.08 },
  build,
};
