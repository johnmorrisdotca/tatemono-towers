import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import { archHead, archWall } from "../parts/arch.ts";
import type { Detail, Landmark } from "../types.ts";

const stone = "twbPortland";
const trim = "twbDress";
const granite = "twbGranite";
const slate = "twbSlate";
const lead = "twbLead";
const glass = "twbGlass";
const blue = "twbBlue";
const edge = "twbEdge";
const rail = "twbRail";
const white = "twbWhite";
const red = "twbRed";
const gold = "twbGold";
const sides = [-1, 1];
const tau = 2 * Math.PI;
const across: Vec3 = [0, 0, 1];

type Face = (u: number, y: number, d: number) => Vec3;
interface Work {
  out: Builder;
  full: boolean;
}

function face(x: number, z: number, nx: number, nz: number): Face {
  return (u, y, d) => [x + nz * u + nx * d, y, z - nx * u + nz * d];
}

function delta(a: Vec3, b: Vec3): Vec3 {
  return [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
}

function slab(out: Builder, m: MaterialName, x: number, z: number, w: number, d: number, lo: number, hi: number, shade = 1): void {
  out.block(m, [x - w / 2, lo, z - d / 2], [w, 0, 0], [0, hi - lo, 0], [0, 0, d], shade);
}

function panel(out: Builder, p: Face, m: MaterialName, u: number, w: number, lo: number, hi: number, d: number, shade = 1): void {
  const a = p(u - w / 2, lo, d);
  out.pane(m, a, delta(a, p(u + w / 2, lo, d)), [0, hi - lo, 0], shade);
}

function ledge(out: Builder, p: Face, m: MaterialName, u: number, w: number, lo: number, hi: number, d: number, depth: number, shade = 1): void {
  const a = p(u - w / 2, lo, d);
  out.block(m, a, delta(a, p(u + w / 2, lo, d)), [0, hi - lo, 0], delta(a, p(u - w / 2, lo, d + depth)), shade);
}

function masonry(out: Builder, p: Face, m: MaterialName, width: number, lo: number, hi: number, rows: number, pitch: number): void {
  const h = (hi - lo) / rows;
  for (let j = 0; j < rows; j++) {
    const y = lo + j * h;
    for (let i = 0; i * pitch - (j % 2) * pitch / 2 < width - 0.04; i++) {
      const start = (i - (j % 2) / 2) * pitch;
      const a = Math.max(0, start);
      const b = Math.min(width, start + pitch);
      const shade = 0.86 + ((i * 13 + j * 7 + i * j * 3) % 17) * 0.011;
      out.pane(m, p(a - width / 2 + 0.016, y + 0.018, 0.019),
        delta(p(a, 0, 0), p(b - 0.032, 0, 0)), [0, h - 0.036, 0], shade);
    }
  }
}

function roundel(out: Builder, p: Face, m: MaterialName, u: number, y: number, d: number, r: number, n = 12): void {
  const rim = (i: number) => p(u + r * Math.cos(tau * i / n), y + r * Math.sin(tau * i / n), d);
  for (let i = 0; i < n; i++) out.tri(m, p(u, y, d + r * 0.12), rim(i), rim(i + 1));
}

function hips(out: Builder, m: MaterialName, x: number, y: number, w: number, d: number, top: number, a: number, b: number, seams: number): void {
  for (const s of sides) {
    for (const end of [false, true]) {
      const p = face(x, 0, end ? s : 0, end ? 0 : s);
      const foot = (t: number) => p(t * (end ? d : w), y, end ? w : d);
      const ridge = (t: number) => p(t * (end ? b : a), top, end ? a : b);
      out.quad(m, foot(-1), foot(1), ridge(1), ridge(-1));
      if (seams) {
        const rows = Math.round((top - y) / 0.4);
        const course = (k: number, t: number) => p(
          k * (end ? d + (b - d) * t : w + (a - w) * t),
          y + (top - y) * t, 0.018 + (end ? w + (a - w) * t : d + (b - d) * t),
        );
        for (let j = 1; j < rows; j++) {
          const t = j / rows;
          out.quad(m, course(-1, t), course(1, t), course(1, t + 0.11 / rows), course(-1, t + 0.11 / rows), 0.59);
        }
      }
      for (let i = 0; i < seams; i++) {
        const t = 2 * i / seams - 1;
        out.stick(lead, foot(t), ridge(t), i ? 0.048 : 0.135, i ? 0.055 : 0.135);
      }
    }
  }
  out.quad(m, [x - a, top, b], [x + a, top, b], [x + a, top, -b], [x - a, top, -b]);
}

// The cutwaters project well beyond the rounded ends of the pier at road level.
function pier({ out, full }: Work, x: number): void {
  const count = full ? 20 : 6;
  const courses = full ? 17 : 2;
  for (const s of sides) {
    const p = face(x, 0, 0, s);
    const nose = (i: number, y: number) => {
      const t = i * 2 / count - 1;
      const a = t * Math.PI / 2;
      const toe = Math.max(0, 1 - Math.abs(t) * 1.6);
      const lip = Math.max(0, Math.min(toe, (6.92 - y) / 3.54 - Math.abs(t) * 0.4));
      return p((10.25 + Math.max(0, 9 - y) * 0.078) * Math.sin(a), y, 13.8 + 8.6 * Math.cos(a) + 5.6 * lip);
    };
    const wall = face(x + s * 10.25, 0, s, 0);
    for (let j = 0; j < courses; j++) {
      const lo = 9 * j / courses;
      const hi = 9 * (j + 1) / courses;
      const m = full && j < 4 ? "twbTide" : granite;
      const tone = full && j < 6 ? 0.66 + j * 0.045 : 1;
      const side = (u: number, h: number) => wall(u, h, (9 - h) * 0.078);
      out.quad(m, side(-13.8, lo), side(13.8, lo), side(13.8, hi), side(-13.8, hi), tone * (full ? 0.57 : 0.95));
      if (full) {
        for (let k = 0; k < 16; k++) {
          const u = -13.8 + k * 1.725;
          out.pane(m, wall(u + 0.014, lo + 0.014, (9 - lo) * 0.078 + 0.012),
            delta(side(0, 0), side(1.697, 0)), delta(side(0, 0), side(0, hi - lo - 0.028)), tone * (0.91 + (k * 7 + j * 3) % 9 * 0.013));
        }
      }
      for (let i = 0; i < count; i++) {
        const a = nose(i, lo);
        const b = nose(i + 1, lo);
        const c = nose(i + 1, hi);
        const e = nose(i, hi);
        out.quad(m, a, b, c, e, tone * (0.86 + ((i * 11 + j * 7) % 9) * 0.02));
        if (!full) continue;
        const joint = (v: Vec3, w: Vec3, t: number): Vec3 => [
          x + (v[0] - x + t * (w[0] - v[0])) * 1.0015,
          v[1] + 0.012, v[2] + t * (w[2] - v[2]) + s * 0.018,
        ];
        const t = j % 2 ? 0.48 : 0;
        out.quad("twbJoint", joint(a, b, t), joint(a, b, t + 0.021), joint(e, c, t + 0.021), joint(e, c, t), tone * 0.78);
        if (j > 0) out.quad("twbJoint", joint(a, b, 0), joint(a, b, 1),
          joint(nose(i + 1, lo + 0.033), c, 0), joint(nose(i, lo + 0.033), e, 0), tone * 0.78);
      }
    }
    for (let i = 0; i < count; i++) {
      out.tri(granite, p(0, 9, 13.8), nose(i, 9), nose(i + 1, 9));
      if (!full) continue;
      out.quad(granite, nose(i, 9), nose(i + 1, 9), nose(i + 1, 9.51), nose(i, 9.51));
      out.stick(stone, nose(i, 9.51), nose(i + 1, 9.51), 0.42, 0.19);
      out.stick(rail, nose(i, 10.04), nose(i + 1, 10.04), 0.073);
      out.stick(rail, nose(i, 9.5), nose(i, 10.04), 0.075);
      if (i % 4 === 2) out.stick("twbJoint", nose(i, 7.87), nose(i, 8.23), 0.29, 0.34);
    }
    if (!full) continue;
    for (const k of sides) {
      out.stick(rail, p(k * 10.23, 10.04, 9.15), nose(k < 0 ? 0 : count, 10.04), 0.075);
      out.stick(rail, p(k * 10.23, 9, 9.15), p(k * 10.23, 10.04, 9.15), 0.09);
    }
    const cx = x - Math.sign(x) * 6.55;
    const cz = s * 14.95;
    slab(out, granite, cx, cz, 4.2, 4.65, 9, 10.25);
    slab(out, glass, cx, cz, 4.05, 4.5, 10.25, 11.88);
    slab(out, lead, cx, cz, 4.55, 4.95, 11.88, 12.16);
    slab(out, stone, cx, cz, 4.25, 4.64, 12.16, 12.37);
    for (const k of sides) {
      for (let i = -2; i <= 2; i++) {
        slab(out, trim, cx + k * 2.03, cz + i * 1.11, 0.14, 0.14, 10.24, 11.9);
        slab(out, trim, cx + i, cz + k * 2.25, 0.13, 0.13, 10.24, 11.9);
      }
    }
  }
  out.quad(granite, [x - 10.25, 9, 13.8], [x + 10.25, 9, 13.8], [x + 10.25, 9, -13.8], [x - 10.25, 9, -13.8]);
}

// The portal has concentric orders of stone outside and transverse steel ribs inside.
function portal({ out, full }: Work, p: Face, half: number, depth: number, high: boolean): void {
  const h = high ? 16.36 : 13.35;
  const rise = high ? 5.97 : 5.85;
  const width = high ? 11.06 : 13.12;
  const top = high ? 46.2 : 23.65;
  const m = high ? stone : granite;
  const n = full ? 20 : 6;
  const arch = (r: number, d: number) => [
    p(-width / 2 - r, 9, d),
    ...Array.from({ length: n + 1 }, (_, i) => {
      const angle = Math.PI * i / n;
      const t = Math.sin(angle);
      return p(-(width / 2 + r) * Math.cos(angle), h + (rise + r) * t * (1.16 - 0.16 * t), d);
    }),
    p(width / 2 + r, 9, d),
  ];
  const front = arch(0, 0);
  const back = arch(0, -depth);
  const shade = full ? 0.69 : 1;
  for (const s of sides) panel(out, p, m, s * (half + width / 2) / 2, half - width / 2, 9, top, 0, shade);
  for (let i = 0; i < front.length - 1; i++) {
    const a = front[i]!;
    const b = front[i + 1]!;
    out.quad(high ? rail : granite, a, back[i]!, back[i + 1]!, b, high ? 0.38 : 0.53);
    if (i > 0 && i <= n) out.quad(m, a, b, [b[0], top, b[2]], [a[0], top, a[2]], shade);
  }
  if (!full) return;
  const band = (a: Vec3[], b: Vec3[], mat: MaterialName, shade: number) => {
    for (let i = 0; i < a.length - 1; i++) {
      out.quad(mat, a[i]!, a[i + 1]!, b[i + 1]!, b[i]!, shade * (i % 2 ? 1 : 0.96));
    }
  };
  let last = arch(0, -0.5);
  for (const [r, d, shade] of [
    [-0.09, -0.21, 0.64], [-0.08, 0.06, 0.78], [0.13, 0.09, 0.94], [0.2, 0.025, 0.58],
    [0.29, 0.27, 0.82], [0.45, 0.29, 1], [0.54, 0.12, 0.5], [0.7, 0.21, 0.93],
    [0.82, 0.32, 1], [0.92, 0.32, 0.92], [1, 0, 0.72],
  ] as const) {
    const next = arch(r, d);
    band(last, next, trim, shade);
    last = next;
  }
  const outer = arch(1.42, 0.035);
  const inner = arch(0.93, 0.04);
  band(inner, outer, m, 0.98);
  for (let i = 1; i < outer.length - 1; i++) out.rib(granite, inner[i]!, outer[i]!, 0.038, 0.025, delta(p(0, 0, 0), p(0, 0, 1)));
  for (const d of high ? [-1.2, -4.1, -7] : [-0.94, -1.46, -2.04]) {
    const r = high ? -0.23 : -0.12;
    const inside = arch(r, d);
    band(arch(0.015, d), inside, high ? edge : granite, 0.68);
    band(inside, arch(r, d + 0.26), high ? blue : stone, 0.81);
    band(arch(r, d + 0.26), arch(0.015, d + 0.26), high ? edge : trim, 0.94);
  }
  const start = h + rise + 1.42;
  masonry(out, p, m, high ? 11.8 : 13.8, start, top, high ? 39 : 7, high ? 1.47 : 1.04);
  const rows = high ? 12 : 17;
  for (let j = 0; j < rows; j++) {
    const y = start - (j + 1) * (rise + 1.42) / rows;
    const v = (y - h) / (rise + 1.42);
    const t = 2 * v / (1.16 + Math.sqrt(1.16 ** 2 - 0.64 * v));
    const u = (width / 2 + 1.42) * Math.sqrt(1 - t * t);
    for (const s of sides) {
      const limit = high ? 6 : 7.16;
      for (let a = u; a < limit - 0.05; a += 1.03) {
        const w = Math.min(limit - a, 1.03);
        panel(out, p, m, s * (a + w / 2), w - 0.032, y + 0.019, y + (rise + 1.42) / rows - 0.019, 0.018, 0.84 + (j * 7 + Math.floor(a)) % 6 * 0.03);
      }
    }
  }
  for (const s of sides) {
    ledge(out, p, trim, s * (width / 2 + 0.62), 1.39, h - 0.36, h, 0, 0.42);
    if (!high) {
      const u = s * 7.02;
      ledge(out, p, trim, u, 0.64, h - 0.58, h - 0.29, 0, 0.54);
      for (let j = 0; j < 3; j++) ledge(out, p, stone, u + 0.15 * (j - 1), 0.1, h - 0.84, h - 0.3, 0.29, 0.3);
    }
    ledge(out, p, granite, s * (width / 2 + 0.64), 1.52, 9.04, 10.28, 0, 0.43);
    if (high) {
      ledge(out, p, edge, s * 5.47, 0.42, 9, 12.32, -depth, depth - 0.44);
      ledge(out, p, blue, s * 5.38, 0.46, 12.28, 12.56, -depth, depth - 0.44);
      ledge(out, p, edge, s * 5.72, 1.05, 20.42, 22.58, 0, 0.64);
      ledge(out, p, blue, s * 5.72, 1.25, 22.49, 22.78, 0, 0.76);
      out.tri(blue, p(s * 5.72 - 0.63, 22.78, 0.75), p(s * 5.72 + 0.63, 22.78, 0.75), p(s * 5.72, 23.64, 0.42));
      roundel(out, p, gold, s * 5.72, 21.65, 0.65, 0.24);
    }
  }
}

function windowBay({ out, full }: Work, p: Face, x: number, y: number, w: number, h: number, lights: number): void {
  const rise = Math.min(h * 0.39, w * 0.48);
  const spring = y + h - rise;
  if (!full) {
    panel(out, p, glass, x, w, y, spring, 0.07);
    out.tri(glass, p(x - w / 2, spring, 0.07), p(x + w / 2, spring, 0.07), p(x, y + h, 0.07));
    return;
  }
  const normal = delta(p(0, 0, 0), p(0, 0, 1));
  const head = archHead("pointed", w, rise, 4);
  const outline = (r: number, d: number) => [
    p(x - w / 2 - r, y, d),
    ...head.map(([u, v]) => p(x + u * (1 + 2 * r / w), spring + v * (1 + r / rise), d)),
    p(x + w / 2 + r, y, d),
  ];
  const reveal = outline(0, 0.048);
  const lip = outline(0.085, 0.215);
  const frame = outline(0.235, 0.215);
  const outer = outline(0.28, 0.015);
  panel(out, p, "twbLeaded", x, w, y, spring, 0.048, 0.88);
  for (let i = 0; i < reveal.length - 1; i++) {
    const j = i + 1;
    if (i > 0 && j < reveal.length - 1) out.tri(glass, p(x, spring, 0.048), reveal[j]!, reveal[i]!, 0.64);
    out.quad(granite, reveal[i]!, reveal[j]!, lip[j]!, lip[i]!, 0.62);
    out.quad(trim, lip[i]!, lip[j]!, frame[j]!, frame[i]!);
    out.quad(stone, frame[i]!, frame[j]!, outer[j]!, outer[i]!, 0.83);
  }
  ledge(out, p, trim, x, w + 0.66, y - 0.155, y + 0.06, 0, 0.34);
  const step = w / lights;
  const bar = (a: number, lo: number, b: number, hi: number, size: number) =>
    out.rib(trim, p(a, lo, 0.049), p(b, hi, 0.049), size, 0.106, normal);
  for (let i = 0; i < lights; i++) {
    const u = x - w / 2 + step * i;
    if (i > 0) bar(u, y, u, spring + rise * (1 - Math.abs(2 * i / lights - 1)) * 0.88, 0.168);
    const peak = spring + Math.min(rise * 0.58, 0.43 * step);
    for (const s of sides) {
      const a = u + step * 0.5;
      bar(a + s * step * 0.48, spring - 0.22, a + s * step * 0.34, spring + 0.07, 0.082);
      bar(a + s * step * 0.34, spring + 0.07, a, peak, 0.084);
    }
  }
  if (h > 2.1) bar(x - w / 2, y + (spring - y) * 0.58, x + w / 2, y + (spring - y) * 0.58, 0.148);
  if (lights > 2) {
    roundel(out, p, trim, x, spring + rise * 0.57, 0.164, rise * 0.238, 8);
    roundel(out, p, glass, x, spring + rise * 0.57, 0.21, rise * 0.135, 8);
  }
}

function casement(d: Work, p: Face, x: number, y: number, w: number, h: number, lights: number): void {
  const { out, full } = d;
  if (!full) {
    panel(out, p, glass, x, w, y, y + h, 0.07);
    return;
  }
  const normal = delta(p(0, 0, 0), p(0, 0, 1));
  const top = y + h;
  const pitch = w / lights;
  panel(out, p, "twbLeaded", x, w, y, top, 0.044);
  panel(out, p, glass, x, w, top - 0.48, top, 0.05, 0.68);
  for (let i = 0; i <= lights; i++) {
    const a = x - w / 2 + pitch * i;
    const jamb = i === 0 || i === lights;
    out.rib(trim, p(a, y, 0.036), p(a, top, 0.036), jamb ? 0.24 : 0.148, jamb ? 0.29 : 0.183, normal);
    if (jamb) {
      out.rib(stone, p(a, top - 0.39, 0.025), p(a, top - 0.19, 0.025), 0.39, 0.36, normal);
    }
    if (i === lights) continue;
    const c = a + pitch / 2;
    for (const s of sides) {
      out.rib(trim, p(c + s * pitch * 0.46, top - 0.48, 0.06), p(c, top - 0.03, 0.06), 0.12, 0.135, normal);
      out.tri(stone, p(c + s * pitch * 0.28 - 0.15, top, 0.16), p(c + s * pitch * 0.28, top - 0.24, 0.16), p(c + s * pitch * 0.28 + 0.15, top, 0.16));
    }
  }
  if (h > 2.1) out.rib(trim, p(x - w / 2, y + h * 0.51, 0.05), p(x + w / 2, y + h * 0.51, 0.05), 0.17, 0.21, normal);
  out.rib(trim, p(x - w / 2 - 0.21, y, 0), p(x + w / 2 + 0.21, y, 0), 0.19, 0.36, normal);
  out.rib(stone, p(x - w / 2 - 0.16, top + 0.09, 0), p(x + w / 2 + 0.16, top + 0.09, 0), 0.2, 0.29, normal);
  ledge(out, p, trim, x, w + 0.61, top + 0.18, top + 0.32, 0, 0.4);
}

function balcony(out: Builder, p: Face, y: number, w: number): void {
  ledge(out, p, granite, 0, w, y - 0.45, y - 0.22, 0, 0.83, 0.78);
  ledge(out, p, trim, 0, w + 0.27, y - 0.22, y, 0, 1.04);
  ledge(out, p, trim, 0, w + 0.22, y + 0.71, y + 0.87, 0.71, 0.35);
  for (let i = -2; i <= 2; i++) {
    const u = i * (w - 0.36) / 4;
    out.stick(stone, p(u, y - 1.32, 0.07), p(u, y - 0.34, 0.67), 0.33, 0.39);
    ledge(out, p, trim, u, 0.42, y - 0.59, y - 0.39, 0, 0.84);
  }
  for (const s of sides) {
    ledge(out, p, stone, s * (w / 2 - 0.13), 0.27, y, y + 0.87, 0, 0.99);
    for (let i = 0; i < 6; i++) {
      const u = (i - 2.5) * (w - 0.36) / 6;
      const dx = s * (w - 0.36) / 12;
      out.stick(trim, p(u - dx, y, 0.86), p(u + dx, y + 0.74, 0.86), 0.114);
    }
  }
}

function gable(d: Work, p: Face, y: number, w: number, high: boolean): void {
  const { out, full } = d;
  const spring = y + (high ? 4.62 : 2.15);
  const top = spring + (high ? 3.82 : 2.72);
  const back = high ? -6.3 : -5.6;
  ledge(out, p, stone, 0, w, y, spring, back, -back);
  out.tri(stone, p(-w / 2, spring, 0), p(w / 2, spring, 0), p(0, top, 0));
  for (const s of sides) {
    const a = p(s * w / 2, spring, 0);
    const b = p(s * w / 2, spring, back);
    const c = p(0, top, back);
    const e = p(0, top, 0);
    if (s > 0) out.quad(slate, a, b, c, e);
    else out.quad(slate, e, c, b, a);
    if (!full) continue;
    out.stick(trim, p(s * (w / 2 + 0.17), spring - 0.18, 0.09), p(0, top + 0.16, 0.09), 0.35, 0.27);
    out.stick(granite, p(s * (w / 2 - 0.25), spring - 0.18, 0.04), p(0, top - 0.36, 0.04), 0.11);
    ledge(out, p, trim, s * (w / 2 - 0.12), 0.36, y, spring + 0.45, -0.23, 0.59);
    ledge(out, p, stone, s * (w / 2 - 0.12), 0.51, spring + 0.26, spring + 0.48, -0.32, 0.76);
  }
  if (high) windowBay(d, p, 0, y + 0.62, 3.36, 4.56, 3);
  if (!full) return;
  const mid = high ? spring + 1.51 : spring + 0.08;
  roundel(out, p, granite, 0, mid, 0.026, 0.694);
  for (let i = 0; i < 6; i++) {
    roundel(out, p, trim, Math.cos(tau * i / 6) * 0.38, mid + Math.sin(tau * i / 6) * 0.38, 0.11, 0.218, 6);
  }
  roundel(out, p, stone, 0, mid, 0.17, 0.235, 8);
  if (!high) {
    ledge(out, p, trim, 0, w, y + 0.12, y + 0.31, -0.09, 0.46);
    panel(out, p, granite, 0, w - 0.76, y - 0.47, y + 0.08, 0.035, 0.66);
    ledge(out, p, trim, 0, w + 0.12, y - 0.66, y - 0.47, -0.08, 0.46);
    out.tri(trim, p(-0.46, y + 1.44, 0.29), p(0, y + 0.53, 0.38), p(0.46, y + 1.44, 0.29));
    for (const s of sides) {
      out.stick(trim, p(s * (w / 2 - 0.18), y - 1.48, -0.36), p(s * (w / 2 - 0.18), y - 0.53, 0.18), 0.29, 0.34);
      out.stick(trim, p(0, y + 0.02, 0.16), p(s * 1.23, y - 0.39, 0.16), 0.094);
      roundel(out, p, stone, s * 0.89, y + 1.52, 0.18, 0.27, 8);
      out.stick(trim, p(0, y + 0.26, 0.14), p(s * 1.15, y + 1.45, 0.14), 0.19);
      out.stick(trim, p(s * 1.22, y + 0.37, 0.14), p(s * 0.68, y + 1.47, 0.14), 0.19);
    }
  }
}

function turret({ out, full }: Work, x: number, z: number): void {
  const corner = (i: number, r: number, y: number): Vec3 => {
    const a = (i - 0.5) * tau / 8;
    return [x + r * Math.sin(a) / Math.cos(tau / 16), y, z + r * Math.cos(a) / Math.cos(tau / 16)];
  };
  const course = (r: number, lo: number, a: number, hi: number, m: MaterialName, shade: number) => {
    for (let i = 0; i < 8; i++) {
      out.quad(m, corner(i, r, lo), corner(i + 1, r, lo), corner(i + 1, a, hi), corner(i, a, hi), shade);
    }
  };
  if (!full) {
    course(1.89, 9, 1.89, 46.5, stone, 0.98);
    course(1.89, 46.5, 1.79, 52.1, trim, 1);
    course(1.79, 52.1, 0.065, 59.9, stone, 0.88);
    return;
  }
  let y = 9;
  let r = 2.03;
  for (const [top, radius, shade] of [
    [10.16, 2.03, 0.88], [10.46, 1.79, 1], [22.87, 1.79, 1], [23.07, 1.96, 0.78],
    [23.43, 1.96, 1], [23.52, 1.76, 0.84], [24.62, 1.76, 1], [24.75, 1.89, 0.78],
    [24.9, 1.89, 1], [25, 1.76, 0.9], [30.13, 1.76, 1], [30.28, 1.9, 0.77],
    [30.48, 1.9, 1], [30.6, 1.76, 0.93], [32.03, 1.76, 1], [32.22, 1.89, 0.79],
    [32.43, 1.89, 1], [32.52, 1.77, 0.88], [34.86, 1.77, 1], [37.31, 1.98, 0.93],
    [37.66, 2.12, 0.75], [38.04, 2.12, 1], [38.23, 1.94, 0.87], [39.35, 1.94, 1],
    [39.5, 2.04, 0.78], [39.69, 2.04, 1], [39.78, 1.94, 0.92], [45.86, 1.94, 1],
    [46.01, 2.11, 0.75], [46.32, 2.11, 1], [46.56, 1.62, 0.94], [47.01, 1.62, 1],
    [47.14, 1.75, 0.78], [47.36, 1.75, 1], [47.49, 1.59, 0.92], [51.36, 1.59, 1],
    [51.68, 1.79, 0.77], [51.91, 1.79, 1], [52.04, 1.68, 0.78], [52.23, 1.77, 1],
  ] as const) {
    course(r, y, radius, top, radius > 1.96 || top > 46.55 ? trim : stone, shade);
    if (top - y > 2.3 && radius === r) {
      const n = Math.round((top - y) / 0.59);
      for (let i = 1; i < n; i++) {
        const h = y + i * (top - y) / n;
        for (let j = 0; j < 8; j++) {
          const a = j * tau / 8;
          if ((x - Math.sign(x) * 40) * Math.sin(a) + z * Math.cos(a) < -0.1) continue;
          const p = face(x, z, Math.sin(a), Math.cos(a));
          panel(out, p, granite, 0, 2 * r * Math.tan(tau / 16), h, h + 0.032, r + 0.008, 0.8);
        }
      }
    }
    y = top;
    r = radius;
  }
  for (let i = 0; i < 8; i++) {
    const a = i * tau / 8;
    const nx = Math.sin(a);
    const nz = Math.cos(a);
    const p = face(x + 1.59 * nx, z + 1.59 * nz, nx, nz);
    if ((x - Math.sign(x) * 40) * nx + z * nz > -0.1) {
      panel(out, p, stone, 0, 0.81, 48, 50.23, 0.023, 0.83);
      out.tri(stone, p(-0.405, 50.23, 0.023), p(0.405, 50.23, 0.023), p(0, 50.95, 0.023), 0.81);
      for (const k of sides) {
        out.rib(trim, p(k * 0.44, 48, 0), p(k * 0.44, 50.24, 0), 0.116, 0.11, [nx, 0, nz]);
        out.rib(trim, p(k * 0.44, 50.24, 0), p(0, 50.99, 0), 0.116, 0.11, [nx, 0, nz]);
      }
      for (const k of sides) {
        const u = k * 0.39;
        out.tri(granite, p(u - 0.31, 37.29, 0.4), p(u, 34.96, 0.207), p(u + 0.31, 37.29, 0.4), 0.59);
        out.tri(trim, p(u - 0.31, 37.29, 0.41), p(u, 34.96, 0.213), p(u, 37.29, 0.53), 0.95);
      }
    }
    out.stick(trim, corner(i, 1.77, 52.23), corner(i, 0.125, 58.35), 0.089);
  }
  for (let j = 0; j < 12; j++) {
    const a = 1.77 - j * 1.645 / 12;
    const h = 52.23 + 0.51 * j;
    course(a, h, a - 1.645 / 12, h + 0.51, stone, 0.89 + j % 3 * 0.025);
    course(a + 0.018, h, a + 0.011, h + 0.065, granite, 0.69);
  }
  out.turned(trim, [[0.16, 58.26], [0.25, 58.55], [0.117, 58.7], [0.117, 59.62], [0.21, 59.76], [0.02, 60.09]], x, z, 8);
  slab(out, trim, x, z, 1.07, 0.21, 59.03, 59.26);
  slab(out, trim, x, z, 0.19, 1.07, 59.04, 59.25);
}

function crown({ out, full }: Work, x: number): void {
  hips(out, slate, x, 46.11, 7.81, 8.02, 60.13, 0.92, 2.32, full ? 6 : 0);
  slab(out, lead, x, 0, 2.03, 4.93, 60.13, 60.58);
  slab(out, glass, x, 0, 1.77, 4.64, 60.58, 61.13);
  slab(out, slate, x, 0, 2.14, 5.01, 61.13, 61.42);
  if (!full) {
    slab(out, gold, x, 0, 0.39, 0.44, 61.42, 65);
    return;
  }
  for (const s of sides) {
    for (let j = -3; j <= 3; j++) {
      slab(out, lead, x + s * 0.91, j * 0.73, 0.13, 0.1, 60.56, 61.16);
      slab(out, glass, x + s * 1.13, j * 0.69, 0.21, 0.27, 59.52, 59.96);
    }
    for (const k of sides) {
      out.turned(gold, [[0.146, 61.39], [0.088, 62.56], [0.19, 62.68], [0.022, 63.13]], x + s * 0.78, k * 2.18, 6);
    }
    for (let i = -3; i <= 3; i++) {
      const z = i * 0.6;
      const h = 63.11 - Math.abs(i) * 0.31;
      out.stick(gold, [x + s * 0.69, 61.4, z], [x + s * 0.69, h, z], 0.081);
      out.stick(gold, [x + s * 0.69, h, z], [x + s * 0.69, 61.54, z + 0.48], 0.074);
    }
    out.stick(gold, [x, 63.33, 0], [x + s * 0.79, 61.45, 0], 0.106);
  }
  out.turned(gold, [[0.19, 61.4], [0.112, 63.44], [0.24, 63.69], [0.083, 63.9], [0.083, 64.62], [0.14, 64.72]], x, 0, 8);
  const rim = (i: number): Vec3 => [x + 0.14 * Math.sin(i * tau / 8), 64.72, 0.14 * Math.cos(i * tau / 8)];
  for (let i = 0; i < 8; i++) out.tri(gold, rim(i), rim(i + 1), [x, 65, 0]);
  slab(out, gold, x, 0, 0.86, 0.094, 64.13, 64.25);
}

function tower(d: Work, x: number): void {
  const { out, full } = d;
  pier(d, x);
  for (const s of sides) {
    const river = face(x, s * 8.45, 0, s);
    const road = face(x + s * 8.35, 0, s, 0);
    portal(d, road, 8.45, 8.35, true);
    panel(out, river, stone, 0, 16.7, 9, 46.2, 0, full ? 0.66 : 1);
    if (full) masonry(out, river, stone, 12.24, 9, 46.2, 64, 1.4);
    windowBay(d, river, 0, 9.06, 2.18, 3.67, 2);
    casement(d, river, 0, 14.01, 2.38, 5.31, 2);
    for (const k of sides) {
      turret(d, x + k * 7.52, s * 7.57);
      for (let j = 0; j < 3; j++) casement(d, river, k * 2.83, 13.87 + j * 2.54, 1.06, 1.54, 1);
    }
    for (const [base, height] of [[25.03, 3.67], [32.62, 3.42], [41.15, 4.1]] as const) {
      const middle = base === 32.62;
      const upper = base > 40;
      casement(d, river, 0, base, upper ? 3.28 : 2.61, height - 0.23, upper ? 3 : 2);
      if (middle) windowBay(d, road, 0, base, 4.21, height + 0.62, 5);
      else casement(d, road, 0, base, 4.16, height, 4);
      for (const k of sides) {
        casement(d, river, k * 3.27, base, 1.23, height - 0.61, 1);
        casement(d, road, k * 3.68, base, 1.72, height - (middle ? 0.84 : 0.38), 2);
      }
      if (!full) continue;
      for (const p of [river, road]) {
        ledge(out, p, trim, 0, p === road ? 10.1 : 7.77, base - 0.31, base - 0.14, 0, 0.34);
        for (const k of sides) {
          const u = k * (p === road ? 2.49 : 2.09);
          ledge(out, p, trim, u, 0.26, base - 0.08, base + height - 0.39, 0, 0.24);
          ledge(out, p, trim, u, 0.44, base + height - 0.61, base + height - 0.43, 0, 0.33);
          out.tri(trim, p(u - 0.21, base + height - 0.43, 0.3), p(u + 0.21, base + height - 0.43, 0.3), p(u, base + height + 0.38, 0.17));
        }
      }
    }
    for (const p of [river, road]) {
      gable(d, (u, y, depth) => p(u, y, depth + 0.29), 46.13, 4.88, true);
      if (!full) continue;
      for (const [h, w, depth, shade] of [
        [23.08, 0.34, 0.34, 0.91], [24.66, 0.2, 0.28, 1], [30.25, 0.25, 0.31, 0.97],
        [32.12, 0.26, 0.27, 1], [37.48, 0.54, 0.49, 0.94], [39.4, 0.24, 0.36, 1], [45.95, 0.4, 0.45, 1],
      ] as const) {
        panel(out, p, granite, 0, 13.12, h - 0.24, h, 0.04, 0.54);
        ledge(out, p, trim, 0, 13.15, h, h + w, 0, depth, shade);
      }
      for (let j = -6; j <= 6; j++) {
        const normal = delta(p(0, 0, 0), p(0, 0, 1));
        out.rib(stone, p(j * 0.84, 36.64, 0.02), p(j * 0.84, 37.43, 0.02), 0.41, 0.29, normal);
        out.rib(trim, p(j * 0.84, 37.2, 0.04), p(j * 0.84, 37.39, 0.04), 0.55, 0.41, normal);
      }
      ledge(out, p, stone, 0, 13, 46.22, 47.14, -0.68, 0.8);
      for (const k of sides) {
        for (let j = 0; j < 4; j++) {
          const u = k * (2.85 + j * 0.91);
          ledge(out, p, trim, u, 0.56, 47.14, 47.65, -0.66, 0.81);
          ledge(out, p, stone, u, 0.68, 47.57, 47.74, -0.74, 0.97);
        }
      }
      balcony(out, p, 40.62, p === road ? 5.29 : 4.48);
    }
    if (full) {
      balcony(out, road, 31.91, 4.77);
      balcony(out, river, 13.74, 3.67);
      ledge(out, river, trim, 0, 7.81, 16.04, 16.26, 0, 0.34);
      ledge(out, road, trim, 0, 10.95, 23.89, 24.1, 0, 0.44);
      for (const k of sides) {
        ledge(out, river, trim, k * 3.74, 0.24, 13.28, 20.52, 0, 0.28);
        out.stick(trim, river(0, 20.87, 0.18), river(k * 1.63, 19.61, 0.18), 0.23);
        const u = k * 5.18;
        panel(out, road, granite, u, 0.86, 25.32, 27.88, 0.058, 0.58);
        ledge(out, road, stone, u, 1.01, 25, 25.34, 0, 0.65);
        ledge(out, road, trim, u, 1.09, 27.75, 28.08, 0, 0.76);
        out.tri(stone, road(u - 0.55, 28.08, 0.73), road(u + 0.55, 28.08, 0.73), road(u, 29.37, 0.27));
        for (const l of sides) {
          out.stick(trim, road(u + l * 0.45, 25.3, 0.23), road(u + l * 0.45, 27.8, 0.23), 0.15);
          out.stick(trim, road(u + l * 0.45, 27.2, 0.29), road(u, 27.77, 0.29), 0.15);
        }
      }
      for (let i = -6; i <= 6; i++) {
        const u = i * 0.76;
        panel(out, road, granite, u, 0.67, 24.09, 24.65, 0.06, 0.69);
        for (const k of sides) out.rib(trim, road(u - k * 0.32, 24.1, 0.06), road(u + k * 0.32, 24.65, 0.06), 0.093, 0.13, [s, 0, 0]);
      }
    }
  }
  slab(out, slate, x, 0, 16.7, 16.9, 46.17, 46.23);
  crown(d, x);
}

function battlements(out: Builder, p: Face, w: number, y: number, n: number): void {
  ledge(out, p, trim, 0, w, y - 0.27, y, -0.63, 0.86);
  ledge(out, p, stone, 0, w, y, y + 0.83, -0.57, 0.61);
  for (let i = 0; i < n; i++) {
    const u = (i - (n - 1) / 2) * w / n;
    ledge(out, p, stone, u, w * 0.57 / n, y + 0.83, y + 1.47, -0.57, 0.64);
    ledge(out, p, trim, u, w * 0.68 / n, y + 1.4, y + 1.59, -0.65, 0.79);
  }
}

function abutment(d: Work, x: number): void {
  const { out, full } = d;
  slab(out, granite, x, 0, 14.14, 20.62, 0, 9);
  slab(out, stone, x, 0, 14.45, 20.94, 7.89, 8.65);
  if (full) {
    slab(out, "twbTide", x, 0, 14.53, 21.01, 0, 1.81);
    slab(out, granite, x, 0, 14.77, 21.19, 1.78, 2.21);
  }
  for (const s of sides) {
    const p = face(x + 6.19 * s, 0, s, 0);
    const q = face(x, 8.91 * s, 0, s);
    portal(d, p, 8.91, 6.19, false);
    panel(out, q, granite, 0, 12.38, 9, 23.65, 0, full ? 0.8 : 1);
    if (full) {
      masonry(out, q, granite, 7.8, 9, 23.65, 25, 1.18);
      battlements(out, p, 14.11, 23.21, 11);
      battlements(out, q, 8.54, 23.46, 7);
      const base = face(x, s * 10.31, 0, s);
      masonry(out, base, granite, 14.14, 2.21, 7.89, 10, 1.41);
      ledge(out, base, stone, 0, 14.63, 8.84, 9.32, -0.45, 0.78);
      ledge(out, p, granite, 0, 14.18, 22.71, 22.98, -0.12, 0.26, 0.58);
      ledge(out, q, stone, 0, 12.38, 13.37, 13.82, 0, 0.29);
      ledge(out, q, stone, 0, 12.38, 21.58, 21.86, 0, 0.23);
      for (const k of sides) {
        casement(d, p, k * 3.94, 20.76, 0.72, 1.48, 1);
        windowBay(d, q, k * 1.68, 15.42, 1.25, 3.47, 2);
        windowBay(d, q, k * 1.68, 19.35, 0.93, 1.92, 1);
        ledge(out, p, glass, k * 3.72, 1.46, 24.13, 25.49, -2.38, 1.51);
        ledge(out, p, lead, k * 3.72, 1.76, 25.47, 25.74, -2.53, 1.86);
        for (const a of sides) out.rib(lead, p(k * 3.72, 24.35, -0.86), p(k * 3.72 + a * 0.59, 25.48, -0.86), 0.114, 0.11, [s, 0, 0]);
      }
    }
    gable(d, (u, y, depth) => p(u, y, depth + 0.43), 23.31, 3.44, false);
    for (const k of sides) {
      const cx = x + s * 5.07;
      const cz = k * 8.65;
      slab(out, granite, cx, cz, 3.57, 3.62, 9, 24.92);
      slab(out, stone, cx, cz, 3.72, 3.79, 23.28, 25.67);
      if (!full) continue;
      slab(out, stone, cx, cz, 3.84, 3.93, 9, 11.12);
      slab(out, trim, cx, cz, 3.79, 3.85, 14.18, 14.51);
      slab(out, trim, cx, cz, 3.78, 3.88, 21.82, 22.17);
      const front = face(cx + 1.86 * s, cz, s, 0);
      const side = face(cx, cz + 1.895 * k, 0, k);
      for (const wall of [front, side]) {
        const surface: Face = (u, y, depth) => wall(u, y, depth - (wall === front ? 0.075 : 0.085));
        masonry(out, surface, granite, 3.55, 11.12, 23.28, 25, 1.23);
        for (const a of sides) ledge(out, wall, stone, a * 1.55, 0.47, 14.5, 23.41, -0.14, 0.2);
      }
      battlements(out, front, 3.72, 24.94, 3);
      battlements(out, side, 3.79, 24.94, 3);
      windowBay(d, front, 0, 22.36, 1.42, 1.97, 1);
      windowBay(d, (u, y, depth) => side(u, y, depth - 0.085), 0, 16.2, 0.81, 2.51, 1);
      for (const a of sides) {
        out.stick(stone, front(a * 0.93, 20.77, -0.09), front(a * 0.93, 22.78, 0.72), 0.38, 0.41);
        ledge(out, front, trim, a * 0.93, 0.5, 21.93, 22.2, -0.11, 0.91);
        ledge(out, front, trim, a * 0.93, 0.59, 22.2, 22.47, -0.11, 1.03);
      }
      ledge(out, front, trim, 0, 2.74, 22.42, 22.82, -0.15, 1.17);
      if (s === Math.sign(x)) {
        const wing = face(cx + 3.41 * s, cz + k * 0.6, s, 0);
        ledge(out, wing, granite, 0, 2.96, 8.62, 13.36, -2.12, 2.12);
        battlements(out, wing, 2.96, 13.31, 3);
        casement(d, wing, 0, 9.84, 1.51, 2.69, 2);
      }
    }
  }
  slab(out, slate, x, 0, 12.38, 17.82, 23.62, 23.68);
  hips(out, lead, x, 23.67, 5.98, 8.38, 28.71, 0.51, 6.14, full ? 4 : 0);
  slab(out, slate, x, 0, 1.07, 12.55, 28.65, 29.07);
  for (const s of sides) {
    out.turned(lead, [[0.25, 28.91], [0.14, 29.83], [0.24, 30.02], [0.012, 30.99]], x, s * 6.02, full ? 8 : 4);
  }
}

// The two unequal sweeps meet at the red pin just above the parapet.
function chains({ out, full }: Work, side: number, bank: number): void {
  const z = side * 8.83;
  for (const long of [true, false]) {
    const n = full ? (long ? 13 : 7) : (long ? 7 : 4);
    const point = (i: number, chord: number, lift = 0): Vec3 => {
      const t = i / n;
      const x = 99.3 + (long ? -50.38 : 26.02) * t;
      const middle = 11.62 + (long ? 30.54 : 11.58) * t * t;
      const spread = 0.26 + (long ? 7.76 : 5.98) * t * (1 - t);
      return [bank * x, middle + chord * spread + lift, z];
    };
    for (let i = 0; i < n; i++) {
      for (const c of sides) {
        const a = point(i, c);
        const b = point(i + 1, c);
        if (full) {
          out.stick(blue, a, b, 0.45, 0.57, across);
          for (const k of sides) out.stick(k > 0 ? blue : edge, point(i, c, k * 0.24), point(i + 1, c, k * 0.24), 0.115, 0.79, across);
          const mid = point(i + 0.5, i % 2 ? -1 : 1);
          if (c === (i % 2 ? 1 : -1)) {
            out.stick(white, a, mid, 0.245, 0.32, across);
            out.stick(white, mid, b, 0.245, 0.32, across);
          }
        } else {
          for (const s of sides) {
            const start = s * (b[0] - a[0]) > 0 ? a : b;
            const end = start === a ? b : a;
            out.pane(blue, [start[0], start[1] - 0.47, z], delta(start, end), [0, 0.94, 0]);
          }
        }
      }
      if (full) out.stick(white, point(i, -1), point(i, 1), 0.195, 0.36, across);
      if (i === 0) continue;
      const a = point(i, -1);
      if (full) {
        out.stick(white, [a[0], 8.7, z], a, 0.157, 0.19, across);
        slab(out, white, a[0], z, 0.39, 0.42, a[1] - 0.65, a[1] - 0.08);
        for (const k of sides) out.stick(white, [a[0], a[1] - 0.83, z], point(i + k * 0.14, -1), 0.147, 0.28, across);
        slab(out, edge, a[0], z, 0.31, 0.42, 9.67, 10.36);
        if (a[1] > 15) slab(out, white, a[0], z, 0.25, 0.25, 12.45, 12.93);
      } else {
        for (const s of sides) panel(out, face(a[0], z, 0, s), white, 0, 0.24, 9, a[1], 0);
      }
    }
  }
  const pin = bank * 99.3;
  if (full) {
    slab(out, blue, pin, z, 1.35, 0.77, 9.1, 11.66);
    for (const s of sides) {
      const p = face(pin, z, 0, s);
      roundel(out, p, edge, 0, 11.62, 0.44, 1.14, 20);
      roundel(out, p, white, 0, 11.62, 0.566, 0.83, 20);
      roundel(out, p, red, 0, 11.62, 0.67, 0.61, 20);
      roundel(out, p, gold, 0, 11.62, 0.75, 0.19);
    }
  }
  const a: Vec3 = [bank * 138.3, 23.35, side * 8.65];
  const b: Vec3 = [bank * 151.3, 8.82, side * 8.81];
  out.stick(blue, a, b, 0.91, 0.91, across);
  if (full) {
    for (const s of sides) {
      out.stick(blue, [a[0], a[1] + s * 0.66, a[2]], [b[0], b[1] + s * 0.66, b[2]], 0.14, 1.18, across);
      out.stick(white, [a[0], a[1], a[2] + s * 0.46], [b[0], b[1], b[2] + s * 0.46], 0.48, 0.044, across);
    }
    for (let i = 1; i <= 5; i++) {
      const t = i / 6;
      const x = a[0] + (b[0] - a[0]) * t;
      const y = a[1] + (b[1] - a[1]) * t;
      const z = a[2] + (b[2] - a[2]) * t;
      out.stick(edge, [x - bank * 0.084, y + 0.094, z], [x + bank * 0.084, y - 0.094, z], 1, 1.07, across);
    }
  }
}

function shield(out: Builder, p: Face, u: number, big: boolean): void {
  const w = big ? 3.94 : 2.24;
  const h = big ? 48.07 : 47.51;
  ledge(out, p, blue, u, w, 43.67, h, 0.17, 0.43);
  ledge(out, p, trim, u, w - 0.45, 44.24, h - 0.15, 0.59, 0.12);
  const r = big ? 1.05 : 0.59;
  const y = 45.94;
  roundel(out, p, gold, u, y, 0.73, r * 1.14, 16);
  roundel(out, p, rail, u, y, 0.87, r, 16);
  out.tri(white, p(u - 0.62 * r, y + 0.52 * r, 1.02), p(u, y - 0.8 * r, 1.02), p(u + 0.62 * r, y + 0.52 * r, 1.02));
  panel(out, p, red, u, 0.18 * r, y - 0.58 * r, y + 0.52 * r, 1.032);
  panel(out, p, red, u, 0.84 * r, y + 0.01 * r, y + 0.2 * r, 1.034);
  for (const s of sides) {
    ledge(out, p, white, u + s * (w / 2 - 0.14), 0.15, 43.76, h + 0.24, 0.41, 0.34);
    if (!big) continue;
    out.stick(gold, p(s * 1.62, 47.89, 0.71), p(0, 48.55, 0.71), 0.17);
    out.stick(gold, p(s * 0.66, 47.29, 0.8), p(s * 0.87, 47.93, 0.8), 0.16);
    out.stick(gold, p(s * 0.87, 47.93, 0.8), p(0, 47.48, 0.8), 0.16);
  }
  if (big) {
    ledge(out, p, gold, 0, 0.17, 47.16, 49.31, 0.51, 0.29);
    ledge(out, p, gold, 0, 0.81, 48.81, 48.98, 0.51, 0.29);
  }
}

function walkway({ out, full }: Work, s: number): void {
  const z = s * 7;
  slab(out, edge, 0, z, 63.5, 3.58, 42.64, 43.83);
  slab(out, "twbWalkGlass", 0, z, 63.5, 2.65, 43.83, 46.87, 1.09);
  slab(out, blue, 0, z, 63.5, 3.45, 46.87, 47.27);
  for (const k of sides) {
    const p = face(0, z + k * 1.53, 0, k);
    const n = full ? 24 : 16;
    for (let i = 0; i < n; i++) {
      const u = (i / n - 0.5) * 63.4;
      const v = u + 63.4 / n;
      if (!full) {
        if (k === s) {
          out.pane(white, p(u, 43.84, 0), delta(p(u, 0, 0), p(v, 2.59, 0)), [0, 0.45, 0]);
          out.pane(white, p(u, 46.43, 0), delta(p(u, 2.59, 0), p(v, 0, 0)), [0, 0.45, 0]);
        }
        continue;
      }
      out.stick(white, p(u, 43.81, 0), p(v, 46.92, 0), 0.295, 0.26, across);
      out.stick(white, p(v, 43.81, 0.11), p(u, 46.92, 0.11), 0.289, 0.23, across);
      out.stick(blue, p(u, 43.83, -0.12), p(u, 46.91, -0.12), 0.125);
      const mid = (u + v) / 2;
      panel(out, p, white, mid, v - u - 0.18, 42.89, 43.56, 0.27, 0.82);
      for (const sign of sides) out.rib(white, p(mid - sign * 1.14, 42.94, 0.29), p(mid + sign * 1.14, 43.53, 0.29), 0.114, 0.065, [0, 0, k]);
      if (k === s) {
        roundel(out, p, gold, mid, 45.36, 0.26, 0.17, 8);
        out.stick(white, p(u, 42.57, -3.06), p(v, 42.57, 0), 0.12);
        out.stick(white, p(v, 42.57, -3.06), p(u, 42.57, 0), 0.12);
      }
    }
    if (!full) continue;
    for (const h of [42.79, 43.69, 46.89]) ledge(out, p, white, 0, 63.4, h, h + 0.15, 0.04, 0.29);
    ledge(out, p, blue, 0, 63.4, 43.82, 44.06, -0.12, 0.47);
    ledge(out, p, lead, 0, 63.4, 47.23, 47.36, -0.18, 0.52);
    if (k === s) {
      for (const u of [-15.78, 0, 15.78]) shield(out, p, u, u === 0);
    }
  }
  if (full) {
    const x = s * 6.96;
    out.tube(lead, [x, 47.23, z], [x, 54.08, z], 0.091);
    out.turned(gold, [[0.07, 54], [0.161, 54.12], [0.016, 54.33]], x, z, 8);
  }
}

function bascule({ out, full }: Work, bank: number, side: number): void {
  const n = full ? 15 : 5;
  const z = side * 8.37;
  const at = (i: number, top = false): Vec3 => {
    const t = i / n;
    return [bank * 30.54 * t, top ? 8.47 : 7.59 - 3.44 * (0.35 * t + 0.65 * t * t), z];
  };
  for (let i = 0; i < n; i++) {
    const a = at(i);
    const b = at(i + 1);
    if (full) {
      out.stick(blue, a, b, 0.47, 0.64, across);
      out.stick(blue, a, at(i, true), 0.29, 0.44, across);
      out.stick(white, at(i, true), b, 0.295, 0.37, across);
      if (i > 7) out.stick(white, at(i + 1, true), a, 0.181, 0.27, across);
      out.stick(edge, [a[0], a[1] - 0.21, z], [b[0], b[1] - 0.21, z], 0.093, 0.72, across);
      out.stick(granite, [a[0], a[1], side * 4.51], [b[0], b[1], side * 4.51], 0.45, 0.46, across);
      out.stick(white, [a[0], a[1], side * 4.51], a, 0.19);
      if (side > 0) out.stick(granite, [a[0], a[1], -4.51], [b[0], b[1], 4.51], 0.225);
    } else {
      if (bank * side > 0) out.quad(blue, a, b, at(i + 1, true), at(i, true));
      else out.quad(blue, b, a, at(i, true), at(i + 1, true));
    }
  }
  slab(out, blue, bank * 15.27, z, 30.54, 0.94, 8.07, 8.72);
}

function lamp(out: Builder, x: number, z: number): void {
  out.turned(rail, [[0.22, 9.1], [0.22, 10.21], [0.103, 10.46], [0.064, 12.74], [0.25, 12.85]], x, z, 6);
  out.turned(white, [[0.17, 12.85], [0.27, 13.43]], x, z, 6);
  out.turned(rail, [[0.325, 13.43], [0.09, 13.62], [0.012, 13.94]], x, z, 6);
  out.tube(gold, [x, 12.61, z], [x, 12.73, z], 0.205);
}

function parapet({ out, full }: Work, start: number, end: number, s: number): void {
  const w = end - start;
  const x = (end + start) / 2;
  const z = s * 8.82;
  slab(out, granite, x, s * 6.98, w, 3.98, 8.97, 9.14);
  slab(out, rail, x, z, w, 0.47, 8.43, full ? 9.34 : 10.19);
  if (!full) return;
  slab(out, edge, x, z, w, 0.47, 10.01, 10.23);
  slab(out, white, x, z, w, 0.34, 10.23, 10.29);
  slab(out, blue, x, z, w, 0.51, 8.61, 8.79);
  slab(out, white, x, s * 5.03, w, 0.16, 9.14, 9.21);
  const n = Math.round(w / 2.21);
  const step = w / n;
  for (let i = 0; i < n; i++) {
    const u = start + step * i;
    slab(out, rail, u, z, 0.256, 0.43, 9.29, 10.27);
    const mid = u + step / 2;
    for (const k of sides) {
      const p = face(mid, z, 0, k);
      for (const l of sides) {
        const a = l * (step / 2 - 0.12);
        const left = Math.min(0, a);
        const right = Math.max(0, a);
        out.pane(white, p(left, 9.32, 0.036), delta(p(left, 0, 0), p(right, 0.61, 0)), [0, 0.13, 0]);
        out.pane(white, p(left, 9.93, 0.048), delta(p(left, 0.61, 0), p(right, 0, 0)), [0, 0.13, 0]);
      }
      panel(out, p, white, 0, 0.104, 9.33, 10.03, 0.05);
    }
    if (i % 3 === 1) {
      const p = face(u, z, 0, s);
      panel(out, p, red, 0, 0.22, 9.51, 9.88, 0.226);
      roundel(out, p, gold, 0, 9.745, 0.232, 0.076, 6);
    }
    if (i % 9 === 4) lamp(out, u, s * 8.28);
  }
  slab(out, rail, end, z, 0.25, 0.43, 9.31, 10.26);
}

function deck(d: Work): void {
  const { out, full } = d;
  slab(out, "twbRoad", 0, 0, 304, 17.88, 8.52, 9.008);
  for (const side of sides) {
    parapet(d, -30.6, 30.6, side);
    walkway(d, side);
    for (const bank of sides) {
      chains(d, side, bank);
      bascule(d, bank, side);
      parapet(d, bank < 0 ? -125.45 : 49.42, bank < 0 ? -49.42 : 125.45, side);
      parapet(d, bank < 0 ? -152 : 138.99, bank < 0 ? -138.99 : 152, side);
      slab(out, rail, bank * 87.5, side * 8.57, 76.5, 0.84, 7.62, 8.56);
      const p = face(bank * 145.5, side * 8.89, 0, side);
      archWall(out, granite, p(-6.5, 0, 0), p(6.5, 0, 0), {
        width: 9.93, kind: "pointed", spring: 3.7, rise: 2.96, top: 8.57, depth: 8.89,
        revealShade: 0.62, moulding: { material: stone, width: 0.45, depth: 0.25 },
      }, full ? "full" : "light");
      if (!full) continue;
      slab(out, blue, bank * 87.5, side * 8.57, 76.5, 0.91, 7.67, 7.84);
      slab(out, white, bank * 87.5, side * 8.57, 76.5, 0.88, 8.32, 8.42);
      slab(out, rail, bank * 87.5, side * 4.61, 76.5, 0.55, 7.81, 8.56);
      for (let i = 0; i < 18; i++) {
        slab(out, edge, bank * (50.54 + i * 4.29), side * 4.31, 0.29, 8.62, 7.95, 8.54);
      }
    }
    const q = face(side * 152, 0, side, 0);
    panel(out, q, granite, 0, 17.78, 0, 8.56, 0);
  }
  if (!full) return;
  for (const bank of sides) {
    for (const s of sides) {
      for (const [x, w, z, depth] of [[40, 19.24, 5.13, 0.74], [132, 13.12, 5.72, 1.61]] as const) {
        slab(out, granite, bank * x, s * z, w, depth, 8.99, 9.15);
        slab(out, stone, bank * x, s * (z - depth / 2), w, 0.15, 8.99, 9.2);
      }
      slab(out, granite, bank * 145.5, s * 7.18, 13, 3.05, 9.14, 9.29);
      slab(out, stone, bank * 145.5, s * 8.59, 13, 0.51, 9.29, 10.18);
      slab(out, trim, bank * 145.5, s * 8.59, 13, 0.61, 10.18, 10.39);
    }
  }
  for (let i = -37; i <= 37; i++) {
    if (Math.abs(Math.abs(i * 4) - 40) < 9 || Math.abs(Math.abs(i * 4) - 132) < 7) continue;
    out.pane(white, [i * 4 - 0.88, 9.014, 0.069], [1.76, 0, 0], [0, 0, -0.138], 0.89);
  }
  slab(out, glass, 0, 0, 0.12, 17.5, 8.49, 9.019);
}

function build(detail: Detail): Mesh {
  const d: Work = { out: new Builder(), full: detail === "full" };
  for (const s of sides) {
    tower(d, s * 40);
    abutment(d, s * 132);
  }
  deck(d);
  return d.out.done();
}

export const towerBridge: Landmark = {
  id: "tower-bridge",
  name: { en: "Tower Bridge", ja: "タワーブリッジ" },
  place: { en: "London, United Kingdom", ja: "イギリス・ロンドン" },
  year: 1894,
  height: 65,
  heights: { architectural: 65 },
  heightSource: { en: "English Wikipedia: towers 213 ft (65 m)", ja: "ウィキペディア英語版：塔の高さ213フィート（65m）" },
  at: { lon: -0.0754, lat: 51.5055 },
  turn: 293,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Colin (CC BY-SA 4.0), Diliff (CC BY-SA 3.0), Doyle of London (CC BY-SA 4.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのColin（CC BY-SA 4.0）、Diliff（CC BY-SA 3.0）、Doyle of London（CC BY-SA 4.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "I followed the tower roofs, road arches, two high walkways and curves of the blue chains in views from the river, the road and above.",
      ja: "川から、道路から、上から見た写真をもとに、塔の屋根、道路をまたぐアーチ、高い所にある2本の歩道、青いつり鎖の曲がり方をなぞりました。",
    },
  },
  tags: ["monument", "bridge", "london", "united-kingdom"],
  status: "real",
  setting: { surroundings: "water", light: "flood", lamp: "#ffe0a8" },
  build,
};
