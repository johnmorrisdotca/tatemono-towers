// The robe: a pleated dress with the cloak draped over it. Every fold is a curve down the cloth, read by eye off the four elevations of the National Park Service's measured
// drawing (HAER NY-138, sheet 15), and the cloth is stretched from one fold to the next, so a hollow runs cleanly along its curve with a rounded ridge between two.
// Heights are the sheet's: metres above the fort's entrance, the figure's feet at 43.49. `LIFT` takes them to the ground.
import type { Builder } from "../mesh.ts";
import { add, cross, dot, hash, scale, sub, unit, type Vec3 } from "../vec.ts";

/** The sheet's flame tip stands at 88.42 m; the Park Service gives 92.99 m from the ground. */
export const LIFT = 92.99 - 88.42;
export const at = (x: number, h: number, z: number): Vec3 => [x, h + LIFT, z];

const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));

/** The uneven green of weathered copper. */
export const patina = (x: number, h: number, z: number): number => 1 + 0.028 * Math.sin(x * 1.9 + 1.7 * Math.sin(h * 0.8)) * Math.sin(z * 2.3 + h * 0.37) + 0.014 * Math.sin(h * 3.3 + x * 0.7 - z);

/** The body under the cloth: [h, left x, right x, front z, back z]. */
const BODY: readonly (readonly [number, number, number, number, number])[] = [
  [43.5, -5.6, 5.6, 5.0, -4.6],
  [44.5, -5.0, 5.25, 4.7, -4.0],
  [46, -4.45, 5.15, 4.55, -3.9],
  [47.5, -4.2, 5.2, 4.6, -4.2],
  [49, -4.15, 5.35, 4.9, -3.9],
  [51, -4.05, 5.45, 5.5, -3.2],
  [53, -3.85, 5.65, 5.65, -3.05],
  [56, -3.75, 5.6, 5.55, -3.3],
  [59, -4.05, 5.2, 5.5, -3.2],
  [62, -4.35, 4.8, 5.3, -3.3],
  [64, -4.15, 4.6, 4.85, -3.55],
  [66, -3.6, 4.65, 4.45, -3.45],
  [68, -4.1, 4.4, 3.8, -2.85],
  [70, -3.9, 3.5, 3.05, -2.15],
  [71, -3.2, 2.75, 2.45, -1.6],
  [71.7, -1.9, 2.25, 2.1, -0.6],
  [72.2, -0.6, 1.4, 1.7, 0.3],
];

function bodyAt(h: number): [number, number, number, number] {
  let i = 0;
  while (i < BODY.length - 2 && BODY[i + 1]![0] < h) i++;
  const [a, b] = [BODY[i]!, BODY[i + 1]!];
  const t = clamp((h - a[0]) / (b[0] - a[0]));
  return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t, a[4] + (b[4] - a[4]) * t];
}

/** The body's middle and half widths at a height, smoothed so no station shows as a ledge. */
function section(h: number): [number, number, number, number] {
  const sum = [0, 0, 0, 0];
  for (const [d, w] of [[-0.6, 1], [-0.3, 2], [0, 3], [0.3, 2], [0.6, 1]] as const) bodyAt(h + d).forEach((v, k) => {
    sum[k]! += (v * w) / 9;
  });
  const [xl, xr, zf, zb] = sum as [number, number, number, number];
  return [(xl + xr) / 2, (zf + zb) / 2, (xr - xl) / 2, (zf - zb) / 2];
}

/** A squarish oval: the robe is broader across its corners than an ellipse. */
const SQUARE = 0.86;
const power = (v: number, e: number): number => Math.sign(v) * Math.abs(v) ** e;

/** A point on the body, `t` round it from the front towards the viewer's right. The raised right leg swells it, low down behind. */
function skin(t: number, h: number): Vec3 {
  const [cx, cz, a, b] = section(h);
  const knee = 1.15 * Math.exp(-((Math.atan2(Math.sin(t + 2.5), Math.cos(t + 2.5)) / 0.33) ** 2) - ((h - 46.2) / 1.9) ** 2);
  return [cx + a * power(Math.sin(t), SQUARE) - knee * 0.45, h, cz + b * power(Math.cos(t), SQUARE) - knee];
}

function outward(t: number, h: number): Vec3 {
  return unit(cross(sub(skin(t + 0.03, h), skin(t - 0.03, h)), sub(skin(t, h + 0.15), skin(t, h - 0.15))));
}

/** A point `off` metres out from the body, or in from it. */
const cloth = (t: number, h: number, off: number): Vec3 => {
  const [p, n] = [skin(t, h), outward(t, h)];
  return at(p[0] + n[0] * off, p[1] + n[1] * off, p[2] + n[2] * off);
};

/** A point as one of the four elevations shows it: from the front `f` or back `b` by its distance across the sheet, from her left `w` or her right `e` likewise, or
 * `t`, straight by its angle in degrees round the body, for a long loop that runs from one view into the next. */
type Seen = readonly ["f" | "b" | "w" | "e" | "t", number, number];
type Round = [number, number];

function round([view, u, h]: Seen): Round {
  if (view === "t") return [(u * Math.PI) / 180, h];
  const [cx, cz, a, b] = section(h);
  const lean = (q: number): number => power(clamp(q, -0.995, 0.995), 1 / SQUARE);
  if (view === "f") return [Math.asin(lean((u - cx) / a)), h];
  if (view === "b") return [Math.PI - Math.asin(lean((-u - cx) / a)), h];
  if (view === "w") return [Math.acos(lean((-u - cz) / b)), h];
  return [-Math.acos(lean((u - cz) / b)), h];
}

/** The point a share `v` of the way along a smooth curve through the points. */
function spline(points: readonly (readonly number[])[], v: number): number[] {
  const last = points.length - 1;
  const s = clamp(v) * last;
  const i = Math.min(last - 1, Math.floor(s));
  const f = s - i;
  const p = (k: number): readonly number[] => points[Math.max(0, Math.min(last, k))]!;
  return p(i).map((b, axis) => {
    const [a, c, d] = [p(i - 1)[axis]!, p(i + 1)[axis]!, p(i + 2)[axis]!];
    return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - 3 * c + d - a) * f * f * f);
  });
}

/** A curve cut into `count` steps of equal length. */
function evenly(points: readonly (readonly number[])[], count: number, place: (p: number[]) => Vec3): number[][] {
  const dense = Array.from({ length: 97 }, (_, i) => spline(points, i / 96));
  const length = [0];
  for (let i = 1; i < dense.length; i++) {
    const [a, b] = [place(dense[i - 1]!), place(dense[i]!)];
    length.push(length[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  const total = length[96]!;
  let j = 1;
  return Array.from({ length: count + 1 }, (_, i) => {
    const want = (total * i) / count;
    while (j < 96 && length[j]! < want) j++;
    const t = clamp((want - length[j - 1]!) / (length[j]! - length[j - 1]! || 1));
    return dense[j - 1]!.map((v, k) => v + (dense[j]![k]! - v) * t);
  });
}

function longest(curves: readonly (readonly (readonly number[])[])[], place: (p: number[]) => Vec3): number {
  let most = 0;
  for (const curve of curves) {
    let length = 0;
    for (let i = 1; i < 25; i++) {
      const [a, b] = [place(spline(curve, (i - 1) / 24)), place(spline(curve, i / 24))];
      length += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    }
    most = Math.max(most, length);
  }
  return most;
}

/** The cloth from one hollow (0) to the next (1): a rounded ridge, a flatter fall with a small crease of its own, and down sharply into the next. [share of the way, height] */
const CREASE: readonly (readonly [number, number])[] = [[0, 0], [0.07, 0.56], [0.17, 0.92], [0.3, 1], [0.46, 0.8], [0.62, 0.55], [0.77, 0.7], [0.91, 0.46], [1, 0]];
const ACROSS = CREASE.slice(0, -1).map(([s]) => s);
const creaseAt = (s: number, crease = CREASE): number => {
  const i = Math.max(1, crease.findIndex(([share]) => share >= s - 1e-9));
  const [[from, low], [to, high]] = [crease[i - 1]!, crease[i]!];
  return low + (high - low) * clamp((s - from) / (to - from));
};
/** A swag: a narrow sharp fold, a broad slack fall, and a smaller fold before the next. */
const SWAG: typeof CREASE = [[0, 0], [0.06, 0.52], [0.14, 1], [0.25, 0.68], [0.37, 0.36], [0.53, 0.3], [0.66, 0.54], [0.78, 0.32], [0.9, 0.22], [1, 0]];
/** Small unevennesses, so no cloth is as smooth as a pipe. */
const crinkle = (t: number, h: number): number => 0.05 * Math.sin(h * 2.3 + 3 * Math.sin(t * 5)) * Math.sin(t * 21 + h * 0.9) + 0.025 * Math.sin(t * 47 - h * 1.7);
/** A plain rounded pleat. */
const pleat = (s: number): number => Math.max(0, Math.sin(Math.PI * s ** 0.85)) ** 0.7;

/** Lays rows of cloth, turning the columns round if they would face inwards. */
function lay(out: Builder, rows: Vec3[][], shades: number[][], out_: Vec3): void {
  const r = rows.length >> 1;
  const c = rows[0]!.length >> 1;
  const facing = dot(cross(sub(rows[r]![c + 1]!, rows[r]![c - 1]!), sub(rows[r + 1]![c]!, rows[r - 1]![c]!)), out_);
  if (facing < 0) {
    for (const row of rows) row.reverse();
    for (const row of shades) row.reverse();
  }
  out.skin("copper", rows, { closed: false, shade: (i, j) => shades[i]![j]! });
}

interface Sheet {
  /** The hollows, in order across the cloth; the first and the last are its edges. */
  folds: readonly (readonly Seen[])[];
  /** How far the hollows lie off the body, and how far a ridge stands above them. */
  off: number;
  amp: number;
  /** How strong each fold is against the others: cloth is not evenly gathered. */
  strength?: readonly number[];
  crease?: typeof CREASE;
}

/** A piece of cloth on the body, stretched from fold to fold, with its edges turned down to the body. */
function sheet(out: Builder, full: boolean, { folds, off, amp, strength, crease = CREASE }: Sheet): void {
  // a small drawing needs only every other fold of the busiest pieces
  const used = full || folds.length < 6 ? folds : folds.filter((_, k) => k % 2 === 0 || k === folds.length - 1);
  const curves = used.map((fold) => {
    const points = fold.map(round);
    for (let i = 1; i < points.length; i++) {
      while (points[i]![0] - points[i - 1]![0] > Math.PI) points[i]![0] -= Math.PI * 2;
      while (points[i]![0] - points[i - 1]![0] < -Math.PI) points[i]![0] += Math.PI * 2;
    }
    return points;
  });
  const place = (p: number[]): Vec3 => skin(p[0]!, p[1]!);
  const along = Math.max(full ? 4 : 2, Math.ceil(longest(curves, place) / (full ? 0.75 : 9)));
  const lines = curves.map((curve) => evenly(curve, along, place));
  // neighbouring curves may have been unwound a whole turn apart
  for (let k = 1; k < lines.length; k++) {
    const turn = Math.round((lines[k]![0]![0]! - lines[k - 1]![0]![0]!) / (Math.PI * 2)) * Math.PI * 2;
    for (const p of lines[k]!) p[0]! -= turn;
  }
  const across = full ? crease.slice(0, -1).map(([s]) => s) : [0, 0.3];
  const grid: [number, number, number, number][][] = [];
  for (let k = 0; k + 1 < lines.length; k++) {
    const deep = amp * (strength?.[k] ?? 0.5 + hash(k, folds.length, off));
    for (const s of k + 2 === lines.length ? [...across, 1] : across) {
      grid.push(
        lines[k]!.map((a, i) => {
          const b = lines[k + 1]![i]!;
          const v = i / along;
          const up = creaseAt(s, crease);
          const high = up * (0.45 + 0.55 * Math.sqrt(Math.max(0, Math.sin(Math.PI * v))));
          const t = a[0]! + (b[0]! - a[0]!) * s;
          const h = a[1]! + (b[1]! - a[1]!) * s;
          return [t, h, off + deep * high + (full ? crinkle(t, h) : 0), 1 - 0.3 * (1 - up) ** 2 * Math.min(1, deep / 0.2)];
        }),
      );
    }
  }
  // the edge rolls over and goes down to the body
  const hem = (edge: [number, number, number, number], inner: [number, number, number, number], step: number): [number, number, number, number] => {
    const [p, q] = [skin(edge[0], edge[1]), skin(inner[0], inner[1])];
    const far = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) || 1;
    const go = (step === 1 ? 0.07 : 0.05) / far;
    return [edge[0] + (edge[0] - inner[0]) * go, edge[1] + (edge[1] - inner[1]) * go, step === 1 ? edge[2] - 0.09 : -0.3, step === 1 ? 0.95 : 0.72];
  };
  const last = grid.length - 1;
  for (const row of grid) {
    const [a, b, c, d] = [row[0]!, row[1]!, row[row.length - 2]!, row[row.length - 1]!];
    row.unshift(hem(a, b, 2), hem(a, b, 1));
    row.push(hem(d, c, 1), hem(d, c, 2));
  }
  const edge = (from: number, next: number, step: number): [number, number, number, number][] => grid[from]!.map((p, i) => hem(p, grid[next]![i]!, step));
  const [head1, head2, tail1, tail2] = [edge(0, 1, 1), edge(0, 1, 2), edge(last, last - 1, 1), edge(last, last - 1, 2)];
  grid.unshift(head2, head1);
  grid.push(tail1, tail2);
  const rows = grid.map((row) => row.map(([t, h, o]) => cloth(t, h, o)));
  const shades = grid.map((row) => row.map(([t, h, , shade]) => shade * patina(Math.sin(t) * 5, h, Math.cos(t) * 5)));
  const middle = grid[grid.length >> 1]![grid[0]!.length >> 1]!;
  lay(out, rows, shades, outward(middle[0], middle[1]));
}

/** A round band along a list of points: a rolled edge, a twisted roll of cloth. */
export function band(out: Builder, points: readonly Vec3[], radius: (v: number) => number, segs: number, twist = 0): void {
  let side: Vec3 = [1, 0, 0];
  const rows: Vec3[][] = [];
  const shades: number[][] = [];
  const last = points.length - 1;
  for (let i = 0; i <= last; i++) {
    const along = unit(sub(points[Math.min(last, i + 1)]!, points[Math.max(0, i - 1)]!));
    side = unit(sub(side, scale(along, dot(side, along))));
    const other = cross(along, side);
    const row: Vec3[] = [];
    const tone: number[] = [];
    for (let c = 0; c < segs; c++) {
      const a = (c / segs) * Math.PI * 2;
      const wave = twist ? Math.sin(3 * a + i * 0.55) : 0;
      const r = radius(i / last) * (1 + twist * wave);
      row.push(add(points[i]!, add(scale(side, Math.cos(a) * r), scale(other, Math.sin(a) * r))));
      tone.push((1 + Math.min(0, wave) * twist * 0.8) * 0.98);
    }
    rows.push(row);
    shades.push(tone);
  }
  out.skin("copper", rows, { shade: (r, c) => shades[r]![c]! });
  for (const [row, flip] of [[rows[0]!, true], [rows[last]!, false]] as const) {
    const mid = row.reduce((sum, p) => add(sum, scale(p, 1 / row.length)), [0, 0, 0] as Vec3);
    for (let c = 0; c < segs; c++) {
      const [p, q] = [row[c]!, row[(c + 1) % segs]!];
      if (flip) out.tri("copper", mid, q, p);
      else out.tri("copper", mid, p, q);
    }
  }
}

/** A rolled edge lying on the body along a curve. */
function roll(out: Builder, full: boolean, seen: readonly Seen[], off: number, thick: number, twist = 0): void {
  const points = seen.map(round);
  for (let i = 1; i < points.length; i++) {
    while (points[i]![0] - points[i - 1]![0] > Math.PI) points[i]![0] -= Math.PI * 2;
    while (points[i]![0] - points[i - 1]![0] < -Math.PI) points[i]![0] += Math.PI * 2;
  }
  const place = (p: number[]): Vec3 => skin(p[0]!, p[1]!);
  const count = Math.max(3, Math.ceil(longest([points], place) / (full ? 0.3 : 4)));
  const line = evenly(points, count, place).map((p) => cloth(p[0]!, p[1]!, off));
  band(out, line, (v) => thick * (0.35 + 0.65 * Math.min(1, Math.min(v, 1 - v) * (thick > 0.4 ? 3 : 6))), full ? (twist ? 16 : 8) : 3, full ? twist : 0);
}

// The cloak's front: folds sweeping up from her right hip to her left shoulder.
const FRONT: Sheet = {
  off: 0.46,
  amp: 0.3,
  strength: [1.3, 0.35, 1.45, 0.5, 1.1, 0.25, 1.2, 0.55],
  folds: [
    [["f", -4.5, 61], ["f", -4.3, 63], ["f", -3.4, 65.8], ["f", -1.8, 67.6], ["f", 0.2, 69.7], ["f", 1.6, 70.9], ["f", 2.5, 71.2]],
    [["f", -4.6, 58], ["f", -3.9, 60.5], ["f", -2.8, 63.4], ["f", -1.1, 66.5], ["f", 0.6, 68.8], ["f", 2.5, 70.6]],
    [["f", -4.5, 55.5], ["f", -3.6, 57.4], ["f", -2.4, 60.8], ["f", -0.9, 64.6], ["f", 0.8, 67.8], ["f", 2.45, 69.5]],
    [["f", -4.4, 53.3], ["f", -3.3, 54.6], ["f", -2, 57.8], ["f", -0.6, 61.9], ["f", 0.9, 65.6], ["f", 2.35, 67.8]],
    [["f", -4.4, 51], ["f", -3.2, 52.2], ["f", -2, 54.6], ["f", -0.6, 58.8], ["f", 0.7, 62.8], ["f", 2.15, 65.4]],
    [["f", -4.4, 48.8], ["f", -3, 50.1], ["f", -1.6, 52.8], ["f", -0.1, 57], ["f", 1.05, 60.8], ["f", 2, 62.4]],
    [["f", -4.5, 46.8], ["f", -3, 48], ["f", -1.2, 50.4], ["f", 0.3, 53.8], ["f", 1.2, 57.4], ["f", 1.85, 59]],
    [["f", -4.6, 45.6], ["f", -2.8, 46.9], ["f", -1, 48.8], ["f", 0.6, 51.4], ["f", 1.35, 54], ["f", 1.75, 55.5]],
    [["f", -4.6, 44.8], ["f", -3, 46.2], ["f", -1.5, 47.7], ["f", 0.5, 48.8], ["f", 2.6, 50.1], ["f", 1.55, 51.1]],
  ],
};

// The end of the cloak that falls from her left shoulder, down her left side.
const LEFT: Sheet = {
  off: 0.6,
  strength: [1.3, 0.8, 0.4, 1.2, 0.5, 1.0, 0.35, 0.9],
  amp: 0.27,
  folds: [
    [["f", 2.55, 71], ["f", 2.45, 66], ["f", 2.1, 61], ["f", 1.85, 56], ["f", 1.55, 51.1]],
    [["f", 2.95, 70.6], ["f", 3.05, 66], ["f", 2.65, 60], ["f", 2.55, 55], ["f", 2.5, 51.6]],
    [["f", 3.2, 70.3], ["f", 3.55, 65], ["f", 3.35, 60], ["f", 3.45, 55], ["f", 3.7, 52.2]],
    [["f", 3.4, 70], ["f", 4.0, 65], ["f", 4.15, 60], ["f", 4.3, 55], ["f", 4.85, 52.9]],
    [["w", -0.9, 69.8], ["w", -1.8, 64], ["w", -2, 59], ["w", -2.6, 54], ["w", -2.8, 53.2]],
    [["w", 0.2, 70.2], ["w", -0.3, 64], ["w", -0.6, 58], ["w", -1.2, 52], ["w", -1.1, 48.2]],
    [["w", 1, 70], ["w", 1.2, 64], ["w", 0.9, 58], ["w", 0.9, 53], ["w", 0.8, 49.8]],
    [["w", 1.9, 69.2], ["w", 2.3, 63], ["w", 2.1, 57], ["w", 1.8, 51], ["w", 1.6, 48.2]],
    [["w", 2.6, 68.4], ["w", 3.1, 62], ["w", 3, 56], ["w", 3, 50], ["w", 3.1, 46.8]],
  ],
};

// The folds that hang in loops from her back, round her right side: each is a long line of the drawing, down from the back and up again towards the front.
const LOOPS: Sheet = {
  off: 0.2,
  amp: 0.3,
  strength: [1.25, 0.85, 1.3, 0.8, 1.2, 0.9],
  folds: [
    [["t", 115, 71], ["t", 150, 69.8], ["t", 185, 68.2], ["t", 215, 66.6], ["t", 245, 64.9], ["t", 270, 63.95], ["t", 295, 64.3], ["t", 325, 65.6], ["t", 354, 67.2]],
    [["t", 115, 70.6], ["t", 150, 69], ["t", 185, 66.8], ["t", 215, 64.6], ["t", 245, 62.8], ["t", 270, 62], ["t", 295, 62.4], ["t", 325, 63.8], ["t", 354, 65.8]],
    [["t", 115, 69.8], ["t", 150, 67.4], ["t", 185, 64.6], ["t", 215, 62.3], ["t", 245, 60.9], ["t", 270, 60.4], ["t", 295, 61.1], ["t", 325, 62.8], ["t", 354, 65]],
    [["t", 115, 68.8], ["t", 150, 65.6], ["t", 185, 62.4], ["t", 215, 60.4], ["t", 245, 59.3], ["t", 270, 58.8], ["t", 295, 59.2], ["t", 325, 61.2], ["t", 354, 64.4]],
    [["t", 115, 67.4], ["t", 150, 63.2], ["t", 185, 59.6], ["t", 215, 57.6], ["t", 245, 56.1], ["t", 270, 55.7], ["t", 295, 57.2], ["t", 325, 59.8], ["t", 354, 62]],
    [["t", 115, 66], ["t", 150, 61.6], ["t", 185, 57.4], ["t", 215, 55.2], ["t", 245, 54], ["t", 270, 54.4], ["t", 295, 55.8], ["t", 325, 57.6], ["t", 354, 60]],
    [["t", 115, 65], ["t", 150, 59], ["t", 185, 54.6], ["t", 215, 53.1], ["t", 245, 52.7], ["t", 270, 52.65], ["t", 295, 53], ["t", 325, 54], ["t", 354, 55.8]],
  ],
};

// The fall of the cloak down her back from the left shoulder.
const BACK: Sheet = {
  off: 0.62,
  amp: 0.24,
  folds: [
    [["b", -1.45, 70.4], ["b", -1.75, 64], ["b", -1.75, 59], ["b", -1.9, 55.2]],
    [["b", -2.3, 70.8], ["b", -2.45, 64], ["b", -2.6, 59], ["b", -2.9, 54.3]],
    [["b", -3, 70.6], ["b", -3.2, 65], ["b", -3.7, 59], ["b", -3.95, 53.2]],
    [["b", -3.55, 69.8], ["b", -3.95, 65], ["b", -4.6, 59], ["b", -4.95, 53.9]],
    [["b", -4.05, 68.6], ["b", -4.5, 64], ["b", -5.2, 59], ["b", -5.5, 53]],
  ],
};

// The lower sweep of the cloak, behind and on her right: long folds running aslant from the front down to the back.
const SKIRT: Sheet = {
  off: 0.27,
  amp: 0.24,
  strength: [1.0, 0.75, 1.3, 0.8, 1.1],
  folds: [
    [["t", 155, 53.4], ["t", 180, 53], ["t", 205, 52.3], ["t", 232, 52.4], ["t", 258, 52.6], ["t", 280, 53.2], ["t", 300, 54.2], ["t", 325, 56.4]],
    [["t", 155, 52.2], ["t", 180, 51.1], ["t", 205, 50.3], ["t", 232, 50.1], ["t", 258, 50.2], ["t", 280, 51.2], ["t", 300, 52.9], ["t", 325, 55.4]],
    [["t", 155, 51.2], ["t", 180, 49.8], ["t", 205, 48.8], ["t", 232, 48.5], ["t", 258, 48.8], ["t", 280, 50.2], ["t", 300, 52.4], ["t", 325, 54.6]],
    [["t", 155, 50.4], ["t", 180, 48.9], ["t", 205, 47.7], ["t", 232, 47.4], ["t", 258, 47.7], ["t", 280, 49.3], ["t", 300, 51.4], ["t", 325, 53.6]],
    [["t", 155, 50], ["t", 180, 48.2], ["t", 205, 47], ["t", 232, 46.4], ["t", 258, 46.5], ["t", 280, 47.7], ["t", 300, 50], ["t", 325, 52.2]],
    [["t", 155, 49.6], ["t", 180, 47.8], ["t", 205, 46.6], ["t", 232, 45.6], ["t", 258, 45.4], ["t", 280, 46.2], ["t", 300, 47], ["t", 325, 48.9]],
  ],
};

// The dress's neckline, falling in curves from her right shoulder.
const NECK: Sheet = {
  off: 0.1,
  amp: 0.12,
  crease: SWAG,
  folds: [
    [["f", -1.5, 71.8], ["f", -0.8, 71.1], ["f", 0.4, 70.8], ["f", 1.5, 71.2], ["f", 2.1, 71.7]],
    [["f", -2.5, 71.3], ["f", -1.5, 70.2], ["f", -0.2, 69.8], ["f", 0.8, 70.1], ["f", 1.6, 70.9]],
    [["f", -3.3, 70.6], ["f", -2.4, 69.2], ["f", -1.1, 68.5], ["f", -0.2, 68.8], ["f", 0.5, 69.6]],
    [["f", -3.9, 69.6], ["f", -3, 68], ["f", -2.1, 67.1], ["f", -1.2, 67.3], ["f", -0.6, 68]],
  ],
};

/** Where the hem of the dress lies, round the body: it lifts over the left foot and over the raised right heel. */
function hemAt(t: number): number {
  const near = (middle: number, wide: number): number => Math.exp(-((Math.atan2(Math.sin(t - middle), Math.cos(t - middle)) / wide) ** 4));
  return 43.5 + 1.15 * near(0.34, 0.17) + 1.75 * near(-2.55, 0.34);
}

/** The long dress under the cloak: upright pleats from the shoulders to the feet, deepest near the ground. */
function dress(out: Builder, full: boolean): void {
  const count = full ? 38 : 7;
  const widths = Array.from({ length: count }, (_, k) => 0.65 + 0.7 * hash(k, 3));
  const whole = widths.reduce((a, b) => a + b, 0);
  const across = full ? [0, 0.08, 0.24, 0.5, 0.76, 0.92] : [0, 0.5];
  const columns: { t: number; k: number; s: number; wide: number }[] = [];
  let from = 0;
  widths.forEach((w, k) => {
    const wide = (w / whole) * Math.PI * 2;
    for (const s of across) columns.push({ t: from + wide * s, k, s, wide });
    from += wide;
  });
  const steps = full ? 46 : 4;
  const depth = (h: number): number => (h < 55 ? 0.62 - 0.25 * clamp((h - 44) / 11) : h < 68 ? 0.37 - 0.12 * clamp((h - 55) / 13) : 0.25 - 0.21 * clamp((h - 68) / 3.6));
  const points: [number, number, number, number][][] = [];
  for (let r = 0; r <= steps; r++) {
    points.push(
      columns.map(({ t, k, s, wide }) => {
        const low = hemAt(t);
        const h = low + (72.2 - low) * (r / steps);
        const sway = wide * 0.45 * Math.sin(h * (0.17 + 0.12 * hash(k, 5)) + k * 2.1);
        const deep = depth(h) * (0.6 + 0.8 * hash(k, 7));
        const high = pleat(s);
        return [t + sway, h, deep * (high - 0.7) + (full ? crinkle(t + sway, h) : 0), 1 - 0.3 * (1 - high) ** 2 * Math.min(1, deep / 0.3)];
      }),
    );
  }
  const rows = points.map((row) => row.map(([t, h, o]) => cloth(t, h, o)));
  // the hem has a thickness: it turns in under itself
  const inside = points[0]!.map(([t, h]) => cloth(t, h + 0.05, -0.55));
  rows.unshift(inside);
  const shades = points.map((row) => row.map(([t, h, , shade]) => shade * patina(Math.sin(t) * 5, h, Math.cos(t) * 5)));
  shades.unshift(shades[0]!.map(() => 0.55));
  out.skin("copper", rows, { shade: (r, c) => shades[r]![c]! });
  const [cx, cz] = section(45);
  const mid = at(cx, 47.2, cz);
  for (let c = 0; c < inside.length; c++) out.tri("copper", mid, inside[(c + 1) % inside.length]!, inside[c]!, 0.5);
}

export function robe(out: Builder, full: boolean): void {
  dress(out, full);
  for (const piece of [FRONT, LEFT, LOOPS, BACK, SKIRT, NECK]) sheet(out, full, piece);
  // the roll of cloth across her chest and over the left shoulder
  roll(out, full, [["f", -4.6, 60.6], ["f", -4.35, 63], ["f", -3.4, 65.9], ["f", -1.8, 67.7], ["f", 0.2, 69.8], ["f", 1.6, 71], ["f", 2.6, 71.25], ["b", -2.7, 71.1], ["b", -1.6, 70.3]], 0.56, 0.36, 0.2);
  if (!full) return;
  // the rolled edges of the cloak
  roll(out, full, FRONT.folds[FRONT.folds.length - 1]!, 0.43, 0.15);
  roll(out, full, LEFT.folds[0]!, 0.58, 0.16);
  roll(out, full, LEFT.folds.map((fold) => fold[fold.length - 1]!), 0.55, 0.14);
  roll(out, full, BACK.folds.map((fold) => fold[fold.length - 1]!), 0.63, 0.14);
  roll(out, full, BACK.folds[0]!, 0.65, 0.15);
  roll(out, full, SKIRT.folds[SKIRT.folds.length - 1]!, 0.27, 0.14);
  roll(out, full, LOOPS.folds[0]!, 0.3, 0.5, 0.24);
  roll(out, full, LOOPS.folds[1]!, 0.3, 0.2, 0.2);
}

/** A sleeve: cloth round an arm, hanging in a bag underneath, its folds swooping across it, with a rolled edge at its mouth and the cloth turned in to the arm. */
function armSleeve(out: Builder, full: boolean, axis: readonly (readonly [number, number, number])[], radius: readonly (readonly [number])[], inner: number, folds: readonly number[], sag: number): void {
  const segs = full ? 64 : 7;
  const marks: [number, number][] = [];
  const loops = full ? folds.length - 1 : 1;
  for (let k = 0; k < loops; k++) {
    const [from, to] = full ? [folds[k]!, folds[k + 1]!] : [0, 1];
    for (const s of full ? ACROSS : [0, 0.3]) marks.push([from + (to - from) * s, creaseAt(s)]);
  }
  marks.push([1, 0.4]);
  const place = (p: number[]): Vec3 => at(p[0]!, p[1]!, p[2]!);
  const frame = (w: number): { middle: Vec3; side: Vec3; down: Vec3 } => {
    const middle = place(spline(axis, w));
    const along = unit(sub(place(spline(axis, Math.min(1, w + 0.02))), place(spline(axis, Math.max(0, w - 0.02)))));
    const down = unit(sub([0, -1, 0], scale(along, -along[1])));
    return { middle, side: unit(cross(down, along)), down };
  };
  const ring = (w: number, a: number, extra: number, size = 1): Vec3 => {
    const { middle, side, down } = frame(clamp(w));
    const low = Math.max(0, Math.sin(a));
    const r = spline(radius, clamp(w))[0]! * size * (1 + sag * low ** 3 * Math.sin(Math.PI * clamp(w * 0.9))) + extra;
    return add(middle, add(scale(side, Math.cos(a) * r), scale(down, Math.sin(a) * r)));
  };
  const rows: Vec3[][] = [];
  const shades: number[][] = [];
  for (const [w, high] of marks) {
    const row: Vec3[] = [];
    const tone: number[] = [];
    for (let c = 0; c < segs; c++) {
      const a = (c / segs) * Math.PI * 2;
      // the folds droop underneath, run aslant and wander
      const droop = 0.3 * Math.max(0, Math.sin(a)) ** 2 + 0.11 * Math.sin(a + 0.6) + 0.035 * Math.sin(3 * a + w * 11);
      const v = w + droop * Math.sin(Math.PI * w);
      // one side of the sleeve is pulled smooth, the other deeply creased
      const deep = 0.1 + 0.14 * (0.5 + 0.5 * Math.sin(a + w * 4));
      row.push(ring(v, a, deep * (high - 0.55)));
      tone.push((1 - 0.3 * (1 - high) ** 2) * 0.99);
    }
    rows.push(row);
    shades.push(tone);
  }
  const mouth = Array.from({ length: segs }, (_, c) => ring(1, (c / segs) * Math.PI * 2, -0.02));
  rows.push(mouth);
  shades.push(mouth.map(() => 0.95));
  const turnedIn = full ? ([[0.97, 0.86, 0.62], [0.86, inner, 0.55]] as const) : [];
  for (const [w, size, shade] of turnedIn) {
    rows.push(Array.from({ length: segs }, (_, c) => ring(w, (c / segs) * Math.PI * 2, 0, size)));
    shades.push(mouth.map(() => shade));
  }
  // columns go round the arm: seen from outside the cloth must face out
  const probe = dot(cross(sub(rows[2]![1]!, rows[2]![0]!), sub(rows[3]![0]!, rows[1]![0]!)), sub(rows[2]![0]!, frame(marks[2]![0]).middle));
  if (probe < 0) {
    for (const row of rows) row.reverse();
    for (const row of shades) row.reverse();
  }
  out.skin("copper", rows, { shade: (i, j) => shades[i]![j]! });
  if (!full) return;
  const lip = Array.from({ length: segs + 1 }, (_, c) => ring(1, (c / segs) * Math.PI * 2, 0.02));
  band(out, lip, () => 0.14, 8);
}

/** The cloth hanging from her left forearm, under the tablet: one fold inside another. */
function pouch(out: Builder, full: boolean): void {
  const folds = 5;
  // each hollow hangs from the wrist side (front) down and round to the back, where it is tucked into the cloak
  const curve = (k: number): [number, number, number][] => {
    const f = k === 0 ? -0.12 : (k + 0.32 * Math.sin(k * 2.7)) / folds;
    const bulge = 6.1 + 0.45 * Math.sin(Math.PI * f) - 0.8 * f * f;
    return [
      [5.5 - 0.5 * f, 63.4 - 1.6 * f, 0.1 - 0.9 * f],
      [bulge - 0.15, 62.8 - 2.6 * f, -0.8 - 0.3 * f],
      [bulge - 0.05, 62.7 - 3.1 * f, -1.8],
      [bulge - 0.6, 63.7 - 3.5 * f, -2.6],
      [3.3 - 0.2 * f, 65.3 - 3.8 * f, -2.2 + 0.4 * f],
    ];
  };
  const along = full ? 24 : 3;
  const across = full ? ACROSS : [0, 0.3];
  const lines = Array.from({ length: folds + 1 }, (_, k) => evenly(curve(k), along, (p) => at(p[0]!, p[1]!, p[2]!)));
  const grid: [number, number, number, number][][] = [];
  for (let k = 0; k < folds; k++)
    for (const s of k + 1 === folds ? [...across, 1] : across)
      grid.push(
        lines[k]!.map((a, i) => {
          const b = lines[k + 1]![i]!;
          const swell = Math.sqrt(Math.max(0, Math.sin((Math.PI * i) / along)));
          const high = creaseAt(s) * swell;
          const p = a.map((v, j) => v + (b[j]! - v) * s) as Vec3;
          return [p[0] + 0.3 * (0.35 + hash(k, 11)) * (high - 0.4 * swell), p[1] + 0.05 * high, p[2] + 0.12 * swell * Math.sin(i * 0.5 + k * 2), 1 - 0.3 * (1 - creaseAt(s)) ** 2];
        }),
      );
  // every edge rolls over and goes in towards the middle of the body, so no flat face shows
  const tuck = ([x, h, z, shade]: [number, number, number, number], share: number, drop: number): [number, number, number, number] => {
    const [cx, cz] = section(h);
    return [cx + (x - cx) * share, h - drop, cz + (z - cz) * share, shade * (0.4 + 0.6 * share)];
  };
  for (const row of grid) {
    const [first, last] = [row[0]!, row[row.length - 1]!];
    row.unshift(tuck(first, 0.5, 0), tuck(first, 0.93, 0));
    row.push(tuck(last, 0.93, 0), tuck(last, 0.5, 0));
  }
  const [top, bottom] = [grid[0]!, grid[grid.length - 1]!];
  grid.unshift(top.map((p) => tuck(p, 0.5, 0.3)), top.map((p) => tuck(p, 0.93, -0.06)));
  grid.push(bottom.map((p) => tuck(p, 0.93, 0.06)), bottom.map((p) => tuck(p, 0.5, -0.2)));
  const rows = grid.map((row) => row.map(([x, h, z]) => at(x, h, z)));
  const shades = grid.map((row) => row.map(([x, h, z, shade]) => shade * patina(x, h, z)));
  lay(out, rows, shades, [1, 0, 0]);
}

export function sleeves(out: Builder, full: boolean): void {
  // the raised right arm's sleeve, fallen back to the elbow
  armSleeve(out, full, [[-2.3, 69.2, 0.5], [-3.3, 71.6, 1.4], [-3.9, 73.8, 2.6], [-4.17, 75.6, 3.4]], [[1.5], [1.75], [1.55], [1.36]], 0.7, [0, 0.13, 0.33, 0.46, 0.68, 0.82, 1], 0.45);
  // and the left upper arm's, down to the elbow
  armSleeve(out, full, [[2.4, 70.2, -0.1], [3.7, 67.6, -0.9], [4.7, 65, -1.5], [5.45, 63.1, -1.55]], [[1.0], [1.3], [1.38], [1.15]], 0.68, [0, 0.22, 0.4, 0.66, 0.82, 1], 0.2);
  pouch(out, full);
}
