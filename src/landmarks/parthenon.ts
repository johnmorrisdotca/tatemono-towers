import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import { column } from "../parts/column.ts";
import type { Detail, Landmark } from "../types.ts";
import { hash } from "../vec.ts";

const marble = "parthenonMarble";
const shade = "parthenonMarbleShade";
const rock = "parthenonRock";
const sides = [-1, 1] as const;
const tau = Math.PI * 2;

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
          for (const k of [0, 1]) {
            if (k && hash(j, nz + 8, 1) < 0.2) continue;
            const lean = 0.22 * (hash(j, k, nz + 3) - 0.5) + (k ? -0.09 : 0.09);
            const x = mid + (k ? 0.19 : -0.19) + 0.12 * (hash(j, k, nz + 5) - 0.5);
            const hip = 52.24 + 0.16 * hash(j, k, nz + 7);
            const limb = (u0: number, y0: number, u1: number, y1: number, width: number): void => {
              out.stick(marble, at(u0, y0, 0.872), at(u1, y1, 0.884), width, 0.09, [nx, 0, nz], tone * (0.93 + 0.1 * hash(j, k, 6)));
            };
            limb(x, hip - 0.04, x + lean, hip + 0.36, 0.31);
            limb(x - 0.04, hip + 0.02, x - 0.15 - lean, 51.86, 0.16);
            limb(x + 0.04, hip + 0.02, x + 0.13, 51.88 + 0.12 * hash(j, k, 2), 0.15);
            if (hash(j, k, nz + 9) < 0.7) limb(x + lean * 0.8, hip + 0.3, x + lean + (k ? -0.24 : 0.24), hip + 0.12 + 0.34 * hash(j, k, 4), 0.11);
            if (hash(j, k, nz + 11) < 0.6) crown(out, marble, at(x + lean * 1.15, hip + 0.45, 0.885), 0.12, 0.13, 0.08, j * 7 + k + nz, tone, 5);
          }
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

// The temple's own platform starts here; everything above is measured from the rock it stands on.
const LIFT = 38;

// A small patch of the bare rock, and the marble blocks and column drums lying about on it.
function ground(out: Builder, full: boolean): void {
  const count = full ? 56 : 16;
  const rings = full ? [0.6, 0.68, 0.76, 0.84, 0.92, 1] : [0.7, 1];
  const at = (i: number, k: number): Vec3 => {
    const n = i % count;
    const a = ((n + (k % 2) * 0.5) * tau) / count;
    const reach = (rings[k]! + (full && k < rings.length - 1 ? 0.05 * (hash(n, k, 3) - 0.5) : 0))
      * (0.91 + 0.18 * hash(n, 3, 7));
    const c = Math.cos(a);
    const s = Math.sin(a);
    const y = k === 0 ? 0.2 : k === rings.length - 1 ? 0 : 0.08 + 0.62 * hash(n, k, 2) ** 2;
    return [24.5 * reach * Math.sign(s) * Math.abs(s) ** 0.6, y, 45 * reach * Math.sign(c) * Math.abs(c) ** 0.6];
  };
  for (let i = 0; i < count; i++) {
    out.tri(rock, [0, 0.2, 0], at(i, 0), at(i + 1, 0));
    for (let k = 1; k < rings.length; k++) {
      out.tri(rock, at(i, k - 1), at(i, k), at(i + 1, k), 0.8 + 0.3 * hash(i, k, 4));
      out.tri(rock, at(i, k - 1), at(i + 1, k), at(i + 1, k - 1), 0.82 + 0.28 * hash(i, k, 5));
    }
  }
  const blocks = full ? 210 : 16;
  for (let i = 0; i < blocks; i++) {
    const a = (i * 2.399963 + 0.3 * hash(i, 1, 1)) % tau;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const far = 0.72 + 0.22 * hash(i, 2, 1);
    const x = 24.5 * far * Math.sign(s) * Math.abs(s) ** 0.6;
    const z = 45 * far * Math.sign(c) * Math.abs(c) ** 0.6;
    const long = 0.6 + 2.5 * hash(i, 3, 1) ** 2;
    const deep = 0.45 + 0.9 * hash(i, 4, 1);
    const high = 0.3 + 0.75 * hash(i, 5, 1);
    if (Math.abs(x) < 17.4 + long / 2 && Math.abs(z) < 36.8 + long / 2) continue;
    const turn = hash(i, 6, 1) * tau;
    const [u, v] = [Math.cos(turn), Math.sin(turn)];
    const tone = 0.74 + 0.36 * hash(i, 7, 1);
    if (hash(i, 8, 1) < 0.12) {
      out.turned(marble, [[0.86, 0.2], [0.9, 0.8 + high], [0, 0.8 + high]], x, z, full ? 20 : 6, () => tone);
      continue;
    }
    out.block(i % 4 ? marble : shade, [x - (u * long + v * deep) / 2, 0.2, z - (v * long - u * deep) / 2],
      [u * long, 0, v * long], [0, high, 0], [-v * deep, 0, u * deep], tone);
    if (full && hash(i, 9, 3) < 0.3) {
      out.block(marble, [x - 0.3, 0.2 + high, z - 0.25], [0.6 + 0.5 * u, 0, 0.2 * v], [0, 0.25 + 0.3 * hash(i, 1, 9), 0], [-0.2 * v, 0, 0.55], tone + 0.05);
    }
  }
}

function lower(mesh: Mesh): Mesh {
  for (const group of mesh.groups) {
    if (group.copies) for (let i = 10; i < group.copies.length; i += 13) group.copies[i]! -= LIFT;
    else for (let i = 1; i < group.positions.length; i += 3) group.positions[i]! -= LIFT;
  }
  return mesh;
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  temple(out, detail);
  const mesh = lower(out.done());
  const floor = new Builder();
  ground(floor, detail === "full");
  return { groups: [...mesh.groups, ...floor.done().groups] };
}

export const parthenon: Landmark = {
  id: "parthenon",
  name: { en: "Parthenon", ja: "パルテノン神殿" },
  place: { en: "Athens, Greece", ja: "ギリシャ・アテネ" },
  year: -432,
  height: 18,
  heightSource: {
    en: "English Wikipedia: 13.72 m to the top of the entablature; the steps and pediment measured on photographs",
    ja: "英語版ウィキペディア：上の横材の上端まで13.72m。階段と三角の壁は写真から測定",
  },
  at: { lon: 23.7267, lat: 37.9715 },
  turn: 257,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Jakub Hałun (CC BY 4.0), A.Savin (CC BY-SA 3.0), George E. Koronaios (CC BY-SA 2.0) and PinterPandai.com (CC BY-SA 4.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのJakub Hałun（CC BY 4.0）、A.Savin（CC BY-SA 3.0）、George E. Koronaios（CC BY-SA 2.0）、PinterPandai.com（CC BY-SA 4.0）の写真をなぞって作成。寸法は英語版ウィキペディアによります",
    },
    basedOn: {
      en: "The roofless temple on its three steps, with eight columns at each end and seventeen along each side, the broken pediments and the loose marble blocks lying on the rock round it",
      ja: "屋根を失った神殿を3段の土台とともに描きました。正面と裏に8本、両側に17本の柱があり、欠けた三角の壁と、まわりの岩の上に残る大理石のかたまりも描いています",
    },
  },
  tags: ["monument", "temple", "greece", "athens"],
  build,
};
