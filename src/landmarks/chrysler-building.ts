import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";
import { hash } from "../vec.ts";

const brick = "chryslerBrick";
const dark = "chryslerBrickDark";
const marble = "chryslerMarble";
const stone = "chryslerStone";
const steel = "chryslerSteel";
const shadow = "chryslerSteelDark";
const glass = "chryslerGlass";
const sash = "chryslerSash";
const roof = "chryslerRoof";
const halfPi = Math.PI / 2;

class Face {
  readonly out: Builder;
  readonly side: number;
  readonly full: boolean;
  readonly sin: number;
  readonly cos: number;
  readonly normal: Vec3;

  constructor(out: Builder, side: number, full: boolean) {
    this.out = out;
    this.side = side;
    this.full = full;
    this.sin = Math.round(Math.sin(side * halfPi));
    this.cos = Math.round(Math.cos(side * halfPi));
    this.normal = this.p(0, 0, 1);
  }

  p(x: number, y: number, z: number): Vec3 {
    return [this.cos * x + this.sin * z, y, this.cos * z - this.sin * x];
  }

  panel(m: MaterialName, l: number, r: number, y: number, top: number, z: number, shade = 1): void {
    this.out.pane(m, this.p(l, y, z), this.p(r - l, 0, 0), [0, top - y, 0], shade);
  }

  bar(m: MaterialName, x: number, y: number, z: number, w: number, h: number, depth: number, shade = 1): void {
    this.out.block(m, this.p(x - w / 2, y, z), this.p(w, 0, 0), [0, h, 0], this.p(0, 0, depth), shade);
  }

  line(m: MaterialName, a: number, b: number, c: number, d: number, z: number, w: number, depth: number): void {
    this.out.rib(m, this.p(a, b, z), this.p(c, d, z), w, depth, this.normal);
  }

  // The upper sash often reflects the sky above a dark lower pane.
  window(x: number, y: number, z: number, w: number, h: number, inset: number): void {
    const l = x - w / 2, r = x + w / 2, t = y + h, back = z - inset;
    const seed = Math.round(x * 100) + 803 * this.side;
    const f = Math.round(y * 10);
    const light = hash(61, seed, f);
    if (inset > 0) {
      const a = this.p(l, y, back), b = this.p(r, y, back), c = this.p(r, t, back), d = this.p(l, t, back);
      const e = this.p(l, y, z), g = this.p(r, y, z), i = this.p(r, t, z), j = this.p(l, t, z);
      this.out.quad(stone, e, g, b, a, 0.87);
      this.out.quad(sash, a, d, j, e, 0.85);
      this.out.quad(sash, g, i, c, b, 0.73);
      this.out.quad(sash, d, c, i, j, 0.58);
    }
    this.panel(sash, l, r, y, t, back);
    this.panel(glass, l + 0.085, r - 0.085, y + 0.09, t - 0.09, back + 0.018, 0.61 + light * 0.56);
    const rail = y + h * 0.49;
    if (light > 0.72) {
      const drop = hash(29, seed, f);
      this.panel(drop > 0.7 ? marble : stone, l + 0.09, r - 0.09, t - h * (0.2 + 0.27 * drop), t - 0.1, back + 0.029, 0.65 + 0.31 * light);
    }
    if (y >= 106) this.line(sash, l, rail, r, rail, back + 0.02, 0.075, 0.055);
    else this.panel(sash, l, r, rail - 0.045, rail + 0.045, back + 0.04);
  }

  row(m: MaterialName, l: number, r: number, y: number, t: number, z: number, xs: number[], w: number, h: number, band: MaterialName = m, trim = 0): void {
    const sill = y + (t - y - h) * 0.48;
    const tone = trim ? 0.52 : 1;
    this.panel(m, l, r, y, sill - trim, z);
    this.panel(m, l, r, sill + h + trim, t, z);
    if (trim) {
      this.panel(band, l, r, sill - trim, sill, z, tone);
      this.panel(band, l, r, sill + h, sill + h + trim, z, tone);
    }
    let edge = l;
    for (const x of xs) {
      if (x - w / 2 > edge) this.panel(band, edge, x - w / 2, sill, sill + h, z, tone);
      this.window(x, sill, z, w, h, 0.27);
      edge = x + w / 2;
    }
    if (edge < r) this.panel(band, edge, r, sill, sill + h, z, tone);
  }
}

function courses(out: Builder, x: number, z: number, y: number, t: number, m: MaterialName, full: boolean): void {
  if (!full) {
    out.box(m, [-x, y, -z], [x, t, z], 1, "-y");
    return;
  }
  out.box(m, [0.32 - x, y, 0.32 - z], [x - 0.32, t, z - 0.32], 0.74, "-y +y");
  out.quad(roof, [-x, t, z], [x, t, z], [x, t, -z], [-x, t, -z]);
}

function entrance(f: Face, r: number, z: number): void {
  const { out } = f;
  const spring = 5.75;
  f.panel(sash, -r, r, 0, spring, z - 0.24);
  for (let i = -3; i <= 3; i++) {
    const x = i * r / 3.5;
    f.panel(glass, x - r / 7 + 0.07, x + r / 7 - 0.07, 0.12, spring, z - 0.2, 0.7);
    f.line(steel, x - r / 7, 0, x - r / 7, spring, z - 0.24, 0.09, 0.31);
  }
  f.bar(steel, 0, 3.15, z - 0.25, 2 * r, 0.23, 0.78);
  f.bar(shadow, 0, 3.04, z - 0.25, 2 * r, 0.11, 0.74);
  for (const s of [-1, 1]) f.bar(steel, s * (r - 0.21), 0, z - 0.27, 0.42, spring, 0.47);
  const arc = (i: number, radius: number, depth: number): Vec3 => {
    const a = (i / 12 - 1) * halfPi;
    return f.p(radius * Math.sin(a), spring + radius * Math.cos(a), z + depth);
  };
  for (let i = 0; i < 24; i++) {
    const a = arc(i, r, 0), b = arc(i + 1, r, 0);
    out.quad(stone, a, b, [b[0], 11.25, b[2]], [a[0], 11.25, a[2]]);
    out.tri(glass, f.p(0, spring, z - 0.23), arc(i + 1, r, -0.23), arc(i, r, -0.23), 0.8);
    out.quad(shadow, a, b, arc(i + 1, r, -0.24), arc(i, r, -0.24));
    for (const d of [0.06, 0.23, 0.4]) out.stick(steel, arc(i, r - d, 0.17 - d * 0.61), arc(i + 1, r - d, 0.17 - d * 0.61), 0.14, 0.18, f.normal);
    out.rib(steel, f.p(0, spring, z - 0.22), arc(i, r - 0.35, -0.22), 0.055, 0.09, f.normal);
  }
}

function lowerFloors(f: Face, x: number, z: number, bottom: number, top: number, floors: number, bays: number): void {
  const w = (2 * x - 1.1) / bays, h = (top - bottom) / floors;
  const xs = Array.from({ length: bays }, (_, i) => (i - (bays - 1) / 2) * w);
  const m = bottom === 0 ? stone : brick;
  const vertical = bottom === 15 || bottom === 62;
  for (let i = 0; i < floors; i++) {
    const y = bottom + i * h;
    if (!f.full) {
      if (!vertical) f.panel(dark, 0.8 - x, x - 0.8, y + 0.78, y + h - 0.75, z + 0.04);
      continue;
    }
    const front = bottom === 0 && i < 3 && f.side % 2 === 0;
    const height = bottom === 0 && i === 0 ? 3.18 : 1.94;
    const band = bottom >= 79 || bottom === 55 ? dark : m;
    if (front) {
      const r = 1.5 * w;
      if (i === 0) entrance(f, r, z);
      f.row(m, -x, -r, y, y + h, z, xs.filter((v) => v < -r), 0.57 * w, height);
      f.row(m, r, x, y, y + h, z, xs.filter((v) => v > r), 0.57 * w, height);
    } else f.row(m, -x, x, y, y + h, z, xs, 0.57 * w, height, band);
    if (vertical && i > 0 && i < floors - 1) {
      for (const a of xs) {
        const width = w * 0.285;
        f.panel(dark, a - width, a + width, y - 0.47 * (h - height), y + 0.48 * (h - height), z + 0.02, 0.82);
        f.panel(shadow, a - width, a + width, y - 0.25, y - 0.18, z + 0.037);
      }
    }
  }
  if (!f.full) {
    if (vertical) for (let j = -4; j <= 4; j++) f.panel(dark, (j - 0.27) * x / 4.7, (j + 0.27) * x / 4.7, bottom + 0.7, top - 0.6, z + 0.04);
    return;
  }
  if (vertical || bottom === 0) {
    for (let i = 0; i <= bays; i++) {
      const a = (i - bays / 2) * w;
      if (bottom === 0 && f.side % 2 === 0 && Math.abs(a) < 1.45 * w) continue;
      f.line(m, a, bottom, a, top - 0.32, z, w * 0.32, 0.13);
      if (vertical) {
        for (const s of [-1, 1]) f.line(marble, a + s * 0.27, bottom, a + s * 0.27, top - 0.35, z + 0.12, 0.085, 0.06);
        f.panel(stone, a - 0.39, a + 0.39, top - 2.9, top - 0.68, z + 0.14);
        f.panel(brick, a - 0.19, a + 0.19, top - 2.58, top - 0.99, z + 0.16);
      }
    }
  }
  f.bar(stone, 0, top - 0.47, z - 0.14, 2 * x + 0.26, 0.26, 0.31);
  f.bar(bottom >= 79 ? steel : m, 0, top - 0.21, z - 0.43, 2 * x + 0.44, 0.34, 0.65);
  if (top === 89) {
    for (let i = 0; i < bays; i++) {
      const mid = (i + 0.5 - bays / 2) * 2 * x / bays;
      const span = x / bays;
      for (const s of [-1, 1]) {
        for (const [drop, mat, width] of [[0, dark, 0.39], [0.48, marble, 0.32], [0.91, stone, 0.28]] as const) {
          f.line(mat, mid + s * span, 86.72 - drop, mid, 89.61 - drop, z + 0.19, width, 0.13);
        }
      }
      f.out.tri(stone, f.p(mid - 0.49, 88.65, z + 0.18), f.p(mid + 0.49, 88.65, z + 0.18), f.p(mid, 89.62, z + 0.18));
    }
  }
}

// Concentric brick rings sweep into the next mudguard along the frieze.
function wheels(f: Face, x: number, z: number): void {
  const { out } = f;
  const d = z + 0.51;
  f.panel(stone, -x - 0.5, x + 0.5, 102, 105.87, d);
  for (const s of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const cx = s * (5.1 + 5.12 * j);
      const at = (r: number, i: number, depth: number): Vec3 => {
        const a = Math.PI * i / 12;
        return f.p(cx + r * Math.cos(a), 103.36 + r * Math.sin(a), d + depth);
      };
      for (let i = 0; i < 24; i++) {
        const ring = (m: MaterialName, r: number, inner: number, front: number, back: number, shade: number): void => {
          out.quad(m, at(r, i, front), at(r, i + 1, front), at(inner, i + 1, back), at(inner, i, back), shade);
        };
        if (i < 12) ring(dark, 1.95, 1.37, 0.032, 0.04, 0.82);
        ring(brick, 1.36, 1.19, 0.04, 0.063, 0.93);
        ring(dark, 1.19, 1.11, 0.063, 0.044, 1);
        ring(brick, 1.11, 0.93, 0.044, 0.068, 0.96);
        ring(dark, 0.93, 0.85, 0.068, 0.04, 1);
        ring(brick, 0.85, 0.68, 0.04, 0.072, 0.98);
        ring(shadow, 0.39, 0.34, 0.025, 0.19, 0.8);
        ring(steel, 0.34, 0.22, 0.19, 0.25, 1);
        out.tri(steel, at(0.22, i, 0.25), at(0.22, i + 1, 0.25), f.p(cx, 103.36, d + 0.32), 0.84);
      }
      const a = cx - s * 1.93, b = cx - s * 3.19;
      f.panel(dark, Math.min(a, b), Math.max(a, b), 103.35, 103.91, d + 0.031);
      f.panel(sash, cx - 0.99, cx + 0.99, 105.03, 105.48, d + 0.09);
    }
  }
  for (const m of [-1, 1]) f.panel(sash, m * 1.3 - 0.93, m * 1.3 + 0.93, 103.96, 104.87, d + 0.04);
  for (const y of [101.73, 101.97, 105.69]) f.bar(brick, 0, y, d - 0.2, 2 * x + 1.07, 0.11, 0.31);
  f.bar(steel, 0, 105.81, d - 0.55, 2 * x + 1.25, 0.29, 0.68);
}

function radiator(f: Face): void {
  const { out, full } = f;
  const cx = f.side % 2 ? 20.41 : 20.91, cz = f.side % 2 ? 20.91 : 20.41;
  const [x, , z] = f.p(cx, 0, cz);
  const at = (u: number, y: number, v: number): Vec3 =>
    f.p(cx + 1.5 * (u + v) * Math.SQRT1_2, 106 + 1.5 * (y - 106), cz + 1.5 * (v - u) * Math.SQRT1_2);
  if (!full) {
    out.turned(steel, [[0.72, 98.28], [3.38, 106], [1.95, 107.8], [0.05, 108.4]], x, z, 6);
    for (const s of [-1, 1]) out.stick(steel, at(0, 106.72, 0), at(5.91 * s, 108.11, -1.53), 0.85, 0.59);
    return;
  }
  const bowl: [number, number][] = [
    [0.48, 100.85], [0.63, 102.1], [0.96, 103.19], [1.61, 104.41], [2.12, 105.22],
    [2.07, 105.36], [2.29, 105.49], [2.34, 105.77], [2.21, 106.01], [1.13, 106.14],
    [0.98, 106.32], [1.27, 106.61], [1.5, 107.13], [1.51, 107.39], [1.31, 107.53], [0.04, 107.62],
  ];
  out.turned(steel, bowl.map(([r, y]): [number, number] => [1.5 * r, 106 + 1.5 * (y - 106)]),
    x, z, 24, (row, col) => (row === 4 || row === 9 ? 0.56 : 0.94 + 0.06 * Math.cos(col * halfPi)));
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const length = 2.32 + i * 0.77;
      const a = at(s * 0.79, 106.01 + i * 0.28, 0.02);
      const b = at(s * (1.05 + length * 0.9), 106.15 + i * 0.49, 0.41 - length * 0.36);
      out.stick(steel, a, b, 0.72 - i * 0.056, 0.39 + i * 0.069, [0, 1, 0], 0.86 + i * 0.035);
      out.stick(shadow, [a[0], a[1] - 0.195, a[2]], [b[0], b[1] - 0.195 - i * 0.035, b[2]], 0.73 - i * 0.056, 0.071);
    }
    for (let j = 0; j < 3; j++) {
      const p = (i: number): Vec3 => {
        const a = i * Math.PI / 16;
        return at(s * (1.09 - 0.18 * j) * Math.sin(a), 106.34 + (1.08 - 0.18 * j) * Math.cos(a), 1.18 + j * 0.11);
      };
      for (let i = 0; i < 8; i++) out.tube(j === 0 ? steel : shadow, p(i), p(i + 1), 0.159);
    }
  }
}

function shaft(f: Face): void {
  const pitch = 94 / 26;
  const centers = [-5.72, 0, 5.72];
  for (let i = 0; i < 26; i++) {
    const y = 106 + i * pitch;
    for (const s of [-1, 1]) {
      const l = s < 0 ? -18 : 8.6, r = s < 0 ? -8.6 : 18;
      if (!f.full) {
        f.panel(dark, l - 0.05, r + 0.05, y + 0.57, y + pitch - 0.57, 18.05, 0.52);
        continue;
      }
      const xs = [13.12 * s - 2.45, 13.12 * s, 13.12 * s + 2.45];
      f.row(brick, l, r, y, y + pitch, 18, xs, 1.66, 2.08, dark, 0.19);
    }
    if (!f.full) {
      for (const a of centers) f.panel(glass, a - 1.64, a + 1.64, y + 0.72, y + pitch - 0.69, 18.07);
    } else f.row(brick, -8.6, 8.6, y, y + pitch, 18, centers.flatMap((a) => [a - 0.95, a + 0.95]), 1.61, 2.12);
  }
  if (!f.full) {
    for (const a of centers) f.panel(stone, a - 1.83, a + 1.83, 106, 209, 18.03);
    return;
  }
  for (const s of [-1, 1]) {
    f.bar(steel, 13.31 * s, 199.83, 17.64, 9.46, 0.26, 0.49);
    for (const a of [2.86, 8.44]) f.bar(marble, s * a, 106, 17.95, 1.79, 104, 0.46);
    for (const x of [10.38, 12.59, 14.45]) f.window(x * s, 202.17, 15.04, 1.33, 2.36, 0);
    f.bar(steel, 12.1 * s, 209.76, 14.78, 5.9, 0.25, 0.38);
    const arc = (i: number): Vec3 => {
      const a = (i / 6 - 1) * halfPi;
      return f.p(s * 12.05 + 2.62 * Math.sin(a), 204.73 + 1.48 * Math.cos(a), 15.06);
    };
    for (let i = 0; i < 12; i++) {
      f.out.tri(stone, f.p(s * 12.05, 204.72, 15.06), arc(i + 1), arc(i), 0.63);
      f.out.rib(marble, arc(i), arc(i + 1), 0.18, 0.16, f.normal);
    }
  }
  for (const x of centers) {
    f.line(marble, x, 106, x, 206.47, 17.99, 0.26, 0.24);
    for (const s of [-1, 1]) {
      const a = x + s * 1.84;
      f.line(marble, a, 106, a, 206.04, 18, 0.16, 0.28);
      f.line(marble, a, 206.04, x + s * 1.4, 208.15, 18, 0.19, 0.3);
      f.line(stone, x + s * 1.74, 106, x + s * 1.74, 205.97, 18, 0.06, 0.09);
      for (let i = 1; i <= 26; i++) {
        const y = 106 + i * pitch;
        for (const off of [0.65, 1.32]) f.panel(stone, x + s * off - 0.11, x + s * off + 0.11, y - 0.77, y + 0.7, 18.021);
      }
      for (const y of [200.66, 203.95]) f.window(x + s * 0.95, y, 18.03, 1.61, 2.23, 0);
    }
    f.out.quad(sash, f.p(x - 1.68, 206.32, 18.04), f.p(x + 1.68, 206.32, 18.04), f.p(x + 1.36, 208.04, 18.04), f.p(x - 1.36, 208.04, 18.04));
    for (let j = -2; j <= 2; j++) f.line(marble, x + j * 0.54, 206.31, x + j * 0.49, 207.78, 18.04, 0.19, 0.17);
    f.bar(marble, x, 208.02, 18, 3.02, 0.19, 0.38);
  }
  f.bar(steel, 0, 209.75, 17.92, 17.42, 0.28, 0.53);
}

// Each eagle has a low brow over the eye, three overlapping neck plates and a downturned bill.
function eagle(f: Face, x: number): void {
  const { out } = f;
  const at = (u: number, y: number, d: number): Vec3 => f.p(x + 1.5 * u, 210 + 1.5 * y, 15 + 1.5 * (d - 15));
  if (!f.full) {
    out.block(steel, at(-0.61, -1.34, 14.7), f.p(1.83, 0, 0), [0, 1.86, 0], f.p(0, 0.91, 2.98));
    out.stick(steel, at(0, 0.22, 16.52), at(0, -0.29, 17.2), 0.75, 0.66);
    return;
  }
  type Section = readonly [number, number, number, number];
  const plate = (m: MaterialName, offset: number, sections: readonly Section[], shade: number, n = 10): void => {
    const rows = sections.map(([z, low, high, w]) => Array.from({ length: n }, (_, i) => {
      const a = 4 * halfPi * i / n;
      const curve = (v: number): number => Math.sign(v) * Math.abs(v) ** 0.67;
      return at(offset + w * curve(Math.cos(a)), (high + low + (high - low) * curve(Math.sin(a))) / 2, z);
    }));
    out.skin(m, rows, { shade: (_, i) => shade * (i >= n / 2 ? 0.74 : 1) });
    for (const end of [0, rows.length - 1]) {
      const row = rows[end]!;
      const [z, low, high] = sections[end]!;
      for (let j = 0; j < n; j++) {
        const a = row[j]!, b = row[(j + 1) % n]!;
        out.tri(m, at(offset, (low + high) / 2, z), end ? a : b, end ? b : a, shade);
      }
    }
  };
  plate(steel, 0, [[14.83, -2.05, 0.09, 0.74], [15.18, -1.4, 0.16, 0.67], [15.86, -0.91, 0.28, 0.52], [16.46, -0.41, 0.42, 0.41], [16.74, -0.27, 0.33, 0.28]], 0.91);
  for (let j = 0; j < 3; j++) {
    const a = 15.55 + 0.184 * j, w = 0.654 - j * 0.046, y = -1.14 + j * 0.147;
    plate(steel, 0, [[a, y + 0.13, 0.31, w - 0.08], [a + 0.043, y, 0.58 - 0.024 * j, w], [a + 0.18, y + 0.06, 0.57 - 0.024 * j, w], [a + 0.214, y + 0.1, 0.41, w - 0.08]], 1);
    for (const s of [-1, 1]) out.stick(shadow, at(s * w, y + 0.2, a + 0.04), at(s * w, 0.41, a + 0.04), 0.041);
  }
  plate(steel, 0, [[16.04, 0.15, 0.44, 0.46], [16.35, 0.08, 0.5, 0.49], [16.75, 0.19, 0.48, 0.43], [16.83, 0.21, 0.41, 0.33]], 1);
  for (const s of [-1, 1]) {
    plate(steel, 0.29 * s, [[16.05, -0.58, 0.04, 0.2], [16.35, -0.39, 0, 0.17], [16.67, -0.19, 0.035, 0.096]], 0.84, 8);
    plate(sash, 0.403 * s, [[16.26, 0.05, 0.12, 0.04], [16.52, -0.015, 0.19, 0.08], [16.69, 0.04, 0.2, 0.025]], 0.83, 8);
    plate(steel, 0.469 * s, [[16.4, 0.065, 0.12, 0.012], [16.56, 0.04, 0.161, 0.051], [16.62, 0.078, 0.15, 0.012]], 0.91, 8);
    for (let i = 0; i < 3; i++) out.stick(shadow, at(s * 0.7, -0.43 - i * 0.41, 14.98), at(s * 0.57, -0.28 - i * 0.33, 15.65), 0.068);
  }
  plate(shadow, 0, [[16.46, -0.34, -0.15, 0.31], [16.81, -0.32, -0.18, 0.22], [16.9, -0.29, -0.22, 0.12]], 0.8);
  plate(steel, 0, [[16.66, -0.17, 0.28, 0.31], [16.83, -0.18, 0.35, 0.29], [17.02, -0.16, 0.29, 0.24], [17.15, -0.33, 0.12, 0.16], [17.19, -0.46, -0.17, 0.084], [17.2, -0.49, -0.39, 0.037]], 1);
}

function shoulders(f: Face): void {
  const { out } = f;
  for (const s of [-1, 1]) {
    eagle(f, s * 13.94);
    if (f.full) {
      f.bar(steel, 9.35 * s, 210, 14.96, 0.26, 21.1, 0.22);
      f.bar(marble, 7.4 * s, 210, 14.98, 0.34, 23.62, 0.34);
      for (let j = 0; j < 6; j++) {
        const y = 210 + 3.5 * j;
        f.window(s * 12.05, y + 0.64, 13.45, 1.26, 2.01, 0);
        f.window(s * 8.7, y + 0.64, 15.04, 1.05, 2.01, 0);
        for (const offset of [0.63, 2.31]) f.panel(stone, s * 6.63 - 0.78, s * 6.63 + 0.78, y + offset, y + offset + 0.38, 15.07);
      }
    }
  }
  for (let j = 0; j < 7; j++) {
    const y = 210 + 3.5 * j;
    if (f.full) {
      for (const x of [-5.02, -1.08, 1.08, 5.02]) f.window(x, y + 0.65, 15.06, 1.68, 2.07, 0);
      if (j < 6) for (const x of [-1.55, -0.69, 0.69, 1.55]) f.panel(stone, x - 0.16, x + 0.16, y + 2.72, y + 4.15, 15.045);
    } else f.panel(dark, -5.7, 5.7, y + 0.69, y + 2.72, 15.09);
  }
  const n = f.full ? 36 : 10;
  const curve = (i: number, w: number, y: number, h: number, z: number): Vec3 => {
    const a = (2 * i / n - 1) * halfPi;
    return f.p(w * Math.sin(a), y + h * Math.cos(a), z);
  };
  for (let i = 0; i < n; i++) {
    const a = curve(i, 7.5, 234, 7.5, 15), b = curve(i + 1, 7.5, 234, 7.5, 15);
    out.tri(brick, f.p(0, 234, 15), b, a);
    out.quad(steel, a, b, curve(i + 1, 7.5, 234, 7.5, 13.2), curve(i, 7.5, 234, 7.5, 13.2), 0.87);
    if (!f.full) continue;
    out.tri(glass, f.p(0, 238, 15.06), curve(i + 1, 1.99, 238, 1.98, 15.06), curve(i, 1.99, 238, 1.98, 15.06), 0.67);
    for (const w of [2.05, 2.24, 2.43, 7.4]) {
      const y = w > 3 ? 234 : 238;
      out.rib(w > 3 ? steel : marble, curve(i, w, y, w, 15), curve(i + 1, w, y, w, 15), 0.13, 0.17, f.normal);
    }
  }
  f.panel(glass, -1.99, 1.99, 234.8, 238.01, 15.06, 0.71);
  if (!f.full) return;
  for (const s of [-1, 1]) {
    f.window(s * 5.02, 235.06, 15.05, 1.57, 1.95, 0);
    for (const a of [2.05, 2.24, 2.43]) f.line(marble, a * s, 210, a * s, 238, 15.01, 0.13, 0.15);
  }
  f.bar(marble, 0, 210, 15, 0.32, 29.92, 0.24);
  f.bar(sash, 0, 236.76, 15.06, 4, 0.1, 0.06);
}

// Half-span, apex, depth at the foot and crest, start of the inward curve and number of seams.
const arches = [
  [12.5, 244, 13.38, 12.68, 231, 52],
  [12, 247.5, 12.48, 11.75, 241, 52],
  [11, 254, 11.55, 10.2, 245, 46],
  [9.5, 261.5, 10, 8.45, 251, 42],
  [7.75, 269.5, 8.25, 6.48, 258.5, 36],
  [5.75, 278, 6.28, 4.36, 266.5, 30],
  [3.5, 286, 4.16, 2.96, 275, 24],
  [2.3, 291, 2.76, 1.88, 284, 18],
  [1.3, 297, 1.68, 1.24, 289, 14],
] as const;

// Centre of sill, point and width, from the middle of the fan towards the right.
const lights = [
  [[8.47, 9.12, 1.68], [10.32, 10.97, 1.34]],
  [[0, 0, 1.82], [3.25, 3.48, 1.76], [6.43, 6.89, 1.58], [9.32, 9.75, 1.32]],
  [[0, 0, 3.04], [2.92, 3.42, 2.51], [5.56, 6.41, 2.06], [7.9, 9.05, 1.55]],
  [[0, 0, 3.58], [3.5, 4.03, 3.05], [6.48, 7.39, 2.31]],
  [[0, 0, 3.1], [2.97, 3.42, 2.55], [5.48, 6.09, 1.98]],
  [[0, 0, 3.7], [3.32, 3.84, 2.52]],
  [[0, 0, 2.27], [2.07, 2.62, 1.42]],
  [[0, 0, 2.49]],
  [[0, 0, 1.55]],
] as const;

function spring(k: number): number {
  const [r, top] = arches[k]!;
  return k === 0 ? 231 : top - 1.1 * r;
}

function archY(k: number, x: number, inset = 0): number {
  if (k < 0) return Math.abs(x) > 7.5 ? 231 : 234 + Math.sqrt(56.25 - x * x);
  const [r, top] = arches[k]!;
  const y = spring(k);
  return y + (top - y - inset) * Math.sqrt(Math.max(0, 1 - (x / (r - inset)) ** 2));
}

function depthAt(k: number, y: number): number {
  const [, top, foot, crest, bend] = arches[k]!;
  const t = Math.max(0, (y - bend) / (top - bend));
  return foot + (crest - foot) * t * t;
}

function lightOpening(f: Face, k: number, x: number, tip: number, width: number, rim: number): void {
  const { out } = f;
  const a = x - width / 2, b = x + width / 2;
  const left = archY(k - 1, a) - 0.09, right = archY(k - 1, b) - 0.09;
  const peak = archY(k, tip, rim * 1.32);
  const at = (u: number, y: number, d: number): Vec3 => f.p(u, y, depthAt(k, y) + d);
  if (!f.full) {
    out.tri(sash, at(a, left, 0.35), at(b, right, 0.35), at(tip, peak, 0.35));
    return;
  }
  const cx = (2 * x + tip) / 3, cy = (left + right + peak) / 3;
  const point = (t: number, across: number, scale: number, d: number): Vec3 => {
    const u = a + across * width, y = left + across * (right - left);
    return at(cx + (u + (tip - u) * t - cx) * scale, cy + (y + (peak - y) * t - cy) * scale, d);
  };
  const pane = (t: number, across: number): Vec3 => point(t, across, 0.84, 0.119);
  const shade = 0.65 + 0.31 * hash(k, f.side, Math.round(100 * x));
  for (let i = 0; i < 4; i++) {
    const p = i / 4, q = p + 0.25;
    if (i === 3) out.tri(glass, pane(p, 0), pane(p, 1), pane(1, 0), shade);
    else out.quad(glass, pane(p, 0), pane(p, 1), pane(q, 1), pane(q, 0), shade);
    for (const [m, scale, d, inner, back] of [[steel, 1, 0.025, 0.89, 0.217], [shadow, 0.89, 0.217, 0.84, 0.119]] as const) {
      const edge = (t: number, side: number): Vec3 => point(t, side, scale, d);
      const lip = (t: number, side: number): Vec3 => point(t, side, inner, back);
      if (i === 0) out.quad(m, edge(0, 0), edge(0, 1), lip(0, 1), lip(0, 0), 0.87);
      out.quad(m, edge(p, 1), edge(q, 1), lip(q, 1), lip(p, 1), 0.92);
      out.quad(m, edge(q, 0), edge(p, 0), lip(p, 0), lip(q, 0));
    }
    if (i > 0) {
      const dy = 0.029 / (peak - (left + right) / 2);
      out.quad(shadow, point(p - dy, 0, 0.84, 0.137), point(p - dy, 1, 0.84, 0.137),
        point(p + dy, 1, 0.84, 0.137), point(p + dy, 0, 0.84, 0.137), 0.79);
    }
    const bar = (t: number, sign: number): Vec3 => point(t, 0.5 + sign * 0.029 / (width * (1 - t)), 0.84, 0.143);
    const end = Math.min(0.95, q);
    out.quad(shadow, bar(p, -1), bar(p, 1), bar(end, 1), bar(end, -1), 0.84);
  }
}

function crown(f: Face): void {
  const { out, full } = f;
  for (const [k, [r, top, , , bend, seams]] of arches.entries()) {
    const y = spring(k), bottom = k === 0 ? y : spring(k - 1);
    const n = full ? seams : k < 5 ? 10 : 6;
    const rim = Math.min(0.79, r * 0.145);
    const at = (x: number, h: number, d = 0): Vec3 => f.p(x, h, depthAt(k, h) + d);
    const straight = k === 0 ? 0 : full ? Math.ceil((y - bottom) / 2.2) : 1;
    const arc = (i: number, side: number, inset = 0, d = 0, back = false): Vec3 => {
      const a = Math.max(0, i) * Math.PI / n;
      const h = i < 0 ? y + (y - bottom) * i / straight : y + (top - y - inset) * Math.sin(a);
      const x = side * (r - inset) * Math.cos(a);
      return back ? f.p(x, h, 0) : at(x, h, d);
    };
    for (let i = -straight; i < n / 2; i++) {
      const a = arc(i, 1), b = arc(i + 1, 1), l = arc(i, -1), m = arc(i + 1, -1);
      const tone = full ? 0.97 + 0.03 * Math.cos(i * 0.63) : 0.86;
      if (i === n / 2 - 1) out.tri(full ? shadow : steel, l, a, b, tone);
      else out.quad(full ? shadow : steel, l, a, b, m, tone);
      const roofTone = full && i % 3 === 1 ? 0.78 : 0.91;
      out.quad(steel, a, arc(i, 1, 0, 0, true), arc(i + 1, 1, 0, 0, true), b, roofTone);
      out.quad(steel, l, m, arc(i + 1, -1, 0, 0, true), arc(i, -1, 0, 0, true), roofTone);
      const band = (mat: MaterialName, w: number, d: number, v: number, e: number, shade: number): void => {
        out.quad(mat, arc(i, 1, w, d), arc(i + 1, 1, w, d), arc(i + 1, 1, v, e), arc(i, 1, v, e), shade);
        out.quad(mat, arc(i + 1, -1, w, d), arc(i, -1, w, d), arc(i, -1, v, e), arc(i + 1, -1, v, e), shade);
      };
      if (full) {
        band(steel, 0, 0, rim * 0.13, 0.146, 0.96);
        band(steel, rim * 0.13, 0.146, rim * 0.84, 0.158, 1);
        band(shadow, rim * 0.84, 0.158, rim, 0.008, 0.63);
      } else band(steel, 0, 0.035, rim, 0.05, 1);
    }
    if (full) {
      for (let i = 1; i < seams; i++) {
        const angle = (2 * i / seams - 1) * halfPi;
        const u = Math.sin(angle);
        const x = (r - rim) * u, h = y + (top - y - rim) * Math.cos(angle);
        const foot = x * (0.72 + 0.28 * Math.abs(u) ** 3);
        const low = Math.max(bottom, archY(k - 1, foot) - 0.28);
        if (h <= low) continue;
        const steps = Math.max(1, Math.ceil(3 * (h - low) / (top - bend)));
        const w = Math.min(0.084, 0.24 * (r - rim) * Math.PI / seams) * (1 - 0.73 * u * u);
        const seam = (j: number, side: number): Vec3 => {
          const t = j / steps;
          return at(foot + (x - foot) * t + side * w, low + (h - low) * t, side === 0 ? 0.077 : 0);
        };
        for (let j = 0; j < steps; j++) {
          out.quad(steel, seam(j, -1), seam(j, 0), seam(j + 1, 0), seam(j + 1, -1));
          out.quad(steel, seam(j, 0), seam(j, 1), seam(j + 1, 1), seam(j + 1, 0), 0.82);
        }
      }
    }
    for (const [x, tip, width] of lights[k]!) {
      lightOpening(f, k, x, tip, width, rim);
      if (x > 0) lightOpening(f, k, -x, -tip, width, rim);
    }
  }
}

function needle(f: Face): void {
  const { out } = f;
  for (const [y, t, a, b, divisions] of [[294.3, 297, 1.2, 1.2, 3], [297, 305, 1.2, 0.5, 10], [305, 319, 0.5, 0.125, 20]] as const) {
    const n = f.full ? divisions : 1;
    const point = (s: number, i: number, depth: number): Vec3 => {
      const r = a + (b - a) * i / n;
      return f.p(s * r, y + (t - y) * i / n, r + depth);
    };
    for (let i = 0; i < n; i++) {
      out.quad(steel, point(-1, i, 0), point(1, i, 0), point(1, i + 1, 0), point(-1, i + 1, 0), 0.84 + 0.12 * hash(7, f.side, i));
      if (f.full) f.out.rib(shadow, point(-1, i, 0), point(1, i, 0), 0.028, 0.018, f.normal);
    }
    if (f.full) out.rib(steel, point(-1, 0, 0), point(-1, n - 0.04, 0), 0.052, 0.047, f.normal);
  }
  if (f.side === 0) out.quad(steel, [-0.125, 319, 0.125], [0.125, 319, 0.125], [0.125, 319, -0.125], [-0.125, 319, -0.125]);
  if (f.full && f.side % 2 === 1) {
    for (const [y, reach] of [[286, 6.22], [296, 3.91]] as const) {
      for (const offset of [0, 0.2]) out.stick(shadow, f.p(0, y + offset, 1), f.p(0, y + offset, reach), 0.082);
      for (const [off, h] of [[0.05, 2.38], [0.62, 1.96], [1.25, 1.18]] as const) out.tube(steel, f.p(0, y, reach - off), f.p(0, y + h, reach - off), 0.065);
    }
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  const faces = Array.from({ length: 4 }, (_, i) => new Face(out, i, full));
  for (const [x, z, y, t, floors, front, side] of [
    [25.5, 30.5, 0, 15, 4, 17, 21],
    [25.5, 30.5, 15, 55, 12, 17, 21],
    [23, 27, 55, 62, 2, 15, 19],
    [22, 25, 62, 79, 5, 15, 17],
    [21, 22, 79, 89, 3, 15, 15],
    [20.5, 20, 89, 101, 3, 13, 13],
  ] as const) {
    courses(out, x, z, y, t, y === 0 ? stone : brick, full);
    for (const f of faces) {
      if (f.side % 2) lowerFloors(f, z, x, y, t, floors, side);
      else lowerFloors(f, x, z, y, t, floors, front);
    }
  }
  out.prism(stone, [[-21, 20.5], [21, 20.5], [21, -20.5], [-21, -20.5]], 101, 106, { flare: 0.976, top: roof });
  courses(out, 18, 18, 106, 200, brick, full);
  out.box(brick, [-15, 200, -15], [15, 210, 15], 1, "-y");
  out.box(brick, [-8.6, 200, -18], [8.6, 210, 18], 1, "-y +y");
  out.box(brick, [-18, 200, -8.6], [18, 210, 8.6], 1, "-y +y");
  out.box(shadow, [-13.4, 210, -13.4], [13.4, 231, 13.4], 0.92, "-y");
  out.box(brick, [-11, 210, -15], [11, 231, 15], 1, "-y +y");
  out.box(brick, [-15, 210, -11], [15, 231, 11], 1, "-y +y");
  for (const f of faces) {
    if (full) wheels(f, f.side % 2 ? 20 : 20.5, f.side % 2 ? 20.5 : 20);
    radiator(f);
    shaft(f);
    f.bar(roof, 0, 209.98, 15, 17.2, 0.02, 3);
    f.bar(steel, 0, 230.98, 13.38, 22, 0.02, 1.62);
    f.bar(brick, 0, 231, 13.36, 15, 3, 1.64);
    shoulders(f);
    crown(f);
    needle(f);
  }
  return out.done();
}

export const chryslerBuilding: Landmark = {
  id: "chrysler-building",
  name: { en: "Chrysler Building", ja: "クライスラービル" },
  place: { en: "New York, United States", ja: "アメリカ・ニューヨーク" },
  year: 1930,
  height: 319,
  heightSource: {
    en: "English Wikipedia (from CTBUH): 1,046 ft (319 m) to the tip of the spire",
    ja: "ウィキペディア英語版（出典はCTBUH）：尖塔の先まで1,046フィート（319m）",
  },
  at: { lon: -73.97528, lat: 40.75167 },
  turn: 209,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by David Shankbone, retouched by Overand (public domain), Epicgenius (CC BY-SA 4.0), Carol M. Highsmith (public domain), Jason Eppink (CC BY 2.0) and Rev Stan (CC BY 2.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "David Shankbone（Overandが修整、パブリックドメイン）、Epicgenius（CC BY-SA 4.0）、Carol M. Highsmith（パブリックドメイン）、Jason EppinkとRev Stan（CC BY 2.0）の写真（ウィキメディア・コモンズ）をなぞって作成。寸法はウィキペディア英語版によります",
    },
    basedOn: {
      en: "The setbacks and window bays, the wheels and winged radiator caps, the eight eagles and the arches of the stainless steel crown",
      ja: "段状のセットバックと窓の並び、車輪の飾り、翼の付いたラジエーターキャップ、8羽のワシ、頂上のステンレスのアーチ",
    },
  },
  tags: ["skyscraper", "stone", "art-deco", "new-york", "usa"],
  status: "real",
  setting: { surroundings: "city", light: "crown", lamp: "#fff0d2", from: 235 },
  build,
};
