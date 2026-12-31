import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh } from "../mesh.ts";
import { outward, type Point } from "../parts/plan.ts";
import type { Detail, Landmark } from "../types.ts";
import { add, cross, scale, sub, unit, type Vec3 } from "../vec.ts";

const TIP = 321;
const UP: Vec3 = [0, 1, 0];
const TAU = 2 * Math.PI;
const terrace = 5.6;
const pitch = (200 - terrace) / 28;
const mix = (a: Vec3, b: Vec3, t: number): Vec3 => add(a, scale(sub(b, a), t));

// The steel and the middle of the sail have different curves in elevation.
const arm: Point[] = [
  [0, -33], [35, -37], [64, -38], [92, -37], [120, -34], [149, -29],
  [180, -19], [208, -4], [228, 10], [253, 30], [272, 53],
];
const sail: Point[] = [
  [0, -56], [35, -63], [52, -64], [75, -63], [98, -58], [120, -52],
  [149, -43], [171, -33], [197, -23], [204, -12],
];

function trace(points: Point[], y: number): number {
  let i = 1;
  while (i < points.length - 1 && points[i]![0] < y) i++;
  const [low, a] = points[i - 1]!, [high, b] = points[i]!;
  const [before, p] = points[Math.max(0, i - 2)]!, [after, q] = points[Math.min(points.length - 1, i + 1)]!;
  const t = (y - low) / (high - low);
  const m = (high - low) * (b - p) / (high - before);
  const n = (high - low) * (q - a) / (after - low);
  return a + t * ((1 - t) * ((1 - t) * m - t * n) + t * (3 - 2 * t) * (b - a));
}

function end(y: number, s: number): [Vec3, Vec3] {
  const centre = trace(sail, Math.min(197, y));
  const x = Math.max(trace(arm, y) - 10.4, centre + 5);
  const z = 0.414 * (46 - x) - 4.6;
  return [
    [Math.max(centre + 1.8, x - 6), y, s * (z - 15.7 + 3.2 * (y / 200) ** 3)],
    [x, y, s * z],
  ];
}

function wingRow(y: number, s: number, full: boolean): Vec3[] {
  const [inside, nose] = end(y, s);
  const heel: Vec3 = [32, y, 9.2 * s];
  const joint: Vec3 = [43, y, 5.5 * s];
  if (!full) return [inside, nose, joint];
  const row = [inside];
  for (let j = 1; j <= 10; j++) row.push(mix(inside, nose, j / 10));
  for (let j = 1; j <= 34; j++) {
    const t = j / 34;
    const [x, , z] = mix(nose, heel, t);
    row.push([x, y, z + s * 1.65 * Math.sin(Math.PI * t)]);
  }
  for (let j = 1; j <= 5; j++) row.push(mix(heel, joint, j / 5));
  return row;
}

function wing(out: Builder, s: number, full: boolean): void {
  const tip = full ? 10 : 1, back = full ? 44 : 2;
  const stride = full ? 1 : 7;
  for (let f = 0; f < 28; f += stride) {
    const y = terrace + f * pitch, h = terrace + (f + stride) * pitch;
    const low = wingRow(y, s, full), high = wingRow(h, s, full);
    const glass = 1 - (full ? 1.65 : 4.4) / (pitch * stride);
    const edge = low.map((p, i) => mix(p, high[i]!, glass));
    for (let j = 0; j + 1 < low.length; j++) {
      const a = low[j]!, b = low[j + 1]!, c = edge[j + 1]!, d = edge[j]!;
      const left = high[j]!, right = high[j + 1]!;
      const face = (m: MaterialName, p: Vec3, q: Vec3, r: Vec3, t: Vec3, shade = 1): void => {
        if (s > 0) out.quad(m, p, q, r, t, shade);
        else out.quad(m, q, p, t, r, shade);
      };
      const m = j >= back ? "baaSea" : "baaSky";
      const reflection = Math.sin(0.48 * f + a[0] * 0.095);
      const tone = (j < tip ? 0.94 : 0.81) + 0.085 * reflection + 0.025 * Math.cos(2.5 * j + f * 0.27);
      if (full) {
        const u = mix(a, d, 0.47), v = mix(b, c, 0.47);
        face(m, a, b, v, u, tone * (f < 3 ? 0.72 : 0.88));
        const glint = j < tip && (f === 21 || f === 24 || f === 26);
        face(glint ? "baaPearl" : m, u, v, c, d, Math.min(1, tone + 0.07));
        const normal = scale(unit(cross(sub(b, a), UP)), s);
        const lip = scale(normal, 0.19);
        const p = add(d, lip), q = add(c, lip), r = add(right, lip), t = add(left, lip);
        face("baaTrim", d, c, q, p, 0.69);
        face("baaPearl", p, q, mix(q, r, 0.16), mix(p, t, 0.16), 0.85);
        face(j < tip ? "baaSteel" : "baaPearl", mix(p, t, 0.16), mix(q, r, 0.16), r, t);
        face("baaSteel", t, r, right, left);
        out.rib(j === 0 || j === tip || j === back ? "baaSteel" : "baaCable", a, d, j % 5 ? 0.062 : 0.12, 0.092, normal);
        const start = s > 0 ? u : v, finish = s > 0 ? v : u;
        out.pane("baaTrim", add(start, scale(normal, 0.036)), sub(finish, start), [0, 0.056, 0], 0.85);
        if (j === 0 || j === tip || j === back) out.stick("baaSteel", a, left, j === 0 ? 0.58 : 0.36);
      } else {
        face(m, a, b, c, d, tone);
        face("baaPearl", d, c, right, left);
      }
      if (f + stride === 28) {
        const hub: Vec3 = [4, 200, 0];
        out.tri("baaTrim", hub, s > 0 ? left : right, s > 0 ? right : left);
        if (full) out.stick("baaSteel", left, right, 0.34, 0.6);
      }
    }
    const a = low[low.length - 1]!, b = high[high.length - 1]!;
    const p: Vec3 = [44, y, 0], q: Vec3 = [44, h, 0];
    if (s > 0) out.quad("baaSea", a, p, q, b);
    else out.quad("baaSea", p, a, b, q);
    if (f + stride === 28) out.tri("baaTrim", [4, 200, 0], s > 0 ? b : q, s > 0 ? q : b);
  }
}

// Each billow rolls over a bowed tension rib and draws back to the jambs.
function membrane(out: Builder, full: boolean): void {
  const count = full ? 32 : 3;
  const row = (y: number, swell: number, arch: number): Vec3[] => {
    const step = full ? pitch : 2 * pitch;
    const base = terrace + Math.min(200 - terrace - step, Math.floor((y - terrace) / step) * step);
    const jamb = mix(end(base, 1)[0], end(base + step, 1)[0], (y - base) / step);
    const x = trace(sail, y);
    return Array.from({ length: count + 1 }, (_, j): Vec3 => {
      const t = full ? 2 * j / count - 1 : [-1, -0.23, 0.23, 1][j]!;
      const k = 1 - t * t;
      return [jamb[0] + (x - jamb[0]) * k - swell * (1 - t ** 4), y + arch * k, t * jamb[2]];
    });
  };
  const bay = (196.2 - terrace) / 13;
  const fold = [
    [0, 0, 0.78], [0.06, 0.08, 0.86], [0.16, 0.39, 0.94], [0.3, 0.95, 0.99],
    [0.46, 1.49, 1], [0.6, 1.84, 0.98], [0.72, 1.98, 0.94], [0.8, 2, 0.86],
    [0.85, 1.96, 0.7], [0.875, 2.06, 0.56], [0.9, 2.3, 0.93], [0.925, 2.12, 1],
    [0.96, 1.46, 0.98], [0.985, 0.62, 0.9], [1, 0, 0.78],
  ] as const;
  for (let i = 0; i < 13; i++) {
    const section = (t: number, depth: number): Vec3[] => {
      const h = terrace + (i + t) * bay;
      return row(h, depth, Math.min(1, (h - terrace) / 8) * (1.1 + 0.35 * Math.sin(t * Math.PI)));
    };
    if (!full) {
      out.skin("baaLinen", [section(0, 0), section(0.84, 2.3), section(1, 0)], {
        closed: false,
      });
      continue;
    }
    const rows = fold.map(([t, depth]) => section(t, depth));
    out.skin("baaLinen", rows, {
      closed: false,
      shade: (r, j) => fold[r]![2] * (1 - 0.14 * (2 * j / count - 1) ** 8),
    });
    for (const k of [3, 5]) {
      const seam = rows[k]!.map((p) => add(p, [-0.035, 0, 0]));
      out.skin("baaPearl", [seam, seam.map((p) => add(p, [0, 0.055, 0]))], { closed: false, shade: () => 0.88 });
    }
    const bead = rows[10]!;
    for (let j = 0; j < count; j++) out.tube("baaSteel", bead[j]!, bead[j + 1]!, 0.56);
  }
  const top = row(200, 0, 0);
  out.skin("baaMarine", [row(196.2, 0, 1.1), top], { closed: false });
  const ridge = top.map((p): Vec3 => [-12, 204, p[2] * 0.85]);
  const apex: Vec3 = [4, 200, 0];
  out.skin("baaSky", [top, ridge], { closed: false });
  for (let i = 0; i < count; i++) {
    out.tri("baaMarine", apex, ridge[i]!, ridge[i + 1]!);
    if (full && i % 3 === 0) {
      out.stick("baaTrim", top[i]!, ridge[i]!, 0.14);
      out.stick("baaTrim", ridge[i]!, apex, 0.14);
    }
  }
  out.tri("baaPearl", apex, top[0]!, ridge[0]!);
  out.tri("baaPearl", apex, ridge[count]!, top[count]!);
  out.stick("baaSteel", ridge[0]!, ridge[count]!, 0.45);
  if (!full) return;
  for (const s of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const x = 8 + j * 6;
      out.box("baaCable", [x, 200, s * 4 - 1.85], [x + 4.8, 201.2, s * 4 + 1.85]);
      for (let k = 0; k < 12; k++) out.block("baaTrim", [x + k * 0.4, 201.2, s * 4 - 1.85], [0.26, 0.08, 0], [0, 0.08, 0], [0, 0, 3.7]);
    }
  }
}

function bowPoint(y: number, s: number): Vec3 {
  const x = trace(arm, y);
  return [x, y, s * Math.max(0, 0.414 * (46 - x))];
}

function bow(out: Builder, s: number, full: boolean): void {
  const side: Vec3 = [0.383, 0, s * 0.924];
  const contour: Point[] = full ? [
    [-0.78, 1], [0.78, 1], [0.93, 0.91], [1, 0.68], [1, -0.68], [0.93, -0.91],
    [0.78, -1], [-0.78, -1], [-0.93, -0.91], [-1, -0.68], [-1, 0.68], [-0.93, 0.91],
  ] : [[-1, 1], [1, 1], [1, -1], [-1, -1]];
  const section = (y: number, lip = 0): Vec3[] => {
    const p = bowPoint(y, s);
    const dir = unit(sub(bowPoint(Math.min(272, y + 0.2), s), bowPoint(Math.max(0, y - 0.2), s)));
    const width = scale(unit(cross(y === 0 ? UP : dir, side)), s);
    const taper = 1 - 0.82 * Math.max(0, (y - 262) / 10);
    return contour.map(([u, v]) => add(p, add(scale(width, u * (2.72 * taper + lip)), scale(side, v * (2.28 * taper + lip)))));
  };
  let last = section(0);
  const steps = full ? 96 : arm.length;
  for (let i = 1; i <= steps; i++) {
    const y = full ? 272 * i / steps : i === steps ? 272 : i === steps - 1 ? 265 : arm[i]![0];
    const next = section(y);
    for (let j = 0; j < contour.length; j++) {
      const k = (j + 1) % contour.length;
      const a = s > 0 ? j : k, b = s > 0 ? k : j;
      out.quad(j === contour.length / 2 ? "baaPearl" : "baaSteel", last[a]!, last[b]!, next[b]!, next[a]!, j === 0 ? 1 : 0.96);
    }
    if (full && i % 3 === 0 && i < steps) {
      out.skin("baaTrim", [section(y - 0.045, 0.026), section(y + 0.045, 0.026)], { flip: s < 0 });
    }
    last = next;
  }
  for (let j = 1; j < last.length - 1; j++) out.tri("baaSteel", last[0]!, last[s > 0 ? j : j + 1]!, last[s > 0 ? j + 1 : j]!);
}

// Paired tension rods and their zigzag web run just clear of the curved glazing.
function ties(out: Builder, s: number, full: boolean): void {
  for (const y of [60, 125, 190]) {
    const a = bowPoint(y - 4, s), b: Vec3 = [42, y + 4, s * 7];
    out.stick("baaSteel", a, b, 3.1, 3.45, UP);
    const foot: Vec3 = [41, y - 52, s * 7.5];
    if (!full) {
      continue;
    }
    const node = (i: number, side: number): Vec3 => {
      const t = i / 12;
      const spread = side * Math.min(1, 0.3 + 4 * t, 0.3 + 4 * (1 - t));
      const [x, h, z] = add(mix(a, foot, t), [1.35 * spread, 2.1 * spread, -s * 0.46 * spread]);
      const nose = end(h, 1)[1];
      const u = Math.min(1, (x - nose[0]) / (32 - nose[0]));
      const glass = x > 32 ? 9.2 - (x - 32) * 3.7 / 11
        : nose[2] + (9.2 - nose[2]) * u + 1.65 * Math.sin(Math.PI * u);
      return [x, h, s * Math.max(s * z, glass + 0.58)];
    };
    for (let i = 0; i < 12; i++) {
      for (const side of [-1, 1]) {
        const p = node(i, side), q = node(i + 1, side);
        out.tube("baaCable", p, q, 0.62, 0.83);
        if (i === 0 || i === 11) out.tube("baaTrim", p, q, 0.94);
        if (i % 3 === 0) out.tube("baaSteel", p, mix(p, q, 0.065), 0.79);
      }
      const side = i % 2 ? 1 : -1;
      out.stick("baaCable", node(i, side), node(i + 1, -side), 0.28, 0.32);
      if (i % 2 === 0) out.tube("baaTrim", node(i, -1), node(i, 1), 0.22);
    }
    const normal = scale(unit(cross(sub(b, a), UP)), s);
    for (let k = 0; k <= 9; k++) {
      const q = mix(a, b, k / 9);
      out.stick("baaPearl", q, add(q, [-1.35, -1.3, -s * 5.6]), 0.58);
    }
    for (const dy of [-1.55, 1.55]) {
      const off = add(scale(normal, 1.48), [0, dy, 0]);
      out.stick("baaSteel", add(a, off), add(b, off), 0.38, 0.35);
    }
    out.stick("baaPearl", bowPoint(y - 10, s), mix(a, b, 0.18), 1.4, 1.5);
  }
}

function mast(out: Builder, full: boolean): void {
  const outline: Point[] = [[-1, 0.6], [-0.68, 1], [0.55, 1], [0.91, 0.69], [1, 0.28],
    [1, -0.28], [0.91, -0.69], [0.55, -1], [-0.68, -1], [-1, -0.6]];
  const row = (y: number): Vec3[] => {
    const w = 8.5 - Math.min(200, y) / 80;
    const d = 8.1 - y * 0.015;
    return outline.map(([x, z]): Vec3 => [46 + w * x, y - Math.max(0, y - 260) * (1 - x) * 0.46, d * z]);
  };
  const levels = full ? [...Array.from({ length: 41 }, (_, i) => i * 5), 215, 230, 245, 260, 273] : [0, 200, 273];
  let prev = row(0);
  for (const y of levels.slice(1)) {
    const next = row(y);
    for (let j = 0; j < outline.length; j++) {
      const k = (j + 1) % outline.length;
      const a = prev[j]!, b = prev[k]!, c = next[k]!, d = next[j]!;
      out.quad(j === 4 ? "baaMarine" : j === 1 || j === 7 ? "baaPearl" : "baaSteel", a, b, c, d);
      if (full) {
        const normal = unit(cross(sub(b, a), UP));
        out.rib(j === 4 || j === 5 ? "baaSteel" : "baaTrim", a, d, j === 4 || j === 5 ? 0.32 : 0.083, 0.078, normal);
        if (y < 260) out.rib("baaTrim", d, c, 0.046, 0.04, normal);
        if (j === 1 || j === 7) {
          for (let i = 1; i < 5; i++) out.rib("baaPearl", mix(a, b, i / 5), mix(d, c, i / 5), 0.075, 0.058, normal);
        }
      }
      if (y === 273) out.tri("baaSteel", [46, 267, 0], d, c);
    }
    prev = next;
  }
  const n = full ? 24 : 6;
  const needle = (x: number, y: number, radius: number): Vec3[] =>
    Array.from({ length: n }, (_, i): Vec3 => [x + radius * Math.sin(TAU * i / n), y, radius * Math.cos(TAU * i / n)]);
  const cap = needle(45.15, TIP, 0.3);
  out.skin("baaSteel", [needle(46, 263, 1.6), needle(46, 314, 1.42), cap]);
  for (let j = 0; j < n; j++) out.tri("baaSteel", [45.15, TIP, 0], cap[j]!, cap[(j + 1) % n]!);
  if (full) {
    for (let y = 269; y < 314; y += 4.5) {
      const r = 1.64 - (y - 263) * 0.18 / 51;
      out.skin("baaPearl", [needle(46, y, r), needle(46, y + 0.11, r)]);
    }
  }
}

function helipad(out: Builder, full: boolean): void {
  const n = full ? 64 : 8;
  const at = (i: number, r: number, y: number): Vec3 => [-30 + r * Math.sin(TAU * i / n), y, r * Math.cos(TAU * i / n)];
  const hub: Vec3 = [-30, 204.5, 0];
  for (const s of [-1, 1]) {
    out.stick("baaSteel", [-16, 193, s * 9], hub, 1.2);
    out.stick("baaSteel", [-13, 201, s * 7], [-30, 209.6, s * 2], 1.05);
    if (full) {
      out.tube("baaPearl", [-19, 196, s * 7], [-25, 208, -s * 1.4], 0.64);
      out.tube("baaSteel", [-19, 196, s * 7], [-30, 208.6, s * 1.7], 0.65);
    }
  }
  out.turned("baaSteel", [[0.55, 204], [3.4, 209], [11.85, 211], [12, 212]], -30, 0, n);
  for (let j = 0; j < n; j++) {
    out.tri("baaPearl", hub, at(j + 1, 0.55, 204), at(j, 0.55, 204));
    out.tri("baaDeck", [-30, 212, 0], at(j, 12, 212), at(j + 1, 12, 212));
    if (!full) continue;
    for (const r of [8.1, 11.4]) {
      out.quad("baaLinen", at(j, r, 212.025), at(j, r + 0.2, 212.025), at(j + 1, r + 0.2, 212.025), at(j + 1, r, 212.025));
    }
    out.tube("baaTrim", at(j, 12.58, 211.94), at(j + 1, 12.58, 211.94), 0.09);
    out.stick("baaPearl", at(j, 11.9, 211.35), at(j, 12.58, 211.94), 0.08);
    if (j % 4 === 0) {
      out.stick("baaPearl", at(j, 3, 208.6), at(j, 11.85, 211.04), 0.22, 0.24);
      out.stick("baaSteel", at(j, 11.86, 211.89), at(j, 11.86, 212.18), 0.16);
    }
  }
}

function restaurant(out: Builder, full: boolean): void {
  const n = full ? 72 : 10;
  const oval = (y: number, r: number, x = 63, camber = 0): Vec3[] =>
    Array.from({ length: n }, (_, j): Vec3 => {
      const angle = TAU * j / n;
      const u = Math.sin(angle);
      return [x + 11.6 * r * u, y + camber * u * u, 17.8 * r * Math.cos(angle)];
    });
  const keel = oval(185.4, 0.23, 50), neck = oval(188.8, 0.43, 56);
  const sill = oval(190.3, 0.92, 62.6, 1.65), base = oval(191, 0.94, 63, 1.55);
  const head = oval(197.6, 0.99, 63, -1.05), roof = oval(198.35, 1, 63, -1.05);
  const crown: Vec3 = [63, 199.6, 0];
  out.skin("baaPearl", [keel, neck, sill], { shade: (r) => 0.68 + 0.14 * r });
  if (full) {
    out.skin("baaSteel", [sill, base]);
    out.skin("baaMarine", [base, oval(194.4, 1.01), head], {
      shade: (r, j) => 0.78 + 0.06 * r + 0.09 * Math.sin(5 * TAU * j / n),
    });
    out.skin("baaSteel", [head, oval(197.95, 1.055, 63, -1.05), roof]);
  } else {
    out.skin("baaMarine", [sill, roof]);
  }
  for (let j = 0; j < n; j++) {
    const k = (j + 1) % n;
    out.tri("baaPearl", [50, 185.4, 0], keel[k]!, keel[j]!);
    out.tri("baaSteel", crown, roof[j]!, roof[k]!);
    if (!full) continue;
    const middle: Vec3 = [63 + (head[j]![0] - 63) * 1.01 / 0.99, 194.4, head[j]![2] * 1.01 / 0.99];
    out.stick("baaTrim", base[j]!, middle, 0.11);
    out.stick("baaTrim", middle, head[j]!, 0.11);
    out.stick("baaTrim", sill[j]!, sill[k]!, 0.14);
    if (j % 3 === 0) {
      out.stick("baaPearl", neck[j]!, sill[j]!, 0.15);
      out.stick("baaPearl", roof[j]!, crown, 0.086);
    }
  }
  if (full) out.box("baaPearl", [49, 191, -3.7], [56, 196.2, 3.7]);
}

function palm(out: Builder, x: number, z: number, h: number): void {
  const root: Vec3 = [x, terrace, z], crown: Vec3 = [x + 0.45 * Math.sin(x), terrace + h, z + 0.42 * Math.sin(z)];
  out.tube("baaBark", root, crown, 0.36);
  for (let j = 0; j < 14; j++) {
    const a = j * 2.4 + x;
    const along: Vec3 = [Math.sin(a), 0, Math.cos(a)], side: Vec3 = [Math.cos(a), 0, -Math.sin(a)];
    const leaf = (t: number, w: number): Vec3 => {
      const spread = 0.035 + 0.36 * Math.sin(Math.PI * t);
      const lift = (j % 3 + 3) * t - 4.2 * t * t - Math.abs(w) * spread * 0.62;
      return add(crown, add(add(scale(along, (3.5 - 0.6 * (j % 3)) * t), scale(side, spread * w)), [0, lift, 0]));
    };
    for (let i = 0; i < 7; i++) {
      for (const k of [-1, 0]) {
        const a = leaf(i / 7, k), b = leaf((i + 1) / 7, k), c = leaf((i + 1) / 7, k + 1), d = leaf(i / 7, k + 1);
        out.quad("baaPalm", a, b, c, d, 0.77 + 0.11 * (j % 3));
        out.quad("baaPalm", d, c, b, a, 0.68);
      }
    }
  }
}

function podium(out: Builder, full: boolean): void {
  const plan = outward([[-59, -10], [-54, -29], [-46, -35], [-32, -36], [32, -12],
    [54, -8], [54, 8], [32, 12], [-32, 36], [-46, 35], [-54, 29], [-59, 10]]);
  out.prism("baaSky", plan, 0, terrace, { top: "baaPearl" });
  if (!full) return;
  for (let j = 0; j < plan.length; j++) {
    const [x, z] = plan[j]!, [xx, zz] = plan[(j + 1) % plan.length]!;
    const span: Vec3 = [xx - x, 0, zz - z], normal = unit(cross(span, UP));
    out.block("baaPearl", [x, 0, z], span, [0, 0.7, 0], scale(normal, 0.35));
    out.block("baaSteel", [x, terrace - 0.85, z], span, [0, 0.85, 0], scale(normal, 0.6));
    const n = Math.ceil(Math.hypot(xx - x, zz - z) / 1.6);
    for (let i = 0; i < n; i++) {
      const p = add([x, 0.7, z], scale(span, i / n));
      const pier = i % 4 === 0;
      out.block(pier ? "baaPearl" : "baaTrim", p, scale(unit(span), pier ? 0.38 : 0.08), [0, terrace - 1.55, 0], scale(normal, pier ? 0.45 : 0.12));
    }
  }
  out.box("baaSteel", [-61.5, 3.8, -9], [-58.8, 4.25, 9]);
  for (const s of [-1, 1]) {
    out.tube("baaPearl", [-61, 0, s * 8], [-61, 4, s * 8], 0.36);
    palm(out, -54, 25 * s, 5.8);
    palm(out, -44, 34 * s, 6.5);
    palm(out, -26, 33 * s, 5.1);
    palm(out, 29, 12 * s, 6.1);
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder(), full = detail === "full";
  podium(out, full);
  for (const s of [-1, 1]) {
    wing(out, s, full);
    bow(out, s, full);
    ties(out, s, full);
  }
  membrane(out, full);
  mast(out, full);
  helipad(out, full);
  restaurant(out, full);
  return out.done();
}

export const burjAlArab: Landmark = {
  id: "burj-al-arab",
  name: { en: "Burj Al Arab", ja: "ブルジュ・アル・アラブ" },
  place: { en: "Dubai, United Arab Emirates", ja: "アラブ首長国連邦・ドバイ" },
  year: 1999,
  height: TIP,
  heights: { architectural: TIP },
  heightSource: { en: "English Wikipedia: 321 m", ja: "ウィキペディア英語版：321m" },
  at: { lon: 55.1853, lat: 25.1413 },
  turn: 37,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by نادر مظلومی (CC BY-SA 4.0), Renek78 (CC0) and CT Cooper (public domain), Wikimedia Commons; plan measured on OpenStreetMap (© OpenStreetMap contributors); sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのنادر مظلومی（CC BY-SA 4.0）、Renek78（CC0）、CT Cooper（パブリックドメイン）の写真をなぞり、建物を上から見た形をOpenStreetMap（© OpenStreetMap contributors）で測りました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "The two wings follow the V on the map, with the steel bows, folds of the sail and mast traced from the photographs.",
      ja: "地図のV字に沿って建物の両側を作り、弓のように曲がった鉄骨と帆のひだ、マストの形を写真から写し取りました。",
    },
  },
  tags: ["skyscraper", "hotel", "dubai", "united-arab-emirates"],
  status: "real",
  setting: { surroundings: "water", light: "flood", lamp: "#cfe0ff" },
  build,
};
