import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

const glass = "avengersTowerGlass";
const sky = "avengersTowerSkyGlass";
const lobby = "avengersTowerLobbyGlass";
const spandrel = "avengersTowerSpandrel";
const blind = "avengersTowerBlind";
const silver = "avengersTowerSilver";
const steel = "avengersTowerSteel";
const graphite = "avengersTowerGraphite";
const bronze = "avengersTowerBronze";
const gold = "avengersTowerGold";
const stone = "avengersTowerLimestone";
const granite = "avengersTowerGranite";
const roof = "avengersTowerRoof";
const shadow = "avengersTowerShadow";
const height = 424;
const pi = Math.PI;
const signs = [-1, 1];

// Half-width, half-depth and the cut across each corner of a floor.
interface Plate {
  y: number;
  w: number;
  d: number;
  cut: number;
  x: number;
  z: number;
  bow: number;
}

function plate(y: number, w: number, d: number, cut: number, x = 0, z = 0, bow = 0): Plate {
  return { y, w, d, cut, x, z, bow };
}

function rim(p: Plate, y: number, extra = 0): Plate {
  return plate(y, p.w + extra, p.d + extra, p.cut + extra * (2 - Math.SQRT2), p.x, p.z, p.bow);
}

function mix(a: Vec3, b: Vec3, t: number): Vec3 {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function corner({ x, y, z, w, d, cut }: Plate, i: number): Vec3 {
  switch (i % 8) {
    case 0: return [x - w + cut, y, z + d];
    case 1: return [x + w - cut, y, z + d];
    case 2: return [x + w, y, z + d - cut];
    case 3: return [x + w, y, z - d + cut];
    case 4: return [x + w - cut, y, z - d];
    case 5: return [x - w + cut, y, z - d];
    case 6: return [x - w, y, z - d + cut];
    default: return [x - w, y, z + d - cut];
  }
}

function edge(p: Plate, i: number, t: number, offset = 0): Vec3 {
  const [x, y, z] = mix(corner(p, i), corner(p, i + 1), t);
  const bow = i === 0 ? p.bow * (1 - Math.abs(2 * t - 1)) : 0;
  return [x + offset * Math.sin(i * pi / 4), y, z + bow + offset * Math.cos(i * pi / 4)];
}

function elevations(a: Plate, b: Plate): [number, number, number][] {
  const sides: [number, number, number][] = [];
  if (a.bow || b.bow) sides.push([0, 0, 0.5], [0, 0.5, 1]);
  else sides.push([0, 0, 1]);
  for (let i = 1; i < 8; i++) sides.push([i, 0, 1]);
  return sides;
}

function band(out: Builder, a: Plate, b: Plate, material: MaterialName, shade = 1): void {
  for (const [i, l, r] of elevations(a, b)) {
    out.quad(material, edge(a, i, l), edge(a, i, r), edge(b, i, r), edge(b, i, l), shade);
  }
}

function lid(out: Builder, p: Plate, material: MaterialName, underside = false): void {
  for (let i = 0; i < 8; i++) {
    const a = corner(p, i);
    const b = corner(p, i + 1);
    out.tri(material, [p.x, p.y, p.z], underside ? b : a, underside ? a : b, underside ? 0.68 : 1);
  }
}

function parapet(out: Builder, p: Plate, h: number): void {
  const top = rim(p, p.y + h);
  band(out, p, top, steel);
  band(out, top, rim(top, top.y, -0.34), silver);
  band(out, rim(top, top.y, -0.34), rim(p, p.y, -0.34), graphite);
}

function railing(out: Builder, p: Plate): void {
  for (let i = 0; i < 8; i++) {
    const a = corner(p, i);
    const b = corner(p, i + 1);
    const count = Math.ceil(Math.hypot(a[0] - b[0], a[2] - b[2]) / 2.2);
    for (let j = 0; j < count; j++) {
      const [x, y, z] = mix(a, b, j / count);
      out.stick(steel, [x, y, z], [x, y + 1.2, z], 0.078);
    }
    for (const h of [0.44, 0.82, 1.2]) {
      out.stick(h === 1.2 ? silver : steel, [a[0], p.y + h, a[2]], [b[0], p.y + h, b[2]], h === 1.2 ? 0.09 : 0.036);
    }
  }
}

// The mullions follow the changing width of the bays between transfer floors.
function curtain(out: Builder, a: Plate, b: Plate, floors: number, material: MaterialName, full: boolean, plant = false): void {
  const h = (b.y - a.y) / floors;
  for (const [i, from, to] of elevations(a, b)) {
    const start = edge(a, i, from);
    const end = edge(a, i, to);
    const length = Math.hypot(end[0] - start[0], end[2] - start[2]);
    const normal: Vec3 = [(start[2] - end[2]) / length, 0, (end[0] - start[0]) / length];
    const at = (t: number, y: number, depth = 0) => {
      const u = from + t * (to - from);
      return mix(edge(a, i, u, depth), edge(b, i, u, depth), y / (b.y - a.y));
    };
    const tone = i % 2 ? 0.84 : from === 0.5 ? 1.05 : 1;
    if (!full) {
      out.quad(material, start, end, edge(b, i, to), edge(b, i, from), tone * (0.82 + b.y / 1150));
      continue;
    }
    const bays = Math.max(3, Math.round(length / (a.y < 18 ? 1.96 : 1.62)));
    const sill = h > 5 ? 0.34 : 0.55;
    for (let f = 0; f < floors; f++) {
      const y = f * h;
      const head = y + h - 0.2;
      const seed = a.y + y + i * 23 + a.x + from * 17;
      const light = 0.83 + (a.y + y) / 910;
      const vent = plant && f === floors - 1;
      out.quad(spandrel, at(0, y), at(1, y), at(1, y + sill), at(0, y + sill), light);
      out.quad(graphite, at(0, head), at(1, head), at(1, y + h), at(0, y + h), 0.72);
      out.rib(steel, at(0, y + sill, -0.02), at(1, y + sill, -0.02), 0.11, 0.19, normal);
      out.rib(vent ? silver : graphite, at(0, head, -0.025), at(1, head, -0.025), 0.15, vent ? 0.58 : 0.2, normal);
      if (vent) {
        out.quad(shadow, at(0, y + sill), at(1, y + sill), at(1, head), at(0, head));
        for (let j = 0; j < 8; j++) {
          const level = y + sill + (j + 0.5) * (head - y - sill) / 8;
          out.rib(steel, at(0, level), at(1, level), 0.12, 0.32, normal);
        }
        continue;
      }
      for (let j = 0; j < bays; j++) {
        const l = j / bays;
        const r = (j + 1) / bays;
        const office = Math.floor((j + f % 3) / (f % 2 ? 3 : 4));
        const hash = Math.sin(seed * 12.9898 + office * 78.233) * 43758.5453;
        const room = hash - Math.floor(hash);
        const ripple = Math.cos(j * 2.37 + seed * 0.41);
        const shade = tone * light * (0.91 + room * 0.15 + ripple * 0.035);
        out.quad(material, at(l, y + sill), at(r, y + sill), at(r, head), at(l, head), shade);
        if (room > 0.79 && h === 4) {
          const foot = head - 0.35 - (room - 0.79) * 7.2 - ripple * 0.09;
          out.quad(blind, at(l, foot, 0.04), at(r, foot, 0.04), at(r, head, 0.04), at(l, head, 0.04), shade * 0.73);
        }
      }
    }
    for (let j = 0; j < bays; j++) {
      const t = j / bays;
      const crest = from === 0.5 && j === 0;
      const fin = j % 4 === 0 && i % 2 === 0;
      out.rib(fin ? silver : steel, at(t, 0, -0.035), at(t, b.y - a.y, -0.035),
        crest ? 0.65 : j === 0 ? 0.32 : fin ? 0.19 : 0.082, crest ? 0.92 : fin ? 0.54 : 0.24, normal);
    }
  }
}

function corners(out: Builder, a: Plate, b: Plate, full: boolean): void {
  for (let i = 1; i < 8; i += 2) {
    const section = full ? [
      [0.21, -0.05, steel], [0.26, 0.69, graphite], [0.34, 1.54, silver],
      [0.41, 1.62, silver], [0.43, 1.21, steel], [0.48, 1.21, graphite],
      [0.52, 1.26, gold], [0.57, 1.21, graphite], [0.59, 1.62, steel],
      [0.66, 1.54, silver], [0.74, 0.69, silver], [0.79, -0.05, graphite],
    ] as const : [[0.22, 0, steel], [0.35, 1.55, silver], [0.65, 1.55, steel], [0.78, 0, silver]] as const;
    let lo = edge(a, i, section[0][0], section[0][1]);
    let hi = edge(b, i, section[0][0], section[0][1]);
    for (const [t, depth, metal] of section.slice(1)) {
      const nextLo = edge(a, i, t, depth);
      const nextHi = edge(b, i, t, depth);
      out.quad(metal, lo, nextLo, nextHi, hi);
      out.tri(steel, edge(b, i, 0.5, 0.12), hi, nextHi);
      lo = nextLo;
      hi = nextHi;
    }
  }
}

// Each pair of side fins sweeps back past the occupied floors and folds in at its tip.
type Fin = readonly [y: number, inner: number, z: number, chord: number, depth: number];

function fins(out: Builder, x: number, rows: readonly Fin[], full: boolean): void {
  const folds = full ? [
    [0, 1, steel], [0.46, 0.94, silver], [0.91, 0.66, silver], [1, 0.37, silver],
    [0.89, 0.31, steel], [0.89, 0.09, graphite], [0.94, 0, gold],
    [0.89, -0.09, bronze], [0.89, -0.31, graphite], [1, -0.37, steel],
    [0.91, -0.66, silver], [0.46, -0.94, silver], [0, -1, steel],
    [-0.06, 0, steel],
  ] as const : [[0, 1, graphite], [1, 0.42, silver], [1, -0.42, steel], [0, -1, silver]] as const;
  for (const s of signs) {
    const point = (row: Fin, j: number): Vec3 => {
      const [y, inner, z, chord, depth] = row;
      const [u, v] = folds[j % folds.length]!;
      return [x + s * (inner + u * depth), y, z + v * chord / 2];
    };
    for (let r = 1; r < rows.length; r++) {
      const a = rows[r - 1]!;
      const b = rows[r]!;
      for (let j = 0; j < folds.length; j++) {
        const left = s > 0 ? j : j + 1;
        const right = s > 0 ? j + 1 : j;
        const metal = folds[(j + 1) % folds.length]![2];
        out.quad(metal, point(a, left), point(a, right), point(b, right), point(b, left));
        if (r === rows.length - 1) {
          out.tri(silver, [x + s * (b[1] + b[4] / 2), b[0], b[2]], point(b, left), point(b, right));
        }
      }
    }
  }
}

// The lift core faces the rear, between two projecting metal piers.
function core(out: Builder, a: Plate, b: Plate, full: boolean): void {
  const back = (p: Plate, t: number, depth: number) => edge(p, 4, t, depth);
  out.quad(graphite, back(a, 0.33, 0.64), back(a, 0.67, 0.64), back(b, 0.67, 0.64), back(b, 0.33, 0.64));
  for (const s of signs) {
    const t = 0.5 + s * 0.17;
    const outer = t + s * 0.06;
    const left = Math.min(t, outer);
    const right = Math.max(t, outer);
    out.quad(steel, back(a, left, 1.35), back(a, right, 1.35), back(b, right, 1.35), back(b, left, 1.35));
    for (const u of [left, right]) {
      const d = u === t ? 0.64 : 0;
      const l = u === left ? d : 1.35;
      const r = u === left ? 1.35 : d;
      out.quad(silver, back(a, u, l), back(a, u, r), back(b, u, r), back(b, u, l));
    }
    if (full) out.rib(bronze, back(a, t, 1.31), back(b, t, 1.31), 0.23, 0.32, [0, 0, -1]);
  }
  if (!full) return;
  for (let j = 1; j < 8; j++) {
    const t = 0.33 + j * 0.34 / 8;
    out.rib(j === 4 ? silver : steel, back(a, t, 0.62), back(b, t, 0.62), 0.13, 0.39, [0, 0, -1]);
  }
  for (let y = a.y; y < b.y; y += 4) {
    const p = (t: number, h: number) => mix(back(a, t, 0.67), back(b, t, 0.67), (y + h - a.y) / (b.y - a.y));
    out.quad(lobby, p(0.33, 1), p(0.67, 1), p(0.67, 3.7), p(0.33, 3.7));
    for (const h of [0.2, 0.49, 0.78]) out.rib(steel, p(0.33, h), p(0.67, h), 0.11, 0.27, [0, 0, -1]);
  }
}

function shaft(out: Builder, levels: readonly Plate[], full: boolean): void {
  for (let k = 1; k < levels.length; k++) {
    const a = levels[k - 1]!;
    const b = levels[k]!;
    curtain(out, a, b, (b.y - a.y) / 4, glass, full, k < levels.length - 1 && k % 2 === 1);
    if (a.x === 0) core(out, a, b, full);
    corners(out, a, b, full);
    if (full && k < levels.length - 1) {
      band(out, rim(b, b.y - 0.46, 0.32), rim(b, b.y - 0.12, 0.63), steel);
      band(out, rim(b, b.y - 0.12, 0.63), rim(b, b.y + 0.12, 0.63), silver);
      band(out, rim(b, b.y + 0.12, 0.63), rim(b, b.y + 0.17, -0.07), graphite);
    }
  }
}

function entrance(out: Builder, x: number, full: boolean): void {
  const w = x ? 8 : 15;
  out.box(steel, [x - w, 5.62, 38.5], [x + w, 6.08, 46]);
  if (!full) return;
  out.box(bronze, [x - w - 0.08, 5.73, 45.98], [x + w + 0.08, 6.01, 46.1]);
  for (let j = -w + 1; j < w; j += 2) {
    out.block(graphite, [x + j - 0.92, 6.08, 39.1], [1.84, 0, 0], [0, 0.06, 0], [0, 0, 6.5]);
    out.block(sky, [x + j - 0.85, 6.14, 39.2], [1.7, 0, 0], [0, 0.04, 0], [0, 0, 6.3], 0.78);
    out.stick(gold, [x + j, 5.61, 40], [x + j, 5.61, 45.5], 0.1, 0.065);
  }
  for (const s of signs) {
    for (const t of [0.42, 0.89]) {
      out.stick(steel, [x + s * t * w, 7.99, 40], [x + s * t * w, 6.08, 45.3], 0.095);
    }
    const doors = x ? 1 : 3;
    for (let i = 0; i < doors; i++) {
      const u = x + s * (1.55 + i * 3.1);
      out.box(graphite, [u - 1.55, 0, 38.8], [u + 1.55, 3.48, 39.49]);
      for (const side of signs) {
        const v = u + side * 0.735;
        out.box(lobby, [v - 0.69, 0.11, 39.48], [v + 0.69, 3.32, 39.53], 1.18);
        const pull = v - side * 0.53;
        out.stick(bronze, [pull, 0.76, 39.68], [pull, 1.87, 39.68], 0.065);
        for (const h of [0.87, 1.76]) out.stick(bronze, [pull, h, 39.52], [pull, h, 39.68], 0.045);
      }
      out.box(gold, [u - 1.5, 3.39, 39.49], [u + 1.5, 3.45, 39.57]);
    }
  }
}

function podium(out: Builder, full: boolean): void {
  const base = plate(0, 81, 39, 11);
  const cornice = plate(8, 84, 42, 12);
  const top = rim(cornice, 18);
  curtain(out, base, rim(base, 8), 1, lobby, full);
  lid(out, cornice, graphite, true);
  curtain(out, cornice, top, 2, glass, full);
  lid(out, top, roof);
  for (const x of [-60, 0, 60]) {
    entrance(out, x, full);
    if (!full) continue;
    const w = x ? 4 : 12;
    for (const side of signs) {
      const u = x + side * w;
      out.box(granite, [u - 0.76, 0, 39], [u + 0.76, 0.64, 41.9]);
      out.box(bronze, [u - 0.49, 0.64, 39], [u + 0.49, 5.62, 41.5]);
      out.box(gold, [u - 0.18, 0.91, 41.49], [u + 0.18, 5.36, 41.54]);
    }
  }
  for (let i = 0; i < 8; i++) {
    const n = i % 4 === 0 ? 18 : i % 2 === 0 ? 8 : 2;
    for (let j = 0; j < n; j += full ? 1 : 2) {
      const t = j / n;
      const [x, , z] = edge(cornice, i, t, -1.45);
      const [u, , v] = edge(cornice, i, t, -0.92);
      if (full) out.stick(stone, [u, 8, v], [u, 18, v], 2.4, 2.4);
      if (i === 0 && (Math.abs(x) <= 8 || Math.abs(Math.abs(x) - 60) <= 4)) continue;
      out.stick(stone, [x, 0.1, z], [u, 8.09, v], 1.32, 1.32);
      if (!full) continue;
      out.box(granite, [x - 0.84, 0, z - 0.84], [x + 0.84, 0.79, z + 0.84]);
      for (let k = 1; k <= 6; k++) {
        const h = 0.76 + k * 1.03;
        const a = mix([x, 0, z], [u, 8, v], h / 8);
        out.block(granite, [a[0] - 0.68, h, a[2] - 0.68], [1.36, 0, 0], [0, 0.032, 0], [0, 0, 1.36], 0.81 + 0.1 * Math.sin(k + j));
      }
    }
  }
  if (!full) return;
  for (const y of [8, 13, 17.6]) {
    band(out, rim(top, y, -0.1), rim(top, y + 0.07, 0.72), graphite, 0.7);
    band(out, rim(top, y + 0.07, 0.72), rim(top, y + 0.32, 0.72), stone);
    band(out, rim(top, y + 0.32, 0.72), rim(top, y + 0.4, -0.08), bronze);
  }
  parapet(out, top, 1.15);
  for (const s of signs) {
    for (let i = -18; i <= 18; i++) {
      for (let j = 0; j < 3; j++) {
        if (s === 1 && j === 0 && Math.abs(i) < 7) continue;
        out.pane(granite, [i * 4 - 1.98, 18.02, s * (31 + j * 4) + 1.98], [3.96, 0, 0], [0, 0, -3.96],
          0.84 + 0.07 * Math.sin(i * 4.13 + j));
      }
    }
  }
}

function bridge(out: Builder, s: number, y: number, z: number, full: boolean): void {
  const x = 37 * s;
  out.box(glass, [x - 15, y, z - 4], [x + 15, y + 8, z + 4]);
  if (!full) return;
  for (const h of [0, 3.68, 7.36]) {
    const d = h === 3.68 ? 4.25 : 4.85;
    out.box(steel, [x - 15, y + h, z - d], [x + 15, y + h + 0.64, z + d]);
  }
  for (let j = 0; j < 15; j++) {
    out.block(lobby, [x - 14.92 + 2 * j, y + 8, z - 2.6], [1.84, 0, 0], [0, 0.19, 0], [0, 0, 5.2]);
  }
  for (const side of signs) {
    const front = z + side * 4.48;
    for (let j = 0; j < 20; j++) {
      const u = x - 15 + j * 1.5;
      out.rib(steel, [u, y + 0.58, z + side * 4], [u, y + 7.4, z + side * 4], 0.12, 0.18, [0, 0, side]);
      if (j % 5) continue;
      const low = j % 10 === 0;
      out.stick(silver, [u, y + (low ? 0.45 : 7.55), front], [u + 7.5, y + (low ? 7.55 : 0.45), front], 0.56, 0.5);
      out.box(graphite, [u - 0.48, y + (low ? 0 : 7), front - 0.34], [u + 0.48, y + (low ? 1 : 8), front + 0.34]);
    }
    out.stick(bronze, [x - 15, y + 4, front], [x + 15, y + 4, front], 0.52, 0.26);
  }
}

function wing(out: Builder, s: number, full: boolean): void {
  const x = s * 61;
  const z = s * 4;
  const y = s < 0 ? 226 : 146;
  const shoulder = plate(y - 24, 16, 20, 6, x, z);
  const top = plate(y, 13, 15, 5, x, z - 2);
  shaft(out, [plate(18, 18, 22, 7, x, z), plate(82, 17, 21, 7, x, z), shoulder], full);
  lid(out, shoulder, granite);
  const inset = plate(y - 24, 13.5, 16, 5, x, z - 2);
  curtain(out, inset, top, 6, sky, full);
  corners(out, inset, top, full);
  if (full) {
    parapet(out, shoulder, 1.18);
    band(out, rim(shoulder, y - 24.8), rim(shoulder, y - 24.6, 0.58), graphite);
    band(out, rim(shoulder, y - 24.6, 0.58), rim(shoulder, y - 24, 0.58), silver);
    band(out, rim(shoulder, y - 24, 0.58), shoulder, bronze);
  }
  lid(out, top, roof);
  fins(out, x, [
    [18, 17.6, z + 4, 12, 3], [82, 16.6, z + 1, 11, 3.2],
    [y - 24, 15.6, z - 2, 10, 4], [y - 12, 14.2, z - 4, 10, 4],
    [y, 12.6, z - 6, 9, 3.8], [y + 7, 12.4, z - 9, 5, 2.6], [y + 13, 11.3, z - 13, 0.55, 0.78],
  ], full);
  bridge(out, s, y - 20, z + 3, full);
  out.box(graphite, [x - 8, y, z - 11], [x + 8, y + 5, z + 1]);
  out.box(steel, [x - 8.3, y + 5, z - 11.3], [x + 8.3, y + 5.43, z + 1.3]);
  if (!full) return;
  parapet(out, top, 1.22);
  for (const side of signs) {
    for (let j = 0; j < 12; j++) {
      const h = y + 0.36 + j * 0.39;
      out.stick(steel, [x - 8, h, z - 5 + side * 6], [x + 8, h, z - 5 + side * 6], 0.36, 0.14);
      out.stick(steel, [x + side * 8, h, z - 11], [x + side * 8, h, z + 1], 0.36, 0.14);
    }
    for (const dz of [-5, 7]) {
      const u = x + side * 4.2;
      const v = z + dz;
      const h = y + (dz < 0 ? 5.43 : 0);
      out.box(steel, [u - 3.4, h, v - 3.4], [u + 3.4, h + 1.18, v + 3.4]);
      out.turned(graphite, [[3.2, h + 1.18], [3.2, h + 1.63], [2.93, h + 1.63], [2.93, h + 1.18]], u, v, 24);
      for (let k = 0; k < 12; k++) {
        const a = k * pi / 6;
        out.stick(shadow, [u, h + 1.22, v], [u + 2.95 * Math.sin(a), h + 1.3, v + 2.95 * Math.cos(a)], 0.74, 0.09);
        const q = (k - 5.5) * 0.49;
        const r = Math.sqrt(9 - q * q);
        out.stick(steel, [u + q, h + 1.55, v - r], [u + q, h + 1.55, v + r], 0.063);
      }
    }
  }
}

// Three headquarters floors over a deep, forward-projecting terrace.
function headquarters(out: Builder, full: boolean): void {
  const seat = plate(366, 26, 25, 10, 0, 2);
  const deck = plate(368, 36, 37, 16, 0, 11);
  const suite = (y: number) => {
    const t = (y - 368) / 15.5;
    return plate(y, 31 - 3 * t, 30 - 4 * t, 13 - t, 0, 10 - 6 * t);
  };
  const cap = rim(suite(383.5), 384, 2);
  band(out, seat, rim(deck, 367.4), graphite, 0.78);
  band(out, rim(deck, 367.4), deck, silver);
  lid(out, deck, granite);
  curtain(out, suite(368), suite(383.5), 3, sky, full);
  band(out, suite(383.5), cap, silver);
  lid(out, cap, roof);
  for (const s of signs) {
    for (const t of [0.36, 0.93]) {
      const foot: Vec3 = [s * 14 * t, 350, 14 - t * 4];
      const tip: Vec3 = [s * 20 * t, 367.55, 47.5];
      out.stick(steel, foot, tip, 1.85, 1.55);
      if (!full) continue;
      out.stick(silver, [foot[0], foot[1], foot[2] + 1.5], [tip[0], tip[1], tip[2] + 0.3], 0.76, 0.82);
      for (const f of [0.36, 0.61, 0.84]) {
        const [x, y, z] = mix(foot, tip, f);
        out.stick(graphite, [x, y, z], [x, 367.5, z], 0.68);
      }
    }
  }
  if (!full) return;
  railing(out, rim(deck, 368, -0.32));
  railing(out, rim(cap, 384, -0.44));
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 6; j++) {
      const t = j / 6;
      out.stick(steel, edge(rim(seat, 365.86), i, t), edge(rim(deck, 367.55), i, t), 0.39, 0.41);
    }
  }
  for (let floor = 1; floor <= 3; floor++) {
    const y = 368 + floor * 15.5 / 3;
    const wall = suite(y);
    band(out, rim(wall, y - 0.58, -0.12), rim(wall, y - 0.36, 2.8), graphite);
    band(out, rim(wall, y - 0.36, 2.8), rim(wall, y, 2.8), silver);
    band(out, rim(wall, y, 2.8), rim(wall, y + 0.06, -0.1), bronze);
  }
  for (let j = -10; j <= 10; j++) {
    out.pane(stone, [j * 1.8 - 0.88, 368.02, 47.4], [1.76, 0, 0], [0, 0, -7.36], 0.77 + 0.07 * Math.cos(j * 5));
  }
  for (const s of signs) {
    const x = s * 10;
    out.box(graphite, [x - 6, 384, 19], [x + 6, 384.46, 27]);
    for (let j = 0; j < 6; j++) {
      const u = x - 6 + j * 2;
      out.block(sky, [u + 0.1, 384.46, 19.2], [1.8, 0, 0], [0, 0.17, 0], [0, 0, 7.6], 0.72 + 0.04 * (j % 3));
    }
  }
}

function telescope(out: Builder): void {
  const c = Math.cos(0.57);
  const s = Math.sin(0.57);
  const point = (angle: number, radius: number, length: number): Vec3 => {
    const v = radius * Math.sin(angle);
    return [radius * Math.cos(angle), 395 + length * s + v * c, -3 + length * c - v * s];
  };
  for (let j = 0; j < 24; j++) {
    const a = j * pi / 12;
    const b = (j + 1) * pi / 12;
    let r = 1.84;
    let l = 12;
    for (const [radius, length, material] of [
      [1.84, 17, steel], [2.08, 17.2, graphite], [2.08, 18.3, silver],
      [1.87, 18.3, steel], [1.87, 22.6, steel], [2.14, 22.8, bronze],
      [2.14, 23.3, gold], [2.04, 23.3, graphite], [2.04, 25.3, graphite],
      [2.19, 25.3, bronze], [2.19, 25.85, gold], [1.84, 25.85, silver], [1.84, 25.1, shadow],
    ] as const) {
      out.quad(material, point(a, r, l), point(b, r, l), point(b, radius, length), point(a, radius, length));
      r = radius;
      l = length;
    }
    out.tri(glass, point(a, r, l), point(b, r, l), point(0, 0, l + 0.14), 0.56);
  }
}

// The two shutters roll apart across the meridian of the observatory.
function observatory(out: Builder, full: boolean): void {
  const n = full ? 56 : 12;
  out.turned(steel, [[21, 384], [20, 385.4], [17, 386]], 0, -3, n);
  out.turned(lobby, [[17, 386], [17, 392]], 0, -3, n);
  out.turned(bronze, [[17, 392], [19, 393], [19, 394], [16, 395]], 0, -3, n);
  out.turned(graphite, [[16, 395], [13.5, 395]], 0, -3, n);
  if (full) {
    for (let i = 0; i < n; i++) {
      const a = i * 2 * pi / n;
      const p = (r: number, y: number): Vec3 => [r * Math.sin(a), y, -3 + r * Math.cos(a)];
      out.stick(i % 4 ? steel : gold, p(17, 385.92), p(17, 392.16), 0.25, 0.26);
      if (i % 4 === 0) out.stick(silver, p(20.35, 384.66), p(17, 392.1), 0.53);
    }
    for (const y of [386.3, 391.6, 393.4]) {
      const r = y > 393 ? 19 : 17;
      out.turned(gold, [[r, y - 0.14], [r + 0.28, y - 0.06], [r + 0.28, y + 0.09], [r, y + 0.14]], 0, -3, n);
    }
    telescope(out);
  } else {
    out.stick(steel, [0, 401.48, 7.1], [0, 408.95, 18.76], 3.8);
  }
  const steps = full ? 36 : 8;
  const strips = full ? 16 : 4;
  const arc = (x: number, radius: number, j: number): Vec3 => {
    const a = j * pi / steps;
    return [x, 395 + radius * Math.sin(a), -3 + radius * Math.cos(a)];
  };
  for (let j = 0; j < steps; j++) {
    out.quad(shadow, arc(-2.3, 14, j), arc(2.3, 14, j), arc(2.3, 14, j + 1), arc(-2.3, 14, j + 1));
    for (const s of signs) {
      const u = s > 0 ? j : j + 1;
      const v = s > 0 ? j + 1 : j;
      const shell = (k: number, t: number, extra = 0): Vec3 => {
        const a = Math.asin(2.3 / 16) + Math.acos(2.3 / 16) * k / strips;
        return arc(s * 16 * Math.sin(a), 16 * Math.cos(a) + extra, t);
      };
      out.quad(graphite, arc(s * 2.3, 14, u), shell(0, u), shell(0, v), arc(s * 2.3, 14, v));
      for (let k = 0; k < strips; k++) {
        const shade = 0.94 + 0.05 * Math.sin(2.7 * k + 0.36 * Math.floor(j / 3));
        if (k === strips - 1) out.tri(bronze, shell(k, u), [s * 16, 395, -3], shell(k, v), shade);
        else out.quad(k % 4 === 0 ? gold : bronze, shell(k, u), shell(k + 1, u), shell(k + 1, v), shell(k, v), shade);
        if (full && k % 2 === 0) {
          out.stick(k ? bronze : silver, shell(k, j, 0.04), shell(k, j + 1, 0.04), k ? 0.11 : 0.36);
        }
      }
    }
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  podium(out, full);
  for (const s of signs) wing(out, s, full);
  shaft(out, [
    plate(18, 32, 29, 10, 0, 0, 3), plate(82, 31, 28, 9, 0, 0, 4),
    plate(178, 29, 26, 9, 0, -2, 5), plate(258, 25, 23, 8, 0, -6, 5),
    plate(326, 21, 20, 7, 0, -10, 4), plate(350, 21, 20, 7, 0, -10, 4),
    plate(366, 26, 25, 10, 0, 2),
  ], full);
  fins(out, 0, [
    [18, 31.6, 8, 17, 4.4], [82, 30.6, 5, 16, 4.8], [178, 28.6, -3, 14, 5.3],
    [258, 24.6, -11, 13, 5.7], [326, 20.6, -15, 11, 6.1], [350, 20.6, -13, 12, 6.5],
    [358, 23.1, -10, 14, 7], [366, 25.4, -7, 16, 7.7], [375, 28.3, -5, 17, 7.5],
    [384, 29.4, -5, 16, 7], [391, 29.5, -6, 14.5, 6.4], [397, 29.1, -8, 12.5, 5.8],
    [403, 28, -10, 10, 5], [410, 25.8, -13, 7.5, 4], [417, 22.8, -16, 4.5, 2.6],
    [height, 19, -19, 0.65, 0.84],
  ], full);
  headquarters(out, full);
  observatory(out, full);
  return out.done();
}

const from = { en: "Marvel Comics and films", ja: "マーベルの漫画と映画" };

export const avengersTower: Landmark = {
  id: "avengers-tower",
  name: { en: "Avengers Tower", ja: "アベンジャーズ・タワー" },
  place: from,
  year: 0,
  status: "fictional",
  statusNote: { en: "This tower is the Avengers’ headquarters in the story.", ja: "物語の中でアベンジャーズが本部にしているビルです。" },
  from,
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
      en: "We followed the English Wikipedia description of a 93-story tower with Heimdall’s observatory on top, a 55-story building to the north and a 35-story building to the south.",
      ja: "ウィキペディア英語版の説明に合わせて、93階建てのビルの屋上にヘイムダルの天文台を置き、北に55階建て、南に35階建てのビルを並べました。",
    },
  },
  tags: ["skyscraper", "headquarters", "observatory", "fictional"],
  setting: { surroundings: "city", light: "crown", lamp: "#ffd69a", from: 384, offices: 1.14 },
  build,
};
