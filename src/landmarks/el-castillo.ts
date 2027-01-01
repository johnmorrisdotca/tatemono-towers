import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";
import { hash } from "../vec.ts";

const RISE = 24 / 9;
const SETBACK = (27.65 - 8.6 - 0.9) / 8;
const CORNER = 0.68;
const STONE = "castilloStone";
const PALE = "castilloPale";
const DARK = "castilloDark";
const CORE = "castilloRubble";
const TEMPLE = "castilloTemple";
const HOLE = "castilloHole";

// The north stair faces the plaza. Going round to the right brings us to the west stair.
function at(side: number, x: number, y: number, z: number): Vec3 {
  if (y < 0 && y > -0.1) y = 0;
  if (side === 0) return [x, y, z];
  if (side === 1) return [z, y, -x];
  if (side === 2) return [-x, y, -z];
  return [-z, y, x];
}

function stone(out: Builder, side: number, m: MaterialName, a: number, b: number, low: number, high: number, back: number, front: number, shade = 1): void {
  out.block(m, at(side, a, low, back), at(side, b - a, 0, 0), [0, high - low, 0], at(side, 0, 0, front - back), shade);
}

function weather(x: number, y: number, side: number): number {
  const patch = (u: number, v: number, seed: number): number => {
    const i = Math.floor(u), j = Math.floor(v);
    const row = (k: number): number => hash(i, k, seed) * (1 - (u - i)) + hash(i + 1, k, seed) * (u - i);
    return row(j) * (1 - (v - j)) + row(j + 1) * (v - j);
  };
  const broad = patch(x / 2.8, y / 1.9, side + 17);
  const wash = patch(x * 1.24 + 0.12 * y, y / 2.4, side + 31);
  return Math.max(0, Math.min(1, 1.24 * broad + 0.62 * wash - 0.43));
}

// The dressed stones follow the inward lean of the wall, even on the projecting panels.
function courses(out: Builder, side: number, material: MaterialName, left: number, right: number, low: number, high: number, z0: number, z1: number, rows: number, shade: number): void {
  const depth = (y: number): number => z0 + (z1 - z0) * (y - low) / (high - low);
  const key = Math.round(left * 71 + high * 137);
  const joint = (j: number): number => low + (high - low) *
    (j + (j === 0 || j === rows ? 0 : 0.42 * (hash(key, j, side) - 0.5))) / rows;
  for (let j = 0; j < rows; j++) {
    const y = joint(j);
    const h = joint(j + 1) - y;
    const seed = Math.round(y * 100);
    const count = Math.max(1, Math.round((right - left) / (0.62 + 0.48 * hash(seed, side, key))));
    const w = (right - left) / count;
    let a = left;
    for (let i = 1; i <= count; i++) {
      const b = i === count ? right : left + (i + 0.83 * (hash(i, side, seed) - 0.5)) * w;
      const v = weather((a + b) / 2, y + h / 2, side);
      const p = hash(seed, i, side + 7);
      const m = material === TEMPLE ? TEMPLE : v < 0.12 ? DARK : v > 0.79 ? PALE : material;
      const seam = p > 0.82 ? 0.007 : 0.001;
      if (b - a > 2 * seam) {
        out.pane(m, at(side, a + seam, y + seam, depth(y + seam) + 0.007 + p * 0.004),
          at(side, b - a - 2 * seam, 0, 0), at(side, 0, h - 2 * seam, depth(y + h - seam) - depth(y + seam)),
          shade * (0.81 + 0.31 * v + 0.04 * p));
      }
      a = b;
    }
  }
  const n = Math.floor((right - left) / 0.32);
  for (let i = 0; i < n; i++) {
    const x = left + (i + 0.5) * (right - left) / n;
    const v = weather(x, high, side);
    const p = hash(i, key, side + 41);
    if (p < 0.24 + 0.67 * v) continue;
    const reach = Math.min(1.65, high - low) * (0.13 + 0.85 * hash(i, key, side + 42));
    const w = 0.022 + 0.114 * hash(i, key, side + 43);
    const drip = (dx: number, t: number): Vec3 => {
      const y = high - reach * t;
      return at(side, x + dx * w, y, depth(y) + 0.016);
    };
    const m = p > 0.82 || v < 0.19 ? DARK : STONE;
    const tone = shade * (0.59 + v * 0.32);
    const a = drip(-0.62, 0.46), b = drip(0.31, 0.32);
    out.quad(m, a, b, drip(1, 0), drip(-1, 0), tone);
    out.tri(m, drip(p - 0.72, 1), b, a, tone + 0.11);
  }
}

function looseStone(out: Builder, side: number, x: number, y: number, z: number, lean: number, seed: number): void {
  const size = hash(seed, side, 71);
  const w = 0.045 + 0.21 * size * size;
  const h = w * (0.43 + 0.42 * hash(seed, side, 72));
  const point = (u: number, v: number, d: number): Vec3 => at(side, x + w * u, y + h * v, z - lean * h * v + w * d);
  const a = point(-1, -0.42, -0.24), b = point(0.56, -1, -0.24), c = point(1, 0.52, -0.24);
  const d = point(-0.51, 1, -0.24), e = point(-0.44, -0.14, 0.56), f = point(0.39, 0.32, 0.47);
  const v = hash(seed, side, 73);
  const m = v < 0.16 ? DARK : v < 0.51 ? CORE : v < 0.83 ? TEMPLE : STONE;
  out.tri(m, a, b, e, 0.81);
  out.tri(m, b, f, e, 1.02);
  out.tri(m, b, c, f, 0.93);
  out.tri(m, c, d, f, 1.14);
  out.tri(m, d, e, f, 1.08);
  out.tri(m, d, a, e, 0.9);
}

// A broken skin of fieldstones shows through the lost facing on the south and east.
function rubble(out: Builder, side: number, level: number, a: number, b: number, foot: number): void {
  const n = Math.max(1, Math.round((b - a) / 0.39));
  const base = level * RISE;
  const seed = side * 113 + level * 31 + Math.round(a * 10);
  const point = (i: number, j: number): Vec3 => {
    const x = a + (b - a) * (i + (i === 0 || i === n ? 0 : 0.79 * (hash(i, j, seed) - 0.5))) / n;
    const h = RISE * (j + (j === 0 || j === 9 ? 0 : 0.72 * (hash(i, j, seed + 1) - 0.5))) / 9;
    const depth = i === 0 || i === n || j === 0 || j === 9 ? 0 : 0.095 * hash(i, j, seed + 2);
    return at(side, x, base + h, foot - 1.04 * h / RISE + depth);
  };
  for (let j = 0; j < 9; j++) {
    for (let i = 0; i < n; i++) {
      const x = a + (b - a) * (i + 0.5) / n;
      const h = RISE * (j + 0.5) / 9;
      const p = hash(i, j, seed + 3);
      const z = foot - 1.04 * h / RISE + 0.064 + p * p * 0.132;
      const mid = at(side, x, base + h, z);
      const [bl, br, tr, tl] = [point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1)];
      const v = weather(x, base + h, side);
      const tone = v * 0.54 + hash(i, j, seed + 4) * 0.46;
      const m = tone < 0.17 ? DARK : tone < 0.48 ? CORE : tone < 0.78 ? TEMPLE : STONE;
      const shade = 0.88 + hash(i, j, seed + 5) * 0.31;
      out.tri(m, bl, br, mid, shade * 0.79);
      out.tri(m, br, tr, mid, shade);
      out.tri(m, tr, tl, mid, shade * 1.06);
      out.tri(m, tl, bl, mid, shade * 0.93);
      if (p < 0.34 && b - a > 0.48) looseStone(out, side, x, base + h, z, 1.04 / RISE, seed * 1000 + i * 10 + j);
    }
  }
}

function terrace(out: Builder, level: number, full: boolean): void {
  const base = level * RISE;
  const foot = 27.65 - SETBACK * level;
  const radius = (h: number): number => foot - 1.04 * h / RISE;
  const next = level === 8 ? 6.75 : foot - SETBACK;
  const bays = [3, 3, 3, 3, 2, 2, 2, 1, 1][level]!;
  for (let side = 0; side < 4; side++) {
    const p = (x: number, h: number, d: number): Vec3 => at(side, x, base + h, radius(h) + d);
    const edge = (x: number, h: number): number => Math.sign(x) * Math.min(Math.abs(x), radius(h) - CORNER);
    const strip = (a: number, b: number, lo: number, hi: number, d0: number, d1: number, m: MaterialName, shade: number, rows = 0): void => {
      const [l, r, u, v] = [edge(a, lo), edge(b, lo), edge(a, hi), edge(b, hi)];
      out.quad(m, p(l, lo, d0), p(r, lo, d0), p(v, hi, d1), p(u, hi, d1), rows ? 0.85 * shade : shade);
      if (rows) courses(out, side, m, Math.max(l, u), Math.min(r, v), base + lo, base + hi, radius(lo) + d0, radius(hi) + d1, rows, shade);
    };
    const arc = (r: number, h: number, d: number, t: number): Vec3 =>
      at(side, r - CORNER + (CORNER + d) * Math.sin(t), base + h, r - CORNER + (CORNER + d) * Math.cos(t));
    const bend = (lo: number, hi: number, d0: number, d1: number, m: MaterialName, shade: number, end = radius(hi)): void => {
      const count = full ? 5 : 1;
      for (let i = 0; i < count; i++) {
        const t = i * Math.PI / (2 * count);
        const u = (i + 1) * Math.PI / (2 * count);
        out.quad(m, arc(radius(lo), lo, d0, t), arc(radius(lo), lo, d0, u), arc(end, hi, d1, u), arc(end, hi, d1, t), shade);
      }
    };
    const top = radius(RISE);
    out.quad(PALE, p(CORNER - top, RISE, 0.14), p(top - CORNER, RISE, 0.14),
      at(side, next - CORNER, base + RISE, next), at(side, CORNER - next, base + RISE, next), 0.93);
    bend(RISE, RISE, 0.14, 0, PALE, 0.93, next);
    if (!full) {
      const m = side < 2 ? STONE : CORE;
      strip(-foot, foot, 0, 2.12, 0, 0, m, 0.9);
      bend(0, 2.12, 0, 0, m, 0.9);
      strip(-foot, foot, 2.12, RISE, 0, 0.14, STONE, 1.04);
      bend(2.12, RISE, 0, 0.14, STONE, 1.04);
      continue;
    }

    // The lower edge of each hanging panel turns round the corner under the cap.
    bend(0, 0.68, 0, 0, STONE, 0.88);
    bend(0.68, 0.76, 0, 0.125, DARK, 0.63);
    bend(0.76, 2.04, 0.125, 0.125, STONE, 0.95);
    bend(2.04, 2.12, 0.125, 0.23, DARK, 0.62);
    bend(2.12, 2.26, 0.23, 0.22, PALE, 0.95);
    bend(2.26, RISE, 0.22, 0.14, STONE, 0.95);
    const inner = 4.94;
    strip(-inner, inner, 0, RISE, 0, 0.14, STONE, 0.74);
    const door = level === 0 && side === 0;
    for (const sign of [-1, 1]) {
      const width = radius(1.4) - CORNER - inner;
      const pitch = width / bays;
      const intact = side < 2 ? 1 : side === 2 && sign > 0 ? 0.73 : 0.07;
      const remnant = Math.min(1, intact + 0.34 * hash(level, side, sign + 3));
      const broken = side < 2 ? inner : inner + (width - 0.74) * (1 - remnant);
      if (broken > inner) {
        const [a, b] = sign > 0 ? [inner, broken] : [-broken, -inner];
        rubble(out, side, level, a, b, foot);
        strip(a, b, RISE, RISE, 0.14, 0, CORE, 0.88);
      }
      const start = Math.max(inner, broken);
      const [left, right] = sign > 0 ? [start, foot] : [-foot, -start];
      const jamb = door && sign > 0;
      const face = (a: number, b: number, lo: number, hi: number, d0: number, d1: number, m: MaterialName, shade: number, rows = 0): void => {
        if (jamb && hi <= 2.04 && a < 15.66 && b > 14.34) {
          if (a < 14.34) strip(a, 14.34, lo, hi, d0, d1, m, shade, rows);
          if (b > 15.66) strip(15.66, b, lo, hi, d0, d1, m, shade, rows);
        } else strip(a, b, lo, hi, d0, d1, m, shade, rows);
      };
      face(left, right, 0, 0.68, 0, 0, STONE, 0.97, 2);
      const pieces = Math.max(1, Math.round((edge(right, 2.26) - edge(left, 2.26)) / 0.38));
      const lip = (i: number): Vec3 => {
        const end = i === 0 || i === pieces;
        const seed = level * 11 + side * 2 + sign;
        const t = (i + (end ? 0 : 0.57 * (hash(i, seed, 53) - 0.5))) / pieces;
        const loss = end ? 0 : hash(i, seed, 54) ** 4;
        const h = 2.12 + 0.105 * loss;
        return p(edge(left, h) * (1 - t) + edge(right, h) * t, h, 0.23 - 0.16 * loss);
      };
      const join = (i: number, h: number, d: number): Vec3 =>
        p(edge(left, h) + (edge(right, h) - edge(left, h)) * i / pieces, h, d);
      for (let i = 0; i < pieces; i++) {
        const a = lip(i), b = lip(i + 1);
        const v = weather(edge(left, 2.12) + i * 0.38, base + 2.12, side);
        out.quad(DARK, join(i, 2.04, 0), join(i + 1, 2.04, 0), b, a, 0.66 + 0.24 * v);
        out.quad(v < 0.3 ? STONE : PALE, a, b, join(i + 1, 2.26, 0.22), join(i, 2.26, 0.22), 0.75 + 0.31 * v);
      }
      face(left, right, 2.26, RISE, 0.22, 0.14, STONE, 1.02, 1);
      for (let i = 0; i < bays * 2; i++) {
        const x0 = Math.max(start, inner + pitch * (Math.floor(i / 2) + (i % 2) * 0.43));
        const x1 = i === bays * 2 - 1 ? foot : inner + pitch * (Math.floor(i / 2) + (i % 2 ? 1 : 0.43));
        if (x1 <= x0) continue;
        const [a, b] = sign > 0 ? [x0, x1] : [-x1, -x0];
        if (i % 2 === 0) {
          face(a, b, 0.68, 1.93, 0, 0, STONE, 0.91, 3);
          face(a, b, 1.93, 2.04, 0, 0, DARK, 0.83);
        } else {
          face(a, b, 0.68, 0.76, 0, 0.125, DARK, 0.75);
          face(a, b, 0.76, 2.04, 0.125, 0.125, STONE, 0.98, 3);
          for (const x of [a, b]) {
            if (Math.abs(x) === foot || (jamb && x > 14.34 && x < 15.66)) continue;
            const [front, back] = x === b ? [0.125, 0] : [0, 0.125];
            out.quad(DARK, p(x, 0.76, front), p(x, 0.76, back), p(x, 2.04, back), p(x, 2.04, front), 0.72);
          }
        }
      }
      if (jamb) {
        const z = foot - 1.36;
        out.quad(HOLE, [14.34, 0, z], [15.66, 0, z], [15.66, 2.04, z], [14.34, 2.04, z], 0.52);
        for (const x of [14.34, 15.66]) {
          const [a, b] = x < 15 ? [0.16, -1.36] : [-1.36, 0.16];
          out.quad(DARK, [x, 0, foot + a], [x, 0, foot + b], [x, 2.04, foot + Math.min(b, -0.64)], [x, 2.04, foot + Math.min(a, -0.64)], 0.55);
        }
        stone(out, side, STONE, 14.09, 15.91, 2, 2.18, z, foot - 0.55, 0.87);
      }
    }
  }
}

const RUN = 32 - 8.6;
const half = (y: number): number => 5.5 - y / 48;
const slope = (y: number): number => 32 - RUN * y / 24;

function cheek(out: Builder, side: number, sign: number, full: boolean): void {
  const r = (y: number): number => 27.65 - SETBACK * y / RISE;
  const p = (y: number, z: number): Vec3 => at(side, sign * half(y), y, z);
  const a = p(0, 32), b = p(0, r(0)), c = p(24, r(24)), d = p(24, 8.6);
  out.quad(full ? DARK : STONE, sign > 0 ? a : b, sign > 0 ? b : a, sign > 0 ? c : d, sign > 0 ? d : c, 0.74);
  if (!full) return;
  const h = 24 / 65;
  for (let j = 0; j < 65; j++) {
    const y = j * h;
    const n = Math.ceil((slope(y) - r(y)) / 0.77);
    const w = (slope(y) - r(y)) / n;
    let z = r(y);
    for (let i = 1; i <= n; i++) {
      const end = i === n ? slope(y) : r(y) + (i + 0.52 * (hash(i, j, side) - 0.5)) * w;
      const v = weather(z, y, side);
      const m = side >= 2 ? (v < 0.48 ? CORE : TEMPLE) : v < 0.18 ? DARK : STONE;
      out.pane(m, at(side, sign * (half(y) + 0.014), y + 0.006, sign > 0 ? end - 0.008 : z + 0.008),
        at(side, 0, 0, -sign * (end - z - 0.016)), at(side, -sign * (h - 0.012) / 48, h - 0.012, -(h - 0.012) * RUN / 24),
        0.8 + v * 0.27);
      z = end;
    }
  }
}

// Each alfarda has a broad sloping top, a narrow bevel and an exposed inner face.
function balustrade(out: Builder, side: number, sign: number, full: boolean): void {
  const count = full ? 39 : 1;
  const section = (i: number): Vec3[] => {
    const y = 24.55 * i / count;
    const z = slope(y) + 0.6;
    const centre = sign * (half(y) - 0.55);
    const point = (x: number, h: number): Vec3 => at(side, centre + x, Math.max(0, y - h), z);
    return [point(-0.586, 0.72), point(-0.586, 0.066), point(-0.522, 0), point(0.522, 0), point(0.586, 0.066), point(0.586, 0.72)];
  };
  for (let i = 0; i < count; i++) {
    const a = section(i), b = section(i + 1);
    for (let k = 0; k < 5; k++) {
      const v = hash(i, k + side, sign + 2);
      const m = k === 0 || k === 4 ? STONE : k === 2 && v < 0.18 ? STONE : PALE;
      const shade = k === 2 ? 0.77 + 0.23 * weather(i * 0.58, sign, side) + 0.05 * v : 0.91 + 0.11 * v;
      if (i === 0 && k === 0) out.tri(m, a[0]!, b[1]!, b[0]!, shade);
      else if (i === 0 && k === 4) out.tri(m, a[4]!, b[5]!, b[4]!, shade);
      else out.quad(m, a[k]!, a[k + 1]!, b[k + 1]!, b[k]!, shade);
    }
  }
  const end = section(count);
  out.quad(STONE, end[0]!, end[1]!, end[4]!, end[5]!, 0.83);
  out.quad(PALE, end[1]!, end[2]!, end[3]!, end[4]!);
}

function stair(out: Builder, side: number, full: boolean): void {
  const restored = side < 2;
  for (const sign of [-1, 1]) {
    cheek(out, side, sign, full);
    if (restored) balustrade(out, side, sign, full);
  }
  const h = 24 / 91;
  const run = RUN / 91;
  const width = (y: number): number => half(y) - (restored ? 1.08 : 0);
  if (!full) {
    out.quad(restored ? PALE : CORE, at(side, -width(0), 0, 32), at(side, width(0), 0, 32),
      at(side, width(24), 24, 8.6), at(side, -width(24), 24, 8.6), 1.02);
    return;
  }
  const loss = (row: number, f: number): number => {
    const centre = 0.13 * Math.sin(row * 0.095 + side) - 0.06;
    const span = 0.83 - row * 0.0065 + 0.12 * Math.cos(row * 0.16 + f * 2) -
      0.32 * Math.max(0, (row - 70) / 21);
    return Math.max(0, Math.min(1, (Math.abs(f - centre) - span) * 5 + 0.45));
  };
  for (let i = 0; i < 91; i++) {
    const y = i * h;
    const z = slope(y);
    const w = width(y);
    if (restored) {
      out.quad(PALE, at(side, -w, y, z), at(side, w, y, z), at(side, w, y + h, z), at(side, -w, y + h, z), 1.12);
      out.quad(PALE, at(side, -w, y + h, z), at(side, w, y + h, z), at(side, w, y + h, z - run), at(side, -w, y + h, z - run));
      const n = 10 + Math.floor(hash(i, side, 11) * 5);
      let a = -w;
      for (let j = 1; j <= n; j++) {
        const b = j === n ? w : -w + 2 * w * (j + 0.79 * (hash(i, j, side) - 0.5)) / n;
        const v = weather((a + b) / 2, y, side);
        const m = v < 0.12 ? TEMPLE : PALE;
        const wear = hash(i, j, side + 6);
        const lip = 0.056 - wear * 0.034;
        const bevel = 0.012 + wear * 0.046;
        const top = y + h + (i === 90 ? 0 : 0.008 + hash(i, j, side + 9) * 0.024);
        const span = at(side, b - a - 0.006, 0, 0);
        out.pane(m, at(side, a + 0.003, y, z + lip), span, [0, top - bevel - y, 0], 1.19 + v * 0.22);
        out.pane(m, at(side, a + 0.003, top - bevel, z + lip), span, at(side, 0, bevel, -bevel), 1.04 + v * 0.14);
        out.pane(m, at(side, a + 0.003, top, z + lip - bevel), span, at(side, 0, 0, -run - lip + bevel), 0.98 + v * 0.1);
        a = b;
      }
    } else {
      const n = 22;
      const corner = (row: number, j: number, nose: boolean): Vec3 => {
        const f = 2 * j / n - 1;
        const worn = loss(row, f);
        const jitter = row === 0 || row === 91 ? 0 : hash(row, j, side + 2) - 0.5;
        const height = row * h + jitter * (0.084 + worn * 0.14);
        const x = half(height) * f + (j === 0 || j === n ? 0 : 0.25 * (hash(row, j, side) - 0.5));
        const d = slope(row * h) + (nose ? run * (0.93 - 0.84 * worn) : 0) + jitter * (0.09 + 0.24 * worn);
        return at(side, x, height, d);
      };
      for (let j = 0; j < n; j++) {
        const k = i + 1;
        const a = corner(k, j, true), b = corner(k, j + 1, true);
        const v = hash(i, j, side + 5);
        const f = (2 * j + 1) / n - 1;
        const broken = loss(i, f) > 0.24 + v * 0.48;
        const m = broken ? (v < 0.12 ? DARK : v < 0.62 ? CORE : TEMPLE) : (v < 0.3 ? TEMPLE : STONE);
        out.quad(m, corner(i, j, false), corner(i, j + 1, false), b, a, 0.9 + v * 0.28);
        out.quad(m, a, b, corner(k, j + 1, false), corner(k, j, false), 0.95 + v * 0.18);
        if (broken && i > 0 && i < 90 && hash(i, j, side + 12) < 0.64) {
          looseStone(out, side, f * w, y + h / 2, z - run / 2 + 0.055, RUN / 24, i * n + j);
        }
      }
    }
  }
}

// The upturned snout and low, nearly level lower jaw are cut from separate courses.
function serpent(out: Builder, x: number, full: boolean): void {
  const root = 31.42;
  type Section = [distance: number, bottom: number, top: number, halfWidth: number];
  const jaw = (sections: Section[], shade: number): void => {
    const rings = sections.map(([d, lo, hi, w]) => {
      const p = (u: number, f: number): Vec3 => [x + u * w, lo + f * (hi - lo), root + d];
      return [p(1, 0.21), p(1, 0.78), p(0.81, 0.97), p(0.45, 1), p(-0.48, 1), p(-0.85, 0.95),
        p(-1, 0.76), p(-1, 0.19), p(-0.76, 0), p(0.79, 0)];
    });
    out.skin(PALE, rings, { shade: (_, j) => shade * (j === 8 || j === 9 ? 0.59 : 1) });
    for (const i of [0, rings.length - 1]) {
      const ring = rings[i]!;
      const [d, lo, hi] = sections[i]!;
      for (let j = 0; j < ring.length; j++) {
        const a = ring[j]!, b = ring[(j + 1) % ring.length]!;
        out.tri(PALE, [x, (lo + hi) / 2, root + d], i === 0 ? b : a, i === 0 ? a : b, shade);
      }
    }
  };
  jaw([[0, 0, 0.77, 0.52], [0.69, 0, 0.61, 0.57], [1.54, 0, 0.52, 0.56], [1.91, 0, 0.48, 0.51], [2, 0.04, 0.43, 0.42]], 0.94);
  jaw([[0, 0.18, 0.99, 0.53], [0.39, 0.19, 1.14, 0.56], [0.79, 0.29, 1.35, 0.57],
    [1.05, 0.53, 1.4, 0.565], [1.33, 0.79, 1.42, 0.55], [1.63, 0.97, 1.5, 0.54],
    [1.94, 1.04, 1.6, 0.52], [2.12, 1.09, 1.56, 0.48], [2.18, 1.17, 1.43, 0.4]], 1);
  if (!full) return;
  jaw([[1.85, 0, 0.44, 0.31], [2.32, 0, 0.31, 0.31], [2.91, 0, 0.19, 0.29], [3.07, 0, 0.13, 0.22]], 0.88);
  for (const sign of [-1, 1]) {
    const line = (m: MaterialName, width: number, points: SectionPoint[]): void => {
      const pt = ([d, y, w]: SectionPoint): Vec3 => [x + sign * w, y, root + d];
      for (let j = 1; j < points.length; j++) out.tube(m, pt(points[j - 1]!), pt(points[j]!), width);
    };
    line(DARK, 0.056, [[0.55, 1.01, 0.569], [0.76, 1.05, 0.57], [0.91, 0.99, 0.574], [1.04, 1.05, 0.566], [1.24, 1.08, 0.56]]);
    line(PALE, 0.098, [[0.49, 1.05, 0.56], [0.73, 1.14, 0.568], [0.91, 1.1, 0.57], [1.04, 1.18, 0.563], [1.19, 1.11, 0.56], [1.32, 1.14, 0.55]]);
    line(STONE, 0.06, [[0.68, 0.6, 0.577], [0.74, 0.54, 0.58], [0.82, 0.61, 0.581], [0.8, 0.71, 0.58],
      [0.69, 0.77, 0.578], [0.58, 0.69, 0.576], [0.56, 0.51, 0.572], [0.66, 0.4, 0.58], [0.83, 0.39, 0.58],
      [0.96, 0.48, 0.572], [1.02, 0.65, 0.57], [1.36, 0.96, 0.55], [1.61, 1.11, 0.548], [2.09, 1.21, 0.491]]);
    line(PALE, 0.052, [[1.08, 0.77, 0.567], [1.35, 1.02, 0.56], [1.63, 1.18, 0.54], [2.1, 1.26, 0.49]]);
    line(DARK, 0.038, [[2.155, 1.43, 0.34], [2.184, 1.41, 0.21], [2.183, 1.4, 0.04]]);
  }
}

type SectionPoint = [distance: number, height: number, halfWidth: number];

function mask(out: Builder, side: number): void {
  stone(out, side, STONE, -0.86, 0.86, 27.87, 28.96, 6.73, 6.82, 0.73);
  stone(out, side, TEMPLE, -0.18, 0.18, 28.13, 28.85, 6.81, 6.99);
  stone(out, side, STONE, -0.29, 0.29, 28.15, 28.36, 6.9, 7.06);
  stone(out, side, DARK, -0.39, 0.39, 27.97, 28.12, 6.82, 6.87);
  for (const s of [-1, 1]) {
    const x = s * 0.4;
    stone(out, side, TEMPLE, x - 0.21, x + 0.21, 28.62, 28.81, 6.81, 6.96);
    stone(out, side, DARK, x - 0.14, x + 0.14, 28.38, 28.61, 6.81, 6.89, 0.58);
    stone(out, side, PALE, x - 0.076, x + 0.076, 28.44, 28.55, 6.89, 6.95);
    stone(out, side, TEMPLE, x - 0.13, x + 0.13, 28.14, 28.33, 6.81, 6.93);
    stone(out, side, STONE, s * 0.69 - 0.085, s * 0.69 + 0.085, 28.19, 28.7, 6.8, 6.94);
  }
}

function temple(out: Builder, full: boolean): void {
  out.box(PALE, [-6.75, 23.95, -6.75], [6.75, 24, 6.75], 1, "-y");
  for (let side = 0; side < 4; side++) {
    const door = side === 0 ? 3.48 : 0.67;
    const lintel = side === 0 ? 26.76 : 26.4;
    const wall = (a: number, b: number, lo: number, hi: number, z0: number, z1: number, rows: number, shade: number): void => {
      out.quad(TEMPLE, at(side, a, lo, z0), at(side, b, lo, z0), at(side, b, hi, z1), at(side, a, hi, z1), full ? 0.86 * shade : shade);
      if (full) courses(out, side, TEMPLE, a, b, lo, hi, z0, z1, rows, shade);
    };
    const back = full ? 5.27 : 6.58;
    out.quad(HOLE, at(side, -door, 24, back), at(side, door, 24, back), at(side, door, lintel, back), at(side, -door, lintel, back), 0.54);
    out.quad(DARK, at(side, -door, lintel, back), at(side, door, lintel, back), at(side, door, lintel, 6.75), at(side, -door, lintel, 6.75), 0.54);
    for (const s of [-1, 1]) {
      const [a, b] = s < 0 ? [-6.75, -door] : [door, 6.75];
      wall(a, b, 24, 27.09, 6.75, 6.75, 7, 1.06);
      const x = s * door;
      const [near, far] = s < 0 ? [6.75, back] : [back, 6.75];
      out.quad(STONE, at(side, x, 24, near), at(side, x, 24, far), at(side, x, lintel, far), at(side, x, lintel, near), 0.49);
      if (full) {
        const l = a === -6.75 ? -7.03 : a;
        const r = b === 6.75 ? 7.03 : b;
        out.quad(PALE, at(side, l, 24, 7.03), at(side, r, 24, 7.03), at(side, b, 24.88, 6.78), at(side, a, 24.88, 6.78));
        out.tri(STONE, at(side, x, 24, s < 0 ? 7.03 : 6.75), at(side, x, 24, s < 0 ? 6.75 : 7.03), at(side, x, 24.88, 6.78), 0.73);
      }
    }
    wall(-door, door, lintel, 27.09, 6.75, 6.75, 1, 0.81);
    if (full) stone(out, side, STONE, -door - 0.32, door + 0.32, lintel - 0.02, lintel + 0.19, 6.51, 6.9, 0.86);
    wall(-6.75, 6.75, 27.68, 29.07, 6.75, 6.75, 4, 0.93);
    if (full) {
      for (const s of [-1, 1]) {
        const x = s * 3.65;
        stone(out, side, STONE, x - 1.91, x + 1.91, 27.84, 28.95, 6.75, 6.82, 0.72);
        for (const edge of [-1, 1]) {
          const jamb = x + edge * 1.84;
          stone(out, side, TEMPLE, jamb - 0.07, jamb + 0.07, 27.84, 28.95, 6.81, 6.99, 0.96);
        }
        stone(out, side, TEMPLE, x - 1.77, x + 1.77, 27.84, 27.95, 6.81, 6.96, 0.9);
        stone(out, side, TEMPLE, x - 1.77, x + 1.77, 28.84, 28.95, 6.81, 6.99);
        courses(out, side, TEMPLE, x - 1.77, x + 1.77, 27.95, 28.84, 6.82, 6.82, 3, 0.92);
      }
      mask(out, side);
    }
    const band = (lo: number, hi: number, z0: number, z1: number, m: MaterialName, shade: number): void => {
      out.quad(m, at(side, -z0, lo, z0), at(side, z0, lo, z0), at(side, z1, hi, z1), at(side, -z1, hi, z1), shade);
    };
    if (full) {
      band(27.09, 27.15, 6.75, 7, DARK, 0.66);
      band(27.15, 27.29, 7, 6.96, PALE, 1);
      band(27.29, 27.36, 6.96, 6.87, STONE, 0.74);
      band(27.36, 27.43, 6.87, 6.98, DARK, 0.61);
      band(27.43, 27.68, 6.98, 7.04, TEMPLE, 0.91);
      courses(out, side, TEMPLE, -6.98, 6.98, 27.43, 27.68, 6.98, 7.04, 1, 0.99);
      band(27.68, 27.68, 7.04, 6.75, PALE, 1);
      band(29.07, 29.14, 6.75, 6.98, DARK, 0.7);
      band(29.14, 29.28, 6.98, 6.93, PALE, 1);
      band(29.28, 29.39, 6.93, 6.91, DARK, 0.78);
      band(29.39, 29.78, 6.91, 6.98, TEMPLE, 0.81);
      courses(out, side, TEMPLE, -6.91, 6.91, 29.39, 29.78, 6.91, 6.98, 1, 0.92);
      const rim = (i: number, inside: boolean): Vec3 => {
        const end = i === 0 || i === 64;
        const t = (i + (end ? 0 : 0.62 * (hash(i, side, 91) - 0.5))) / 64;
        const z = inside ? 6.56 : 7;
        const y = end ? 29.92 : 29.89 + 0.075 * hash(i, side, 92);
        return at(side, z * (2 * t - 1), y, z);
      };
      for (let i = 0; i < 64; i++) {
        const a = rim(i, false), b = rim(i + 1, false), c = rim(i + 1, true), d = rim(i, true);
        const v = weather(i * 0.22 - 7, 29.9, side);
        out.quad(TEMPLE, at(side, 6.98 * (i / 32 - 1), 29.78, 6.98),
          at(side, 6.98 * ((i + 1) / 32 - 1), 29.78, 6.98), b, a, 0.72 + 0.31 * v);
        out.quad(PALE, a, b, c, d, 0.82 + 0.17 * v);
        out.quad(STONE, d, c, at(side, 6.56 * ((i + 1) / 32 - 1), 29.87, 6.56),
          at(side, 6.56 * (i / 32 - 1), 29.87, 6.56), 0.81);
        if (i === 8 || i === 47 || hash(i, side, 93) > 0.94) {
          const x = (i - 31.5) * 0.21;
          stone(out, side, v < 0.5 ? DARK : STONE, x - 0.09, x + 0.09, 29.85, 30, 6.62, 6.92, 0.84);
        }
      }
    } else {
      band(27.09, 27.68, 6.75, 7, STONE, 0.8);
      band(27.68, 27.68, 7, 6.75, PALE, 1);
      band(29.07, 30, 6.75, 7, STONE, 0.85);
      band(30, 30, 7, 6.56, PALE, 1);
      band(30, 29.87, 6.56, 6.56, STONE, 0.81);
    }
  }
  out.quad(TEMPLE, [-6.56, 29.87, 6.56], [6.56, 29.87, 6.56], [6.56, 29.87, -6.56], [-6.56, 29.87, -6.56], 0.96);
  for (const x of [-1.19, 1.19]) {
    if (!full) {
      stone(out, 0, STONE, x - 0.27, x + 0.27, 24, 26.76, 6.11, 6.69);
      continue;
    }
    stone(out, 0, STONE, x - 0.43, x + 0.43, 24, 24.26, 5.98, 6.96);
    stone(out, 0, TEMPLE, x - 0.38, x + 0.38, 24.26, 24.51, 6.04, 7.04, 0.94);
    out.turned(STONE, [[0.39, 24.49], [0.34, 24.62], [0.3, 24.65], [0.29, 25.46], [0.28, 26.22], [0.38, 26.36], [0.39, 26.46]], x, 6.39, 14);
    for (const y of [24.66, 25.4, 26.12]) out.turned(TEMPLE, [[0.29, y], [0.324, y + 0.03], [0.32, y + 0.09], [0.28, y + 0.12]], x, 6.39, 14);
    stone(out, 0, STONE, x - 0.47, x + 0.47, 26.43, 26.76, 5.93, 6.86, 0.86);
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  for (let i = 0; i < 9; i++) terrace(out, i, full);
  for (let side = 0; side < 4; side++) stair(out, side, full);
  for (const x of [-4.95, 4.95]) serpent(out, x, full);
  temple(out, full);
  return out.done();
}

export const elCastillo: Landmark = {
  id: "el-castillo",
  name: { en: "El Castillo, Chichen Itza", ja: "チチェン・イッツァのエル・カスティーヨ" },
  place: { en: "Chichén Itzá, Mexico", ja: "メキシコ・チチェン・イッツァ" },
  year: 1000,
  height: 30,
  heightSource: { en: "English Wikipedia: 24 m pyramid and 6 m temple, base 55.3 m across", ja: "ウィキペディア英語版：ピラミッド24m、上の神殿6m、底の一辺55.3m" },
  at: { lon: -88.5686, lat: 20.6829 },
  turn: 0,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Daniel Schwen (CC BY-SA 4.0), Luka Peternel (CC BY-SA 4.0), Kos Nina (CC0) and Frank Kovalchek (CC BY 2.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "Daniel Schwen（CC BY-SA 4.0）、Luka Peternel（CC BY-SA 4.0）、Kos Nina（CC0）、Frank Kovalchek（CC BY 2.0）の写真（ウィキメディア・コモンズ）をなぞって作成。寸法はウィキペディア英語版によります",
    },
    basedOn: {
      en: "The Temple of Kukulcan, with nine terraces, the restored north and west stairs, the open jaws of the two stone serpents and the exposed rubble on the south and east sides",
      ja: "ククルカンの神殿。9段の基壇、修復された北と西の階段、口を開けた2つの石のヘビの頭、南と東の面のむき出しの石積みを、写真をもとに表しています",
    },
  },
  tags: ["monument", "pyramid", "temple", "mexico"],
  status: "real",
  setting: { surroundings: "grass", light: "flood", lamp: "#ffb866" },
  build,
};
