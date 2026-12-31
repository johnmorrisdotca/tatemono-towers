import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

const height = 65;
const stone = "akwSandstone";
const carving = "akwCarving";
const ashlar = "akwAshlar";
const roof = "akwRoof";
const patina = "akwPatina";
const moss = "akwLichen";
const dark = "akwRecess";
const paving = "akwPaving";
const signs = [-1, 1] as const;
const sides = [0, 1, 2, 3] as const;
const bakan = -26;
const summit = 25.6;
const passage = 25.25;
type Face = (x: number, y: number, z: number) => Vec3;
type Course = readonly [number, number, MaterialName, number?];

function face([x, y, z]: Vec3, side = 0, scale = 1): Face {
  const u = [0, 1, 0, -1][side]!;
  const v = [1, 0, -1, 0][side]!;
  return (a, h, b) => [x + scale * (v * a + u * b), y + scale * h, z + scale * (v * b - u * a)];
}

function offset(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function block(out: Builder, p: Face, m: MaterialName, x: number, w: number, lo: number, hi: number, back: number, front: number, shade = 1): void {
  const a = p(x - w / 2, lo, back);
  out.block(m, a, offset(p(x + w / 2, lo, back), a), offset(p(x - w / 2, hi, back), a), offset(p(x - w / 2, lo, front), a), shade);
}

function panel(out: Builder, p: Face, m: MaterialName, x: number, w: number, lo: number, hi: number, z: number, shade = 1): void {
  const a = p(x - w / 2, lo, z);
  out.pane(m, a, offset(p(x + w / 2, lo, z), a), offset(p(x - w / 2, hi, z), a), shade);
}

function grain(i: number): number {
  const n = Math.sin(31.17 * i + 4.7) * 1759.43;
  return n - Math.floor(n);
}

function courses(out: Builder, p: Face, w: number, d: number, rows: readonly Course[], cap: MaterialName): void {
  const ring = (h: number, r: number) => [
    p(-w - r, h, d + r), p(w + r, h, d + r), p(w + r, h, -d - r), p(-w - r, h, -d - r),
  ] as const;
  let last = ring(rows[0]![0], rows[0]![1]);
  for (let j = 1; j < rows.length; j++) {
    const [h, r, m, shade] = rows[j]!;
    const next = ring(h, r);
    for (const i of sides) {
      const k = (i + 1) % 4;
      out.quad(m, last[i], last[k]!, next[k]!, next[i], shade);
    }
    last = next;
  }
  out.quad(cap, ...last);
}

// The mouldings project again at the head of each battered terrace.
function terrace(out: Builder, full: boolean, z: number, w: number, d: number, bottom: number, top: number, batter: number): void {
  const p = face([0, bottom, z]);
  const h = top - bottom;
  if (!full) {
    courses(out, p, w, d, [[0, batter, ashlar], [h, 0, ashlar]], paving);
    return;
  }
  const count = h > 9 ? 5 : Math.round(h / 1.55);
  const rows: Course[] = [[0, batter, ashlar]];
  for (let i = 0; i < count; i++) {
    const y = i * h / count;
    const step = h / count;
    const r = batter * (1 - i / count);
    const inset = r - batter / count;
    rows.push([y + step * 0.12, r, patina], [y + step * 0.24, r - 0.14, stone],
      [y + step * 0.31, inset - 0.19, ashlar], [y + step * 0.76, inset - 0.19, patina],
      [y + step * 0.88, inset, ashlar, 0.72], [y + step, inset, stone]);
    for (const side of sides) {
      const span = side % 2 ? d : w;
      const q = face(p(0, 0, 0), side);
      const n = Math.ceil(span);
      for (let j = 0; j < n; j++) {
        const t = grain(i * 421 + j + side * 0.1 + z);
        const x = (2 * (j + 0.5) / n - 1) * span;
        const depth = (side % 2 ? w : d) + inset - 0.17;
        panel(out, q, t < 0.24 ? moss : t > 0.87 ? "akwOxide" : ashlar, x, 2 * span / n - 0.026,
          y + step * 0.32, y + step * 0.75, depth, 0.43 + 0.52 * t);
        if (h > 9 && j % 2 === 0) {
          panel(out, q, dark, x, 1.44, y + step * 0.37, y + step * 0.69, depth + 0.02);
          panel(out, q, ashlar, x, 1.24, y + step * 0.38, y + step * 0.65, depth + 0.04, 0.76);
        }
      }
    }
  }
  courses(out, p, w, d, rows, paving);
}

function stairs(out: Builder, p: Face, full: boolean, w: number, rise: number, run: number): void {
  const a = w / 2;
  const n = full ? Math.round(rise / (rise > 9 ? 0.3 : 0.26)) : 1;
  for (let i = 0; i < n; i++) {
    const z = run * (1 - i / n);
    const y = rise * i / n;
    const top = rise * (i + 1) / n;
    const back = run * (1 - (i + 1) / n);
    if (full) {
      out.quad(i % 7 === 2 ? moss : ashlar, p(-a, y, z), p(a, y, z), p(a, top, z), p(-a, top, z), 0.48 + 0.34 * grain(i));
      out.quad(stone, p(-a, top, z), p(a, top, z), p(a, top, back), p(-a, top, back), 0.82 + 0.18 * grain(i + w));
    } else out.quad(stone, p(-a, y, z), p(a, y, z), p(a, top, back), p(-a, top, back));
  }
  for (const s of signs) {
    const x = s * a;
    const edge = x + s * (full ? 0.55 : 0);
    const foot = p(edge, 0, run);
    const heel = p(edge, 0, 0);
    out.tri(ashlar, s > 0 ? foot : heel, s > 0 ? heel : foot, p(edge, rise, 0));
    if (!full) continue;
    const b = p(Math.min(x, edge), 0, run);
    out.block(ashlar, b, offset(p(Math.max(x, edge), 0, run), b), offset(p(Math.min(x, edge), 0.55, run), b),
      offset(p(Math.min(x, edge), rise, 0), b), 0.87);
    block(out, p, stone, x + s * 0.27, 0.78, 0, 0.86, run - 0.43, run + 0.45);
  }
}

// Each leaf swells out of a bed joint, then curls up past the eave.
function leaf(out: Builder, p: Face, x: number, y: number, z: number, w: number, h: number, lean: number): void {
  const diamond = (r: number, v: number, d: number) => [
    p(x, y + v, z + d + r), p(x + r, y + v, z + d),
    p(x, y + v, z + d - r), p(x - r, y + v, z + d),
  ];
  const base = diamond(w * 0.37, 0, 0);
  const belly = diamond(w * 0.47, h * 0.48, lean * 0.74);
  const tip = p(x, y + h, z + lean);
  for (const i of sides) {
    const k = (i + 1) % 4;
    out.quad(i === 0 || i === 3 ? stone : ashlar, base[i]!, base[k]!, belly[k]!, belly[i]!, 0.89);
    out.tri(i === 0 ? carving : stone, belly[i]!, belly[k]!, tip, 0.93);
  }
}

// The gable ends flare at the feet and turn in twice above the lintel.
function porch(out: Builder, p: Face, depth: number, ornate: boolean): void {
  panel(out, p, dark, 0, 2.6, 0, 4.9, 0.055, 0.54);
  const normal = offset(p(0, 0, 1), p(0, 0, 0));
  const scale = Math.hypot(...normal);
  for (const s of signs) {
    block(out, p, ashlar, s * 2.04, 1.72, 0, 5.1, -0.12, depth - 0.41, 0.89);
    out.rib(stone, p(s * 1.28, 0, depth - 0.47), p(s * 1.28, 4.32, depth - 0.47), 0.31 * scale, 0.33 * scale, normal);
    out.rib(carving, p(s * 1.64, 0.34, depth - 0.44), p(s * 1.64, 4.21, depth - 0.44), 0.22 * scale, 0.36 * scale, normal);
    out.beam(stone, p(s * 2.48, 0, depth - 0.215), p(s * 2.48, 4.62, depth - 0.215), 0.64 * scale, 0.64 * scale);
    for (const y of [0, 4.12]) {
      block(out, p, carving, s * 2.48, 0.87, y, y + 0.5, depth - 0.63, depth + 0.2, 0.93);
      if (ornate) {
        block(out, p, ashlar, s * 2.48, 0.96, y + 0.12, y + 0.25, depth - 0.68, depth + 0.26);
        panel(out, p, patina, s * 2.48, 0.87, y + 0.27, y + 0.33, depth + 0.215);
        panel(out, p, stone, s * 2.48, 0.87, y + 0.36, y + 0.45, depth + 0.215);
      }
    }
    if (ornate) {
      for (const edge of signs) {
        panel(out, p, ashlar, s * 2.48 + edge * 0.273, 0.065, 0.5, 4.12, depth + 0.12, 0.69);
      }
      for (let i = -2; i <= 2; i++) {
        const x = s * 2.48 + 0.086 * i;
        out.tri(ashlar, p(x - 0.046, 0.5, depth + 0.12), p(x + 0.046, 0.5, depth + 0.12),
          p(x, 0.94 - Math.abs(i) * 0.14, depth + 0.12));
      }
      for (let j = 0; j < 6; j++) {
        const y = 0.43 + j * 0.69;
        panel(out, p, ashlar, s * 1.64, 0.22, y, y + 0.13, depth - 0.066);
      }
    }
  }
  block(out, p, stone, 0, 4.61, 4.04, 4.71, -0.1, depth - 0.09);
  block(out, p, patina, 0, 6.32, 4.61, 4.91, -0.14, depth + 0.23);
  block(out, p, carving, 0, 6.71, 4.91, 5.21, -0.15, depth + 0.33);
  const arc = [[-3.25, 5.21], [-2.68, 5.62], [-2.25, 6.61], [-1.89, 6.97], [-1.48, 7.06],
    [-1.14, 7.72], [-0.63, 8.05], [0, 8.69], [0.63, 8.05], [1.14, 7.72], [1.48, 7.06],
    [1.89, 6.97], [2.25, 6.61], [2.68, 5.62], [3.25, 5.21]] as const;
  for (let i = 1; i < arc.length; i++) {
    const [x, y] = arc[i - 1]!;
    const [u, v] = arc[i]!;
    const a = p(x, y, depth);
    const b = p(u, v, depth);
    out.tri(ashlar, b, a, p(0, 5.15, depth), 0.54 + 0.32 * grain(i));
    out.quad(roof, a, b, p(u, v, -0.4), p(x, y, -0.4), 0.94);
    out.quad(i % 5 === 0 ? ashlar : stone, a, p(x * 0.84, 5.17 + (y - 5.17) * 0.85, depth + 0.21),
      p(u * 0.84, 5.17 + (v - 5.17) * 0.85, depth + 0.21), b, 0.75 + 0.25 * grain(i));
    if (ornate && i % 2) leaf(out, p, x, y - 0.16, depth - 0.12, 0.42, 0.68, 0.15);
  }
  for (const s of signs) leaf(out, p, s * 3.02, 5, depth, 0.74, 1.52, 0.22);
  if (!ornate) return;
  for (let j = -4; j <= 4; j++) {
    const y = 5.23 + 0.043 * Math.abs(j);
    leaf(out, p, j * 0.43, y, depth - 0.06, 0.47, 2.33 - Math.abs(j) * 0.42, 0.21);
    out.tri(carving, p(j * 0.42 - 0.22, 4.56, depth - 0.08), p(j * 0.42, 4.13, depth + 0.08),
      p(j * 0.42 + 0.22, 4.56, depth - 0.08));
  }
}

// The centres of the four faces advance in three steps beyond the corner stones.
const plan = [[-0.72, 0.72], [-0.48, 0.72], [-0.48, 0.87], [-0.27, 0.87], [-0.27, 1],
  [0.27, 1], [0.27, 0.87], [0.48, 0.87], [0.48, 0.72], [0.72, 0.72]] as const;
const tiers = [
  [45.1, 6.47], [48.35, 6.38], [51.65, 5.81], [54.54, 5.13], [57.42, 4.18],
  [59.62, 3.13], [61.22, 2.44], [62.47, 1.86], [63.56, 1.24],
] as const;

function crown(out: Builder, centre: Vec3, scale: number): void {
  const origin = face(centre, 0, scale);
  for (let j = 0; j < tiers.length - 1; j++) {
    const [base, r] = tiers[j]!;
    const [top, next] = tiers[j + 1]!;
    const h = top - base;
    const rows: Course[] = [
      [0, r * 0.93, patina], [0.08, r, ashlar, 0.63], [0.19, r * 1.009, stone],
      [0.26, r * 0.944, ashlar], [0.92, next * 0.92, stone], [1, next * 0.93, patina],
    ];
    for (const side of sides) {
      const p = face(centre, side, scale);
      for (let k = 1; k < plan.length; k++) {
        const [x, z] = plan[k - 1]!;
        const [u, v] = plan[k]!;
        const tone = grain(j * 13 + side * 1.2 + k + centre[0] + centre[2] * 0.15);
        for (let i = 1; i < rows.length; i++) {
          const [a, ra] = rows[i - 1]!;
          const [b, rb, m, shade = 1] = rows[i]!;
          out.quad(m === stone && tone < 0.1 ? moss : m,
            p(x * ra, base + h * a, z * ra), p(u * ra, base + h * a, v * ra),
            p(u * rb, base + h * b, v * rb), p(x * rb, base + h * b, z * rb),
            shade * (0.79 + tone * 0.21));
        }
        if (z === v && j < 6) {
          const a = (x + u) * 0.5;
          const lo = r * 0.944;
          const hi = next * 0.92;
          out.tri(tone < 0.45 ? moss : patina, p(a * lo, base + h * 0.26, z * lo + 0.019),
            p((a + 0.027 + tone * 0.05) * hi, base + h * 0.92, z * hi + 0.019),
            p((a - 0.061) * hi, base + h * 0.92, z * hi + 0.019), 0.86);
        }
      }
      const seed = j + side * 11 + centre[2] + centre[0] * 0.2;
      for (const s of signs) {
        const t = grain(seed + s * 0.19);
        leaf(out, p, s * 0.412 * r, base + 0.14 * h, 0.81 * r, 0.19 * r, (0.43 + t * 0.43) * h, 0.064 * r);
        if (j < 6) leaf(out, p, s * 0.232 * r, base + 0.15 * h, 0.946 * r, 0.133 * r, (0.33 + t * 0.35) * h, 0.045 * r);
      }
      leaf(out, p, 0.669 * r, base + 0.13 * h, 0.69 * r, 0.2 * r, h * (0.59 + 0.58 * grain(seed)), 0.082 * r);
      if (j >= 6) continue;
      const foot = base + 0.21 * h;
      const lintel = base + 0.79 * h;
      const front = 0.962 * r;
      block(out, p, stone, 0, 0.395 * r, foot, lintel, 0.63 * next, front, 0.81 + grain(seed) * 0.18);
      panel(out, p, ashlar, 0, 0.197 * r, foot, lintel, front + 0.017, 0.72);
      for (const s of signs) {
        out.rib(carving, p(s * 0.14 * r, foot, front), p(s * 0.14 * r, lintel, front), r * scale * 0.055, scale * r * 0.044, offset(p(0, 0, 1), centre));
      }
      block(out, p, grain(seed) < 0.19 ? moss : ashlar, 0, r * 0.44, lintel, lintel + h * 0.12, next * 0.73, front + r * 0.035);
      leaf(out, p, 0, foot, front, r * 0.151, h * 0.62, 0.03 * r);
      if (j < 4) {
        for (const s of signs) {
          const a = s * 0.345 * r;
          out.rib(ashlar, p(a, foot, 0.76 * next), p(a, lintel, 0.76 * next),
            0.081 * r * scale, (0.867 * r - 0.76 * next) * scale, offset(p(0, 0, 1), centre));
        }
      }
    }
  }
  const [x, y, z] = origin(0, 0, 0);
  out.turned(carving, [[0.77, 63.38], [1.08, 63.64], [0.98, 63.91], [0.83, 64.09],
    [0.78, 64.52], [0.57, 64.9], [0.41, 65]].map(([r, h]): [number, number] => [r! * scale, y + h! * scale]), x, z, 16,
  (i, k) => 0.71 + 0.29 * grain(i + k * 3.3));
  for (let i = 0; i < 16; i++) {
    const rim = (k: number) => origin(0.41 * Math.sin(k * Math.PI / 8), 65, 0.41 * Math.cos(k * Math.PI / 8));
    out.tri(carving, origin(0, 65, 0), rim(i), rim(i + 1));
  }
}

function tower(out: Builder, full: boolean, x: number, z: number, central: boolean): void {
  const scale = central ? 1 : 0.783;
  const tip = central ? height : 52.35;
  const base = tip - 65 * scale;
  const spring = base + tiers[0][0] * scale;
  const r = tiers[0][1] * scale;
  const p = face([x, summit, z]);
  if (!full) {
    const h = spring - summit;
    const wall = 0.84 * r;
    courses(out, p, wall, wall, [[0, 0, ashlar], [h, 0, ashlar]], ashlar);
    for (const side of sides) {
      const q = face([x, summit, z], side);
      panel(out, q, stone, 0, r, 0, h * 0.74, wall + 0.04);
      out.tri(stone, q(-r / 2, h * 0.74, wall + 0.04), q(r / 2, h * 0.74, wall + 0.04), q(0, h, wall + 0.04));
      panel(out, q, dark, 0, 2.47, 0.5, 5.66, wall + 0.08);
    }
    const profile = [tiers[0], tiers[1], tiers[3], tiers[5], tiers[7]].map(
      ([y, radius]): [number, number] => [radius * scale, base + y * scale],
    );
    out.turned(stone, profile, x, z, 8, (i) => i % 2 === 0 ? 0.81 : 1);
    const [radius, y] = profile[profile.length - 1]!;
    const rim = (i: number): Vec3 => [x + radius * Math.sin(i * Math.PI / 4), y, z + radius * Math.cos(i * Math.PI / 4)];
    for (let i = 0; i < 8; i++) out.tri(stone, rim(i), rim(i + 1), [x, tip, z]);
    return;
  }
  const plinth = central ? 3.8 : 0.86;
  courses(out, p, r * 1.07, r * 1.07, [[0, 0.72, ashlar], [plinth * 0.24, 0.45, stone],
    [plinth * 0.42, 0, patina], [plinth * 0.76, 0, ashlar], [plinth * 0.89, 0.32, patina], [plinth, 0.32, stone]], paving);
  const body = spring - summit;
  courses(out, p, r * 0.69, r * 0.69, [[plinth, 0.48, stone], [plinth + 0.65, 0.18, ashlar],
    [body - 3.4 * scale, 0.18, stone], [body - 3 * scale, 0.55, patina],
    [body - 2.52 * scale, 0.63, carving], [body - 2.31 * scale, 0.27, ashlar],
    [body - 0.45 * scale, 0, stone], [body, 0.11, ashlar]], ashlar);
  for (const side of sides) {
    const q = face([x, summit, z], side);
    block(out, q, ashlar, 0, r * 0.97, plinth, body - 0.05, 0.58 * r, 0.83 * r);
    block(out, q, stone, 0, r * 0.61, plinth, body, 0.8 * r, 0.97 * r);
    for (let j = 0; j < 5; j++) {
      const y = body - (3.1 - j * 0.62) * scale;
      block(out, q, j % 2 ? ashlar : carving, 0, r * (1.06 - j * 0.055), y, y + scale * 0.35, 0.64 * r, r * (0.94 - j * 0.018));
    }
    for (const s of signs) {
      block(out, q, stone, s * 0.59 * r, r * 0.16, plinth, body - 3 * scale, 0.62 * r, 0.78 * r, 0.92);
      for (let j = 0; j < 7; j++) {
        const a = plinth + j * (body - plinth - 3.1 * scale) / 7;
        const t = grain(j + x + side * 0.34 + s);
        panel(out, q, t < 0.21 ? moss : ashlar, s * 0.59 * r, r * 0.155, a,
          a + (body - plinth - 3.1 * scale) / 7 - 0.04, 0.78 * r + 0.017, 0.68 + 0.32 * t);
      }
      leaf(out, q, s * 0.575 * r, body - 3.01 * scale, 0.72 * r, 1.21 * scale, 2.49 * scale, 0.41 * scale);
    }
    const k = central ? 1.52 : 1.14;
    porch(out, face(q(0, plinth, r * 0.965), side, k), 1.88, true);
    if (central) {
      porch(out, face(q(0, plinth + 6.4, r * 0.971), side, 1.11), 0.94, false);
      stairs(out, face(q(0, 0, r * 1.07 + 0.32), side), true, 4.1, plinth, 3.85);
    } else stairs(out, face(q(0, 0, r * 1.07 + 0.32), side), true, 3.2, plinth, 0.94);
  }
  crown(out, [x, base, z], scale);
}

// A low half-vault shelters the outer colonnade below the high corbelled roof.
function gallery(out: Builder, full: boolean, p: Face, length: number, bays: number, open: boolean, upper = false): void {
  const a = length / 2;
  const pitch = length / bays;
  const lift = upper ? 1.48 : 0;
  if (!full) {
    panel(out, p, ashlar, 0, -length, 0, 5.81, -2.76);
    panel(out, p, open ? dark : stone, 0, length, 0, 5.81, 2.7);
    for (const [z, y, v, h] of [[4.93, 3.1, 2.7, 4.77], [2.7, 5.81, 0, 8.51 + lift], [0, 8.51 + lift, -2.76, 5.81]] as const) {
      out.quad(roof, p(-a, y, z), p(a, y, z), p(a, h, v), p(-a, h, v));
    }
    if (!open) {
      const groups = Math.max(1, Math.round(bays / 2));
      const span = length / groups;
      for (let j = 0; j < groups; j++) panel(out, p, dark, (j + 0.5) * span - a, span * 0.8, 0, 3.46, 2.74);
    }
    return;
  }
  if (!open) {
    block(out, p, ashlar, 0, length, 0, 5.92, -2.57, -1.93, 0.85);
    panel(out, p, dark, 0, length, 0.57, 4.51, -1.91, 0.76);
    block(out, p, stone, 0, length, 0, 0.58, -2.75, -1.78);
  } else block(out, p, ashlar, 0, length, 4.91, 5.92, -2.58, -1.93);
  block(out, p, stone, 0, length, 3.13, 5.94, 1.66, 2.12, 0.94);
  panel(out, p, dark, 0, length, 4.68, 5.64, 2.14);
  block(out, p, patina, 0, length, 2.99, 3.31, 4.02, 4.86);
  block(out, p, ashlar, 0, length, 3.31, 3.49, 3.93, 4.97);
  block(out, p, patina, 0, length, 5.68, 6.01, -2.79, 2.79);
  block(out, p, stone, 0, length, 5.94, 6.13, -2.87, 2.87, 0.86);
  block(out, p, roof, 0, length, 8.21 + lift, 8.52 + lift, -0.41, 0.41);
  const vault = [[4.95, 3.49], [4.58, 3.58], [3.86, 4.32], [3.11, 4.62], [2.08, 4.7],
    [2.79, 6.13], [2.42, 6.29], [1.48, 7.78 + lift * 0.8], [0.93, 8.24 + lift], [0, 8.37 + lift],
    [-0.93, 8.24 + lift], [-1.48, 7.78 + lift * 0.8], [-2.42, 6.29], [-2.79, 6.13]] as const;
  for (let i = 1; i < vault.length; i++) {
    if (i === 5) continue;
    const [z, y] = vault[i - 1]!;
    const [v, h] = vault[i]!;
    out.quad(roof, p(-a, y, z), p(a, y, z), p(a, h, v), p(-a, h, v), 0.83);
  }
  out.quad(patina, p(-a, 3.46, 4.93), p(-a, 4.57, 2.08), p(a, 4.57, 2.08), p(a, 3.46, 4.93), 0.62);
  for (let j = 0; j < bays; j++) {
    const x = (j + 0.5) * pitch - a;
    const t = grain(x + length * 2.1 + p(0, 0, 0)[2]);
    const tone = 0.71 + 0.29 * t;
    out.beam(t < 0.1 ? moss : stone, p(x, 0.38, 4.39), p(x, 2.67, 4.39), 0.53, 0.53, undefined, tone);
    panel(out, p, patina, x, 0.72, 0.11, 0.17, 4.78);
    panel(out, p, ashlar, x, 0.68, 2.79, 2.86, 4.75);
    for (const side of sides) {
      const post = face(p(x, 0, 4.39), side);
      out.quad(ashlar, post(-0.42, 0, 0.42), post(0.42, 0, 0.42),
        post(0.265, 0.38, 0.265), post(-0.265, 0.38, 0.265), tone);
      out.quad(carving, post(-0.265, 2.67, 0.265), post(0.265, 2.67, 0.265),
        post(0.41, 2.99, 0.41), post(-0.41, 2.99, 0.41), tone);
    }
    const inner = open ? -2.22 : 1.9;
    out.beam(ashlar, p(x, 0, inner), p(x, open ? 4.94 : 3.15, inner), 0.61, 0.61, undefined, tone * 0.66);
    if (open) out.beam(stone, p(x, 0, 1.9), p(x, 3.15, 1.9), 0.58, 0.58);
    else {
      panel(out, p, ashlar, x, pitch - 0.12, 0.7, 3.83, -1.89, tone * 0.37);
      panel(out, p, dark, x, -pitch * 0.56, 1.05, 4.62, -2.59, 0.87);
      for (let k = -2; k <= 2; k++) panel(out, p, stone, x + k * pitch * 0.1, -0.138, 1.05, 4.62, -2.62, tone);
    }
    for (let k = -2; k <= 2; k++) {
      const u = x + k * pitch * 0.2;
      const f = grain(u * 2.6 + j + t);
      const w = pitch * (0.153 + 0.042 * f);
      const m = f < 0.08 ? moss : f < 0.29 ? patina : f > 0.86 ? "akwOxide" : roof;
      panel(out, p, stone, u, k === 0 ? 0.39 : 0.23, 4.68, 5.64, 2.18, tone);
      for (const i of [2, 7, 12]) {
        if (i === 12 && k !== 0) continue;
        const [z, y] = vault[i - 1]!;
        const [v, h] = vault[i]!;
        out.quad(m, p(u - w / 2, y + 0.032, z), p(u + w / 2, y + 0.032, z),
          p(u + w / 2, h + 0.032, v), p(u - w / 2, h + 0.032, v), 0.51 + f * 0.49);
      }
      if (f < 0.4) panel(out, p, f < 0.13 ? moss : roof, u, w * 0.73, 5.73, 6.12, 2.89, 0.73);
    }
    out.tri(t < 0.5 ? patina : moss, p(x - 0.14, 2.67, 4.668), p(x + 0.06, 0.73 + t, 4.668), p(x + 0.16, 2.67, 4.668));
  }
}

function pavilion(out: Builder, full: boolean, at: Vec3, side: number, ruin: number, corner: boolean): void {
  const p = face(at, side);
  if (!full) {
    courses(out, p, 5.3, 5.3, [[0, 0, stone], [8.91, 0, stone], [10.61 + ruin, -2.28, ashlar]], stone);
    panel(out, p, dark, 0, 2.6, 0, 4.89, 5.32);
    return;
  }
  courses(out, p, 4.73, 4.73, [[0, 0.64, stone], [0.5, 0.64, ashlar], [0.88, 0, carving],
    [5.16, 0, stone], [5.48, 0.53, patina], [5.84, 0.56, stone], [6.18, -0.23, ashlar],
    [7.08, -0.37, stone], [8.61, -1.28, roof], [8.92, -1.33, ashlar]], roof);
  for (const turn of [side, (side + (corner ? 1 : 2)) % 4]) {
    const q = face(at, turn);
    porch(out, face(q(0, 0, 4.7), turn, 1.09), 2.01, !corner && turn === side);
    for (const s of signs) {
      block(out, q, ashlar, s * 4.08, 1.34, 0.45, 5.39, 4.63, 5.14);
      panel(out, q, dark, s * 4.08, 0.93, 1.03, 4.36, 5.16);
      for (let i = -1; i <= 1; i++) out.rib(stone, q(s * 4.08 + i * 0.24, 1.03, 5.16),
        q(s * 4.08 + i * 0.24, 4.36, 5.16), 0.128, 0.16, offset(q(0, 0, 1), at));
      leaf(out, q, s * 4.51, 5.62, 4.86, 0.89, 1.42, 0.19);
    }
  }
  // Broken corbel courses stop at different heights on the lower enclosures.
  const n = Math.round((ruin + 1.85) / 1.72);
  for (let j = 0; j < n; j++) {
    const y = 8.7 + j * 1.72;
    const r = 3.76 - j * 0.22;
    courses(out, p, r, r, [[y, 0, ashlar], [y + 1.07, -0.22, ashlar], [y + 1.34, 0.16, patina],
      [y + 1.63, 0.16, stone], [y + 1.72, -0.18, ashlar]], ashlar);
    for (const dir of sides) {
      const q = face(at, dir);
      const seed = at[0] + at[2] * 1.5 + j * 7.6 + dir;
      block(out, q, ashlar, 0, r * 0.96, y, y + 1.71, r - 0.46, r + 0.49, 0.68 + grain(seed) * 0.32);
      for (let i = -2; i <= 2; i++) {
        const t = grain(seed + i * 0.62);
        panel(out, q, t < 0.26 ? moss : stone, i * r * 0.19, r * 0.18, y + t * 0.31, y + 1.58, r + 0.51, 0.51 + t * 0.49);
      }
      for (const s of signs) {
        const f = grain(seed + s * 0.3);
        if (f > 0.56) leaf(out, q, s * r * 0.78, y + 1.42, r - 0.083, 0.72, 1.43 * f, 0.16);
      }
    }
  }
  const top = 8.68 + n * 1.72;
  for (let i = -3; i <= 3; i++) {
    const f = grain(i + at[0] + at[2] * 0.27);
    block(out, p, f < 0.33 ? moss : ashlar, i * 0.81, 0.8, top, top + 0.19 + 0.94 * f, -1.45 - f, 1.17 + f * 1.43, 0.68 + f * 0.31);
  }
}

// The broad western landing has low stone rails that fan out at the steps.
function landing(out: Builder, full: boolean, at: Vec3): void {
  const p = face(at);
  courses(out, p, 8.3, 5.6, full ? [[0, 0.7, ashlar], [0.58, 0.7, stone], [1, 0.12, patina],
    [4.25, 0.12, ashlar], [4.68, 0.55, patina], [5, 0.62, stone]] : [[0, 0.7, ashlar], [5, 0.62, stone]], paving);
  stairs(out, face(p(0, 0, 6.22)), full, 7.4, 5, 6.2);
  for (const s of signs) {
    stairs(out, face(p(s * 8.92, 0, 0), s > 0 ? 1 : 3), full, 4.3, 5, 5.4);
    if (!full) continue;
    const x = s * 6.37;
    block(out, p, stone, x, 4.71, 5.71, 6.01, 5.43, 5.94);
    for (let i = -2; i <= 2; i++) {
      block(out, p, ashlar, x + i, 0.39, 5, 5.71, 5.48, 5.89);
    }
    for (const end of signs) {
      block(out, p, ashlar, s * 8.54, 0.49, 5.71, 6.01, 4 * end - 1.61, 4 * end + 1.61);
      for (let j = -1; j <= 1; j++) block(out, p, stone, s * 8.54, 0.43, 5, 5.71, 4 * end + j * 1.3 - 0.22, 4 * end + j * 1.3 + 0.22);
    }
    for (let i = -2; i <= 2; i++) leaf(out, p, s * 4.13 + i * 0.21, 5.72, 5.82, 0.37, 1.47 - 0.25 * Math.abs(i), 0.45);
    for (let j = 0; j < 6; j++) {
      const u = s * (3.95 + 0.78 * j);
      block(out, p, j % 3 ? stone : ashlar, u, 0.56, 0.8, 4.37, 5.58, 6.04);
      block(out, p, carving, u, 0.75, 3.96, 4.43, 5.54, 6.16, 0.81);
    }
  }
}

function enclosure(out: Builder, full: boolean, level: number, y: number, z: number, w: number, d: number): void {
  const high = level === 2;
  for (const side of sides) {
    const span = side % 2 ? d : w;
    const reach = side % 2 ? w : d;
    const p = face([0, y, z], side);
    const centre = p(0, 0, reach);
    const west = side === 0 && level === 0;
    const breaks = west ? [0, passage, span] : [0, span];
    for (const s of signs) {
      for (let i = 1; i < breaks.length; i++) {
        const lo = breaks[i - 1]!;
        const hi = breaks[i]!;
        const length = hi - lo - (high ? 8.4 : 8.94);
        gallery(out, full, face(p(s * (lo + hi) / 2, 0, reach), side), length, Math.round(length / 3.04), false, high);
      }
    }
    pavilion(out, full, centre, side, west ? 1.43 : level === 0 ? 2.92 : 0, false);
    if (!high) pavilion(out, full, p(span, 0, reach), side, level === 1 ? (side === 3 ? 5.05 : 2.42) : 0.17, true);
    if (high) {
      tower(out, full, p(span, 0, reach)[0], p(span, 0, reach)[2], false);
      gallery(out, full, face(p(0, 0, 15.33), (side + 1) % 4), 13.4, 4, true, true);
    }
    const rise = y - (high ? 11.8 : level === 1 ? 5 : 0);
    const run = high ? 8.32 : level === 1 ? 6.2 : 5.9;
    const edge = high ? 4 : level === 1 ? 4.8 : 4.7;
    const entries = high ? [-25.3, 0, 25.3] : west ? [-passage, 0, passage] : [0];
    for (const x of entries) {
      if (west && x === 0) {
        landing(out, full, p(0, -rise, reach + 9.87));
        continue;
      }
      if (!high && x !== 0) pavilion(out, full, p(x, 0, reach), side, 0, false);
      if (level === 1 && side === 0) continue;
      const c = p(x, -rise, reach + edge);
      if (!full) {
        stairs(out, face(c, side), false, x === 0 ? 5.04 : 4.2, rise, run + 2.68);
        continue;
      }
      block(out, p, ashlar, x, 6.26, -rise, 0, reach + edge - 0.37, reach + edge + 2.68);
      stairs(out, face(p(x, -rise, reach + edge + 2.68), side), full, x === 0 ? 5.04 : 3.74, rise, run);
      if (high && x !== 0) {
        const q = face(c, side);
        for (const s of signs) block(out, q, stone, s * 2.71, 0.69, 0, rise + 0.14, 1.65, 2.73, 0.88);
      }
    }
  }
}

function library(out: Builder, full: boolean, at: Vec3, scale: number): void {
  const p = face(at, 0, scale);
  if (!full) {
    courses(out, p, 5, 8.8, [[0, 0.54, ashlar], [1.36, 0, stone]], paving);
    for (const side of [0, 2]) {
      const q = face(at, side, scale);
      panel(out, q, ashlar, 0, 5.6, 1.36, 7.17, 8);
      out.tri(ashlar, q(-2.8, 7.17, 8), q(2.8, 7.17, 8), q(0, 9.87, 8));
      const long = face(at, side + 1, scale);
      panel(out, long, stone, 0, 16, 1.36, 7.17, 2.8);
      out.quad(roof, long(-8, 7.17, 2.8), long(8, 7.17, 2.8), long(8, 9.87, 0), long(-8, 9.87, 0));
    }
    return;
  }
  courses(out, p, 5, 8.8, [[0, 0.54, ashlar], [0.8, 0, ashlar], [1.36, 0.22, stone]], paving);
  gallery(out, full, face(p(0, 1.36, 0), 1), 16 * scale, 5, false);
  for (const side of [0, 2]) {
    const q = face(at, side, scale);
    block(out, q, ashlar, 0, 5.71, 1.36, 7.62, 7.55, 8.36);
    if (full) {
      porch(out, face(q(0, 1.36, 8.33), side, scale), 1.06, false);
      stairs(out, face(q(0, 0, 9.02), side, scale), true, 3.11, 1.36, 1.61);
    }
  }
}

// Three parallel galleries and a crossing divide the western court into four basins.
function cloister(out: Builder, full: boolean): void {
  const p = face([0, 5, 0]);
  for (const x of [-passage, 0, passage]) {
    block(out, p, ashlar, x, 10.11, 0, 2.4, 39.6, 97.77);
    gallery(out, full, face([x, 7.4, 68.68], 1), 58.16, 19, true);
    stairs(out, face([x, 5, 97.77]), full, 4.88, 2.4, 2.9);
    stairs(out, face([x, 7.4, 35.5]), full, 4.88, 4.4, 4.1);
    block(out, p, stone, x, 6.41, 0, 2.4, 35.46, 39.6);
    if (full && x !== 0) porch(out, face([x, 11.8, 34.86]), 0.81, false);
  }
  block(out, p, stone, 0, 60.38, 0, 2.38, 62.9, 72.81);
  gallery(out, full, face([0, 7.38, 67.86]), 55.3, 18, true);
  for (const s of signs) {
    library(out, full, [s * 46.8, 5, 67.9], 1);
    library(out, full, [s * 15.5, 11.8, 18.8], 0.82);
    if (!full) continue;
    for (const [z, d] of [[51.25, 11.65], [85.29, 12.48]] as const) {
      const basin = face([s * passage / 2, 5, z]);
      courses(out, basin, 7.58, d, [[0, 0, ashlar], [0.09, 0, patina]], patina);
      for (let i = 0; i < 6; i++) {
        const w = 6.03 + i * 0.26;
        const l = d - 1.55 + i * 0.26;
        const h = 0.09 + i * 0.38;
        for (const dir of sides) {
          const q = face(basin(0, 0, 0), dir);
          const a = dir % 2 ? l : w;
          const b = dir % 2 ? w : l;
          panel(out, q, i < 2 ? moss : ashlar, 0, -2 * a, h, h + 0.38, b, 0.77);
          out.quad(stone, q(-a - 0.26, h + 0.38, b + 0.26), q(a + 0.26, h + 0.38, b + 0.26),
            q(a, h + 0.38, b), q(-a, h + 0.38, b), 0.76);
        }
      }
    }
  }
}

function courts(out: Builder, full: boolean): void {
  for (const s of signs) {
    for (const [x0, x1, z0, z1] of [
      [5, 53, -97, -83], [55, 84, -97, -6], [55, 84, 6, 97],
      [32, 54, 41, 55], [32, 54, 81, 97], [32, 39, 55, 81],
    ] as const) {
      const x = s * (x0 + x1) / 2;
      const w = (x1 - x0) / 2;
      const d = (z1 - z0) / 2;
      const p = face([x, 5, (z0 + z1) / 2]);
      out.quad("akwCourt", p(-w, 0.035, d), p(w, 0.035, d), p(w, 0.035, -d), p(-w, 0.035, -d), 0.86);
      if (!full) continue;
      for (const side of sides) {
        const q = face(p(0, 0, 0), side);
        const a = side % 2 ? d : w;
        const b = side % 2 ? w : d;
        const n = Math.ceil(a / 1.2);
        for (let i = 0; i < n; i++) {
          const u = a * (2 * i / n - 1);
          const v = u + 2 * a / n - 0.03;
          const t = grain(x + i * 0.14 + side * d);
          out.quad(t < 0.24 ? moss : ashlar, q(u, 0.07, b), q(v, 0.07, b),
            q(v, 0.07, b - 0.62), q(u, 0.07, b - 0.62), 0.56 + t * 0.41);
        }
      }
    }
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  terrace(out, full, 0, 93.5, 107.5, 0, 5, 2.22);
  terrace(out, full, -22, 50, 57.5, 5, 11.8, 2.64);
  terrace(out, full, bakan, 30, 30, 11.8, summit, 5.19);
  courts(out, full);
  enclosure(out, full, 0, 5, 0, 88.8, 102.8);
  enclosure(out, full, 1, 11.8, -22, 45.2, 52.7);
  enclosure(out, full, 2, summit, bakan, 25.4, 25.4);
  cloister(out, full);
  tower(out, full, 0, bakan, true);
  return out.done();
}

export const angkorWat: Landmark = {
  id: "angkor-wat",
  name: { en: "Angkor Wat", ja: "アンコール・ワット" },
  place: { en: "Siem Reap, Cambodia", ja: "カンボジア・シェムリアップ" },
  year: 1150,
  height,
  heights: { architectural: height },
  heightSource: { en: "English Wikipedia: 65 m", ja: "ウィキペディア英語版：65m" },
  at: { lon: 103.8667, lat: 13.4125 },
  turn: 270,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Bjørn Christian Tørrissen (CC BY-SA 4.0), Satdeep Gill (CC BY-SA 4.0), Charles J Sharp (CC BY 2.5), Marcin Konsek (CC BY-SA 4.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのBjørn Christian Tørrissen（CC BY-SA 4.0）、Satdeep Gill（CC BY-SA 4.0）、Charles J Sharp（CC BY 2.5）、Marcin Konsek（CC BY-SA 4.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "We followed the tiers of the five lotus buds, the curved roofs above the square pillars and the steep steps between galleries in the photographs.",
      ja: "写真を見ながら、ハスのつぼみに似た五つの塔の段々、四角い柱の上の丸みのある屋根、回廊をつなぐ急な階段をなぞりました。",
    },
  },
  tags: ["monument", "temple", "cambodia"],
  status: "real",
  setting: { surroundings: "garden", light: "flood", lamp: "#ffb866" },
  build,
};
