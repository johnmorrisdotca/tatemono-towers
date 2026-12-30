import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import { archHead } from "../parts/arch.ts";
import type { Detail, Landmark } from "../types.ts";

const height = 138;
const pi = Math.PI;
const signs = [-1, 1];
const stone = "hogwartsFreestone";
const trim = "hogwartsDressings";
const rubble = "hogwartsRubble";
const slate = "hogwartsSlate";
const lead = "hogwartsLead";
const copper = "hogwartsCopper";
const glass = "hogwartsGlass";
const iron = "hogwartsIron";
const brass = "hogwartsBrass";
const shale = "hogwartsShale";

type Pair = readonly [number, number];
type Face = (u: number, y: number, d?: number) => Vec3;

function face(x: number, z: number, angle: number, radius = 0): Face {
  const s = Math.sin(angle);
  const c = Math.cos(angle);
  return (u, y, d = 0) => [x + u * c + (d + radius) * s, y, z - u * s + (d + radius) * c];
}

function tone(seed: number): number {
  const n = Math.sin(seed * 71.54 + 2.7) * 43758.5453;
  return n - Math.floor(n);
}

function normal(p: Face): Vec3 {
  const a = p(0, 0);
  const b = p(0, 0, 1);
  return [b[0] - a[0], 0, b[2] - a[2]];
}

function block(out: Builder, p: Face, m: MaterialName, u: number, w: number, y: number, top: number, back: number, front: number, shade = 1): void {
  const a = p(u - w / 2, y, back);
  const b = p(u + w / 2, y, back);
  const c = p(u - w / 2, y, front);
  out.block(m, a, [b[0] - a[0], 0, b[2] - a[2]], [0, top - y, 0], [c[0] - a[0], 0, c[2] - a[2]], shade);
}

function panel(out: Builder, p: Face, m: MaterialName, u: number, w: number, y: number, top: number, d = 0, shade = 1): void {
  const a = p(u - w / 2, y, d);
  const b = p(u + w / 2, y, d);
  out.pane(m, a, [b[0] - a[0], 0, b[2] - a[2]], [0, top - y, 0], shade);
}

function wheel(out: Builder, p: Face, u: number, y: number, d: number, r: number, spokes: number): void {
  const front = normal(p);
  const point = (i: number, size: number, depth: number) => {
    const a = pi * i / spokes;
    return p(u + r * size * Math.sin(a), y + r * size * Math.cos(a), d + depth);
  };
  for (let i = 0; i < 2 * spokes; i++) {
    const j = i + 1;
    const a = point(i, 0.88, 0.01);
    const b = point(j, 0.88, 0.01);
    out.tri(i % 4 < 2 ? "hogwartsGlassBlue" : "hogwartsGlassWine", p(u, y, d + 0.01), b, a);
    out.quad(trim, point(i, 1.08, 0), point(i, 0.91, 0.16), point(j, 0.91, 0.16), point(j, 1.08, 0), i % 2 ? 0.94 : 1);
    out.quad(rubble, point(i, 0.91, 0.16), a, b, point(j, 0.91, 0.16));
    if (i % 2 === 0) {
      out.rib(trim, point(i, 0, 0.01), point(i, 0.94, 0.01), 0.068 * r, 0.12, front);
      if (spokes <= 6) continue;
      out.rib(trim, point(i, 0.48, 0.01), point(j, 0.79, 0.01), 0.052 * r, 0.1, front);
      out.rib(trim, point(j, 0.79, 0.01), point(i + 2, 0.48, 0.01), 0.052 * r, 0.1, front);
    }
  }
}

// The stone splays widen towards the outside of each lancet.
function bay(out: Builder, p: Face, u: number, span: number, low: number, high: number, w: number, h: number, full: boolean, ornate = false): void {
  const seed = p(u, low)[0] + p(u, low)[2] * 3.7 + low;
  const shade = 0.89 + 0.11 * tone(seed);
  const sill = low + (high - low - h) * 0.41;
  const rise = Math.min(w * 0.73, h * 0.39);
  const spring = sill + h - rise;
  const pane = tone(seed + 6) > 0.78 ? "hogwartsGlassBlue" : glass;
  if (!full || w === 0) {
    panel(out, p, stone, u, span, low, high, 0, full ? shade : 1);
    if (w > 0) {
      panel(out, p, glass, u, w, sill, spring, 0.05);
      out.tri(glass, p(u - w / 2, spring, 0.05), p(u + w / 2, spring, 0.05), p(u, sill + h, 0.05));
    }
    return;
  }
  const depth = ornate ? 0.56 : 0.29;
  const rim = Math.min(0.42, w * 0.13);
  const half = w / 2 + rim;
  const side = span / 2 - half;
  const steps = ornate ? 6 : 3;
  const edge = (extra: number): Pair[] => [
    [-w / 2 - extra, sill],
    ...archHead("pointed", w + 2 * extra, rise + extra, steps).map(([x, y]): Pair => [x, spring + y]),
    [w / 2 + extra, sill],
  ];
  const outer = edge(rim);
  const inner = edge(0);
  for (const s of signs) {
    const mid = u + s * (half + side / 2);
    panel(out, p, stone, mid, side, low, high, 0, shade);
    for (let j = 0; j < 3; j++) {
      const t = tone(seed + s * (j + 1));
      const y = low + Math.floor((high - low - 0.5) * t * 2) / 2;
      panel(out, p, stone, mid + s * side * (0.2 - 0.4 * t), side * 0.58, y, y + 0.46, 0.012 + j * 0.002, 0.73 + 0.26 * t);
    }
  }
  panel(out, p, stone, u, half * 2, low, sill, 0, shade);
  const at = ([x, y]: Pair, d: number) => p(u + x, y, d);
  for (let i = 0; i + 1 < inner.length; i++) {
    const a = outer[i]!;
    const b = outer[i + 1]!;
    const c = inner[i]!;
    const e = inner[i + 1]!;
    if (b[0] > a[0]) out.quad(stone, at(a, 0), at(b, 0), p(u + b[0], high), p(u + a[0], high), shade);
    out.quad(trim, at(a, 0), at(c, 0.095), at(e, 0.095), at(b, 0), 0.86 + 0.14 * tone(seed + i));
    out.quad(rubble, at(c, 0.095), at(c, -depth), at(e, -depth), at(e, 0.095), 0.64);
    out.tri(pane, p(u, sill, -depth), at(e, -depth), at(c, -depth), shade);
  }
  out.quad(trim, p(u - half, sill - 0.13, 0.16), p(u + half, sill - 0.13, 0.16), p(u + half, sill, -depth), p(u - half, sill, -depth), 0.88);
  const bars = ornate ? (w > 5 ? 4 : 2) : 1;
  const d = 0.04 - depth;
  for (let j = 1; j < bars; j++) {
    const x = u + w * (j / bars - 0.5);
    block(out, p, trim, x, w * 0.042, sill, spring + (j * 2 === bars ? rise * 0.27 : 0), d, d + 0.24);
  }
  if (!ornate) {
    panel(out, p, lead, u, w, sill + h * 0.32, sill + h * 0.32 + 0.076, d);
    if (w > 1.15) panel(out, p, lead, u, 0.084, sill, sill + h - 0.05, d + 0.012);
    return;
  }
  block(out, p, trim, u, half * 2 + 0.28, sill - 0.27, sill - 0.12, -0.12, 0.32);
  for (let j = 1; j < 6; j++) {
    const y = sill + (spring - sill) * j / 6;
    if (j === 3) out.rib(trim, p(u - w / 2, y, d), p(u + w / 2, y, d), 0.18, 0.14, normal(p));
    else panel(out, p, lead, u, w, y, y + 0.065, d + 0.03);
  }
  for (let j = 0; j < bars; j++) {
    const x = u + w * ((j + 0.5) / bars - 0.5);
    const points = archHead("pointed", w / bars, rise * 0.29, w > 5 ? 4 : 2);
    const head = ([a, b]: Pair) => p(x + a, spring + b, -depth);
    const front = normal(p);
    for (let k = 1; k < points.length; k++) out.rib(trim, head(points[k - 1]!), head(points[k]!), 0.14, 0.2, front);
    panel(out, p, lead, x, 0.065, sill, spring, d);
    if (h > 10) {
      const step = (spring - sill) / 12;
      for (let k = 0; k < 12; k++) {
        const y = sill + k * step;
        const dx = w * 0.41 / bars;
        const m = (k + j) % 3 ? "hogwartsGlassBlue" : "hogwartsGlassWine";
        out.quad(m, p(x, y, d - 0.02), p(x + dx, y + step / 2, d - 0.02),
          p(x, y + step, d - 0.02), p(x - dx, y + step / 2, d - 0.02), 0.84 + 0.16 * tone(k));
      }
    }
  }
  wheel(out, p, u, spring + rise * 0.54, d, Math.min(w * 0.17, rise * 0.25), w > 5 ? 10 : 5);
}

function parapet(out: Builder, p: Face, span: number, y: number, full: boolean, wallBase = y): void {
  const n = Math.max(1, Math.round(span / (full ? 3.15 : 5.5)));
  const pitch = span / n;
  if (full) {
    block(out, p, trim, 0, span, y - 0.52, y - 0.16, -0.9, 0.47);
    block(out, p, stone, 0, span, y - 0.16, y + 0.88, -0.79, 0.35);
  } else panel(out, p, stone, 0, span, wallBase, y + 0.9);
  for (let i = 0; i < n; i++) {
    const u = pitch * (i + 0.5 - n / 2);
    if (!full) {
      panel(out, p, stone, u, pitch * 0.56, y + 0.9, y + 2.25);
      continue;
    }
    block(out, p, stone, u, pitch * 0.56, y + 0.88, y + 2.08, -0.79, 0.35, 0.94);
    block(out, p, trim, u, pitch * 0.61, y + 2.08, y + 2.25, -0.87, 0.42);
    out.rib(rubble, p(u, y - 1.48), p(u, y - 0.52), 0.62, 0.32, normal(p));
    panel(out, p, rubble, u + 0.24, 0.19, y - 1.9 - tone(u), y - 1.44, 0.023, 0.87);
  }
}

function ringPoint(x: number, z: number, n: number, i: number, r: number, y: number): Vec3 {
  const a = (i - 0.5) * 2 * pi / n;
  return [x + r * Math.sin(a), y, z + r * Math.cos(a)];
}

function courses(out: Builder, x: number, z: number, n: number, m: MaterialName, profile: readonly Pair[], shade = 1): void {
  for (let j = 1; j < profile.length; j++) {
    const [r, y] = profile[j - 1]!;
    const [s, top] = profile[j]!;
    for (let i = 0; i < n; i++) {
      const a = ringPoint(x, z, n, i, r, y);
      const b = ringPoint(x, z, n, i + 1, r, y);
      const c = ringPoint(x, z, n, i + 1, s, top);
      if (s === 0) out.tri(m, a, b, c, shade);
      else out.quad(m, a, b, c, ringPoint(x, z, n, i, s, top), shade);
    }
  }
}

function lantern(out: Builder, x: number, z: number, r: number, foot: number, top: number, full: boolean): void {
  courses(out, x, z, 8, full ? glass : stone, [[r, foot], [r, top]]);
  if (!full) return;
  courses(out, x, z, 8, copper, [[r, foot], [r + 0.22, foot + 0.24], [r, foot + 0.5]]);
  courses(out, x, z, 8, trim, [[r, top - 0.7], [r + 0.26, top - 0.32], [r + 0.26, top], [r, top]]);
  for (let i = 0; i < 8; i++) {
    const p = face(x, z, i * pi / 4, r * Math.cos(pi / 8));
    const w = r * Math.sin(pi / 8);
    block(out, p, trim, -w, 0.4, foot, top, -0.18, 0.27);
    for (const s of signs) out.rib(trim, p(0, top - 0.58), p(s * w, top - 1.7), 0.19, 0.2, normal(p));
    for (let j = 1; j <= 5; j++) {
      const y = foot + 0.45 + (top - foot - 2) * j / 6;
      panel(out, p, lead, 0, 2 * w, y, y + 0.13, 0.07);
    }
  }
}

function spire(out: Builder, x: number, z: number, n: number, r: number, foot: number, tip: number, full: boolean): void {
  if (tip === height) {
    courses(out, x, z, n, slate, [[r, foot], [r + 1.32, foot + 0.24], [8.5, foot + 2], [4.3, 114]]);
    if (full) {
      courses(out, x, z, n, copper, [[4.3, 114], [4.54, 114.28], [3.68, 114.65]]);
      for (let i = 0; i < n; i++) {
        out.stick(lead, ringPoint(x, z, n, i, 8.5, foot + 2), ringPoint(x, z, n, i, 4.3, 114), 0.14);
        if (i % 2 === 0) dormer(out, face(x, z, 2 * pi * i / n, 8.52), 0, foot + 1.19, 3.6);
      }
    }
    lantern(out, x, z, 3.72, 114, 119.6, full);
    courses(out, x, z, n, lead, [[4.3, 114], [0, 114]]);
    spire(out, x, z, 8, 3.72, 119.6, tip - 1.8, full);
    courses(out, x, z, 6, brass, [[0.19, tip - 2.6], [0.34, tip - 1.85], [0, tip]]);
    return;
  }
  const h = tip - foot;
  const skirt = r * 1.12;
  const hip = foot + h * 0.14;
  if (!full) {
    if (r < 8) courses(out, x, z, n, slate, [[r, foot], [0, tip]]);
    else courses(out, x, z, n, slate, [[r, foot], [skirt, foot], [r * 0.76, hip], [0, tip]]);
    return;
  }
  courses(out, x, z, n, lead, [[r, foot - 0.36], [skirt, foot], [skirt, foot + 0.23]]);
  courses(out, x, z, n, slate, [[skirt, foot + 0.23], [r * 0.88, foot + 0.07 * h], [r * 0.76, hip]]);
  const count = r > 5 ? 11 : 5;
  const cap = tip - Math.min(2.8, h * 0.14);
  const radius = (t: number) => r * (0.035 + 0.725 * (1 - t));
  for (let j = 0; j < count; j++) {
    const lo = j / count;
    const hi = (j + 1) / count;
    const band = r > 9 && j === 8;
    courses(out, x, z, n, band ? copper : slate, [
      [radius(lo), hip + lo * (cap - hip)], [radius(hi), hip + hi * (cap - hip)],
    ], 0.8 + tone(j + x) * 0.2);
  }
  if (r > 4) {
    for (let i = 0; i < n; i++) {
      const a = ringPoint(x, z, n, i, r * 0.76, hip);
      out.stick(lead, a, ringPoint(x, z, n, i, radius(1), cap), 0.11);
      if (r > 7 && i % 2 === 0) {
        dormer(out, face(x, z, 2 * pi * i / n, r * 0.78), 0, hip - 0.8, 2.9);
      }
    }
  }
  const ball = Math.min(0.48, r * 0.069);
  courses(out, x, z, n, brass, [[radius(1), cap], [ball, cap + ball], [ball * 0.39, cap + 2 * ball], [0, tip]]);
}

// The stair turrets grow out of stepped stone brackets below the eaves.
function turret(out: Builder, x: number, z: number, r: number, y: number, eave: number, tip: number, full: boolean): void {
  const n = full ? 8 : 4;
  courses(out, x, z, n, stone, [[0.32 * r, y], [r, y + r * 1.7], [r, eave]]);
  if (full) {
    courses(out, x, z, n, trim, [[r, y + r * 1.71], [r + 0.21, y + r * 1.82], [r, y + r * 1.93]]);
    courses(out, x, z, n, trim, [[r, eave - 0.87], [r + 0.22, eave - 0.55], [r + 0.22, eave - 0.28], [r, eave]]);
    for (let i = 0; i < n; i += 2) {
      const p = face(x, z, i * 2 * pi / n, r * Math.cos(pi / n));
      panel(out, p, glass, 0, 0.64, eave - 4.3, eave - 1.72, 0.04);
      block(out, p, trim, 0, 1, eave - 4.47, eave - 4.3, -0.05, 0.17);
      for (let t = eave - 8 - i * 0.71; t > y + 2 * r; t -= 6) {
        panel(out, p, iron, 0, 0.39, t, t + 1.86, 0.035);
        panel(out, p, trim, 0, 0.69, t - 0.18, t, 0.06);
      }
    }
  }
  spire(out, x, z, n, r, eave, tip, full);
}

function tower(out: Builder, full: boolean, x: number, z: number, foot: number, r: number, eave: number, tip: number, rows: number): void {
  const n = full ? (r >= 9 ? 12 : r >= 6 ? 10 : 8) : (r >= 8 ? 8 : 6);
  const side = 2 * r * Math.sin(pi / n);
  const apothem = r * Math.cos(pi / n);
  const base = foot + Math.min(5, (eave - foot) * 0.22);
  const step = (eave - base) / rows;
  courses(out, x, z, n, rubble, [[r * 1.12, foot], [r, base]]);
  for (let i = 0; i < n; i++) {
    const p = face(x, z, 2 * pi * i / n, apothem);
    if (full) {
      for (let j = 0; j < rows; j++) {
        const y = base + step * j;
        const open = i % 2 === 0 || j === rows - 1 || j % 3 === 1;
        const rich = r >= 9 && j === rows - 1;
        bay(out, p, 0, side, y, y + step, open ? side * (rich ? 0.55 : 0.32) : 0, step * (rich ? 0.65 : 0.49), true, rich);
        if (!open) {
          panel(out, p, iron, 0, 0.24, y + 1.7, y + 3.4, 0.04);
          panel(out, p, trim, 0, 0.68, y + 1.56, y + 1.7, 0.08);
        }
      }
      const a = p(-side / 2, base);
      const b = p(-side / 2, eave - 1.2);
      out.stick(stone, a, b, 0.39, 0.41, undefined, 0.92);
      if (tip > 0) {
        for (const s of signs) block(out, p, trim, s * side * 0.29, 0.43, eave - 1.68, eave - 0.64, -0.08, 0.38, 0.9);
      }
    } else {
      if (tip > 0) panel(out, p, stone, 0, side, base, eave);
      else parapet(out, p, side, eave, false, base);
      if (i % 2 === 0) {
        for (let j = rows - 1; j >= 0; j -= 2) panel(out, p, glass, 0, Math.min(1.92, side * 0.36), base + step * (j + 0.2), base + step * (j + 0.76), 0.06);
      }
    }
    if (full && tip === 0) parapet(out, p, side, eave, true);
  }
  if (full) {
    for (const y of [base, eave - step, eave - 0.76]) {
      courses(out, x, z, n, trim, [[r, y - 0.32], [r + 0.37, y - 0.14], [r + 0.37, y + 0.15], [r, y + 0.29]], 0.93);
    }
  }
  if (tip > 0) spire(out, x, z, n, r, eave, tip, full);
  else courses(out, x, z, n, rubble, [[r, eave], [0, eave]], 0.73);
}

function buttress(out: Builder, p: Face, u: number, foot: number, top: number, width: number): void {
  for (let i = 0; i < 3; i++) {
    const y = foot + (top - foot) * i / 3;
    const h = (top - foot) / 3;
    const w = width * (1 - 0.14 * i);
    const d = w * (1.72 - 0.29 * i);
    const l = u - w / 2;
    const r = u + w / 2;
    const a = y + h - 0.58;
    const b = y + h + 0.08;
    const bottom = i === 0 ? foot : y - 0.58;
    const m = i ? stone : rubble;
    panel(out, p, m, u, w, bottom, a, d, 0.9);
    out.quad(m, p(l, bottom), p(l, bottom, d), p(l, a, d), p(l, b), 0.88);
    out.quad(m, p(r, bottom, d), p(r, bottom), p(r, b), p(r, a, d), 0.88);
    out.quad(trim, p(l, a, d), p(r, a, d), p(r, b), p(l, b));
    out.rib(trim, p(l, a - 0.12, d), p(r, a - 0.12, d), 0.24, 0.12, normal(p));
  }
}

function dormer(out: Builder, p: Face, u: number, y: number, depth: number): void {
  const roof = y + 2.45;
  block(out, p, stone, u, 2.28, y, roof, -depth, 0.03);
  out.tri(stone, p(u - 1.14, roof, 0.03), p(u + 1.14, roof, 0.03), p(u, roof + 1.74, 0.03));
  panel(out, p, glass, u, 1.21, y + 0.38, roof - 0.24, 0.055);
  block(out, p, trim, u, 0.12, y + 0.37, roof - 0.21, 0.05, 0.16);
  block(out, p, trim, u, 1.65, y + 0.19, y + 0.38, -0.1, 0.26);
  for (const s of signs) {
    const a = p(u + s * 1.32, roof - 0.1, 0.26);
    const b = p(u, roof + 1.87, 0.26);
    const c = p(u, roof + 1.87, -depth);
    const d = p(u + s * 1.32, roof - 0.1, -depth);
    if (s < 0) out.quad(slate, a, b, c, d);
    else out.quad(slate, d, c, b, a);
    out.stick(lead, a, b, 0.17);
  }
}

// A hammerbeam hall and the lower ranges around the two courts.
function range(out: Builder, full: boolean, x: number, z: number, angle: number, length: number, width: number,
  base: number, eave: number, ridge: number, bays: number, hall = false): void {
  const half = width / 2;
  const pitch = length / bays;
  const rise = ridge - eave;
  const rows = hall || eave - base < 17 ? 1 : 2;
  const floor = base + (hall ? 4 : 2);
  const step = (eave - floor) / rows;
  for (const s of signs) {
    const a = angle + (s > 0 ? 0 : pi);
    const p = face(x, z, a, half);
    const end = face(x, z, a + pi / 2, length / 2);
    panel(out, p, rubble, 0, length, base, floor);
    if (full || hall) {
      for (let j = 0; j < bays; j++) {
        const u = pitch * (j + 0.5 - bays / 2);
        for (let k = 0; k < rows; k++) {
          const y = floor + k * step;
          bay(out, p, u, pitch, y, y + step, pitch * (hall ? 0.56 : 0.31), step * (hall ? 0.81 : 0.56), full, hall);
        }
        if (!full) continue;
        if (j > 0) buttress(out, p, u - pitch / 2, base, eave - 1.2, hall ? 1.56 : 0.97);
        if (j % 2 === 0) {
          const inset = half * 0.16;
          const pos = p(u, 0, -inset);
          dormer(out, face(pos[0], pos[2], a), 0, eave + 0.16 * rise - 0.18, 4.7 * half / rise);
        }
        if (hall) {
          panel(out, p, iron, u, 0.58, base + 1.1, base + 2.7, 0.045);
          block(out, p, trim, u, 1, base + 0.9, base + 1.11, -0.2, 0.25);
        }
      }
    } else {
      panel(out, p, stone, 0, length, floor, eave);
      for (let j = 1; j < bays - 1; j++) {
        panel(out, p, glass, pitch * (j + 0.5 - bays / 2), pitch * 0.34, eave - step * 0.78, eave - step * 0.22, 0.08);
      }
    }
    const sillCourse = hall && s < 0 ? 26.8 : base;
    if (sillCourse > base) panel(out, end, rubble, 0, width, base, sillCourse);
    bay(out, end, 0, width, sillCourse, eave, width * (hall ? 0.54 : 0.28), (eave - sillCourse) * 0.74, full, hall);
    out.tri(stone, end(-half, eave), end(half, eave), end(0, ridge));
    if (!full && hall) {
      const rim = (i: number) => end(4 * Math.sin(i * pi / 4), eave + rise * 0.31 + 4 * Math.cos(i * pi / 4), 0.1);
      for (let i = 0; i < 8; i++) out.tri("hogwartsGlassBlue", end(0, eave + rise * 0.31, 0.1), rim(i + 1), rim(i));
    }
    const coursesCount = full ? Math.ceil(rise * 1.6) : 1;
    const roof = (u: number, t: number) => p(u, eave + t * rise, -t * half);
    for (let i = 0; i < coursesCount; i++) {
      const t = i === 0 && full ? -0.042 : i / coursesCount;
      const next = (i + 1) / coursesCount;
      const l = length / 2 + (full ? 0.38 : 0);
      out.quad(slate, roof(-l, t), roof(l, t), roof(l, next), roof(-l, next), full ? 0.81 + 0.19 * tone(i + x) : 1);
    }
    if (!full) continue;
    block(out, p, trim, 0, length + 0.45, floor - 0.32, floor, -0.21, 0.32);
    block(out, p, rubble, 0, length + 0.43, eave - 1.1, eave - 0.49, -0.24, 0.38);
    block(out, p, lead, 0, length + 0.85, eave - rise * 0.042 - 0.18, eave - rise * 0.042, -0.12, half * 0.042 + 0.08);
    for (let j = 0; j < bays * 4; j++) {
      const u = (j + 0.5) * pitch / 4 - length / 2;
      out.rib(trim, p(u, eave - 1.46), p(u, eave - 0.74), 0.42, 0.43, normal(p));
    }
    for (let j = 1; j < bays; j++) {
      const u = pitch * (j - bays / 2);
      out.stick(lead, roof(u, 0), roof(u, 1), 0.11);
    }
    for (const k of signs) {
      const u = k * (half - 0.82);
      buttress(out, end, u, base, eave + 0.65, 1.45);
      out.stick(trim, end(k * (half + 0.38), eave - 0.42, 0.39), end(0, ridge + 0.28, 0.39), 0.55, 0.57);
      if (hall) {
        const b = end(u, 0, 0.71);
        turret(out, b[0], b[2], 1.24, eave - 4, eave + 5.8, eave + 13, true);
        for (let j = 0; j < 3; j++) {
          const v = k * (6.62 + 1.03 * j);
          const y = eave - 2.7 - j * 1.68;
          panel(out, end, glass, v, 0.62, sillCourse + 1.54, y, 0.05);
          out.tri(glass, end(v - 0.31, y, 0.05), end(v + 0.31, y, 0.05), end(v, y + 0.83, 0.05));
          out.rib(trim, end(v + k * 0.44, sillCourse + 1.3), end(v + k * 0.44, y + 0.54), 0.17, 0.22, normal(end));
        }
      }
    }
    if (hall) {
      block(out, end, trim, 0, width - 1, eave - 0.34, eave + 0.1, -0.06, 0.5);
      block(out, end, trim, 0, width - 1, sillCourse + 1.24, sillCourse + 1.54, -0.06, 0.47);
    }
    wheel(out, end, 0, eave + rise * 0.31, 0.05, hall ? 4.08 : 1.58, hall ? 14 : 8);
    out.stick(brass, end(0, ridge, 0.35), end(0, ridge + 2.8, 0.35), 0.18);
  }
  if (!full) return;
  const axis = face(x, z, angle);
  block(out, axis, copper, 0, length + 1, ridge - 0.18, ridge + 0.26, -0.24, 0.24);
  for (const s of signs) {
    const u = length * s * 0.31;
    const top = ridge + (s > 0 ? 3.3 : 4.4);
    block(out, axis, rubble, u, 2.63, ridge - rise * 0.47, top - 1.48, 0.62, 2.26);
    block(out, axis, trim, u, 2.99, top - 1.54, top - 1.16, 0.45, 2.44);
    for (let i = -1; i <= 1; i++) {
      const pos = axis(u + i * 0.82, 0, 1.45);
      courses(out, pos[0], pos[2], 6, rubble, [[0.33, top - 1.16], [0.33, top], [0.4, top + 0.13], [0.4, top + 0.34]]);
      courses(out, pos[0], pos[2], 6, iron, [[0.4, top + 0.34], [0, top + 0.34]]);
    }
  }
}

function keep(out: Builder, full: boolean): void {
  const x = -22;
  const z = -13;
  out.box(rubble, [x - 12, 18, z - 12], [x + 12, 28, z + 12]);
  out.box(rubble, [x - 12, 83.6, z - 12], [x + 12, 84, z + 12], 0.79, "+z -z +x -x");
  for (let i = 0; i < 4; i++) {
    const angle = i * pi / 2;
    const p = face(x, z, angle, 12);
    if (full) {
      for (let j = 0; j < 6; j++) {
        const count = j === 5 ? 3 : 4;
        const y = 28 + j * 9;
        for (let k = 0; k < count; k++) {
          const u = (k + 0.5 - count / 2) * 24 / count;
          bay(out, p, u, 24 / count, y, y + (j === 5 ? 11 : 9), j === 5 ? 3.68 : 1.88, j === 5 ? 7.65 : 4.58, true, j === 5);
        }
        if (j % 2 === 1) {
          block(out, p, rubble, 0, 24.3, y - 0.67, y - 0.28, -0.26, 0.23);
          block(out, p, trim, 0, 24.8, y - 0.28, y + 0.12, -0.37, 0.48);
        }
      }
      for (const s of signs) {
        buttress(out, p, 10.94 * s, 18, 67, 1.95);
        for (let j = 0; j < 40; j++) {
          panel(out, p, trim, 11.52 * s, j % 2 ? 0.93 : 0.66, 28 + j * 1.24, 29.17 + j * 1.24, 0.038, 0.78 + 0.2 * tone(j));
        }
      }
    } else {
      panel(out, p, stone, 0, 24, 28, 84);
      for (let k = -1; k <= 1; k++) {
        for (let j = 0; j < 3; j++) panel(out, p, glass, k * 6.7, 2.66, 47 + j * 14, 54 + j * 14, 0.07);
      }
    }
    parapet(out, p, 24, 84, full);
    const corner = p(11.56, 0, -0.44);
    const high = i === 1 || i === 2;
    turret(out, corner[0], corner[2], high ? 3.55 : 2.71, high ? 60 : 69, high ? 95 : 88, high ? 114 : 102, full);
  }
  tower(out, full, x, z, 84, 9.72, 104, height, 2);
}

function curtain(out: Builder, full: boolean, a: Pair, b: Pair, y: number, top: number): void {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const length = Math.hypot(dx, dz);
  const angle = Math.atan2(-dz, dx);
  const x = (a[0] + b[0]) / 2;
  const z = (a[1] + b[1]) / 2;
  const p = face(x, z, angle, 1.64);
  block(out, p, rubble, 0, length, y, top, -3.28, 0);
  parapet(out, p, length, top, full);
  if (!full) return;
  block(out, p, trim, 0, length, y + 1.4, y + 1.79, -0.07, 0.24);
  const n = Math.floor(length / 4.2);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5 - n / 2) * length / n;
    panel(out, p, iron, u, 0.31, top - 4.84, top - 2.51, 0.03);
    for (let j = 0; j < 12; j++) {
      const t = tone(u + j);
      const h = y + 0.65 * j;
      panel(out, p, stone, u + t * 2.12 - 1, 0.91 + t, h, h + 0.58, 0.017, 0.61 + 0.18 * t);
    }
    if (i % 2 === 1) buttress(out, p, u - 1.92, y, top - 0.71, 1.18);
  }
}

// One open viaduct at the gate and a roofed passage high above the cleft.
function bridge(out: Builder, full: boolean, upper: boolean): void {
  const x = upper ? 8 : 14;
  const z = upper ? -13 : 17;
  const span = upper ? 38 : 34;
  const width = upper ? 31 : 18;
  const spring = upper ? 32 : 10;
  const rise = upper ? 16 : 9;
  const deck = upper ? 51 : 22;
  const depth = upper ? 2.55 : 4.2;
  const foot = upper ? 28 : 0;
  const p = face(x, z, 0, depth);
  const head = archHead("pointed", width, rise, full ? 14 : 4);
  const outer = archHead("pointed", width + 2.3, rise + 1.27, 14);
  for (const s of signs) {
    const side = face(x, z, s > 0 ? 0 : pi, depth);
    const abutment = (span - width) / 2;
    const u = (span + width) / 4;
    block(out, p, rubble, s * u, abutment, foot, deck, -2 * depth, 0);
    if (upper) {
      const anchor = s < 0 ? -10.8 : 27;
      const toe = s < 0 ? x - width / 2 : x + width / 2;
      const left = Math.min(anchor, toe);
      const right = Math.max(anchor, toe);
      const base = anchor - x;
      const end = toe - x;
      out.tri(stone, p(base, foot - 9), p(right - x, foot), p(left - x, foot));
      out.tri(stone, p(base, foot - 9, -2 * depth), p(left - x, foot, -2 * depth), p(right - x, foot, -2 * depth));
      const a = p(base, foot - 9);
      const b = p(end, foot);
      const c = p(end, foot, -2 * depth);
      const d = p(base, foot - 9, -2 * depth);
      if (s < 0) out.quad(rubble, d, c, b, a);
      else out.quad(rubble, a, b, c, d);
    }
    for (let i = 1; i < head.length; i++) {
      const [a, h] = head[i - 1]!;
      const [b, k] = head[i]!;
      const y = spring + h;
      const t = spring + k;
      out.quad(stone, side(a, y), side(b, t), side(b, deck), side(a, deck), 0.93);
      out.quad(rubble, side(a, y), side(a, y, -depth), side(b, t, -depth), side(b, t), 0.57);
      if (!full) continue;
      const [l, v] = outer[i - 1]!;
      const [r, w] = outer[i]!;
      out.quad(trim, side(a, y, 0.12), side(b, t, 0.12), side(r, spring + w, 0.12), side(l, spring + v, 0.12), 0.81 + 0.19 * tone(i));
      out.stick(rubble, side(l, spring + v, 0.13), side(r, spring + w, 0.13), 0.19);
    }
    if (full) {
      for (const k of signs) buttress(out, side, k * u, foot, deck, 1.35);
      block(out, side, trim, 0, span, deck - 0.83, deck - 0.37, -0.24, 0.44);
      for (const k of signs) {
        const count = upper ? 4 : 2;
        for (let j = 0; j < count; j++) {
          const v = k * (width / 2 - 0.53 - 1.66 * j);
          const y = deck - (upper ? 7.98 : 5.18) + 1.08 * j;
          const top = deck - 2.5;
          panel(out, side, rubble, v, 0.92, y, top, 0.045, 0.61);
          out.tri(rubble, side(v - 0.46, top, 0.045), side(v + 0.46, top, 0.045), side(v, top + 0.79, 0.045), 0.61);
          for (const t of signs) {
            out.rib(trim, side(v + t * 0.54, y), side(v + t * 0.54, top), 0.16, 0.16, normal(side));
            out.rib(trim, side(v + t * 0.54, top), side(v, top + 0.9), 0.16, 0.16, normal(side));
          }
        }
      }
    }
    if (!upper) {
      parapet(out, side, span, deck, full);
      continue;
    }
    const count = full ? 8 : 5;
    const pitch = span / count;
    for (let i = 0; i < count; i++) {
      const u = (i + 0.5 - count / 2) * pitch;
      bay(out, side, u, pitch, deck, deck + 6.6, pitch * 0.58, 4.97, full);
      if (full) block(out, side, trim, u - pitch / 2, 0.47, deck - 0.56, deck + 6.6, -0.18, 0.34);
    }
    out.quad(slate, side(-span / 2, deck + 6.6), side(span / 2, deck + 6.6),
      side(span / 2, deck + 11.5, -depth), side(-span / 2, deck + 11.5, -depth));
    if (full) {
      block(out, side, lead, 0, span, deck + 6.27, deck + 6.68, -0.1, 0.33);
      for (let j = -1; j <= 1; j++) dormer(out, side, j * pitch * 2, deck + 6.42, 2.43);
    }
  }
  block(out, p, rubble, 0, span, deck - 0.35, deck + 0.02, -depth * 2, 0);
  if (upper) {
    lantern(out, x, z, 1.73, deck + 8, deck + 14, full);
    spire(out, x, z, 8, 1.73, deck + 14, deck + 24, full);
  } else if (full) {
    for (let j = 0; j < 32; j++) {
      out.pane(stone, p(-16 + j, deck + 0.04, -0.53), [0.97, 0, 0], [0, 0, 1.06 - 2 * depth], 0.72 + tone(j) * 0.15);
    }
  }
}

function gate(out: Builder, full: boolean): void {
  const p = face(-28, 42, 0);
  block(out, p, stone, 0, 16, 18, 34, -10, -1.24);
  const arch = archHead("pointed", 6.8, 4.4, full ? 13 : 3);
  const trimArch = archHead("pointed", 8.6, 5.4, 13);
  for (const s of signs) {
    block(out, p, stone, 5.7 * s, 4.6, 18, 34, -1.24, 0);
    if (full) block(out, p, trim, 3.85 * s, 0.9, 18, 24, -0.14, 0.21);
  }
  for (let j = 1; j < arch.length; j++) {
    const [a, y] = arch[j - 1]!;
    const [b, t] = arch[j]!;
    out.quad(stone, p(a, 24 + y), p(b, 24 + t), p(b, 34), p(a, 34));
    out.quad(rubble, p(a, 24 + y), p(a, 24 + y, -1.24), p(b, 24 + t, -1.24), p(b, 24 + t), 0.52);
    out.quad("hogwartsOak", p(a, 18, -1.2), p(b, 18, -1.2), p(b, 24 + t, -1.2), p(a, 24 + y, -1.2), j % 2 ? 0.69 : 0.86);
    if (!full) continue;
    const [l, low] = trimArch[j - 1]!;
    const [r, high] = trimArch[j]!;
    out.quad(trim, p(a, 24 + y, 0.21), p(b, 24 + t, 0.21), p(r, 24 + high, 0.21), p(l, 24 + low, 0.21), 0.81 + tone(j) * 0.19);
    out.stick(rubble, p(l, 24 + low, 0.2), p(r, 24 + high, 0.2), 0.24);
  }
  parapet(out, p, 16, 34, full);
  if (full) {
    block(out, p, iron, 0, 0.16, 18, 28.4, -1.21, -1.08);
    for (const s of signs) {
      for (let j = 0; j < 4; j++) {
        const y = 18.93 + j * 1.58;
        block(out, p, iron, s * 1.86, 2.82, y, y + 0.2, -1.22, -1.05);
        for (let i = 0; i < 5; i++) block(out, p, brass, s * (0.64 + i * 0.59), 0.09, y + 0.054, y + 0.15, -1.06, -0.99);
      }
    }
    for (let j = -7; j <= 7; j++) {
      const h = 28.36 - 3.16 * (Math.abs(j) / 7) ** 1.5;
      block(out, p, iron, 0.44 * j, 0.12, 23.1, h, -0.55, -0.38);
    }
    for (let j = 0; j < 3; j++) block(out, p, iron, 0, 6.82, 23.48 + j * 0.56, 23.63 + j * 0.56, -0.47, -0.28);
    for (let i = -1; i <= 1; i++) panel(out, p, glass, i * 2.3, 0.86, 30.1, 32.51, 0.04);
  }
  block(out, p, rubble, 0, 9.4, 0, 18, 0, 6);
  if (!full) {
    out.quad(stone, p(-4.4, 0, 38), p(4.4, 0, 38), p(4.4, 18, 6), p(-4.4, 18, 6));
    for (const s of signs) {
      const q = face(-28, 48, s * pi / 2, 4.4);
      out.tri(rubble, q(Math.min(0, -32 * s), 0), q(Math.max(0, -32 * s), 0), q(0, 18));
      out.block(rubble, p(s * 4.1 - 0.46, 17.65, 6), [0.92, 0, 0], [0, 1.47, 0], [0, -17.65, 32]);
    }
    return;
  }
  // Two transverse vaults carry the landings clear of the cliff.
  block(out, p, rubble, 0, 8.8, 0, 9, 6, 15);
  for (const [d, spring, top] of [[17.65, 5.45, 9], [25, 1.54, 5.6]] as const) {
    const vault = archHead("round", 5.3, 2.65, 8);
    for (const s of signs) {
      const q = face(-28, 42 + d, s * pi / 2, 4.4);
      for (let i = 1; i < vault.length; i++) {
        const [l, a] = vault[i - 1]!;
        const [r, b] = vault[i]!;
        out.quad(rubble, q(l, spring + a), q(r, spring + b), q(r, top), q(l, top), 0.89);
        out.quad(shale, q(l, spring + a), q(l, spring + a, -4.4), q(r, spring + b, -4.4), q(r, spring + b), 0.73);
        out.quad(trim, q(l, spring + a, 0.04), q(r, spring + b, 0.04),
          q(1.18 * r, spring + 1.18 * b, 0.04), q(1.18 * l, spring + 1.18 * a, 0.04), 0.74 + 0.2 * tone(i));
      }
    }
  }
  block(out, p, rubble, 0, 8.8, 0, 5.6, 20.3, 22.35);
  block(out, p, rubble, 0, 8.8, 5.6, 9, 20.3, 21);
  block(out, p, rubble, 0, 8.8, 0, 5.6, 27.65, 29);
  for (let j = 0; j < 3; j++) {
    const d = 6 + 11.5 * j;
    const y = 18 - 6 * j;
    for (let i = 0; i < 36; i++) {
      const b = j === 0 || (j === 1 && i < 14) ? 9 : j === 1 ? 5.6 : 0;
      const t = y - i / 6;
      const z = d + i / 4;
      const m = i % 6 ? stone : trim;
      out.quad(m, p(-4.4, t, z + 0.25), p(4.4, t, z + 0.25), p(4.4, t, z), p(-4.4, t, z), 0.9);
      panel(out, p, rubble, 0, 8.8, t - 1 / 6, t, z + 0.25);
      for (const s of signs) {
        const q = face(-28, 42 + z + 0.125, s * pi / 2, 4.4);
        panel(out, q, rubble, 0, 0.25, b, t, 0, 0.86);
      }
    }
    if (j < 2) block(out, p, stone, 0, 8.8, j ? 5.6 : 9, y - 6, d + 9, d + 11.5);
    for (const s of signs) {
      const u = s * 4.1;
      out.block(rubble, p(u - 0.46, y, d), [0.92, 0, 0], [0, 1.18, 0], [0, -6, 9]);
      out.block(trim, p(u - 0.52, y + 1.18, d), [1.04, 0, 0], [0, 0.2, 0], [0, -6, 9]);
      if (j < 2) {
        block(out, p, rubble, u, 0.92, y - 6, y - 4.82, d + 9, d + 11.5);
        block(out, p, trim, u, 1.04, y - 4.82, y - 4.62, d + 9, d + 11.5);
      }
      for (const k of [0, 9]) {
        const t = y - k * 2 / 3;
        block(out, p, stone, u, 1.28, Math.max(0, t - 0.48), t + 1.9, d + k - 0.6, d + k + 0.6);
        block(out, p, trim, u, 1.46, t + 1.9, t + 2.16, d + k - 0.7, d + k + 0.7);
        if (k === 0) {
          block(out, p, glass, u, 0.68, t + 2.16, t + 3.36, d - 0.34, d + 0.34);
          courses(out, -28 + u, 42 + d, 4, iron, [[0.76, t + 3.36], [0, t + 4.06]]);
        }
      }
    }
  }
}

function cloister(out: Builder, p: Face, floor: number, length: number, bays: number): void {
  const pitch = length / bays;
  const spring = floor + 3.42;
  const eave = floor + 6.3;
  const arch = archHead("pointed", pitch - 0.68, 2.18, 4);
  for (let j = 0; j <= bays; j++) {
    const u = (j - bays / 2) * pitch;
    block(out, p, rubble, u, 0.94, floor, floor + 0.56, -0.84, 0.12);
    block(out, p, stone, u, 0.68, floor + 0.56, spring, -0.72, 0);
    block(out, p, trim, u, 0.98, spring - 0.36, spring, -0.87, 0.15);
    block(out, p, stone, u, 0.68, spring, eave, -0.72, 0);
    if (j === bays) continue;
    const mid = u + pitch / 2;
    for (let i = 1; i < arch.length; i++) {
      const [a, y] = arch[i - 1]!;
      const [b, t] = arch[i]!;
      const l = mid + a;
      const r = mid + b;
      out.quad(stone, p(l, spring + y), p(r, spring + t), p(r, eave), p(l, eave), 0.9 + tone(i) * 0.1);
      out.quad(rubble, p(l, spring + y), p(l, spring + y, -0.72), p(r, spring + t, -0.72), p(r, spring + t), 0.62);
      out.quad(rubble, p(r, spring + t, -0.72), p(l, spring + y, -0.72), p(l, eave, -0.72), p(r, eave, -0.72));
    }
    out.quad(rubble, p(u, floor + 0.11), p(u + pitch, floor + 0.11), p(u + pitch, floor + 0.11, -4.6), p(u, floor + 0.11, -4.6), 0.65);
  }
  const w = length / 2 + 0.45;
  block(out, p, trim, 0, w * 2, eave - 0.31, eave, -0.9, 0.28);
  out.quad(slate, p(-w, eave + 0.19, 0.4), p(w, eave + 0.19, 0.4), p(w, eave + 2.86, -4.65), p(-w, eave + 2.86, -4.65));
  panel(out, p, lead, 0, 2 * w, eave, eave + 0.19, 0.4);
  out.quad(rubble, p(-w, eave, 0.4), p(-w, eave + 2.67, -4.65), p(w, eave + 2.67, -4.65), p(w, eave, 0.4), 0.54);
  for (const s of signs) {
    const a = p(s * w, eave, 0.4);
    const b = p(s * w, eave, -4.65);
    const c = p(s * w, eave + 2.67, -4.65);
    const d = p(s * w, eave + 2.86, -4.65);
    const e = p(s * w, eave + 0.19, 0.4);
    if (s > 0) {
      out.tri(stone, a, b, c);
      out.quad(lead, a, c, d, e);
    } else {
      out.tri(stone, a, c, b);
      out.quad(lead, e, d, c, a);
    }
  }
}

function courts(out: Builder): void {
  for (const [x, z, w, l, y] of [[35, 11, 31, 35, 12], [-48, 12, 39, 41, 18], [-36, 38, 18, 17, 18]] as const) {
    for (let i = 0; i < l; i++) {
      out.pane(rubble, [x, y + 0.04, z - i], [w, 0, 0], [0, 0, -1], 0.71 + tone(i) * 0.13);
    }
  }
  cloister(out, face(53.5, -18.6, 0), 12, 26, 6);
  cloister(out, face(60.4, -5.7, -pi / 2), 12, 25.8, 6);
  cloister(out, face(48.7, 6.1, pi), 12, 23.4, 5);
  cloister(out, face(-42.8, -9, pi / 2), 18, 31, 7);
  cloister(out, face(-27.4, 6.5, pi), 18, 30.8, 7);
  const x = 49;
  const z = -5;
  for (let i = 0; i < 4; i++) {
    const p = face(x, z, i * pi / 2);
    for (let j = 0; j < 10; j++) {
      const d = 1.65 + j * 1.13;
      out.quad(stone, p(-1.5, 12.07, d + 1.1), p(1.5, 12.07, d + 1.1), p(1.5, 12.07, d), p(-1.5, 12.07, d), 0.74 + 0.16 * tone(j));
    }
  }
  courses(out, x, z, 8, stone, [[3.6, 12], [3.6, 12.24], [3.12, 12.24], [3.12, 12.52], [0, 12.52]]);
  courses(out, x, z, 12, rubble, [[1.6, 12.52], [1.6, 13.7], [1.81, 13.7], [1.81, 13.96], [1.23, 13.96], [1.23, 12.65]]);
  courses(out, x, z, 12, glass, [[1.23, 12.65], [0, 12.65]], 0.42);
  for (const s of signs) out.stick("hogwartsOak", [x + s * 2, 12.52, z], [x + s * 2, 16.82, z], 0.32);
  out.stick("hogwartsOak", [x - 2.27, 16.68, z], [x + 2.27, 16.68, z], 0.36);
  out.stick(iron, [x, 12.66, z], [x, 16.68, z], 0.07);
}

function crag(out: Builder, full: boolean, x: number, h: number, rim: readonly Pair[]): void {
  const divisions = full ? 7 : 1;
  const count = rim.length * divisions;
  const beds = full ? [0, 0.18, 0.28, 0.34, 0.37, 0.58, 0.64, 0.68, 0.87, 0.94, 1] : [0, 1];
  const ledge = [0.172, 0.119, 0.111, 0.065, 0.084, 0.072, 0.029, 0.05, 0.04, 0.027, 0];
  const edge = (i: number, layer: number): Vec3 => {
    const k = Math.floor(i / divisions);
    const t = i / divisions - k;
    const a = rim[k % rim.length]!;
    const b = rim[(k + 1) % rim.length]!;
    const u = a[0] + (b[0] - a[0]) * t;
    const v = a[1] + (b[1] - a[1]) * t;
    const f = beds[layer]!;
    if (!full) return [x + (u - x) * (1.11 - 0.11 * f), h * f, v * (1.11 - 0.11 * f)];
    const joint = tone(i + x);
    const dip = 0.073 * Math.sin(i * 12 * pi / count) + 0.09 * (joint - 0.5);
    const scale = 1 + (ledge[layer]! + (joint - 0.28) * (0.086 - 0.062 * f)) * (u > 0 && u < 30 ? 0.64 : 1);
    return [x + (u - x) * scale, h * (f + dip * Math.sin(f * pi)), v * scale];
  };
  for (let i = 0; i < count; i++) {
    const j = (i + 1) % count;
    const top = edge(i, beds.length - 1);
    const next = edge(j, beds.length - 1);
    out.tri("hogwartsLichen", [x, h, 0], top, next, full ? 0.86 + 0.08 * tone(i) : 1);
    for (let k = 0; k < beds.length - 1; k++) {
      const a = edge(i, k);
      const b = edge(j, k);
      const c = edge(j, k + 1);
      const d = edge(i, k + 1);
      const damp = k === 3 || k === 6;
      const shade = full ? (damp ? 0.44 : 0.63) + 0.19 * tone(i + x) + 0.13 * tone(k) : 1;
      const moss = k === 9 || ((k === 2 || k === 5) && tone(i + k) > 0.59);
      out.quad(moss ? "hogwartsLichen" : shale, a, b, c, d, shade);
    }
    if (full && tone(i + 25) > 0.51) {
      const a = edge(i, 0);
      const b = edge(j, 0);
      const reach = 1.4 + 3.5 * tone(i + 8);
      const radius = Math.hypot(a[0] - x, a[2]);
      const dx = reach * (a[0] - x) / radius;
      const dz = reach * a[2] / radius;
      const end = edge(i, tone(i) > 0.62 ? 5 : 2);
      const foot: Vec3 = [a[0] + dx, 0, a[2] + dz];
      const peak: Vec3 = [a[0] + dx * 0.52, end[1] * 0.69, a[2] + dz * 0.52];
      const rear: Vec3 = [a[0] - dx * 1.3, 0, a[2] - dz * 1.3];
      const side = edge((i + count - 1) % count, 0);
      out.tri(shale, side, foot, peak, 0.78);
      out.tri(shale, foot, b, peak, 0.88);
      out.tri(shale, side, peak, end, 0.86);
      out.tri(shale, peak, b, end, 0.93);
      out.tri(shale, b, rear, end, 0.72);
      out.tri(shale, rear, side, end, 0.7);
    }
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  crag(out, full, -40, 18, [
    [-84, 8], [-80, 32], [-64, 43], [-42, 48], [-13, 48], [3, 39], [5, 18], [1, 2],
    [5, -21], [-5, -47], [-33, -59], [-63, -55], [-80, -36],
  ]);
  crag(out, full, 54, 12, [
    [23, 18], [27, 36], [49, 41], [78, 37], [87, 23], [86, -14], [80, -42],
    [52, -49], [30, -42], [22, -23], [26, 0],
  ]);
  keep(out, full);
  if (full) courts(out);
  range(out, full, -58, 2, pi / 2, 62, 22, 18, 44, 63, 9, true);
  lantern(out, -58, 6, 2.58, 58.2, 67.8, full);
  spire(out, -58, 6, 8, 2.58, 67.8, 81, full);
  range(out, full, -41, -36, 0, 61, 15, 18, 43, 55, 9);
  range(out, full, -32, 17, 0, 34, 12, 18, 33, 42, 5);
  range(out, full, 54, -30, 0, 46, 14, 12, 38, 50, 7);
  range(out, full, 71, -2, pi / 2, 44, 13, 12, 32, 42, 6);
  range(out, full, 53, 17, 0, 42, 14, 12, 35, 47, 6);
  curtain(out, full, [-71, 26], [-62, 37], 18, 26);
  curtain(out, full, [-62, 37], [-36, 37], 18, 26);
  curtain(out, full, [-20, 37], [-6, 32], 18, 28);
  curtain(out, full, [-6, 32], [-8, 16], 18, 28);
  curtain(out, full, [32, 17], [40, 31], 12, 21);
  curtain(out, full, [40, 31], [68, 30], 12, 21);
  curtain(out, full, [68, 30], [74, 23], 12, 21);
  curtain(out, full, [32, 17], [36, -13], 12, 23);
  bridge(out, full, false);
  bridge(out, full, true);
  gate(out, full);
  for (const s of signs) tower(out, full, -28 + 8 * s, 38, 18, 5.85, 39, 0, 2);
  tower(out, full, -71, 26, 18, 5.4, 43, 58, 3);
  tower(out, full, -69, -24, 18, 8.24, 61, 88, 5);
  tower(out, full, -44, -38, 18, 8.65, 63, 0, 5);
  turret(out, -50, -41, 2.96, 49, 69, 84, full);
  tower(out, full, -6, 32, 18, 5.45, 35, 0, 2);
  tower(out, full, -8, 17, 18, 7.48, 47, 68, 3);
  tower(out, full, 32, 17, 12, 7.12, 41, 0, 3);
  tower(out, full, 74, 23, 12, 9.1, 48, 0, 4);
  turret(out, 80, 25, 2.82, 36, 56, 71, full);
  tower(out, full, 74, -31, 12, 7.9, 53, 75, 4);
  tower(out, full, 56, -31, 12, 7.26, 65, 93, 5);
  turret(out, 61.9, -34, 2.21, 49, 69, 81, full);
  tower(out, full, 36, -13, 12, 10.36, 82, 117, 8);
  tower(out, full, 45, -9, 12, 4.8, 63, 79, 5);
  for (let i = 0; i < 3; i++) {
    const a = 2 * pi * i / 3;
    turret(out, 36 + 9.45 * Math.sin(a), -13 + 9.45 * Math.cos(a), 2.48, 61, 84 + i * 2, 98 + i * 2, full);
  }
  return out.done();
}

const story = { en: "Harry Potter, J. K. Rowling (1997)", ja: "J・K・ローリング『ハリー・ポッター』（1997年）" };

export const hogwarts: Landmark = {
  id: "hogwarts",
  name: { en: "Hogwarts", ja: "ホグワーツ" },
  place: story,
  year: 0,
  status: "fictional",
  statusNote: { en: "Hogwarts is a school in the Harry Potter stories.", ja: "ホグワーツは『ハリー・ポッター』の物語に出てくる学校です。" },
  from: story,
  height,
  heights: { architectural: height },
  heightSource: { en: "Our estimate", ja: "独自の推定値" },
  shape: {
    licence: { en: "Drawn for this package (MIT) from the written description", ja: "文章の説明をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Our own model, not connected with or approved by the owners of the work",
      ja: "独自に作ったモデルです。作品の権利者とは関係がなく、承認も受けていません",
    },
    basedOn: {
      en: "We followed Rowling’s description of a vast, forbidding castle with a jumble of towers and battlements.",
      ja: "ローリングが語った、たくさんの塔とぎざぎざの城壁が入り組んだ、大きくて少し怖いお城をもとにしました。",
    },
  },
  tags: ["monument", "castle", "school", "fantasy", "fictional"],
  setting: { surroundings: "rock", light: "flood", lamp: "#ffc98a" },
  build,
};
