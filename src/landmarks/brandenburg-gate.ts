import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

const stone = "gateStone";
const ochre = "gateStoneShade";
const cream = "gatePlaster";
const copper = "gateCopper";
const bronze = "gateCopperDark";
const dark = "gateDark";
const sides = [-1, 1];
const axes = [-13.9, -8.65, -3.4, 3.4, 8.65, 13.9];
const tau = Math.PI * 2;

interface Work {
  out: Builder;
  full: boolean;
}

type Face = (u: number, y: number, depth: number) => Vec3;
type Section = readonly [x: number, y: number, z: number, width: number, radius: number];

function face(x: number, z: number, nx: number, nz: number): Face {
  return (u, y, d) => [x + nz * u + nx * d, y, z - nx * u + nz * d];
}

function slab(out: Builder, mat: MaterialName, x: number, z: number, w: number, d: number, lo: number, hi: number, shade = 1): void {
  out.block(mat, [x - w / 2, lo, z - d / 2], [w, 0, 0], [0, hi - lo, 0], [0, 0, d], shade);
}

function panel(out: Builder, p: Face, mat: MaterialName, x: number, w: number, lo: number, hi: number, depth: number, shade = 1): void {
  const a = p(x - w / 2, lo, depth);
  const b = p(x + w / 2, lo, depth);
  out.pane(mat, a, [b[0] - a[0], 0, b[2] - a[2]], [0, hi - lo, 0], shade);
}

function reliefBlock(out: Builder, p: Face, mat: MaterialName, x: number, w: number, lo: number, hi: number, d: number, shade = 1): void {
  const a = p(x - w / 2, lo, -0.008);
  const b = p(x + w / 2, lo, -0.008);
  const c = p(x - w / 2, lo, d);
  out.block(mat, a, [b[0] - a[0], 0, b[2] - a[2]], [0, hi - lo, 0], [c[0] - a[0], 0, c[2] - a[2]], shade);
}

function grain(seed: number): number {
  const v = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return v - Math.floor(v);
}

function courses(out: Builder, p: Face, w: number, lo: number, hi: number, rows: number, across: number): void {
  const unit = w / across;
  const origin = p(0, 0, 0);
  const seed = origin[0] * 31 + origin[2] * 17;
  for (let j = 0; j < rows; j++) {
    const y = lo + (hi - lo) * j / rows;
    let a = 0;
    for (let k = 0; k < across + j % 2; k++) {
      const id = seed + j * 71 + k;
      const b = k === across - 1 + j % 2 ? w : (k + 1 - (j % 2) / 2 + 0.48 * (grain(id) - 0.5)) * unit;
      const t = grain(id + 307);
      const shade = 0.97 + grain(id + 513) * 0.08 - (t < 0.06 ? 0.08 : 0);
      panel(out, p, t < 0.1 ? ochre : stone, (a + b - w) / 2, b - a - 0.012, y + 0.009, y + (hi - lo) / rows, 0.009, shade);
      a = b;
    }
  }
  if (rows > 1) {
    for (let i = 0; i < across; i++) {
      const u = (grain(seed + i + 161) - 0.5) * (w - 0.5);
      const length = 0.3 + grain(seed + i + 211) * 1.55;
      for (let j = 0; j < 3; j++) {
        const v = u + j * 0.067;
        const bottom = hi - length * (0.45 + 0.55 * grain(seed + i * 3 + j));
        out.tri(ochre, p(v, hi, 0.015), p(v + 0.018, bottom, 0.015), p(v + 0.065, hi, 0.015), 0.94 + j * 0.02);
      }
    }
  }
}

// The sandstone drums narrow towards the echinus. Each flute ends in a sharp arris.
function doric({ out, full }: Work, x: number, z: number, h: number, r: number): void {
  const large = h > 10;
  const top = r * (large ? 1.35 / 1.75 : 0.81);
  const foot = r * 0.59;
  const neck = h - r * 0.79;
  slab(out, ochre, x, z, r * 2.38, r * 2.38, 0, full ? r * 0.28 : foot, 0.92);
  slab(out, stone, x, z, r * 2.17, r * 2.17, full ? h - r * 0.27 : neck, h);
  if (!full) {
    out.turned(stone, [[r, foot], [top, neck]], x, z, 6);
    return;
  }
  const n = large ? 24 : 12;
  out.turned(stone, [
    [1.12 * r, r * 0.28], [1.18 * r, r * 0.35], [1.16 * r, r * 0.42],
    [1.04 * r, r * 0.49], [1.04 * r, foot], [0.91 * r, foot],
  ], x, z, n, i => i === 2 ? 0.84 : 1);
  out.turned(stone, [
    [top * 0.9, neck], [top * 1.04, neck], [top * 1.04, neck + r * 0.1],
    [top * 1.11, neck + r * 0.15], [top * 1.24, neck + r * 0.37], [r, h - r * 0.27],
  ], x, z, n, i => i === 2 ? 0.78 : 0.98);
  const flutes = large ? 20 : 16;
  const steps = large ? 4 : 3;
  const drums = large ? 8 : 4;
  const seed = 17 * x + 9 * z;
  for (let i = 0; i < flutes; i++) {
    const rain = grain(seed + i * 13);
    const rows = Array.from({ length: drums + 1 }, (_, j) => {
      const t = j / drums;
      const radius = r + (top - r) * t + 0.028 * r * Math.sin(t * Math.PI);
      return Array.from({ length: steps + 1 }, (_, k): Vec3 => {
        const a = (i + k / steps - 0.5) * tau / flutes;
        const rr = radius * (1 - 0.066 * Math.sin(k * Math.PI / steps));
        return [x + rr * Math.sin(a), foot + t * (neck - foot), z + rr * Math.cos(a)];
      });
    });
    for (let j = 0; j < drums; j++) {
      const lower = rows[j]!;
      const upper = rows[j + 1]!;
      const band = grain(seed + 43 * j);
      const patch = grain(seed + 47 * j + Math.floor((i + j) / 4));
      const mat = patch < 0.025 ? ochre : stone;
      const tint = 0.99 + band * 0.035 + (patch - 0.5) * 0.04;
      for (let k = 0; k < steps; k++) {
        const groove = Math.sin((k + 0.5) * Math.PI / steps);
        const streak = rain < 0.24 ? (0.26 - rain) * (0.5 + j / drums) : 0;
        out.quad(mat, lower[k]!, lower[k + 1]!, upper[k + 1]!, upper[k]!, tint - groove * (0.107 + streak));
      }
      if (j) {
        const a = lower[0]!;
        const b = lower[steps]!;
        const dy = r * 0.027;
        out.quad(ochre, a, b, [b[0], b[1] + dy, b[2]], [a[0], a[1] + dy, a[2]], 0.64);
      }
    }
  }
}

function loft(out: Builder, mat: MaterialName, rings: readonly Section[], n: number, alongZ = false, shade = 1): void {
  const rows = rings.map(([x, y, z, w, r]) => Array.from({ length: n }, (_, k): Vec3 => {
    const a = tau * k / n;
    return alongZ ? [x + w * Math.cos(a), y + r * Math.sin(a), z] : [x + w * Math.sin(a), y, z + r * Math.cos(a)];
  }));
  out.skin(mat, rows, { shade: () => shade });
  for (const j of [0, rows.length - 1]) {
    const row = rows[j]!;
    for (let i = 1; i < n - 1; i++) {
      out.tri(mat, row[0]!, row[j ? i : i + 1]!, row[j ? i + 1 : i]!, shade);
    }
  }
}

function oval(out: Builder, mat: MaterialName, [x, y, z]: Vec3, w: number, h: number, d: number, n = 8, shade = 1): void {
  loft(out, mat, [-1, -0.62, 0, 0.62, 1].map((t): Section => {
    const s = Math.sqrt(1.025 - t * t);
    return [x, y + t * h, z, s * w, s * d];
  }), n, false, shade);
}

function circle(out: Builder, mat: MaterialName, p: Face, x: number, y: number, z: number, r: number, width: number, n: number, spokes = 0): void {
  const at = (i: number, radius: number) => p(x + radius * Math.cos(tau * i / n), y + radius * Math.sin(tau * i / n), z);
  for (let i = 0; i < n; i++) {
    out.tube(mat, at(i, r), at(i + 1, r), width);
    if (spokes && i % (n / spokes) === 0) out.tube(mat, p(x, y, z), at(i, r), width * 0.66);
  }
}

// In the attic procession, children bend towards the wheel below the standing figures.
function carving(out: Builder, p: Face, x: number, y: number, h: number, pose: number, flat = 1): void {
  const s = pose % 2 ? 1 : -1;
  const lean = (pose % 3 - 1) * 0.075;
  const at = (u: number, v: number, d = 0.088) => p(x + h * s * u, y + v * h, d * flat);
  const normal: Vec3 = [p(0, 0, 1)[0] - p(0, 0, 0)[0], 0, p(0, 0, 1)[2] - p(0, 0, 0)[2]];
  // a low relief has flat limbs
  const limb = (a: Vec3, b: Vec3, w: number) => (flat < 1 ? out.rib(stone, a, b, h * w, 0.03, normal) : out.tube(stone, a, b, h * w, 1.05));
  const shoulder = at(lean, 0.76);
  const waist = at(0, 0.49);
  limb(waist, shoulder, 0.19);
  if (h > 1 && pose % 3 !== 1) {
    for (let j = -2; j < 2; j++) {
      const fold = (i: number, top: boolean) => at(
        i * (top ? 0.063 : 0.087) + (top ? lean : -0.046 * s),
        top ? 0.745 - i * 0.035 : 0.068 + (i + 2) * 0.026,
        0.145 + (i % 2 === 0 ? 0 : 0.047),
      );
      out.quad(stone, fold(j, false), fold(j + s, false), fold(j + s, true), fold(j, true), 0.97);
    }
  }
  limb(shoulder, at(lean + 0.024, 0.93), 0.09);
  oval(out, stone, at(lean + 0.036, 0.92, 0.12), h * 0.072, h * 0.086, 0.078 * flat, 5, 1.06);
  for (const side of sides) {
    const elbow = at(lean + side * 0.16, side === 1 && pose % 3 === 0 ? 0.85 : 0.57, 0.14);
    limb(shoulder, elbow, 0.067);
    limb(elbow, at(side * (pose % 3 ? 0.09 : 0.23), side > 0 ? 0.46 + (pose % 3) * 0.18 : 0.4, 0.16), 0.055);
    const knee = at(side * 0.09 + 0.046, 0.29, 0.12);
    limb(waist, knee, 0.113);
    limb(knee, at(side * 0.127 - 0.02, 0.014), 0.075);
  }
  if (pose % 3 !== 1) {
    for (let i = -2; i <= 2; i++) {
      const a = at(i * 0.029, 0.55, 0.145);
      const b = at(i * 0.063 - 0.04, 0.05 + (i + 2) * 0.029, 0.135);
      out.rib(stone, a, b, 0.048 * h, 0.036 * flat, normal);
    }
  }
}

function metope(out: Builder, p: Face, x: number, i: number): void {
  const sign = i % 2 ? -1 : 1;
  const at = (u: number, v: number) => p(x + sign * u, 13.31 + v, 0.094);
  const bar = (a: Vec3, b: Vec3, w: number) => out.tube(stone, a, b, w, 1.08);
  if (i % 3 === 1) {
    carving(out, p, x - 0.13, 13.31, 0.85, i);
    circle(out, stone, p, x + 0.19, 13.68, 0.12, 0.17, 0.052, 8);
    return;
  }
  const chest = at(0.15, 0.36);
  const rump = at(-0.22, 0.31);
  bar(rump, chest, 0.23);
  bar(chest, at(0.29, 0.62), 0.15);
  bar(at(0.26, 0.62), at(0.43, 0.53), 0.11);
  for (const s of sides) {
    const knee = at(0.29 + s * 0.064, 0.23 + s * 0.11);
    bar(chest, knee, 0.074);
    bar(knee, at(0.31 + s * 0.13, 0.12 + s * 0.095), 0.052);
    bar(rump, at(-0.32 + s * 0.1, 0.02), 0.069);
  }
  bar(rump, at(-0.46, 0.19), 0.07);
  bar(at(0, 0.41), at(-0.09, 0.71), 0.134);
  bar(at(-0.09, 0.65), at(0.17, 0.52), 0.055);
  oval(out, stone, at(-0.1, 0.78), 0.074, 0.08, 0.08, 5);
}

function frieze(out: Builder, p: Face, span: number, count: number, base: number, scale: number, carved = false): void {
  const large = scale === 1;
  const width = 0.68 * scale;
  const h = (v: number) => base + v * scale;
  const normal: Vec3 = [p(0, 0, 1)[0] - p(0, 0, 0)[0], 0, p(0, 0, 1)[2] - p(0, 0, 0)[2]];
  for (let i = 0; i <= count; i++) {
    const u = span * (i / count - 0.5);
    panel(out, p, ochre, u, width, base, h(1.13), 0.031, 0.73);
    for (const k of [-1, 0, 1]) {
      const a = u + k * width * 0.34;
      out.rib(stone, p(a, h(0.036), 0.03), p(a, h(1.11), 0.03), width * 0.236, scale * 0.088, normal);
    }
    reliefBlock(out, p, stone, u, width * 1.08, h(-0.12), h(-0.036), 0.148 * scale);
    reliefBlock(out, p, stone, u, width * 1.19, h(1.09), h(1.21), 0.43 * scale, 1.05);
    for (let k = 0; k < 6; k++) {
      const t = u + (k - 2.5) * 0.111 * scale;
      if (large) out.rib(stone, p(t, h(-0.205), 0.065), p(t, h(-0.12), 0.065), 0.067, 0.054, normal);
      panel(out, p, stone, t, 0.066 * scale, h(1.01), h(1.09), scale * 0.405);
    }
    if (i < count && carved) metope(out, p, u + span / count / 2, i);
  }
}

function pier({ out, full }: Work, x: number): void {
  slab(out, ochre, x, 0, 1.06, 8, 0, 12.3, 0.84);
  if (!full) return;
  slab(out, ochre, x, 0, 1.27, 7.96, 0, 0.56, 0.78);
  slab(out, stone, x, 0, 1.32, 7.93, 11.89, 12.3, 0.87);
  for (const s of sides) {
    const p = face(x + 0.53 * s, 0, s, 0);
    if (Math.abs(x) === 13.9 && x * s > 0) {
      panel(out, p, cream, 0, 7.63, 0.56, 12.28, 0.017);
      for (let j = 0; j < 9; j++) {
        const y = 8.81 + j * 0.33;
        reliefBlock(out, p, cream, 0, 6.16 - j * 0.65, y, y + 0.33, 0.24, 1.23);
        for (const k of sides) reliefBlock(out, p, ochre, k * (3.08 - j * 0.325), 0.35, y, y + 0.33, 0.31, 0.81);
      }
      reliefBlock(out, p, ochre, 0, 0.97, 11.76, 13.1, 0.36);
      panel(out, p, cream, 0, 0.83, 11.8, 13.04, 0.372, 1.06);
      panel(out, p, dark, 0, 0.014, 11.8, 13.04, 0.38);
      for (const k of sides) {
        reliefBlock(out, p, stone, 0.46 * k, 0.075, 11.76, 13.1, 0.4);
        out.tube(bronze, p(2.91 * k, 8.6, 0.34), p(2.91 * k, 14.42, 0.34), 0.12);
      }
      continue;
    }
    for (const k of sides) {
      reliefBlock(out, p, stone, 3.43 * k, 0.69, 0.55, 11.9, 0.135, 0.87);
      reliefBlock(out, p, ochre, k * 2.92, 0.15, 0.56, 11.84, 0.085);
      circle(out, ochre, p, k * 2.12, 10.11, 0.012, 0.64, 0.05, 16);
      // a shallow boss, raised only a little from the wall
      const boss = (i: number, r: number, d: number): Vec3 => p(k * 2.12 + r * Math.cos((tau * i) / 12), 10.11 + r * Math.sin((tau * i) / 12), d);
      for (let i = 0; i < 12; i++) {
        out.quad(stone, boss(i, 0.48, 0.01), boss(i + 1, 0.48, 0.01), boss(i + 1, 0.3, 0.1), boss(i, 0.3, 0.1), 0.9);
        out.tri(stone, boss(i, 0.3, 0.1), boss(i + 1, 0.3, 0.1), p(k * 2.12, 10.11, 0.12), 0.95);
      }
      reliefBlock(out, p, stone, k * 2.7, 0.11, 6.39, 8.27, 0.035);
    }
    for (const y of [6.33, 8.21]) reliefBlock(out, p, stone, 0, 5.52, y, y + 0.12, 0.04);
    panel(out, p, ochre, 0, 5.28, 6.45, 8.21, 0.02, 0.7);
    for (let i = 0; i < 5; i++) carving(out, p, i * 1.02 - 2.04, 6.48, 1.5 - (i % 2) * 0.25, i, 0.25);
    reliefBlock(out, p, ochre, 0, 3.35, 0.55, 5.69, 0.041, 0.73);
    reliefBlock(out, p, stone, 0, 3.04, 0.63, 5.52, 0.068, 0.87);
  }
}

function gate(d: Work): void {
  const { out, full } = d;
  for (const x of axes) {
    pier(d, x);
    for (const s of sides) doric(d, x, s * 4.6, 12.3, 0.875);
  }
  slab(out, stone, 0, 0, 29.37, 10.64, 12.3, 13.2, full ? 0.78 : 1);
  slab(out, ochre, 0, 0, 29.37, 10.64, 13.2, 14.4, 0.91);
  slab(out, stone, 0, 0, 30.16, 11.36, 14.4, 14.93);
  slab(out, stone, 0, 0, 30.6, 11.8, 14.93, 15.3);
  if (full) {
    for (const [w, z, y, h, shade] of [
      [29.57, 10.84, 13.11, 0.115, 1.05], [30.22, 11.42, 14.4, 0.11, 0.78],
      [30.26, 11.46, 14.77, 0.09, 1.05], [30.45, 11.65, 14.86, 0.085, 0.8],
      [30.74, 11.94, 15.14, 0.105, 1.06], [30.64, 11.84, 15.28, 0.055, 0.72],
    ] as const) slab(out, stone, 0, 0, w, z, y, y + h, shade);
    for (const s of sides) {
      const front = face(0, s * 5.32, 0, s);
      const end = face(14.685 * s, 0, s, 0);
      courses(out, front, 29.36, 12.3, 13.11, 1, 31);
      courses(out, end, 10.64, 12.3, 13.11, 1, 11);
      frieze(out, front, 27.8, 16, 13.2, 1, true);
      frieze(out, end, 9.2, 6, 13.2, 1);
    }
    for (let i = 1; i < axes.length; i++) {
      const a = axes[i - 1]!;
      const b = axes[i]!;
      for (let j = -3; j <= 3; j++) slab(out, ochre, (a + b) / 2, j * 1.21, b - a - 1, 0.16, 12.14, 12.3, 0.82);
    }
  }
  attic(d);
}

function attic({ out, full }: Work): void {
  slab(out, stone, 0, 0, 29.16, 7.68, 15.3, 17.67, full ? 0.79 : 1);
  slab(out, stone, 0, 0, 29.6, 8.16, 17.67, 18);
  slab(out, stone, 0, 0, 29.39, 9.78, 15.3, 15.72);
  const steps = full ? 8 : 3;
  for (let i = 0; i < steps; i++) {
    const w = 22.7 - 14.4 * i / steps;
    const y = 15.72 + 1.78 * i / steps;
    slab(out, stone, 0, 0, w, 9.57, y, y + 1.78 / steps, 0.96);
    if (full) slab(out, ochre, 0, 0, w + 0.07, 9.68, y + 1.78 / steps - 0.041, y + 1.78 / steps, 0.76);
  }
  slab(out, stone, 0, 0, 8.16, 10.11, 15.3, 18.23);
  slab(out, stone, 0, 0, 8.94, 10.62, 18.23, 18.6);
  slab(out, stone, 0, 0, 8.12, 9.96, 18.6, 19, 0.97);
  if (!full) return;
  slab(out, ochre, 0, 0, 29.66, 8.21, 17.91, 17.97);
  slab(out, ochre, 0, 0, 9.01, 10.69, 18.49, 18.55);
  slab(out, bronze, 0, 0, 8.19, 10.01, 18.965, 19, 0.8);
  for (const s of sides) {
    const end = face(14.58 * s, 0, s, 0);
    courses(out, end, 7.68, 15.72, 17.67, 5, 6);
    reliefBlock(out, end, stone, 0, 0.88, 15.72, 16.99, 0.08);
    panel(out, end, cream, 0, 0.766, 15.72, 16.94, 0.09, 1.17);
    panel(out, end, dark, 0, 0.52, 16.33, 16.81, 0.1, 0.79);
    for (let j = 0; j < 6; j++) panel(out, end, ochre, 0, 0.65, 15.76 + j * 0.088, 15.78 + j * 0.088, 0.11);
    for (const k of sides) out.tube(bronze, end(2.52 * k, 15.72, 0.093), end(2.52 * k, 17.67, 0.093), 0.102);
    // the pale stepped gable that shows above each gatehouse roof, on the end of the gate
    for (let i = 0; i < 7; i++) {
      const w = 8.4 - 1.05 * i;
      slab(out, cream, s * 14.9, 0, 0.14, w, 9.4 + i * 0.57, 9.97 + i * 0.57);
      slab(out, ochre, s * 14.94, 0, 0.16, w + 0.12, 9.9 + i * 0.57, 9.98 + i * 0.57, 0.85);
    }
    const wall = face(0, s * 3.84, 0, s);
    courses(out, wall, 29.16, 15.72, 17.67, 5, 23);
    for (const [p, span, n, top] of [[wall, 28.1, 22, 17.67], [end, 7.02, 6, 17.67], [face(0, 5.055 * s, 0, s), 7.53, 6, 18.23]] as const) {
      for (let i = 0; i <= n; i++) {
        const u = span * (i / n - 0.5);
        for (const k of sides) reliefBlock(out, p, stone, u + k * 0.153, 0.235, top - 0.27, top, 0.225);
      }
    }
    const p = face(0, 5.055 * s, 0, s);
    panel(out, p, stone, 0, 6.88, 15.98, 17.36, 0.015, 0.89);
    for (const k of sides) reliefBlock(out, p, stone, k * 3.74, 0.56, 15.82, 18.03, 0.113);
    for (const y of [15.89, 17.36]) reliefBlock(out, p, stone, 0, 6.97, y, y + 0.085, 0.104);
    for (const [i, x] of [-3.17, -2.82, -2.48, -2.13, -1.8, -1.55, -1.19, -0.87, -0.44, 0.22, 0.53, 0.84, 1.11, 1.46, 1.83, 2.17, 2.58, 2.97, 3.23].entries()) {
      const child = i === 5 || (i > 8 && i < 12);
      carving(out, p, x, 16.01 + (i === 8 ? 0.42 : 0), child ? 0.57 : i === 8 ? 0.89 : 1.21 - i % 4 * 0.047, i);
    }
    circle(out, stone, p, -0.21, 16.25, 0.21, 0.209, 0.052, 16, 8);
    out.stick(stone, p(-0.56, 16.49, 0.18), p(0.32, 16.41, 0.18), 0.066);
    for (let i = 0; i < 3; i++) out.tube(stone, p(-0.38, 16.99, 0.174), p(-0.82, 17.28 - i * 0.09, 0.15), 0.057);
  }
}

function entrance({ out, full }: Work, p: Face, door: boolean): void {
  const sill = door ? 0.09 : 1.03;
  panel(out, p, dark, 0, 1.34, sill, 3.59, 0.031, 0.83);
  panel(out, p, dark, 0, 1.2, 5.12, 6.49, 0.031, 0.72);
  if (!full) return;
  for (const s of sides) {
    reliefBlock(out, p, stone, s * 0.796, 0.245, sill, 3.87, 0.18);
    reliefBlock(out, p, ochre, s * 0.684, 0.075, sill, 3.64, 0.21);
    reliefBlock(out, p, stone, s * 0.957, 0.069, sill, 3.86, 0.13);
    panel(out, p, bronze, s * 0.3, 0.545, Math.max(sill, 1.08), 3.51, 0.043, 0.78);
  }
  reliefBlock(out, p, stone, 0, 1.93, 3.59, 3.93, 0.194);
  reliefBlock(out, p, ochre, 0, 2, 3.93, 4.04, 0.24);
  reliefBlock(out, p, stone, 0, 2.18, 4.04, 4.17, 0.35);
  reliefBlock(out, p, stone, 0, 1.41, 5.03, 5.12, 0.115);
  for (const u of [-0.4, -0.2, 0, 0.2, 0.4]) {
    reliefBlock(out, p, dark, u, u ? 0.026 : 0.083, sill, 3.59, 0.089);
    reliefBlock(out, p, dark, u, 0.041, 5.12, 6.49, 0.076, 1.34);
  }
  for (let j = 0; j < 9; j++) reliefBlock(out, p, dark, 0, 1.29, 1 + 0.29 * j, 1.04 + 0.29 * j, 0.094);
  for (const y of [5.45, 5.81, 6.15]) reliefBlock(out, p, dark, 0, 1.19, y, y + 0.04, 0.082, 1.29);
}

function pediment({ out, full }: Work, x: number): void {
  const peak = 11.2;
  const half = 5.65;
  const eave = 9.28;
  for (const s of sides) {
    const p = face(x, s > 0 ? 15.06 : -3.01, 0, s);
    out.tri(stone, p(-half, eave, 0), p(half, eave, 0), p(0, peak, 0), 0.88);
    const z = p(0, 0, 0)[2];
    if (s > 0) {
      for (const k of sides) {
        const a: Vec3 = [x + k * half, eave, z];
        const b: Vec3 = [x, peak, z];
        out.block(copper, a, [-k * half, peak - eave, 0], [0, -0.13, 0], [0, 0, -18.07]);
        if (full) {
          for (let j = 1; j < 32; j++) {
            const t = z - j * 18.07 / 32;
            out.stick(copper, [a[0], eave + 0.014, t], [b[0], peak + 0.014, t], 0.048, 0.054);
          }
          out.stick(bronze, [a[0], eave, z], [a[0], eave, -3.01], 0.086);
        }
      }
    }
    for (const k of sides) {
      out.stick(stone, p(k * half, eave - 0.04, 0.061), p(0, peak - 0.04, 0.061), 0.27, 0.17);
      if (full) {
        out.stick(ochre, p(k * 5.28, eave - 0.026, 0.053), p(0, peak - 0.246, 0.053), 0.22, 0.107);
        out.stick(stone, p(k * 4.76, eave + 0.036, 0.079), p(0, peak - 0.356, 0.079), 0.13, 0.084);
      }
    }
    if (!full) continue;
    circle(out, stone, p, 0, 9.83, 0.075, 0.443, 0.061, 20);
    oval(out, stone, p(0, 9.83, 0.04), 0.368, 0.411, 0.075, 10, 0.89);
    carving(out, p, 0, 9.46, 0.75, 3);
    for (const k of sides) out.tube(stone, p(0, 9.91, 0.141), p(k * 0.267, 10.07, 0.132), 0.099);
  }
}

function link(d: Work, side: number): void {
  const { out, full } = d;
  const x = 17.98 * side;
  for (const k of sides) {
    for (const u of [15.72, 18.36, 20.99]) doric(d, u * side, k * 3.41, 6.96, 0.48);
    if (full) frieze(out, face(x, k * 3.89, 0, k), 6.1, 6, 7.45, 0.52);
  }
  slab(out, stone, x, 0, 7.21, 7.78, 6.96, 7.45);
  slab(out, stone, x, 0, 7.21, 7.78, 7.45, 8.08, 0.92);
  slab(out, stone, x, 0, 7.47, 8.29, 8.08, 8.41);
  for (const k of sides) {
    out.block(copper, [x - 3.73, 8.41, 4.15 * k], [7.46, 0, 0], [0, -0.15, 0], [0, 1.04, -4.15 * k]);
    if (full) {
      for (let i = -6; i <= 6; i++) {
        const u = x + i * 0.565;
        out.stick(copper, [u, 8.43, 4.15 * k], [u, 9.47, 0], 0.049);
      }
    }
  }
  for (const k of sides) {
    const p = face(x + k * 3.73, 0, k, 0);
    out.tri(copper, p(-4.15, 8.41, 0), p(4.15, 8.41, 0), p(0, 9.45, 0), 0.88);
  }
}

function house(d: Work, side: number): void {
  const { out, full } = d;
  const x = side * 25.66;
  const z = 6.025;
  for (const k of sides) {
    for (const u of [-4.52, -1.83, 1.83, 4.52]) doric(d, x + u, z + k * 8.22, 7.55, 0.5);
    for (let i = -2; i <= 2; i++) doric(d, x + k * 4.52, z + i * 2.74, 7.55, 0.5);
    const front = face(x, z + k * 5.91, 0, k);
    if (full) {
      frieze(out, face(x, z + k * 8.72, 0, k), 9.04, 10, 8.08, 0.61);
      frieze(out, face(x + k * 5.02, z, k, 0), 16.44, 18, 8.08, 0.61);
    }
    entrance(d, front, true);
    for (const j of [-1, 0, 1]) entrance(d, face(x + k * 3.52, z + j * 3.56, k, 0), j === 0);
  }
  slab(out, cream, x, z, 7.04, 11.82, 0, 7.55);
  slab(out, ochre, x, z, 7.21, 11.98, 0, 0.22);
  slab(out, stone, x, z, 10.04, 17.44, 7.55, 8.08);
  slab(out, stone, x, z, 10.04, 17.44, 8.08, 8.81, 0.91);
  slab(out, stone, x, z, 10.87, 18.09, 8.81, 9.28);
  if (full) {
    slab(out, stone, x, z, 10.21, 17.61, 8.02, 8.1);
    slab(out, ochre, x, z, 10.92, 18.14, 8.83, 8.92, 0.84);
    slab(out, stone, x, z, 11.24, 18.33, 9.11, 9.255);
    slab(out, stone, x, z, 11.34, 18.39, 9.24, 9.3, 1.06);
  }
  pediment(d, x);
  link(d, side);
}

function rein(out: Builder, a: Vec3, b: Vec3, drop: number, width: number): void {
  let last = a;
  for (let i = 1; i <= 8; i++) {
    const t = i / 8;
    const next: Vec3 = [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t - 4 * t * (1 - t) * drop,
      a[2] + (b[2] - a[2]) * t,
    ];
    out.tube(bronze, last, next, width);
    last = next;
  }
}

// The two outside horses lift their outside knees, the middle pair their inside knees.
function horse({ out, full }: Work, x: number): void {
  const s = Math.sign(x);
  const outer = Math.abs(x) > 2;
  const turn = outer ? 0.52 : 0.078;
  const lift = outer ? s : -s;
  const z = (outer ? 2.22 : 2.51) + s * 0.049;
  const nod = (outer ? -0.11 : 0.09) + s * 0.067;
  const at = (u: number, h: number, v: number): Vec3 => [
    x + u + (outer ? s * 0.235 * Math.min(0, v - 0.55) : 0), 19 + h, z + v,
  ];
  const body = (rings: readonly Section[], n = 10, axial = false, mat: MaterialName = copper, shade = 1) => {
    loft(out, mat, rings.map(([u, h, v, a, b]): Section => {
      const point = at(u, h, v);
      return [point[0], point[1], point[2], a, b];
    }), full ? n : 4, axial, shade);
  };
  body(full ? [
    [0, 1.66, -1.35, 0.134, 0.21], [0, 1.63, -1.25, 0.362, 0.428],
    [0, 1.65, -1.03, 0.478, 0.546], [0, 1.66, -0.78, 0.49, 0.561],
    [0, 1.62, -0.43, 0.409, 0.47], [0, 1.55, 0, 0.468, 0.531],
    [0, 1.58, 0.36, 0.494, 0.603], [0, 1.64, 0.64, 0.526, 0.651],
    [0, 1.69, 0.87, 0.488, 0.609], [0, 1.73, 1.056, 0.391, 0.471], [0, 1.79, 1.16, 0.168, 0.259],
  ] : [[0, 1.61, -1.2, 0.32, 0.36], [0, 1.6, -0.55, 0.49, 0.5], [0, 1.64, 0.69, 0.5, 0.55], [0, 1.7, 1, 0.32, 0.36]], 14, true);
  const u = s * turn;
  body(full ? [
    [0, 1.63, 0.6, 0.435, 0.46], [0, 1.94, 0.639, 0.468, 0.504],
    [u * 0.11, 2.12, 0.655, 0.432, 0.529], [u * 0.23, 2.34, 0.694, 0.352, 0.483],
    [u * 0.4, 2.62 + nod, 0.732, 0.308, 0.412], [u * 0.56, 2.86 + nod, 0.824, 0.266, 0.376],
    [u * 0.69, 3.11 + nod, 0.974, 0.223, 0.32], [u * 0.8, 3.27 + nod, 1.13, 0.148, 0.209],
  ] : [[0, 1.71, 0.6, 0.45, 0.44], [u * 0.2, 2.33, 0.7, 0.39, 0.42], [u * 0.7, 3.22 + nod, 1.12, 0.21, 0.22]], 12);
  body(full ? [
    [u * 1.09, 2.335 + nod, 1.432, 0.099, 0.112], [u * 1.14, 2.39 + nod, 1.461, 0.15, 0.164],
    [u * 1.17, 2.484 + nod, 1.484, 0.174, 0.185], [u * 1.15, 2.58 + nod, 1.467, 0.151, 0.19],
    [u * 1.08, 2.74 + nod, 1.409, 0.156, 0.229], [u * 0.94, 2.874 + nod, 1.31, 0.227, 0.32],
    [u * 0.85, 3.014 + nod, 1.289, 0.246, 0.334], [u * 0.8, 3.156 + nod, 1.272, 0.218, 0.29],
    [u * 0.76, 3.256 + nod, 1.23, 0.161, 0.197], [u * 0.74, 3.295 + nod, 1.201, 0.08, 0.11],
  ] : [[u * 1.15, 2.36 + nod, 1.46, 0.14, 0.15], [u, 2.9 + nod, 1.36, 0.253, 0.32], [u * 0.75, 3.34 + nod, 1.2, 0.17, 0.195]], 12);
  for (const k of sides) {
    const fore = k === lift;
    const hip = 0.238 * k;
    const stride = fore ? -0.31 : 0.335;
    const ankle = -0.91 + stride;
    body(full ? [
      [hip, 0.123, ankle, 0.088, 0.108], [hip, 0.249, ankle - 0.053, 0.092, 0.112],
      [hip, 0.396, ankle - 0.048, 0.061, 0.074], [hip, 0.744, -1.08 + stride * 0.55, 0.083, 0.084],
      [hip, 0.844, -1.096 + stride * 0.53, 0.105, 0.131], [hip, 1.03, -0.91 + stride * 0.5, 0.126, 0.168],
      [hip, 1.28, -0.797 + stride * 0.38, 0.172, 0.281], [hip, 1.54, -0.848, 0.222, 0.32], [hip, 1.81, -0.887, 0.188, 0.265],
    ] : [[hip, 0, ankle, 0.104, 0.14], [hip, 0.8, -1.08 + stride / 2, 0.086, 0.103], [hip, 1.62, -0.81, 0.23, 0.28]], 8);
    const hoof = fore ? (outer ? 0.772 + 0.049 * s : 1.017 - 0.116 * s) : 0;
    const toe = fore ? (outer ? 1.323 : 1.568 - s * 0.166) : 0.48;
    const knee = fore ? 1.627 + 0.052 * s : 0.619;
    const high = fore ? 1.51 + (outer ? 0.04 * s : 0.087 - 0.042 * s) : 0.85;
    const fx = k * (fore ? (outer ? 0.575 : 0.318) : 0.266);
    const footX = fore ? fx - k * (outer ? 0.12 : 0.074) : fx;
    body(full ? [
      [footX, hoof + 0.103, toe, 0.079, 0.09], [footX, hoof + 0.215, toe + (fore ? 0.066 : -0.036), 0.096, 0.105],
      [fx - k * 0.035, hoof + 0.302, toe + (fore ? 0.112 : -0.024), 0.065, 0.074], [fx, high - 0.112, knee, 0.077, 0.089],
      [fx, high, knee, 0.119, 0.143], [fx - k * 0.048, high + 0.106, knee - 0.062, 0.118, fore ? 0.175 : 0.109],
      [fore ? fx - k * 0.09 : hip, fore ? high + 0.153 : 1.215, fore ? 1.361 : 0.66, 0.139, fore ? 0.184 : 0.163],
      [hip, fore ? high + 0.22 : 1.555, fore ? 1.045 : 0.805, 0.212, 0.28],
      [hip, 1.963, 0.768, 0.244, 0.34], [hip, 2.114, 0.65, 0.179, 0.231],
    ] : [[footX, hoof, toe, 0.106, 0.13], [fx, high, knee, 0.103, 0.143], [hip, 1.79, 0.73, 0.23, 0.33]], 8);
    if (!full) continue;
    oval(out, copper, at(k * 0.204, 1.664, 0.939), 0.268, 0.465, 0.273, 10, 0.95);
    oval(out, copper, at(k * 0.239, 1.546, -0.97), 0.269, 0.505, 0.361, 9, 0.96);
    for (const [a, b, c] of [[hip, 0, ankle], [footX, hoof, toe]] as const) {
      body([[a, b, c + 0.05, 0.109, 0.143], [a, b + 0.052, c + 0.035, 0.117, 0.142], [a, b + 0.161, c, 0.084, 0.114]], 8, false, bronze);
    }
    body([
      [u * 0.76 + k * 0.105, 3.18 + nod, 1.18, 0.061, 0.073],
      [u * 0.79 + k * 0.141, 3.31 + nod, 1.174, 0.066, 0.078],
      [u * 0.82 + k * 0.174, 3.448 + nod, 1.198, 0.016, 0.021],
    ], 7);
    const eye = u * 0.97 + k * 0.177;
    const depth = 1.466 - k * u * 0.189;
    oval(out, copper, at(eye, 3.023 + nod, depth), 0.074, 0.076, 0.084);
    oval(out, bronze, at(eye + k * 0.034, 3.016 + nod, depth + 0.047), 0.04, 0.036, 0.042, 7, 0.56);
    oval(out, bronze, at(u * 1.21 + k * 0.102, 2.49 + nod, 1.623 - k * u * 0.078), 0.047, 0.063, 0.04, 7, 0.43);
    const bit = at(u * 1.14 + k * 0.155, 2.431 + nod, 1.47);
    out.tube(bronze, bit, at(eye + k * 0.055, 2.92 + nod, 1.26), 0.025);
    out.tube(bronze, at(eye + k * 0.055, 2.92 + nod, 1.26), at(u * 0.7 + k * 0.15, 3.24 + nod, 1.124), 0.027);
    circle(out, bronze, face(bit[0], bit[2], k, 0), 0, bit[1], 0, 0.061, 0.019, 10);
    const shoulder = at(k * 0.512, 2.074, 0.628);
    rein(out, bit, shoulder, 0.141, 0.021);
    rein(out, shoulder, [0.135 + k * 0.051, 21.877, -0.42], 0.316, 0.025);
    const strap = at(k * 0.465, 1.81, 0.234);
    out.tube(bronze, shoulder, strap, 0.102);
    out.tube(bronze, strap, at(k * 0.39, 1.292, 0.077), 0.093);
    oval(out, copper, strap, 0.066, 0.11, 0.104);
    for (let j = 0; j < 3; j++) {
      const v = 0.21 - j * 0.129;
      out.tube(bronze, at(k * 0.442, 1.889, v), at(k * 0.47, 1.389 - (j % 2) * 0.089, v - 0.133), 0.061);
    }
  }
  body(full ? [
    [s * 0.51, 0.552, -1.96, 0.042, 0.049], [s * 0.346, 0.752, -1.833, 0.141, 0.122],
    [s * 0.139, 1.06, -1.69, 0.161, 0.153], [s * 0.054, 1.433, -1.593, 0.144, 0.146],
    [0, 1.803, -1.428, 0.15, 0.173], [0, 1.975, -1.04, 0.128, 0.189],
  ] : [[0, 0.51, -1.56, 0.092, 0.093], [0, 1.84, -1.13, 0.155, 0.169]], 8, false, bronze);
  if (!full) return;
  for (let i = 0; i < 10; i++) {
    const t = i / 9;
    const a = u * 0.81 * t;
    const y = 2.16 + (1.191 + nod) * t;
    const v = 0.165 + t * t * t * 0.89;
    body([
      [a - s * (0.282 - t * 0.097), y - 0.354, v + 0.039, 0.031, 0.038],
      [a - s * 0.19, y - 0.203, v - 0.064, 0.105, 0.123],
      [a - s * 0.114, y - 0.091, v, 0.143, 0.163], [a, y, v + 0.022, 0.087, 0.092],
    ], 6, false, bronze, 1.09 + 0.1 * (i % 2));
  }
  for (const h of [1.865, 2.026]) {
    const point = (j: number) => at(0.522 * Math.sin(j * Math.PI / 12), h + 0.084 * Math.sin(Math.abs(j) * Math.PI / 6), 0.658 + 0.578 * Math.cos(j * Math.PI / 12));
    for (let j = -6; j < 6; j++) out.tube(bronze, point(j), point(j + 1), 0.035);
  }
  out.tube(bronze, at(-0.113 + u * 1.15, 2.404 + nod, 1.604), at(0.113 + u * 1.15, 2.404 + nod, 1.604), 0.024);
  out.tube(bronze, at(-s * 0.412, 1.74, 0.221), [s * 0.79, 20.19, -0.98], 0.054);
}

function chariot({ out, full }: Work): void {
  const z = -1.49;
  out.tube(bronze, [-1.19, 20, z], [1.19, 20, z], 0.202);
  for (const k of sides) {
    const p = face(k * 1.026, z, k, 0);
    circle(out, copper, p, 0, 20, 0, 0.936, 0.14, full ? 32 : 8, full ? 8 : 0);
    if (full) {
      circle(out, bronze, p, 0, 20, 0.047, 0.896, 0.043, 32);
      oval(out, copper, p(0, 20, 0.073), 0.149, 0.206, 0.206);
      for (let j = 0; j < 8; j++) {
        const a = j * tau / 8;
        const point = (r: number) => p(r * Math.cos(a), 20 + r * Math.sin(a), 0);
        out.tube(copper, point(0.31), point(0.58), 0.124);
      }
    }
  }
  slab(out, bronze, 0, z, 1.68, 1.87, 19.79, 20.03);
  out.stick(bronze, [0, 19.84, -0.84], [0, 20.52, 3.49], 0.12);
  const n = full ? 22 : 6;
  const rim = (j: number, t: number): Vec3 => {
    const a = (j / n - 0.5) * 3.98;
    return [(0.781 + t * 0.096) * Math.sin(a), 19.97 + t * (1.072 + 0.614 * Math.cos(a)), z + (1.03 + t * 0.069) * Math.cos(a)];
  };
  for (let j = 0; j < n; j++) {
    out.quad(copper, rim(j, 0), rim(j + 1, 0), rim(j + 1, 1), rim(j, 1), 0.95);
    out.quad(bronze, rim(j, 1), rim(j + 1, 1), rim(j + 1, 0), rim(j, 0));
    if (full) {
      for (const t of [0.072, 0.973]) out.tube(bronze, rim(j, t), rim(j + 1, t), 0.069);
      const swag = (i: number) => rim(i, 0.565 + 0.163 * Math.cos(i * tau * 3 / n));
      out.tube(copper, swag(j), swag(j + 1), 0.082, 1.13);
      out.tube(copper, rim(j, 0.12), rim(j, 0.49 + 0.163 * Math.cos(j * tau * 3 / n)), 0.038, 1.1);
    }
  }
  if (full) {
    oval(out, copper, [0, 20.52, 3.49], 0.104, 0.116, 0.125);
    for (const k of sides) out.tube(bronze, [0, 20.52, 3.49], [k * 1.16, 20.91, 3.22], 0.044);
  }
}

function victory({ out, full }: Work): void {
  loft(out, copper, [
    [-0.096, 20, -1.54, 0.568, 0.55], [0.049, 20.64, -1.48, 0.427, 0.418],
    [0.09, 21.56, -1.383, 0.37, 0.301], [0.043, 21.99, -1.322, 0.273, 0.227],
    [0, 22.362, -1.265, 0.415, 0.288], [0, 22.54, -1.241, 0.407, 0.219], [0, 22.636, -1.193, 0.152, 0.152],
  ], full ? 14 : 5);
  out.tube(copper, [0, 22.54, -1.193], [0.062, 22.879, -1.12], 0.246);
  oval(out, copper, [0.079, 22.965, -1.094], 0.224, 0.314, 0.249, full ? 12 : 5);
  const hand: Vec3 = [-0.215, 23.367, -0.128];
  for (const k of sides) {
    const elbow: Vec3 = k < 0 ? [-0.717, 22.823, -0.683] : [0.446, 22.074, -0.902];
    const wrist: Vec3 = k < 0 ? hand : [0.15, 21.877, -0.418];
    out.tube(copper, [0.33 * k, 22.45, -1.238], elbow, 0.261);
    out.tube(copper, elbow, wrist, 0.192);
    loft(out, bronze, [
      [k * 0.9, 20.9, -2.55, 0.08, 0.12], [k * 0.74, 21.72, -2.05, 0.28, 0.33],
      [k * 0.72, 22.5, -1.78, 0.42, 0.3], [k * 0.98, 23.05, -1.72, 0.34, 0.22],
      [k * 1.22, 23.5, -1.68, 0.1, 0.1],
    ], full ? 10 : 4);
    if (!full) continue;
    oval(out, copper, wrist, 0.116, 0.127, 0.116);
    oval(out, copper, elbow, 0.135, 0.137, 0.136);
    oval(out, bronze, [0.079 + k * 0.086, 22.994, -0.863], 0.042, 0.018, 0.024, 6);
    for (let j = 0; j < 8; j++) {
      const t = j / 7;
      loft(out, copper, [
        [k * (0.463 + t * 0.647), 21.562 - t * 0.842, -2.093 - t * 0.673, 0.014, 0.032],
        [k * (0.374 + t * 0.617), 21.879, -1.623 - t * 0.451, 0.085, 0.174],
        [k * (0.321 + t * 0.583), 22.45, -1.521 - t * 0.224, 0.074, 0.13],
      ], 6, false, 0.88);
      for (let row = 0; row < 2; row++) {
        const a = 0.353 + t * 0.52 + row * 0.074;
        const y = 22.67 + 0.139 * t - row * 0.378;
        const z = -1.409 - 0.128 * t - row * 0.128;
        loft(out, copper, [
          [k * (a + 0.067), y - 0.637, z - 0.15, 0.015, 0.023],
          [k * a, y - 0.298, z, 0.086, 0.11],
          [k * (a - 0.055), y, z - 0.073, 0.039, 0.072],
        ], 5, false, 1.01 - row * 0.083);
      }
    }
  }
  if (full) {
    oval(out, copper, [0.079, 22.93, -0.845], 0.039, 0.069, 0.056);
    oval(out, bronze, [0.079, 22.844, -0.862], 0.059, 0.014, 0.023, 6);
    oval(out, bronze, [0.125, 23.061, -1.289], 0.243, 0.218, 0.219);
    for (let j = 0; j < 13; j++) {
      const a = tau * j / 13;
      oval(out, bronze, [0.079 + 0.209 * Math.sin(a), 23.17 + 0.052 * Math.sin(a), -1.102 + 0.188 * Math.cos(a)], 0.091, 0.112, 0.102, 6, 1.15);
      const b = a + 0.29;
      loft(out, copper, [
        [-0.096 + 0.58 * Math.sin(b), 20.033, -1.54 + 0.54 * Math.cos(b), 0.092, 0.094],
        [0.049 + 0.431 * Math.sin(a), 20.64, -1.48 + 0.421 * Math.cos(a), 0.072, 0.073],
        [0.09 + 0.374 * Math.sin(b), 21.56, -1.383 + 0.305 * Math.cos(b), 0.061, 0.062],
        [0.043 + 0.271 * Math.sin(a), 22.01, -1.322 + 0.23 * Math.cos(a), 0.042, 0.043],
      ], 5, false, 1.08);
    }
    for (let j = 0; j < 4; j++) {
      const a = j * 0.062;
      out.tube(bronze, [-0.249, 21.868 + a, -1.161], [0.211 + a * 0.4, 22.454 + a * 0.5, -0.999], 0.078, 1.14);
    }
  }
  standard(out, full, hand);
}

function standard(out: Builder, full: boolean, hand: Vec3): void {
  const x = hand[0];
  const p = face(x, 1.373, 0, 1);
  const y = 24.367;
  out.tube(bronze, [x, 21.084, -1.163], hand, 0.066);
  out.tube(bronze, hand, p(0, y - 0.43, 0), 0.066);
  circle(out, bronze, p, 0, y, 0, 0.441, full ? 0.088 : 0.115, full ? 28 : 9);
  for (let j = 0; j < 4; j++) {
    const a = j * tau / 4;
    const at = (u: number, v: number, d: number) => p(u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a), d);
    out.quad(bronze, at(0, -0.043, 0.03), at(0.316, -0.13, 0.03), at(0.316, 0.13, 0.03), at(0, 0.043, 0.03));
    out.quad(bronze, at(0, 0.043, -0.03), at(0.316, 0.13, -0.03), at(0.316, -0.13, -0.03), at(0, -0.043, -0.03));
    out.stick(bronze, at(0.035, 0, 0), at(0.447, 0, 0), 0.059, 0.057);
  }
  if (full) {
    for (const k of sides) {
      for (let j = 0; j < 17; j++) {
        const a = -Math.PI / 2 + k * j * Math.PI / 17;
        const leaf = (along: number, r: number, depth: number) =>
          p(r * Math.cos(a) - k * along * Math.sin(a), y + r * Math.sin(a) + k * along * Math.cos(a), depth);
        for (const side of sides) {
          const r = 0.441 + side * 0.034;
          const root = leaf(0, 0.441, 0.029);
          const tip = leaf(0.115, r + side * 0.039, 0.049);
          const ridge = leaf(0.058, r, 0.086);
          const left = leaf(0.055, r + k * 0.031, 0.048);
          const right = leaf(0.055, r - k * 0.031, 0.048);
          out.tri(copper, root, left, ridge, 0.96);
          out.tri(copper, left, tip, ridge, 1.07);
          out.tri(copper, ridge, tip, right, 0.89);
          out.tri(copper, root, ridge, right, 0.78);
        }
      }
    }
    for (const h of [23.815, 23.877]) oval(out, bronze, p(0, h, (h - hand[1]) * 1.501 / (y - 0.43 - hand[1]) - 1.501), 0.083, 0.034, 0.083, 7);
  }
  loft(out, bronze, [
    [x, 24.766, 1.37, 0.068, 0.074], [x, 24.966, 1.397, 0.124, 0.111],
    [x, 25.223, 1.429, 0.186, 0.142], [x, 25.373, 1.478, 0.103, 0.102], [x - 0.021, 25.591, 1.511, 0.07, 0.074],
  ], full ? 10 : 4);
  if (full) {
    oval(out, bronze, p(-0.044, 25.568, 0.163), 0.104, 0.081, 0.103);
    out.stick(bronze, p(-0.071, 25.57, 0.21), p(-0.181, 25.532, 0.297), 0.059);
    out.tube(bronze, p(-0.031, 25.603, 0.141), p(-0.031, 25.736, 0.141), 0.082);
  }
  for (const k of sides) {
    loft(out, bronze, [
      [x + k * 0.121, 25.019, 1.393, 0.096, 0.048],
      [x + k * 0.327, 25.234, 1.374, 0.267, 0.078],
      [x + k * 0.53, 25.538, 1.291, 0.241, 0.065],
      [x + k * 0.746, 25.837, 1.196, 0.091, 0.039],
      [x + k * 0.863, 26, 1.148, 0.011, 0.013],
    ], full ? 8 : 4);
    if (!full) continue;
    for (let j = 0; j < 10; j++) {
      const t = j / 9;
      const y0 = 24.982 + 0.89 * t * t;
      const u = 0.207 + 0.661 * t;
      out.tube(bronze, p(k * (u - 0.136), 25.261 + t * 0.343, 0.084 - t * 0.096), p(k * u, y0, -t * 0.199), 0.087, 1.13);
    }
  }
}

function build(detail: Detail): Mesh {
  const d: Work = { out: new Builder(), full: detail === "full" };
  gate(d);
  for (const s of sides) {
    house(d, s);
    horse(d, 2.91 * s);
    horse(d, 1.148 * s);
  }
  chariot(d);
  victory(d);
  return d.out.done();
}

export const brandenburgGate: Landmark = {
  id: "brandenburg-gate",
  name: { en: "Brandenburg Gate", ja: "ブランデンブルク門" },
  place: { en: "Berlin, Germany", ja: "ドイツ・ベルリン" },
  year: 1791,
  height: 26,
  heightSource: { en: "English Wikipedia: 26 m high with the quadriga", ja: "ウィキペディア英語版：四頭立て馬車を含めて高さ26m" },
  at: { lon: 13.3777, lat: 52.5163 },
  turn: 90,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Cezary p (CC BY-SA 3.0), Orderinchaos (CC BY-SA 4.0) and W. Bulach (CC BY-SA 4.0) and from the public-domain section drawing by Carl Gotthard Langhans and ground plan of 1820, Wikimedia Commons; sizes from English Wikipedia",
      ja: "Cezary p（CC BY-SA 3.0）、Orderinchaos（CC BY-SA 4.0）、W. Bulach（CC BY-SA 4.0）の写真（ウィキメディア・コモンズ）と、カール・ゴットハルト・ラングハンスの断面図と1820年の平面図（いずれもパブリックドメイン）をなぞって作成。寸法はウィキペディア英語版によります",
    },
    basedOn: {
      en: "The gate from Pariser Platz, with twelve fluted columns, five passages, a stepped attic and the four horses of Victory. The plan shows the two gatehouses projecting towards the square.",
      ja: "パリ広場から見た門。縦に溝のある12本の柱と5つの通り道があり、段状の屋階（アティック）の上には、勝利の女神が乗る四頭立て馬車があります。平面図では左右の建物が広場のほうに張り出しています",
    },
  },
  tags: ["monument", "gate", "germany"],
  status: "real",
  setting: { surroundings: "plaza", light: "flood", lamp: "#ffebcf" },
  build,
};
