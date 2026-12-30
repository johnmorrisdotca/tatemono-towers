import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";
import { add, cross, scale, sub, unit } from "../vec.ts";

type Stone = [number, number, number, number, number, number, number];
type Point = [number, number];
type Vertex = { p: Vec3; n: Vec3; shade: number };

// Stone number, centre, length, breadth, bearing of the long edge and top above the turf.
const sarsens: Stone[] = [
  [3, -9.3, 11.8, 2.28, 1.36, 41, 4.1],
  [10, -14.6, -7.3, 2.6, 1.1, 118, 4.1],
  [11, -14.5, -10.7, 1.32, 0.86, 127, 2.15],
  [16, 1, -16.9, 2.6, 1.64, 175, 4.1],
  [23, 13.9, -1.4, 2.36, 0.78, 97, 4.1],
  [27, 8.9, 9.8, 2.23, 1.14, 143, 4.1],
  [28, 6.3, 11.8, 2.51, 1.33, 151, 4.1],
  [56, 0.4, -9.5, 2.36, 1.37, 168, 7.04],
  [60, 6, 3.6, 2.37, 1.39, 96, 5.05],
];

// The Altar Stone lies under the broken half of the great trilithon and its lintel.
const fallen: Stone[] = [
  [80, -0.9, -4.2, 4.1, 0.9, 10, 0.27],
  [55.1, -2.3, -9.6, 4.1, 2.6, 100, 0.96],
  [55.2, -1.9, -5.8, 3.9, 2.2, 80, 0.91],
  [156, 0.4, -4.8, 4.7, 1.5, 63, 0.86],
  [59.1, 4.5, 0.5, 4.2, 2.5, 176, 0.98],
  [59.2, 1.5, 0.7, 2.2, 0.8, 114, 0.76],
  [59.3, 0.1, 0.6, 1.9, 0.8, 97, 0.64],
  [160.1, 1.8, 2.6, 1.25, 1.08, 1, 0.78],
  [160.2, -0.1, 3, 1.47, 1.08, 92, 0.74],
  [160.3, -2.5, 2.3, 1.4, 1.1, 14, 0.67],
  [8, -19.3, -1.5, 2.2, 2, 148, 0.58],
  [9.1, -17.4, -4.7, 2.15, 1.56, 111, 0.63],
  [9.2, -19.6, -5.2, 2.08, 1.54, 12, 0.59],
  [12, -12.4, -13.9, 5.2, 2.3, 26, 0.76],
  [14, -5, -13.7, 4.5, 2.38, 126, 0.81],
  [15, -2, -13.4, 2, 1.5, 117, 0.58],
  [19, 11.5, -14.9, 2.9, 2.3, 77, 0.92],
  [120, 12.85, -13.56, 1.85, 0.98, 137, 0.58],
  [25, 14.4, 3.7, 4.32, 1.91, 138, 0.85],
  [26, 10.8, 7.4, 2.04, 1.6, 131, 0.65],
  [127, 10.25, 9.03, 2.62, 1.09, 43, 0.64],
];

const bluestones: Stone[] = [
  [31, -3.2, 10.1, 1.2, 0.59, 175, 1.53],
  [32, -7.7, 8, 1.9, 0.8, 131, 0.52],
  [150, -7, 9.2, 2.34, 0.46, 87, 0.51],
  [32.3, -11.25, 5.93, 0.76, 0.34, 58, 1.13],
  [32.4, -11.88, 5.11, 0.48, 0.39, 156, 1.34],
  [32.5, -12.37, 4.3, 0.62, 0.52, 31, 1.56],
  [33, -12.84, 3.22, 0.54, 0.34, 67, 1.12],
  [33.5, -13.88, -2.16, 1.02, 0.31, 166, 1.15],
  [33.6, -13.27, -3.31, 0.75, 0.34, 105, 1.29],
  [34, -13, -4.3, 0.9, 0.8, 67, 1.84],
  [35.1, -12.56, -5.8, 0.53, 0.35, 12, 0.5],
  [35.2, -15.95, -6.65, 0.71, 0.38, 73, 0.5],
  [36, -9.45, -11.07, 1.64, 0.55, 52, 0.54],
  [37, -7.8, -10.6, 1.3, 0.56, 153, 1.24],
  [38, -5.08, -11.56, 1.52, 0.47, 177, 0.56],
  [39, -4.03, -11.43, 1.12, 0.68, 160, 0.62],
  [40, -3.32, -12.34, 1.35, 0.63, 97, 0.58],
  [40.3, 0.54, -13.19, 0.62, 0.31, 3, 1.08],
  [40.7, 4.15, -12.41, 0.51, 0.4, 82, 1.19],
  [41, 5.1, -12.7, 2.2, 0.7, 77, 0.62],
  [41.4, 8.44, -7.65, 0.5, 0.2, 67, 1.04],
  [42, 9.74, -3.98, 1.67, 0.86, 39, 0.65],
  [42.3, 10.07, -1.38, 0.67, 0.39, 103, 1.35],
  [43, 10.28, 0.12, 1.23, 0.46, 24, 0.51],
  [44, 7.21, -0.35, 1.31, 0.43, 86, 0.53],
  [45, 9.7, 3.4, 2, 0.7, 28, 0.64],
  [46, 4.2, 8.9, 0.8, 0.6, 161, 1.47],
  [47, 2.8, 9.8, 0.8, 0.8, 131, 1.77],
  [48, 0.9, 9.4, 1.16, 0.75, 173, 0.53],
  [49, -0.5, 10.2, 0.88, 0.54, 139, 1.48],
  [61, -6.68, 3.82, 0.74, 0.47, 91, 1.86],
  [61.1, -6.61, 1.16, 0.31, 0.23, 11, 1.02],
  [62, -7.1, -0.66, 0.71, 0.53, 80, 2.03],
  [63, -6.96, -2.31, 0.82, 0.45, 104, 1.89],
  [64, -5.73, -5.47, 0.46, 0.35, 18, 1.46],
  [65, -4.31, -6.44, 0.83, 0.36, 158, 1.61],
  [67, 0.44, -6.53, 2.43, 0.88, 41, 2.2],
  [68, 1.06, -7.26, 0.74, 0.6, 42, 1.31],
  [69, 3.48, -5.32, 0.76, 0.55, 58, 2.06],
  [70, 4.39, -3.93, 0.73, 0.42, 65, 1.74],
  [70.1, 4.65, -2.13, 0.46, 0.28, 143, 1.1],
  [70.2, 4.57, -0.71, 0.4, 0.36, 72, 1.22],
  [72, 4.65, 2.9, 1.04, 0.59, 111, 0.54],
];

const { sin, cos, PI, abs, min, max } = Math;

function grain(seed: number): number {
  const a = sin(seed * 13.791) * 43758.5453;
  return a - Math.floor(a);
}

function outline(nx: number, nz: number, corners: number, rx: number, rz: number): Point[] {
  const points: Point[] = [];
  for (const sign of [1, -1]) {
    for (let i = 0; i < nx; i++) points.push([sign * (1 - rx) * (2 * i / nx - 1), sign]);
    for (let i = 0; i < corners; i++) {
      const a = PI * i / (2 * corners);
      points.push([sign * (1 - rx + rx * sin(a)), sign * (1 - rz + rz * cos(a))]);
    }
    for (let i = 0; i < nz; i++) points.push([sign, sign * (1 - rz) * (1 - 2 * i / nz)]);
    for (let i = 0; i < corners; i++) {
      const a = PI * i / (2 * corners);
      points.push([sign * (1 - rx + rx * cos(a)), -sign * (1 - rz + rz * sin(a))]);
    }
  }
  return points;
}

// Insets of the left and right edges, in metres, up the broad faces.
const edges: Record<number, Point[]> = {
  1: [[0, 0], [0.04, 0.09], [0.02, 0.17], [0.03, 0.13], [0.1, 0.08], [0.16, 0.01]],
  2: [[0.02, 0.09], [0.04, 0.03], [0.14, 0], [0.22, 0.1], [0.28, 0.15], [0.38, 0.24]],
  3: [[0, 0.03], [0.02, 0.08], [0.09, 0.26], [0.16, 0.07], [0.27, 0.02], [0.35, 0.2]],
  16: [[0, 0], [0.08, 0.04], [0.16, 0.02], [0.23, 0.08], [0.31, 0.18], [0.46, 0.31]],
  21: [[0.03, 0.12], [0, 0.04], [0.09, 0.02], [0.17, 0.04], [0.23, 0.19], [0.41, 0.22]],
  22: [[0.06, 0], [0.03, 0.02], [0.02, -0.06], [-0.05, 0.04], [0.08, 0.22], [0.17, 0.46]],
  27: [[0.07, 0], [0.16, -0.1], [0.23, -0.04], [0.15, 0.02], [-0.06, 0.07], [0.02, 0.19]],
  28: [[0, 0], [0.06, 0.07], [0.13, 0.09], [0.17, 0.08], [-0.04, 0.03], [0.05, 0.07]],
  29: [[0, 0.06], [0.06, 0.02], [0.11, 0], [0.12, 0.06], [0.21, 0.16], [0.32, 0.34]],
  30: [[0.05, -0.04], [0.08, 0.04], [0.09, 0.12], [0.14, 0.18], [0.19, 0.22], [0.23, 0.24]],
  53: [[0, 0.05], [0.01, 0.11], [0.04, 0.09], [0, 0.03], [0.06, 0.13], [0.18, 0.22]],
  54: [[0.09, 0], [0.14, 0.02], [0.1, 0.06], [0.08, 0.04], [0.12, 0.07], [0.26, 0.17]],
  56: [[0, 0], [0.04, 0.02], [0.03, 0.06], [0.04, 0.09], [0.11, 0.14], [0.19, 0.23]],
  57: [[0.13, 0], [0.04, 0.02], [0.03, 0.01], [0.1, -0.02], [0.12, 0.02], [0.22, 0.21]],
  58: [[0, 0.14], [0.01, 0.19], [0.05, 0.08], [0.01, -0.04], [0.02, 0], [0.19, 0.28]],
};

// The high overhangs on 27 and 28, and the cavities facing the avenue.
function hollow(id: number, u: number, v: number, t: number): number {
  const scoop = (x: number, y: number, w: number, h: number) =>
    Math.exp(-(((u - x) / w) ** 2 + ((t - y) / h) ** 2));
  switch (id) {
    case 27: return 0.32 * scoop(-0.92, 0.53, 0.61, 0.17) + max(0, -v) * 0.36 * scoop(-0.12, 0.46, 0.92, 0.22);
    case 28: return max(0, -v) * (0.51 * scoop(-0.29, 0.53, 1, 0.22) + 0.24 * scoop(0.45, 0.42, 0.5, 0.25));
    case 3: return 0.31 * scoop(0.91, 0.4, 0.55, 0.18) + max(v, 0) * 0.41 * scoop(-0.23, 0.61, 0.33, 0.23);
    case 2: return max(v, 0) * (0.51 * scoop(-0.24, 0.63, 0.24, 0.1) + 0.31 * scoop(0.51, 0.55, 0.32, 0.22));
    case 1: return max(v, 0) * (0.38 * scoop(-0.54, 0.49, 0.27, 0.09) + 0.15 * scoop(-0.2, 0.2, 0.48, 0.17));
    case 16: return 0.19 * scoop(0.63, 0.18, 0.42, 0.27);
    case 29: return 0.17 * scoop(-0.82, 0.74, 0.36, 0.25);
    case 51: return 0.26 * scoop(0.74, 0.81, 0.44, 0.21);
    case 53: return 0.23 * scoop(0.58, 0.47, 0.34, 0.18);
    case 54: return 0.22 * scoop(0.84, 0.23, 0.47, 0.2);
    case 57: return 0.24 * scoop(-0.82, 0.26, 0.34, 0.17);
    case 58: return max(0, -v) * 0.3 * scoop(-0.41, 0.37, 0.46, 0.25);
    case 60: return 0.24 * scoop(0.9, 0.76, 0.53, 0.17);
    case 14: return 0.36 * scoop(0.91, 0.5, 0.66, 1);
    default: return 0;
  }
}

function stone(out: Builder, full: boolean, row: Stone, bottom = 0, bend = 0): void {
  const [id, x, z, length, depth, angle, top] = row;
  const blue = (id >= 31 && id < 50) || (id >= 61 && id < 73) || id === 150;
  const knob = id > 200;
  const lintel = bottom > 0 && !knob;
  const low = top <= 1;
  const small = blue || knob;
  const profile = edges[id];
  const joint = lintel && bend !== 0;
  const paired = id >= 51 && id <= 58 && !low && id !== 56;
  const h = top - bottom;
  const seed = id * 31.27;
  const a = angle * PI / 180;
  const c = cos(a), s = sin(a);
  const rough = blue ? 1.35 : lintel ? 0.67 : low ? 1.23 : 1;
  const radius = (0.14 + 0.19 * grain(seed)) * rough;
  const rx = knob ? 0.82 : joint ? 0.05 : min(0.54, radius * 2 / length);
  const rz = knob ? 0.85 : joint ? 0.17 : min(0.66, radius * 2 / depth);
  const plan = full
    ? outline(knob ? 2 : blue ? 4 : lintel ? 14 : low ? 9 : 11, small ? 2 : lintel || low ? 4 : 6, small ? 1 : 2, rx, rz)
    : small || low ? [[-1, 0.86], [0.83, 1], [1, -0.85], [-0.88, -1]] as Point[] : outline(1, 1, 1, rx, rz);
  const levels = full ? (small || low ? 8 : lintel ? 9 : 21) : low || small || lintel ? 1 : 2;
  const rings = full ? (small ? 1 : low || lintel ? 4 : 3) : 0;
  const lean = (grain(seed + 1) - 0.5) * min(depth * 0.32, h * 0.091);
  const tilt = (grain(seed + 2) - 0.5) * min(length * 0.27, paired ? 0.06 : h * 0.087);
  const taper = knob ? 0.56 : lintel || low ? 0 : profile || paired ? 0.035 : 0.045 + grain(seed + 3) * 0.11;
  const tint = grain(seed + 4);
  const base: MaterialName = blue ? "sthBlue" : id === 80 ? "sthSand" : tint < 0.24 ? "sthBuff" : tint > 0.76 ? "sthGrey" : "sthSarsen";
  const width = plan.length;
  const rows: Vertex[][] = [];
  const pock = 1.72 * grain(seed + 5) - 0.86;
  const scar = 0.18 + 0.64 * grain(seed + 6);
  const lip = min(0.16, h * 0.16, depth * 0.21);
  const brokenEnd = id === 55.1 ? 1 : id === 55.2 ? -1 : 0;
  const slope = grain(seed + 7) - 0.5;

  function vertex(u: number, v: number, t: number, key: number): Vertex {
    const edge = max(abs(u), abs(v));
    const grit = grain(key) - 0.5;
    const wave = sin(4 * u + 2 * v + seed + t * 5) * cos(2 * v - 3 * t + seed);
    const pit = Math.exp(-(((u - pock + 0.13 * sin(10 * t)) / 0.21) ** 2 + ((t - scar) / 0.122) ** 2));
    const dent = hollow(id, u, v, t) + (full ? 0.105 * pit : 0);
    const rim = (low ? 0.23 : lintel ? 0.14 : 0.084) * t ** (low ? 4 : lintel ? 7 : 22)
      + (lintel || low ? 0.13 * (1 - t) ** 7 : 0);
    const fluting = sin(13 * u + seed + 1.4 * sin(4 * t) + 2 * v);
    const texture = rough * (0.041 * wave + 0.032 * sin(seed + u * 5 - v * 3 + t * 2) + 0.026 * grit);
    let left = 0, right = 0;
    if (profile) {
      const at = t * (profile.length - 1);
      const i = min(profile.length - 2, Math.floor(at));
      const lo = profile[i]!, hi = profile[i + 1]!;
      left = lo[0] + (hi[0] - lo[0]) * (at - i);
      right = lo[1] + (hi[1] - lo[1]) * (at - i);
    }
    const end = brokenEnd * u;
    const fracture = brokenEnd * max(0, end) ** 4 * (0.075 * sin(6 * v) - 0.09 * v);
    const wear = joint ? 0.007 * wave : (texture - dent * abs(u) ** 4) * (paired ? 0.45 : 1);
    const along = u * (length * 0.5 * (1 - taper * t + wear) - rim * (joint ? 0.16 : min(0.84, length * 0.36)))
      + (left * (1 - u) - right * (1 + u)) * 0.5 + t * tilt + fracture;
    const flank = low ? 0.13 * sin(3.6 * u + seed) + 0.23 * u * slope - 0.19 * max(0, -end) ** 3
      : 0.04 * fluting + 0.035 * sin(7 * u + seed + t);
    const across = v * depth * 0.5 * (1 - taper * t + texture - dent - rim + flank) + t * lean;
    const bow = bend * along * along;
    const localX = along * (1 - 2 * bend * across);
    const localZ = across + bow;
    const crown = lip * edge * (0.52 + 0.22 * wave + 0.24 * grit + 0.14 * u);
    const fall = low ? h * (0.31 * abs(slope) * (1 + Math.sign(slope) * u) + 0.11 * v * v)
      : lintel ? 0.045 * (1 + slope * u + 0.46 * wave) : 0;
    const jitter = full ? min(t, 1 - t, 1 / levels) * 0.48 * grit : 0;
    const y = min(top, bottom + (h - fall) * (t + jitter) - crown * t ** 5);
    const p: Vec3 = [x + c * localX - s * localZ, y, z + s * localX + c * localZ];
    const foot = bottom === 0 ? 0.42 * Math.exp(-y * 2.8) : 0.25 * (1 - t) ** 4;
    const seat = paired || (id <= 7 && id !== 3) || id === 21 || id === 22 || id === 29 || id === 30;
    const shade = max(0.32, 0.965 + 0.077 * wave + 0.16 * grit + 0.055 * fluting
      - foot - dent * 0.86 - 0.14 * pit - (seat ? 0.19 * t ** 10 : 0));
    return { p, n: [0, 1, 0], shade };
  }

  for (let j = 0; j <= levels + rings; j++) {
    const t = j >= levels ? 1 : !full && j === 1 ? 0.54 : j / levels;
    const r = j <= levels ? 1 : 1 - (j - levels) / (rings + 1);
    rows.push(plan.map(([u, v], i) => vertex(u * r, v * r, t, seed + j * 79 + i)));
  }
  const summit = vertex(0, 0, 1, seed);
  const sole = vertex(0, 0, 0, seed);
  const last = rows.length - 1;
  if (full) {
    for (const [j, ring] of rows.entries()) {
      for (const [i, pt] of ring.entries()) {
        const tangent = sub(ring[(i + 1) % width]!.p, ring[(i + width - 1) % width]!.p);
        const up = sub(rows[j + 1]?.[i]?.p ?? summit.p, rows[max(0, j - 1)]![i]!.p);
        pt.n = unit(cross(tangent, up));
      }
    }
  }

  const colonies = knob ? 0 : blue ? 14 : low ? 64 : lintel ? 104 : 222;
  const faces = width * (2 * last + 1);
  let index = 0;
  function face(b: Vertex, d: Vertex, e: Vertex): void {
    const key = seed + 7.19 * ++index;
    const [px, py, pz] = b.p;
    const stain = sin(px * 3.6 + pz * 2.6 + py * 1.3) + cos(6.3 * pz - 4.1 * px + sin(4 * py))
      + 0.54 * sin(2.3 * py + seed) + 0.48 * (grain(key) - 0.5);
    const material = blue || id === 80 ? base : stain > 1.63 ? "sthOlive" : stain < -1.68 ? "sthBuff" : base;
    const group = out.group(material);
    const start = group.shades.length;
    const ab = sub(d.p, b.p), ac = sub(e.p, b.p);
    const normal = unit(cross(ab, ac));
    for (const pt of [b, d, e]) {
      group.positions.push(...pt.p);
      group.normals.push(...unit(add(pt.n, scale(normal, 0.23))));
      group.shades.push(pt.shade * (0.93 + 0.11 * grain(key + 8)));
    }
    group.indices.push(start, start + 1, start + 2);
    if (py < 0.12 || Math.floor(index * colonies / faces) === Math.floor((index - 1) * colonies / faces)) return;
    const colour = grain(key + 2);
    const crust = colour < 0.28 ? "sthChalk" : stain > 0.48 ? "sthCrust" : colour < 0.82 ? "sthOlive" : "sthBuff";
    const size = 0.084 + grain(key + 3) * 0.196;
    const centre = add(add(b.p, scale(normal, 0.0015)), add(scale(ab, 0.28 + 0.06 * grain(key + 4)), scale(ac, 0.3)));
    const at = (i: number, j: number): Vec3 => add(centre, add(scale(ab, i * size), scale(ac, j * size)));
    const left = at(-0.94, 0.18), right = at(0.87, -0.22);
    out.quad(crust, left, at(-0.43, -0.71), at(0.24 + colour * 0.46, -0.86), right, b.shade);
    out.quad(crust, right, at(0.28, 0.52 + colour * 0.31), at(-0.61, 0.83), left, e.shade);
    out.tri(colour < 0.5 ? "sthChalk" : "sthCrust", at(-0.63, 1.04), at(-0.18, 0.91), at(-0.45, 1.34), d.shade);
  }

  for (let i = 0; i < width; i++) {
    const k = (i + 1) % width;
    const first = rows[0]!;
    if (full || bottom > 0) out.tri(base, sole.p, first[k]!.p, first[i]!.p, 0.55);
    const upper = rows[last]!;
    if (full) face(summit, upper[i]!, upper[k]!);
    else out.tri(base, summit.p, upper[i]!.p, upper[k]!.p);
    for (let j = 0; j < last; j++) {
      const below = rows[j]!, above = rows[j + 1]!;
      const b = below[i]!, d = below[k]!, e = above[k]!, f = above[i]!;
      if (full) {
        if ((i + j) % 2) {
          face(b, d, e);
          face(b, e, f);
        } else {
          face(b, d, f);
          face(d, e, f);
        }
      } else out.quad(base, b.p, d.p, e.p, f.p, 0.89 + grain(seed + i) * 0.1);
    }
  }
  if (id === 56 || id === 60 || id === 16 || id === 3 || id === 23 || id === 10) {
    const [tx, , tz] = summit.p;
    stone(out, full, [200 + id, tx, tz, id === 56 ? 0.55 : 0.43, 0.4, angle, id === 56 ? 7.3 : top + 0.16], top - 0.13);
  }
}

function turf(out: Builder, full: boolean, stones: Stone[]): void {
  const count = full ? 120 : 40;
  const boundary = Array.from({ length: count }, (_, i): Point => {
    const angle = 2 * PI * i / count;
    return [26 * sin(angle), 26 * cos(angle)];
  });
  out.prism("sthGrass", boundary, 0, 0.05, { top: full ? false : "sthGrass" });
  if (!full) return;
  const feet = stones.map(([, x, z, length, depth, angle]) => {
    const a = angle * PI / 180;
    return { x, z, c: cos(a), s: sin(a), half: length / 2, side: depth / 2 };
  });
  const grass = out.group("sthGrass");
  const centre = grass.shades.length;
  grass.positions.push(0, 0.05, 0);
  grass.normals.push(0, 1, 0);
  grass.shades.push(0.82);
  for (let j = 1; j <= 40; j++) {
    const start = grass.shades.length;
    for (const [i, [bx, bz]] of boundary.entries()) {
      const r = (j === 40 ? j : j + 0.5 * grain(start + i)) / 40;
      const x = bx * r, z = bz * r;
      let nearest = 4;
      for (const foot of feet) {
        const dx = x - foot.x, dz = z - foot.z;
        if (abs(dx) > 5 || abs(dz) > 5) continue;
        const u = max(0, abs(dx * foot.c + dz * foot.s) - foot.half);
        const v = max(0, abs(dz * foot.c - dx * foot.s) - foot.side);
        nearest = min(nearest, u * u + v * v);
      }
      grass.positions.push(x, 0.05, z);
      grass.normals.push(0, 1, 0);
      grass.shades.push(0.91 + 0.06 * sin(x + sin(z)) * cos(1.6 * z) + 0.1 * grain(i + j * count)
        - 0.44 * Math.exp(-nearest * 2.4));
      const a = start + i, b = start + (i + 1) % count;
      if (j === 1) grass.indices.push(centre, a, b);
      else grass.indices.push(a - count, a, b, a - count, b, b - count);
    }
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  const stones = [...sarsens, ...fallen, ...bluestones];

  // The narrow openings between the pairs face into the horseshoe.
  const trilithons: Stone[] = [
    [51, -8.3, 2.5, 5.5, 2.9, 83, 6],
    [53, -8, -5.4, 5.7, 3.5, 106, 6.5],
    [57, 4.7, -5, 5.8, 2.7, 76, 6.5],
  ];
  for (const [id, x, z, l, d, angle, top] of trilithons) {
    const a = angle * PI / 180;
    const seat = top - (id === 51 ? 0.91 : 0.99);
    for (const sign of [-1, 1]) {
      const offset = sign * l * 0.241;
      const number = id + Number(id === 57 ? sign > 0 : sign < 0);
      const breadth = number === 54 ? 1.72 : number === 51 ? 1.42 : number === 57 ? 1.28 : 1.22;
      const width = l * 0.482 - (id === 51 ? 0.22 : id === 53 ? 0.13 : 0.08);
      stones.push([number, x + cos(a) * offset, z + sin(a) * offset, width, breadth, angle + sign * 1.5, seat]);
    }
    stone(out, full, [id + 101, x, z, l, d * 0.46, angle, top], seat - 0.09);
  }

  // Lintels 102, 101 and 130 meet along the curve across the north-east entrance.
  function arc(x: number, z: number, angle: number, ids: number[], spans: number[]): void {
    const radius = 15.4;
    const a = angle * PI / 180;
    const offset = ids.length === 4 ? 0.48 : 0.09;
    const place = (distance: number): [number, number, number] => {
      const turn = distance / radius;
      const u = radius * sin(turn), v = offset - radius * (1 - cos(turn));
      return [x + u * cos(a) - v * sin(a), z + u * sin(a) + v * cos(a), angle - turn * 180 / PI];
    };
    let distance = -spans.reduce((sum, span) => sum + span, 0) / 2;
    for (const [i, id] of ids.entries()) {
      const span = spans[i - 1] ?? 0;
      distance += span;
      const [px, pz, axis] = place(distance);
      const widths: Record<number, number> = { 2: 2.54, 1: 2.24, 30: 2.46, 29: 2.49, 4: 2.05, 21: 1.74, 22: 1.93 };
      stones.push([id, px, pz, widths[id] ?? 2.14 + 0.21 * grain(id), 1.03 + 0.26 * grain(id + 4), axis, 4.1]);
      if (i === 0) continue;
      const [lx, lz, bearing] = place(distance - span / 2);
      const lintel = ids.length === 4 ? [102, 101, 130][i - 1]! : ids[0] === 22 ? 122 : ids[0]! + 100;
      stone(out, full, [lintel, lx, lz, span + 0.012, 1.07, bearing, 4.9], 4.025, -0.5 / radius);
    }
  }
  arc(-2, 13.4, -2, [2, 1, 30, 29], [3.04, 3.64, 3.25]);
  arc(-12.7, 8.8, 46, [5, 4], [3.09]);
  arc(-15.8, 3.2, 73, [7, 6], [3.35]);
  arc(13.4, -6.1, -110, [22, 21], [3.22]);
  turf(out, full, stones);
  for (const row of stones) stone(out, full, row);
  return out.done();
}

export const stonehenge: Landmark = {
  id: "stonehenge",
  name: { en: "Stonehenge", ja: "ストーンヘンジ" },
  place: { en: "Wiltshire, United Kingdom", ja: "イギリス・ウィルトシャー" },
  year: -2500,
  height: 7.3,
  heights: { architectural: 7.3 },
  heightSource: { en: "English Wikipedia: tallest trilithon 7.3 m", ja: "ウィキペディア英語版：最も高い三石塔7.3m" },
  at: { lon: -1.8262, lat: 51.1789 },
  turn: 49,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Mavratti (Public domain), garethwiscombe (CC BY 2.0), Anthony Johnson (CC BY 3.0), Salix alba (CC BY-SA 3.0), Wikimedia Commons; plan measured on OpenStreetMap (© OpenStreetMap contributors); sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのMavratti（パブリックドメイン）、garethwiscombe（CC BY 2.0）、Anthony Johnson（CC BY 3.0）、Salix alba（CC BY-SA 3.0）の写真をなぞりました。石の配置はOpenStreetMap（© OpenStreetMap contributors）で測りました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "I followed the numbered plan for the standing and fallen stones and the photographs for their worn edges, hollows and patches of lichen.",
      ja: "番号付きの図に合わせて、立っている石と倒れた石を並べ、写真を見ながら石の丸くなった角やくぼみ、地衣類が広がる様子を描きました。",
    },
  },
  tags: ["monument", "stones", "united-kingdom"],
  status: "real",
  setting: { surroundings: "grass", light: "flood", lamp: "#d8a878" },
  build,
};
