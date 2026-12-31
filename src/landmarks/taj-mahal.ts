import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import { archHead, archWall } from "../parts/arch.ts";
import { column } from "../parts/column.ts";
import { curve, dome, type Profile } from "../parts/dome.ts";
import { ring } from "../parts/plan.ts";
import type { Detail, Landmark } from "../types.ts";
import { sub } from "../vec.ts";

const marble = "tajMarble";
const shade = "tajShade";
const ink = "tajInlay";
const bronze = "tajBronze";
const tau = 2 * Math.PI;
const sides = [-1, 1];
type Wall = (u: number, y: number, proud?: number) => Vec3;
type Point = readonly [number, number];

function wall(x: number, z: number, angle: number): Wall {
  const c = Math.cos(angle), s = Math.sin(angle);
  return (u, y, d = 0) => [x + u * c + d * s, y, z - u * s + d * c];
}

function panel(out: Builder, f: Wall, m: MaterialName, l: number, r: number, b: number, t: number, d: number, light = 1): void {
  const a = f(l, b, d);
  out.pane(m, a, sub(f(r, b, d), a), [0, t - b, 0], light);
}

function ledge(out: Builder, f: Wall, l: number, r: number, b: number, t: number, back: number, front: number, light = 1): void {
  const a = f(l, b, back);
  out.block(marble, a, sub(f(r, b, back), a), [0, t - b, 0], sub(f(l, b, front), a), light);
}

function frame(out: Builder, f: Wall, x: number, w: number, b: number, t: number, d: number, line: number, m: MaterialName = ink): void {
  const l = x - w / 2, r = x + w / 2;
  panel(out, f, m, l, l + line, b, t, d);
  panel(out, f, m, r - line, r, b, t, d);
  panel(out, f, m, l + line, r - line, t - line, t, d);
  panel(out, f, m, l + line, r - line, b, b + line, d);
}

function stroke(out: Builder, f: Wall, a: Point, b: Point, width: number, d: number, m: MaterialName = ink, light = 1): void {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const k = width / (2 * Math.hypot(dx, dy));
  const p = f(a[0] + dy * k, a[1] - dx * k, d);
  out.pane(m, p, sub(f(b[0] + dy * k, b[1] - dx * k, d), p), sub(f(a[0] - dy * k, a[1] + dx * k, d), p), light);
}

function diamond(out: Builder, f: Wall, x: number, y: number, w: number, h: number, d: number, m: MaterialName = ink): void {
  out.quad(m, f(x, y - h, d), f(x + w, y, d), f(x, y + h, d), f(x - w, y, d));
}

function pointed(out: Builder, f: Wall, m: MaterialName, x: number, w: number, sill: number, spring: number, apex: number, d: number, light: number, steps = 3): void {
  panel(out, f, m, x - w / 2, x + w / 2, sill, spring, d, light);
  const head = archHead("keel", w, apex - spring, steps);
  const foot = f(x, spring, d);
  for (let i = 1; i < head.length; i++) {
    const [u, y] = head[i - 1]!, [v, h] = head[i]!;
    out.tri(m, foot, f(x + v, spring + h, d), f(x + u, spring + y, d), light);
  }
}

function edging(out: Builder, f: Wall, w: number, sill: number, spring: number, apex: number, d: number, line: number, m: MaterialName, steps = 8): void {
  const head = archHead("keel", w, apex - spring, steps);
  let last: Point = [-w / 2, sill];
  for (const [x, y] of head) {
    const next: Point = [x, spring + y];
    stroke(out, f, last, next, line, d, m);
    last = next;
  }
  stroke(out, f, last, [w / 2, sill], line, d, m);
}

function plinth(out: Builder, detail: Detail): void {
  out.box(marble, [-47.75, 0, -47.75], [47.75, 6, 47.75]);
  if (detail === "light") return;
  for (let i = 0; i < 4; i++) {
    const a = i * tau / 4, face = wall(0, 0, a);
    const f: Wall = (u, y, d = 0) => face(u, y, 47.75 + d);
    ledge(out, f, -47.75, 47.75, 0, 0.32, -0.12, 0.16, 0.91);
    ledge(out, f, -47.75, 47.75, 5.65, 5.83, -0.12, 0.09, 0.8);
    ledge(out, f, -47.75, 47.75, 5.83, 6.1, -0.45, 0.19);
    for (let j = 0; j < 34; j++) {
      const x = (j - 16.5) * 2.66;
      const bay: Wall = (u, y, d) => f(x + u, y, d);
      ledge(out, bay, -1.36, -1.12, 0.32, 5.65, 0, 0.11);
      frame(out, bay, 0, 2.14, 0.55, 3.62, 0.028, 0.09, shade);
      pointed(out, bay, shade, 0, 1.56, 0.7, 2.28, 3.2, 0.024, 1.04);
      for (const s of sides) {
        diamond(out, bay, s * 0.62, 2.42, 0.2, 0.2, 0.034, marble);
        diamond(out, bay, s * 0.76, 3.18, 0.17, 0.22, 0.04, shade);
        stroke(out, bay, [s * 0.78, 0.7], [s * 0.78, 2.28], 0.06, 0.045);
        stroke(out, bay, [s * 0.78, 2.28], [s * 0.5, 2.62], 0.06, 0.045);
        stroke(out, bay, [s * 0.5, 2.62], [s * 0.44, 2.95], 0.06, 0.045);
        stroke(out, bay, [s * 0.44, 2.95], [0, 3.24], 0.06, 0.045);
      }
      frame(out, bay, 0, 2.14, 3.98, 5.42, 0.028, 0.09, shade);
      frame(out, bay, 0, 1.76, 4.18, 5.22, 0.034, 0.05);
    }
    for (const s of sides) ledge(out, f, s * 45.22 - 0.12, s * 45.22 + 0.12, 0.32, 5.65, 0, 0.11);
    ledge(out, f, -45.3, 45.3, 3.72, 3.88, 0, 0.09, 0.95);
    ledge(out, f, -44, 44, 6.09, 6.23, -0.38, 0.01);
    ledge(out, f, -44, 44, 6.68, 6.86, -0.38, 0.01);
    for (let j = 0; j < 44; j++) {
      const x = 2 * j - 43;
      ledge(out, f, x - 0.1, x + 0.1, 6.2, 6.9, -0.41, 0.04);
      ledge(out, f, x - 1, x + 1, 6.39, 6.51, -0.26, -0.1, 0.92);
    }
  }
}

// The two sprays in the triangular spaces between the arch and its square frame.
function vines(out: Builder, f: Wall, half: number, spring: number, rise: number, large: boolean): void {
  const stem: Point[] = [[0.02, 1.08], [0.16, 1.13], [0.29, 1.06], [0.4, 0.97], [0.52, 0.94],
    [0.66, 0.92], [0.76, 0.86], [0.83, 0.74], [0.91, 0.65], [0.97, 0.53], [1, 0.32]];
  const curls = [
    [1, 0.13, 1.07, 1], [2, 0.34, 1.11, -1], [3, 0.32, 0.97, -1],
    [4, 0.51, 1.06, -1], [5, 0.61, 0.84, -1], [5, 0.71, 1.04, 1],
    [6, 0.87, 0.87, 1], [7, 0.77, 0.75, -1], [8, 0.95, 0.7, 1],
    [9, 0.93, 0.54, -1], [11, 0.91, 1.08, -1],
  ] as const;
  const shoots: Point[] = [...stem, [0.82, 1.02]];
  for (const s of sides) {
    const at = (x: number, y: number): Point => [s * x * half, spring + y * rise];
    const twig = (p: Point, q: Point, width: number): void => {
      stroke(out, f, p, q, width, 0.048, ink, large ? 0.42 : 0.7);
    };
    const line = large ? 0.14 : 0.055;
    for (let i = 1; i < stem.length; i++) twig(at(...stem[i - 1]!), at(...stem[i]!), line);
    twig(at(...stem[6]!), at(...shoots[11]!), line);
    for (const [index, cx, cy, sign] of curls) {
      const [u, v] = shoots[index]!;
      const start = Math.atan2(v - cy, u - cx), r = Math.hypot(u - cx, v - cy);
      const n = large ? 13 : 8;
      let last = at(u, v);
      for (let k = 1; k <= n; k++) {
        const a = start + sign * 6.6 * k / n, size = r * (1 - 0.8 * k / n);
        const next = at(cx + size * Math.cos(a), cy + size * Math.sin(a));
        twig(last, next, line);
        last = next;
      }
      diamond(out, f, last[0], last[1], line * 1.17, line * 1.6, 0.066);
    }
    for (const [u, v] of [[0.055, 1.14], [0.24, 1.1], [0.43, 0.97], [0.64, 1.14], [0.82, 1.02], [0.89, 0.68], [0.99, 0.43]] as const) {
      const [x, y] = at(u, v);
      diamond(out, f, x, y, half * 0.029, rise * 0.056, 0.069);
      diamond(out, f, x, y, half * 0.047, rise * 0.023, 0.071);
      diamond(out, f, x, y, half * 0.011, rise * 0.014, 0.074, marble);
    }
  }
}

function screen(out: Builder, f: Wall, base: number, top: number, depth: number, w: number, door = false): void {
  const big = w >= 4, rise = big ? 1.82 : 0.6, spring = top - rise;
  pointed(out, f, ink, 0, w, base, spring, top, depth, 0.76, 5);
  edging(out, f, w + 0.14, base, spring, top + 0.09, depth + 0.02, 0.13, marble, 5);
  const count = big ? 10 : 5;
  const head = archHead("keel", w, rise, 5);
  const edge = (value: number, axis: 0 | 1): number => {
    const i = head.findIndex(p => p[axis] >= value);
    const a = head[i - 1]!, b = head[i]!;
    const t = (value - a[axis]) / (b[axis] - a[axis]);
    return axis === 0 ? a[1] + t * (b[1] - a[1]) : -a[0] - t * (b[0] - a[0]);
  };
  for (let i = 1; i < count; i++) {
    const x = (i / count - 0.5) * w;
    const h = spring + edge(-Math.abs(x), 0);
    const line = big ? (i === 3 || i === 7 ? 0.14 : 0.085) : 0.055;
    panel(out, f, marble, x - line / 2, x + line / 2, base, h, depth + 0.04);
  }
  for (let y = base + 0.4; y < top - 0.18; y += 0.4) {
    const r = y <= spring ? w / 2 : edge(y - spring, 1);
    const line = big ? 0.047 : 0.03;
    panel(out, f, marble, -r, r, y - line, y + line, depth + 0.054);
  }
  if (door) {
    panel(out, f, ink, -0.72, 0.72, base, base + 2.75, depth + 0.07, 0.46);
    frame(out, f, 0, 1.58, base, base + 2.88, depth + 0.085, 0.09, marble);
  }
}

function vault(out: Builder, f: Wall, sill: number, spring: number, width: number, rise: number, rear: number, depth: number): void {
  const rows = depth > 2 ? 5 : 3;
  const backRise = rise * rear / width;
  pointed(out, f, marble, 0, rear, sill, spring, spring + backRise, -depth, 1.12, 8);
  const head = archHead("keel", width, rise, 8);
  const at = ([x, y]: Point, t: number, inset = 0): Vec3 => {
    const scale = 1 - t * (1 - rear / width) - inset;
    return f(x * scale, spring + y * scale, -depth * t);
  };
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < head.length - 1; i++) {
      const p = head[i]!, q = head[i + 1]!;
      const a = at(p, j / rows), b = at(p, (j + 1) / rows);
      const c = at(q, (j + 1) / rows), d = at(q, j / rows);
      const mid = at([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], (j + 0.5) / rows, (i + j) % 2 ? 0.028 : 0.016);
      out.tri(marble, a, b, mid, 1.04);
      out.tri(marble, b, c, mid, 1.12);
      out.tri(marble, c, d, mid, 1.08);
      out.tri(marble, d, a, mid, 1.0);
    }
  }
}

function niche(out: Builder, f: Wall, span: number, width: number, high: boolean, detail: Detail): void {
  const sill = high ? 16.4 : 6.5, apex = high ? 24.5 : 14, rise = width * 0.49;
  const spring = apex - rise, foot = high ? 15.3 : 6;
  if (detail === "light") {
    pointed(out, f, marble, 0, width, sill, spring, apex, 0.15, 0.86);
    panel(out, f, ink, -0.78, 0.78, sill, sill + 2.32, 0.18, 0.76);
    return;
  }
  archWall(out, marble, f(-span / 2, foot), f(span / 2, foot), {
    kind: "keel", width, sill: sill - foot, spring: spring - foot, rise, top: (high ? 27.2 : 15.3) - foot,
    depth: 0,
  }, detail);
  const depth = 0.85, rear = width - 0.45;
  vault(out, f, sill, spring, width, rise, rear, depth);
  out.quad(marble, f(-width / 2, sill), f(width / 2, sill), f(rear / 2, sill, -depth), f(-rear / 2, sill, -depth), 1.05);
  edging(out, f, width + 0.14, sill, spring, apex + 0.075, 0.025, 0.13, shade);
  edging(out, f, width + 0.36, sill, spring, apex + 0.21, 0.039, 0.046, ink);
  frame(out, f, 0, width + 0.72, sill - 0.14, apex + 0.74, 0.024, 0.092);
  frame(out, f, 0, width + 1.68, sill - 0.36, apex + 1.04, 0.022, 0.12, shade);
  frame(out, f, 0, width + 1.94, sill - 0.44, apex + 1.17, 0.032, 0.074);
  vines(out, f, width / 2, spring, rise, false);
  screen(out, f, sill + 0.06, sill + 2.79, -depth + 0.04, 1.56);
  frame(out, f, 0, 2.23, sill + 0.02, sill + 3.14, -depth + 0.03, 0.09);
  frame(out, f, 0, 2.04, sill + 0.03, sill + 3.04, -depth + 0.05, 0.1, marble);
  ledge(out, f, -rear / 2, rear / 2, sill + 3.2, sill + 3.34, -depth, -depth + 0.14, 0.91);
  for (const s of sides) {
    const l = s < 0 ? -width / 2 : rear / 2, r = s < 0 ? -rear / 2 : width / 2;
    const a = s < 0 ? 0 : -depth, b = s < 0 ? -depth : 0;
    out.quad(marble, f(l, sill, a), f(r, sill, b), f(r, spring, b), f(l, spring, a), 1.08);
    frame(out, f, s * (rear / 4 + 0.56), rear / 2 - 1.32, sill + 0.18, sill + 2.93, -depth + 0.03, 0.075, marble);
    pointed(out, f, marble, s * 0.72, 1.23, sill + 3.5, spring, apex - 1.38, -depth + 0.03, 0.86);
  }
  ledge(out, f, -width / 2 - 0.32, width / 2 + 0.32, sill - 0.16, sill, -0.11, 0.13);
}

// The broad inlaid border follows three sides of the great portal.
function border(out: Builder, f: Wall): void {
  for (const s of sides) {
    panel(out, f, marble, s * 8.86 - 0.7, s * 8.86 + 0.7, 8.1, 29.05, 0.015, 0.95);
    for (const [x, top] of [[8.16, 29.05], [9.56, 30.45]] as const) {
      panel(out, f, "tajScript", s * x - 0.04, s * x + 0.04, 8.1, top, 0.038);
    }
    frame(out, f, s * 9, 3.22, 6.28, 7.95, 0.03, 0.09, shade);
  }
  panel(out, f, marble, -9.56, 9.56, 29.05, 30.45, 0.022, 0.96);
  panel(out, f, ink, -8.2, 8.2, 29.01, 29.09, 0.045);
  panel(out, f, ink, -9.6, 9.6, 30.41, 30.49, 0.045);
  for (const s of sides) {
    panel(out, f, ink, 9.87 * s - 0.022, 9.87 * s + 0.022, 8.02, 30.8, 0.03);
    ledge(out, f, 7.44 * s - 0.09, 7.44 * s + 0.09, 6, 28.35, -0.06, 0.15);
  }
  panel(out, f, ink, -9.89, 9.89, 30.76, 30.8, 0.03);
  ledge(out, f, -7.53, 7.53, 28.28, 28.45, -0.06, 0.15);
  for (const run of [-1, 0, 1]) {
    const count = run === 0 ? 85 : 94;
    const at = (i: number, v: number): Point => run === 0 ? [-9.51 + 19.02 * i / count, 29.75 + v] : [run * (8.86 + v), 8.13 + 20.92 * i / count];
    for (let i = 0; i < count; i++) {
      for (let row = -1; row <= 1; row++) {
        const phase = i * 2.39 + row * 4.1;
        const y = row * 0.41, tilt = 0.42 * Math.sin(phase);
        const h = 0.2 + 0.086 * Math.cos(phase * 1.7);
        stroke(out, f, at(i + 0.5 - tilt, y - h), at(i + 0.5 + tilt, y + h * 0.91), 0.05, 0.055, "tajScript");
        if ((i + row) % 2 === 0) {
          stroke(out, f, at(i, y + 0.05), at(i + 1.15, y - h * 0.6), 0.055, 0.063, "tajScript", 0.86);
        }
      }
    }
  }
}

function portal(out: Builder, f: Wall, detail: Detail): void {
  if (detail === "light") {
    ledge(out, f, -11.2, 11.2, 6, 33.7, -2.2, 0);
    pointed(out, f, marble, 0, 13.2, 6, 20, 26.1, 0.15, 0.86, 4);
    pointed(out, f, ink, 0, 4, 6, 9.68, 11.5, 0.18, 0.76, 2);
    pointed(out, f, ink, 0, 5, 17, 20.18, 22, 0.18, 0.76, 2);
    return;
  }
  archWall(out, marble, f(-11.2, 6), f(11.2, 6), {
    kind: "keel", width: 13.2, spring: 14, rise: 6.1, top: 26.5, depth: 0,
  }, detail);
  ledge(out, f, -11.2, 11.2, 27.99, 32.5, -2.15, -0.015);
  for (const s of sides) {
    const x = 11.2 * s;
    const l = s < 0 ? -0.6 : 0, r = s < 0 ? 0 : -0.6;
    out.quad(marble, f(x, 6, l), f(x, 6, r), f(x, 28, r), f(x, 28, l));
  }
  const depth = 2, rear = 11.8, splay = (13.2 - rear) / 2, length = Math.hypot(splay, depth);
  vault(out, f, 6, 20, 13.2, 6.1, rear, depth);
  for (const s of sides) {
    const cheek: Wall = (u, y, d = 0) => f((13.2 + rear) / 4 * s + (splay * u - depth * s * d) / length, y, -depth / 2 + (depth * s * u + splay * d) / length);
    panel(out, cheek, marble, -length / 2, length / 2, 6, 20, 0, 1.06);
    for (const base of [6.38, 13.36]) {
      frame(out, cheek, 0, 1.7, base, base + 6.1, 0.021, 0.08, marble);
      pointed(out, cheek, marble, 0, 1.42, base + 0.23, base + 4.32, base + 5.68, 0.035, 1.1);
      edging(out, cheek, 1.42, base + 0.23, base + 4.32, base + 5.68, 0.05, 0.05, shade, 3);
    }
    panel(out, cheek, marble, -length / 2, length / 2, 13, 13.2, 0.062, 0.9);
    for (const y of [6.4, 10.8, 16.4]) {
      const x = (y < 15 ? 4.04 : 3.74) * s, w = y < 15 ? 0.9 : 1.42;
      frame(out, f, x, w, y, y + 3.61, -depth + 0.04, 0.09, marble);
      pointed(out, f, marble, x, w - 0.22, y + 0.18, y + 2.51, y + 3.34, -depth + 0.06, 0.86);
    }
  }
  screen(out, f, 6.02, 11.5, -depth + 0.07, 4, true);
  screen(out, f, 17, 22, -depth + 0.07, 5);
  frame(out, f, 0, 7, 6, 15, -depth + 0.03, 0.17, marble);
  frame(out, f, 0, 6.62, 6.02, 14.82, -depth + 0.05, 0.33);
  frame(out, f, 0, 6.44, 6.04, 14.73, -depth + 0.06, 0.15, shade);
  frame(out, f, 0, 5.45, 6.05, 12.23, -depth + 0.04, 0.1);
  frame(out, f, 0, 5.45, 12.46, 14.15, -depth + 0.04, 0.11);
  ledge(out, f, -4.6, 4.6, 15.94, 16.17, -depth, -depth + 0.19, 0.92);
  frame(out, f, 0, 5.96, 16.48, 22.51, -depth + 0.03, 0.14, marble);
  frame(out, f, 0, 5.64, 16.64, 22.36, -depth + 0.05, 0.075);
  edging(out, f, 13.37, 6, 20, 26.21, 0.025, 0.16, shade);
  edging(out, f, 13.64, 6, 20, 26.35, 0.033, 0.065, ink);
  frame(out, f, 0, 13.99, 6.03, 27.57, 0.022, 0.067);
  vines(out, f, 6.6, 20, 6.1, true);
  border(out, f);
}

function parapet(out: Builder, f: Wall, width: number, top: number): void {
  const r = width / 2, y = top - 1.2, n = Math.round(width / 0.86);
  ledge(out, f, -r, r, y - 0.33, y - 0.16, -0.54, 0.16, 0.76);
  ledge(out, f, -r, r, y - 0.16, y + 0.06, -0.6, 0.29);
  ledge(out, f, -r, r, y + 0.06, top - 0.14, -0.55, 0.015, 0.9);
  ledge(out, f, -r, r, top - 0.14, top - 0.075, -0.58, 0.09);
  panel(out, f, ink, -r, r, y + 0.13, y + 0.18, 0.036);
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * width / n - r;
    pointed(out, f, ink, x, 0.61, y + 0.21, y + 0.64, top - 0.18, 0.041, 1, 2);
    pointed(out, f, marble, x, 0.48, y + 0.2, y + 0.62, top - 0.29, 0.054, 1, 2);
    diamond(out, f, x, y + 0.58, 0.096, 0.21, 0.068);
    out.tri(marble, f(x - 0.23, top - 0.09, 0.095), f(x + 0.23, top - 0.09, 0.095), f(x, top, 0.02));
  }
}

function pinnacle(out: Builder, foot: Vec3, top: number, angle: number, detail: Detail): void {
  const [x, , z] = foot;
  if (detail === "light") {
    out.stick(marble, [x, top - 6.2, z], [x, top, z], 0.59);
    return;
  }
  dome(out, marble, [[0.5, 6], [0.5, 7.7], [0.35, 7.91], [0.35, top - 2.52],
    [0.44, top - 2.44], [0.37, top - 2.34], [0.57, top - 1.69], [0.64, top - 1.63],
    [0.61, top - 1.52], [0.38, top - 1.48], [0.41, top - 1.3], [0.32, top - 1.11], [0.11, top - 0.96]], x, z, detail, { segs: 8 });
  dome(out, bronze, [[0.12, top - 0.97], [0.07, top - 0.74], [0.14, top - 0.62], [0.07, top - 0.5], [0.015, top]], x, z, detail, { segs: 6 });
  for (const y of [11.1, 16, 21.1, 26.6]) {
    dome(out, marble, [[0.35, y], [0.43, y + 0.09], [0.43, y + 0.21], [0.35, y + 0.28]], x, z, detail, { segs: 8, shade: () => 0.86 });
  }
  for (let j = -2; j < 2; j++) {
    const a = angle + (j + 0.5) * tau / 8;
    const face = wall(x, z, a);
    for (let y = 8.1; y < top - 2.8; y += 0.67) {
      for (const s of sides) stroke(out, face, [0, y], [0.134 * s, y + 0.14], 0.039, 0.338);
    }
  }
}

function tomb(out: Builder, detail: Detail): void {
  const plan: [number, number][] = [[-21.6, 28.5], [21.6, 28.5], [28.5, 21.6], [28.5, -21.6],
    [21.6, -28.5], [-21.6, -28.5], [-28.5, -21.6], [-28.5, 21.6]];
  const full = detail === "full";
  out.prism(marble, plan, full ? 27.2 : 6, full ? 28 : 28.4);
  for (let i = 0; i < 4; i++) {
    const a = i * tau / 4, face = wall(0, 0, a);
    const front: Wall = (u, y, d = 0) => face(u, y, 29.1 + d);
    portal(out, front, detail);
    if (full) parapet(out, front, 22.4, 33.7);
    for (const s of sides) {
      const bay: Wall = (u, y, d = 0) => face(16.3 * s + u, y, 28.5 + d);
      for (const high of [false, true]) niche(out, bay, 10.2, 5.8, high, detail);
      if (full) {
        panel(out, bay, marble, 5.2 * s - 0.1, 5.2 * s + 0.1, 6, 27.2, 0);
        parapet(out, (u, y, d) => bay(u + s * 0.1, y, d), 10.4, 28.4);
      }
      pinnacle(out, front(11.2 * s, 6), 39, a, detail);
      pinnacle(out, face(21.6 * s, 6, 28.5), 33.5, a, detail);
    }
    const [x, , z] = face(25.05, 6, 25.05);
    const cut = wall(x, z, a + tau / 8);
    for (const high of [false, true]) niche(out, cut, 6.9 * Math.SQRT2, 5, high, detail);
    if (full) parapet(out, cut, 6.9 * Math.SQRT2, 28.4);
  }
}

function greatDome(out: Builder, detail: Detail): void {
  const outline: Profile = [[13.8, 45], [14.2, 46.4], [14.5, 48.3], [14.4, 50.3], [13.6, 53],
    [11.7, 55.6], [8.95, 58.2], [6.5, 59.9], [5.6, 60.6]];
  const lotus: Profile = [[6.75, 59.55], [6.45, 60.5], [4.7, 61.7], [2.9, 62.6], [1.5, 63.6], [0.85, 64.5]];
  if (detail === "light") {
    dome(out, marble, [[12.9, 28], [12.9, 44.4], ...outline, [3.5, 62.3], [0.9, 64.5]], 0, 0, detail);
    out.stick(bronze, [0, 64.47, 0], [0, 73, 0], 0.3);
    return;
  }
  const n = 88;
  dome(out, marble, [[12.9, 28], [12.9, 37.52], [13.06, 37.71], [13.06, 38.05], [12.9, 38.25],
    [12.9, 42], [13.12, 42.24], [13.12, 42.62], [12.9, 42.8], [12.9, 44.14],
    [13.16, 44.25], [13.48, 44.56], [13.45, 44.75], [13.8, 45]], 0, 0, detail, { segs: n });
  for (const y of [38.46, 40.98, 41.96, 43.92]) {
    dome(out, ink, [[12.924, y], [12.924, y + 0.065]], 0, 0, detail, { segs: n });
  }
  for (let i = 0; i < n; i++) {
    const radial = wall(0, 0, (i + 0.5) * tau / n);
    const f: Wall = (u, y, d = 0) => radial(u, y, 12.9 * Math.cos(Math.PI / n) + d);
    pointed(out, f, shade, 0, 0.79, 38.56, 39.62, 40.22, 0.015, 1, 3);
    edging(out, f, 0.82, 38.54, 39.62, 40.26, 0.035, 0.063, ink, 3);
    diamond(out, f, 0, 40.38, 0.14, 0.21, 0.042, bronze);
    for (const s of sides) stroke(out, f, [0, 40.42], [0.41 * s, 40.89], 0.051, 0.034);
    diamond(out, f, 0, 41.51, 0.4, 0.375, 0.048);
    diamond(out, f, 0, 41.51, 0.31, 0.29, 0.061, marble);
    diamond(out, f, 0, 41.51, 0.14, 0.14, 0.077);
    for (const u of [-0.32, 0, 0.32]) stroke(out, radial, [u - 0.13, 44.58], [u + 0.13, 44.76], 0.075, 13.49);
  }
  dome(out, marble, curve(outline, 3), 0, 0, detail, { segs: 64 });
  dome(out, marble, lotus, 0, 0, detail, {
    segs: 256, lobes: { count: 32, depth: 0.044 },
    paint: (_, j) => j % 8 === 0 ? ink : marble,
    shade: (_, j) => j % 8 === 7 ? 0.77 : 1,
  });
  for (let i = 0; i < 32; i++) {
    const f = wall(0, 0, i * tau / 32);
    const l = f(-0.62, 59.72, 6.72), r = f(0.62, 59.72, 6.72);
    const tip = f(0, 58.75, 7.12), ridge = f(0, 60.05, 7.02), root = f(0, 61.9, 4.62);
    out.tri(marble, l, tip, ridge, 0.89);
    out.tri(marble, ridge, tip, r, 1.04);
    out.tri(marble, l, ridge, root, 0.94);
    out.tri(marble, ridge, r, root, 1.04);
    out.stick(ink, l, tip, 0.07);
    out.stick(ink, tip, r, 0.07);
    out.stick(ink, l, f(-0.1, 61.9, 4.66), 0.05);
  }
  dome(out, bronze, curve([[0.85, 64.5], [0.28, 65.2], [0.55, 66], [0.24, 66.7],
    [0.7, 68], [0.2, 69.1], [0.42, 69.9], [0.12, 70.6]], 4), 0, 0, detail, { segs: 24 });
  dome(out, bronze, [[0.15, 70.6], [0.11, 71.85], [0.24, 72.11], [0.1, 72.35], [0.02, 73]], 0, 0, detail, { segs: 12 });
  for (const s of sides) {
    const horn = (t: number): Vec3 => [s * 0.92 * Math.sin(1.93 * t), 71.2 + 0.93 * (1 - Math.cos(1.93 * t)), 0];
    for (let j = 0; j < 10; j++) out.stick(bronze, horn(j / 10), horn((j + 1) / 10), 0.22 - j * 0.02, 0.16, [0, 0, 1]);
  }
}

// Each open pavilion has eight arches, with a deep projecting stone shade above them.
function pavilion(out: Builder, x: number, z: number, small: boolean, detail: Detail): void {
  const base = small ? 38 : 28, eave = small ? 42.3 : 33.6, rim = small ? 2.8 : 4.8;
  const drum = small ? 43.21 : 35.2, crown = small ? 45.6 : 40, tip = small ? 48.2 : 43.4;
  const r = small ? 2.3 : 4.05, circle = small ? 1.92 : 3.79, thick = small ? 0.17 : 0.31;
  if (detail === "light") {
    for (const [u, v] of ring(4, circle, tau / 8, x, z)) out.stick(marble, [u, base, v], [u, eave, v], thick * 2.5);
    dome(out, marble, [[rim, eave], [r, drum], [r * 0.87, drum + (crown - drum) * 0.51],
      [r * 0.44, crown - 0.55], [0.19, crown]], x, z, detail, { segs: 8 });
    out.stick(bronze, [x, crown, z], [x, tip, z], 0.14);
    return;
  }
  const rise = small ? 0.89 : 1.61, spring = eave - rise - (small ? 0.38 : 0.65);
  const half = circle * Math.sin(tau / 16), apothem = circle * Math.cos(tau / 16);
  const w = 2 * (half - thick * 0.86);
  for (const [u, v] of ring(8, circle, tau / 16, x, z)) {
    column(out, marble, [u, base, v], spring - base, thick, detail, { segs: 6, taper: 0.92, base: false });
    out.block(marble, [u - thick * 1.24, base, v - thick * 1.24], [thick * 2.48, 0, 0], [0, 0.44, 0], [0, 0, thick * 2.48]);
  }
  for (let j = 0; j < 8; j++) {
    const f = wall(x, z, j * tau / 8);
    const front = apothem + thick * 0.88, back = apothem - thick * 0.88;
    const arch = { kind: "keel", width: w, spring: 0.08, rise, top: eave - spring + 0.08, depth: 0 } as const;
    archWall(out, marble, f(-half, spring - 0.08, front), f(half, spring - 0.08, front), arch, detail);
    archWall(out, shade, f(half, spring - 0.08, back), f(-half, spring - 0.08, back), arch, detail);
    const head = archHead("keel", w, rise, 8);
    for (let i = 0; i < 16; i++) {
      const [a, b] = head[i]!, [c, d] = head[i + 1]!;
      out.quad(shade, f(a, spring + b, front), f(a, spring + b, back), f(c, spring + d, back), f(c, spring + d, front), 0.72);
      if (i % 2 === 0) {
        const [u, v] = head[i + 2]!;
        out.tri(marble, f(c, spring + d - thick * 0.57, front + 0.01), f(u, spring + v, front + 0.01), f(a, spring + b, front + 0.01), 0.92);
      }
    }
    for (const s of sides) out.stick(marble, f(half * s * 0.66, eave - 0.29, front), f(half * s * 0.66, eave + 0.3, rim * 0.89), thick * 0.53);
  }
  const h = small ? 0.48 : 0.8;
  dome(out, marble, [[0.01, eave], [circle, eave], [rim, eave + h * 0.48], [rim, eave + h * 0.67],
    [r * 1.05, eave + h], [r * 1.05, drum - 0.15], [r * 1.1, drum - 0.08], [r * 1.1, drum], [r * 0.94, drum]],
    x, z, detail, { segs: 8, sweep: [-tau / 16, tau * 15 / 16], paint: () => marble, shade: i => i < 2 ? 0.69 : i === 4 ? 0.87 : 1 });
  const bulb: Profile = [[0.96, 0], [1, 0.16], [0.94, 0.42], [0.75, 0.65], [0.44, 0.82], [0.27, 0.88], [0.085, 1]];
  dome(out, marble, curve(bulb.map(([u, v]) => [u * r, drum + v * (crown - drum)] as const), 2), x, z, detail, { segs: 24 });
  dome(out, marble, [[r * 0.47, crown - (crown - drum) * 0.18], [r * 0.36, crown - (crown - drum) * 0.13],
    [r * 0.09, crown + 0.06]], x, z, detail, {
    segs: 96, lobes: { count: 12, depth: 0.11 },
    paint: (_, j) => j % 8 === 0 ? ink : marble,
    shade: (_, j) => j % 8 === 7 ? 0.77 : 1,
  });
  const spire: Profile = [[0.09, 0], [0.056, 0.1], [0.0744, 0.17], [0.0616, 0.23], [0.035, 0.27],
    [0.0776, 0.37], [0.072, 0.44], [0.035, 0.52], [0.025, 0.6], [0.0512, 0.67], [0.024, 0.73], [0.005, 1]];
  dome(out, bronze, spire.map(([u, v]) => [u * (tip - crown), crown + v * (tip - crown)] as const), x, z, detail, { segs: 10 });
}

const radius = (y: number): number => 3 - 0.6 * (y - 6) / 32;

function gallery(out: Builder, x: number, z: number, y: number): void {
  const r = radius(y), edge = r + 0.9, n = 24;
  const section: Profile = [[r + 0.03, -1.23], [r + 0.21, -1.13], [r + 0.21, -1.01], [r + 0.12, -0.94],
    [r + 0.35, -0.8], [edge, -0.23], [edge, 0], [edge - 0.1, 0.05], [edge - 0.1, 0.86],
    [edge, 0.9], [edge, 1], [edge - 0.34, 1], [edge - 0.34, 0], [y === 38 ? 0.01 : r - 0.06, 0]];
  dome(out, marble, section.map(([u, v]) => [u, y + v] as const), x, z, "full", {
    segs: n, paint: i => i === 3 ? ink : marble, shade: i => i === 4 ? 0.64 : i === 7 ? 0.88 : 1,
  });
  for (let j = 0; j < n; j++) {
    const f = wall(x, z, tau * (j + 0.5) / n);
    out.stick(marble, f(0, y - 0.93, r + 0.19), f(0, y - 0.23, edge - 0.13), 0.19, 0.26, [0, 1, 0], 0.92);
    const d = (edge - 0.1) * Math.cos(Math.PI / n);
    frame(out, f, 0, (edge - 0.1) * 0.21, y + 0.17, y + 0.76, d + 0.018, 0.036);
    panel(out, f, marble, -0.26, 0.26, y + 0.25, y + 0.67, d + 0.028);
  }
}

function minaret(out: Builder, x: number, z: number, detail: Detail): void {
  const levels = [17.2, 27.6, 38];
  if (detail === "light") {
    dome(out, marble, [[3, 6], [2.4, 38]], x, z, detail, { segs: 6 });
    for (const y of levels) {
      const r = radius(y);
      dome(out, marble, [[r, y - 0.73], [r + 0.9, y], [r + 0.9, y + 0.87], [y === 38 ? 0.01 : r - 0.03, y + 0.87]], x, z, detail, { segs: 6 });
    }
    pavilion(out, x, z, true, detail);
    return;
  }
  const base = ring(8, 3.8, tau / 16, x, z);
  out.prism(marble, base, 0, 7.5);
  out.prism(marble, ring(8, 3.94, tau / 16, x, z), 5.77, 6.12);
  for (let j = 0; j < 8; j++) {
    const f = wall(x, z, j * tau / 8);
    const d = 3.8 * Math.cos(tau / 16);
    frame(out, f, 0, 2.74, 0.44, 5.49, d + 0.02, 0.05);
    pointed(out, f, shade, 0, 2.19, 0.66, 3.04, 4.39, d + 0.035, 1);
    frame(out, f, 0, 2.56, 6.37, 7.29, d + 0.03, 0.056);
  }
  const n = 24;
  dome(out, marble, [[3, 6], [2.4, 38]], x, z, detail, { segs: n });
  for (let i = 1; i <= 26; i++) {
    const y = 6 + i * 1.2, top = Math.min(y + 1.2, 38);
    dome(out, ink, [[radius(y) + 0.012, y], [radius(y) + 0.012, y + 0.034]], x, z, detail, { segs: n });
    for (let j = 0; j < n; j++) {
      const f = wall(x, z, (j + 0.5) * tau / n), c = Math.cos(Math.PI / n);
      const joint = (h: number, du: number): Vec3 => f((i % 2 ? 0.057 : -0.057) * radius(h) + du, h, c * radius(h) + 0.014);
      out.quad(ink, joint(y, -0.012), joint(y, 0.012), joint(top, 0.012), joint(top, -0.012));
    }
  }
  for (const y of levels) gallery(out, x, z, y);
  const door = wall(x, z, Math.atan2(-x, -z));
  for (const y of [7.5, 17.2, 27.6]) {
    pointed(out, door, "opening", 0, 0.74, y, y + 1.63, y + 2.07, radius(y) + 0.014, 1);
    frame(out, door, 0, 0.94, y, y + 2.26, radius(y) + 0.025, 0.052);
  }
  pavilion(out, x, z, true, detail);
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  plinth(out, detail);
  tomb(out, detail);
  greatDome(out, detail);
  for (const x of sides) {
    for (const z of sides) {
      pavilion(out, x * 17, z * 17, false, detail);
      minaret(out, x * 46.8, z * 46.8, detail);
    }
  }
  return out.done();
}

export const tajMahal: Landmark = {
  id: "taj-mahal",
  name: { en: "Taj Mahal", ja: "タージ・マハル" },
  place: { en: "Agra, Uttar Pradesh, India", ja: "インド・ウッタル・プラデーシュ州アーグラ" },
  year: 1653,
  height: 73,
  heightSource: { en: "English Wikipedia: 73 m", ja: "ウィキペディア英語版：73m" },
  at: { lon: 78.0422, lat: 27.175 },
  turn: 180,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Yann, retouched by Jim Carter (CC BY-SA 4.0), Kristian Bertel (CC BY-SA 4.0), Biswarup Ganguly (CC BY 3.0) and Appurajosh (CC BY 4.0), Wikimedia Commons, and a section drawing from an old book (no known restrictions); height and plinth size from English Wikipedia",
      ja: "Yann（Jim Carter編集、CC BY-SA 4.0）、Kristian Bertel（CC BY-SA 4.0）、Biswarup Ganguly（CC BY 3.0）、Appurajosh（CC BY 4.0）の写真（ウィキメディア・コモンズ）と、古い本の断面図（知られている利用制限なし）をなぞって作成。高さと基壇の寸法はウィキペディア英語版によります",
    },
    basedOn: {
      en: "The marble tomb seen from the garden, with four recessed portals, four roof pavilions, a lotus and crescent above the dome and a minaret at each corner of the plinth",
      ja: "庭から見た大理石の墓廟。四方に奥まった入口があり、屋上には4つの小塔（チャトリ）があります。ドームの上にはハスと三日月の飾りがあり、基壇の四隅にはミナレット（尖塔）が立っています",
    },
  },
  tags: ["monument", "dome", "mausoleum", "india"],
  status: "real",
  setting: { surroundings: "garden", light: "flood", lamp: "#fff0d8" },
  build,
};
