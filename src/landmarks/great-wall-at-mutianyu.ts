import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import { archWall } from "../parts/arch.ts";
import type { Detail, Landmark } from "../types.ts";

const stone = "greatWallAtMutianyuGranite";
const joint = "greatWallAtMutianyuMortar";
const brick = "greatWallAtMutianyuBrick";
const lime = "greatWallAtMutianyuLime";
const cap = "greatWallAtMutianyuCoping";
const paving = "greatWallAtMutianyuPaving";
const tile = "greatWallAtMutianyuTile";
const dark = "greatWallAtMutianyuVault";
const pine = "greatWallAtMutianyuPine";
const oak = "greatWallAtMutianyuOak";
const scrub = "greatWallAtMutianyuScrub";
const earth = "greatWallAtMutianyuEarth";
const maxWallHeight = 8.5;
const parapetHeight = 1.86;
const signs = [-1, 1];
const pi = Math.PI;
type Frame = (x: number, y: number, z: number) => Vec3;
type Tower = { at: Frame; w: number; d: number; halls: number };
type Station = { centre: Vec3; dx: number; dz: number };

function tower(x: number, y: number, z: number, angle: number, w: number, d: number, halls: number): Tower {
  const c = Math.cos(angle * pi / 180);
  const s = Math.sin(angle * pi / 180);
  return { at: (u, h, v) => [x + u * c + v * s, y + h, z - u * s + v * c], w, d, halls };
}

// The three gables of the pass stand in line below the long stair.
const pass = tower(-12, 16, 116, -21, 6.6, 13.3, 3);
const lower = tower(28, 56, 24, -4, 5.05, 5.1, 0);
const bend = tower(9, 81, -43, 30, 5.35, 5.45, 0);
const summit = tower(-32, 112, -103, 42, 5.15, 5.5, 1);
const towers = [pass, lower, bend, summit];

function threshold(t: Tower, side: number): Station {
  const centre = t.at(0, 0, side * t.d);
  const p = t.at(1, 0, side * t.d);
  return { centre, dx: p[0] - centre[0], dz: p[2] - centre[2] };
}

function path(start: Station, points: Vec3[], end: Station): Station[] {
  const line = [start.centre, ...points, end.centre];
  const bearing = (i: number) => Math.atan2(line[i + 1]![0] - line[i]![0], line[i]![2] - line[i + 1]![2]);
  return [start, ...points.map((centre, i) => {
    const a = (bearing(i) + bearing(i + 1)) / 2;
    return { centre, dx: Math.cos(a), dz: Math.sin(a) };
  }), end];
}

const runs = [
  path({ centre: [-26, 8.2, 151], dx: 1, dz: 0 }, [
    [-26, 8.6, 145], [-23.5, 10.8, 138.5], [-18, 15.8, 131.6],
  ], threshold(pass, 1)),
  path(threshold(pass, -1), [
    [-4.8, 16.3, 98], [2.8, 18, 89], [12.4, 21.2, 81], [20.5, 25.6, 73],
    [24.5, 30.5, 65], [26.1, 37.5, 55], [26.4, 37.7, 51.8],
    [27, 46.6, 40.7], [27.15, 46.8, 38.7], [27.5, 55.9, 30.8],
  ], threshold(lower, 1)),
  path(threshold(lower, -1), [
    [28.8, 56.2, 14], [31.7, 60.4, 6], [35.1, 61.8, -3], [35.6, 62, -8],
    [34.4, 63.7, -14], [30.4, 67.6, -20], [23, 73.4, -27],
    [14, 80.7, -35.4],
  ], threshold(bend, 1)),
  path(threshold(bend, -1), [
    [3.3, 82, -53], [0.5, 87.7, -63], [-2, 93.5, -71], [-6.7, 98.6, -78],
    [-15.5, 102.5, -85], [-22, 106.3, -92], [-26.4, 111.7, -96.8],
  ], threshold(summit, 1)),
  path(threshold(summit, -1), [
    [-41, 110.9, -113], [-43.5, 109.4, -119],
  ], { centre: [-44, 109, -125], dx: 1, dz: 0 }),
];

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function grain(i: number, j: number): number {
  const v = Math.sin(i * 47.71 + j * 113.41) * 37541.31;
  return v - Math.floor(v);
}

function edge(a: Vec3, b: Vec3): Vec3 {
  return [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
}

function course(out: Builder, at: Frame, m: MaterialName, x: number, w: number, y: number, h: number, back: number, front: number, shade = 1): void {
  const a = at(x - w / 2, y, back);
  out.block(m, a, edge(a, at(x + w / 2, y, back)), [0, h, 0], edge(a, at(x - w / 2, y, front)), shade);
}

function panel(out: Builder, at: Frame, m: MaterialName, x: number, w: number, y: number, h: number, z: number, shade = 1): void {
  const a = at(x, y, z);
  out.pane(m, a, edge(a, at(x + w, y, z)), [0, h, 0], shade);
}

function crown(out: Builder, foot: Vec3, r: number, seed: number, m: MaterialName): void {
  const [x, y, z] = foot;
  const h = Math.min(119 - y, r * ((m === pine ? 1.45 : 0.84) + 0.55 * grain(seed, 3)));
  const lean = r * (grain(seed, 2) - 0.5);
  const top: Vec3 = [x + lean, y + h, z + 0.18 * r];
  const root: Vec3 = [x, Math.max(0, y - r), z];
  const ring = (upper: boolean) => Array.from({ length: 5 }, (_, k): Vec3 => {
    const a = seed + k * 2 * pi / 5 + (upper ? 0.36 : 0);
    const size = r * (0.8 + 0.34 * grain(seed, k)) * (upper ? 0.66 : 1);
    const level = (upper ? 0.72 : 0.08) + 0.21 * grain(k, seed);
    return [x + lean * level + size * Math.sin(a), y + h * level, z + size * Math.cos(a) + r * 0.15 * level];
  });
  const low = ring(false);
  const high = ring(true);
  out.skin(m, [low, high], { shade: (i, j) => 0.51 + 0.29 * i + 0.15 * grain(seed, j) });
  for (let k = 0; k < 5; k++) {
    const next = (k + 1) % 5;
    out.tri(m, high[k]!, high[next]!, top, 0.84 + 0.16 * grain(seed, k));
    out.tri(m, low[next]!, low[k]!, root, 0.46);
  }
}

function ridge(out: Builder, full: boolean): void {
  const line: Vec3[] = [
    [-17, 6, 176], [-22, 7.8, 165], ...runs.flat().map(s => s.centre),
    [-45, 106, -131], [-42, 91, -141], [-35, 62, -152], [-27, 25, -166], [-24, 6, -176],
  ];
  const rows: Vec3[][] = [];
  const n = full ? 14 : 4;
  function section(x: number, y: number, z: number): void {
    const row: Vec3[] = [];
    const taper = Math.min(1, (196 - Math.abs(z)) / 61);
    for (let j = -n; j <= n; j++) {
      const side = Math.sign(j);
      const t = Math.abs(j) / n;
      const wave = 7 * Math.sin(z * 0.065 + side * 2.7) + 3 * Math.cos(0.15 * z + side);
      const width = (77 - side * (x + 10) + 0.25 * y + wave) * taper;
      const offset = width * (0.62 * t + 0.38 * t * t);
      const u = x + side * offset;
      const fold = Math.sin(u * 0.105 + z * 0.058) + Math.cos(z * 0.14 - u * 0.066);
      const fall = Math.max(0, (offset - 7) / (width - 7));
      const shoulder = Math.sin(pi * fall);
      const spur = side < 0 ? 8 * Math.sin(0.052 * z - 0.7) : 6 * Math.cos(z * 0.078);
      const wallHeight = maxWallHeight - 0.375 * (2 + fold);
      const localFoot = y + parapetHeight - wallHeight;
      const h = mix(localFoot, 0.85, Math.pow(fall, 1.48))
        + shoulder * Math.min(1, (y - 6) / 28) * (spur + fold * 3.1 + (grain(j, z) - 0.5) * 3.7);
      const p: Vec3 = [u, Math.max(0.6, Math.min(y - 1, h)), z];
      row.push(p);
      if (!full || (j + rows.length) % 2 === 0 || Math.abs(j) === n || Math.abs(z) > 172) continue;
      const seed = rows.length * 37 + j + 17;
      const clearance = z > 94 && z < 135 ? 17 : Math.abs(z + 103) < 10 || Math.abs(z + 43) < 9 || Math.abs(z - 24) < 9 ? 8 : 5;
      const size = Math.min(6.2, offset - clearance, (1.7 + width / 32) * (0.74 + 0.66 * grain(seed, 4)));
      if (size < 1.25) continue;
      const tint = fold * 0.18 + grain(seed, 7) + (z > 85 ? 0.23 : 0);
      crown(out, p, size, seed, tint < 0.46 ? pine : tint < 0.97 ? oak : scrub);
      if (grain(seed, 9) < 0.31) {
        const tuft: Vec3 = [u + side * size * 0.63, p[1] + size * 0.32, z + size * 0.4];
        crown(out, tuft, size * 0.64, seed + 71, tint > 1.24 ? lime : tint > 0.73 ? scrub : oak);
      }
    }
    rows.push(row);
  }
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]!;
    const b = line[i]!;
    const count = full ? Math.ceil((a[2] - b[2]) / 5) : 1;
    for (let k = 0; k < count; k++) section(mix(a[0], b[0], k / count), mix(a[1], b[1], k / count), mix(a[2], b[2], k / count));
  }
  section(...line[line.length - 1]!);
  out.skin(full ? pine : oak, rows, {
    closed: false,
    shade: (i, j) => {
      const [x, , z] = rows[i]![j]!;
      return 0.71 + 0.13 * Math.sin(x * 0.16 + z * 0.08) + 0.16 * grain(i, j);
    },
  });
  const base = (p: Vec3): Vec3 => [p[0], 0, p[2]];
  const skirt = (a: Vec3, b: Vec3) => out.quad(earth, base(a), base(b), b, a, 0.78);
  for (let i = 1; i < rows.length; i++) {
    const front = rows[i - 1]!;
    const rear = rows[i]!;
    skirt(rear[0]!, front[0]!);
    skirt(front[2 * n]!, rear[2 * n]!);
    out.quad(earth, base(rear[0]!), base(rear[2 * n]!), base(front[2 * n]!), base(front[0]!));
  }
  const first = rows[0]!;
  const last = rows[rows.length - 1]!;
  for (let j = 0; j < 2 * n; j++) {
    skirt(first[j]!, first[j + 1]!);
    skirt(last[j + 1]!, last[j]!);
  }
}

// Each flank has its own run of level granite courses under the sloping brick parapet.
function masonry(out: Builder, at: Frame, y0: number, y1: number, length: number): void {
  const low = Math.floor((Math.min(y0, y1) - 6.8) / 0.46);
  const high = Math.ceil(Math.max(y0, y1) / 0.46);
  const count = Math.max(2, Math.round(length / 1.08));
  for (let row = low; row < high; row++) {
    const y = row * 0.46;
    const offset = (row % 2 === 0 ? 0 : 0.5);
    for (let i = -offset; i < count; i++) {
      const l = Math.max(0, i / count) + 0.013 / length;
      const r = Math.min(1, (i + 1) / count) - 0.013 / length;
      const left = y - mix(y0, y1, l);
      const right = y - mix(y0, y1, r);
      if (Math.max(left, right) + 0.432 <= -6.8 || Math.min(left, right) >= -0.18) continue;
      const lip = 0.018 + grain(y + y0, i) * 0.035;
      const point = (t: number, h: number) => {
        const v = Math.max(-6.8, Math.min(-0.18, h));
        return at(t, v, 2.8 - v * 0.135 + lip);
      };
      const a = point(l, left);
      const b = point(r, right);
      const c = point(r, right + 0.432);
      const d = point(l, left + 0.432);
      const shade = 0.78 + 0.22 * grain(row + y0, i);
      if (a[1] === d[1]) out.tri(stone, a, b, c, shade);
      else if (b[1] === c[1]) out.tri(stone, a, b, d, shade);
      else out.quad(stone, a, b, c, d, shade);
    }
  }
}

function parapet(out: Builder, at: Frame, full: boolean): void {
  function band(m: MaterialName, a: number, b: number, low: number, high: number, inside: number, outside: number, ends: boolean, shade = 1): void {
    const p = at(a, low, outside);
    const q = at(b, low, outside);
    const r = at(b, high, outside);
    const s = at(a, high, outside);
    const u = at(a, low, inside);
    const v = at(b, low, inside);
    const w = at(b, high, inside);
    const x = at(a, high, inside);
    out.quad(m, p, q, r, s, shade);
    out.quad(m, v, u, x, w, shade * 0.85);
    out.quad(m, s, r, w, x, shade);
    if (ends) {
      out.quad(m, u, p, s, x, shade);
      out.quad(m, q, v, w, r, shade);
    }
  }
  if (!full) {
    band(brick, 0, 1, -0.18, 1.15, 2.23, 2.8, false);
    band(cap, 0.13, 0.87, 1.15, parapetHeight, 2.23, 2.8, true);
    return;
  }
  band(brick, 0, 1, -0.18, 0.29, 2.23, 2.8, false);
  band(brick, 0, 0.455, 0.29, 0.52, 2.23, 2.8, true);
  band(brick, 0.545, 1, 0.29, 0.52, 2.23, 2.8, true);
  out.quad(cap, at(0.455, 0.52, 2.23), at(0.545, 0.52, 2.23), at(0.545, 0.52, 2.8), at(0.455, 0.52, 2.8), 0.45);
  band(brick, 0, 1, 0.52, 1.03, 2.23, 2.8, false);
  band(brick, 0.13, 0.87, 1.03, 1.73, 2.23, 2.8, true);
  band(cap, 0.11, 0.89, 1.73, parapetHeight, 2.17, 2.86, true);
  band(cap, 0, 1, -0.19, -0.07, 2.79, 2.88, false, 0.88);
  for (let i = 1; i <= 12; i++) {
    const y = i * 0.135 - 0.13;
    if (y > 0.29 && y < 0.52) continue;
    const a = y > 1.03 ? 0.13 : 0;
    out.quad(lime, at(a, y, 2.808), at(1 - a, y, 2.808), at(1 - a, y + 0.013, 2.808), at(a, y + 0.013, 2.808), 0.94);
  }
}

function wall(out: Builder, a: Station, b: Station, full: boolean): void {
  const [x, y, z] = a.centre;
  const [u, v, w] = b.centre;
  const length = Math.hypot(x - u, z - w);
  const bays = Math.max(1, Math.round(length / (full ? 2.18 : 7)));
  const at: Frame = (t, h, r) => [mix(x, u, t) + mix(a.dx, b.dx, t) * r, mix(y, v, t) + h, mix(z, w, t) + mix(a.dz, b.dz, t) * r];
  for (const side of signs) {
    const flank: Frame = (t, h, r) => at(side > 0 ? t : 1 - t, h, side * r);
    out.quad(full ? joint : stone, flank(0, -8, 3.88), flank(1, -8, 3.88), flank(1, -0.18, 2.8243), flank(0, -0.18, 2.8243));
    if (full) masonry(out, flank, flank(0, 0, 0)[1], flank(1, 0, 0)[1], length);
    for (let j = 0; j < bays; j++) {
      const bay: Frame = (t, h, r) => flank((j + t) / bays, h, r);
      parapet(out, bay, full);
    }
  }
  const steps = full && Math.abs(y - v) / length > 0.19 ? Math.ceil(Math.abs(v - y) / 0.185) : 0;
  const count = steps || (full ? Math.ceil(length / 0.66) : 1);
  const across = full ? (steps ? 3 : 6) : 1;
  for (let i = 0; i < count; i++) {
    const t = i / count;
    const next = (i + 1) / count;
    const rise = steps ? (v - y) / count : 0;
    const h0 = Math.max(0, rise);
    const h1 = Math.max(0, -rise);
    if (steps) {
      const end = rise > 0 ? t : next;
      const r = rise > 0 ? 2.25 : -2.25;
      const h = Math.abs(rise);
      out.quad(cap, at(end, 0, -r), at(end, 0, r), at(end, h, r), at(end, h, -r), 0.78);
      const lip = end + (rise > 0 ? 0.16 : -0.16) / count;
      out.quad(lime, at(end, h + 0.008, -r), at(end, h + 0.008, r), at(lip, h * 0.84 + 0.008, r), at(lip, h * 0.84 + 0.008, -r));
    }
    for (let j = 0; j < across; j++) {
      const l = 4.5 * j / across - 2.25;
      const r = 4.5 * (j + 1) / across - 2.25;
      out.quad(steps ? stone : paving, at(t, h0, l), at(t, h0, r), at(next, h1, r), at(next, h1, l), full ? 0.8 + 0.2 * grain(i + z, j) : 1);
    }
  }
  for (const side of signs) {
    if (side > 0 ? a !== runs[0]![0] : b !== runs[runs.length - 1]!.at(-1)) continue;
    const end: Frame = (r, h, d) => at(side > 0 ? 0 : 1, h, side * r + d);
    out.quad(full ? joint : stone, end(-3.88, -8, 0), end(3.88, -8, 0), end(2.8, 0, 0), end(-2.8, 0, 0));
    if (full) {
      const face: Frame = (x, h, d) => {
        const p = end(x, h, 0);
        return [p[0], p[1], p[2] + side * d];
      };
      for (let i = 0; i < 14; i++) {
        const width = 5.6 + 0.12 * i;
        for (let j = 0; j < 7; j++) panel(out, face, stone, width * (j / 7 - 0.5), width / 7 - 0.025, -0.44 * (i + 1), 0.42, 0.025, 0.8 + 0.2 * grain(i, j));
      }
    }
    for (const s of signs) {
      const l = 2.515 * s - 0.285;
      const h = full ? 1.03 : 1.15;
      out.quad(brick, end(l, 0, 0), end(l + 0.57, 0, 0), end(l + 0.57, h, 0), end(l, h, 0));
    }
  }
}

function foundation(out: Builder, at: Frame, w: number, full: boolean): void {
  const p = (x: number, y: number, lip: number) => at(x * (w - y * 0.13), y, lip - y * 0.13);
  out.quad(full ? joint : stone, p(-1, -10, 0), p(1, -10, 0), p(1, 0, 0), p(-1, 0, 0));
  if (!full) return;
  for (let i = 0; i < 16; i++) {
    const y = -0.44 * (i + 1);
    const bays = Math.round(2 * w / 1.02);
    for (let j = -(i % 2) / 2; j < bays; j++) {
      const a = Math.max(-1, j * 2 / bays - 1) + 0.012 / w;
      const b = Math.min(1, (j + 1) * 2 / bays - 1) - 0.012 / w;
      const lip = 0.022 + grain(j, i) * 0.028;
      out.quad(stone, p(a, y, lip), p(b, y, lip), p(b, y + 0.42, lip), p(a, y + 0.42, lip), 0.75 + 0.25 * grain(i, j));
    }
  }
}

type Port = { x: number; door: boolean };

function opening(out: Builder, at: Frame, port: Port, span: number, full: boolean): void {
  const { x, door } = port;
  const r = door ? 0.54 : 0.414;
  const spring = door ? 2.39 : 2.42;
  const sill = door ? 0.26 : 1.44;
  if (!full) {
    panel(out, at, dark, x - r, 2 * r, sill, spring + 0.3 - sill, 0.04);
    return;
  }
  archWall(out, lime, at(x - span, 0, 0), at(x + span, 0, 0),
    { width: r * 2, sill, spring, top: 4.32, depth: 1.16, back: dark, reveal: brick, revealShade: 0.48 }, "full");
  const radial = (i: number, radius: number) => at(x - Math.cos(i * pi / 15) * radius, spring + Math.sin(i * pi / 15) * radius, 0.038);
  for (let i = 0; i < 15; i++) {
    out.quad(brick, radial(i + 0.05, r), radial(i + 0.95, r), radial(i + 0.95, r + 0.26), radial(i + 0.05, r + 0.26), 0.73 + grain(i, x) * 0.25);
  }
  if (door) {
    for (const s of signs) {
      course(out, at, stone, x + s * 0.72, 0.36, 0.12, 1.62, -0.26, 0.085);
      course(out, at, stone, x + s * 1.08, 1.08, 1.74, 0.46, -0.1, 0.1);
      course(out, at, brick, x + s * 0.67, 0.26, 2.2, 0.19, -0.1, 0.045);
    }
    course(out, at, stone, x, 1.86, 0, 0.13, -0.1, 0.72);
    course(out, at, paving, x, 1.66, 0.13, 0.13, -0.1, 0.36);
  } else {
    course(out, at, stone, x, 1.05, 1.32, 0.12, -0.2, 0.085);
  }
}

function chamber(out: Builder, at: Frame, w: number, front: boolean, pair: number, sideGate: boolean, full: boolean): void {
  const count = front ? 3 : Math.round(w * 2 / 3.25);
  const span = w / count;
  const ports: Port[] = pair ? [{ x: pair * 0.94, door: true }, { x: -pair * 2.91, door: false }]
    : Array.from({ length: count }, (_, i) => ({ x: (2 * i + 1) * span - w, door: (front && i === 1) || (sideGate && i === 5) }));
  if (!full) panel(out, at, brick, -w, 2 * w, 0, 4.32, 0);
  for (const port of ports) {
    const half = pair ? 1.925 : span;
    if (pair && full) {
      const width = w - Math.abs(port.x) - half;
      panel(out, at, lime, port.x < 0 ? -w : w - width, width, 0, 4.32, 0);
    }
    opening(out, at, port, half, full);
  }
  if (!full) return;
  const bays = Math.round(2 * w / 0.49);
  for (let i = 0; i < 32; i++) {
    const y = i * 0.135;
    for (let j = -(i % 2) / 2; j < bays; j++) {
      const a = Math.max(-w, (2 * j / bays - 1) * w) + 0.009;
      const b = Math.min(w, (2 * (j + 1) / bays - 1) * w) - 0.009;
      if (ports.some(({ x, door }) => {
        const dx = Math.max(0, a - x, x - b);
        return y + 0.135 > (door ? 0.23 : 1.41) && Math.hypot(dx, Math.max(0, y - (door ? 2.39 : 2.42))) < (door ? 0.56 : 0.43);
      })) continue;
      panel(out, at, brick, a, b - a, y, 0.117, 0.014, 0.76 + 0.24 * grain(i + w, j));
    }
  }
}

function battlements(out: Builder, at: Frame, w: number, full: boolean): void {
  const count = Math.round(w * 2 / 3.2);
  const pitch = 2 * w / count;
  if (full) {
    course(out, at, cap, 0, 2 * w + 0.18, 0, 0.14, -0.22, 0.09);
    course(out, at, cap, 0, 2 * w + 0.14, 4.01, 0.12, -0.23, 0.07, 0.74);
    const teeth = Math.round(2 * w / 0.38);
    for (let j = 0; j < teeth; j++) {
      const x = (j + 0.5) * 2 * w / teeth - w;
      out.rib(brick, at(x, 4.13, 0), at(x, 4.32, 0), 0.23, 0.15, edge(at(0, 0, 0), at(0, 0, 1)));
    }
  }
  course(out, at, stone, 0, 2 * w + 0.38, 4.32, 0.19, -0.6, 0.19);
  course(out, at, brick, 0, 2 * w, 4.51, 1.06, -0.68, 0);
  if (full) course(out, at, lime, 0, 2 * w + 0.08, 5.43, 0.09, -0.72, 0.04);
  for (let j = 0; j <= count; j++) {
    const x = j * pitch - w;
    const a = Math.max(-w, x - pitch / 2 + 0.29);
    const b = Math.min(w, x + pitch / 2 - 0.29);
    course(out, at, brick, (a + b) / 2, b - a, 5.57, full ? 0.92 : 1.04, -0.68, 0);
    if (!full) continue;
    course(out, at, cap, (a + b) / 2, b - a + 0.08, 6.49, 0.12, -0.73, 0.05);
    for (let i = 1; i < 7; i++) panel(out, at, lime, a, b - a, 5.56 + 0.134 * i, 0.016, 0.012);
    if (j < count) panel(out, at, dark, x + pitch / 2 - 0.13, 0.26, 4.74, 0.28, 0.021);
  }
  if (!full) return;
  for (let i = 1; i <= 7; i++) panel(out, at, lime, -w, w * 2, 4.51 + i * 0.134, 0.016, 0.012);
  for (const s of signs) {
    course(out, at, stone, s * w * 0.44, 0.32, 4.36, 0.2, -0.32, 0.54);
    panel(out, at, dark, s * w * 0.44 - 0.095, 0.19, 4.41, 0.1, 0.545);
  }
}

function hall(out: Builder, t: Tower, centre: number, full: boolean): void {
  const at: Frame = (x, y, z) => t.at(x, y, centre + z);
  course(out, at, brick, 0, 5.64, 4.5, 2.72, -3.13, 3.13);
  const roof = (s: number, u: number, z: number, h = 0) =>
    at(s * u * 3.68, 9.36 - 3.58 * u + 1.35 * u * u + 0.36 * u * Math.pow(z / 3.6, 6) + h, z);
  const wallLine = 2.82 / 3.68;
  const slopes = full ? [0, 0.25, 0.5, wallLine, 1] : [0, wallLine, 1];
  const cuts = full ? [-3.6, -3.13, -2.1, 2.1, 3.13, 3.6] : [-3.6, -3.13, 0, 3.13, 3.6];
  for (const s of signs) {
    const gable: Frame = (x, y, z) => at(s * x, y, s * (3.13 + z));
    if (full) {
      panel(out, gable, dark, -0.58, 1.16, 4.51, 1.94, 0.02);
      for (let i = 0; i < 13; i++) panel(out, gable, lime, -2.65, 5.3, 5.48 + 0.143 * i, 0.015, 0.012);
      for (const x of signs) panel(out, gable, dark, 1.6 * x - 0.26, 0.52, 5.78, 0.64, 0.03);
      const side: Frame = (x, y, z) => at(s * (2.82 + z), y, -s * x);
      for (const x of [-1.9, 0, 1.9]) {
        panel(out, side, dark, x - 0.35, 0.7, 5.45, 1.06, 0.018);
        for (const bar of [-0.18, 0, 0.18]) panel(out, side, cap, x + bar - 0.028, 0.056, 5.45, 1.06, 0.026);
      }
    }
    for (let i = 1; i < slopes.length; i++) {
      const a = slopes[i - 1]!;
      const b = slopes[i]!;
      for (let j = 1; j < cuts.length; j++) {
        const z = s * cuts[j]!;
        const v = s * cuts[j - 1]!;
        out.quad(tile, roof(s, a, z), roof(s, b, z), roof(s, b, v), roof(s, a, v));
        if (a === wallLine || Math.abs(z) === 3.6 || Math.abs(v) === 3.6) {
          out.quad(tile, roof(s, b, z, -0.15), roof(s, a, z, -0.15), roof(s, a, v, -0.15), roof(s, b, v, -0.15), 0.62);
        }
        if (a === wallLine) {
          out.quad(cap, roof(s, 1, z, -0.15), roof(s, 1, v, -0.15), roof(s, 1, v), roof(s, 1, z));
          if (Math.abs(z) <= 3.13 && Math.abs(v) <= 3.13) {
            out.quad(brick, at(s * 2.82, 7.22, z), at(s * 2.82, 7.22, v), roof(s, a, v, -0.15), roof(s, a, z, -0.15));
          }
        }
      }
      for (const end of signs) {
        const l = end === s ? a : b;
        const r = end === s ? b : a;
        if (b <= wallLine) {
          const z = end * 3.13;
          out.quad(brick, at(s * l * 3.68, 7.22, z), at(s * r * 3.68, 7.22, z), roof(s, r, z, -0.15), roof(s, l, z, -0.15));
        }
        out.quad(cap, roof(s, l, end * 3.6, -0.15), roof(s, r, end * 3.6, -0.15), roof(s, r, end * 3.6), roof(s, l, end * 3.6));
        if (full) out.stick(stone, roof(s, a, end * 3.47, 0.055), roof(s, b, end * 3.47, 0.055), 0.15, 0.14);
      }
      if (full) {
        for (let j = -13; j <= 13; j++) {
          const v = j * 0.25;
          out.rib(cap, roof(s, a, v, 0.015), roof(s, b, v, 0.015), 0.106, 0.075, [0, 1, 0]);
        }
      }
    }
    course(out, at, tile, 0, 0.24, 9.5, 0.5, s * 3.42 - 0.13, s * 3.42 + 0.13);
  }
  course(out, at, cap, 0, 0.32, 9.2, 0.36, -3.68, 3.68);
}

function watchtower(out: Builder, t: Tower, full: boolean): void {
  const { at, w, d, halls } = t;
  course(out, at, paving, 0, 2 * w, 4.31, 0.2, -d, d);
  if (full) {
    const rows = Math.round((2 * d - 1.4) / 0.56);
    for (let i = 0; i < rows; i++) {
      const z = -d + 0.7 + i * (2 * d - 1.4) / rows;
      const start = at(-w + 0.7, 4.52, z);
      out.pane(stone, start, edge(start, at(-w + 0.7, 4.52, z + (2 * d - 1.4) / rows - 0.02)),
        edge(start, at(w - 0.7, 4.52, z)), 0.87 + 0.13 * grain(i, w));
    }
  }
  for (const side of signs) {
    const end: Frame = (x, y, z) => at(side * x, y, side * (d + z));
    const flank: Frame = (x, y, z) => at(side * (w + z), y, -side * x);
    for (const [face, half] of [[end, w], [flank, d]] as const) {
      foundation(out, face, half, full);
      const pair = face !== end ? 0 : t === lower ? side : t === bend && side > 0 ? -1 : 0;
      chamber(out, face, half, face === end, pair, t === pass && face === flank && side > 0, full);
      battlements(out, face, half, full);
    }
  }
  for (let j = 0; j < halls; j++) hall(out, t, (j - (halls - 1) / 2) * 8.32, full);
}

// A low gate beside the pass and the stair down its opposite side.
function passGate(out: Builder, full: boolean): void {
  const { at, w } = pass;
  const gate: Frame = (x, y, z) => at(x - w - 4.8, y - 2.2, z - 2.5);
  course(out, gate, stone, 0, 9.6, -7, 7, -7.8, 0);
  course(out, gate, brick, 0, 9.6, 0, 3.58, -7.8, -1.1);
  course(out, gate, paving, 0, 9.8, 3.58, 0.22, -7.9, 0.1);
  for (const s of signs) {
    archWall(out, brick, gate(2.4 * s - 2.4, 0, 0), gate(2.4 * s + 2.4, 0, 0),
      { width: 1.64, spring: 2.14, top: 3.58, depth: 1.1, back: dark, revealShade: 0.55 }, full ? "full" : "light");
    course(out, gate, brick, s * 4.54, 0.52, 0, 3.58, -1.1, 0);
    const end: Frame = (x, y, z) => gate(s * x, y, s * (3.9 + z) - 3.9);
    const side: Frame = (x, y, z) => gate(s * (4.8 + z), y, -s * x - 3.9);
    for (const [face, half] of [[end, 4.8], [side, 3.9]] as const) {
      course(out, face, brick, 0, half * 2, 3.8, 0.66, -0.48, 0);
      for (let i = 0; i < 4; i++) course(out, face, cap, half * (i - 1.5) / 2, half / 2 - 0.45, 4.46, 0.46, -0.48, 0);
    }
  }
  course(out, at, stone, w + 3.1, 6.2, -9, 9, -6.5, -3.5);
  course(out, at, brick, w + 3.1, 6.2, 0, 0.98, -6.5, -6.12);
  course(out, at, brick, w + 1.75, 3.5, 0, 0.98, -3.88, -3.5);
  course(out, at, brick, w + 6, 0.4, 0, 0.98, -6.5, -3.5);
  const count = full ? 21 : 5;
  for (let i = 0; i < count; i++) {
    const h = -3.8 * (i + 1) / count;
    const z = -3.5 + 6.5 * i / count;
    course(out, at, stone, w + 4.85, 2.7, -9, 9 + h, z, z + 6.5 / count, 0.88 + 0.12 * grain(i, 3));
    for (const s of signs) course(out, at, brick, w + 4.85 + s * 1.16, 0.38, h, 1.08, z, z + 6.5 / count);
  }
  course(out, at, paving, w + 4.85, 2.7, -9, 5.2, 3, 6);
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  ridge(out, full);
  for (const run of runs) {
    for (let i = 1; i < run.length; i++) wall(out, run[i - 1]!, run[i]!, full);
  }
  for (const t of towers) watchtower(out, t, full);
  passGate(out, full);
  return out.done();
}

export const greatWallAtMutianyu: Landmark = {
  id: "great-wall-at-mutianyu",
  name: { en: "Great Wall of China (Mutianyu)", ja: "万里の長城（慕田峪）" },
  place: { en: "Huairou, Beijing, China", ja: "中国・北京市懐柔区" },
  year: 1569,
  height: summit.at(0, 10, 0)[1],
  heights: { architectural: maxWallHeight },
  heightSource: {
    en: "For the stretch shown, we estimate 122 m from the foot of the ridge to the top of the highest watchtower from photographs. English Wikipedia gives the wall’s height above local ground as 7–8.5 m.",
    ja: "ここに描いた区間では、尾根のふもとから一番高い見張り台の先までを写真から122メートルと見積もりました。ウィキペディア英語版によると、城壁の高さは足元の地面から7〜8.5メートルです。",
  },
  at: { lon: 116.5619, lat: 40.43801667 },
  turn: 159,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Steven Kevil (CC BY-SA 4.0), Velatrix (CC0), xiquinhosilva (CC BY 2.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのSteven Kevil（CC BY-SA 4.0）、Velatrix（CC0）、xiquinhosilva（CC BY 2.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "Traced the steps from the three roofs at the pass up the winding ridge, the arched doors and the battlements on both sides of the wall.",
      ja: "写真を見ながら、関所の三つの屋根から尾根を曲がりながら登る階段と、アーチ形の入り口、城壁の両側のぎざぎざをなぞりました。",
    },
  },
  tags: ["monument", "fortification", "beijing", "china"],
  status: "real",
  setting: { surroundings: "grass", light: "flood", lamp: "#ffcd88" },
  build,
};
