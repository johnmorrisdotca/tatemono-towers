import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";
import { hash } from "../vec.ts";

const marble = "parthenonMarble";
const shade = "parthenonMarbleShade";
const rock = "parthenonRock";
const sides = [-1, 1] as const;
const tau = Math.PI * 2;

const rust = "parthenonOxide";
const ash = "parthenonCrust";
const fresh = "parthenonRepair";
type Face = (u: number, y: number, depth: number) => Vec3;

function noise(seed: number, x: number, y: number): number {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const ease = (t: number): number => t * t * (3 - 2 * t);
  const u = ease(x - i);
  const v = ease(y - j);
  const row = (n: number): number => (1 - u) * hash(seed, i, n) + u * hash(seed, i + 1, n);
  return (1 - v) * row(j) + v * row(j + 1);
}

function patina(wet: number, soot: number): MaterialName {
  if (soot > 0.74) return ash;
  return wet > 0.74 ? rust : wet > 0.56 ? "parthenonVein" : wet > 0.39 ? shade : marble;
}

// A fractured rim, with the deepest loss at a corner and a bite along the exposed edge.
function chipped(out: Builder, at: Face, l: number, r: number, back: number, front: number,
  y: number, h: number, seed: number, tone: number, rise = 0, underside = false): void {
  const w = r - l;
  const d = front - back;
  const cut = (k: number): number => Math.min(0.16 * w, 0.023 + 0.21 * hash(seed, k, 4) ** 2);
  const middle = 0.32 + 0.36 * hash(seed, 0, 9);
  const plan = [
    [l, front - cut(0)], [l + cut(1), front], [l + w * (middle - 0.12), front],
    [l + w * middle, front - cut(2) * 0.48], [l + w * (middle + 0.09), front],
    [r - cut(3), front], [r, front - cut(4)], [r, back + cut(5)],
    [r - cut(6), back], [l + cut(7), back], [l, back + cut(8)],
  ] as const;
  const top = (u: number): number => y + ((u - l) / w) * rise;
  const rings = plan.map(([u, v], k) => {
    const loss = (k === 3 ? 0.36 : 0.02) + 0.55 * hash(seed, k, 12) ** 3;
    const inset = Math.min(0.16, h * loss);
    const x = u + ((l + r - 2 * u) / w) * inset;
    const z = v + ((back + front - 2 * v) / d) * inset;
    const low = top(u);
    const scar = at(u, low + h * (underside ? loss : 1 - loss), v);
    const edge = at(x, top(x) + (underside ? 0 : h * (1 - 0.16 * loss)), z);
    return underside ? [edge, scar, at(u, low + h, v)] as const : [at(u, low, v), scar, edge] as const;
  });
  const centre = (l + r) / 2;
  const base = at(centre, top(centre), (front + back) / 2);
  const cap = at(centre, top(centre) + h, (front + back) / 2);
  rings.forEach(([a, b, c], i) => {
    const [p, q, t] = rings[(i + 1) % rings.length]!;
    const stain = hash(seed, i, 15);
    const m = patina(stain, hash(seed, i, 16));
    out.tri(shade, base, p, a, tone * 0.65);
    out.quad(m, a, p, q, b, tone * (underside ? 0.67 : 0.98 - 0.22 * stain));
    out.quad(underside ? m : marble, b, q, t, c, tone * (0.82 + 0.23 * hash(seed, i, 14)));
    out.tri(marble, cap, c, t, tone);
  });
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
  shaft(out, x, z, 40, levels, 0.95, 0.74, id, true);
  out.turned(shade, [[0.729, 49.54], [0.75, 49.62], [0.795, 49.66], [0.78, 49.71], [0.974, 49.94], [1.015, 50.075]], x, z, 20,
    (i, k) => [0.64, 0.98, 0.57, 0.82, 0.93][i]! * (0.52 + 0.56 * noise(id, k * 0.84, i * 0.35)));
  const at: Face = (u, y, d) => [x + u, y, z + d];
  chipped(out, at, -1.055, 1.055, -1.055, 1.055, 50.075, 0.355, id, 0.95, 0, true);
}

function shaft(out: Builder, x: number, z: number, foot: number, beds: number[], base: number,
  neck: number, seed: number, outer: boolean, stump = false): void {
  const height = beds[beds.length - 1]!;
  const end = Math.abs(z) === 33.72;
  const point = (k: number, h: number): Vec3 => {
    const a = (k % 40) * tau / 40;
    const t = h / height;
    const radius = base + (neck - base) * t + (stump ? 0 : Math.sin(Math.PI * t) * 0.025);
    const r = radius * (k % 2 ? 0.932 : 1);
    return [x + r * Math.sin(a), foot + h, z + r * Math.cos(a)];
  };
  for (let k = 0; k < 40; k++) {
    const a = (k + 0.5) * tau / 40;
    const exposed = end ? z * Math.cos(a) > 0 : x * Math.sin(a) > 0;
    const run = 0.8 + 6.9 * hash(seed, Math.floor(k / 2), 31);
    const wash = (h: number): number => stump ? 0 : Math.max(0, 1 - (height - h) / run);
    const wet = (h: number): number => 0.58 * noise(seed, k * 0.24, h * 0.3)
      + 0.32 * noise(seed + 17, k * 0.27, h * 0.17) + 0.34 * wash(h);
    const value = (h: number, side: number): number => {
      const ridge = (k + side) % 2 === 0;
      const light = ridge ? (side ? 1.04 : 1.22) : (side ? 0.64 : 0.46);
      return light * (1.2 - 0.49 * wet(h) - 0.25 * wash(h) + 0.12 * (noise(seed, k, h * 2.7) - 0.5));
    };
    const band = (lo: number, hi: number, joint: boolean): void => {
      const h = (lo + hi) / 2;
      const m = patina(wet(h), noise(seed + 9, k * 0.17, h * 0.3));
      out.skin(m, [[point(k, lo), point(k + 1, lo)], [point(k, hi), point(k + 1, hi)]], {
        closed: false, shade: (i, j) => value(i ? hi : lo, j) * (joint ? 0.71 : 1),
      });
    };
    for (let i = 1; i < beds.length; i++) {
      const from = beds[i - 1]!;
      const to = beds[i]!;
      const joint = outer && i + 1 < beds.length ? 0.004 + 0.003 * hash(seed, i, 3) : 0;
      const high = to - joint;
      if (outer && exposed && (z === -33.72 || i === 9)) {
        const split = from + (high - from) * (0.34 + 0.32 * hash(seed, 33, i));
        band(from, split, false);
        band(split, high, false);
      } else band(from, high, false);
      if (joint) band(high, to, true);
    }
    if (stump) out.tri(marble, [x, foot + height, z], point(k, height), point(k + 1, height), 0.86);
  }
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
          const seam = (k: number): number => k * w - half + (k && k < count ? 0.36 * (hash(k, level, 24) - 0.5) : 0);
          const u = seam(i);
          const v = seam(i + 1) - 0.019;
          const tone = 0.78 + 0.22 * hash(i, level, end ? 1 : 2);
          const at: Face = (a, h, d) => end ? [s * a, h, s * (z + d)] : [s * (x + d), h, -s * a];
          const rim = (a: number, k: number) => {
            const chip = 0.015 + 0.1 * hash(i, level, k) ** 2;
            const d = 0.028 + 0.05 * hash(k, i, level);
            return [at(a, y + 0.013, d), at(a, high - chip, d), at(a, high + 0.008, -chip),
              at(a, high + 0.008, -0.66)] as const;
          };
          const cuts = [rim(u, 1), rim(u + (v - u) * (0.23 + 0.54 * hash(i, level, 7)), 2), rim(v, 3)];
          for (let k = 0; k < 2; k++) {
            const [a, b, c, d] = cuts[k]!;
            const [p, q, t, f] = cuts[k + 1]!;
            out.quad(patina(hash(i, level, 12), hash(k, level, i)), a, p, q, b, tone);
            out.quad(marble, b, q, t, c, tone * (0.66 + 0.4 * hash(i, k, level)));
            out.quad(marble, c, t, f, d, tone);
          }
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

// The worn metopes retain a rider's trunk, the haunch and the sweep of a horse's neck.
function metope(out: Builder, at: Face, l: number, r: number, h: number, seed: number, end: boolean): void {
  const n = end ? 10 : 4;
  const lean = 0.36 * (hash(seed, 1, 0) - 0.5);
  const rear = hash(seed, 2, 0);
  const turn = hash(seed, 3, 0) < 0.5;
  const wear = hash(seed, 4, 0);
  const depth = wear < 0.19 ? 0.018 : 0.075 + 0.037 * wear;
  const rows = Array.from({ length: n + 1 }, (_, j) => Array.from({ length: n + 1 }, (_, i) => {
    const x = turn ? 1 - i / n : i / n;
    const y = j / n;
    const swell = (u: number, v: number, w: number, t: number, slope = 0): number => {
      const a = x - u;
      const b = y - v;
      return Math.exp(-0.5 * (((a + slope * b) / w) ** 2 + ((b - slope * a) / t) ** 2));
    };
    const neck = 0.49 + 0.23 * rear;
    const horse = Math.max(swell(0.28, 0.36, 0.17, 0.145), swell(0.48, 0.4, 0.23, 0.105, rear * 0.3),
      swell(0.66, neck - 0.09, 0.085, 0.19, 0.32), swell(0.78, neck, 0.115, 0.071, -0.44),
      0.64 * swell(0.24, 0.21, 0.056, 0.13, -0.54), 0.67 * swell(0.68, 0.27, 0.065, 0.14, 0.58));
    const man = Math.max(swell(0.4 + lean, 0.62, 0.1, 0.16, -lean * 3),
      swell(0.4 + lean * 1.4, 0.81, 0.076, 0.086), swell(0.49 + lean, 0.63, 0.15, 0.052, rear - 0.5),
      swell(0.46, 0.31, 0.068, 0.17, -0.42));
    const relief = Math.max(horse, man) * (0.42 + 0.75 * noise(seed, x * 4, y * 4));
    const edge = Math.min(1, 7 * x, 7 * (1 - x), 7 * y, 7 * (1 - y));
    return at(l + (r - l) * i / n, 51.81 + (h - 0.09) * y, 0.869 + depth * edge * relief);
  }));
  out.skin(shade, rows, { closed: false, shade: (j, i) => {
    const p = rows[j]![i]!;
    const height = end ? Math.abs(p[2]) - 33.72 : Math.abs(p[0]) - 14.4;
    return 0.67 + 0.24 * noise(seed, i * 0.53, j * 0.55) + 2 * (height - 0.869) - 0.17 * (j / n) ** 5;
  } });
}

function architrave(out: Builder, at: Face, a: number, b: number, seed: number, end: boolean, repair: boolean): void {
  const cols = end ? 14 : 7;
  const rows = end ? 5 : 3;
  const grid = Array.from({ length: rows + 1 }, (_, j) => Array.from({ length: cols + 1 }, (_, i) => {
    const u = (i + (i && i < cols ? 0.61 * (hash(seed, j, i) - 0.5) : 0)) / cols;
    const v = (j + (j && j < rows ? 0.52 * (hash(seed, i, j) - 0.5) : 0)) / rows;
    return at(a + (b - a) * u, 50.43 + v * 1.222, 0.93);
  }));
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const seam = i === 0 || i === cols - 1;
      const stain = noise(seed, 0.23 * i, 0.15 * j) + (seam ? 0.18 : 0);
      const m = repair ? fresh : patina(stain, noise(seed + 8, i * 0.14, j * 0.2));
      const tone = repair ? 0.99 : 1 - 0.22 * stain - (j === rows - 1 ? 0.19 : 0);
      const p = grid[j]!;
      const q = grid[j + 1]!;
      out.tri(m, p[i]!, p[i + 1]!, q[i + 1]!, tone);
      out.tri(m, p[i]!, q[i + 1]!, q[i]!, tone * (0.86 + 0.21 * hash(seed, i, j)));
    }
  }
  if (repair) return;
  for (let k = 0; k < (end ? 26 : 5); k++) {
    const u = a + 0.11 + (b - a - 0.22) * hash(seed, k, 41);
    const y = 51.59 - 1.07 * hash(seed, k, 42) ** 2;
    const w = 0.009 + 0.042 * hash(seed, k, 43) ** 3;
    const p = at(u - w, y, 0.935);
    const q = at(u + w, y + w * 0.17, 0.935);
    out.tri("parthenonDark", p, q, at(u - w * 0.38, y + w * 1.27, 0.935), 0.69);
    out.tri(ash, q, p, at(u + w * 0.61, y - w * 0.87, 0.935), 0.85);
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
    const pale = nx > 0 && i >= 4 && i <= 11 && i % 3 !== 0;
    const seed = 101 + i + 30 * nx + 60 * nz;
    const tone = (pale ? 1.04 : 0.78) + 0.16 * hash(i, nx + 2, nz + 2);
    const p = at(a, 50.43, -0.92);
    const q = at(b - 0.012, 50.43, -0.92);
    const t = at(a, 51.652, -0.92);
    const f = at(b - 0.012, 51.652, -0.92);
    const l = at(a, 50.43, 0.93);
    const r = at(b - 0.012, 50.43, 0.93);
    out.quad(shade, q, p, t, f, tone);
    out.quad(shade, p, q, r, l, tone * 0.69);
    out.quad(ash, p, l, at(a, 51.652, 0.93), t, tone);
    out.quad(ash, r, q, f, at(b - 0.012, 51.652, 0.93), tone);
    architrave(out, at, a, b - 0.012, seed, end, pale);
    stone(pale ? fresh : shade, a, b - 0.018, 51.652, 0.128, -0.93, 1.005, tone);
    if (end || i < 4 || i > 11) {
      stone(shade, a, b, 50.43, 0.09, -0.58, 0.58, 0.71);
      for (const offset of [-0.28, 0.28]) {
        const u = (a + b) / 2 + offset;
        out.pane("parthenonDark", at(u, 51.026, 0.936), [nz * 0.067, 0, -nx * 0.067], [0, 0.075, 0], 0.48);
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
        stone(shade, u + 0.421, v - 0.421, 51.81, h - 0.09, 0.809, 0.862, tone * 0.94);
        metope(out, at, u + 0.421, v - 0.421, h, 217 + j + 40 * nx + 80 * nz, end);
      }
    }
    if (missing) continue;
    stone(shade, u - 0.416, u + 0.416, 51.78, h, 0.78, 0.947, 0.75);
    for (const s of [-0.266, 0, 0.266]) {
      out.rib(patina(hash(j, Math.round(10 * s) + 3, nz + 4), 0), at(u + s, 51.78, 0.94),
        at(u + s, 51.78 + h - 0.085, 0.94), 0.187, 0.095, [nx, 0, nz]);
    }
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
    const bitten = end && (nz < 0 ? j === 5 || j === 12 : j === 3 || j === 10);
    const reach = bitten ? 1.21 : 1.51 + 0.085 * hash(j, 2, 9);
    stone(shade, l, r - 0.022, 53.13, 0.188, -0.99, reach - 0.13, tone * 0.68);
    const seed = 380 + j + 40 * nx + 80 * nz;
    chipped(out, at, l + 0.007, r - 0.015, -1.02, reach, 53.318,
      bitten ? 0.21 : 0.382 - 0.095 * hash(seed, 2, 8) ** 3, seed, tone);
    for (const mid of [u, b]) {
      if (mid > edge || mid < -edge) continue;
      stone(marble, mid - 0.402, mid + 0.402, 53.024, 0.11, 0.92, reach - 0.16, tone * 0.88);
    }
  }
}

function pediment(out: Builder, full: boolean, sign: number): void {
  const west = sign > 0;
  const at = (u: number, y: number, d: number): Vec3 => [sign * u, y, sign * (33.72 + d)];
  const carving = (x: number, y: number, z: number, rx: number, ry: number, rz: number, angle = 0, tone = 0.94): void => {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const rows = Array.from({ length: 6 }, (_, j) => {
      const b = (j / 5 - 0.5) * Math.PI;
      return Array.from({ length: 8 }, (_, k) => {
        const a = k * tau / 8;
        const u = rx * Math.sin(a) * Math.cos(b);
        const v = ry * Math.sin(b);
        return at(x + u * c - v * s, y + u * s + v * c, z + rz * Math.cos(a) * Math.cos(b));
      });
    });
    out.skin(marble, rows, { shade: (j, k) => tone * (0.58 + 0.06 * j + 0.19 * noise(Math.round(100 * x), k * 0.6, j * 0.5)) });
  };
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
        carving(x, y, 1.02, w, h, 0.4, 0.08 * Math.sin(x), 0.88);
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
        if (full && h > 0.2) {
          chipped(out, at, x, x + width, back, front, y, h, 510 + s * 10 + i, tone, height(r) - height(l));
        } else {
          out.block(marble, at(x, y, back), [sign * width, height(r) - height(l), 0], [0, h, 0], [0, 0, sign * (front - back)], tone + 0.03);
        }
      };
      lip(l, height(l) - 0.41, 0.41, -0.8, 1.44 - inset);
      if (full) lip(l, height(l) - 0.38, 0.104, 1.32 - inset, 1.56 - inset);
    }
  }
  if (!full) return;
  // In the east pediment the bent knee rises in front of the reclining figure.
  carving(-11.57, 53.76, 1.04, 0.87, 0.112, 0.3, 0.04);
  carving(-10.65, 53.82, 1.02, 0.31, 0.16, 0.25, -0.36);
  carving(-9.41, 53.77, 0.97, 0.91, 0.15, 0.31);
  carving(-8.66, 53.88, 1.02, 0.39, 0.175, 0.24, 0.48);
  carving(-8.45, 54.025, 1.04, 0.225, 0.163, 0.21, 0.34);
  carving(-8.39, 54.225, 1.09, 0.122, 0.148, 0.137, 0.23);
  carving(-8.215, 53.9, 1.16, 0.205, 0.077, 0.077, -1.1);
  carving(-8.36, 53.765, 1.22, 0.23, 0.064, 0.09, 0.04);
  carving(-8.82, 53.97, 1.2, 0.235, 0.073, 0.08, 0.42);
  carving(-9.15, 53.894, 1.22, 0.239, 0.107, 0.127, -0.52);
  carving(-9.51, 53.859, 1.23, 0.248, 0.084, 0.1, 0.59);
  carving(-9.79, 53.74, 1.24, 0.125, 0.066, 0.097);
  // The team of Selene sinks below the sill.
  carving(12.68, 53.742, 0.97, 0.71, 0.103, 0.29, -0.05);
  for (let i = 0; i < 2; i++) {
    const u = 10.44 + i * 0.78;
    const y = 53.932 - i * 0.089;
    const d = 1.14 - i * 0.13;
    carving(u - 0.062, y - 0.118, d, 0.248, 0.153, 0.178, 0.82);
    carving(u + 0.065, y, d, 0.156, 0.143, 0.146, -0.38);
    carving(u + 0.231, y - 0.064, d, 0.241, 0.088, 0.112, -0.43);
    carving(u + 0.412, y - 0.151, d, 0.106, 0.081, 0.112, -0.39);
    carving(u + 0.12, y + 0.023, d + 0.123, 0.055, 0.034, 0.03, -0.36, 0.63);
    carving(u - 0.05, y + 0.13, d + 0.056, 0.096, 0.039, 0.043, -0.84);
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
        const shift = (k: number): number => full && k > 0 && k < steps && profile[k - 1]! > j && profile[k]! > j
          ? (j % 2 ? 0.62 : -0.47) + 0.51 * (hash(k, j, 8) - 0.5) : 0;
        const start = inset + shift(i);
        const wet = noise(609 + s, i * 0.81, j * 0.32);
        const m = full ? patina(wet, hash(i, j, 19)) : shade;
        out.block(m, [x - w / 2, y, z + start], [w, 0, 0], [0, full ? 0.797 : h * 0.8, 0],
          [0, 0, length + shift(i + 1) - 0.013 - start], 1 - 0.22 * wet);
      }
    }
    for (const hand of sides) {
      const n = full ? 10 : 1;
      for (let j = 0; j < n; j++) {
        const from = 40 + (8 * j) / n;
        const z = s * 23.36;
        const w = 6.68 - (s < 0 && j > 6 ? (j - 6) * 1.26 : 0);
        const seed = 640 + 8 * hand + s;
        const count = full ? Math.ceil(w / 2.63) : 1;
        const seam = (k: number): number => w * k / count + (k && k < count ? 0.98 * (hash(seed, k, j) - 0.5) : 0);
        for (let k = 0; k < count; k++) {
          const u = seam(k);
          const len = seam(k + 1) - u - (full ? 0.015 : 0);
          const wet = noise(seed, k, j * 0.36);
          const d = full ? 0.052 * hash(seed, k, j) : 0;
          const m = full ? patina(wet, hash(seed, j, k)) : shade;
          out.block(m, [hand * (9.48 - u), from, z - 1.1 + d], [-hand * len, 0, 0], [0, 8 / n - 0.008, 0],
            [0, 0, 2.2 - 2 * d], 0.99 - 0.17 * wet);
        }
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
        const neck = 40.31 + h - 0.82;
        shaft(out, u, z, 40.31, Array.from({ length: 9 }, (_, j) => (h - 0.82) * j / 8), 0.82, 0.697, 661 + i, false);
        out.turned(shade, [[0.697, neck], [0.75276, neck + 0.0984], [0.984, neck + 0.41]], u, z, 16,
          (_, k) => 0.56 + 0.37 * noise(661 + i, k * 0.78, 3));
        out.block(marble, [u - 1.0168, neck + 0.41, z - 1.0168], [2.0336, 0, 0], [0, 0.41, 0], [0, 0, 2.0336], 0.83);
      } else {
        const n = Math.ceil(h);
        shaft(out, u, z, 40.31, Array.from({ length: n + 1 }, (_, j) => h * j / n), 0.83, 0.83 - 0.017 * h, 681 + i, false, true);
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

function fragment(out: Builder, at: Face, w: number, d: number, h: number, seed: number, tone: number): void {
  const nick = (k: number): number => 0.04 + 0.33 * hash(seed, k, 70);
  const rim = [[0, 1 - nick(0)], [nick(1), 1], [1 - nick(2), 1], [1, 1 - nick(3)],
    [1, nick(4)], [1 - nick(5), 0], [0, 0]] as const;
  const vertices = rim.map(([u, v], i) => {
    const loss = 0.44 * hash(seed, i, 71) ** 2;
    return [at(w * u, 0, d * v), at(w * (u + (0.5 - u) * loss), h * (1 - loss), d * (v + (0.5 - v) * loss))] as const;
  });
  const cap = at(w * 0.5, h, d * 0.5);
  vertices.forEach(([a, b], i) => {
    const [p, q] = vertices[(i + 1) % vertices.length]!;
    const m = patina(hash(seed, i, 72), hash(seed, i, 73));
    out.tri(m, a, p, q, tone * 0.74);
    out.tri(m, a, q, b, tone);
    out.tri(marble, cap, b, q, tone * (0.73 + 0.31 * hash(seed, i, 74)));
  });
}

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
  let flutedDrums = 0;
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
      if (!full) {
        out.turned(marble, [[0.86, 0.2], [0.9, 0.8 + high], [0, 0.8 + high]], x, z, 6, () => tone);
        continue;
      }
      const fluted = (Math.abs(z) > 35 || i % 4 === 0) && flutedDrums < 15;
      if (fluted) flutedDrums++;
      const n = fluted ? 40 : 11;
      const rim = Array.from({ length: n }, (_, k) => {
        const angle = turn + tau * k / n;
        const radius = fluted && k % 2 ? 0.93 : 1;
        const loss = 0.32 * noise(800 + i, k * 0.34, 2) ** 3 + 0.084 * hash(i, k, 83);
        const p = (r: number, y: number): Vec3 => [x + r * radius * Math.sin(angle), y, z + r * radius * Math.cos(angle)];
        return [p(0.86, 0.2), p(0.9 - 0.44 * loss, 0.8 + high - loss)] as const;
      });
      const tip: Vec3 = [x, 0.8 + high, z];
      rim.forEach(([a, b], k) => {
        const [p, q] = rim[(k + 1) % n]!;
        const m = patina(noise(i, k * 0.36, 8), hash(i, k, 80));
        out.quad(m, a, p, q, b, tone * (fluted && k % 2 ? 0.61 : 0.93));
        out.tri(marble, tip, b, q, tone * (0.64 + 0.39 * hash(i, k, 82)));
      });
      continue;
    }
    const x0 = x - (u * long + v * deep) / 2;
    const z0 = z - (v * long - u * deep) / 2;
    if (!full) {
      out.block(i % 4 ? marble : shade, [x0, 0.2, z0], [u * long, 0, v * long], [0, high, 0], [-v * deep, 0, u * deep], tone);
      continue;
    }
    fragment(out, (a, y, b) => [x0 + u * a - v * b, 0.2 + y, z0 + v * a + u * b], long, deep, high, 850 + i, tone);
    if (hash(i, 9, 3) < 0.3) {
      fragment(out, (a, y, b) => [x - 0.3 + a - 0.2 * v * b, 0.2 + high + y, z - 0.25 + 0.2 * v * a + 0.55 * b],
        0.6 + 0.5 * u, 1, 0.25 + 0.3 * hash(i, 1, 9), 1100 + i, tone + 0.05);
    }
  }
}

// Sun on marble evens out most of the difference between a stained face and a clean one.
function soften(mesh: Mesh): Mesh {
  for (const group of mesh.groups) {
    if (group.material === "parthenonDark") continue;
    group.shades = group.shades.map((value) => 1 - (1 - value) * 0.45);
    if (group.copies) for (let i = 12; i < group.copies.length; i += 13) group.copies[i] = 1 - (1 - group.copies[i]!) * 0.45;
  }
  return mesh;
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
  const mesh = soften(lower(out.done()));
  const floor = new Builder();
  ground(floor, detail === "full");
  const groups = [...mesh.groups, ...floor.done().groups];
  if (detail !== "full") {
    const tone = (v: number): number => v < 0.83 ? 0.78 : v < 0.96 ? 0.9 : 1;
    for (const group of groups) {
      group.shades = group.shades.map(tone);
      const copies = group.copies;
      if (copies) for (let i = 12; i < copies.length; i += 13) copies[i] = tone(copies[i]!);
    }
  }
  return { groups };
}

export const parthenon: Landmark = {
  id: "parthenon",
  name: { en: "Parthenon", ja: "パルテノン神殿" },
  place: { en: "Athens, Greece", ja: "ギリシャ・アテネ" },
  year: -432,
  height: 18,
  heightSource: {
    en: "English Wikipedia: 13.72 m to the top of the entablature; the steps and pediment measured on photographs",
    ja: "ウィキペディア英語版：エンタブラチュア（柱の上の横材）の上端まで13.72m。階段と破風（三角の壁）は写真から測定",
  },
  at: { lon: 23.7267, lat: 37.9715 },
  turn: 257,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Jakub Hałun (CC BY 4.0), A.Savin (CC BY-SA 3.0), George E. Koronaios (CC BY-SA 2.0), PinterPandai.com (CC BY-SA 4.0) and Wolfgang Moroder (CC BY-SA 3.0) and the floor plan by Io Herodotus (CC BY-SA 4.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "Jakub Hałun（CC BY 4.0）、A.Savin（CC BY-SA 3.0）、George E. Koronaios（CC BY-SA 2.0）、PinterPandai.com（CC BY-SA 4.0）、Wolfgang Moroder（CC BY-SA 3.0）の写真と、Io Herodotusの平面図（CC BY-SA 4.0）（いずれもウィキメディア・コモンズ）をなぞって作成。寸法はウィキペディア英語版によります",
    },
    basedOn: {
      en: "The roofless temple on its three steps, with eight columns at each end and seventeen along each side, the broken pediments and the loose marble blocks lying on the rock round it",
      ja: "屋根を失った神殿を3段の基壇とともに描きました。正面と裏に8本、両側に17本の柱があり、欠けた破風と、まわりの岩の上に残る大理石のかたまりも描いています",
    },
  },
  tags: ["monument", "temple", "greece", "athens"],
  status: "real",
  setting: { surroundings: "rock", light: "flood", lamp: "#ffda98" },
  build,
};
