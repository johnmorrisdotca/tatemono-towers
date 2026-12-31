import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

const face = "danielJohnsonDamFace";
const pier = "danielJohnsonDamPier";
const crest = "danielJohnsonDamCrest";
const seal = "danielJohnsonDamSeal";
const road = "danielJohnsonDamRoad";
const rail = "danielJohnsonDamRail";
const steel = "danielJohnsonDamSteel";
const glass = "danielJohnsonDamGlass";
const rock = "danielJohnsonDamRock";
const ledge = "danielJohnsonDamLedge";
const moss = "danielJohnsonDamMoss";
const fir = "danielJohnsonDamFir";
const lake = "danielJohnsonDamLake";
const river = "danielJohnsonDamRiver";
const height = 172;
const deck = 168;
const pitch = 76.2;
const shoulder = 91.5;
const half = 657;
const signs = [-1, 1];
const axis = (i: number) => shoulder + pitch * i;
const nose = (y: number) => (167 - y) * 0.7;
const thickness = (y: number) => 3 + 19.5 * (167 - y) / 167;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const shelves = [[0, 51, 66, 83, 102, 115, 125, 134], [0, 47, 68, 87, 103, 116, 126, 134]];
const flare = (y: number) => Math.max(0, 132 - y) * 0.046;
const throat = (y: number) => 80.772 - Math.min(y, 84) * 0.034;
const foot = (s: number, i: number) => shelves[s < 0 ? 0 : 1]![i]!;

function grain(i: number): number {
  const v = Math.sin(i * 18.739 + 7.19) * 43758.5453;
  return v - Math.floor(v);
}

// Each pour follows the slope of the vault up to the curved edge of the spandrel.
type Surface = (u: number, y: number, offset?: number) => Vec3;

function courses(out: Builder, m: MaterialName, p: Surface, low: number, high: number, seed: number, tone: number): void {
  const count = Math.ceil((high - low) / 1.72);
  const joint = grain(seed) * 0.09;
  for (let j = 0; j < count; j++) {
    const y = mix(low, high, j / count);
    const top = mix(low, high, (j + 1) / count);
    const line = j % 2 ? top - 0.055 : top;
    const shade = tone * (0.99 - joint + 0.095 * grain(seed * 17 + j));
    out.quad(m, p(0, y), p(1, y), p(1, line), p(0, line), shade);
    if (line < top) out.quad(m, p(0, line), p(1, line), p(1, top), p(0, top), shade * 0.63);
  }
  if (high - low < 1) return;
  out.quad(m, p(0, low, 0.025), p(0.009, low, 0.025), p(0.009, high, 0.025), p(0, high, 0.025), tone * 0.68);
  for (let j = 0; j < 8; j++) {
    const k = seed * 9 + j;
    const u = 0.04 + grain(k) * 0.73;
    const w = 0.013 + grain(k + 113) ** 3 * 0.18;
    const y = j < 3 ? high : mix(low, high, 0.03 + 0.97 * grain(k + 53));
    const bottom = Math.max(low, y - 1.3 - grain(k + 71) ** 2 * 32);
    const d = 0.035 + j * 0.004;
    const pale = grain(k + 41) > 0.7;
    out.quad(m, p(u, bottom, d), p(u + w * 0.24, bottom, d), p(u + w, y, d), p(u, y, d), pale ? 1.18 : tone * 0.74);
    if (pale) out.tri(m, p(u + w, y, d), p(u + w, bottom, d), p(u + w + 0.014, y, d), 1.24);
  }
  if (m !== face) return;
  for (let i = 0; i < 3; i++) {
    const k = seed * 11 + i;
    const u = grain(k) * 0.65;
    const y = mix(low, high, grain(k + 11) * 0.82);
    const t = Math.min(high, y + 1.6 + 3.4 * grain(k + 25));
    const d = 0.075 + i * 0.006;
    out.quad(m, p(u, y, d), p(u + 0.32, y, d), p(u + 0.32, t, d), p(u, t, d), 1.04 + grain(k + 61) * 0.13);
  }
}

// The smaller vaults have pale arched enclosures across their lower ends.
function enclosure(out: Builder, full: boolean, x: number, base: number, radius: number): void {
  const n = full ? 24 : 6;
  const rise = Math.min(21, (162 - base) * 0.42);
  const back = nose(base) - (132 - base) * 0.94 + 2.6;
  const p = (dx: number, h: number, d = 0): Vec3 => [x + dx, base + h, back + h * 0.22 + d];
  const top = (t: number) => 1.8 + rise * Math.sqrt(1 - t * t);
  for (let i = 0; i < n; i++) {
    const a = 2 * i / n - 1;
    const b = 2 * (i + 1) / n - 1;
    const l = radius * a;
    const r = radius * b;
    const h = top(a);
    const k = top(b);
    out.quad(seal, p(l, 0), p(r, 0), p(r, k), p(l, h), 0.96 + 0.04 * grain(i));
    if (!full) continue;
    for (const f of [0.36, 0.69]) {
      out.quad(seal, p(l, h * f, 0.08), p(r, k * f, 0.08), p(r, k * f + 0.14, 0.08), p(l, h * f + 0.14, 0.08), 0.74);
    }
    out.quad(seal, p(l, h), p(r, k), p(r, k, -3), p(l, h, -3), 0.72);
    out.quad(steel, p(l, h, -3), p(r, k, -3), p(r, 0, -3), p(l, 0, -3), 0.63);
    out.quad(crest, p(l, h - 1.15, 0.25), p(r, k - 1.15, 0.25), p(r, k, 0.25), p(l, h, 0.25));
    out.quad(crest, p(l, h, 0.25), p(r, k, 0.25), p(r, k), p(l, h));
    out.quad(seal, p(l, 0, 0.02), p(l + 0.054, 0, 0.02), p(l + 0.054, h - 1, 0.02), p(l, h - 1, 0.02), 0.61);
    if (Math.min(h, k) > 9) out.quad(seal, p(l, 7, 0.04), p(r, 7, 0.04), p(r, 7.14, 0.04), p(l, 7.14, 0.04), 0.58);
  }
  if (!full) return;
  for (const s of signs) {
    const edge = s * radius;
    const a = p(edge, 0);
    const b = p(edge, 0, -3);
    const c = p(edge, 1.8, -3);
    const d = p(edge, 1.8);
    if (s > 0) out.quad(seal, a, b, c, d);
    else out.quad(seal, b, a, d, c);
    const dx = (radius - 5) * s;
    out.box(pier, p(dx - 2.15, 0, -0.3), p(dx + 2.15, 4.4, 0.7));
    out.pane(steel, p(dx - 1.65, 0, 1.67), [3.3, 0, 0], [0, 3.92, 0], 0.6);
    for (let j = 1; j < 9; j++)
      out.pane(rail, [x + dx - 1.6, base + j * 0.43, back + 1.69], [3.2, 0, 0], [0, 0.06, 0], 0.5);
    out.box(steel, p(dx - 2.3, 4.23, 0.1), p(dx + 2.3, 4.53, 1.82));
  }
}

function vault(out: Builder, full: boolean, index: number): void {
  const great = index === 0;
  const x = great ? 0 : Math.sign(index) * (axis(Math.abs(index) - 1) + pitch / 2);
  const base = foot(index, Math.abs(index));
  const spring = great ? 84 : 132;
  const radius = (y: number) => great ? throat(y) : 32.3 - flare(y);
  const rise = great ? 77 : 30.5;
  const n = great ? (full ? 44 : 14) : (full ? 20 : 8);
  const angle = (i: number) => Math.PI * (i / n - 0.5);
  const head = (i: number) => spring + rise * Math.cos(angle(i));
  const edge = (i: number, y: number) => x + radius(y) * Math.sin(angle(i));
  for (let i = 0; i < n; i++) {
    const a = head(i);
    const b = head(i + 1);
    const span = (u: number, y: number) => mix(edge(i, y), edge(i + 1, y), u);
    const p: Surface = (u, y, d = 0) => [span(u, y), y, nose(y) - 0.94 * (mix(a, b, u) - y) + d];
    const q: Surface = (u, y, d = 0) => [span(u, y), y, nose(y) + d];
    const seed = (index + 7) * 109 + i;
    const shade = (great ? 1.08 : 0.97) - 0.075 * Math.abs(Math.sin(angle(i + 0.5))) ** 3;
    if (!full) {
      out.quad(face, p(0, base), p(1, base), p(1, b), p(0, a), shade);
      out.quad(pier, q(0, a), q(1, b), q(1, 167), q(0, 167));
      continue;
    }
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    courses(out, face, p, base, spring, seed, shade);
    if (lo > spring + 0.01) courses(out, face, p, spring, lo, seed + 801, shade * 0.96);
    out.tri(face, p(0, lo), p(1, lo), a > b ? p(0, a) : p(1, b), shade * 0.92);
    out.tri(pier, a < b ? q(0, a) : q(1, b), q(1, hi), q(0, hi), 0.98);
    courses(out, pier, q, hi, 167, seed + 3, 1);
    out.quad(pier, q(0, a, 0.08), q(1, b, 0.08), q(1, b + 0.32, 0.08), q(0, a + 0.32, 0.08), 1.1);
    out.quad(face, p(0, a - 0.65, 0.08), p(1, b - 0.65, 0.08), p(1, b, 0.08), p(0, a, 0.08), 0.61);
    const back = (u: number, y: number) => p(u, y, -thickness(y));
    out.quad(pier, back(1, base), back(0, base), back(0, spring), back(1, spring), 0.8);
    if (i > 0) out.tri(pier, back(1, spring), back(0, spring), back(0, a), 0.8);
    if (i + 1 < n) out.tri(pier, back(1, spring), back(0, a), back(1, b), 0.8);
    out.quad(pier, q(1, b, -thickness(b)), q(0, a, -thickness(a)), q(0, 167, -3), q(1, 167, -3), 0.83);
  }
  if (!great) enclosure(out, full, x, base, radius(base));
}

function landing(out: Builder, x: number, base: number, width: number): void {
  const h = base + 13.2;
  const z = nose(h);
  const w = width / 2 + 1.4;
  out.box(steel, [x - w, h - 0.52, z - 2.4], [x + w, h, z + 1.7]);
  for (const s of signs) {
    for (const y of [0.52, 1.07]) {
      out.stick(rail, [x + w * s, h + y, z - 2.4], [x + w * s, h + y, z + 1.65], 0.09);
    }
    for (const dz of [-2.3, -0.4]) out.stick(steel, [x + w * s, h, z + dz], [x + w * s, h + 1.1, z + dz], 0.11);
    out.stick(steel, [x + s * 0.94, base + 0.05, nose(base) + 0.55], [x + s * 0.94, h, z + 0.55], 0.15);
    out.stick(rail, [x + s * 0.94, base + 1, nose(base) + 0.55], [x + s * 0.94, h + 1, z + 0.55], 0.09);
    for (let i = 0; i <= 4; i++) {
      const y = base + i * 3.3;
      out.stick(steel, [x + s * 0.94, y, nose(y) + 0.55], [x + s * 0.94, y + 1, nose(y) + 0.55], 0.09);
    }
  }
  for (let i = 0; i <= 8; i++) {
    const u = x + w * (i / 4 - 1);
    out.stick(steel, [u, h, z + 1.65], [u, h + 1.1, z + 1.65], 0.1);
  }
  for (const y of [0.52, 1.07]) out.stick(rail, [x - w, h + y, z + 1.65], [x + w, h + y, z + 1.65], 0.09);
  for (let i = 0; i < 44; i++) {
    const y = base + i * 0.3;
    out.block(rail, [x - 0.93, y, nose(y) - 0.04], [1.86, 0, 0], [0, 0.12, 0], [0, 0, 0.68], 0.82);
  }
}

function buttress(out: Builder, full: boolean, s: number, i: number): void {
  const inside = (y: number) => i === 0 ? throat(y) : axis(i) - 5.8 - flare(y);
  const outside = (y: number) => axis(i) + 5.8 + flare(y);
  const base = foot(s, i);
  const p: Surface = (u, y, d = 0) => [s * mix(inside(y), outside(y), s > 0 ? u : 1 - u), y, nose(y) + d];
  const levels = i === 0 ? [base, 84, 132, 167] : [base, 132, 167];
  const back = (u: number, y: number): Vec3 => [p(u, y)[0], y, -3 - (167 - y) * 0.56];
  for (let j = 1; j < levels.length; j++) {
    const lo = levels[j - 1]!;
    const hi = levels[j]!;
    if (full) {
      courses(out, pier, p, lo, hi, 307 + s * axis(i) + j, 0.99);
      for (const u of [0.055, 0.485, 0.925]) {
        out.quad(pier, p(u, lo, 0.11), p(u + 0.02, lo, 0.11), p(u + 0.02, hi, 0.11), p(u, hi, 0.11), 1.19);
        out.quad(pier, p(u - 0.01, lo, 0.11), p(u, lo, 0.11), p(u, hi, 0.11), p(u - 0.01, hi, 0.11), 0.63);
      }
    } else {
      out.quad(pier, p(0, lo), p(1, lo), p(1, hi), p(0, hi));
    }
    out.quad(pier, p(1, lo), back(1, lo), back(1, hi), p(1, hi), 0.8);
    out.quad(pier, back(0, lo), p(0, lo), p(0, hi), back(0, hi), 0.8);
    out.quad(pier, back(1, lo), back(0, lo), back(0, hi), back(1, hi), 0.8);
  }
  const h = base + 13.2;
  if (full) landing(out, s * (inside(h) + outside(h)) / 2, base, outside(h) - inside(h));
  if (i !== 0) return;
  const y = foot(s, 1);
  const a: Vec3 = [s * outside(132), 132, nose(132)];
  const b: Vec3 = [s * outside(y), y, nose(y)];
  const c: Vec3 = [s * (outside(y) + 0.27 * (132 - y)), y, nose(y)];
  const d: Vec3 = [s * outside(y), y, nose(y) - 39];
  out.tri(pier, a, s > 0 ? b : c, s > 0 ? c : b, 0.97);
  out.tri(pier, a, s > 0 ? c : d, s > 0 ? d : c, 0.76);
  if (full) {
    for (let j = 1; j < 6; j++) {
      const x = mix(b[0], c[0], j / 6);
      out.tri(pier, [a[0], a[1], a[2] + 0.08], [x - 0.22, y, b[2] + 0.08], [x + 0.22, y, b[2] + 0.08], j % 2 ? 1.15 : 0.7);
    }
  }
}

function roadway(out: Builder, full: boolean): void {
  out.box(crest, [-half, 167, -5.7], [half, deck, 2.7]);
  out.box(road, [-half, deck, -4.9], [half, deck + 0.08, 1.9]);
  out.box(crest, [467, deck, -5.45], [475, height - 0.4, -0.3]);
  out.box(steel, [466.6, height - 0.4, -5.8], [475.4, height, 0.12]);
  if (!full) {
    out.quad(pier, [half, 162, nose(162) - thickness(162)], [-half, 162, nose(162) - thickness(162)], [-half, 167, -3], [half, 167, -3]);
    return;
  }
  out.box(steel, [-half, 166.64, 0], [half, 167, 2.2]);
  out.box(rail, [-half, deck - 0.24, 2.7], [half, deck, 2.96]);
  for (let i = -54; i <= 54; i++) {
    out.pane(seal, [i * 12 - 2.1, deck + 0.1, -1.41], [4.2, 0, 0], [0, 0, -0.18]);
  }
  for (const z of [-5.47, -0.26]) {
    for (let j = 0; j < 4; j++) {
      const x = 467.16 + j * 1.96;
      out.block(glass, [x, 169.17, z - 0.06], [1.8, 0, 0], [0, 1.96, 0], [0, 0, 0.12]);
    }
  }
  for (const x of [466.94, 474.94]) {
    out.block(glass, [x, 169.17, -5.28], [0.12, 0, 0], [0, 1.96, 0], [0, 0, 4.81]);
  }
  for (const s of signs) {
    const z = -1.5 + s * 3.78;
    out.box(crest, [-half, deck, z - 0.37], [half, deck + 0.4, z + 0.37]);
    for (const h of [0.85, 1.45]) out.stick(rail, [-half, deck + h, z], [half, deck + h, z], 0.11);
    for (let i = 0; i <= 328; i++) {
      const x = half * (i / 164 - 1);
      out.stick(steel, [x, deck + 0.37, z], [x, deck + 1.48, z], 0.12);
    }
    out.pane(seal, [-half, deck + 0.1, z - s * 0.75], [2 * half, 0, 0], [0, 0, -0.14]);
  }
  for (let i = -19; i <= 19; i++) {
    const x = 33.9 * i;
    out.tube(steel, [x, deck + 0.36, 2.27], [x, height - 0.33, 2.27], 0.16);
    out.stick(rail, [x, height - 0.54, 2.27], [x, height - 0.24, 1.02], 0.12);
    out.box(steel, [x - 0.32, height - 0.26, 0.54], [x + 0.32, height, 1.48]);
    out.box("danielJohnsonDamLamp", [x - 0.27, height - 0.37, 0.6], [x + 0.27, height - 0.25, 1.41]);
  }
}

function bench(out: Builder, full: boolean, s: number, i: number): void {
  const base = foot(s, i);
  const outer = i === 7 ? half : axis(i);
  const inner = axis(i - 1);
  const left = s > 0 ? inner : -outer;
  const right = s > 0 ? outer : -inner;
  const z = nose(base) + 9;
  out.box(rock, [left, 0, -103], [right, base, z], 0.87, "+y");
  out.quad(ledge, [left, base, z], [right, base, z], [right, base, -103], [left, base, -103]);
  if (i === 7) {
    const a = s > 0 ? inner + 5.8 : -half;
    const b = s > 0 ? half : -inner - 5.8;
    out.quad(pier, [a, base, nose(base)], [b, base, nose(base)], [b, 167, 0], [a, 167, 0], 0.97);
    if (full) out.quad(pier, [b, base, -23], [a, base, -23], [a, 167, -3], [b, 167, -3]);
  }
  if (!full) return;
  out.pane(road, [left, base + 0.03, z - 1], [right - left, 0, 0], [0, 0, -5.7], 1.24);
  if (i < 7) {
    const mid = s * (inner + pitch / 2);
    const far = nose(base) - (132 - base) * 0.94 + 2;
    for (const side of signs) {
      const gate = mid + side * (27.3 - flare(base));
      out.quad(ledge, [mid - 5, base + 0.05 + side * 0.012, z - 5], [mid + 5, base + 0.05 + side * 0.012, z - 5],
        [gate + 3, base + 0.05 + side * 0.012, far], [gate - 3, base + 0.05 + side * 0.012, far], 0.93);
    }
    for (let j = 0; j < 6; j++) {
      const x = mid - 26 + j * 10;
      out.stick(steel, [x, base, z - 0.7], [x, base + 6.5, z - 0.7], 0.14);
      out.block(rail, [x - 0.23, base + 6.4, z - 1.4], [0.46, 0, 0], [0, 0.22, 0], [0, 0, 0.86]);
    }
  }
  const n = 12;
  const point = (j: number, row: number): Vec3 => {
    const k = 719 * i + j * 13 + s * 67;
    const x = mix(left, right, j / n);
    if (!row) return [x, base, z];
    if (row === 1) return [x, base - grain(k) * 1.7, z + 2 + 5 * grain(k + 1)];
    if (row === 2) return [x, base - 7 - 11 * grain(k + 2), z + 7 + 7 * grain(k + 3)];
    return [x, 0, z + 23 + 22 * grain(k + 4)];
  };
  for (let j = 0; j < n; j++) {
    for (let r = 0; r < 3; r++) {
      const a = point(j, r + 1);
      const b = point(j + 1, r + 1);
      const c = point(j + 1, r);
      const d = point(j, r);
      out.tri(r === 0 ? moss : rock, a, b, c, 0.66 + 0.34 * grain(j + i * 23 + r));
      out.tri(r === 1 ? ledge : moss, a, c, d, 0.77 + 0.22 * grain(j * 5 + r));
    }
  }
  for (const j of [0, n]) {
    const a: Vec3 = [point(j, 0)[0], 0, z];
    for (let r = 0; r < 3; r++) out.tri(rock, a, point(j, j ? r : r + 1), point(j, j ? r + 1 : r), 0.72);
  }
}

function spruce(out: Builder, p: Vec3, k: number): void {
  const [x, y, z] = p;
  const h = Math.min(171 - y, 6 + 12 * grain(k) + (z > 274 ? 4 : 0));
  const phase = grain(k + 61) * Math.PI;
  const ring = (i: number, r: number, dy: number): Vec3 => [
    x + r * Math.cos(phase + i * Math.PI / 2), y + dy, z - r * Math.sin(phase + i * Math.PI / 2),
  ];
  const tone = 0.79 + 0.34 * grain(k + 87);
  for (let j = 0; j < 3; j++) {
    const r = h * (0.32 - 0.076 * j);
    const b = h * 0.23 * j;
    for (let i = 0; i < 4; i++) {
      out.tri(fir, ring(i, r, b), ring(i + 1, r, b), [x, y + h * (0.54 + j * 0.23), z], tone * (0.84 + 0.09 * j));
    }
  }
}

const bend = (z: number) => z < 93 ? 0 : 12 * Math.sin((z - 93) / 30) + 0.079 * (z - 93);

function valley(out: Builder, full: boolean): void {
  const xs = full ? [0, 33, 52, 73, 83, 93, 113, 160, 237, 325, 445, 548, 611, 647, 692, 754]
    : [0, 33, 52, 83, 93, 113, 237, 325, 445, 548, 611, 647, 692, 754];
  const zs = [-338, -263, -211, -103, 0, 93, 147, 191, 218, 278, 294, 314, 338];
  const roadbed = [0, 0, 0, 0, 0, 47, 31, 21, 14.55, 14.55, 14, 9, 0];
  const divisions = full ? 3 : 1;
  const sample = (points: number[], i: number) => {
    const j = Math.floor(i / divisions);
    return i % divisions ? mix(points[j]!, points[j + 1]!, i % divisions / divisions) : points[j]!;
  };
  const nx = (xs.length - 1) * divisions;
  const nz = (zs.length - 1) * divisions;
  for (const s of signs) {
    const point = (i: number, j: number): Vec3 => {
      const k = i * 149 * s + j;
      const u = sample(xs, i);
      const v = sample(zs, j);
      const path = s > 0 && v >= 93 && u >= 83 && u <= 93;
      const jitter = i % divisions && !path ? 2.6 * (grain(k) - 0.5) : 0;
      const x = u + jitter;
      const z = v + (v < -103 ? (1 - Math.abs(v + 211) / 140) * (10 * Math.cos(x / 64) + 8 * Math.sin(x / 37)) : 0);
      const shift = bend(v) + (v >= 93 ? 13 * Math.max(0, (147 - v) / 54) : 0);
      const inlet = v < 0 ? (1 - Math.cos(v / 45)) * (12 + 4 * s) : 0;
      const bank = x - inlet * Math.max(0, 1 - Math.abs(x - 611) / 63);
      const px = s * bank + shift * Math.min(1, Math.max(0, (237 - x) / 144));
      if (i === nx || j === 0 || j === nz) return [px, 0, z];
      if (path) return [px, sample(roadbed, j), z];
      const ridge = 6 * Math.sin(x / 54 + s * z / 62) + 4 * Math.sin(x / 22 - z / 45);
      const rough = ridge + 3.8 * (grain(k + 6) - 0.5);
      const shore = 38 + 6 * Math.sin(z / 37 + s) + 2 * Math.sin(z / 13);
      let h = Math.max(0, Math.min((x - shore) * 0.65, x * 0.21 + rough));
      if (v >= 93) {
        const swell = Math.sin(Math.PI * (v - 93) / 245);
        h += swell * Math.min(1, h / 30) * (9 + ridge - 6 * s);
        h *= 1 - 0.58 * ((v - 93) / 245) ** 1.55;
        if (s > 0 && x <= 325 && v >= 218 && v <= 278) h = Math.min(13.9, h);
      }
      if (x > 548) {
        const rim = 166 + 3 * Math.sin(v / 31 + s) + grain(k);
        const slope = Math.min(rim, 115 + (x - 548) * 0.86 + rough);
        h = Math.max(h, slope * (v < 0 ? 1 : 1 - 0.86 * (v / 338) ** 1.45));
        if (u >= 611 && v <= 0) h = rim + 0.8;
      }
      if (v <= -211) h = 167.5 + 2 * Math.cos(x / 47 + v / 35) + 1.4 * grain(k);
      if (v < -263) h *= (v + 338) / 75;
      if (x > 692) h *= (754 - x) / 62;
      return [px, Math.min(171, Math.max(0, h)), z];
    };
    const facet = (a: Vec3, b: Vec3, c: Vec3, k: number, i: number, j: number) => {
      const steep = Math.max(a[1], b[1], c[1]) - Math.min(a[1], b[1], c[1]);
      const x = (a[0] + b[0] + c[0]) / 3;
      const y = (a[1] + b[1] + c[1]) / 3;
      const z = (a[2] + b[2] + c[2]) / 3;
      const grove = Math.sin(x / 41 + z / 38) + 0.67 * Math.cos(z / 22 - x / 19);
      const cut = steep > 57 / divisions || Math.abs(x) > 699 || z < -266;
      const wooded = grove > -0.64 || Math.abs(x) > 560 || z < -185;
      const m = cut ? (grove > 1.15 ? ledge : rock) : wooded ? fir : moss;
      const shade = (cut ? 0.73 : 0.95) + 0.09 * grove + grain(k + 92) * (cut ? 0.19 : 0.09);
      out.tri(m, a, s > 0 ? b : c, s > 0 ? c : b, shade);
      if (!full || i < 5 || i > 40 || j < 15 || j > 34 || y < 3 || y > 144 || cut) return;
      if (s > 0 && x < 310 && z > 184 && z < 304) return;
      if (s > 0 && i >= 9 && i <= 18) return;
      if (!wooded && grain(k + 45) > 0.24) return;
      spruce(out, [x, y, z], k);
      if (i % 2) spruce(out, [mix(x, a[0], 0.65), mix(y, a[1], 0.65), mix(z, a[2], 0.65)], k + 379);
    };
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < nz; j++) {
        const a = point(i, j);
        const b = point(i, j + 1);
        const c = point(i + 1, j + 1);
        const d = point(i + 1, j);
        const k = i * s * 247 + j;
        if (s > 0 && sample(xs, i) >= 83 && sample(xs, i) < 93 && sample(zs, j) >= 93) {
          out.quad(road, b, c, d, a, 1.33);
          if (full && sample(xs, i) === 83) {
            if (b[1] === 0) out.stick(steel, b, [b[0], 0.89, b[2]], 0.14);
            out.stick(steel, a, [a[0], a[1] + 0.89, a[2]], 0.14);
            out.stick(rail, [a[0], a[1] + 0.82, a[2]], [b[0], b[1] + 0.82, b[2]], 0.21);
          }
          continue;
        }
        facet(a, b, c, k, i, j);
        facet(a, c, d, k + 531, i, j);
      }
    }
  }
  out.quad(lake, [-613, 163, 0], [613, 163, 0], [613, 163, -231], [-613, 163, -231]);
  out.quad(river, [-78, 0.12, 338], [115, 0.12, 338], [86, 0.12, -61], [-86, 0.12, -61]);
  if (!full) return;
  for (let i = 0; i < 320; i++) {
    const z = 313 * grain(3 * i + 1) + 20;
    const x = bend(z) + 68 * grain(3 * i) - 34;
    const w = 1.3 + grain(3 * i + 2) ** 3 * 12;
    out.tri("danielJohnsonDamRipple", [x, 0.147, z], [x + w, 0.147, z + 0.28], [x + w * 0.4, 0.147, z - 0.19], 0.6 + grain(i) * 0.34);
  }
}

function powerhouse(out: Builder, full: boolean): void {
  out.box(rock, [116, 0, 218], [226, 14, 277]);
  out.box(ledge, [115, 14, 217], [227, 14.6, 278]);
  out.box(rail, [128, 14.6, 230], [209, 34, 259], 0.92);
  out.box(steel, [127.5, 34, 229.5], [209.5, 34.8, 259.5]);
  out.box(pier, [126, 14.6, 252], [166, 28, 268]);
  out.box(steel, [125.5, 28, 251.5], [166.5, 28.6, 268.5]);
  for (const y of [17.4, 22.9]) {
    out.pane(glass, [129, y, 268.04], [33, 0, 0], [0, 2.96, 0]);
    if (full) for (let i = 0; i <= 22; i++) out.block(rail, [129 + 1.5 * i, y, 268], [0.11, 0, 0], [0, 3, 0], [0, 0, 0.19]);
  }
  if (!full) return;
  for (let j = 0; j < 22; j++) {
    const x = 167 + j * 1.86;
    out.pane(glass, [x, 28.8, 259.06], [1.72, 0, 0], [0, 3.25, 0]);
    out.rib(rail, [x, 14.6, 259], [x, 34, 259], 0.11, 0.17, [0, 0, 1]);
  }
  for (let i = 0; i < 3; i++) {
    const x = 173 + i * 13;
    out.box(steel, [x - 4.4, 14.6, 259], [x + 4.4, 24.6, 259.5]);
    for (let j = 0; j < 14; j++) out.block(rail, [x - 4, 14.6 + j * 0.67, 259.45], [8, 0, 0], [0, 0.57, 0], [0, 0, 0.18], 0.76);
  }
  for (const z of [263, 273]) {
    out.stick(steel, [169, 14.75, z], [223, 14.75, z], 0.34);
    for (const s of signs) out.stick(steel, [215 + s * 3, 14.8, z], [215 + s, 26, z], 0.57);
  }
  out.box(rail, [213, 25.7, 261], [217, 27.1, 275]);
  out.box(steel, [213.5, 27.1, 266], [216.5, 28.6, 269]);
  for (const x of [214.6, 215.4]) out.stick(steel, [x, 20, 267.5], [x, 26, 267.5], 0.09);
  out.box(steel, [214, 19, 267], [216, 20, 268]);

  out.box(rock, [226, 0, 226], [288, 15, 272]);
  out.box(ledge, [225.8, 15, 225.8], [288.2, 15.5, 272.2]);
  out.box(ledge, [101, 0, 262], [124, 14.57, 275]);
  out.pane(road, [103, 14.63, 272], [23, 0, 0], [0, 0, -7], 1.24);
  for (const z of [232, 249, 266]) {
    for (const x of [231, 257, 283]) {
      out.box(pier, [x - 1.6, 15.5, z - 1.6], [x + 1.6, 16.4, z + 1.6]);
      for (const s of signs) {
        out.stick(rail, [x + s, 16.4, z], [x + s, 39, z], 0.28);
        for (let j = 0; j < 6; j++) {
          const y = 16.4 + j * 3.5;
          out.stick(rail, [x + s, y, z], [x - s, y + 3.5, z], 0.14);
        }
      }
      if (x === 283) continue;
      for (const y of [35.6, 37.4]) out.stick(rail, [x, y, z], [x + 26, y, z], 0.26);
      for (let j = 0; j < 10; j++) {
        const u = x + 2.6 * j;
        out.stick(rail, [u, 35.6 + 1.8 * (j % 2), z], [u + 2.6, 37.4 - 1.8 * (j % 2), z], 0.16);
      }
      out.box(steel, [x + 7, 15.5, z - 2.2], [x + 19, 20.7, z + 2.2], 1.18);
      for (const dx of [9, 13, 17]) {
        out.tube(steel, [x + dx, 20.7, z], [x + dx, 24.4, z], 0.61);
        out.tube(glass, [x + dx, 32.5, z], [x + dx, 35.6, z], 0.49);
        out.stick(steel, [x + dx, 24.4, z], [x + dx, 32.5, z], 0.095);
        if (z < 266) {
          out.stick(steel, [x + dx, 32.5, z], [x + dx, 31.6, z + 8.5], 0.11);
          out.stick(steel, [x + dx, 31.6, z + 8.5], [x + dx, 32.5, z + 17], 0.11);
        }
      }
    }
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  valley(out, full);
  for (const s of signs) {
    for (let i = 0; i < 7; i++) {
      bench(out, full, s, i + 1);
      buttress(out, full, s, i);
    }
  }
  for (let i = -6; i <= 6; i++) vault(out, full, i);
  roadway(out, full);
  powerhouse(out, full);
  return out.done();
}

export const danielJohnsonDam: Landmark = {
  id: "daniel-johnson-dam",
  name: { en: "Daniel-Johnson Dam", ja: "ダニエル・ジョンソン・ダム" },
  place: { en: "Canada", ja: "カナダ" },
  year: 1970,
  height,
  heights: { architectural: 214 },
  heightSource: {
    en: "English Wikipedia gives 214 m from the foundation. The height above the river is estimated from photographs.",
    ja: "ウィキペディア英語版では基礎から214mです。川からの高さは写真から推定しました。",
  },
  at: { lon: -68.72444444, lat: 50.64666667 },
  turn: 162,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Bouchecl (CC BY-SA 3.0), unknown (Public domain), Bouchecl 20:49, 11 August 2007 (UTC) (CC BY-SA 3.0), Bouchecl 20:56, 11 August 2007 (UTC) (CC BY-SA 3.0), Bouchecl 20:59, 11 August 2007 (UTC) (CC BY-SA 3.0), Alain Mélançon (CC BY-SA 4.0), Calvin411 (CC BY-SA 4.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのBouchecl（CC BY-SA 3.0）、unknown（パブリックドメイン）、Bouchecl 20:49, 11 August 2007 (UTC)（CC BY-SA 3.0）、Bouchecl 20:56, 11 August 2007 (UTC)（CC BY-SA 3.0）、Bouchecl 20:59, 11 August 2007 (UTC)（CC BY-SA 3.0）、Alain Mélançon（CC BY-SA 4.0）、Calvin411（CC BY-SA 4.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "I followed the wide central arch, six smaller arches on each bank and the sloping supports in the photographs and estimated the height above the river.",
      ja: "写真を見て、中央の大きなアーチと両岸に六つずつ並ぶ小さなアーチ、斜めの支えをなぞり、川からの高さを推定しました。",
    },
  },
  tags: ["dam", "hydroelectric", "quebec", "canada"],
  setting: { surroundings: "rock", light: "flood", lamp: "#fff9df" },
  build,
};
