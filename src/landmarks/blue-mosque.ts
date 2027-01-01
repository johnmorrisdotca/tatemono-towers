import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import { archHead, archWall } from "../parts/arch.ts";
import { dome, type Profile } from "../parts/dome.ts";
import type { Detail, Landmark } from "../types.ts";

const stone = "blueMosqueStone";
const marble = "blueMosqueMarble";
const ashlar = "blueMosqueAshlar";
const granite = "blueMosqueGranite";
const red = "blueMosquePorphyry";
const lead = "blueMosqueLead";
const seam = "blueMosqueSeam";
const gold = "blueMosqueGold";
const grille = "blueMosqueGrille";
const dark = "blueMosqueShadow";
const paving = "blueMosquePaving";
const pi = Math.PI;
const tau = 2 * pi;
const signs = [-1, 1];
const hall = -27.5;
const court = 27.5;
const flank = 32.5;
const outerEdge = 36.5;

function face(x: number, z: number, angle: number, radius = 0) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return (u: number, y: number, d = 0): Vec3 => [x + u * c + (radius + d) * s, y, z - u * s + (radius + d) * c];
}

type Face = ReturnType<typeof face>;

function slab(out: Builder, p: Face, m: MaterialName, u: number, w: number, y: number, top: number, back: number, front: number, shade = 1): void {
  const a = p(u - w / 2, y, back);
  const b = p(u + w / 2, y, back);
  const c = p(u - w / 2, y, front);
  out.block(m, a, [b[0] - a[0], 0, b[2] - a[2]], [0, top - y, 0], [c[0] - a[0], 0, c[2] - a[2]], shade);
}

function panel(out: Builder, p: Face, m: MaterialName, u: number, w: number, y: number, h: number, d: number, shade = 1): void {
  const a = p(u - w / 2, y, d);
  const b = p(u + w / 2, y, d);
  out.pane(m, a, [b[0] - a[0], 0, b[2] - a[2]], [0, h, 0], shade);
}

function masonry(out: Builder, p: Face, u: number, w: number, y: number, h: number, d: number): void {
  const n = Math.ceil(w / 1.42);
  const rows = Math.ceil(h / 0.62);
  for (let j = 0; j < rows; j++) {
    for (let i = -(j % 2) * 0.5; i < n; i++) {
      const a = Math.max(0, i) * w / n;
      const b = Math.min(n, i + 1) * w / n;
      const tone = Math.sin(41 * i + 3.47 * j + 2.8 * u);
      if (tone < -0.24) continue;
      panel(out, p, tone > 0.96 ? marble : stone, u - w / 2 + (a + b) / 2, b - a - 0.018,
        y + j * h / rows, h / rows - 0.018, d + 0.009, 0.98 - 0.095 * tone);
    }
  }
}

function balustrade(out: Builder, p: Face, u: number, span: number, y: number, d: number): void {
  const count = Math.round(span / 0.55);
  const pitch = span / count;
  slab(out, p, ashlar, u, span, y - 0.15, y + 0.09, d - 0.43, d + 0.1);
  slab(out, p, marble, u, span, y + 1.04, y + 1.22, d - 0.45, d + 0.13);
  for (let i = 0; i < count; i++) {
    const a = u + (i + 0.5) * pitch - span / 2;
    const w = i % 6 === 0 ? 0.32 : 0.17;
    slab(out, p, stone, a, w, y + 0.08, y + 1.05, d - 0.29, d);
    panel(out, p, marble, a, w + 0.1, y + 0.87, 0.17, d + 0.018);
  }
}

function windowBay(out: Builder, p: Face, u: number, sill: number, w: number, h: number, d: number, square = false): void {
  const r = w / 2;
  const rise = square ? 0 : r * 1.25;
  const y = sill + h - rise;
  const rim = Math.min(0.18, w * 0.105);
  const front = d + 0.105;
  const head = square ? [[-r, 0], [r, 0]] as const : archHead("pointed", w, rise, 3);
  panel(out, p, square ? dark : grille, u, w, sill, y - sill, d + 0.025);
  for (const s of signs) {
    panel(out, p, marble, u + s * (r + rim / 2), rim, sill, y - sill, front, 0.9);
    const a = u + s * r;
    const back = s > 0 ? d + 0.025 : front;
    const edge = s > 0 ? front : d + 0.025;
    out.quad(ashlar, p(a, sill, back), p(a, sill, edge), p(a, y, edge), p(a, y, back), 0.65);
  }
  for (let i = 1; i < head.length; i++) {
    const [a, b] = head[i - 1]!;
    const [c, e] = head[i]!;
    const outer = (x: number, v: number) => p(u + x * (1 + rim / r), y + (square ? rim : v * (1 + rim / rise)), front);
    const l = p(u + a, y + b, front);
    const t = p(u + c, y + e, front);
    const lb = p(u + a, y + b, d + 0.025);
    const tb = p(u + c, y + e, d + 0.025);
    out.quad(i % 2 ? ashlar : marble, l, t, outer(c, e), outer(a, b), 0.94);
    out.quad(ashlar, l, lb, tb, t, 0.57);
    if (!square) out.tri(grille, p(u, y, d + 0.025), tb, lb);
  }
  panel(out, p, marble, u, w + 2 * rim, sill - rim, rim, front);
  const count = w > 1.25 ? 6 : 4;
  const step = w / count;
  const bars = square ? granite : stone;
  const t = step * (square ? 0.17 : 0.4);
  for (let i = 1; i < count; i++) {
    const v = -r + i * step;
    panel(out, p, bars, u + v, t, sill, y - sill + rise * (1 - Math.pow(Math.abs(v / r), 1.62)), d + 0.04, 0.98);
  }
  for (let j = 1; j * step < h - t; j++) {
    const v = sill + j * step;
    const f = v <= y ? 1 : Math.sqrt(1 - ((v - y) / rise) ** 1.5);
    panel(out, p, bars, u, w * f, v, t, d + 0.046, 0.96);
  }
}

function finial(out: Builder, detail: Detail, x: number, z: number, base: number, top: number, needle = false): void {
  const h = top - base;
  if (detail === "light" || h < 1.65) {
    out.turned(gold, [[h * (needle ? 0.05 : 0.124), base], [h * 0.046, base + h * 0.35], [0, top]], x, z, 5);
    return;
  }
  const profile: Profile = [
    [needle ? 0.049 : 0.22, 0], [needle ? 0.04 : 0.19, 0.13], [0.04, 0.29],
    [0.075, 0.32], [0.064, 0.36], [0.02, 0.383], [0.02, 0.49], [0.062, 0.52],
    [0.05, 0.55], [0.019, 0.58], [0.018, 0.655], [0.051, 0.69], [0.018, 0.735],
    [0.015, 0.79], [0.039, 0.81], [0.014, 0.84], [0.013, 0.9],
  ];
  out.turned(gold, profile.map(([r, v]) => [r * h * (needle ? 0.7 : 1), base + v * h]), x, z, 8);
  if (!needle) {
    for (let i = 0; i < 16; i++) {
      const a = tau * i / 16;
      const side = face(x, z, a);
      out.rib(gold, side(0, base, h * 0.22), side(0, base + h * 0.135, h * 0.187),
        h * 0.018, h * 0.012, [Math.sin(a), 0, Math.cos(a)]);
    }
  }
  const p = face(x, z, -pi / 5);
  const horn = (j: number, inner: boolean) => {
    const a = 2.45 * j / 6;
    const r = inner ? 0.046 : 0.065;
    return p(h * r * Math.sin(a), top - h * (r * (Math.cos(a) - Math.cos(2.45))));
  };
  for (let j = -6; j < 6; j++) {
    const a = horn(j, false), b = horn(j + 1, false), c = horn(j + 1, true), d = horn(j, true);
    out.quad(gold, a, b, c, d);
    out.quad(gold, d, c, b, a);
  }
}

// The lead sheets narrow towards the gilded cap. The half domes end at the four great arches.
function roof(out: Builder, detail: Detail, x: number, z: number, r: number, y: number, h: number, n: number, angle?: number): void {
  const full = detail === "full";
  const half = angle !== undefined;
  const start = (angle ?? 0) - (half ? pi / 2 : 0);
  const steps = full ? (r > 12 ? 10 : r > 4 ? 6 : r < 1.9 ? 3 : 4) : (r > 4 ? 3 : 2);
  const segs = full ? n : r > 8 ? 12 : r > 4 ? 8 : 6;
  const arc = 2 * Math.atan(h / r);
  const profile: Profile = Array.from({ length: steps + 1 }, (_, i) => {
    const a = arc * (1 - i / steps);
    return [r * Math.sin(a) / Math.sin(arc), y + h * (Math.cos(a) - Math.cos(arc)) / (1 - Math.cos(arc))];
  });
  dome(out, lead, profile, x, z, detail, {
    segs, ...(half ? { sweep: [start, start + pi] as const } : {}),
    shade: (i, j) => (i === 0 ? 0.74 : 0.955) + 0.053 * Math.sin(j * 83 + Math.floor(i / 2) * 3),
  });
  if (!full) return;
  for (let j = 0; j < (half ? n / 2 : n); j++) {
    const p = face(x, z, start + tau * j / n);
    const w = Math.min(0.037, r * 0.0085);
    for (let i = 1; i <= steps; i++) {
      const [a, b] = profile[i - 1]!;
      const [c, d] = profile[i]!;
      const left = w * Math.min(1, 3 * a / r);
      const right = w * Math.min(1, 3 * c / r);
      const l = p(-left, b + 0.018, a + 0.012);
      const t = p(left, b + 0.018, a + 0.012);
      const q = p(-right, d + 0.018, c + 0.012);
      if (i === steps) out.tri(seam, l, t, q);
      else out.quad(seam, l, t, p(right, d + 0.018, c + 0.012), q);
    }
  }
  if (r > 4) {
    const brim: Profile = [[r - 0.38, y - 0.23], [r + 0.08, y - 0.14], [r + 0.08, y], [r, y + 0.03]];
    dome(out, seam, brim, x, z, detail, { segs, ...(half ? { sweep: [start, start + pi] as const } : {}) });
    if (r > 9) {
      for (let i = 2; i < steps - 1; i += 2) {
        const [a, b] = profile[i]!;
        dome(out, seam, [[a + 0.035, b], [a, b + 0.05]], x, z, detail,
          { segs, ...(half ? { sweep: [start, start + pi] as const } : {}) });
      }
    }
  }
}

function drum(out: Builder, detail: Detail, x: number, z: number, r: number, foot: number, top: number, bays: number, angle?: number): void {
  const half = angle !== undefined;
  const start = (angle ?? 0) - (half ? pi / 2 : 0);
  const step = (half ? pi : tau) / bays;
  const segs = half ? bays * 2 : bays;
  dome(out, stone, [[r, foot], [r, top]], x, z, detail, {
    segs: detail === "full" ? segs : Math.min(12, segs),
    ...(half ? { sweep: [start, start + pi] as const } : {}),
    shade: (i) => i ? 0.88 : 0.99,
  });
  if (detail === "light") return;
  const h = top - foot;
  for (let i = 0; i < bays; i++) {
    const p = face(x, z, start + step * (i + 0.5), r * Math.cos(step / 2));
    windowBay(out, p, 0, foot + 0.22, Math.min(1.09, r * step * 0.49), h - 0.61, 0);
    if (!half && r > 10 && i % 2 === 0) {
      const b = face(x, z, start + i * step, r);
      const projection = i % 10 === 2 || i % 10 === 8 ? 1.85 : 0.47;
      slab(out, b, ashlar, 0, 0.48, foot - 0.15, top - 1.49, -0.25, projection);
      slab(out, b, stone, 0, 0.5, top - 1.49, top - 0.87, -0.25, projection * 0.54);
      out.stick(lead, b(0, top - 0.74, -0.1), b(0, top - 1.5, projection + 0.1), 0.67, 0.17);
    }
  }
}

function crown(out: Builder, detail: Detail): void {
  const full = detail === "full";
  out.box(stone, [hall - 12.87, 16.4, -12.87], [hall + 12.87, 32.28, 12.87]);
  out.box(lead, [hall - 13.29, 32.25, -13.29], [hall + 13.29, 32.57, 13.29]);
  drum(out, detail, hall, 0, 12.12, 32.51, 36.58, 40);
  roof(out, detail, hall, 0, 12.37, 36.58, 7.62, 96);
  finial(out, detail, hall, 0, 44.14, 51.55);
  for (let k = 0; k < 4; k++) {
    const angle = k * pi / 2;
    const p = face(hall, 0, angle);
    const [x, , z] = p(0, 0, 12.82);
    drum(out, detail, x, z, 10.19, 23.12, 26.28, 14, angle);
    roof(out, detail, x, z, 10.52, 26.28, 4.98, 56, angle);
    const sweep = [angle - pi / 2, angle + pi / 2] as const;
    dome(out, stone, [[10.69, 16.48], [10.69, 20.31]], x, z, detail, { segs: 32, sweep });
    dome(out, lead, [[10.98, 20.24], [10.11, 23.24]], x, z, detail, { segs: 32, sweep });
    if (full) {
      slab(out, p, ashlar, 0, 22, 25.74, 32.12, 12.67, 13.14, 0.68);
      slab(out, p, marble, 0, 5.1, 31.91, 32.13, 12.8, 14.52);
      for (const s of signs) {
        for (let i = 0; i < 8; i++) {
          const a = s * (3.06 + i * 1.04);
          const y = 31.66 - (i / 7) ** 1.58 * 4.78;
          slab(out, p, ashlar, a, 1.04, 25.8, y, 13.05, 14.38, 0.73);
          slab(out, p, marble, a, 1.12, y - 0.17, y, 13, 14.62);
          panel(out, p, marble, a - s * 0.47, 0.14, y - 1.04, 0.88, 14.41);
          slab(out, p, lead, a, 1.2, y, y + 0.09, 13, 14.69);
        }
        for (let i = 0; i < 3; i++) {
          const h = 26.36 - i * 2.12;
          const end = 19.2 + i * 3.2;
          slab(out, p, stone, s * 12.9, 4.62, 16.57, h, 14.3, end);
          slab(out, p, lead, s * 12.9, 4.94, h, h + 0.24, 14.22, end + 0.26);
          panel(out, p, ashlar, s * 12.9, 4.62, h - 0.27, 0.27, end + 0.02, 0.76);
        }
      }
    }
    for (const a of [-1, 0, 1]) {
      const direction = angle + a * 0.94;
      const [u, , v] = face(x, z, direction)(0, 0, a ? 7.55 : 7.92);
      const r = a === 0 ? 5.09 : 4.57;
      drum(out, detail, u, v, r, 16.58, 20.32, 6, direction);
      roof(out, detail, u, v, r + 0.16, 20.32, a ? 2.49 : 3.05, 24, direction);
    }
    const cx = hall + (k < 2 ? 20.12 : -20.12);
    const cz = k === 0 || k === 3 ? 22.68 : -22.68;
    drum(out, detail, cx, cz, 5.14, 16.58, 19.47, 14);
    roof(out, detail, cx, cz, 5.39, 19.47, 4.44, 32);
    finial(out, detail, cx, cz, 23.87, 29.48);
    const [tx, , tz] = p(13.74, 0, 13.74);
    const turretEaves = 32.34;
    slab(out, p, stone, 13.74, 6.48, 16.52, turretEaves, 10.5, 16.98);
    roof(out, detail, tx, tz, 3.43, turretEaves, 2.69, 24);
    if (full) {
      finial(out, detail, tx, tz, 34.98, 37.16);
      slab(out, p, lead, 13.74, 6.77, 32.14, 32.39, 10.35, 17.13);
      slab(out, p, ashlar, 13.74, 6.69, 25.93, 26.34, 10.39, 17.08);
      for (let j = 0; j < 4; j++) {
        const wall = face(tx, tz, j * pi / 2, 3.24);
        masonry(out, wall, 0, 6.48, 26.35, 5.77, 0);
        panel(out, wall, dark, -1.85, 0.34, 26.44, 1.16, 0.025);
      }
      for (const s of signs) {
        const [a, , b] = p(s * 13.68, 0, 25.36);
        out.turned(stone, [[1.59, 16.57], [1.59, 22.83]], a, b, 10);
        out.turned(marble, [[1.59, 22.49], [1.76, 22.67], [1.76, 22.83]], a, b, 10);
        roof(out, detail, a, b, 1.83, 22.83, 1.34, 12);
        finial(out, detail, a, b, 24.14, 25.12);
      }
    }
  }
}

// Each gallery rests on tiers of projecting stone teeth under a pierced parapet.
function balcony(out: Builder, x: number, z: number, y: number, r: number, full: boolean): void {
  const wide = r + 1.07;
  if (!full) {
    out.turned(stone, [[r, y - 1.65], [wide, y], [wide, y + 1.12], [r - 0.12, y + 1.12]], x, z, 6);
    return;
  }
  const n = 20;
  out.turned(marble, [
    [r, y - 2.04], [r + 0.2, y - 1.83], [r + 0.2, y - 1.64], [wide - 0.21, y - 0.49],
    [wide - 0.18, y - 0.36], [wide, y - 0.21], [wide, y], [r - 0.15, y],
  ], x, z, n, (i) => [0.74, 0.9, 0.55, 0.76, 0.84, 1, 0.86][i]!);
  out.turned(stone, [[wide - 0.06, y], [wide - 0.06, y + 1.06], [wide - 0.25, y + 1.06], [wide - 0.25, y]], x, z, n);
  out.turned(marble, [[wide - 0.07, y + 0.98], [wide, y + 1.04], [wide, y + 1.15], [wide - 0.28, y + 1.15], [wide - 0.26, y + 1.01]], x, z, n);
  for (let j = 0; j < n; j++) {
    const p = face(x, z, tau * (j + 0.5) / n);
    const d = (wide - 0.06) * Math.cos(pi / n);
    const w = d * 2 * Math.tan(pi / n);
    panel(out, p, grille, 0, w * 0.72, y + 0.15, 0.72, d + 0.014);
    for (const s of signs) {
      panel(out, p, marble, s * w * 0.12, 0.085, y + 0.15, 0.72, d + 0.022);
      panel(out, p, marble, 0, w * 0.74, y + 0.47 + s * 0.124, 0.093, d + 0.024);
    }
    out.rib(marble, p(-w / 2, y, d), p(-w / 2, y + 1.04, d), 0.104, 0.075, [Math.sin(tau * j / n), 0, Math.cos(tau * j / n)]);
    for (let i = 0; i < 3; i++) {
      const v = y - 0.34 - i * 0.49;
      const b = wide - 0.13 - i * 0.27;
      const u = (i % 2) * w * 0.41;
      const a = p(u - w * 0.43, v, b - 0.14), c = p(u + w * 0.43, v, b - 0.14);
      const tip = p(u, v - 0.74, b - 0.17);
      const mid = p(u, v, b + 0.09);
      out.tri(stone, a, tip, mid, 0.76);
      out.tri(marble, mid, tip, c, 0.96);
      out.tri(stone, a, mid, c);
    }
  }
}

function minaret(out: Builder, detail: Detail, x: number, z: number, outer: boolean): void {
  const full = detail === "full";
  const n = full ? 20 : 6;
  const heights = outer ? [24.1, 35.05] : [25.51, 35.17, 44.72];
  const eaves = outer ? 43.19 : 51.42;
  const tip = outer ? 55.9 : 64;
  const r = outer ? 1.34 : 1.48;
  out.turned(stone, [[2.64, 0], [2.64, 9.41], [r, 14.72]], x, z, full ? 12 : 6);
  if (full) {
    out.turned(ashlar, [[2.83, 0], [2.83, 0.87], [2.64, 1.14]], x, z, 12);
    out.turned(marble, [[2.64, 9.04], [2.78, 9.23], [2.78, 9.46], [2.54, 9.87]], x, z, 12);
    out.turned(ashlar, [[r, 14.54], [r + 0.13, 14.71], [r + 0.13, 14.94], [r, 15.02]], x, z, n);
    for (let j = 0; j < 12; j++) {
      const a = tau * j / 12;
      const b = face(x, z, a);
      out.rib(ashlar, b(0, 9.47, 2.62), b(0, 14.7, r), 0.105, 0.07, [Math.sin(a), 0, Math.cos(a)]);
      const p = face(x, z, a + pi / 12, 2.64 * Math.cos(pi / 12));
      masonry(out, p, 0, 1.35, 1.09, 7.93, 0);
    }
  }
  let base = 14.69;
  for (let i = 0; i <= heights.length; i++) {
    const y = heights[i] ?? eaves;
    const radius = r - i * 0.089;
    out.turned(stone, [[radius, base], [radius, y]], x, z, n, (_, j) => 0.971 + 0.029 * Math.cos(j * 3));
    if (full) {
      for (let j = 0; j < n; j++) {
        const p = face(x, z, tau * (j + 0.5) / n, radius * Math.cos(pi / n));
        if (i < heights.length) panel(out, p, ashlar, 0, 0.068, base, y - base - 1.8, 0.015, 0.74);
        for (let k = 0; k < 3; k++) {
          const v = base + (y - base - 1.2) * (k + 0.5 + 0.37 * Math.sin(j * 3.73 + k)) / 3;
          panel(out, p, ashlar, 0, radius * 0.293, v, 0.38, 0.005, 1.05);
        }
        if (i === heights.length) panel(out, p, dark, 0, 0.17, y - 0.73, 0.43, 0.022);
      }
    }
    if (i < heights.length) balcony(out, x, z, y, radius, full);
    base = y;
  }
  const cap = r - heights.length * 0.089 + 0.13;
  const point = tip - 2.59;
  if (full) {
    out.turned(marble, [[cap - 0.21, eaves - 0.32], [cap + 0.08, eaves - 0.15], [cap + 0.08, eaves], [cap, eaves]], x, z, n);
    for (let j = 0; j < n; j++) {
      const a = tau * j / n;
      const p = face(x, z, a);
      out.rib(seam, p(0, eaves, cap), p(0, point, 0.09), 0.052, 0.029, [Math.sin(a), 0, Math.cos(a)]);
    }
    for (let j = 1; j < 6; j++) {
      const v = eaves + (point - eaves) * j / 6;
      const w = cap + (0.09 - cap) * j / 6 + 0.027;
      out.turned(seam, [[w, v], [w, v + 0.065]], x, z, n);
    }
  }
  out.turned(lead, [[cap, eaves], [0.09, point]], x, z, n);
  finial(out, detail, x, z, point - 0.04, tip, true);
}

function colonnade(out: Builder, p: Face, span: number, count: number, foot: number, top: number, d: number, large: boolean, closedEnds = false): void {
  const step = span / count;
  const r = large ? 0.38 : 0.166;
  const spring = top - step * 0.54 - (large ? 0.92 : 0.35);
  const depth = r * 3.4;
  const rise = step * 0.54;
  const width = step - r * (large ? 3.12 : 2.72);
  const head = archHead("pointed", width, rise, large ? 7 : 4);
  for (let i = 0; i <= count; i++) {
    const u = i * step - span / 2;
    if (!closedEnds || i < count) {
      const [x, , z] = p(u, 0, d - depth / 2);
      const m = large ? (i % 3 === 0 ? red : granite) : stone;
      out.turned(m, [[r * 1.23, foot], [r * 1.23, foot + r], [r, foot + 1.45 * r], [r * 0.89, spring - r * 2.1]], x, z, 8);
      out.turned(marble, [[r, spring - 2.2 * r], [r * 1.16, spring - r * 1.7], [r * 1.7, spring - 0.54 * r]], x, z, 8);
      slab(out, p, marble, u, r * 3.54, spring - 0.54 * r, spring + 0.04, d - depth, d);
      if (large) {
        out.turned(gold, [[r * 0.97, spring - 2.47 * r], [r * 0.97, spring - 2.17 * r]], x, z, 8);
        panel(out, p, grille, u, 0.28, top - 0.94, 0.29, d + 0.01);
      }
    }
    if (i === count) break;
    const mid = u + step / 2;
    const band = r * 0.72;
    for (let j = 1; j < head.length; j++) {
      const [a, b] = head[j - 1]!, [c, e] = head[j]!;
      const l = p(mid + a, spring + b, d), t = p(mid + c, spring + e, d);
      const lb = p(mid + a, spring + b, d - depth), tb = p(mid + c, spring + e, d - depth);
      out.quad(stone, l, t, p(mid + c, top, d), p(mid + a, top, d));
      out.quad(ashlar, tb, lb, p(mid + a, top, d - depth), p(mid + c, top, d - depth), 0.82);
      const m = large && j % 2 ? red : marble;
      out.quad(m, l, lb, tb, t, 0.63);
      const edge = (v: number, h: number, scale: number) => p(mid + v * (1 + 2 * scale / width), spring + h * (1 + scale / rise), d + 0.035);
      out.quad(m, edge(a, b, 0), edge(c, e, 0), edge(c, e, band), edge(a, b, band));
    }
    for (const s of signs) {
      const a = mid + s * (step + width) / 4;
      panel(out, p, stone, a, (step - width) / 2, spring, top - spring, d);
      const v = a + (step - width) / 4;
      out.quad(ashlar, p(v, spring, d - depth), p(v - (step - width) / 2, spring, d - depth),
        p(v - (step - width) / 2, top, d - depth), p(v, top, d - depth), 0.82);
    }
    if (large) out.stick(grille, p(u, spring, d - 0.36), p(u + step, spring, d - 0.36), 0.078);
  }
}

function gallery(out: Builder, detail: Detail, p: Face, span: number, count: number, top: number): void {
  if (detail === "light") {
    slab(out, p, ashlar, 0, span, 0, top, 0, 3.39);
    slab(out, p, lead, 0, span + 0.34, top, top + 0.64, 0, 3.6);
    return;
  }
  const floors = top > 9 ? 2 : 1;
  for (let i = 0; i < floors; i++) {
    const y = i * top / floors;
    slab(out, p, marble, 0, span + 0.5, y, y + 0.38, -0.18, 3.58);
    colonnade(out, p, span, count, y + 0.38, y + top / floors, 3.35, false);
    for (let j = 0; j < count; j++) {
      const u = span * ((j + 0.5) / count - 0.5);
      panel(out, p, ashlar, u, span / count, y + 0.39, top / floors - 0.4, 0.024, 0.46);
      windowBay(out, p, u, y + 0.9, 1.05, 2.34, 0.04, true);
    }
  }
  slab(out, p, marble, 0, span + 0.41, top - 0.15, top + 0.16, -0.04, 3.54);
  slab(out, p, lead, 0, span + 0.54, top + 0.16, top + 0.34, -0.04, 3.67);
  for (let i = 0; i < count; i++) {
    const [x, , z] = p(span * ((i + 0.5) / count - 0.5), 0, 1.71);
    roof(out, detail, x, z, span / count * 0.492, top + 0.33, floors === 2 ? 0.63 : 1.18, 10);
  }
  if (floors === 2) {
    const a = span / 2 + 0.23;
    out.quad(lead, p(-a, top + 0.34, 3.67), p(a, top + 0.34, 3.67),
      p(a, top + 0.88, 1.74), p(-a, top + 0.88, 1.74));
  }
}

function prayerHall(out: Builder, detail: Detail): void {
  const full = detail === "full";
  out.box(stone, [-55, 0, -flank], [0, 16.37, flank]);
  out.box(lead, [-55.32, 16.35, -flank - 0.32], [0.32, 16.69, flank + 0.32]);
  for (let k = 0; k < 4; k++) {
    const angle = k * pi / 2;
    const side = k % 2 === 0;
    const p = face(hall, 0, angle, side ? flank : 27.5);
    const span = side ? 55 : 2 * flank;
    if (side) {
      gallery(out, detail, p, 23.4, 8, 9.86);
      for (const s of signs) {
        const [x, , z] = p(s * 20.53, 0);
        gallery(out, detail, face(x, z, angle), 10.06, 3, 7.28);
        slab(out, p, stone, s * 13.62, 3.82, 0, 17.24, -1.22, 3.73);
        slab(out, p, marble, s * 13.62, 4.06, 16.78, 17.29, -1.48, 3.94);
        if (full) {
          masonry(out, p, s * 13.62, 3.82, 0.55, 16.15, 3.73);
          slab(out, p, stone, s * 13.62, 3.18, 17.28, 19.55, 0.08, 3.26);
          slab(out, p, lead, s * 13.62, 3.5, 19.54, 19.76, -0.09, 3.4);
          panel(out, p, dark, s * 13.62, 0.6, 17.6, 1.04, 3.28);
          panel(out, p, grille, s * 13.62, 0.82, 2.31, 1.45, 3.76);
          const [a, , b] = p(s * 13.62, 0, 1.66);
          roof(out, detail, a, b, 1.61, 19.75, 1.21, 12);
          finial(out, detail, a, b, 20.92, 22.17);
          for (const y of [0.52, 4.92, 9.86, 16.41]) slab(out, p, marble, s * 13.62, 3.96, y, y + 0.24, -0.38, 3.87);
          balustrade(out, p, s * 9.07, 5.6, 16.69, 0.16);
          out.stick(ashlar, p(s * 12.29, 13.34, 3.72), p(s * 11.54, 16.34, 0.18), 0.42, 0.4);
        }
      }
    }
    slab(out, p, stone, 0, 12.6, 16.31, 18.02, -1.26, 0.27);
    if (!full) continue;
    slab(out, p, lead, 0, 13.04, 17.96, 18.19, -1.42, 0.56);
    slab(out, p, marble, 0, 12.88, 17.69, 17.94, -1.29, 0.41);
    slab(out, p, marble, 0, span + 0.36, 15.92, 16.35, -0.37, 0.31);
    slab(out, p, ashlar, 0, span + 0.22, 15.67, 15.94, -0.1, 0.18);
    masonry(out, p, 0, span - 0.06, 10.57, 5.07, 0);
    for (const u of side ? [-20.56, -8.53, 0, 8.53, 20.56] : [-24, -12, 0, 12, 24]) {
      const r = !side ? 5.62 : Math.abs(u) > 15 ? 4.65 : u === 0 ? 4.89 : 3.26;
      const foot = Math.abs(u) > 15 && side ? 9.04 : 10.78;
      const y = 11.21;
      const head = archHead("pointed", r * 2, r < 4 ? 3.19 : 4.12, 6);
      for (let i = 1; i < head.length; i++) {
        const [a, b] = head[i - 1]!, [c, d] = head[i]!;
        const l = p(u + a, y + b, 0.23), t = p(u + c, y + d, 0.23);
        out.quad(ashlar, l, p(u + a, y + b, 0.016), p(u + c, y + d, 0.016), t, 0.72);
        out.quad(i % 2 ? marble : stone, l, t, p(u + c * 1.074, y + d * 1.074, 0.23), p(u + a * 1.074, y + b * 1.074, 0.23));
      }
      if (r < 4) {
        for (const s of signs) windowBay(out, p, u + s * 1.19, foot, 1.38, 2.82, 0.022);
      } else {
        for (const s of [-1, 0, 1]) windowBay(out, p, u + s * r * 0.57, foot, s ? 1.33 : 1.69, (s ? 13.44 : 14.84) - foot, 0.022);
      }
      slab(out, p, marble, u, 2 * r, foot - 0.29, foot - 0.1, -0.04, 0.23);
    }
    if (!side && k !== 1) {
      for (let i = -9; i <= 9; i++) {
        windowBay(out, p, i * 3.13, 1.18, 1.6, 3.23, 0, true);
        windowBay(out, p, i * 3.13, 6.14, 1.48, 3.52, 0);
      }
      for (const y of [0.48, 5.08, 10.21]) slab(out, p, marble, 0, span + 0.32, y, y + 0.29, -0.25, 0.32);
    }
  }
}

function fountain(out: Builder, detail: Detail): void {
  out.turned(marble, [[3.69, 0.26], [3.69, 0.59], [2.94, 0.59], [2.94, 2.19], [0, 2.19]], court, 0, 6);
  if (detail === "full") {
    for (let i = 0; i < 6; i++) {
      const a = tau * i / 6;
      const [x, , z] = face(court, 0, a)(0, 0, 3.01);
      out.turned(red, [[0.36, 0.59], [0.36, 0.85], [0.26, 1.03], [0.23, 3.73]], x, z, 8);
      out.turned(marble, [[0.25, 3.56], [0.44, 3.94], [0.44, 4.14]], x, z, 8);
      const p = face(court, 0, a + pi / 6, 2.92);
      archWall(out, marble, p(-1.69, 3.99), p(1.69, 3.99),
        { width: 2.35, kind: "pointed", spring: 0.19, rise: 1.18, top: 1.69, depth: 0.63, reveal: ashlar }, detail);
      panel(out, p, ashlar, 0, 2.42, 0.83, 1.12, -0.35);
      for (let j = -1; j <= 1; j++) panel(out, p, marble, j * 0.8, 0.71, 0.9, 0.97, -0.32);
      slab(out, p, marble, 0, 2.93, 2.12, 2.31, -0.64, -0.13);
    }
  } else out.turned(ashlar, [[2.59, 2.19], [2.59, 5.65]], court, 0, 6);
  out.turned(marble, [[3.42, 5.62], [3.75, 5.83], [0, 5.83]], court, 0, 6);
  roof(out, detail, court, 0, 3.26, 5.81, 1.96, 18);
  finial(out, detail, court, 0, 7.73, 8.98);
}

function portal(out: Builder, detail: Detail, p: Face, main: boolean, door: boolean): void {
  const h = main ? 13.76 : 11.34;
  const w = main ? 8.42 : 6.16;
  const front = main ? 1.93 : 1.39;
  const back = door ? 0.08 : -1.34;
  const width = main ? 4.47 : 3.65;
  const spring = main ? 5.93 : 4.49;
  const rise = main ? 3.21 : 2.46;
  archWall(out, marble, p(-w / 2, 0.26, front), p(w / 2, 0.26, front), {
    kind: "pointed", width, spring, rise, top: h - 0.26, depth: front - back, reveal: ashlar,
    ...(door ? { back: dark } : {}),
  }, detail);
  if (!door) archWall(out, stone, p(w / 2, 0.26, back), p(-w / 2, 0.26, back),
    { kind: "pointed", width, spring, rise, top: h - 0.26, depth: 0 }, detail);
  for (const s of signs) {
    slab(out, p, stone, s * (w / 2 - 0.21), 0.46, 0.26, h, back - 0.05, front + 0.16);
    if (detail === "full") {
      slab(out, p, marble, s * (w / 2 - 0.59), 0.17, 0.26, h, front, front + 0.18);
      slab(out, p, ashlar, s * (width / 2 + 0.18), 0.34, 0.26, spring + 0.27, front, front + 0.21);
    }
  }
  slab(out, p, marble, 0, w + 0.58, h - 0.41, h, back - 0.14, front + 0.33);
  slab(out, p, lead, 0, w + 0.75, h, h + 0.23, back - 0.29, front + 0.41);
  if (main) {
    const [x, , z] = p(0, 0, door ? 3.77 : -3.77);
    slab(out, p, stone, 0, 7.94, 10.3, h, door ? -0.11 : -8.16, door ? 8.16 : 0.11);
    slab(out, p, lead, 0, 8.24, h, h + 0.19, door ? 0 : -8.32, door ? 8.32 : 0);
    roof(out, detail, x, z, 3.86, h + 0.18, 2.66, 20);
    if (detail === "full") finial(out, detail, x, z, h + 2.81, h + 4.32);
  }
  if (detail === "light") return;
  const band = archHead("pointed", width, rise, 8);
  for (let i = 1; i < band.length; i++) {
    const [a, b] = band[i - 1]!, [c, d] = band[i]!;
    const edge = (v: number, y: number, f: number) => p(v * f, spring + 0.26 + y * f, front + 0.08);
    out.quad(i % 2 ? ashlar : stone, edge(a, b, 1), edge(c, d, 1), edge(c, d, 1.17), edge(a, b, 1.17));
  }
  slab(out, p, marble, 0, w - 1.39, h - 3.06, h - 0.94, front, front + 0.17);
  panel(out, p, ashlar, 0, w - 1.87, h - 2.84, 1.64, front + 0.19);
  panel(out, p, stone, 0, w - 2.21, h - 2.67, 1.3, front + 0.21);
  if (main) {
    for (const d of door ? [8.21] : [front + 0.12, -8.21]) {
      const gable = (i: number, lift: number) => p(i * 1.05, h + lift + 1.72 * (1 - Math.abs(i) / 4) ** 1.75, d);
      for (let i = -4; i < 4; i++) {
        const a = gable(i, 0.08), b = gable(i + 1, 0.08);
        if (d > 0) out.quad(marble, p(i * 1.05, h - 0.1, d), p((i + 1) * 1.05, h - 0.1, d), b, a);
        else out.quad(stone, p((i + 1) * 1.05, h - 0.1, d), p(i * 1.05, h - 0.1, d), a, b);
        out.stick(ashlar, a, b, 0.49, 0.21);
      }
    }
  }
}

// The court has a higher entrance bay at either end of its long axis.
function courtyard(out: Builder, detail: Detail): void {
  const full = detail === "full";
  out.box(paving, [-0.12, 0, -outerEdge - 0.47], [56.15, 0.28, outerEdge + 0.47]);
  if (full) {
    for (let j = 0; j < 26; j++) {
      for (let i = 0; i < 20; i++) {
        out.pane(paving, [7.51 + i * 2, 0.293, 28.37 - j * 56.78 / 26], [1.977, 0, 0], [0, 0, -2.16], 0.954 + 0.046 * Math.sin(37 * i + 1.61 * j));
      }
    }
  }
  for (let k = 0; k < 4; k++) {
    const angle = k * pi / 2;
    const side = k % 2 === 0;
    const door = k === 3;
    const length = side ? 55 : 2 * outerEdge;
    const n = side ? 7 : 9;
    const step = length / n;
    const edge = side ? outerEdge : 27.5;
    const depth = side ? 2 * outerEdge / 9 : 55 / 7;
    const p = face(court, 0, angle, edge);
    const inner = face(court, 0, angle + pi, depth - edge);
    const w = side ? 6.16 : 8.42;
    if (!door) {
      for (const s of signs) {
        const span = (length - w) / 2;
        slab(out, p, stone, s * (w + span) / 2, span, 0.27, 10.38, -1.27, 0);
        if (full) {
          masonry(out, p, s * (w + span) / 2, span, 0.62, 8.95, 0);
          slab(out, p, marble, s * (w + span) / 2, span, 0.28, 0.78, -1.45, 0.18);
          slab(out, p, marble, s * (w + span) / 2, span, 9.4, 9.72, -1.3, 0.23);
          for (let j = 1; j <= (n - 1) / 2; j++) {
            const u = s * j * step;
            for (const sign of signs) {
              windowBay(out, p, u + sign * 1.49, 1.27, 1.37, 2.83, 0.015, true);
              windowBay(out, p, u + sign * 1.49, 5.07, 1.31, 2.93, 0.015);
            }
            slab(out, p, marble, u - s * step / 2, 0.42, 0.73, 9.45, -0.09, 0.22);
          }
        }
      }
    }
    const gate = door ? face(0, 0, pi / 2) : p;
    portal(out, detail, gate, !side, door);
    const span = step * (n - 2);
    const cover = side ? span : length;
    slab(out, p, marble, 0, cover, 0.28, 0.58, -depth - 0.99, 0);
    slab(out, p, stone, 0, cover, 10.13, 10.62, -depth - 0.73, 0.19);
    slab(out, p, lead, 0, cover + 0.18, 10.62, 10.85, -depth - 0.88, 0.35);
    if (full) {
      colonnade(out, inner, span, n - 2, 0.58, 10.21, 0.646, true, true);
      for (let i = 1; i < n - 1; i++) {
        const u = (i - (n - 1) / 2) * step;
        if (!u) continue;
        for (const s of signs) {
          const d = door ? -depth : 1.27 - depth;
          windowBay(out, inner, u + s * 1.52, 1.04, 1.48, 2.75, d, true);
          windowBay(out, inner, u + s * 1.52, 5.32, 1.25, 2.59, d, !side);
        }
      }
      if (!door) {
        const rail = (length - w) / 2;
        for (const s of signs) balustrade(out, p, s * (rail + w) / 2, rail, 10.84, 0.24);
      }
      if (!side) {
        slab(out, inner, marble, 0, step + 0.32, 10.15, 13.62, -1.12, 0.78);
        slab(out, inner, lead, 0, step + 0.53, 13.57, 13.89, -1.14, 0.95);
        panel(out, inner, ashlar, 0, 6.5, 10.62, 2.42, 0.8);
        panel(out, inner, stone, 0, 6.12, 10.84, 1.98, 0.82);
      }
    } else {
      slab(out, inner, ashlar, 0, span, 0.57, 10.23, -0.32, 0.32);
    }
    for (let i = side ? 1 : 0; i < (side ? n - 1 : n); i++) {
      const u = (i - (n - 1) / 2) * step;
      if (!side && !u) continue;
      const [x, , z] = p(u, 0, -depth / 2);
      roof(out, detail, x, z, 3.74, 10.84, 2.78, 16);
      if (full) finial(out, detail, x, z, 13.59, 14.59);
    }
  }
  fountain(out, detail);
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  prayerHall(out, detail);
  crown(out, detail);
  courtyard(out, detail);
  for (const s of signs) {
    for (const x of [-55, 0, 55]) minaret(out, detail, x, s * outerEdge, x === 55);
  }
  return out.done();
}

export const blueMosque: Landmark = {
  id: "blue-mosque",
  name: { en: "Blue Mosque", ja: "ブルーモスク" },
  place: { en: "Istanbul, Turkey", ja: "トルコ・イスタンブール" },
  year: 1617,
  height: 64,
  heights: { architectural: 64 },
  heightSource: { en: "English Wikipedia: 64 m", ja: "ウィキペディア英語版：64m" },
  at: { lon: 28.97694444, lat: 41.00527778 },
  turn: 43,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Alexxx1979 (CC BY-SA 4.0), Bigdaddy1204 at English Wikipedia (Public domain), Benh LIEU SONG (Flickr) (CC BY-SA 3.0), Jorge Láscar from Australia (CC BY 2.0), Gryffindor (CC BY-SA 4.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのAlexxx1979（CC BY-SA 4.0）、Bigdaddy1204 at English Wikipedia（パブリックドメイン）、Benh LIEU SONG (Flickr)（CC BY-SA 3.0）、Jorge Láscar from Australia（CC BY 2.0）、Gryffindor（CC BY-SA 4.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "Traced the tiers of domes, the balconies on the six minarets and the arches around the courtyard fountain from the photographs.",
      ja: "写真を見ながら、何段にも重なるドーム、6本の塔のバルコニー、中庭の噴水を囲むアーチをなぞりました。",
    },
  },
  tags: ["monument", "mosque", "istanbul", "turkey"],
  status: "real",
  setting: { surroundings: "garden", light: "flood", lamp: "#ffcd86", show: false },
  build,
};
