import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";
import { add, cross, hash, scale, sub, unit, type Vec3 } from "../vec.ts";

type Profile = readonly (readonly [number, number])[];
const arc = (x: number): number => x * x / 1120;
const up = (h: number): Vec3 => [0, h, 0];
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const between = (a: Vec3, b: Vec3, t: number): Vec3 => add(a, scale(sub(b, a), t));

function curve(points: Profile, x: number): number {
  const last = points.length - 1;
  if (x <= points[0]![0]) return points[0]![1];
  if (x >= points[last]![0]) return points[last]![1];
  const slope = (i: number): number => (points[i + 1]![1] - points[i]![1]) / (points[i + 1]![0] - points[i]![0]);
  const tangent = (i: number): number => {
    if (i === 0 || i === last) return slope(i === 0 ? 0 : last - 1);
    const a = slope(i - 1), b = slope(i);
    return a * b <= 0 ? 0 : 2 * a * b / (a + b);
  };
  let i = 0;
  while (points[i + 1]![0] < x) i++;
  const [x0, y0] = points[i]!, [x1, y1] = points[i + 1]!;
  const t = (x - x0) / (x1 - x0);
  return mix(y0, y1, t * t * (3 - 2 * t)) + (x1 - x0) * t * (1 - t) * ((1 - t) * tangent(i) - t * tangent(i + 1));
}

interface Tower {
  x: number;
  left: Profile;
  right: Profile;
  east: Profile;
  vents: Profile;
}

const towers: readonly Tower[] = [
  {
    x: 102,
    left: [[0, 75.5], [37, 74.8], [79, 73.3], [121, 71.5], [174, 69.1], [178, 68.92]],
    right: [[0, 133], [58, 133.7], [120, 135.2], [178, 135.5]],
    east: [[0, -41], [12, -33], [30, -24], [55, -15.5], [82, -10.5], [105, -9], [138, -10], [180, -15]],
    vents: [[0.025, 0.18], [0.4, 0.48], [0.56, 0.81], [0.87, 0.9]],
  },
  {
    x: 0,
    left: [[0, -30], [49, -30], [81, -29.5], [125, -32.1], [176, -34.9], [178, -35]],
    right: [[0, 33.6], [51, 33.4], [124, 32.9], [174, 32.2], [178, 32.14]],
    east: [[0, -28], [30, -18.5], [55, -13.5], [90, -10], [120, -9.5], [180, -15]],
    vents: [[0.035, 0.25], [0.42, 0.5], [0.6, 0.9]],
  },
  {
    x: -103,
    left: [[0, -134], [46, -133], [90, -131], [140, -134], [178, -136]],
    right: [[0, -67], [43, -67.5], [176, -70.4], [178, -70.44]],
    east: [[0, -20], [30, -16], [55, -12.5], [90, -10], [120, -9.5], [180, -15]],
    vents: [[0.035, 0.105], [0.43, 0.46], [0.55, 0.58], [0.64, 0.67], [0.74, 0.79], [0.87, 0.93]],
  },
];

// The measured x coordinates are on the bay glass. The end walls run perpendicular to it.
function section(tower: Tower, y: number) {
  const { x } = tower;
  const along = unit([1, 0, x / 560]);
  const out: Vec3 = [-along[2], 0, along[0]];
  const west = curve([[0, 18], [60, 16], [100, 15], [178, 15]], y);
  const east = curve(tower.east, y);
  const left = curve(tower.left, y), right = curve(tower.right, y);
  const width = (right - left) / along[0];
  const at = (u: number, z: number): Vec3 => {
    const wx = mix(left, right, u);
    return [wx + out[0] * (z - west), y, arc(x) + (wx - x) * x / 560 + west / along[0] + out[2] * (z - west)];
  };
  const gap = Math.max(1.35, west - east - 31);
  const inner = Math.max(west - 15, (west + east + gap) / 2);
  return { y, west, east, width, along, out, at, inner, far: inner - gap };
}

type Section = ReturnType<typeof section>;

function reflection(x: number, y: number, seed: number): number {
  const i = Math.floor(x), j = Math.floor(y);
  const smooth = (t: number): number => t * t * (3 - 2 * t);
  const row = (k: number): number => mix(hash(i, k, seed), hash(i + 1, k, seed), smooth(x - i));
  return mix(row(j), row(j + 1), smooth(y - j));
}

function bayGlass(b: Builder, a: Section, c: Section, floor: number, seed: number): void {
  const span = scale(a.along, a.width);
  const foot = a.at(0, a.west);
  const bays = 44;
  for (let i = 0; i < bays; i++) {
    const p = a.at(i / bays, a.west), q = c.at(i / bays, c.west);
    const broad = reflection(i / 6.3, floor / 16, seed);
    const streak = reflection(i / 2.7, floor / 9.4, seed + 11);
    const blind = hash(i, floor, seed + 73);
    const shade = blind > 0.89 ? 1.13 + 0.05 * broad :
      0.85 + 0.17 * broad + 0.11 * streak + 0.04 * hash(i, 2, seed) + 0.01 * blind;
    const next = (i + 1) / bays;
    b.quad("mbsGlass", p, a.at(next, a.west), c.at(next, c.west), q, shade);
    if (i % 2 === 0) b.pane("mbsGlassDark", add(p, scale(a.out, 0.016)), scale(a.along, 0.12), sub(q, p), 0.8);
  }
  b.pane("mbsGlassDark", add(foot, scale(a.out, 0.018)), span, up(0.13), 0.9);
  b.block("mbsStone", a.at(1, a.west - 0.52), scale(a.along, 0.19), sub(c.at(1, c.west - 0.52), a.at(1, a.west - 0.52)), scale(a.out, 0.85));
}

function gardenBalconies(b: Builder, a: Section, c: Section, floor: number, seed: number): void {
  const back = scale(a.out, -1);
  const edge = a.at(1, a.east - 0.8);
  const span = scale(a.along, -a.width);
  b.block("mbsSlab", edge, span, up(0.32), scale(a.out, 1.1));
  b.pane("mbsGlassDark", add(edge, up(0.32)), span, up(0.77), 1.1);
  b.stick("mbsSlab", add(edge, up(1.09)), add(a.at(0, a.east - 0.8), up(1.09)), 0.07, 0.09);
  for (let i = 0; i < 14; i++) {
    const u = 1 - i / 14;
    const p = a.at(u, a.east), q = c.at(u, c.east);
    const shade = 0.65 + hash(i, floor, seed + 9) * 0.33;
    b.quad("mbsGlassDark", p, a.at(u - 1 / 14, a.east), c.at(u - 1 / 14, c.east), q, shade);
    if (i % 2 === 0) b.rib("mbsSlab", add(p, up(0.04)), q, 0.19, 0.86, back);
    else b.rib("mbsFrame", add(p, up(0.04)), q, 0.07, 0.11, back);
    if (hash(floor, i, seed + 31) < 0.085) {
      b.block("mbsLeaf", add(a.at(u, a.east - 0.88), up(0.35)), scale(span, 0.057), up(0.52), scale(a.out, 0.49), 0.84 + 0.2 * shade);
    }
  }
  b.rib("mbsSlab", add(a.at(0, a.east), up(0.04)), c.at(0, c.east), 0.19, 0.86, back);
}

function ends(b: Builder, a: Section, c: Section, full: boolean): void {
  for (const side of [-1, 1]) {
    const u = (side + 1) / 2;
    const normal = scale(a.along, side);
    const inset = full ? 0.72 : 0;
    const wall = (s: Section): Vec3[] => [
      s.at(u, s.west), s.at(u, s.inner), s.at(u - side * inset / s.width, s.inner),
      s.at(u - side * inset / s.width, s.far), s.at(u, s.far), s.at(u, s.east),
    ];
    const lo = wall(a), hi = wall(c);
    for (const i of full ? [0, 1, 2, 3, 4] : [0, 2, 4]) {
      const j = side === 1 ? i : i + 1, k = side === 1 ? i + 1 : i;
      const glass = i === 2;
      const reveal = i === 1 || i === 3;
      b.quad(glass ? "mbsGlassDark" : "mbsStone", lo[j]!, lo[k]!, hi[k]!, hi[j]!, glass ? 0.68 : reveal ? 0.66 : 1);
      if (!full || reveal) continue;
      const origin = add(lo[j]!, scale(normal, 0.024));
      b.pane(glass ? "mbsFrame" : "mbsStone", origin, sub(lo[k]!, lo[j]!), up(glass ? 0.09 : 0.048), glass ? 0.63 : 0.78);
      if (!glass) continue;
      const panes = Math.ceil((a.inner - a.far) / 2.6);
      for (let n = 1; n < panes; n++) {
        const p = between(lo[j]!, lo[k]!, n / panes), q = between(hi[j]!, hi[k]!, n / panes);
        b.pane("mbsFrame", add(p, scale(normal, 0.035)), scale(a.out, -side * 0.078), sub(q, p), 0.74);
      }
    }
  }
}

function roof(b: Builder, a: Section, cap: Section, full: boolean): void {
  b.quad("mbsStone", a.at(0, a.west), a.at(1, a.west), a.at(1, a.east), a.at(0, a.east));
  b.block("mbsScreen", a.at(0.055, -12.7), scale(a.along, a.width * 0.89), up(4), scale(a.out, 26.8), 1.08);
  if (full) {
    for (const side of [-1, 1]) {
      const z = side === 1 ? 14.1 : -12.7;
      for (let i = 0; i <= 80; i++) {
        const p = a.at(0.055 + 0.89 * i / 80, z);
        b.rib("mbsFrame", p, add(p, up(4)), 0.11, 0.14, scale(a.out, side));
      }
      const p = a.at(0.055, z), q = a.at(0.945, z);
      b.stick("mbsFrame", add(p, up(3.9)), add(q, up(3.9)), 0.18);
    }
  }
  for (const end of [0, 1]) {
    const inward = end === 0 ? 1 : -1;
    b.block("mbsStone", cap.at(end, -13), scale(cap.along, inward * cap.width * 0.055), up(-1), scale(cap.out, 28));
    for (const sign of [-1, 1]) {
      const base = cap.at(end + inward * 0.016, sign * 6.2);
      for (const lean of [-1, 1]) {
        const top = add(base, add(up(6), scale(a.out, lean * 3)));
        b.stick("mbsBox", base, top, 1.24, 1.2, a.along, 1.15);
      }
    }
  }
}

function hotel(b: Builder, tower: Tower, full: boolean): void {
  const levels = full ? Array.from({ length: 56 }, (_, i) => i === 55 ? 177 : i * 3.2) : [0, 12, 30, 55, 80, 90, 120, 145, 177];
  let a = section(tower, 0);
  b.quad("mbsStone", a.at(0, a.east), a.at(1, a.east), a.at(1, a.west), a.at(0, a.west));
  for (let i = 1; i < levels.length; i++) {
    const c = section(tower, levels[i]!);
    if (full) {
      bayGlass(b, a, c, i - 1, tower.x + 120);
      gardenBalconies(b, a, c, i - 1, tower.x + 120);
    } else {
      b.quad("mbsGlass", a.at(0, a.west), a.at(1, a.west), c.at(1, c.west), c.at(0, c.west));
      b.quad("mbsGlassDark", a.at(1, a.east), a.at(0, a.east), c.at(0, c.east), c.at(1, c.east));
    }
    ends(b, a, c, full);
    a = c;
  }
  const vent = section(tower, 73.5);
  for (const [left, right] of tower.vents) {
    const p = vent.at(left, vent.west + 0.21);
    const span = scale(vent.along, (right - left) * vent.width);
    b.pane("opening", p, span, up(3));
    if (!full) continue;
    for (const h of [0.18, 0.58, 1.35, 1.77, 2.5, 2.91]) {
      const start = add(p, up(h));
      b.rib(h === 1.35 ? "mbsFrame" : "mbsGlass", start, add(start, span), h === 1.35 ? 0.26 : 0.085, 0.15, vent.out);
    }
  }
  roof(b, a, section(tower, 178), full);
}

// The low atrium has a straight wall on the bay and folded glazing facing the gardens.
function atrium(b: Builder, north: Tower, south: Tower, full: boolean): void {
  const corners = (y: number, east: boolean): [Vec3, Vec3] => {
    const a = section(north, y), c = section(south, y);
    return [a.at(0.975, east ? a.far - 1 : a.inner + 1), c.at(0.025, east ? c.far - 1 : c.inner + 1)];
  };
  const [p, q] = corners(17.7, false), [r, s] = corners(11, true);
  const count = full ? 16 : 1;
  for (let i = 0; i < count; i++) {
    const a = between(p, q, i / count), c = between(r, s, i / count);
    const d = between(p, q, (i + 1) / count), e = between(r, s, (i + 1) / count);
    b.quad("mbsGlass", a, d, e, c, 1.18);
    b.stick("mbsBox", a, c, 0.23, 0.32);
    if (i === count - 1) b.stick("mbsBox", d, e, 0.23, 0.32);
    if (full) {
      for (let j = 1; j < 6; j++) b.stick("mbsSlab", between(a, c, j / 6), between(d, e, j / 6), 0.14);
    }
  }
  for (const east of [false, true]) {
    const [a, c] = corners(0, east), d = east ? r : p, e = east ? s : q;
    const point = (i: number, top: boolean): Vec3 => {
      const v = top ? between(d, e, i / count) : between(a, c, i / count);
      return east && i % 2 && full ? add(v, [0, 0, top ? 0 : -1.8]) : v;
    };
    for (let i = 0; i < count; i++) {
      const j = east ? i + 1 : i, k = east ? i : i + 1;
      const f = point(j, false), g = point(k, false), h = point(k, true), l = point(j, true);
      b.quad("mbsGlass", f, g, h, l, 1.04 + 0.14 * hash(i, 4, south.x));
      if (!full) {
        b.stick("mbsBox", l, h, 0.32);
        continue;
      }
      b.stick("mbsBox", add(f, up(0.15)), l, 0.23);
      for (let m = 1; m <= 5; m++) {
        b.rib("mbsStone", between(f, l, m / 5), between(g, h, m / 5), 0.16, 0.14, [0, 0, east ? -1 : 1]);
      }
    }
  }
}

const keel: Profile = [
  [-200, 190], [-195, 188], [-167, 185], [-139, 182], [-105, 180],
  [87, 180], [136, 181], [146, 183],
];
const breadth: Profile = [
  [-200, 0], [-192, 14], [-175, 24], [-150, 32], [-120, 38], [100, 38], [135, 34], [142, 31], [145, 28], [146, 24],
].map(([x, w]): [number, number] => [x!, w! * w! / 4]);
const radius = (x: number): number => Math.sqrt(curve(breadth, x));
const park = (x: number, y: number, z: number): Vec3 => [x, y, arc(x) + z];

// The bottom rises either side of the keel over the pairs of V bearings.
function hullPoint(x: number, angle: number): Vec3 {
  const s = Math.sin(angle), c = Math.cos(angle);
  const foot = curve(keel, x);
  const bearing = Math.min(...towers.map(t => Math.abs(x - t.x)));
  const lift = curve([[0, 0.6], [24, 0.8], [32, 1], [43, 0]], bearing);
  const shoulder = lift * Math.max(0, 183.2 - foot) * c * c * s * s / (0.085 + s * s);
  return park(x, mix(foot, Math.max(189.35, foot + 0.25), 1 - c) + shoulder, radius(x) * s);
}

function seam(b: Builder, a: Vec3, c: Vec3, normal: Vec3, width: number): void {
  const along = sub(c, a);
  const across = scale(unit(cross(normal, along)), width);
  b.pane("mbsHullDark", add(add(a, scale(normal, 0.026)), scale(across, -0.5)), along, across, 0.64);
}

function rim(b: Builder, a: Vec3, c: Vec3, full: boolean): void {
  const edge = sub(c, a);
  if (!full) {
    b.pane("mbsFrame", a, edge, up(1.15));
    return;
  }
  const out = unit(cross(edge, up(1)));
  for (const h of [-0.86, -0.28]) {
    b.pane("mbsHullDark", add(add(a, up(h)), scale(out, 0.02)), edge, up(0.048));
  }
  b.rib("mbsStone", a, c, 0.45, 0.14, out);
  b.stick("mbsGlassDark", add(a, up(1.34)), add(c, up(1.34)), 0.13);
  const posts = Math.ceil(Math.hypot(...edge) / 2);
  for (let i = 0; i < posts; i++) {
    const post = between(a, c, i / posts);
    b.rib("mbsFrame", post, add(post, up(1.34)), 0.09, 0.1, out);
  }
}

function hull(b: Builder, full: boolean): void {
  const stations = [-192, -180, -167, -150, -139, -120, -105, -86, -70, -50, -30, 0, 30, 50, 70, 87, 105, 120, 136];
  const xs = full ? [-199.7, -198.8, -197, -195] : [-198];
  for (const x of stations) {
    const start = xs[xs.length - 1]!;
    const n = full ? Math.round((x - start) / 3.5) : 1;
    for (let i = 1; i <= n; i++) xs.push(mix(start, x, i / n));
  }
  if (full) xs.push(138, 141, 143, 144.5, 145.5, 146);
  else xs.push(143, 146);
  const facets = full ? 18 : 6;
  const rows = Array.from({ length: facets + 1 }, (_, j) => xs.map(x => hullPoint(x, Math.PI * (j / facets - 0.5))));
  b.skin("mbsHull", rows, { closed: false, shade: j => 0.78 + 0.22 * Math.abs(2 * j / facets - 1) });
  const tip = park(-200, 190, 0);
  const nose = park(-200, 191, 0);
  const end = park(146, 191, 0);
  for (let j = 0; j < facets; j++) {
    const low = rows[j]!, high = rows[j + 1]!;
    b.tri("mbsHull", tip, low[0]!, high[0]!);
    const last = xs.length - 1;
    b.tri("mbsHull", low[last]!, end, high[last]!, 0.94);
    if (!full) continue;
    for (let i = 1; i < xs.length; i++) {
      const a = low[i - 1]!, c = low[i]!, d = high[i]!, e = high[i - 1]!;
      const n = unit(cross(sub(c, a), sub(d, a)));
      const m = unit(cross(sub(d, a), sub(e, a)));
      const mid = between(a, d, 0.5);
      seam(b, a, c, n, 0.075);
      seam(b, a, d, n, 0.092);
      seam(b, c, mid, n, 0.092);
      seam(b, mid, e, m, 0.092);
    }
  }
  let front = nose, rear = nose;
  for (let i = 0; i < xs.length; i++) {
    const x = xs[i]!;
    const f = park(x, 191, radius(x)), r = park(x, 191, -radius(x));
    if (i === 0) b.tri("mbsDeck", nose, f, r);
    else b.quad("mbsDeck", front, f, r, rear);
    for (const side of [-1, 1]) {
      const row = rows[side === 1 ? facets : 0]!;
      const lo = i ? row[i - 1]! : tip, hi = row[i]!;
      const a = side === 1 ? front : r, c = side === 1 ? f : rear;
      b.quad("mbsHull", side === 1 ? lo : hi, side === 1 ? hi : lo, c, a, 1.08);
      rim(b, a, c, full);
    }
    front = f;
    rear = r;
  }
  const last = xs.length - 1;
  b.tri("mbsHull", rows[facets]![last]!, end, front);
  b.tri("mbsHull", rows[0]![last]!, rear, end);
  if (full) {
    for (let j = 1; j <= facets / 2; j++) {
      const a = rows[facets / 2 + j]![last]!, c = rows[facets / 2 - j]![last]!;
      seam(b, a, c, [1, 0, 0], 0.085);
    }
  }
  rim(b, front, rear, full);
}

function pool(b: Builder, full: boolean): void {
  const count = full ? 44 : 8;
  for (let i = 0; i < count; i++) {
    const x = -95 + 150 * i / count, next = -95 + 150 * (i + 1) / count;
    const p = park(x, 191.14, 18.38), q = park(next, 191.14, 18.38);
    const width: Vec3 = [0, 0, -8];
    b.quad("mbsPool", p, q, add(q, width), add(p, width), 0.99 + 0.02 * hash(i, 8, 5));
    b.pane("mbsPool", add(p, up(-0.14)), sub(q, p), up(0.14), 0.88);
    if (!full) continue;
    b.block("mbsSlab", park(x, 191, 10.38), sub(q, p), up(0.19), [0, 0, -0.44]);
    for (const z of [6.3, 8.7]) {
      b.block("mbsBox", park(x, 191, z), scale(sub(q, p), 0.64), up(0.34), [0, 0, 0.86], 0.92);
    }
  }
}

function pavilion(b: Builder, x: number, z: number, width: number, depth: number, lift: boolean, full: boolean): void {
  const axis: Vec3 = [1, 0, x / 560];
  const out = unit([-x / 560, 0, 1]);
  const origin = add(park(x, 191, z), scale(axis, -width / 2));
  const at = (u: number, y: number, v: number): Vec3 => add(add(origin, scale(axis, u)), add(up(y), scale(out, v - depth / 2)));
  const material: MaterialName = lift ? "mbsBox" : "mbsGlassDark";
  const height = lift ? 16 : 4.42;
  b.block(material, at(0, 0, 0), scale(axis, width), up(height), scale(out, depth), lift ? 1 : 0.78);
  if (!lift) b.block("mbsBox", at(-1.2, height, -1.1), scale(axis, width + 2.4), up(0.58), scale(out, depth + 2.2));
  if (!full) return;
  for (const side of [-1, 1]) {
    const p = side === 1 ? at(0, 0, depth + 0.023) : at(width, 0, -0.023);
    const q = side === 1 ? at(width + 0.023, 0, depth) : at(-0.023, 0, 0);
    for (const [start, span, n] of [[p, scale(axis, width * side), 7], [q, scale(out, -depth * side), 5]] as const) {
      for (let i = 1; i < n; i++) {
        b.pane(lift ? "mbsBox" : "mbsFrame", add(start, scale(span, i / n)), scale(unit(span), lift ? 0.043 : 0.096), up(height), 0.76);
      }
      if (lift) {
        for (let i = 1; i < 10; i++) b.pane("mbsBox", add(start, up(1.6 * i)), span, up(0.047), 0.73);
      }
    }
  }
}

function palm(b: Builder, x: number, z: number, seed: number, full: boolean): void {
  const height = 4.5 + 3.8 * hash(19, seed, 11);
  const base = park(x, 191, z);
  const crown = add(base, [1.4 * hash(3, seed, 5) - 0.7, height, hash(4, seed, 7) - 0.5]);
  b.stick("mbsDeck", base, crown, 0.31, 0.31, undefined, 0.48);
  const leaves = full ? 11 : 5;
  for (let i = 0; i < leaves; i++) {
    const angle = (i + seed) * 2.4;
    const length = 2 + hash(seed, i, 4) * 1.35;
    const radial: Vec3 = [length * Math.cos(angle), 0, length * Math.sin(angle)];
    const across: Vec3 = [-0.56 * Math.sin(angle), 0, 0.56 * Math.cos(angle)];
    const arch = add(add(crown, scale(radial, 0.44)), up(i === 0 ? 1.65 : 0.5 + hash(i, seed, 27) * 1.1));
    const end = add(add(crown, radial), up(0.52 - hash(seed, i, 8) * 1.92));
    const left = sub(arch, across), right = add(arch, across);
    const shade = 0.73 + 0.34 * hash(i, 78, seed);
    b.tri("mbsLeaf", crown, right, left, shade);
    b.tri("mbsLeaf", crown, left, right, shade * 0.78);
    const bend = between(arch, end, 0.55);
    const a = full ? add(sub(bend, scale(across, 0.62)), up(0.4)) : left;
    const c = full ? add(add(bend, scale(across, 0.62)), up(0.4)) : right;
    if (full) {
      b.quad("mbsLeaf", left, right, c, a, shade);
      b.quad("mbsLeaf", right, left, a, c, shade * 0.78);
    }
    b.tri("mbsLeaf", a, c, end, shade);
    b.tri("mbsLeaf", c, a, end, shade * 0.78);
  }
}

function tree(b: Builder, x: number, z: number, seed: number, full: boolean): void {
  const base = park(x, 191, z);
  const h = 3.3 + 2.6 * hash(seed, 8, 13);
  b.stick("mbsDeck", base, add(base, up(h)), 0.38, 0.38, undefined, 0.42);
  for (let i = 0; i < (full ? 3 : 1); i++) {
    const angle = seed + i * 2.4;
    const r = i === 0 ? 2.4 : 1.45 + 0.6 * hash(seed, i, 9);
    const spread = i === 0 ? 0 : 1.65;
    const y = 191 + h - i * 0.56;
    const profile: Profile = full
      ? [[0.08, y - 1.8], [r, y - 0.6], [0.83 * r, y + 1.18], [0.04, y + 2.15]]
      : [[0.08, y - 2], [r, y], [0.04, y + 2.15]];
    b.turned("mbsLeaf", profile, x + spread * Math.cos(angle), base[2] + spread * Math.sin(angle), full ? 7 : 5,
      (row, col) => 0.63 + 0.13 * row + 0.24 * hash(seed + i, row, col));
  }
}

function umbrella(b: Builder, x: number, z: number): void {
  const base = park(x, 191, z), peak = add(base, up(3.35));
  b.stick("mbsFrame", base, peak, 0.105);
  const edge = (i: number): Vec3 => add(base, [2.1 * Math.sin(i * Math.PI / 4), 2.61, 2.1 * Math.cos(i * Math.PI / 4)]);
  for (let i = 0; i < 8; i++) {
    const a = edge(i), c = edge(i + 1);
    b.tri("mbsBox", peak, a, c, i % 2 ? 0.92 : 1);
    b.tri("mbsSlab", peak, c, a, 0.88);
  }
}

function garden(b: Builder, full: boolean): void {
  let seed = 0;
  for (const [from, to, z, count] of [
    [-178, -157, -9, 5], [-157, -96, -13, 26], [-96, -46, -14, 22],
    [-46, 49, -15, 21], [49, 83, -14, 13], [83, 139, -12, 26],
    [-176, -158, 9, 4], [-158, -134, 12, 8], [-134, -96, 16.5, 17],
    [-102, -45, -5, 23], [-94, -42, 4, 18], [-42, 54, 4, 14],
    [57, 82, 14, 12], [82, 139, 15.5, 24], [66, 86, -5, 10], [138, 144, 4, 5],
  ] as const) {
    const n = full ? count : Math.ceil(count / 9);
    for (let i = 0; i < n; i++) {
      const x = mix(from, to, (i + 0.1 + 0.8 * hash(seed, 3, 2)) / n);
      const limit = radius(x) - 1.4;
      const depth = Math.max(-limit, Math.min(limit, z + 2.8 * hash(5, seed, 8) - 1.4));
      if (hash(seed, 7, 4) < 0.38) tree(b, x, depth, seed, full);
      else palm(b, x, depth, seed, full);
      seed++;
    }
  }
  if (!full) return;
  for (const [from, to, z] of [[-177, -162, 2], [-92, 55, 0], [60, 81, 8], [113, 138, -9.3]] as const) {
    for (let x = from; x < to; x += 5.6) umbrella(b, x, z);
  }
  for (const [from, to, z] of [
    [-158, -135, 11], [-131, -96, 16], [-161, -104, -11], [-96, -42, -13], [-87, -47, 4],
    [-42, 79, -15], [59, 86, 14], [86, 137, 15], [86, 134, -12],
  ] as const) {
    for (let x = from; x < to; x += 1.7) {
      const p = park(x, 191, z + hash(8, seed, 2));
      const h = 0.83 + hash(seed, 11, 2) * 1.38;
      const r = 0.92 + hash(seed++, 4, 1) * 0.6;
      b.turned("mbsLeaf", [[r * 0.7, 191], [r, 191 + h * 0.54], [r * 0.54, 191 + h * 0.9], [0.04, 191 + h]], p[0], p[2], 5,
        (row, col) => 0.64 + row * 0.11 + hash(seed, row, col) * 0.19);
    }
  }
  const mast = park(-182, 191, 0);
  b.stick("mbsFrame", mast, add(mast, up(5.9)), 0.18);
  b.turned("mbsFrame", [[1.94, 194.3], [2.05, 194.45], [1.94, 194.6]], mast[0], mast[2], 16);
  for (const v of [[2, 0, 0], [0, 0, 2]] as [number, number, number][]) {
    const hub = add(mast, up(3.45));
    b.stick("mbsFrame", sub(hub, v), add(hub, v), 0.08);
  }
}

function build(detail: Detail): Mesh {
  const b = new Builder(), full = detail === "full";
  for (const tower of towers) hotel(b, tower, full);
  // drawn small, the three fronts are lit as one flat sheet: their slight turns and curves would give each tower a different glass
  if (!full) {
    const { normals } = b.group("mbsGlass");
    for (let i = 0; i < normals.length; i += 3) if (normals[i + 2]! > 0.5) normals.splice(i, 3, 0, 0, 1);
  }
  atrium(b, towers[2]!, towers[1]!, full);
  atrium(b, towers[1]!, towers[0]!, full);
  hull(b, full);
  pool(b, full);
  pavilion(b, -117, -1, 22, 14, true, full);
  pavilion(b, 98, -1, 20, 14, true, full);
  for (const [x, z, width, depth] of [[-145, 3, 30, 12], [-111, 11, 42, 6], [101, 10, 37, 6], [123, 1, 26, 15]] as const) {
    pavilion(b, x, z, width, depth, false, full);
  }
  garden(b, full);
  return b.done();
}

export const marinaBaySands: Landmark = {
  id: "marina-bay-sands",
  name: { en: "Marina Bay Sands", ja: "マリーナベイ・サンズ" },
  place: { en: "Singapore", ja: "シンガポール" },
  year: 2010,
  height: 207,
  heightSource: { en: "CTBUH: the hotel towers are 207 m", ja: "高層ビル・都市居住協議会（CTBUH）：ホテル棟の高さは207m" },
  at: { lon: 103.8601, lat: 1.2834 },
  turn: 291,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Supanut Arunoprayote (CC BY 4.0), Erwin Soo (CC BY 2.0), Balon Greyjoy (CC0) and Mike Peel (CC BY-SA 4.0), Wikimedia Commons; plan and sections read from The Arup Journal 1/2012; sizes from CTBUH and English Wikipedia",
      ja: "Supanut Arunoprayote（CC BY 4.0）、Erwin Soo（CC BY 2.0）、Balon Greyjoy（CC0）、Mike Peel（CC BY-SA 4.0）の写真（ウィキメディア・コモンズ）をなぞって作成。平面図と断面図はThe Arup Journal 2012年第1号から読み取り、寸法はCTBUHとウィキペディア英語版によります",
    },
    basedOn: {
      en: "The three hotel towers along the bay, their curved garden balconies and glass atrium, and the SkyPark with its pool and long northern overhang",
      ja: "湾に沿って並ぶ3棟のホテルと、庭園側で曲線を描くバルコニー、ガラス張りの吹き抜け、プールがあり北に長く張り出すスカイパーク",
    },
  },
  tags: ["skyscraper", "hotel", "singapore"],
  status: "real",
  setting: { surroundings: "waterfront", light: "crown", lamp: "#fff1cf" },
  build,
};
