import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import { column } from "../parts/column.ts";
import { figure } from "../parts/monument.ts";
import type { Detail, Landmark } from "../types.ts";
import { hash } from "../vec.ts";

const marble = "parthenonMarble";
const shade = "parthenonMarbleShade";
const wall = "parthenonWall";
const rock = "parthenonRock";
const earth = "parthenonEarth";
const dark = "parthenonDark";
const pine = "parthenonTree";
const scrub = "parthenonScrub";
const sides = [-1, 1] as const;
const tau = Math.PI * 2;

function between(a: Vec3, b: Vec3, t: number): Vec3 {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function crown(out: Builder, material: MaterialName, centre: Vec3, rx: number, ry: number, rz: number, seed: number, tone: number, n = 5): void {
  const [x, y, z] = centre;
  const slender = ry > rx * 1.7;
  const tip: Vec3 = [x + rx * 0.14, y + ry, z - rz * 0.09];
  const bottom: Vec3 = [x, Math.max(0, y - ry), z];
  const ring = (upper: boolean): Vec3[] => Array.from({ length: n }, (_, i) => {
    const a = ((i + (upper ? 0.43 : 0)) * tau) / n + seed;
    const r = (upper && slender ? 0.59 : 0.91) * (0.83 + 0.32 * hash(seed, i, upper ? 1 : 2));
    const h = (upper ? 0.46 : -0.43) + 0.29 * (hash(seed, i, 3) - 0.5);
    return [x + rx * r * Math.sin(a), Math.max(0, y + ry * h), z + rz * r * Math.cos(a)];
  });
  const low = ring(false);
  const high = ring(true);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const light = tone * (0.88 + 0.16 * hash(seed, i, 6));
    out.tri(material, bottom, low[j]!, low[i]!, light * 0.68);
    out.tri(material, low[i]!, low[j]!, high[i]!, light * 0.87);
    out.tri(material, low[j]!, high[j]!, high[i]!, light);
    out.tri(material, high[i]!, high[j]!, tip, light * 1.09);
  }
}

// Wall crest, height of the exposed bedrock, and the foot of the slope, clockwise from the gate.
const rim = [
  [-76, 100, 35, 22, -92, 145],
  [-56, 100, 36.5, 22, -59, 160],
  [-31, 104, 35, 22, -23, 148],
  [-19, 92, 35, 23, 10, 130],
  [8, 75, 35, 22, 47, 110],
  [20, 50, 36, 23, 71, 74],
  [28, 0, 37, 24, 84, 11],
  [33, -40, 37, 23, 82, -33],
  [44, -90, 35, 22, 86, -78],
  [60, -130, 33, 24, 92, -136],
  [42, -135, 34, 22.5, 56, -162],
  [14, -133, 35, 21, 14, -171],
  [-13, -124, 35.5, 25, -23, -158],
  [-39, -108, 36, 24, -58, -140],
  [-58, -87, 35, 25, -84, -110],
  [-70, -58, 36, 22, -102, -72],
  [-76, -25, 36, 23, -109, -34],
  [-83, 6, 35, 24, -110, 4],
  [-81, 37, 36, 20, -115, 40],
  [-85, 66, 35, 23, -119, 77],
  [-84, 85, 34, 21, -114, 108],
] as const;

function limestone(out: Builder, centre: Vec3, nx: number, nz: number, seed: number, width: number, dip: number, chip: boolean): void {
  const [x, y, z] = centre;
  const h = width * (0.15 + 0.74 * hash(seed, 1, 23));
  const depth = width * (0.24 + 0.52 * hash(seed, 2, 23));
  const at = (u: number, v: number, d: number): Vec3 => [
    x + nz * u * width + nx * d * depth,
    y + v * h + u * width * dip,
    z - nx * u * width + nz * d * depth,
  ];
  const stone = hash(seed, 3, 23);
  const material = stone < (chip ? 0.52 : 0.21) ? shade : stone < 0.72 ? rock : wall;
  const tone = 0.77 + 0.36 * hash(seed, 4, 23);
  const a = at(-0.51, 0.24, 0.13 + 0.58 * hash(seed, 5, 23));
  const b = at(0.46, 0.14 + 0.32 * hash(seed, 6, 23), 0.22 + 0.46 * hash(seed, 7, 23));
  if (chip) {
    const back = at(hash(seed, 8, 23) - 0.5, 0.53, -0.6);
    const root = at(0.14, -0.64, -0.11);
    out.tri(material, a, b, back, tone * 1.09);
    out.tri(material, root, b, a, tone * 0.8);
    out.tri(rock, root, a, back, tone * 0.65);
    out.tri(rock, root, back, b, tone * 0.78);
    return;
  }
  const l = at(-0.38, 0.46, -0.61);
  const r = at(0.59, 0.32, -0.5);
  const lip = at(0.58 * hash(seed, 8, 23) - 0.29, 0.09 + 0.23 * hash(seed, 9, 23), 0.94);
  const lean = 0.46 * (hash(seed, 10, 23) - 0.5);
  const p = at(lean - 0.42, -0.29 - 0.54 * hash(seed, 11, 23), 0.16);
  const q = at(lean + 0.29, -0.67, 0.28 + 0.49 * hash(seed, 12, 23));
  out.tri(material, a, lip, l, tone);
  out.tri(material, lip, r, l, tone * 1.1);
  out.tri(material, lip, b, r, tone * 1.04);
  out.tri(material, p, lip, a, tone * 0.86);
  out.tri(material, p, q, lip, tone * 0.72);
  out.tri(material, q, b, lip, tone * 0.95);
  out.tri(rock, l, p, a, tone * 0.56);
  out.tri(rock, q, r, b, tone * 0.69);
  out.quad(rock, l, r, q, p, tone * 0.43);
}

function acropolis(out: Builder, full: boolean): void {
  const top = rim.map(([x, z, y]): Vec3 => [x, y, z]);
  const base = rim.map(([x, z, , foot, u, v]): Vec3 => {
    const k = 2.1 / Math.hypot(u - x, v - z);
    return [x + (u - x) * k, foot, z + (v - z) * k];
  });
  const toe = rim.map(([, , , , x, z]): Vec3 => [x, 0, z]);
  const centre: Vec3 = [-20, 37.5, 0];
  const inner = top.map(([x, , z]): Vec3 => [0.79 * x - 4.2, 36.6, 0.79 * z]);
  for (let k = 0; k < rim.length; k++) {
    const next = (k + 1) % rim.length;
    const a = top[k]!;
    const b = top[next]!;
    const c = base[k]!;
    const d = base[next]!;
    const length = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const nx = (a[2] - b[2]) / length;
    const nz = (b[0] - a[0]) / length;
    const face = (u: number, t: number, lift: number): Vec3 => {
      const p = between(between(c, d, u), between(a, b, u), t);
      return [p[0] + lift * nx, p[1], p[2] + lift * nz];
    };
    out.tri(earth, centre, inner[k]!, inner[next]!, 0.96);
    out.quad(earth, a, b, inner[next]!, inner[k]!, 0.89);
    // the backing sits well behind the blocks, or it flickers through them seen from far off
    if (full) out.quad(wall, face(0, 0, -0.45), face(1, 0, -0.45), face(1, 1, -0.45), face(0, 1, -0.45), 0.56);
    else out.quad(wall, c, d, b, a, 0.92);
    if (full) {
      const south = k >= 4 && k <= 8;
      const courses = Math.round((a[1] + b[1] - c[1] - d[1]) / (south ? 1.32 : 1.55));
      const bed = (row: number, u: number): number => {
        if (!row || row === courses) return row / courses;
        return (row + 0.32 * (hash(k, row, 13) - 0.5) + 0.12 * Math.sin(13 * u + row * 1.3)) / courses;
      };
      for (let row = 0; row < courses; row++) {
        let u = 0;
        for (let i = 0; u < 1; i++) {
          const width = i === 0 && row % 2 ? 0.94 : 1.19 + 1.82 * hash(k, row, i);
          const v = Math.min(1, u + width / length);
          const r = v - Math.min((v - u) / 3, 0.027 / length);
          const lift = 0.019 + 0.013 * hash(i, k, row);
          const stain = Math.sin(0.49 * length * u + k + row * 0.14) + Math.sin(0.72 * row - 0.19 * length * u);
          const tone = (row < 3 ? 0.76 : 0.82) + 0.24 * hash(row, i, k) - 0.06 * Math.max(0, stain - 0.56);
          const gap = 0.043 / courses;
          out.quad(wall, face(u, bed(row, u), lift), face(r, bed(row, r), lift),
            face(r, bed(row + 1, r) - gap, lift), face(u, bed(row + 1, u) - gap, lift), tone);
          u = v;
        }
      }
      out.stick(wall, a, b, 1.05, 0.29, [0, 1, 0], 1.03);
      if (k >= 4 && k <= 6) {
        // The older courses project successively farther over the south cliff.
        const rows = k === 4 ? 5 : 8;
        for (let j = 0; j < rows; j++) {
          const t = j * 0.047;
          const high = t + 0.047;
          const lift = 0.2 + (rows - j) * 0.14;
          const start = k === 4 ? 0.25 + j * 0.072 : 0;
          const end = k === 6 ? 0.94 - j * 0.024 : 1;
          const count = Math.ceil((end - start) * length / 2.55);
          for (let i = 0; i < count; i++) {
            const u = start + (end - start) * i / count;
            const v = start + (end - start) * (i + 1) / count;
            const tone = 0.74 + 0.2 * hash(k, j, i);
            out.quad(wall, face(u, t, lift), face(v, t, lift), face(v, high, lift), face(u, high, lift), tone);
          }
          const back = j === rows - 1 ? -0.1 : lift - 0.21;
          out.quad(wall, face(start, high, lift), face(end, high, lift), face(end, high, back), face(start, high, back), 0.94);
          out.quad(wall, face(start, t, 0), face(start, t, lift), face(start, high, lift), face(start, high, 0), 0.71);
          out.quad(wall, face(end, t, lift), face(end, t, 0), face(end, high, 0), face(end, high, lift), 0.79);
        }
      }
      if (south) {
        for (let i = 3; i < length; i += 7.3) {
          const u = i / length;
          out.quad(dark, face(u, 0.75, 0.085), face(u + 0.32 / length, 0.75, 0.085), face(u + 0.32 / length, 0.79, 0.085), face(u, 0.79, 0.085), 0.8);
        }
      }
    }
    const piers = k === 8 ? 6 : k === 7 ? 3 : k >= 4 && k <= 6 || (full && k >= 15) ? 1 : 0;
    for (let i = 0; i < piers; i++) {
      const u = k === 6 ? 0.84 : k === 5 ? 0.32 : (i + 0.31 + 0.29 * hash(k, i, 3)) / piers;
      const w = (k === 8 ? 0.56 : 0.72) * (1 + 1.12 * hash(k, i, 4)) / length;
      const depth = (k >= 7 && k <= 8 ? 3.3 : 2.1) + 1.63 * hash(k, i, 5);
      const h = 0.86 + 0.14 * hash(k, i, 1);
      const left = face(u - w, -0.16, depth);
      const right = face(u + w, -0.16, depth);
      const l = face(u - w * 0.68, h, 0.62);
      const r = face(u + w * 0.68, h, 0.62);
      const lb = face(u - w, -0.16, -0.5);
      const rb = face(u + w, -0.16, -0.5);
      const lt = face(u - w * 0.68, h, -0.4);
      const rt = face(u + w * 0.68, h, -0.4);
      out.quad(wall, left, right, r, l, 0.98);
      out.quad(wall, lb, left, l, lt, 0.74);
      out.quad(wall, right, rb, rt, r, 0.85);
      out.quad(wall, l, r, rt, lt);
      if (full) {
        for (let j = 1; j < 12; j++) {
          const t = j / 12;
          const p = between(left, l, t);
          const q = between(right, r, t);
          out.pane(wall, [p[0] + nx * 0.025, p[1], p[2] + nz * 0.025], [q[0] - p[0], q[1] - p[1], q[2] - p[2]], [0, 0.055, 0], 0.58);
        }
      }
    }

    const count = full ? Math.ceil(length / (k < 10 ? 1.34 : 1.95)) : 1;
    const section = (i: number): Vec3[] => {
      const seam = i === 0 || i === count;
      const seed = i === count ? next * 100 : k * 100 + i;
      const u = (i + (seam ? 0 : 0.54 * (hash(seed, 0, 2) - 0.5))) / count;
      const from = between(c, d, u);
      const end = between(toe[k]!, toe[next]!, u);
      if (!full) {
        const p = between(from, end, 0.27 + 0.13 * hash(seed, 1, 4));
        return [end, [p[0], 8 + 5 * hash(seed, 2, 4), p[2]], from];
      }
      const [x, y, z] = from;
      const dip = Math.sin(x * 0.21 - z * 0.28) + 0.57 * Math.sin(x * 0.52 + z * 0.15);
      const fold = 0.046 * Math.sin(x * 0.31 + z * 0.19) + 0.024 * Math.sin(x * 0.74 - z * 0.49);
      const cleft = hash(seed, 2, 7) < 0.14 ? -0.103 : 0.044 * (hash(seed, 3, 7) - 0.5);
      const chute = Math.max(0, Math.sin(x * 0.28 - z * 0.21) + 0.38 * Math.cos(z * 0.55 + x * 0.19) - 0.39);
      const ledge = (j: number, run: number, rise: number, relief: number): Vec3 => {
        const shift = seam ? 0 : (hash(seed, j, 2) - 0.5) * 0.38;
        const v = u + shift / count;
        const t = run + chute * (0.87 * (1 - rise) - run) * relief + relief * (fold + cleft)
          + (hash(seed, j, 0) - 0.5) * (j < 4 ? 0.092 : 0.042);
        const p = between(between(c, d, v), between(toe[k]!, toe[next]!, v), t);
        const h = y * rise + relief * (1.65 * dip + 0.79 * Math.sin(z * 0.46 + j * 0.57)) + (hash(seed, j, 1) - 0.5) * 1.13;
        return [p[0], h, p[2]];
      };
      return [end, ledge(1, 0.83, 0.13, 0.28), ledge(2, 0.65, 0.26, 0.58),
        ledge(3, 0.49, 0.37, 0.84), ledge(4, 0.35, 0.46, 1), ledge(5, 0.37, 0.61, 1),
        ledge(6, 0.306, 0.65, 1), ledge(7, 0.208, 0.71, 0.96), ledge(8, 0.226, 0.85, 0.84),
        ledge(9, 0.135, 0.91, 0.59), ledge(10, 0.062, 0.98, 0.31), from];
    };
    let left = section(0);
    for (let i = 1; i <= count; i++) {
      const right = section(i);
      const seed = k * 100 + i;
      for (let j = 0; j + 1 < left.length; j++) {
        const p = left[j]!;
        const q = right[j]!;
        const r = right[j + 1]!;
        const s = left[j + 1]!;
        const patch = Math.sin(p[0] * 0.38 + p[2] * 0.17) + Math.cos(p[2] * 0.53 - p[0] * 0.14);
        const foot = between(c, d, (i - 0.5) / count);
        const fan = Math.sin(foot[0] * 0.28 - foot[2] * 0.21) + 0.38 * Math.cos(foot[2] * 0.55 + foot[0] * 0.19) > 0.33 + j * 0.073;
        const shelf = j === 3 || j === 6 || j === 8 || j === 9 || j === 10;
        const grass = shelf && !fan && patch > 0.17;
        const material = !full ? (j === 0 ? earth : rock) : j < 3 ? scrub : grass ? earth : fan ? shade : rock;
        const value = !full ? (j === 0 ? 0.94 : 0.83) : j < 3 ? 0.48 : grass ? 0.91 : fan ? 0.99
          : hash(seed, 2, 7) < 0.14 || hash(seed - 1, 2, 7) < 0.14 ? 0.52 : 0.78;
        const tone = value + patch * 0.085 + (full ? 0.28 : 0.17) * (hash(seed, j, 9) - 0.5);
        const flip = hash(seed, j, 10) < 0.5;
        out.tri(material, p, q, flip ? r : s, tone);
        out.tri(material, flip ? p : q, r, s, tone * (0.93 + 0.13 * hash(seed, j, 11)));
        if (!full) continue;
        const t = 0.16 + 0.68 * hash(seed, j, 16);
        const [x, y, z] = flip ? between(p, r, t) : between(q, s, t);
        if (z > 110 && x > -84 && x < -30) continue;
        const size = hash(seed, j, 17);
        const id = seed * 13 + j;
        if (j < 3) {
          if ((i + j) % 3) continue;
          const w = 3.85 + 3.65 * size;
          const h = w * (0.42 + 0.32 * hash(seed, j, 18));
          const leaves = patch + size < 0.31 ? pine : scrub;
          const light = 0.67 + 0.33 * t;
          crown(out, leaves, [x, y + h * 0.61, z], w, h, w * (0.8 + 0.42 * t), id, light, 4);
          const a = tau * hash(seed, j, 19);
          const radius = w * (0.45 + 0.37 * t);
          crown(out, leaves, [x + w * 0.69 * Math.cos(a), y + h * 0.83, z + w * 0.69 * Math.sin(a)],
            radius, h * 0.76, radius * 0.91, id + 7, light * 1.11, 4);
          if (hash(seed, j, 20) < 0.12) {
            crown(out, pine, [x - w * 0.56, y + 5, z], 1.26, 5 + 2 * size, 1.33, id, 0.85, 4);
          }
          continue;
        }
        const near = k >= 2 && k <= 8;
        const dip = 0.34 * Math.sin(foot[0] * 0.17 - foot[2] * 0.13) + 0.28 * (t - 0.5);
        if (!fan && hash(seed, j, 21) < (near ? 0.43 : 0.17)) {
          limestone(out, [x, y, z], nx, nz, id, 0.72 + 4.52 * size ** 1.6, dip, false);
        }
        if (hash(seed, j, 22) < (near ? 0.54 : 0.21)) {
          const pieces = fan ? 4 : 1;
          for (let m = 0; m < pieces; m++) {
            const start = flip ? between(p, r, hash(id, m, 1)) : between(q, s, hash(id, m, 1));
            const pos = between(start, flip ? q : p, hash(id, m, 2) * 0.81);
            limestone(out, pos, nx, nz, id * 5 + m, 0.21 + 1.29 * hash(id, m, 3) ** 2, dip, true);
          }
        }
        if (!shelf || fan) continue;
        if (grass && hash(seed, j, 24) < (near ? 0.45 : 0.16)) {
          for (let m = -1; m <= 1; m++) {
            const w = 0.18 + 0.39 * hash(id, m + 1, 4);
            out.tri(earth, [x - nz * w, y - 0.12, z + nx * w], [x + nz * w, y - 0.12, z - nx * w],
              [x + nz * m * w + nx * 0.21, y + w, z - nx * m * w + nz * 0.21], 0.92 + 0.13 * m);
          }
        }
        if (hash(seed, j, 25) < (near ? 0.21 : 0.08)) {
          const w = (j === 3 ? 1.15 : 0.41) + 1.52 * size;
          crown(out, patch < -0.61 ? pine : scrub, [x, y + w * 0.17, z], w, w * 0.61, w * (0.64 + 0.61 * t), id, 0.69 + 0.35 * t, 4);
        }
      }
      left = right;
    }
  }
}

const across = [-14.4, -10.73, -6.438, -2.146, 2.146, 6.438, 10.73, 14.4];
const along = Array.from({ length: 17 }, (_, i) => i === 0 ? -33.72 : i === 16 ? 33.72 : (i - 8) * 4.27);

// The flutes meet at sharp arrises. Each marble drum has a separate bed joint.
function doric(out: Builder, x: number, z: number, full: boolean): void {
  if (!full) {
    out.turned(marble, [[0.95, 40], [0.76, 49.83]], x, z, 5);
    out.box(marble, [x - 1.06, 49.83, z - 1.06], [x + 1.06, 50.43, z + 1.06], 0.94, "+y -y");
    return;
  }
  const id = Math.round((z + 35) * 80 + x);
  const beds = [0, 1.14, 2.16, 3.22, 4.35, 5.48, 6.56, 7.58, 8.61, 9.55];
  const levels = beds.map((h, i) => i === 0 || i === 9 ? h : h + 0.19 * (hash(id, i, 1) - 0.5));
  const tone = 0.91 + 0.095 * hash(id, 1, 2);
  for (let i = 0; i < 9; i++) {
    const from = levels[i]!;
    const to = levels[i + 1]!;
    const joint = i === 8 ? 0 : 0.014 + 0.012 * hash(id, i, 3);
    const tint = tone * (0.9 + 0.13 * hash(id, i, 4));
    const point = (k: number, h: number): Vec3 => {
      const a = (k * tau) / 40;
      const t = h / 9.55;
      const r = 0.95 - 0.21 * t + 0.025 * Math.sin(Math.PI * t) - (k % 2 ? 0.052 - t * 0.011 : 0);
      return [x + r * Math.sin(a), 40 + h, z + r * Math.cos(a)];
    };
    for (let flute = 0; flute < 20; flute++) {
      const k = 2 * flute;
      const side = Math.abs(z) < 33.72;
      const inward = z > 0 ? flute >= 5 && flute < 15 : flute < 5 || flute >= 15;
      const flat = side ? x < 0 || flute >= 10 : Math.abs(x) < 14.4 && inward;
      const row = (h: number): Vec3[] => flat ? [point(k, h), point(k + 2, h)] : [point(k, h), point(k + 1, h), point(k + 2, h)];
      const low = row(from);
      const high = row(to - joint);
      const weather = hash(id + flute, i, 8);
      const colour = tint * (weather < 0.06 ? 0.81 : 0.96 + 0.05 * weather);
      out.skin(marble, [low, high], { closed: false, shade: (_, j) => colour * (j === 1 ? 0.84 : 1) });
      if (joint) out.skin(shade, [high, row(to)], { closed: false, shade: () => 0.59 });
    }
  }
  out.turned(marble, [[0.729, 49.54], [0.75, 49.62], [0.795, 49.66], [0.78, 49.71], [0.974, 49.94], [1.015, 50.075]], x, z, 20,
    (i) => tone * [0.72, 0.96, 0.65, 0.84, 0.99][i]!);
  out.block(marble, [x - 1.055, 50.075, z - 1.055], [2.11, 0, 0], [0, 0.355, 0], [0, 0, 2.11], tone);
}

function platform(out: Builder, full: boolean): void {
  out.box(wall, [-17.18, 34.7, -36.5], [17.18, 38.3, 36.5], 0.92, "-y");
  for (let level = 0; level < 3; level++) {
    const x = 15.43 + (2 - level) * 0.65;
    const z = 34.75 + (2 - level) * 0.65;
    const y = 38.3 + level * 0.565;
    const high = level === 2 ? 40 : y + 0.565;
    out.box(marble, [-x, y, -z], [x, high, z], full ? 0.65 : 0.96, "-y");
    if (!full) continue;
    for (const s of sides) {
      for (const end of [true, false]) {
        const half = end ? x : z;
        const count = end ? 15 : 33;
        const w = (2 * half) / count;
        for (let i = 0; i < count; i++) {
          const u = i * w - half;
          const tone = 0.8 + 0.21 * hash(i, level, end ? 1 : 2);
          const p: Vec3 = end ? [s * u, y + 0.024, s * (z + 0.014)] : [s * (x + 0.014), y + 0.024, -s * u];
          out.pane(marble, p, end ? [s * (w - 0.025), 0, 0] : [0, 0, -s * (w - 0.025)], [0, high - y - 0.024, 0], tone);
          out.pane(marble, [p[0], high + 0.006, p[2]], end ? [s * (w - 0.025), 0, 0] : [0, 0, -s * (w - 0.025)],
            end ? [0, 0, -s * 0.66] : [-s * 0.66, 0, 0], tone + 0.025);
        }
      }
    }
  }
  if (full) {
    for (let i = -7; i < 7; i++) {
      for (let j = -16; j < 16; j++) {
        out.pane(marble, [i * 2.11, 40.004, (j + 1) * 2.13], [2.08, 0, 0], [0, 0, -2.1], 0.77 + 0.18 * hash(i + 7, j + 16, 0));
      }
    }
  }
}

// The architrave survives through the long gaps in the south frieze.
function entablature(out: Builder, full: boolean, nx: number, nz: number): void {
  const end = nz !== 0;
  const line = end ? across : along;
  const axis = end ? 33.72 : 14.4;
  const edge = end ? 15.33 : 32.8;
  const at = (u: number, y: number, d: number): Vec3 => [nz * u + nx * (axis + d), y, nx * -u + nz * (axis + d)];
  const stone = (m: MaterialName, a: number, b: number, y: number, h: number, back: number, front: number, tone: number): void => {
    out.block(m, at(a, y, back), [nz * (b - a), 0, -nx * (b - a)], [0, h, 0], [nx * (front - back), 0, nz * (front - back)], tone);
  };
  if (!full) {
    stone(marble, -edge, edge, 50.43, 1.35, -0.92, 0.93, 0.95);
    const spans = end ? [[-edge, edge] as const] : nx > 0 ? [[-edge, -7], [14, edge]] as const : [[-edge, -10], [0, edge]] as const;
    for (const [a, b] of spans) {
      stone(shade, a, b, 51.78, 1.35, -0.91, 0.9, 0.97);
      stone(marble, a, b, 53.13, 0.57, -1, 1.52, 1);
    }
    return;
  }
  const last = line.length - 1;
  for (let i = 0; i < last; i++) {
    const a = i === 0 ? -edge : line[i]!;
    const b = i === last - 1 ? edge : line[i + 1]!;
    const pale = nx > 0 && i >= 4 && i <= 11;
    const tone = (pale ? 1.04 : 0.85) + 0.16 * hash(i, nx + 2, nz + 2);
    stone(marble, a, b - 0.012, 50.43, 1.222, -0.92, 0.93, tone);
    stone(marble, a, b - 0.018, 51.652, 0.128, -0.93, 1.005, tone + 0.025);
    if (end || i < 4 || i > 11) {
      stone(shade, a, b, 50.43, 0.09, -0.58, 0.58, 0.71);
      for (const offset of [-0.28, 0.28]) {
        const u = (a + b) / 2 + offset;
        out.pane(shade, at(u, 51.026, 0.936), [nz * 0.067, 0, -nx * 0.067], [0, 0.075, 0], 0.48);
      }
    }
  }
  const centres = Array.from({ length: last * 2 + 1 }, (_, j) => {
    if (j === 0 || j === last * 2) return (j === 0 ? -1 : 1) * (end ? 14.9 : 34.22);
    const i = Math.floor(j / 2);
    return j % 2 ? (line[i]! + line[i + 1]!) / 2 : line[i]!;
  });
  for (let j = 0; j < centres.length; j++) {
    const u = centres[j]!;
    const missing = !end && (nx > 0 ? j >= 13 && j <= 22 : j >= 11 && j <= 15);
    const broken = !end && (nx > 0 ? j === 12 || j === 23 : j === 16 || j === 10);
    const tone = 0.83 + 0.16 * hash(j, nx + 4, nz + 3);
    const h = missing ? 0.13 + 0.19 * hash(j, 1, 7) : broken ? 0.94 : 1.35;
    if (j + 1 < centres.length) {
      const v = centres[j + 1]!;
      const a = Math.max(-edge, u);
      const b = Math.min(edge, v);
      stone(missing ? marble : shade, a, b - 0.016, 51.78, h, -0.91, 0.815, missing ? 1.09 : tone);
      if (!missing) {
        stone(marble, u + 0.421, v - 0.421, 51.81, h - 0.09, 0.809, 0.87, tone * 0.94);
        if (end) {
          const mid = (u + v) * 0.5;
          const lean = j % 2 ? 0.14 : -0.17;
          const y = 52.23 + hash(j, nz + 2, 4) * 0.18;
          out.stick(marble, at(mid - lean, y - 0.25, 0.865), at(mid + lean, y + 0.36, 0.883), 0.135, 0.3, [nz, 0, -nx], tone);
          out.stick(marble, at(mid - 0.4, y + lean, 0.877), at(mid + 0.36, y - lean, 0.897), 0.102, 0.17, [0, 1, 0], tone * 0.97);
        }
      }
    }
    if (missing) continue;
    stone(shade, u - 0.416, u + 0.416, 51.78, h, 0.78, 0.947, 0.75);
    for (const s of [-0.266, 0, 0.266]) out.rib(marble, at(u + s, 51.78, 0.94), at(u + s, 51.78 + h - 0.085, 0.94), 0.187, 0.095, [nx, 0, nz]);
    stone(marble, u - 0.432, u + 0.432, 51.78 + h - 0.09, 0.09, 0.8, 1.053, tone);
    stone(marble, u - 0.44, u + 0.44, 51.56, 0.095, 0.91, 1.066, tone);
    if (end) {
      for (let n = 0; n < 6; n++) {
        const s = u - 0.382 + 0.139 * n;
        stone(marble, s, s + 0.072, 51.48, 0.08, 0.959, 1.036, tone * 0.89);
      }
    }
    if (broken || (!end && j > 2 && j < 30 && hash(j, nx + 2, 3) < 0.64)) continue;
    const a = j ? (centres[j - 1]! + u) / 2 : -15.92;
    const b = j + 1 < centres.length ? (centres[j + 1]! + u) / 2 : 15.92;
    const l = end ? a : Math.max(a, -32.72);
    const r = end ? b : Math.min(b, 32.72);
    if (r <= l) continue;
    const chipped = end && (nz < 0 ? j === 5 || j === 12 : j === 3 || j === 10);
    const reach = chipped ? 1.21 : 1.51 + 0.085 * hash(j, 2, 9);
    stone(marble, l, r - 0.022, 53.13, 0.188, -0.99, reach - 0.13, tone * 0.88);
    stone(marble, l + 0.007, r - 0.015, 53.318, chipped ? 0.21 : 0.382, -1.02, reach, tone + 0.034);
    for (const mid of [u, b]) {
      if (mid > edge || mid < -edge) continue;
      stone(marble, mid - 0.402, mid + 0.402, 53.024, 0.11, 0.92, reach - 0.16, tone * 0.88);
    }
  }
}

function pediment(out: Builder, full: boolean, sign: number): void {
  const west = sign > 0;
  const at = (u: number, y: number, d: number): Vec3 => [sign * u, y, sign * (33.72 + d)];
  if (west) {
    const skyline = full ? [
      [-15.4, 53.85, 53.97], [-13, 53.78, 54.12], [-10.8, 54.24, 54.47],
      [-8.9, 54.34, 54.32], [-7.7, 54.71, 55.02], [-5.6, 54.99, 55.34],
      [-3.4, 55.29, 55.62], [-1.6, 55.6, 56], [-0.47, 54.77, 54.62],
      [0.28, 55.22, 55.27], [1.63, 55.48, 55.44], [3.42, 55.18, 55.2],
      [4.68, 55.29, 54.86], [6.91, 54.87, 54.63], [8.37, 54.52, 54.31],
      [10.14, 53.94, 53.89], [11.86, 54.19, 54.09], [13.5, 53.93, 53.74],
    ] as const : [[-15.4, 53.75, 54.22], [-9, 54.43, 56], [-0.47, 54.77, 54.64],
      [0.28, 55.41, 55.16], [4.7, 55.26, 54.3], [10.1, 54.02, 53.74]] as const;
    skyline.forEach(([u, h, high], i) => {
      const v = (skyline[i + 1]?.[0] ?? 15.4) - 0.017;
      const front = 0.48 + 0.23 * hash(i, 4, 6);
      const p = at(u, 53.68, front);
      const q = at(v, 53.68, front);
      const l = at(u, h, front);
      const r = at(v, high, front);
      const a = at(u, h, -0.72);
      const b = at(v, high, -0.72);
      const tone = 0.78 + 0.21 * hash(i, 1, 7);
      out.quad(marble, p, q, r, l, tone);
      out.quad(shade, at(v, 53.68, -0.72), at(u, 53.68, -0.72), a, b, tone);
      out.quad(marble, l, r, b, a, tone);
      out.quad(marble, at(u, 53.68, -0.72), p, l, a, tone);
      out.quad(marble, q, at(v, 53.68, -0.72), b, r, tone);
      if (full && i >= 9 && i <= 13) {
        out.pane(shade, at(u, 54.32, front + 0.012), [v - u, 0, 0], [0, 0.032, 0], 0.62);
      }
    });
    if (full) {
      for (const [x, y, w, h] of [[-11.2, 53.85, 1.22, 0.24], [-9.85, 54, 0.55, 0.42],
        [-8.74, 53.84, 0.76, 0.21], [5.9, 53.92, 0.87, 0.34], [6.66, 54.25, 0.41, 0.58],
        [7.29, 53.93, 0.56, 0.28], [8.38, 54.05, 0.52, 0.48], [9.53, 53.84, 1.04, 0.21]] as const) {
        crown(out, marble, at(x, y, 1.02), w, h, 0.4, Math.round(x * 100), 0.88, 6);
      }
    }
    return;
  }
  for (const s of sides) {
    const run = s < 0 ? 8.04 : 5.9;
    const count = full ? Math.ceil(run / 1.45) : 1;
    for (let i = 0; i < count; i++) {
      const a = (run * i) / count;
      const b = (run * (i + 1)) / count;
      const u = s * (15.6 - a);
      const v = s * (15.6 - b);
      const l = Math.min(u, v);
      const r = Math.max(u, v);
      const height = (x: number): number => 55.9 - (2.04 * Math.abs(x)) / 15.6;
      const depth = 0.53 + 0.075 * hash(i, s + 2, 1);
      const tone = 0.8 + 0.19 * hash(i, sign + 3, 1);
      const slope = (x: number): number => 53.7 + (height(x) - 53.86) * 0.86;
      const h1 = slope(l);
      const h2 = slope(r);
      const p = at(l, 53.69, depth);
      const q = at(r, 53.69, depth);
      const t = at(r, h2, depth);
      const w = at(l, h1, depth);
      const f = at(l, 53.69, -0.73);
      const g = at(r, 53.69, -0.73);
      const j = at(r, h2, -0.73);
      const k = at(l, h1, -0.73);
      out.quad(shade, p, q, t, w, tone);
      out.quad(marble, g, f, k, j, tone);
      out.quad(marble, f, p, w, k, tone);
      out.quad(marble, q, g, j, t, tone);
      const inset = i === count - 1 ? 0.36 : 0;
      const lip = (x: number, y: number, h: number, back: number, front: number): void => {
        const width = r - l - (full ? 0.018 : 0);
        out.block(marble, at(x, y, back), [sign * width, height(r) - height(l), 0], [0, h, 0], [0, 0, sign * (front - back)], tone + 0.03);
      };
      lip(l, height(l) - 0.41, 0.41, -0.8, 1.44 - inset);
      if (full) lip(l, height(l) - 0.38, 0.104, 1.32 - inset, 1.56 - inset);
    }
    if (full) {
      const remains = s < 0 ? [3.4, 4.1, 4.7, 5.24, 6.55, 7.13] : [2.2, 2.84, 3.31, 3.95, 4.7];
      for (const d of remains) {
        const h = d * 0.115 * (0.46 + 0.54 * hash(Math.round(d * 10), 1, 2));
        crown(out, marble, at(s * (15.6 - d), 53.7 + 0.4 * h, 1.01), 0.44, h * 0.61, 0.33, d * 100, 0.9);
      }
    }
  }
}

function sanctuary(out: Builder, detail: Detail): void {
  const full = detail === "full";
  // The long walls break down towards the blast in the middle of the cella.
  const courses = [
    [10, 10, 9, 8, 6, 5, 3, 2, 1, 1, 2, 1, 2, 4, 5, 7, 8, 9, 10, 10],
    [10, 9, 8, 6, 5, 3, 1, 1, 0, 1, 1, 0, 1, 2, 2, 4, 6, 8, 9, 10],
  ];
  for (const s of sides) {
    const x = s * 10.16;
    const profile = courses[s > 0 ? 1 : 0]!;
    const steps = full ? 20 : 5;
    for (let i = 0; i < steps; i++) {
      const z = -25.6 + (51.2 * i) / steps;
      const h = profile[full ? i : i * 4 + 2]!;
      for (let j = 0; j < (full ? h : h ? 1 : 0); j++) {
        const y = 40 + j * 0.8;
        const w = 1.39 + 0.064 * hash(i, j, 4);
        const length = 51.2 / steps;
        const inset = full && j + 1 === h ? 0.51 * hash(i, j, 5) : 0;
        out.block(shade, [x - w / 2, y, z + inset], [w, 0, 0], [0, full ? 0.797 : h * 0.8, 0], [0, 0, length - 0.013 - inset], 0.73 + 0.28 * hash(i, j, 3));
      }
    }
    for (const hand of sides) {
      const n = full ? 10 : 1;
      for (let j = 0; j < n; j++) {
        const from = 40 + (8 * j) / n;
        const z = s * 23.36;
        const w = 6.68 - (s < 0 && j > 6 ? (j - 6) * 1.26 : 0);
        out.block(shade, [hand * 9.48, from, z - 1.1], [-hand * w, 0, 0], [0, 8 / n - 0.008, 0], [0, 0, 2.2], 0.76 + 0.24 * hash(hand + 1, j, s + 1));
      }
    }
    if (s > 0) out.box(shade, [-3.97, 47.06, 22.24], [3.97, 48, 24.48], 0.93);
    const porch = [-10.04, -6.21, -2.01, 2.01, 6.21, 10.04];
    const heights = [5.1, 2.48, 0.73, 1.02, 3.66, 7.54];
    const z = s * 28.8;
    out.box(marble, [-11.11, 40, z - 1.24], [11.11, 40.31, z + 1.24], 0.82, "-y");
    porch.forEach((u, i) => {
      const h = s > 0 ? 9.35 : heights[i]!;
      if (!full) {
        if (s > 0 || h > 4) out.turned(shade, [[0.82, 40.31], [0.68, 40.31 + h]], u, z, 4);
      } else if (s > 0) {
        column(out, shade, [u, 40.31, z], h, 0.82, detail, { order: "doric", flutes: 0, segs: 16 });
      } else {
        out.turned(shade, [[0.83, 40.31], [0.83 - 0.017 * h, 40.31 + h], [0, 40.31 + h]], u, z, 20);
      }
    });
    if (s > 0) out.box(shade, [-11, 49.66, z - 0.89], [11, 50.77, z + 0.89], 0.79);
    if (!full) continue;
    for (let j = 0; j < 10; j++) {
      const h = 0.21 + 1.58 * hash(j, s + 1, 3);
      out.turned(shade, [[0.68, 40], [0.66, 40 + h], [0, 40 + h]], s * 5.73, -19.65 + 2.61 * j, 12);
    }
    for (const z0 of [13.22, 17.95]) out.turned(marble, [[0.93, 40], [0.93, 40.33], [0.72, 40.44], [0, 40.44]], s * 3.51, z0, 12);
  }
  if (full) {
    out.box(shade, [-9.54, 40, 7.61], [9.54, 40.76, 8.92], 0.84);
    out.box(marble, [-3.52, 40, -4.32], [3.52, 40.32, -1.49], 0.86);
    for (const x of [-2.85, 0, 2.85]) out.turned(shade, [[0.68, 40], [0.67, 40.62], [0, 40.62]], x, 3.84, 12);
  }
}

function temple(out: Builder, detail: Detail): void {
  const full = detail === "full";
  platform(out, full);
  sanctuary(out, detail);
  for (const s of sides) {
    for (const x of across) doric(out, x, s * 33.72, full);
    for (const z of along.slice(1, -1)) doric(out, s * 14.4, z, full);
    entablature(out, full, 0, s);
    entablature(out, full, s, 0);
    pediment(out, full, s);
  }
}

function portico(out: Builder, detail: Detail, x: number, y: number, z: number, span: number, h: number, count: number, ionic: boolean): void {
  const radius = h * (ionic ? 0.071 : 0.094);
  const half = span / 2 + radius * 1.2;
  for (let i = 0; i < count; i++) {
    const u = x - span / 2 + (span * i) / (count - 1);
    if (detail === "light") out.turned(marble, [[radius, y], [radius * 0.83, y + h]], u, z, 4);
    else column(out, marble, [u, y, z], h, radius, detail, { order: ionic ? "ionic" : "doric", segs: 10, flutes: 0 });
  }
  const top = y + h;
  out.box(marble, [x - half, top, z - radius * 1.2], [x + half, top + h * 0.163, z + radius * 1.2], 0.94);
  if (detail === "light") return;
  out.box(marble, [x - half - 0.16, top + h * 0.163, z - radius * 1.5], [x + half + 0.16, top + h * 0.202, z + radius * 1.5]);
  for (let i = 0; i < count * 2 - 1; i++) {
    const u = x - span / 2 + (span * i) / (count * 2 - 2);
    out.block(shade, [u - radius * 0.39, top + h * 0.082, z - radius * 1.23], [radius * 0.78, 0, 0], [0, h * 0.075, 0], [0, 0, radius * 2.46], 0.94);
  }
}

function erechtheion(out: Builder, detail: Detail): void {
  const full = detail === "full";
  out.box(wall, [-64, 34.5, -5.6], [-47, 37.33, 25.2], 0.92, "-y");
  out.box(marble, [-61.5, 37.33, -5.3], [-47.3, 37.72, 24.94], 0.91, "-y");
  for (const x of [-61, -48.6]) {
    out.box(marble, [x, 37.72, -0.9], [x + 0.79, 43.92, 23.5], 0.88);
    if (full) {
      for (let j = 0; j < 10; j++) {
        const y = 37.73 + j * 0.62;
        for (let i = 0; i < 12; i++) {
          const hand = x < -55 ? -1 : 1;
          out.pane(marble, [x + (hand > 0 ? 0.81 : -0.02), y, -0.89 + (i + (hand > 0 ? 1 : 0)) * 2.03],
            [0, 0, -hand * 2], [0, 0.597, 0], 0.84 + 0.16 * hash(i, j, 5));
        }
      }
    }
  }
  out.box(shade, [-60.3, 37.72, -0.77], [-48.54, 43.92, 0.1], 0.77);
  out.box(dark, [-55.82, 37.72, -0.8], [-52.7, 41.04, -0.772], 0.85);
  out.box(marble, [-61.14, 37.72, 22.46], [-47.72, 38.91, 23.55], 0.93);
  portico(out, detail, -54.45, 37.72, -4.4, 11.85, 6.2, 6, true);
  portico(out, detail, -54.45, 38.91, 23.07, 12.1, 5.01, 6, true);
  out.box(marble, [-48.2, 34.8, 13.22], [-43.95, 38.6, 21.58], 0.92);
  out.box(marble, [-48.32, 38.6, 13], [-43.7, 38.95, 21.78], 1);
  for (const x of [-44.45, -47.11]) {
    for (let i = 0; i < 4; i++) {
      if (x < -46 && (i === 1 || i === 2)) continue;
      const z = 14.11 + i * 2.19;
      if (full) figure(out, marble, [x, 38.95, z], 2.32, Math.PI / 2, detail);
      else out.turned(marble, [[0.37, 38.95], [0.28, 41.27]], x, z, 4);
      if (full) out.turned(marble, [[0.14, 41.19], [0.31, 41.3], [0.34, 41.42]], x, z, 10);
    }
  }
  out.box(marble, [-48.32, full ? 41.42 : 41.27, 13.02], [-43.71, 41.94, 21.79], 0.94);
  for (const x of [-61.15, -48.68]) {
    out.box(marble, [x, 43.92, -1], [x + 0.98, 44.74, 23.37], 1.03, "-y");
    if (full) out.box(marble, [x - 0.14, 44.74, -1.2], [x + 1.12, 45, 23.57]);
  }
  if (!full) return;
  out.box(marble, [-48.56, 41.94, 12.82], [-43.55, 42.16, 21.91]);
  out.box(wall, [-68.27, 34.4, 12.3], [-60.93, 37.2, 23.82], 0.94);
  for (let i = 0; i < 4; i++) column(out, marble, [-67.48, 37.2, 13.24 + 3.14 * i], 6.94, 0.49, detail, { order: "ionic", facing: -Math.PI / 2, segs: 10 });
  out.box(marble, [-68.21, 44.14, 12.43], [-60.72, 45.36, 23.43], 0.95);
  out.box(marble, [-68.41, 45.36, 12.21], [-60.56, 45.62, 23.65]);
}

function gateway(out: Builder, detail: Detail): void {
  const full = detail === "full";
  out.box(wall, [-67.1, 15, 97], [-45.9, 37, 117.25], 0.87, "-y");
  for (const [x, z, y, half, run, drop, landing] of [
    [-56.5, 117.25, 37, 5.4, 6.6, 4.5, 2.65],
    [-58.1, 126.5, 32.5, 4.65, 7, 5, 3.5],
    [-55.6, 137, 27.5, 4.1, 6.4, 5, 2.6],
    [-57.4, 146, 22.5, 4.6, 5.6, 4.5, 2.4],
  ] as const) {
    const steps = full ? Math.round(drop * 4) : 2;
    const dz = run / steps;
    for (let i = 0; i < steps; i++) {
      const h = y - drop * i / steps;
      const edge = z + dz * i;
      const wear = hash(i, Math.round(z), 7);
      out.box(marble, [x - half, 1, edge], [x + half, h, edge + dz], 0.68 + wear * 0.28, "-z -y");
      if (full) out.pane(shade, [x - half + wear * 2, h + 0.008, edge + dz], [half * 0.91, 0, 0], [0, 0, -dz], 0.85);
    }
    out.box(wall, [x - half - 2.7, 1, z + run], [x + half + 2.7, y - drop, z + run + landing], 0.86, "-y");
    if (!full) continue;
    for (const s of sides) {
      const u = x + s * (half + 0.49);
      for (let i = 0; i < 5; i++) {
        const edge = z + run * i / 5;
        const h = y - drop * i / 5 + 0.35 + hash(i, Math.round(z), s + 2) * 0.68;
        out.box(wall, [u - 0.54, 1, edge], [u + 0.54, h, edge + run / 5], 0.84, "-z -y");
        out.box(marble, [u - 0.57, h, edge], [u + 0.57, h + 0.2, edge + run / 5 - 0.04], 0.91, "-y");
      }
    }
  }
  out.box(wall, [-80, 0, 131], [-63, 24.6, 143.5], 0.77, "-y");
  out.box(wall, [-84, 0, 143.5], [-61.9, 17.98, 151.7], 0.85, "-y");
  out.box(wall, [-68.4, 0, 149], [-50, 11.8, 155.2], 0.78, "-y");
  portico(out, detail, -56.5, 37, 115.3, 18.3, 7.35, 6, false);
  const jambs = [-66.3, -63.28, -60.04, -54.97, -51.73, -48.71];
  const widths = [1.42, 1.12, 1.11, 1.11, 1.12, 1.43];
  for (let j = 0; j < jambs.length; j++) {
    const x = jambs[j]!;
    const w = widths[j]!;
    out.box(shade, [x, 37, 104.75], [x + w, 44.06, 106.73], 0.86);
    if (j === 5) continue;
    const h = [3.6, 4.62, 5.93, 4.62, 3.6][j]!;
    out.box(marble, [x + w, 37 + h, 104.78], [jambs[j + 1]!, 44.06, 106.7], 0.84);
  }
  for (const x of [-66.65, -47.53]) out.box(marble, [x, 37, 98.35], [x + 1.24, 43.7, 114.8], 0.92);
  out.box(marble, [-66.71, 44.06, 104.63], [-46.3, 45.66, 106.89], 0.92, "-y");
  out.box(marble, [-64.75, 45.66, 104.72], [-54.3, 46.48, 106.84], 0.89, "-y");
  if (full) {
    portico(out, detail, -56.5, 37, 99.4, 18.3, 7.24, 6, false);
    for (let i = 0; i < 9; i++) {
      if (i === 2 || i === 7) continue;
      const x = -66.45 + i * 2.2;
      out.box(marble, [x, 45.83, 114.53], [x + 2.15, 46 + 0.66 * hash(i, 3, 2), 116.07], 0.88, "-y");
    }
    for (const x of [-59.55, -53.45]) {
      out.box(shade, [x - 0.53, 43.84, 105.5], [x + 0.53, 44.69, 115.3], 0.87);
      for (const z of [108.1, 110.83, 113.56]) column(out, shade, [x, 37, z], 6.84, 0.428, detail, { order: "ionic", segs: 10 });
    }
  }
  for (const [x, z, w, h] of [[-78.5, 106, 11.45, 44.15], [-46.35, 103, 11.25, 43.65]] as const) {
    out.box(wall, [x, 15, z - 4], [x + w, 35.18, z + 18.8], 0.91, "-y");
    out.box(marble, [x, 35.18, z], [x + w, h, z + 12.8], 0.89);
    out.box(marble, [x - 0.15, h, z - 0.12], [x + w + 0.15, h + 0.37, z + 13.1]);
    out.box(dark, [x + w * 0.36, 35.19, z + 12.795], [x + w * 0.58, 39.54, z + 12.82], 0.97);
    portico(out, detail, x + w / 2, 35.18, z + 17.32, w - 1.35, 6.37, 4, false);
    if (full) {
      for (let i = 0; i < 12; i++) {
        const y0 = 16 + 1.55 * i;
        out.pane(wall, [x, y0, z + 18.82], [w, 0, 0], [0, 1.46, 0], 0.74 + 0.25 * hash(i, w, 2));
      }
      for (let i = 0; i < 7; i++) {
        if (i === 3 || i === 5) continue;
        out.block(marble, [x + (i * w) / 7, h + 0.37, z + 11.22], [w / 7 - 0.04, 0, 0], [0, hash(i, 2, 5) * 0.84 + 0.22, 0], [0, 0, 1.51], 0.93);
      }
    }
  }

  out.box(wall, [-97.6, 2, 101], [-77.8, 23.5, 125.23], 0.79, "-y");
  out.box(wall, [-97, 23.5, 101.4], [-78, 36, 120.8], 0.89);
  out.box(marble, [-93.3, 36, 105.14], [-77.83, 41.1, 120.16], 0.78, "-y");
  out.box(wall, [-79.4, 14, 120.7], [-74.2, 38.3, 128.4], 0.84, "-y");
  out.box(marble, [-79.59, 38.3, 120.56], [-74.03, 38.89, 128.61], 0.9, "-y");
  // The projecting square bastion carries the small temple of Athena Nike.
  out.box(wall, [-48.3, 4, 118.8], [-32.5, 34.95, 135.4], 0.87, "-y");
  out.box(marble, [-48.53, 34.95, 118.6], [-32.29, 36, 135.59], 0.94, "-y");
  out.box(dark, [-44.3, 19.2, 135.42], [-41.43, 23.6, 135.48], 0.71);
  if (full) {
    for (const [x, z, w, depth, top, rows] of [[-97, 120.8, 19, 19.4, 36, 12], [-48.3, 135.4, 15.8, 16.6, 34.95, 22]] as const) {
      for (let j = 0; j < rows; j++) {
        const y = top - j - 1;
        for (let i = 0; i < 9; i++) {
          const tone = 0.69 + 0.28 * hash(i, j, 1);
          out.pane(wall, [x + (w * i) / 9, y, z + 0.013], [w / 9 - 0.04, 0, 0], [0, 0.961, 0], tone);
          out.pane(wall, [x + w + 0.013, y, z - (depth * i) / 9], [0, 0, 0.04 - depth / 9], [0, 0.961, 0], tone);
        }
      }
    }
    for (let i = 0; i < 9; i++) {
      if (i === 4 || i === 6) continue;
      const x = -93.2 + i * 1.7;
      out.box(marble, [x, 41.1, 118.8], [x + 1.62, 41.5 + 0.85 * hash(i, 4, 9), 120.1], 0.84, "-y");
    }
  }
  out.box(marble, [-45.5, 36, 120.5], [-35.5, 36.87, 133.74], 0.95, "-y");
  out.box(shade, [-44.53, 36.87, 123.87], [-36.47, 41.34, 130.42], 0.95, "-y");
  for (const z of [121.53, 132.73]) portico(out, detail, -40.5, 36.87, z, 7.68, 4.27, 4, true);
  out.box(marble, [-44.98, 41.34, 121.53], [-36.02, 41.99, 132.73], 0.95);
}

function grove(out: Builder, full: boolean): void {
  for (const [x, z, high, spread] of [[20, -46, 45.8, 1.94], [28, -66, 49, 2.55], [36, -86, 44.7, 1.42]] as const) {
    const trunk: Vec3 = [x, high - 2, z];
    out.stick(shade, [x, 34, z], trunk, 0.45, 0.46, undefined, 0.47);
    const h = (high - 37) * 0.43;
    if (!full) {
      out.turned(pine, [[spread, high - 2 * h], [0, high]], x, z, 5);
      continue;
    }
    crown(out, pine, [x, high - h, z], spread, h, spread * 0.88, x, 0.88, 8);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      const r = spread * (1.04 - i / 14);
      const y = high - h * (1.83 - i * 0.181);
      const tip: Vec3 = [x + r * Math.cos(a), y + 0.72, z + r * Math.sin(a)];
      out.stick(shade, [x, y - 0.64, z], tip, 0.17, 0.16, undefined, 0.49);
      crown(out, pine, tip, 0.41 + r * 0.55, 0.61 + r * 0.53, 0.38 + r * 0.52, x * 17 + i, 0.81 + 0.18 * hash(x, i, 3));
    }
  }
  if (!full) return;
  for (const [cx, cz, width, depth, count] of [[-27, -4, 12, 61, 33], [0, -48, 35, 12, 37], [-12, 54, 33, 24, 41], [-43, 62, 18, 31, 34], [-5, -83, 42, 27, 28]] as const) {
    for (let i = 0; i < count; i++) {
      const x = cx + (hash(i, count, 1) - 0.5) * width;
      const z = cz + (hash(i, count, 2) - 0.5) * depth;
      const a = 0.18 + (hash(i, count, 3) - 0.5) * 1.7;
      const w = 0.69 + 1.86 * hash(i, count, 4);
      const d = 0.52 + 0.63 * hash(i, count, 5);
      out.block(i % 4 ? marble : shade, [x, 35.4, z], [w * Math.cos(a), 0, -w * Math.sin(a)], [0, 1.84 + hash(i, count, 6) * 0.93, 0],
        [d * Math.sin(a), 0, d * Math.cos(a)], 0.8 + 0.19 * hash(i, count, 7));
    }
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  acropolis(out, detail === "full");
  gateway(out, detail);
  erechtheion(out, detail);
  temple(out, detail);
  grove(out, detail === "full");
  return out.done();
}

export const parthenon: Landmark = {
  id: "parthenon",
  name: { en: "Parthenon", ja: "パルテノン神殿" },
  place: { en: "Athens, Greece", ja: "ギリシャ・アテネ" },
  year: -432,
  height: 56,
  heightSource: {
    en: "English Wikipedia gives the temple as 13.72 m high; the rock below it was measured on a photograph",
    ja: "英語版ウィキペディアによる神殿の高さは13.72m。下の岩山は写真から測定",
  },
  at: { lon: 23.7267, lat: 37.9715 },
  turn: 257,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Jakub Hałun (CC BY 4.0), A.Savin (CC BY-SA 3.0) and George E. Koronaios (CC BY-SA 2.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのJakub Hałun（CC BY 4.0）、A.Savin（CC BY-SA 3.0）、George E. Koronaios（CC BY-SA 2.0）の写真をなぞって作成。寸法は英語版ウィキペディアによります",
    },
    basedOn: {
      en: "The Acropolis from the southwest, the west and east ends of the roofless Parthenon and its floor plan, with the Propylaea, the Temple of Athena Nike and the Erechtheion",
      ja: "南西から見たアクロポリスと、屋根を失ったパルテノン神殿の西と東からの写真、平面図をもとに、前門、アテナ・ニケ神殿、エレクテイオンも描きました",
    },
  },
  tags: ["monument", "temple", "greece", "acropolis"],
  build,
};
