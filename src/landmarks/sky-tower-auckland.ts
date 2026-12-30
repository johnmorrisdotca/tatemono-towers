import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

const concrete = "skyTowerAucklandConcrete";
const reveal = "skyTowerAucklandReveal";
const silver = "skyTowerAucklandSilver";
const edge = "skyTowerAucklandEdge";
const steel = "skyTowerAucklandSteel";
const frame = "skyTowerAucklandFrame";
const glass = "skyTowerAucklandGlass";
const belt = "skyTowerAucklandBelt";
const lift = "skyTowerAucklandLift";
const beacon = "skyTowerAucklandBeacon";
const circle = 2 * Math.PI;
const axis = circle / 120;
const up: Vec3 = [0, 1, 0];

function point(a: number, r: number, y: number, x = 0): Vec3 {
  return [r * Math.sin(a) + x * Math.cos(a), y, r * Math.cos(a) - x * Math.sin(a)];
}

type Course = readonly [radius: number, height: number, finish?: MaterialName, shade?: number];

function profile(out: Builder, n: number, start: [number, number], courses: readonly Course[]): void {
  let foot = start;
  for (const [r, y, finish = silver, shade = 1] of courses) {
    out.turned(finish, [foot, [r, y]], 0, 0, n, () => shade);
    foot = [r, y];
  }
}

function hoop(out: Builder, m: MaterialName, r: number, y: number, size: number, n: number): void {
  for (let i = 0; i < n; i++) {
    out.stick(m, point(circle * i / n, r, y), point(circle * (i + 1) / n, r, y), size);
  }
}

// Three adjacent rows of lift windows interrupt the round concrete wall.
function opening(out: Builder, a: number, y: number, top: number): void {
  const depth = 5.56;
  const half = circle / 48;
  const width = 2 * depth * Math.tan(half);
  const h = top - y;
  const tangent = point(a, 0, 0, 1);
  out.pane(lift, point(a, depth, y, -width / 2), point(a, 0, 0, width), [0, h, 0]);
  for (const s of [-1, 1]) {
    const b = a + s * half;
    const inner = depth / Math.cos(half);
    const low = s < 0 ? y : top;
    const high = s < 0 ? top : y;
    out.quad(reveal, point(b, inner, low), point(b, inner, high), point(b, 6, high), point(b, 6, low), 0.81);
    const x = s * (width / 2 - 0.045);
    out.stick(frame, point(a, depth + 0.04, y, x), point(a, depth + 0.04, top, x), 0.09, 0.1, tangent);
    out.pane(glass, point(a, depth + 0.012, y, x - 0.085), point(a, 0, 0, 0.08), [0, h, 0], 0.83);
  }
  for (let j = -2; j < 2; j++) {
    const b = a + j * circle / 96;
    const c = b + circle / 96;
    const back = (angle: number, v: number) => point(angle, depth / Math.cos(angle - a), v);
    out.quad(concrete, point(b, 6, y), point(c, 6, y), back(c, y), back(b, y), 0.88);
    out.quad(reveal, back(b, top), back(c, top), point(c, 6, top), point(b, 6, top), 0.67);
  }
  for (const v of [y + 0.06, top - 0.06, top - h * 0.27]) {
    out.stick(frame, point(a, depth + 0.05, v, -width / 2), point(a, depth + 0.05, v, width / 2), 0.09, 0.075, up);
  }
  out.stick(edge, point(a, 5.93, top - 0.07, -0.74), point(a, 5.93, top - 0.07, 0.74), 0.1, 0.12, up);
}

function shaft(out: Builder, full: boolean): void {
  const row = (first: number, last: number, y: number, r: number) =>
    Array.from({ length: last - first + 1 }, (_, j) => point(axis + (first + j) * circle / 96, r, y));
  if (full) {
    for (const [first, last] of [[-22, -14], [-10, -2], [2, 70]] as const) {
      const rows: Vec3[][] = [row(first, last, 0, 6)];
      for (let y = 0.6; y < 155; y += 4) {
        rows.push(row(first, last, y - 0.04, 6), row(first, last, y, 5.982), row(first, last, y + 0.04, 6));
      }
      rows.push(row(first, last, 155, 6));
      out.skin(concrete, rows, {
        closed: false,
        shade: (i, j) => i % 3 === 2 ? 0.78 : 0.99 + 0.01 * Math.cos((j + first) * 1.3 + Math.floor(i / 3) * 5),
      });
    }
  } else {
    out.turned(concrete, [[6, 0], [6, 155]], 0, 0, 16);
  }
  for (const k of [-24, -12, 0]) {
    const a = axis + k * circle / 96;
    let sill = 0;
    for (let i = 0; i < 20; i++) {
      const y = 1.45 + 8 * i;
      const top = Math.min(y + 6.3, 155);
      if (full) {
        out.skin(concrete, [row(k - 2, k + 2, sill, 6), row(k - 2, k + 2, y, 6)], { closed: false });
        opening(out, a, y, top);
      } else {
        out.pane(lift, point(a, 6.015, y, -0.78), point(a, 0, 0, 1.56), [0, top - y, 0]);
      }
      sill = top;
    }
  }
  // The eight fins die into the shaft at the foot and fan out again under the drum.
  for (let i = 0; i < 8; i++) {
    const a = axis + (i + 0.5) * circle / 8;
    for (const [y, top, r, end, w, width] of [[0, 24, 9.65, 6, 1.85, 0.34], [136.8, 156.6, 6, 8.93, 0.32, 0.54]] as const) {
      const face = (s: number, back: boolean, upper: boolean) =>
        point(a, back ? 5.82 : upper ? end : r, upper ? top : y, s * (upper ? width : w) / 2);
      const l = face(-1, false, false);
      const b = face(1, false, false);
      const c = face(1, false, true);
      const d = face(-1, false, true);
      out.quad(concrete, l, b, c, d);
      out.quad(concrete, face(-1, true, false), l, d, face(-1, true, true), 0.91);
      out.quad(concrete, b, face(1, true, false), face(1, true, true), c, 0.91);
      if (full && y > 0) {
        out.stick(edge, point(a, 6.08, 137.6), point(a, 8.92, 156.55), 0.22, 0.095, point(a, 1, 0));
        out.stick(steel, point(a, 6, 153.7), point(a, 8.64, 155.25), 0.28, 0.23, up);
      }
    }
  }
}

// Folded seams break the silver cladding into shallow courses.
function panels(out: Builder, y: number, top: number, r: number, end: number, count: number, m: MaterialName = silver): void {
  const rows: Vec3[][] = [];
  const ring = (v: number, inset: number) => {
    const radius = r + (end - r) * (v - y) / (top - y) - inset;
    return Array.from({ length: 96 }, (_, i) => point(i * circle / 96, radius, v));
  };
  rows.push(ring(y, 0));
  for (let k = 1; k < count; k++) {
    const v = y + k * (top - y) / count;
    rows.push(ring(v - 0.035, 0), ring(v, 0.025), ring(v + 0.035, 0));
  }
  rows.push(ring(top, 0));
  out.skin(m, rows, { shade: (j, i) => j % 3 === 2 ? 0.71 : 0.975 + 0.025 * Math.sin(i * 3.7 + Math.floor(j / 3)) });
  for (let i = 0; i < 48; i++) {
    const a = i * circle / 48;
    out.pane(m, point(a, r + 0.007, y, -0.015), point(a, 0, 0, 0.03), point(a, end - r, top - y), 0.77);
  }
}

function glazing(out: Builder, y: number, top: number, r: number, end: number, bays: number, width: number): void {
  const step = circle / bays;
  for (let i = 0; i < bays; i++) {
    const a = i * step;
    const b = a + step;
    const shade = 0.87 + 0.11 * Math.sin(13 * i + y) + 0.08 * Math.cos(5 * a);
    out.quad(glass, point(a, r, y), point(b, r, y), point(b, end, top), point(a, end, top), shade);
    out.stick(width > 0.2 ? edge : steel, point(a, r, y), point(a, end, top), width, width * 1.3, point(a, 1, 0));
    if (width > 0.2) {
      out.rib(frame, point(a + step / 2, r * Math.cos(step / 2), y),
        point(a + step / 2, end * Math.cos(step / 2), top), 0.075, 0.07, point(a + step / 2, 1, 0));
    }
    for (const t of [0.035, 0.925]) {
      const v = y + t * (top - y);
      const radius = r + t * (end - r);
      out.stick(frame, point(a, radius, v), point(b, radius, v), 0.075, 0.085, up);
    }
  }
}

function railing(out: Builder, r: number, y: number, h: number, n: number): void {
  for (let i = 0; i < n; i++) {
    const a = i * circle / n;
    out.stick(steel, point(a, r, y), point(a, r, y + h), 0.065);
  }
  hoop(out, steel, r, y + h * 0.5, 0.045, n);
  hoop(out, edge, r, y + h, 0.065, n);
}

function gallery(out: Builder, y: number, r: number, end: number, n: number): void {
  profile(out, 96, [end - 0.36, y], [
    [end, y, steel, 0.73], [end, y + 0.39, edge], [end - 0.36, y + 0.39],
    [end - 0.36, y, frame],
  ]);
  for (let i = 0; i < n; i++) {
    const a = circle * i / n;
    out.stick(silver, point(a, r, y + 0.12), point(a, end - 0.17, y + 0.12), 0.19, 0.34, up);
    out.stick(steel, point(a, r, y - 0.45), point(a, r + 1.1, y + 0.1), 0.11, 0.15, up);
    out.stick(edge, point(a, r, y + 0.32), point(a, end - 0.2, y + 0.32), 0.3, 0.08, up);
  }
  hoop(out, steel, r + 0.86, y + 0.26, 0.14, n * 2);
}

function dishes(out: Builder): void {
  for (const [angle, y, size] of [[30, 204.25, 0.96], [35, 202, 0.68], [60, 202.8, 0.7], [74, 201, 0.9],
    [159, 204, 0.8], [171, 201.6, 0.64], [235, 201.1, 0.7], [270, 203.9, 0.73]] as const) {
    const a = angle * circle / 360;
    const r = y > 203 ? 8.9 : 11.35;
    out.stick(frame, point(a, r - 2, y), point(a, r, y), 0.24);
    out.stick(steel, point(a, r - 1, y > 203 ? 202.8 : 200), point(a, r - 0.25, y), 0.14);
    const rim = (t: number, offset: number) => Array.from({ length: 24 }, (_, i) => {
      const b = i * circle / 24;
      return point(a, r + offset * size, y + t * size * Math.sin(b), t * size * Math.cos(b));
    });
    out.skin(steel, [rim(0.08, -0.37), rim(0.75, -0.22), rim(1, 0), rim(1, 0.17)]);
    out.skin(edge, [rim(1, 0.17), rim(0.7, 0.09), rim(0.04, 0.055)]);
    out.stick(silver, point(a, r - 0.4, y), point(a, r + 0.12, y), 0.16);
  }
}

function decks(out: Builder): void {
  profile(out, 96, [6, 155], [
    [8.52, 155, steel, 0.64], [8.69, 155.16, edge], [8.69, 155.4], [8.39, 155.46, frame],
    [8.39, 156.32, frame], [8.96, 156.42, steel], [8.96, 156.7, edge],
  ]);
  panels(out, 156.7, 163.15, 8.96, 9.68, 4);
  profile(out, 96, [9.68, 163.15], [[9.73, 163.79, steel]]);
  panels(out, 163.79, 166.65, 9.73, 9.89, 2);
  profile(out, 96, [9.89, 166.65], [[9.92, 167.27, steel]]);
  panels(out, 167.27, 170.4, 9.92, 10.03, 2);
  panels(out, 170.4, 178.48, 10.03, 10.16, 5, belt);
  panels(out, 178.48, 181.76, 10.16, 10.18, 2);
  profile(out, 96, [10.18, 181.76], [[10.28, 182.16, edge], [10.28, 182.35, steel]]);
  glazing(out, 182.35, 185.72, 10.28, 11.43, 16, 0.34);
  profile(out, 96, [11.43, 185.72], [
    [11.83, 185.72, steel], [11.93, 186, edge], [11.93, 186.2], [12, 186.24, frame],
  ]);
  glazing(out, 186.24, 189.08, 12, 12.9, 48, 0.105);
  profile(out, 96, [12.9, 189.08], [
    [13.32, 189.08, frame], [13.32, 189.36], [14.66, 189.78, steel, 0.77],
    [14.82, 189.78, edge], [14.82, 190.1, edge],
  ]);
  gallery(out, 189.34, 13.1, 16.45, 48);
  glazing(out, 190.1, 194.55, 14.82, 16.05, 96, 0.085);
  profile(out, 96, [16.05, 194.55], [
    [16.37, 194.64, edge], [16.37, 195.02], [15.58, 195.17, frame], [15.58, 196.35, frame],
    [16.25, 196.35, steel, 0.72], [16.25, 196.62, edge],
  ]);
  gallery(out, 194.85, 15.55, 19.9, 32);
  glazing(out, 196.62, 198.4, 16.14, 15.84, 72, 0.115);
  profile(out, 96, [15.84, 198.4], [
    [16.13, 198.45, edge], [16.13, 198.68], [13.18, 199.92, steel], [13.18, 200, edge],
    [9.52, 200, steel], [9.52, 202.03, frame, 0.72], [10.52, 202.22, steel],
    [10.52, 202.65, edge], [8.09, 202.8], [8.09, 204.3], [7.85, 204.3, frame],
    [7.85, 205.12, frame], [8.59, 205.22, steel], [8.59, 205.61, edge],
  ]);
  railing(out, 12.83, 199.98, 1.05, 48);
  railing(out, 10.2, 202.64, 0.87, 40);
  for (let i = 0; i < 32; i++) {
    const a = circle * i / 32;
    out.stick(steel, point(a, 9.98, 200), point(a, 9.98, 202.26), 0.15);
    out.stick(silver, point(a, 8.08, 204.24), point(a, 8.43, 205.35), 0.11);
    out.stick(steel, point(a, 16.08, 198.68), point(a, 13.15, 199.94), 0.085);
  }
  dishes(out);
  const jump = -circle * 0.238;
  for (const side of [-1, 1]) {
    const x = side * 0.81;
    out.stick(steel, point(jump, 12.3, 200, x), point(jump, 20.28, 200, x), 0.17, 0.25, up);
    out.stick(frame, point(jump, 8.35, 205.5, x), point(jump, 20.18, 200, x), 0.052);
    out.stick(silver, point(jump, 15.9, 198.55, x), point(jump, 18.7, 200, x), 0.13);
  }
  out.block(steel, point(jump, 12.65, 200, -0.85), point(jump, 0, 0, 1.7), [0, 0.12, 0], point(jump, 7.68, 0));
  panels(out, 205.61, 212.48, 8.59, 7.68, 4);
  profile(out, 96, [7.68, 212.48], [[7.56, 213.4, steel]]);
  panels(out, 213.4, 218.96, 7.56, 6.66, 3);
  profile(out, 96, [6.66, 218.96], [
    [6.72, 219.41, frame], [8.45, 219.78, steel, 0.78], [8.55, 219.93, edge],
    [8.55, 220.13], [7.47, 220.13, frame],
  ]);
  glazing(out, 220.13, 223.5, 7.47, 8.71, 48, 0.105);
  profile(out, 96, [8.71, 223.5], [
    [10.16, 223.74, steel], [10.34, 224.02], [10.34, 224.34, edge],
    [9.48, 224.76], [5.46, 224.76, steel],
  ]);
  panels(out, 224.76, 235.12, 5.46, 3.92, 6);
  profile(out, 96, [3.92, 235.12], [
    [3.92, 235.51, frame], [5.87, 236.38, steel], [5.87, 236.78, edge],
    [5.19, 237], [1.96, 237, steel],
  ]);
  for (let i = 0; i < 24; i++) {
    const a = i * circle / 24;
    out.stick(edge, point(a, 6.69, 219.1), point(a, 8.39, 219.84), 0.13);
    out.stick(steel, point(a, 4, 235.46), point(a, 5.78, 236.45), 0.09);
    if (i % 3 === 0) out.tube(steel, point(a, 9.12, 224.74), point(a, 9.12, 226.38 + i % 2), 0.091);
  }
  railing(out, 5.04, 236.96, 0.79, 24);
}

function aerials(out: Builder): void {
  for (const [base, r, radius, n] of [[272, 1.12, 3.13, 24], [290, 0.64, 2.18, 18], [305, 0.38, 1.49, 12]] as const) {
    railing(out, radius - 0.12, base, 1.04, n);
    for (let i = 0; i < n; i++) {
      const a = circle * i / n;
      out.stick(steel, point(a, r, base - 1.21), point(a, radius - 0.19, base - 0.29), 0.1, 0.13, up);
      if (i % 3 === 0) out.tube(edge, point(a, radius - 0.12, base), point(a, radius - 0.12, base + 3.3), 0.086);
    }
  }
  // Banks of short horizontal aerials surround the first mast section.
  for (let j = 0; j < 8; j++) {
    const a = circle * j / 8;
    out.tube(steel, point(a, 2.18, 248.5), point(a, 2.18, 271.87), 0.11);
    for (let i = 0; i < 9; i++) {
      const y = 249.9 + 2.52 * i;
      out.stick(frame, point(a, 1.6, y), point(a, 2.76, y), 0.09);
      for (const side of [-1, 1]) {
        const x = side * 0.43;
        out.stick(silver, point(a, 2.16, y - 0.87, x), point(a, 2.16, y + 0.87, x), 0.077);
        out.tube(edge, point(a, 2.76, y - 0.63, x), point(a, 2.76, y + 0.63, x), 0.073);
        for (const dy of [-0.63, 0.63]) {
          out.tube(steel, point(a, 2.16, y + dy, x), point(a, 2.76, y + dy, x), 0.07);
        }
      }
      for (const r of [2.16, 2.76]) out.stick(silver, point(a, r, y, -0.48), point(a, r, y, 0.48), 0.08);
    }
    for (let i = 0; i < 3; i++) {
      const v = 272.88 + 1.39 * i;
      out.stick(steel, point(a, 0.88, v), point(a, 3.58, v), 0.088);
      out.stick(silver, point(a, 3.54, v, -0.75), point(a, 3.54, v, 0.75), 0.069);
    }
  }
  for (const [bottom, top, r, reach] of [[296, 303.6, 0.62, 2.05], [313, 325.5, 0.3, 1.79]] as const) {
    for (let j = 0; j < 4; j++) {
      const a = j * circle / 4;
      for (let k = 0; k <= 4; k++) {
        const y = bottom + (top - bottom) * k / 4;
        out.tube(steel, point(a, r - 0.08, y), point(a, reach, y), 0.065);
      }
      out.tube(edge, point(a, reach, bottom - 0.25), point(a, reach, top + 0.25), 0.102);
    }
  }
  const ladder = 1.27;
  for (const s of [-1, 1]) {
    out.stick(steel, point(ladder, 2.55, 237, s * 0.35), point(ladder, 2.55, 249.5, s * 0.35), 0.07);
  }
  for (let i = 0; i < 36; i++) {
    const y = 237.18 + i * 0.35;
    out.stick(steel, point(ladder, 2.55, y, -0.35), point(ladder, 2.55, y, 0.35), 0.055);
    if (i % 5 === 0) out.stick(frame, point(ladder, 1.8, y), point(ladder, 2.55, y), 0.09);
  }
  for (const [r, y, count, pitch] of [[1.96, 237.6, 5, 2.38], [1.8, 250, 8, 2.85], [0.96, 274, 6, 2.8], [0.64, 292, 5, 2.7], [0.38, 307, 8, 2.5]] as const) {
    for (let i = 0; i < count; i++) {
      const v = y + pitch * i;
      profile(out, 32, [r, v], [[r + 0.064, v, frame], [r + 0.064, v + 0.106, steel], [r, v + 0.106, edge]]);
    }
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  shaft(out, full);
  if (full) {
    decks(out);
    aerials(out);
    profile(out, 32, [1.96, 237], [
      [1.96, 248.67], [1.8, 249.08, steel], [1.8, 271.47], [3.13, 271.69, steel],
      [3.13, 272, edge], [1.12, 272, steel], [1.12, 273.6, beacon], [0.96, 273.6],
      [0.96, 289.36], [2.18, 289.69, steel], [2.18, 290, edge], [0.64, 290, steel],
      [0.64, 304.47], [1.49, 304.74, steel], [1.49, 305, edge], [0.38, 305, steel],
      [0.38, 324.74], [0.19, 326.45, steel], [0.19, 327.68], [0.15, 327.68, beacon], [0.15, 328, beacon],
    ]);
  } else {
    profile(out, 16, [6, 155], [
      [8.9, 155, steel], [10.04, 170.4], [10.16, 178.48, belt], [10.28, 182.35],
      [11.46, 185.72, glass], [12, 186, edge], [13, 189.08, glass], [16.45, 189.45, steel],
      [16.45, 190, edge], [14.82, 190], [16.1, 194.55, glass], [19.9, 194.85, steel],
      [19.9, 195.53, edge], [16.13, 195.53], [16.13, 198.68, frame], [10.52, 200.1],
      [10.52, 202.65, frame], [8.59, 203], [8.59, 205.61, steel], [6.66, 219.41],
      [8.55, 220, steel], [7.47, 220.13], [8.71, 223.5, glass], [10.34, 224.02, steel],
      [10.34, 224.76, edge], [5.46, 224.76], [3.92, 235.51], [5.87, 236.38, steel],
      [5.87, 237], [1.96, 237, steel],
    ]);
    profile(out, 8, [1.96, 237], [
      [1.96, 249], [2.25, 271.4, steel], [3.13, 272], [1.05, 272, steel], [1.05, 289.4],
      [2.18, 290, steel], [0.75, 290], [0.75, 304.5, steel], [1.49, 305], [0.5, 305],
      [0.37, 327.55, steel], [0.37, 328, beacon],
    ]);
  }
  const n = full ? 32 : 8;
  const r = full ? 0.15 : 0.37;
  for (let i = 0; i < n; i++) {
    out.tri(beacon, [0, 328, 0], point(i * circle / n, r, 328), point((i + 1) * circle / n, r, 328));
  }
  return out.done();
}

export const skyTowerAuckland: Landmark = {
  id: "sky-tower-auckland",
  name: { en: "Sky Tower", ja: "スカイタワー" },
  place: { en: "Auckland, New Zealand", ja: "ニュージーランド・オークランド" },
  year: 1997,
  status: "real",
  height: 328,
  heights: { architectural: 328, roof: 237, floor: 222 },
  heightSource: { en: "English Wikipedia: 328 m", ja: "ウィキペディア英語版：328m" },
  at: { lon: 174.76231, lat: -36.84847 },
  turn: 19,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Antilived (CC BY-SA 3.0), Paora (CC BY-SA 4.0), August Dominus (CC0), Jorge Royan (CC BY-SA 3.0), Marco Klapper (CC BY 2.0), Civil10 (CC BY-SA 4.0), 111 Emergency from New Zealand (CC BY 2.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのAntilived（CC BY-SA 3.0）、Paora（CC BY-SA 4.0）、August Dominus（CC0）、Jorge Royan（CC BY-SA 3.0）、Marco Klapper（CC BY 2.0）、Civil10（CC BY-SA 4.0）、111 Emergency from New Zealand（CC BY 2.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "We followed the rows of lift windows, the rings around the observation decks and the steps in the mast in the photographs.",
      ja: "写真を見ながら、縦に並ぶエレベーターの窓、展望台を囲む輪、上に行くほど細くなるアンテナの形をなぞりました。",
    },
  },
  tags: ["tower", "observation", "auckland", "new-zealand"],
  setting: { surroundings: "city", light: "flood", lamp: "#d8b3ff" },
  build,
};
