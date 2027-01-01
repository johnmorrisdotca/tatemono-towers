import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

const height = 58;
// The top of the round part on the grid it is laid out on; `settle` brings the grid to real heights.
const top = 58;
const centre = -13;
const pi = Math.PI;
const turn = 2 * pi;
const signs = [-1, 1];
const stone = "pntStone";
const marble = "pntMarble";
const brick = "pntBrick";
const dark = "pntShadow";
const lead = "pntLead";
const plaster = "pntPlaster";
const floor = 0.54;
const oculus = height - 1.2;
const floorLevel = oculus - 43.3;
const plinth = floorLevel - floor;
const neck = floor + 0.59 + 11.9;
const capitalHeight = 2.4;
const lintel = neck + capitalHeight;
const halfDoor = 4.45 / 2;
const doorHeight = 7.53;
const doorTop = floor + doorHeight;
type Profile = readonly (readonly [number, number])[];

function polar(a: number, r: number, y: number): Vec3 {
  return [r * Math.sin(a), y, centre + r * Math.cos(a)];
}

function grain(i: number, j: number): number {
  const n = Math.sin(i * 71.3 + j * 318.27) * 43758.54;
  return n - Math.floor(n);
}

// Long bricks laid on end form the relieving arches in the curved wall.
function relieving(out: Builder, a: number, y: number, span: number, rise: number, depth: number, count: number): void {
  const point = (t: number, d: number, r: number) =>
    polar(a - (span / 2 + d) * Math.cos(t) / 28, r, y + (rise + d) * Math.sin(t));
  const rows = depth > 0.7 ? 2 : 1;
  for (let i = 0; i < count; i++) {
    const l = pi * i / count;
    const h = pi * (i + 1) / count;
    out.quad("pntMortar", point(l, 0, 28.04), point(h, 0, 28.04), point(h, depth, 28.04), point(l, depth, 28.04), 0.79);
    for (let j = 0; j < rows; j++) {
      const lo = l + 0.095 / count;
      const hi = h - 0.095 / count;
      const u = depth * (j + 0.035) / rows;
      const v = depth * (j + 0.965) / rows;
      const tone = grain(i + a, j + y);
      const worn = grain(i + y, a) < 0.3;
      out.quad(worn ? brick : "pntArch", point(lo, u, 28.067), point(hi, u, 28.067),
        point(hi, v, 28.067), point(lo, v, 28.067), (y < 25 ? 0.63 : 0.71) + 0.2 * tone);
    }
  }
}

function drum(out: Builder, full: boolean): void {
  const n = 112;
  if (full) {
    const rows = Array.from({ length: 25 }, (_, i) =>
      Array.from({ length: n }, (_, j) => polar(turn * j / n, 28, 38 * i / 24)));
    out.skin(brick, rows, { shade: (i, j) => {
      return 0.73 + 0.12 * grain(i, j) + 0.11 * grain(j, 5) - (i < 10 ? 0.12 : 0);
    } });
    for (let j = 0; j < n; j++) {
      if (j < 11 || j >= n - 11) continue;
      const face = (u: number, y: number) => polar(turn * (j + u) / n, 28.014, y);
      for (let i = 0; i < 84; i++) {
        const y = 0.42 + i * 0.435 + Math.floor(4 * grain(i, j)) * 0.087;
        const l = 0.48 * grain(j, i);
        const r = l + (1 - l) * (0.31 + 0.69 * grain(i + 4, j));
        const stain = grain(j, Math.floor(i / 7));
        const h = stain > 0.84 ? 0.24 : 0.063;
        const m = stain > 0.84 ? "pntMortar" : grain(i, j + 2) < 0.52 ? "pntClay" : "pntTufa";
        out.quad(m, face(l, y), face(r, y), face(r, y + h), face(l, y + h),
          (y < 14.8 ? 0.59 : 0.72) + 0.23 * grain(i + 3, j));
      }
    }
    for (let i = 2; i <= 14; i++) {
      const a = turn * i / 16;
      relieving(out, a, 29.34, 8.87, 6.37, 1.02, 63);
      relieving(out, a, 21.39, 9.04, 3.3, 0.92, 49);
      relieving(out, a, 30.34, 2.08, 1.2, 0.62, 21);
      const x = Math.cos(a);
      const z = Math.sin(a);
      const opening = (w: number, y: number, h: number, r: number, m: MaterialName, shade: number) => {
        out.block(m, [z * 27.94 - x * w / 2, y, centre + x * 27.94 + z * w / 2],
          [x * w, 0, -z * w], [0, h, 0], [z * r, 0, x * r], shade);
      };
      opening(1.18, 26.97, 2.84, 0.19, stone, 0.86);
      opening(0.95, 27.09, 2.59, 0.207, dark, 0.32);
      opening(1.38, 26.86, 0.16, 0.38, marble, 0.76);
      opening(1.34, 29.77, 0.23, 0.29, stone, 0.93);
      for (const s of signs) {
        const t = a + s * 0.0195;
        out.block(stone, polar(t - 0.002, 28.08, 27), [x * 0.11, 0, -z * 0.11],
          [0, 2.78, 0], [z * 0.16, 0, x * 0.16], 0.87);
      }
      for (let j = 0; j < 2; j++) {
        const t = a + 0.196 + j * 0.009;
        const w = 0.001 + grain(i, j) * 0.002;
        const y = 6.4 * grain(j, i);
        out.quad("pntMortar", polar(t - w, 28.02, y), polar(t + w, 28.02, y),
          polar(t + w, 28.02, 14.5), polar(t - w, 28.02, 14.5), 0.54 + 0.24 * grain(i, j));
      }
    }
    out.turned("pntMortar", [[28.24, 0], [28.24, 0.57], [28, 0.78]], 0, centre, n);
  } else {
    const sides = 16;
    for (let j = 0; j < sides; j++) {
      const a = turn * j / sides;
      const b = turn * (j + 1) / sides;
      let left = polar(a, 28, 0);
      let right = polar(b, 28, 0);
      const course = (m: MaterialName, r: number, y: number, shade: number) => {
        const l = polar(a, r, y);
        const h = polar(b, r, y);
        out.quad(m, left, right, h, l, shade);
        left = l;
        right = h;
      };
      course(brick, 28, 13.76, 0.84);
      course("pntMortar", 28.74, 14.8, 0.66);
      course(brick, 28, 25.72, 0.96);
      course(stone, 28.74, 26.76, 0.88);
      course(brick, 28, 37.21, 1);
      course("pntMortar", 29, 38.25, 0.88);
      course(lead, 24.8, 40.1, 0.96);
      course(lead, 23.5, 43.6, 0.82);
      course(lead, 20, 45.3, 0.96);
      course(lead, 18.1, 48.3, 0.86);
      course(lead, 12.32, 53.92, 0.98);
      course(lead, 4.79, 56.9, 1);
      course("pntBronze", 4.43, top, 1);
      course("pntBronze", 4.55, 55.7, 0.65);
      out.tri(dark, [0, floor, centre], polar(a, 21.65, floor), polar(b, 21.65, floor), 0.55);
    }
    return;
  }
  for (const y of [14.8, 26.76, 38.25]) {
    const crown = y > 30;
    const r = crown ? 29 : 28.74;
    const profile: Profile = [
      [27.98, y - 1.15], [28.16, y - 1.09], [28.16, y - 0.94], [28.31, y - 0.89],
      [28.31, y - 0.49], [r - 0.1, y - 0.38], [r - 0.1, y - 0.21], [r, y - 0.19],
      [r, y], [crown ? 27.3 : 27.98, y + 0.09],
    ];
    out.turned(crown || y < 20 ? "pntMortar" : stone, profile, 0, centre, n,
      (i) => i === 3 || i === 4 ? 0.45 : y < 20 ? 0.66 : 0.88);
    if (y < 20) continue;
    for (let i = 0; i < 176; i++) {
      const a = turn * i / 176;
      const x = Math.cos(a);
      const z = Math.sin(a);
      const w = 0.4 + grain(i, y) * 0.11;
      const d = r - 28.38;
      out.block(stone, [28.23 * z - x * w / 2, y - 0.89, centre + 28.23 * x + z * w / 2],
        [x * w, 0, -z * w], [0, 0.49, 0], [d * z, 0, d * x], 0.6 + grain(y, i) * 0.31);
    }
  }
}

// Seven ledges rise behind the parapet. The lead sheets run down from the bronze lip.
function roof(out: Builder): void {
  const n = 112;
  const steps = 7;
  for (let i = 0; i < steps; i++) {
    const r = 27.3 - 9.2 * i / steps;
    const y = 38.34 + 9.96 * i / steps;
    const h = 9.96 / steps;
    const next = r - 9.2 / steps;
    const lip = y + 0.64 * h;
    const profile: Profile = [
      [r, y], [r - 0.13, lip - 0.12], [r - 0.06, lip - 0.08], [r - 0.06, lip], [next, y + h],
    ];
    out.turned(lead, profile, 0, centre, n, (k, j) =>
      (k === 0 ? 0.86 : 0.95) + 0.05 * grain(i, Math.floor(j / 2)));
    for (let j = 0; j < 56; j++) {
      const a = turn * j / 56;
      out.quad("pntSeam", polar(a - 0.001, r + 0.015, y), polar(a + 0.001, r + 0.015, y),
        polar(a + 0.001, r - 0.115, lip - 0.12), polar(a - 0.001, r - 0.115, lip - 0.12));
      out.quad("pntSeam", polar(a - 0.001, r - 0.06, lip + 0.025), polar(a + 0.001, r - 0.06, lip + 0.025),
        polar(a + 0.001, next, y + h + 0.025), polar(a - 0.001, next, y + h + 0.025));
    }
  }
  const cap: Profile = [
    [18.1, 48.3], [17.22, 49.46], [16.32, 50.52], [15.39, 51.49], [14.41, 52.38], [13.39, 53.19],
    [12.32, 53.92], [11.2, 54.59], [10.05, 55.18], [8.87, 55.69], [7.66, 56.14],
    [6.43, 56.52], [5.17, 56.82], [4.79, 56.9],
  ];
  out.skin(lead, cap.map(([r, y]) => Array.from({ length: n }, (_, j) => polar(turn * j / n, r, y))),
    { shade: (i, j) => 0.9 + 0.1 * grain(Math.floor(i / 3), j) });
  for (let i = 0; i < 56; i++) {
    const a = turn * i / 56;
    for (let k = 1; k < cap.length; k++) {
      const [r, y] = cap[k - 1]!;
      const [s, h] = cap[k]!;
      const lo = polar(a, r, y + 0.08);
      const hi = polar(a, s, h + 0.08);
      out.quad("pntSeam", polar(a - 0.055 / r, r, y - 0.01), lo, hi, polar(a - 0.055 / s, s, h - 0.01));
      out.quad(lead, lo, polar(a + 0.055 / r, r, y - 0.01), polar(a + 0.055 / s, s, h - 0.01), hi);
    }
  }
  out.turned("pntBronze", [
    [4.79, 56.9], [5, 56.95], [5, 57.13], [4.79, 57.19], [4.79, 57.77],
    [4.94, 57.82], [4.94, top], [4.43, top], [4.43, 57.82], [4.49, 57.73],
    [4.49, 55.89], [4.41, 55.86], [4.41, 55.73], [4.55, 55.7],
  ], 0, centre, n);
}

// The five rings of coffers grow wider and deeper towards the spring of the dome.
function vault(out: Builder): void {
  const pitch = turn / 28;
  const point = (a: number, t: number, d: number) =>
    polar(a, (21.65 + d) * Math.sin(t), 31.75 + (24.5 + d) * Math.cos(t));
  const rings = [0.548, 0.681, 0.842, 1.039, 1.283, pi / 2];
  out.turned(marble, [[4.55, 55.7], [4.65, 55.61], [4.65, 55.51], [4.88, 55.51],
    [4.94, 55.58], [5.06, 55.54]], 0, centre, 112, (i) => i === 1 ? 0.68 : 1);
  out.turned(plaster, [[5, 55.55], [6.49, 55.12], [8.37, 54.34], [10.16, 53.38],
    [21.65 * Math.sin(rings[0]!), 31.75 + 24.5 * Math.cos(rings[0]!)]], 0, centre, 28, () => 0.95);
  for (let j = 0; j < 5; j++) {
    const start = rings[j]!;
    const rise = rings[j + 1]! - start;
    const levels = j === 0 ? 2 : j === 1 ? 3 : 4;
    const depth = 0.17 + j * 0.024;
    for (let i = 0; i < 28; i++) {
      const a = (i + 0.5) * pitch;
      const corners = (w: number, h: number, d: number) => {
        const l = a - pitch * w;
        const r = a + pitch * w;
        const centreT = 0.5 + 0.055 * d;
        const t = start + (centreT - h) * rise;
        const b = start + (centreT + h) * rise;
        return [point(l, t, d), point(r, t, d), point(r, b, d), point(l, b, d)];
      };
      let edge = corners(0.5, 0.5, 0);
      const band = (w: number, h: number, d: number, shade: number, vertical: boolean) => {
        const next = corners(w, h, d);
        for (let k = 0; k < 4; k++) {
          const b = (k + 1) % 4;
          const light = vertical ? (k === 0 ? 0.46 : k === 2 ? 1 : 0.74) : 1;
          out.quad(plaster, edge[k]!, edge[b]!, next[b]!, next[k]!, shade * light);
        }
        edge = next;
      };
      for (let k = 0; k < levels; k++) {
        const w = 0.366 + 0.009 * j - k * 0.21 / levels;
        const h = 0.39 + 0.006 * j - k * 0.2 / levels;
        band(w, h, k * depth, 0.99 - k * 0.045, false);
        band(w - 0.006, h - 0.006, (k + 1) * depth, 0.96 - k * 0.045, true);
      }
      out.quad(plaster, edge[0]!, edge[1]!, edge[2]!, edge[3]!, 0.68 + grain(i, j) * 0.08);
    }
  }
}

// The entrance and the gilded apse cut through the lower cornice.
function recess(out: Builder, s: number): void {
  const apse = s < 0;
  const width = 21.65 * Math.sin(pi / 12);
  const base = 21.65 * Math.cos(pi / 12);
  const reach = apse ? 5.16 : 0.9;
  const spring = 19.42;
  const p = (x: number, y: number, d: number): Vec3 => [-s * x, y, centre + s * (base + d)];
  const bowl = (a: number, t: number, d = 0) =>
    p((5.16 - d) * Math.sin(a) * Math.cos(t), spring + (8.8 - d) * Math.sin(t),
      (reach - d) * Math.cos(a) * Math.cos(t));
  const wall = (a: number, y: number, d: number) => p((5.16 - d) * Math.sin(a), y, (reach - d) * Math.cos(a));
  for (let i = 0; i < 32; i++) {
    const a = pi * (i / 32 - 0.5);
    const b = a + pi / 32;
    const arc = (t: number, r: number, d: number) =>
      p(r * Math.sin(t), spring + (8.8 + r - 5.16) * Math.cos(t), d);
    const crown = (t: number) => p(width * Math.sin(t), 30.84, 0);
    out.quad("pntPavonazzetto", arc(a, width, 0), arc(b, width, 0), crown(b), crown(a), 0.86);
    out.quad(stone, crown(a), crown(b), p(width * Math.sin(b), 31.75, 0),
      p(width * Math.sin(a), 31.75, 0), 0.72);
    for (const [r, next, d, back, m] of [
      [5.16, 5.16, 0, -0.27, stone], [5.16, 5.29, -0.27, -0.27, marble],
      [5.29, 5.35, -0.27, -0.1, "pntPorphyry"], [5.35, 5.5, -0.1, -0.15, marble],
      [5.5, width, -0.15, 0, "pntGreen"],
    ] as const) {
      out.quad(m, arc(a, r, d), arc(b, r, d), arc(b, next, back), arc(a, next, back), 0.94);
    }
    for (let k = 0; k < 9; k++) {
      const t = k * pi / 18;
      const u = t + pi / 18;
      if (k === 8) out.tri(apse ? "pntCoffer" : dark, bowl(a, t), bowl(b, t), p(0, spring + 8.8, 0), 0.82);
      else out.quad(apse ? "pntCoffer" : dark, bowl(a, t), bowl(b, t), bowl(b, u), bowl(a, u), 0.74 + k * 0.025);
    }
    out.quad(apse ? "pntPavonazzetto" : dark, wall(a, floor, 0), wall(b, floor, 0),
      wall(b, spring, 0), wall(a, spring, 0), 0.69 + grain(i, s) * 0.14);
    out.tri(stone, p(0, floor, 0), wall(b, floor, 0), wall(a, floor, 0));
    for (const [y, h, d, m] of [[1, 0.52, 0.15, stone], [14.1, 0.42, 0.1, "pntGreen"],
      [15.73, 0.68, 0.19, marble], [16.41, 1.34, 0.09, "pntPorphyry"], [17.75, 0.52, 0.25, stone],
      [18.27, 0.79, 0.36, marble], [19.06, 0.36, 0.19, "pntGilt"]] as const) {
      out.quad(m, wall(a, y, d), wall(b, y, d), wall(b, y + h, d), wall(a, y + h, d), 0.88);
      out.quad(m, wall(a, y, 0), wall(b, y, 0), wall(b, y, d), wall(a, y, d), 0.58);
    }
  }
  for (const side of signs) {
    out.pane(marble, p(side > 0 ? 5.16 : -width, floor, 0), [-s * (width - 5.16), 0, 0], [0, spring - floor, 0]);
    if (!apse) continue;
    for (const a of [0.46, 1.13]) {
      const [x, , z] = wall(side * a, floor, 0.28);
      out.turned(stone, [[0.58, floor], [0.58, 1.22], [0.45, 1.48], [0.41, 15.1],
        [0.6, 15.76], [0.6, 16.3]], x, z, 16, (_, j) => j % 2 ? 0.68 : 0.95);
    }
  }
  if (!apse) {
    const head = floor + doorHeight * (31.75 - floor) / 21.65;
    out.box("pntBronze", [-halfDoor, floor, centre + base + 0.32], [halfDoor, head, centre + base + 0.86], 0.61);
    for (let i = -7; i <= 7; i++) out.rib(stone, p(i * 0.3, head, 0.4), p(i * 0.3, 12.4, 0.4), 0.08, 0.1, [0, 0, -1]);
    return;
  }
  for (const [t, count, h] of [[0.21, 9, 0.19], [0.61, 7, 0.18], [0.99, 5, 0.17], [1.31, 3, 0.12]] as const) {
    for (let i = 0; i < count; i++) {
      const a = pi * ((i + 0.5) / count - 0.5);
      const gem = (k: number, r: number, d: number) => {
        const angle = (k + 1) * pi / 8;
        return bowl(a + 1.39 / count * r * Math.cos(angle), t + h * r * Math.sin(angle), d);
      };
      for (let k = 0; k < 8; k++) {
        const j = 2 * k;
        out.quad("pntBronze", gem(j, 1, 0.04), gem(j + 2, 1, 0.04), gem(j + 2, 0.84, 0.1), gem(j, 0.84, 0.1));
        out.quad("pntGilt", gem(j, 0.84, 0.1), gem(j + 2, 0.84, 0.1), gem(j + 2, 0.69, 0.07), gem(j, 0.69, 0.07));
        out.tri("pntBlue", bowl(a, t, 0.08), gem(j, 0.69, 0.07), gem(j + 2, 0.69, 0.07));
        out.quad("pntGilt", bowl(a, t, 0.19), gem(j, 0.19, 0.16), gem(j + 1, 0.58, 0.14), gem(j + 2, 0.19, 0.16));
      }
    }
  }
}

function hall(out: Builder): void {
  for (const s of signs) {
    recess(out, s);
    const arc = (r: number, y: number) => Array.from({ length: 41 }, (_, j) =>
      polar((s < 0 ? pi : 0) + pi / 12 + j * pi / 48, r, y));
    out.skin("pntPavonazzetto", [arc(21.65, 31.75), arc(21.65, floor)], { closed: false, shade: () => 0.82 });
    for (const [r, y, next, bottom, m] of [
      [21.67, 20.25, 20.94, 20.22, marble], [20.94, 20.22, 20.84, 19.75, marble],
      [20.84, 19.75, 21.19, 19.42, stone], [21.19, 19.42, 21.19, 18.18, "pntPorphyry"],
      [21.19, 18.18, 21.04, 18.14, stone], [21.04, 18.14, 21.04, 17.63, marble],
      [21.04, 17.63, 21.38, 17.38, stone], [21.38, 17.38, 21.38, 16.4, marble],
    ] as const) {
      out.skin(m, [arc(r, y), arc(next, bottom)], { closed: false, shade: () => next > r ? 0.55 : 0.93 });
    }
  }
  out.turned(marble, [[21.67, 31.75], [20.87, 31.75], [20.77, 31.54], [20.77, 31.37],
    [21.12, 31.21], [21.12, 30.92], [21.42, 30.74], [21.67, 30.72]], 0, centre, 112,
  (k) => k === 3 || k === 5 ? 0.49 : 0.94);
  for (let i = 0; i < 64; i++) {
    const a = turn * i / 64;
    const sin = Math.sin(a);
    const cos = Math.cos(a);
    const p = (x: number, y: number, d: number): Vec3 =>
      [(21.64 - d) * sin - x * cos, y, centre + (21.64 - d) * cos + x * sin];
    const panel = (m: MaterialName, x: number, w: number, y: number, h: number, d: number, shade = 1) => {
      out.pane(m, p(x - w / 2, y, d), [-cos * w, 0, sin * w], [0, h, 0], shade);
    };
    const axis = i % 32 === 0;
    if (i % 2 === 0 && i % 32 >= 4 && i % 32 <= 28) {
      const window = i % 4 === 0;
      const w = window ? 2.76 : 4.24;
      panel("pntPorphyry", 0, w + 0.24, 20.59, 9.76, 0.15);
      panel(marble, 0, w, 20.76, 9.43, 0.2);
      panel("pntGreen", 0, w - 0.29, 21.04, 8.82, 0.23);
      panel(stone, 0, w - 0.43, 21.17, 8.54, 0.26);
      panel(window ? dark : "pntPavonazzetto", 0, w - 0.68, 21.4, 8.08, 0.29, window ? 0.37 : 0.93);
      panel("pntGreen", 0, w, 30.05, 0.47, 0.32);
      panel(stone, 0, w - 0.18, 30.14, 0.29, 0.34);
      if (window) {
        panel("pntBlue", 0, 1.94, 21.41, 4.39, 0.31, 0.82);
        for (let k = -2; k <= 2; k++) panel("pntBronze", k * 0.36, 0.063, 21.42, 4.4, 0.35);
        for (let k = 1; k < 8; k++) panel("pntBronze", 0, 1.94, 21.42 + k * 0.55, 0.06, 0.36);
        for (const side of signs) {
          out.stick(marble, p(side * 1.12, 21.18, 0.38), p(side * 1.12, 29.71, 0.38), 0.17, 0.23);
        }
        out.stick(marble, p(-1.34, 21.26, 0.38), p(1.34, 21.26, 0.38), 0.32, 0.29);
        for (const s of signs) out.stick(marble, p(s * 1.55, 29.9, 0.38), p(0, 30.77, 0.38), 0.26, 0.2);
        out.stick(stone, p(-1.58, 29.86, 0.34), p(1.58, 29.86, 0.34), 0.41, 0.22);
      } else {
        for (const side of signs) {
          panel("pntGreen", 1.68 * side, 0.1, 21.51, 7.85, 0.33);
          panel(marble, 1.59 * side, 0.06, 21.59, 7.69, 0.34);
        }
        for (const y of [21.51, 29.26]) panel("pntGreen", 0, 3.36, y, 0.1, 0.34);
      }
    }
    if (i % 8 === 4) {
      panel("pntGreen", 0, 4.01, 1.47, 11.19, 0.32);
      panel(marble, 0, 3.75, 1.63, 10.87, 0.38);
      panel(dark, 0, 2.88, 2.28, 9.59, 0.42, 0.58);
      for (const side of signs) {
        const [x, , z] = p(side * 1.97, 0, 0.94);
        out.turned("pntRose", [[0.47, floor], [0.47, 2.16], [0.36, 2.42], [0.3, 11.27],
          [0.46, 11.86], [0.46, 12.16]], x, z, 12);
      }
      for (const y of [2.05, 12.19, 12.91]) out.stick(marble, p(-2.51, y, 0.83), p(2.51, y, 0.83), 1.34, 0.33);
      if (i % 16 === 4) {
        for (const side of signs) out.stick(stone, p(side * 2.56, 13.16, 0.97), p(0, 14.54, 0.97), 0.86, 0.28);
      } else {
        const arch = (k: number, r: number) => p(-r * Math.cos(pi * k / 16), 13.09 + r * 0.57 * Math.sin(pi * k / 16), 1.27);
        for (let k = 0; k < 16; k++) out.quad(marble, arch(k, 2.2), arch(k + 1, 2.2), arch(k + 1, 2.58), arch(k, 2.58));
      }
    }
    if (i % 8 !== 0) continue;
    if (!axis) {
      panel(dark, 0, 8.9, floor, 16.1, 0.68, 0.48);
      panel("pntBronze", 0, 8, 1, 15.11, 0.74, 0.72);
      out.block(marble, p(2.56, 16.58, 2.3), [5.12 * cos, 0, -5.12 * sin],
        [0, 0.82, 0], [2.2 * sin, 0, 2.2 * cos], 0.93);
    }
    for (const s of signs) {
      if (axis) {
        panel("pntGreen", s * 6.08, 0.69, 20.29, 10.08, 1.16);
        panel(marble, s * 6.08, 0.49, 20.41, 9.85, 1.2);
        panel("pntGreen", s * 6.08, 0.31, 20.59, 9.45, 1.23);
      }
      for (const x of axis ? [5.56, 7.05] : [1.72, 4.98, 7.05]) {
        const [cx, , cz] = p(x * s, 0, x > 6 ? 1.9 : 1.44);
        out.turned(x > 6 ? "pntRose" : stone, [[0.74, floor], [0.74, 1.17], [0.56, 1.38], [0.49, 15.41],
          [0.63, 15.84], [0.77, 16.24], [0.77, 16.58]], cx, cz, 12, (_, j) => j % 2 ? 0.94 : 0.72);
      }
      panel("pntGreen", s * 6.52, 3.11, 2.1, 11.85, 1.65);
      panel(marble, s * 6.52, 2.85, 2.35, 11.33, 1.68);
      panel("pntRose", s * 6.52, 2.55, 2.59, 10.85, 1.71);
    }
  }
  out.turned(stone, [[21.67, floor], [0.06, floor]], 0, centre, 64);
  out.pane(stone, [-0.08, floor, centre + 0.08], [0.16, 0, 0], [0, 0, -0.16]);
  for (let i = -5; i <= 5; i++) {
    for (let j = -5; j <= 5; j++) {
      const x = i * 3.38;
      const z = centre + j * 3.38;
      if (Math.hypot(i, j) > 5.75) continue;
      out.pane(marble, [x - 1.59, floor + 0.012, z + 1.59], [3.18, 0, 0], [0, 0, -3.18]);
      if ((i + j) % 2) {
        out.pane("pntGreen", [x - 1.19, floor + 0.024, z + 1.19], [2.38, 0, 0], [0, 0, -2.38]);
      } else {
        const edge = (a: number): Vec3 => [x + 1.34 * Math.sin(a), floor + 0.024, z + 1.34 * Math.cos(a)];
        for (let k = 0; k < 20; k++) {
          out.tri("pntPorphyry", [x, floor + 0.024, z], edge(turn * k / 20), edge(turn * (k + 1) / 20));
        }
      }
    }
  }
}

// Two staggered rows of acanthus curl out below the paired volutes.
function capital(out: Builder, x: number, z: number, shade: number): void {
  const scale = capitalHeight / 1.72;
  const at = (h: number) => neck + h * scale;
  out.turned(stone, [[0.66, neck], [0.72, at(0.1)], [0.74, at(0.68)], [0.84, at(1.12)],
    [1.01, at(1.45)], [1.05, at(1.52)]], x, z, 20, () => 0.58 * shade);
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 8; i++) {
      const a = (i + 0.5 * row) * pi / 4;
      const leaf = (u: number, h: number, r: number): Vec3 =>
        [x + Math.sin(a + u) * r, at(h + row * 0.43), z + Math.cos(a + u) * r];
      const offset = row * 0.09;
      let left = leaf(-0.1, 0.08, 0.71 + offset);
      let mid = leaf(0, 0.08, 0.75 + offset);
      let right = leaf(0.1, 0.08, 0.71 + offset);
      for (const [w, h, r] of [[0.28, 0.32, 0.78], [0.19, 0.39, 0.8], [0.29, 0.51, 0.84],
        [0.14, 0.63, 0.91], [0.08, 0.59, 1]] as const) {
        const l = leaf(-w, h, r + offset);
        const m = leaf(0, h + 0.045, r + offset + 0.076);
        const b = leaf(w, h, r + offset);
        out.quad(marble, left, mid, m, l, shade * 0.93);
        out.quad(stone, mid, right, b, m, shade);
        left = l;
        mid = m;
        right = b;
      }
    }
  }
  for (let i = 0; i < 4; i++) {
    const a = i * pi / 2;
    const p = (u: number, h: number, d: number): Vec3 =>
      [x + u * Math.cos(a) + d * Math.sin(a), at(h), z - u * Math.sin(a) + d * Math.cos(a)];
    for (const s of signs) {
      out.stick(stone, p(s * 0.23, 0.73, 0.69), p(s * 0.78, 1.43, 0.97), 0.17, 0.15, undefined, shade);
      const curl = (k: number, d: number) => {
        const t = k * 0.57 - 0.72;
        const r = 0.225 - k * 0.011 + d;
        return p(s * (0.83 + r * Math.sin(t)), 1.26 + r * Math.cos(t), 1.03 + d);
      };
      for (let k = 0; k < 13; k++) {
        const j = s > 0 ? k : k + 1;
        const b = s > 0 ? k + 1 : k;
        out.quad(marble, curl(j, -0.04), curl(b, -0.04), curl(b, 0.04), curl(j, 0.04), shade);
        if (k < 11) out.tri(stone, p(s * 0.83, 1.26, 0.88), curl(b, -0.04), curl(j, -0.04), 0.62 * shade);
      }
    }
  }
  for (const [r, y, h] of [[1.04, 1.46, 0.12], [1.12, 1.58, 0.14]] as const) {
    out.block(marble, [x - r, at(y), z - r], [2 * r, 0, 0], [0, h * scale, 0], [0, 0, 2 * r], shade);
  }
}

function colonnade(out: Builder, full: boolean): void {
  for (let row = 0; row < 3; row++) {
    const z = 40.04 - row * 5.79;
    for (const s of signs) {
      for (const u of row ? [6.44, 14.88] : [2.22, 6.44, 10.66, 14.88]) {
        const x = u * s;
        const granite = row || (s < 0 && u > 14) ? "pntRose" : "pntGrey";
        const shade = (row ? (u > 14 ? 0.76 : 0.51) : 0.98) - 0.09 * grain(x, row);
        if (!full) {
          const corner = (i: number, r: number, y: number): Vec3 =>
            [x + r * Math.sin(i * pi / 2), y, z + r * Math.cos(i * pi / 2)];
          for (let i = 0; i < 4; i++) {
            const l = corner(i, 0.71, neck);
            const h = corner(i + 1, 0.71, neck);
            const base = corner(i, 0.84, floor + 0.59);
            const next = corner(i + 1, 0.84, floor + 0.59);
            out.quad(stone, corner(i, 0.84, floor), corner(i + 1, 0.84, floor), next, base, shade);
            out.quad(granite, base, next, h, l, shade);
            out.quad(marble, l, h, corner(i + 1, 1.15, lintel), corner(i, 1.15, lintel), shade);
          }
          continue;
        }
        out.block(stone, [x - 1.02, floor, z - 1.02], [2.04, 0, 0], [0, 0.2, 0], [0, 0, 2.04], shade);
        out.turned(marble, [[0.92, 0.74], [1, 0.79], [1, 0.87], [0.88, 0.92], [0.83, 1],
          [0.91, 1.04], [0.91, 1.1], [0.75, floor + 0.59]], x, z, 20, () => shade);
        const shaft: Profile = [[0.761, floor + 0.59], [0.764, neck - 9.22], [0.75, neck - 6.2],
          [0.713, neck - 3.05], [0.665, neck - 0.16], [0.709, neck - 0.12], [0.709, neck]];
        out.turned(granite, shaft, x, z, 28, (k, j) => shade * (0.93 + 0.07 * grain(j, x + k)));
        if (!row || u > 14) {
          const vein = (a: number, y: number): Vec3 => {
            let k = 1;
            while (k < 4 && shaft[k]![1] < y) k++;
            const [r, low] = shaft[k - 1]!;
            const [end, high] = shaft[k]!;
            const radius = r + (end - r) * (y - low) / (high - low) + 0.008;
            return [x + radius * Math.sin(a), y, z + radius * Math.cos(a)];
          };
          for (let i = 0; i < 7; i++) {
            const start = 4.8 * grain(x, i) - 2.4;
            const y = 1.91 + grain(i, x) * 10.1;
            const seam = (k: number, top: boolean) => vein(start + k * 0.167,
              y + 0.28 * Math.sin(k * 0.43 + x) + 0.07 * grain(i + x, k) + (top ? 0.014 + 0.034 * grain(i, k) : 0));
            for (let k = 0; k < 11; k++) {
              out.quad(i % 3 ? "pntTufa" : "pntVein", seam(k, false), seam(k + 1, false),
                seam(k + 1, true), seam(k, true), shade * 0.91);
            }
          }
        }
        capital(out, x, z, shade);
      }
    }
  }
}

function threshold(out: Builder, full: boolean): void {
  if (!full) {
    out.box(stone, [-17.09, 0, 10], [17.09, floor, 42], 1, "-y");
    out.box("pntTufa", [-16.88, floor, 9.5], [16.88, 18.28, 22.74], 0.81, "+y");
    out.box(brick, [-16.88, 18.28, 9.5], [16.88, 27.86, 22.74], 0.9, "-y");
    out.pane(dark, [-3.9, floor, 22.75], [7.8, 0, 0], [0, 13.91 - floor, 0], 0.59);
    out.pane("pntBronze", [-halfDoor, floor, 22.76], [2 * halfDoor, 0, 0], [0, doorHeight, 0], 0.72);
    return;
  }
  out.box(stone, [-17.09, 0, 10], [17.09, 0.18, 42]);
  out.box(marble, [-16.81, 0.18, 10], [16.81, 0.36, 41.72]);
  out.box(stone, [-16.53, 0.36, 10], [16.53, floor, 41.44]);
  out.box(brick, [-16.75, 0, 8.9], [16.75, 27.61, 22.65], 0.9);
  out.box("pntTufa", [-17.24, 27.14, 8.9], [17.24, 27.86, 23.05]);
  out.box("pntTufa", [-16.88, floor, 9.5], [16.88, 18.28, 22.74], 0.81);
  out.box(dark, [-3.9, floor, 22.73], [3.9, 13.91, 22.91], 0.59);
  for (let i = -7; i <= 7; i++) {
    for (let j = 0; j < 9; j++) {
      out.pane(marble, [2.2 * i - 1.085, floor + 0.012, 41.42 - 2.07 * j], [2.17, 0, 0], [0, 0, -2.04],
        0.69 + grain(i, j) * 0.22 - 0.029 * j);
    }
  }
  for (let i = 0; i < 63; i++) {
    const y = 18.36 + i * 0.138;
    for (let j = -7; j <= 7; j++) {
      const x = 2.17 * j - 1.07 + 0.28 * grain(i, j);
      out.pane(grain(i, j) < 0.29 ? "pntTufa" : "pntClay", [x, y, 22.663],
        [1.29 + 0.56 * grain(j, i), 0, 0], [0, 0.086, 0], 0.73 + 0.2 * grain(i, j));
    }
  }
  for (const s of signs) {
    for (let i = 0; i < 15; i++) {
      const y = 0.6 + i * 1.17;
      let z = 9.54;
      for (let j = 0; z < 22.66; j++) {
        const len = Math.min(22.71 - z, 1.24 + 2.32 * grain(j + s, i));
        const worn = grain(i + s, j) < 0.32;
        const d = worn ? 0.067 : 0.15 + 0.045 * grain(i, j);
        out.block(worn ? "pntMortar" : "pntLime", [16.87 * s, y, z], [s * d, 0, 0],
          [0, 1.149, 0], [0, 0, len - 0.02], 0.76 + 0.18 * grain(i, j + s));
        z += len;
      }
    }
    for (let i = 0; i < 63; i++) {
      for (let j = 0; j < 6; j++) {
        const z = 9.21 + j * 2.19 + 0.38 * grain(i, j);
        out.pane(i % 3 ? "pntClay" : "pntMortar", [16.762 * s, 18.36 + i * 0.138, z + (s > 0 ? 1.69 : 0)],
          [0, 0, -s * 1.69], [0, 0.073, 0], 0.75 + 0.19 * grain(i, j));
      }
    }
    for (const z of [11.12, 20.86]) {
      out.box(stone, [16.83 * s - 0.38, floor, z - 0.81], [16.83 * s + 0.38, 14.42, z + 0.81]);
      for (const y of [0.71, 13.96, 14.44]) {
        out.box(marble, [16.83 * s - 0.53, y, z - 1.02], [16.83 * s + 0.53, y + 0.37, z + 1.02], 0.86);
      }
    }
    for (const z of [13.1, 18.23]) {
      for (const y of [18.82, 22.73]) {
        out.block(stone, [16.73 * s, y, z], [0.12 * s, 0, 0], [0, 2.12, 0], [0, 0, 1.23]);
        out.block(dark, [16.79 * s, y + 0.14, z + 0.13], [0.09 * s, 0, 0], [0, 1.85, 0], [0, 0, 0.97], 0.44);
      }
    }
    for (const x of [5.51, 15.43]) {
      out.box(marble, [s * x - 0.74, floor, 22.66], [s * x + 0.74, lintel, 23.22], 0.67);
      for (let j = -3; j <= 3; j++) {
        out.rib(stone, [s * x + j * 0.19, 1.12, 23.22], [s * x + j * 0.19, neck, 23.22], 0.098, 0.074, [0, 0, 1]);
      }
    }
    const x = s * 10.52;
    out.box(dark, [x - 3.21, 1.07, 22.72], [x + 3.21, 8.94, 22.79], 0.58);
    for (let i = 0; i < 28; i++) {
      const arc = (k: number, r: number): Vec3 => [x - r * Math.cos(pi * k / 28), 8.94 + r * Math.sin(pi * k / 28), 22.79];
      out.tri(dark, [x, 8.94, 22.79], arc(i + 1, 3.21), arc(i, 3.21), 0.56);
      out.quad(marble, arc(i, 3.21), arc(i + 1, 3.21), arc(i + 1, 3.61), arc(i, 3.61), 0.74);
    }
    const leaf = s * (halfDoor + 0.03) / 2;
    const halfLeaf = (halfDoor - 0.03) / 2;
    out.box("pntBronze", [leaf - halfLeaf, floor, 22.85], [leaf + halfLeaf, doorTop, 23], 0.72);
    for (let i = 0; i < 4; i++) {
      const y = floor + 0.28 + 1.8 * i;
      out.box(dark, [leaf - 0.9, y, 22.97], [leaf + 0.9, y + 1.57, 23.04], 0.51);
      out.box("pntBronze", [leaf - 0.77, y + 0.13, 23.02], [leaf + 0.77, y + 1.44, 23.13], 0.9);
    }
    for (const [u, w, d] of [[2.42, 0.39, 23.22], [2.91, 0.59, 23.14], [3.37, 0.33, 23.32]] as const) {
      out.box(marble, [s * u - w / 2, floor, 22.8], [s * u + w / 2, 11.83, d], 0.67);
    }
    out.stick("pntMortar", [0, 26.94, 22.77], [16.73 * s, 20.57, 22.77], 0.53, 0.46);
    out.stick("pntArch", [0, 26.46, 22.72], [16.73 * s, 20.09, 22.72], 0.32, 0.27);
    for (let j = 0; j < 16; j++) {
      out.block(stone, [s * 16.69, 26.47, 9.21 + 0.84 * j], [s * 0.48, 0, 0],
        [0, 0.4, 0], [0, 0, 0.35], 0.77 + 0.14 * grain(j, s));
    }
  }
  for (let i = -7; i <= 7; i++) {
    out.rib("pntBronze", [0.3 * i, doorTop, 22.9], [0.3 * i, 11.6, 22.9], 0.078, 0.13, [0, 0, 1]);
  }
  for (const y of [doorTop, 11.56, 12.2]) out.box(marble, [-4.11, y, 22.89], [4.11, y + 0.41, 23.51], 0.68);
  for (const y of [18.21, 19.76, 26.81]) {
    out.box("pntMortar", [-17.18, y, 8.91], [17.18, y + 0.43, 22.94], 0.75);
    for (let i = -19; i <= 19; i++) {
      out.block(stone, [i * 0.86 - 0.17, y - 0.34, 22.62], [0.34, 0, 0], [0, 0.36, 0], [0, 0, 0.32], 0.81);
    }
  }
}

function portico(out: Builder, full: boolean): void {
  const eave = lintel + 4;
  const ridge = eave + 6.39;
  const width = 16.87;
  const front = 41.16;
  const back = 22.6;
  const slope = (ridge - eave) / width;
  const bands = (m: MaterialName, w: number, y: number, h: number, z: number, shade: number) => {
    out.box(m, [-w, y, 39.12], [w, y + h, z], shade);
    out.box(m, [-w, y, back], [-13.92, y + h, 39.12], shade);
    out.box(m, [13.92, y, back], [w, y + h, 39.12], shade);
  };
  if (full) {
    out.box(dark, [-15.96, lintel + 0.98, back], [15.96, eave, 40.94], 0.55);
    let y = lintel;
    for (const [h, d, m, shade] of [
      [0.32, 0, marble, 0.89], [0.1, 0.065, stone, 0.7], [0.31, 0.09, marble, 0.94],
      [0.14, 0.13, stone, 0.76], [0.24, 0.17, marble, 1], [0.12, 0.23, stone, 0.76],
      [1.28, 0.1, stone, 0.98], [0.14, 0.21, marble, 1], [0.15, 0.32, stone, 0.77],
      [0.19, 0.36, marble, 0.97], [0.56, 0.29, dark, 0.87], [0.16, 0.77, stone, 0.9],
      [0.19, 0.84, marble, 0.98], [0.1, 0.89, stone, 0.95],
    ] as const) {
      bands(m, 15.98 + d, y, h, 41.02 + d, shade);
      y += h;
    }
    for (let i = -8; i <= 8; i++) {
      out.pane(stone, [i * 1.89 - 0.934, lintel + 1.25, 41.134], [1.868, 0, 0], [0, 1.24, 0], 0.84 + grain(i, 2) * 0.14);
      for (let k = 0; k < 13; k++) {
        const x = i * 1.89 - 0.92 + grain(k, i) * 1.4;
        const y = lintel + 1.29 + 1.1 * grain(i, k);
        out.tri("pntMortar", [x, y, 41.145], [x + 0.41, y + 0.05, 41.145],
          [x + 0.08, y + 0.062, 41.145], 0.82);
      }
    }
    for (const x of [-6.44, 6.44]) {
      out.box(stone, [x - 0.96, lintel, back], [x + 0.96, lintel + 1.21, 39.14], 0.55);
      out.box(marble, [x - 1.03, lintel + 0.76, back], [x + 1.03, lintel + 1.05, 39.14], 0.67);
    }
    for (let j = 0; j < 10; j++) {
      const z = back + 0.9 + 1.64 * j;
      out.block("pntBronze", [-14.09, lintel + 0.53, z], [28.18, 0, 0], [0, 0.5, 0], [0, 0, 0.31], 0.74);
      out.block(stone, [-14.09, lintel + 0.5, z - 0.04], [28.18, 0, 0], [0, 0.09, 0], [0, 0, 0.39], 0.46);
    }
    for (let i = -8; i <= 8; i++) {
      const x = i * 1.61;
      out.block("pntBronze", [x - 0.08, lintel + 0.74, back], [0.16, 0, 0], [0, 0.26, 0], [0, 0, 16.56], 0.83);
    }
  } else {
    out.box(stone, [-16.11, lintel, back], [16.11, lintel + 2.94, front], 1, "+y -z");
    out.box(marble, [-width, lintel + 2.94, back], [width, eave, 41.91], 0.94, "-z");
  }
  out.tri(stone, [-width, eave, front], [width, eave, front], [0, ridge, front], full ? 0.57 : 0.86);
  for (const s of signs) {
    const run: Vec3 = [s * width, eave - ridge, 0];
    if (!full) {
      const z = s > 0 ? front : back;
      out.pane("pntClay", [0, ridge, z], run, [0, 0, s * (back - front)], 0.81);
      out.pane(marble, [0, s > 0 ? ridge - 0.96 : ridge, front + 0.01], run, [0, s * 0.96, 0]);
      continue;
    }
    out.block("pntClay", [0, ridge - 0.12, back], run, [0, 0.29, 0], [0, 0, front - back + 0.17], 0.81);
    for (const [h, d, w, m, shade] of [
      [-1.46, 0.16, 0.13, stone, 0.67], [-1.33, 0.25, 0.19, marble, 0.98], [-1.14, 0.32, 0.17, stone, 0.82],
      [-0.97, 0.27, 0.55, dark, 0.79], [-0.42, 0.63, 0.15, marble, 0.96], [-0.27, 0.72, 0.29, stone, 0.94],
      [0.02, 0.79, 0.17, marble, 1], [0.19, 0.83, 0.11, "pntMortar", 0.89],
    ] as const) {
      const len = width + Math.min(0, h + 0.18) / slope;
      out.block(m, [0, ridge + h, front - 0.04], [s * len, -slope * len, 0], [0, w, 0], [0, 0, d + 0.04], shade);
    }
    for (let j = 0; j < 46; j++) {
      const z = back + 0.29 + j * 0.399;
      out.beam("pntClay", [0, ridge + 0.19, z], [s * width, eave + 0.19, z], 0.15, 0.15, undefined, 0.81 + grain(j, s) * 0.19);
    }
    for (let j = 1; j < 29; j++) {
      const x = j * 0.574;
      out.block("pntClay", [s * x, ridge + 0.17 - slope * x, back], [s * 0.054, -slope * 0.054, 0],
        [0, 0.041, 0], [0, 0, front - back], 0.64);
    }
    for (let i = 0; i < 21; i++) {
      const x = 0.34 + 0.681 * i;
      out.block(stone, [s * x, ridge - 0.99 - slope * x, front + 0.17], [s * 0.29, -0.29 * slope, 0],
        [0, 0.59, 0], [0, 0, 0.48], 0.89);
      out.block(marble, [s * (x - 0.043), ridge - 0.59 - slope * (x - 0.043), front + 0.22],
        [s * 0.376, -0.376 * slope, 0], [0, 0.15, 0], [0, 0, 0.48]);
    }
  }
  if (!full) return;
  out.tube("pntClay", [0, ridge + 0.21, back], [0, ridge + 0.21, front + 0.52], 0.35);
  for (let row = 0; row < 8; row++) {
    const y = eave + 0.032 + 0.64 * row;
    const half = (ridge - 1.37 - y) / slope;
    const h = Math.min(0.618, ridge - 1.4 - y);
    const inner = half - h / slope;
    let x = -half;
    for (let i = 0; x < half; i++) {
      const end = x + 1.88 + 1.45 * grain(row, i);
      const right = end > inner - 0.28 ? half : end;
      out.quad(stone, [x, y, 41.18], [right - 0.018, y, 41.18], [Math.min(right, inner) - 0.018, y + h, 41.18],
        [Math.max(x, -inner), y + h, 41.18], 0.84 + 0.14 * grain(row, i));
      x = right;
    }
  }
  for (let j = 0; j < 940; j++) {
    const x = (grain(j, 7) - 0.5) * 24;
    const y = eave + 0.16 + 4.52 * grain(j, 11);
    if (y + Math.abs(x) * slope > ridge - 1.62) continue;
    const r = 0.016 + grain(j, 2) ** 3 * 0.068;
    out.quad(dark, [x - r, y, 41.196], [x + r, y - r * 0.37, 41.196],
      [x + r * 0.66, y + r, 41.196], [x - r * 0.84, y + r * 1.7, 41.196], 0.73);
    if (r > 0.058) out.tri(marble, [x - r, y, 41.197], [x - r, y - r * 0.48, 41.197],
      [x + r, y - r * 0.37, 41.197], 0.9);
  }
  for (const wall of [0, -1, 1]) {
    const count = wall ? 26 : 47;
    const p = (u: number, y: number, d: number): Vec3 =>
      wall ? [wall * (16.27 + d), lintel + y, 31.91 - wall * u] : [u, lintel + y, 41.31 + d];
    const axis: Vec3 = wall ? [0, 0, -wall] : [1, 0, 0];
    const face: Vec3 = wall ? [wall, 0, 0] : [0, 0, 1];
    for (let i = 0; i < count; i++) {
      const u = (i - (count - 1) / 2) * 0.695;
      for (const [y, w, h, d] of [[2.89, 0.24, 0.21, 0.24], [3.07, 0.29, 0.38, 0.42], [3.35, 0.39, 0.13, 0.5]] as const) {
        out.block(marble, p(u - w / 2, y, -0.04), [axis[0] * w, 0, axis[2] * w], [0, h, 0],
          [face[0] * d, 0, face[2] * d], 0.72 + 0.21 * grain(i, y));
      }
      for (let k = -1; k <= 1; k++) {
        const v = u + k * 0.23;
        out.rib(stone, p(v, 2.65, 0.035), p(v, 2.84, 0.035), 0.127, 0.105, face);
      }
    }
  }
}

// Both profiles meet at the floor and at the underside of the bronze rim.
const outside: Profile = [[0, plinth], [floor, floorLevel], [38.25, plinth + 30.4], [55.7, oculus], [top, height]];
const inside: Profile = [[0, plinth], [floor, floorLevel], [31.75, floorLevel + 21.65], [55.7, oculus], [top, height]];

function settle(mesh: Mesh, heights: Profile): Mesh {
  const step = (y: number) => Math.max(1, heights.findIndex(([from], i) => i > 0 && y <= from));
  const rise = (i: number) => (heights[i]![1] - heights[i - 1]![1]) / (heights[i]![0] - heights[i - 1]![0]);
  const real = (y: number) => {
    const i = step(y);
    return heights[i]![1] - (heights[i]![0] - y) * rise(i);
  };
  for (const { positions, normals, copies } of mesh.groups) {
    if (copies) {
      for (let i = 0; i < copies.length; i += 13) {
        const y = copies[i + 10]!;
        copies[i + 10] = real(y);
        for (const k of [1, 4, 7]) copies[i + k] = real(y + copies[i + k]!) - real(y);
      }
      continue;
    }
    for (let i = 1; i < positions.length; i += 3) {
      const [x, y, z] = [normals[i - 1]!, normals[i]! / rise(step(positions[i]!)), normals[i + 1]!];
      const size = Math.hypot(x, y, z) || 1;
      normals.splice(i - 1, 3, x / size, y / size, z / size);
      positions[i] = real(positions[i]!);
    }
  }
  return mesh;
}

function build(detail: Detail): Mesh {
  const full = detail === "full";
  const base = new Builder();
  const sides = full ? 112 : 16;
  const radius = full ? 28.24 : 28;
  base.turned(stone, [[radius, 0], [radius, plinth]], 0, centre, sides);
  base.box(stone, [-17.09, 0, 9.5], [17.09, plinth, 42], 1, "-y");
  const shell = new Builder();
  const room = new Builder();
  const porch = new Builder();
  drum(shell, full);
  if (full) {
    roof(shell);
    vault(room);
    hall(room);
  } else {
    room.turned(dark, [[4.55, 55.7], [11.2, 52.7], [18, 45.4], [21.65, 31.75], [21.65, floor]],
      0, centre, sides, () => 0.55);
  }
  threshold(porch, full);
  colonnade(porch, full);
  portico(porch, full);
  return { groups: [
    ...base.done().groups,
    ...settle(shell.done(), outside).groups,
    ...settle(room.done(), inside).groups,
    ...settle(porch.done(), [[0, plinth], [top, plinth + top]]).groups,
  ] };
}

export const pantheon: Landmark = {
  id: "pantheon",
  name: { en: "Pantheon", ja: "パンテオン" },
  place: { en: "Rome, Italy", ja: "イタリア・ローマ" },
  year: 126,
  height,
  heights: { architectural: height },
  heightSource: {
    en: "English Wikipedia gives 58 m in the infobox and 43.3 m from the floor to the oculus in the text. The dome is 1.2 m thick there. A display base puts the floor at 13.5 m.",
    ja: "ウィキペディア英語版の表では高さ58m、本文では床から天窓まで43.3mで、天窓の縁の厚さは1.2mです。展示用の台を置き、床の高さを13.5mにしました。",
  },
  at: { lon: 12.4768, lat: 41.8986 },
  turn: 0,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Mohammad Reza Domiri Ganji (CC BY-SA 4.0), NikonZ7II (CC BY-SA 4.0), Bengt Nyman (CC BY 2.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのMohammad Reza Domiri Ganji（CC BY-SA 4.0）、NikonZ7II（CC BY-SA 4.0）、Bengt Nyman（CC BY 2.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "Traced from photographs of the porch columns, the brick arches and the five rings of recesses around the opening in the dome.",
      ja: "写真を見ながら、入口の柱、れんがのアーチ、ドームの天窓を囲む5列のくぼみをなぞりました。",
    },
  },
  tags: ["monument", "temple", "rome", "italy"],
  status: "real",
  setting: { surroundings: "plaza", light: "flood", lamp: "#ffbe70" },
  build,
};
