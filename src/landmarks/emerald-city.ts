import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import { archHead, archWall } from "../parts/arch.ts";
import type { Detail, Landmark } from "../types.ts";

const jade = "emeraldCityJade";
const dark = "emeraldCityMalachite";
const beryl = "emeraldCityBeryl";
const gem = "emeraldCityGemGlass";
const ivory = "emeraldCityIvory";
const marble = "emeraldCityMarble";
const sand = "emeraldCitySandstone";
const ashlar = "emeraldCityAshlar";
const gold = "emeraldCityGold";
const bronze = "emeraldCityBronze";
const glass = "emeraldCityGlass";
const sky = "emeraldCitySkyGlass";
const slate = "emeraldCitySlate";
const zinc = "emeraldCityZinc";
const brick = "emeraldCityBrick";
const lamp = "emeraldCityLampGlass";
const enamel = "emeraldCityEnamel";
const rose = "emeraldCityRose";
const amber = "emeraldCityAmberGlass";
const pi = Math.PI;
const height = 108;
const signs = [-1, 1];
type Face = (u: number, y: number, d: number) => Vec3;
type Course = readonly [radius: number, level: number, material: MaterialName, tone?: number];

function face(x: number, z: number, a: number, r: number): Face {
  const s = Math.sin(a);
  const c = Math.cos(a);
  return (u, y, d) => [x + u * c + (r + d) * s, y, z - u * s + (r + d) * c];
}

function block(out: Builder, p: Face, m: MaterialName, u: number, w: number, y: number, h: number, back: number, front: number, tone = 1): void {
  const a = p(u - w / 2, y, back);
  const b = p(u + w / 2, y, back);
  const c = p(u - w / 2, y, front);
  out.block(m, a, [b[0] - a[0], 0, b[2] - a[2]], [0, h, 0], [c[0] - a[0], 0, c[2] - a[2]], tone);
}

function pane(out: Builder, p: Face, m: MaterialName, u: number, w: number, y: number, h: number, d: number, tone = 1): void {
  const a = p(u - w / 2, y, d);
  const b = p(u + w / 2, y, d);
  out.pane(m, a, [b[0] - a[0], 0, b[2] - a[2]], [0, h, 0], tone);
}

// The radii of the stone courses run to the flats of the octagon.
function courses(out: Builder, x: number, z: number, n: number, radius: number, level: number, rows: readonly Course[]): void {
  const t = Math.tan(pi / n);
  for (let i = 0; i < n; i++) {
    const p = face(x, z, i * 2 * pi / n, 0);
    let r = radius;
    let y = level;
    for (const [s, h, m, tone] of rows) {
      const a = p(-t * r, y, r);
      const b = p(t * r, y, r);
      if (s === 0) out.tri(m, a, b, [x, h, z], tone);
      else out.quad(m, a, b, p(t * s, h, s), p(-t * s, h, s), tone);
      r = s;
      y = h;
    }
  }
}

function jewel(out: Builder, p: Face, u: number, y: number, d: number, w: number, h: number): void {
  const corners = (k: number, depth: number) => [
    p(u, y - h * k, depth), p(u + w * k, y, depth),
    p(u, y + h * k, depth), p(u - w * k, y, depth),
  ];
  const rim = corners(1, d);
  const seat = corners(0.81, d + w * 0.16);
  const table = corners(0.43, d + w * 0.53);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    out.quad(gold, rim[i]!, rim[j]!, seat[j]!, seat[i]!);
    out.quad(i % 2 ? gem : beryl, seat[i]!, seat[j]!, table[j]!, table[i]!, 0.79 + 0.07 * i);
  }
  out.quad(gem, table[0]!, table[1]!, table[2]!, table[3]!);
}

function windowBay(out: Builder, p: Face, u: number, w: number, bottom: number, top: number, m: MaterialName, door: boolean, seed: number): void {
  const green = m === jade;
  const trim = green ? beryl : marble;
  const h = top - bottom;
  const half = w * (door ? 0.39 : 0.307);
  const rise = Math.min(h * 0.31, half * 1.42);
  const sill = bottom + (door ? 0 : h * 0.13);
  const spring = top - rise - h * 0.115;
  const depth = Math.min(0.64, w * 0.105);
  const lip = Math.min(w * 0.058, h * 0.065);
  const back = door ? bronze : green ? gem : glass;
  const tone = 0.83 + 0.16 * Math.cos(seed * 4.31);
  const at: Face = (v, y, d) => p(u + v, y, d);
  const normal: Vec3 = [p(0, 0, 1)[0] - p(0, 0, 0)[0], 0, p(0, 0, 1)[2] - p(0, 0, 0)[2]];
  const outer = half + lip;
  for (const s of signs) {
    pane(out, at, m, s * (w / 2 + outer) / 2, w / 2 - outer, bottom, h, 0);
    pane(out, at, trim, s * (half + lip / 2), lip, sill, spring - sill, 0.08);
    const a = at(s * half, sill, 0.08);
    const b = at(s * half, spring, 0.08);
    const c = at(s * half, spring, -depth);
    const d = at(s * half, sill, -depth);
    if (s > 0) out.quad(m, a, b, c, d, 0.62);
    else out.quad(m, d, c, b, a, 0.62);
    out.rib(gold, at(s * outer, sill, 0), at(s * outer, spring, 0), lip * 0.38, 0.12, normal);
  }
  if (!door) {
    pane(out, at, m, 0, outer * 2, bottom, sill - bottom, 0, 0.92);
    block(out, at, trim, 0, outer * 2.22, sill - 0.18, 0.18, -depth, 0.24);
  } else {
    out.quad(ashlar, at(-half, sill, 0.1), at(half, sill, 0.1), at(half, sill, -depth), at(-half, sill, -depth));
  }
  pane(out, at, back, 0, half * 2, sill, spring - sill, -depth, tone);
  const steps = w < 4.6 ? 3 : 5;
  const head = archHead("keel", half * 2, rise, steps);
  const outerHead = archHead("keel", outer * 2, rise + lip, steps);
  const hub = at(0, spring, -depth);
  for (let i = 0; i < head.length - 1; i++) {
    const [a, b] = head[i]!;
    const [c, d] = head[i + 1]!;
    const [e, f] = outerHead[i]!;
    const [g, k] = outerHead[i + 1]!;
    const left = at(a, spring + b, 0.08);
    const right = at(c, spring + d, 0.08);
    const l = at(a, spring + b, -depth);
    const r = at(c, spring + d, -depth);
    out.tri(door ? lamp : back, hub, r, l, tone);
    out.quad(m, left, l, r, right, 0.65);
    out.quad(i === steps - 1 || i === steps ? gold : trim, left, right, at(g, spring + k, 0), at(e, spring + f, 0));
    out.quad(m, at(e, spring + f, 0), at(g, spring + k, 0), at(g, top, 0), at(e, top, 0));
    if (Math.abs(i - steps) === 2) out.rib(gold, hub, l, 0.07, 0.08, normal);
  }
  const transom = sill + (spring - sill) * 0.56;
  for (const s of signs) {
    if (door) {
      for (const y of [sill + 0.38, transom + 0.24]) {
        const tall = (y < transom ? transom : spring) - y - 0.24;
        block(out, at, gold, s * half / 2, half - 0.45, y, tall, -depth, 0.02);
        pane(out, at, bronze, s * half / 2, half - 0.65, y + 0.1, tall - 0.2, 0.04, 0.74);
        jewel(out, at, s * half / 2, y + tall / 2, 0.05, 0.56, tall * 0.32);
      }
    } else {
      const lit = (seed + (s > 0 ? 3 : 0)) % 9 === 1;
      pane(out, at, lit ? amber : back, s * half / 2, half, transom, spring - transom, -depth + 0.018, lit ? 0.83 : 1);
    }
  }
  out.rib(gold, at(0, sill, -depth), at(0, spring + rise, -depth), 0.105, 0.12, normal);
  for (const y of [spring, transom]) {
    out.rib(door ? gold : bronze, at(-half, y, -depth), at(half, y, -depth), 0.105, 0.11, normal);
  }
  const axis = -w / 2 + w * 0.047;
  out.rib(trim, at(axis, bottom, 0), at(axis, top, 0), w * 0.094, 0.29, normal);
  block(out, at, green ? gold : sand, axis, w * 0.15, top - 0.46, 0.32, -0.08, 0.4);
  if (h > 14 && !door) {
    const shaft = w * 0.14;
    out.rib(marble, at(axis, sill - 0.2, 0.22), at(axis, top - 0.41, 0.22), shaft, 0.32, normal);
    block(out, at, trim, axis, shaft * 1.43, bottom, sill - bottom, -0.06, 0.61);
    block(out, at, gold, axis, shaft * 1.26, spring - 0.17, 0.22, 0.18, 0.6);
    block(out, at, trim, axis, shaft * 1.63, top - 0.54, 0.54, -0.1, 0.66);
  }
}

function opening(out: Builder, p: Face, span: number, base: number, top: number, green: boolean, door = false): void {
  const sill = door ? base : base + (top - base) * 0.18;
  const spring = top - (top - base) * 0.32;
  const half = span * (door ? 0.15 : 0.24);
  const m = door ? bronze : green ? dark : glass;
  const left = p(-half, spring, 0.04);
  const right = p(half, spring, 0.04);
  out.quad(m, p(-half, sill, 0.04), p(half, sill, 0.04), right, left);
  out.tri(m, left, right, p(0, top - (top - base) * 0.1, 0.04));
}

function drum(out: Builder, full: boolean, x: number, z: number, n: number, r: number, base: number, top: number, bays: number, m: MaterialName, entry = false): void {
  const green = m === jade;
  const trim = green ? beryl : marble;
  const span = 2 * r * Math.tan(pi / n);
  const bottom = entry ? base : base + (top - base) * 0.1;
  const lintel = top - Math.min(1.65, (top - base) * 0.16);
  if (full) {
    if (!entry) courses(out, x, z, n, r, base, [
      [r, bottom - 0.27, green ? dark : ashlar], [r + 0.21, bottom - 0.18, trim], [r, bottom, trim],
    ]);
    courses(out, x, z, n, r, lintel, [
      [r + 0.24, lintel + 0.18, trim, 0.8], [r + 0.24, top - 0.71, m],
      [r + 0.45, top - 0.56, gold], [r + 0.59, top - 0.31, trim, 0.82],
      [r + 0.59, top, trim], [0, top, green ? dark : ashlar],
    ]);
  } else {
    courses(out, x, z, n, r, base, [[r, top, m], [0, top, trim]]);
  }
  for (let i = 0; i < n; i++) {
    const p = face(x, z, i * 2 * pi / n, r);
    if (!full) {
      opening(out, p, span, base, top, green, entry && i === 0);
      continue;
    }
    for (let j = 0; j < bays; j++) {
      const u = span * ((j + 0.5) / bays - 0.5);
      windowBay(out, p, u, span / bays, bottom, lintel, m, entry && i === 0 && j === 1, i * bays + j);
    }
  }
}

function pinnacle(out: Builder, full: boolean, x: number, z: number, y: number, top: number, w: number): void {
  const h = top - y;
  courses(out, x, z, full ? 8 : 5, w, y, full ? [
    [w * 0.74, y + h * 0.12, gold], [w * 0.34, y + h * 0.21, bronze],
    [w * 0.85, y + h * 0.35, gold], [w * 0.9, y + h * 0.43, gold],
    [w * 0.27, y + h * 0.55, gold], [0, top, gold],
  ] : [[0, top, gold]]);
}

// Each roof is divided into leaves by raised gold seams.
function roof(out: Builder, full: boolean, x: number, z: number, base: number, top: number, r: number, neck: number, leaves: number, m: MaterialName, pointed: boolean): void {
  const rows = pointed
    ? [[1, 0], [0.98, 0.06], [0.76, 0.16], [0.49, 0.4], [0.25, 0.7], [0, 1]]
    : [[1, 0], [1, 0.075], [0.98, 0.2], [0.91, 0.34], [0.77, 0.5], [0.55, 0.65], [0.28, 0.81], [0.085, 0.92], [0, 1]];
  const profile = full ? rows : pointed ? [[1, 0], [0.62, 0.26], [0, 1]] : [[1, 0], [0.91, 0.34], [0.46, 0.71], [0, 1]];
  const perLeaf = full ? (r > 12 ? 6 : 3) : 1;
  const n = perLeaf * leaves;
  const point = (i: number, j: number): Vec3 => {
    const row = profile[j]!;
    const a = i * 2 * pi / n;
    const swell = full ? 0.036 * Math.sin(pi * row[1]!) * Math.sin(pi * (i % perLeaf) / perLeaf) : 0;
    const rad = neck + (r - neck) * (row[0]! + swell);
    return [x + rad * Math.sin(a), base + (top - base) * row[1]!, z + rad * Math.cos(a)];
  };
  for (let i = 0; i < n; i++) {
    const a = i * 2 * pi / n;
    const normal: Vec3 = [Math.sin(a), 0, Math.cos(a)];
    for (let j = 0; j < profile.length - 1; j++) {
      const l = point(i, j);
      const b = point(i + 1, j);
      const c = point(i + 1, j + 1);
      const d = point(i, j + 1);
      const tone = full ? 0.88 + 0.075 * Math.cos(2 * pi * (i + 0.5) / perLeaf) + 0.042 * Math.sin(4.8 * i + j * 1.7) : 1;
      const metal = full && (j === 0 || j === profile.length - 2);
      out.quad(metal ? gold : m, l, b, c, d, tone);
      if (!full) continue;
      if (i % perLeaf === 0) out.rib(gold, l, d, r * 0.028, r * 0.022, normal);
      if (r > 12 && j > 0) {
        out.rib(bronze, l, b, 0.085, 0.09, normal);
        if (i % perLeaf !== 0) out.rib(zinc, l, d, 0.086, 0.08, normal);
        const k = i % perLeaf;
        const step = Math.min(k, perLeaf - 1 - k);
        if (j === step + 1 || j === 6 - step) {
          const rising = (k < perLeaf / 2) === (j <= 3);
          out.rib(gold, rising ? l : b, rising ? c : d, 0.17, 0.16, normal);
        }
      } else if (j === 2 && !pointed && r > 6) {
        out.rib(gold, l, b, 0.13, 0.12, normal);
      }
    }
    out.tri(gold, point(i, profile.length - 1), point(i + 1, profile.length - 1), [x, top, z]);
  }
}

function palace(out: Builder, full: boolean): void {
  const n = full ? 16 : 10;
  courses(out, 0, -5, 8, 24, 0, full ? [
    [24, 0.75, ashlar], [23.5, 1.1, marble], [23.5, 3.48, sand],
    [23.82, 3.7, marble], [23.82, 4, marble], [0, 4, ashlar],
  ] : [[24, 4, ashlar], [0, 4, ivory]]);
  drum(out, full, 0, -5, 8, 23, 4, 22, 3, ivory, true);
  drum(out, full, 0, -5, n, 17.7, 22, 41, 2, ivory);
  drum(out, full, 0, -5, n, 15.8, 41, 55, 1, marble);
  roof(out, full, 0, -5, 55, 83, 16.2, 4.25, n, sky, false);
  drum(out, full, 0, -5, 8, 4.2, 83, 94, 1, ivory);
  roof(out, full, 0, -5, 94, 102, 4.52, 0.79, 8, gold, false);
  pinnacle(out, full, 0, -5, 102, height, 0.81);
  const steps = full ? 24 : 3;
  for (let i = 0; i < steps; i++) {
    out.box(marble, [-6.2, 0, 18.54 + i * 10.8 / steps], [6.2, 4 - i * 3.84 / steps, 18.54 + (i + 1) * 10.8 / steps], 1, "-y -z");
  }
  if (!full) return;
  for (const s of signs) {
    out.stick(sand, [s * 6.4, 4.02, 18.3], [s * 6.4, 0.66, 29.3], 0.72, 1.18);
    out.stick(marble, [s * 6.4, 4.63, 18.3], [s * 6.4, 1.27, 29.3], 0.86, 0.18);
  }
  for (let i = 0; i < 8; i++) {
    const p = face(0, -5, i * pi / 4, 23);
    block(out, p, marble, 0, 19.1, 22, 0.31, -0.45, 0.29);
    block(out, p, gold, 0, 19.1, 23.18, 0.17, -0.39, 0.23);
    for (let j = -14; j <= 14; j++) {
      block(out, p, ivory, j * 0.65, j % 7 ? 0.15 : 0.5, 22.31, 0.87, -0.28, 0.12);
    }
    const [x, , z] = p(-9.5, 22, 0);
    pinnacle(out, true, x, z, 22, 27.6, 0.82);
  }
  for (let i = 0; i < n; i++) {
    const a = (i + 0.5) * 2 * pi / n;
    const p = face(0, -5, a, 16.1);
    block(out, p, ivory, 0, 1.14, 41, 13.2, -0.36, 0.68);
    block(out, p, gold, 0, 1.38, 53.5, 0.55, -0.42, 0.79);
    out.stick(marble, p(0, 41.4, 1.85), p(0, 47.4, 0.48), 0.91, 0.83);
    const [x, , z] = p(0, 55, 0.21);
    pinnacle(out, true, x, z, 54.78, 59.7, 0.59);
  }
}

function lightTower(out: Builder, x: number, z: number, foot: number, r: number, base: number, eaves: number,
  peak: number, tip: number, stone: MaterialName, wall: MaterialName, metal: MaterialName, pointed: boolean): void {
  const shoulder = pointed ? 0.26 : 0.42;
  const green = wall === jade;
  const neck = green ? 0.65 : 0.8;
  if (!green) courses(out, x, z, 6, foot, 0, [[r, base, stone]]);
  courses(out, x, z, 6, green ? foot : r, green ? 0 : base, [
    [r, eaves, wall],
    [neck + (r - neck) * (pointed ? 0.62 : 0.84), eaves + (peak - eaves) * shoulder, metal],
    [neck, peak, metal], [0, tip, gold],
  ]);
  for (let i = 0; i < 6; i++) {
    const p = face(x, z, i * pi / 3, r);
    const slope = green ? (foot - r) / eaves : 0;
    opening(out, (u, y, d) => p(u, y, d + (eaves - y) * slope), 2 * r * Math.tan(pi / 6), base, eaves, green);
  }
}

function district(out: Builder, full: boolean): void {
  const n = 8;
  for (const s of signs) {
    const x = s * 30.6;
    const side = s * 36;
    if (!full) {
      lightTower(out, x, -17, 6.6, 5.1, 26, 51, 68, 74, sand, ivory, slate, true);
      lightTower(out, side, 9, 6.1, 5, 21, 35, 49, 53, ivory, sand, enamel, true);
      continue;
    }
    drum(out, full, x, -17, n, 6.6, 0, 26, 1, sand);
    drum(out, full, x, -17, n, 5.8, 26, 40, 1, ivory);
    drum(out, full, x, -17, n, 4.9, 40, 51, 1, marble);
    roof(out, full, x, -17, 51, 68, 5.28, 0.7, n, slate, true);
    pinnacle(out, full, x, -17, 68, 74, 0.74);
    for (let i = 0; i < 8; i++) {
      const p = face(x, -17, (i + 0.5) * pi / 4, 5.36);
      const [u, , v] = p(0, 51, 0);
      pinnacle(out, true, u, v, 51, 56.8, 0.53);
    }
    drum(out, full, side, 9, n, 6.1, 0, 21, 1, ivory);
    drum(out, full, side, 9, n, 5, 21, 35, 1, sand);
    roof(out, full, side, 9, 35, 49, 5.36, 0.61, n, enamel, true);
    pinnacle(out, full, side, 9, 49, 53, 0.65);
  }
  for (const x of [-21, 0, 21]) {
    const z = x === 0 ? -37 : 25;
    const r = x === 0 ? 6.5 : 9.1;
    const h = x === 0 ? 30 : 25;
    if (!full) {
      lightTower(out, x, z, r, r - 0.78, 15, h, h + 13, h + 18, sand, ivory, x ? sky : slate, false);
      continue;
    }
    drum(out, full, x, z, n, r, 0, 15, 2, sand);
    drum(out, full, x, z, n, r - 0.78, 15, h, 1, ivory);
    roof(out, full, x, z, h, h + 13, r - 0.31, 0.98, n, x ? sky : slate, false);
    pinnacle(out, full, x, z, h + 13, h + 18, 1);
  }
}

function house(out: Builder, full: boolean, x: number, z: number, a: number, w: number, floors: number, seed: number): void {
  const p = face(x, z, a, 0);
  const h = 1.2 + floors * 4.2;
  const m = seed % 5 === 2 ? rose : seed % 3 === 0 ? sand : ivory;
  const metal = seed % 4 === 0 ? enamel : seed % 3 === 1 ? slate : zinc;
  const e = w / 2 + 0.33;
  const y = h + 3.4 + (seed % 3) * 0.56;
  if (!full) {
    for (const s of signs) {
      const a = p(-s * e, h, s * 6.23);
      const b = p(s * e, h, s * 6.23);
      const c = p(s * e, h, -s * 6.23);
      const ridge = p(s * (e - 2.7), y, 0);
      out.quad(m, p(-s * e, 0, s * 6.23), p(s * e, 0, s * 6.23), b, a);
      out.quad(m, p(s * e, 0, s * 6.23), p(s * e, 0, -s * 6.23), c, b);
      out.quad(metal, a, b, ridge, p(-s * (e - 2.7), y, 0));
      out.tri(metal, b, c, ridge);
    }
    return;
  }
  for (const s of signs) {
    out.quad(metal, p(-s * e, h, s * 6.23), p(s * e, h, s * 6.23), p(s * (e - 2.7), y, s * 3.5), p(-s * (e - 2.7), y, s * 3.5));
    out.quad(metal, p(s * e, h, s * 6.23), p(s * e, h, -s * 6.23), p(s * (e - 2.7), y, -s * 3.5), p(s * (e - 2.7), y, s * 3.5));
  }
  out.quad(metal, p(2.7 - e, y, 3.5), p(e - 2.7, y, 3.5), p(e - 2.7, y, -3.5), p(2.7 - e, y, -3.5), 0.86);
  block(out, p, ashlar, 0, w + 0.29, 0, 1.12, -6.05, 6.05);
  block(out, p, marble, 0, 2 * e, h - 0.46, 0.46, -6.23, 6.23);
  for (let i = 0; i < 4; i++) {
    const length = i % 2 ? 11.8 : w;
    const wall = face(x, z, a + i * pi / 2, i % 2 ? w / 2 : 5.9);
    const count = Math.round(length / 3.8);
    const bay = length / count;
    const wear = 0.93 + 0.06 * Math.cos(seed + i);
    for (let k = 0; k < floors; k++) {
      const sill = 1.77 + 4.2 * k;
      pane(out, wall, m, 0, length, sill - 0.65, 0.65, 0, wear);
      pane(out, wall, m, 0, length, sill + 2.62, 0.93, 0, wear * 0.96);
    }
    for (let j = 0; j < count; j++) {
      const u = ((j + 0.5) / count - 0.5) * length;
      for (let k = 0; k < floors; k++) {
        const sill = 1.77 + 4.2 * k;
        const tone = 0.77 + 0.22 * Math.sin(7 * seed + j * 2.45 + k * 9.76);
        const top = sill + 2.62;
        const lit = (7 * seed + j * 5 + k * 3 + i) % 8 === 2;
        for (const s of signs) {
          const v = u + s * 0.84;
          pane(out, wall, m, u + s * (bay + 1.68) / 4, bay / 2 - 0.84, sill, 2.62, 0, wear);
          const near = s > 0 ? 0 : -0.26;
          const far = -0.26 - near;
          out.quad(m, wall(v, sill, near), wall(v, top, near), wall(v, top, far), wall(v, sill, far), 0.67);
        }
        out.quad(ashlar, wall(u - 0.84, top, 0), wall(u - 0.84, top, -0.26), wall(u + 0.84, top, -0.26), wall(u + 0.84, top, 0), 0.7);
        out.quad(marble, wall(u - 0.94, sill, 0.18), wall(u + 0.94, sill, 0.18), wall(u + 0.94, sill, -0.26), wall(u - 0.94, sill, -0.26));
        pane(out, wall, marble, u, 1.88, sill - 0.15, 0.15, 0.18);
        pane(out, wall, lit ? amber : glass, u, 1.68, sill, 2.62, -0.26, tone);
        pane(out, wall, bronze, u, 0.09, sill, 2.62, -0.21);
        pane(out, wall, bronze, u, 1.68, sill + 1.79, 0.09, -0.2);
        if (k === 0 && i % 2 === 0 && j === Math.floor(count / 2)) {
          block(out, wall, marble, u, 2.57, 0, 4.72, -0.12, 0.32);
          pane(out, wall, bronze, u, 2, 0.13, 3.4, 0.34);
          pane(out, wall, lamp, u, 2, 3.61, 0.76, 0.34);
          pane(out, wall, gold, u, 0.09, 0.13, 3.4, 0.36);
          block(out, wall, ashlar, u, 2.88, 4.66, 0.23, -0.07, 0.67);
        }
      }
      if (i % 2 === 0) {
        const peak = h + 2.8;
        pane(out, wall, marble, u, 1.86, h, 1.95, 0.13);
        pane(out, wall, glass, u, 1.27, h + 0.53, 1.24, 0.15);
        out.tri(ivory, wall(u - 0.93, h + 1.95, 0.13), wall(u + 0.93, h + 1.95, 0.13), wall(u, peak, 0.13));
        for (const s of signs) {
          const v = u + s * 0.93;
          const front = s > 0 ? 0.13 : -2;
          const back = -1.87 - front;
          out.quad(ashlar, wall(v, h, front), wall(v, h, back), wall(v, h + 1.95, back), wall(v, h + 1.95, front));
          const a0 = s > 0 ? 0.31 : -2;
          const a1 = -1.69 - a0;
          out.quad(slate, wall(v, h + 1.95, a0), wall(v, h + 1.95, a1), wall(u, peak, a1), wall(u, peak, a0));
        }
      }
    }
  }
  const flue = (seed % 2 ? 1 : -1) * (e - 3.9);
  block(out, p, ashlar, flue, 1.2, y, 1.83, -2.3, -1);
  block(out, p, marble, flue, 1.51, y + 1.83, 0.24, -2.45, -0.85);
  out.quad(slate, p(flue - 0.43, y + 2.08, -1.2), p(flue + 0.43, y + 2.08, -1.2),
    p(flue + 0.43, y + 2.08, -2.1), p(flue - 0.43, y + 2.08, -2.1), 0.45);
}

function rampart(out: Builder, full: boolean, a: number, left: number, right: number): void {
  const p = face(0, 0, a, 65);
  const w = right - left;
  const mid = (left + right) / 2;
  if (!full) {
    pane(out, p, jade, mid, w, 0, 12.4, 0);
    out.quad(jade, p(right, 0, -4.2), p(left, 0, -4.2), p(left, 12.4, -4.2), p(right, 12.4, -4.2));
    out.quad(jade, p(left, 12.4, 0), p(right, 12.4, 0), p(right, 12.4, -4.2), p(left, 12.4, -4.2));
    return;
  }
  block(out, p, dark, mid, w, 0, 12.4, -4.2, 0);
  block(out, p, dark, mid, w, 0, 1.68, -4.42, 0.62);
  block(out, p, beryl, mid, w, 1.68, 0.29, -4.3, 0.42);
  block(out, p, jade, mid, w, 10.6, 0.87, -4.3, 0.37);
  block(out, p, gold, mid, w, 11.47, 0.19, -4.41, 0.54);
  block(out, p, jade, mid, w, 11.66, 0.74, 0, 0.55);
  block(out, p, beryl, mid, w, 12.4, 0.22, -4.45, 0.67);
  const bays = Math.round(w / 6);
  const pitch = w / bays;
  const inside = face(0, 0, a + pi, -60.8);
  block(out, inside, jade, -mid, w, 0, 1.58, -0.2, 0.46);
  block(out, inside, beryl, -mid, w, 10.83, 0.36, -0.18, 0.37);
  for (let j = 0; j < 10; j++) {
    const step = pitch / 3;
    for (let i = 0; i <= 3 * bays; i++) {
      const u = left + (i - (j % 2) * 0.5) * step;
      const lo = Math.max(left, u);
      const hi = Math.min(right, u + step);
      if (hi <= lo) continue;
      const wear = 0.82 + 0.056 * Math.sin(i * 54.7 + j * 33.3 + a) + j * 0.013;
      pane(out, p, jade, (lo + hi) / 2, hi - lo - 0.032, 1.98 + j * 0.863, 0.84, 0.034, wear);
    }
  }
  for (let i = 0; i < bays; i++) {
    const u = left + (i + 0.5) * pitch;
    const foot = u - pitch / 2;
    block(out, inside, jade, -foot, 0.67, 1.58, 9.25, -0.1, 0.28);
    pane(out, inside, jade, -u, pitch - 1.36, 2.12, 6.51, 0.04, 0.88);
    out.tri(jade, inside(-u - pitch / 2 + 0.68, 8.63, 0.04), inside(-u + pitch / 2 - 0.68, 8.63, 0.04), inside(-u, 10.25, 0.04), 0.88);
    block(out, p, jade, foot, 0.87, 1.8, 8.93, -0.05, 0.52);
    block(out, p, beryl, foot, 1.18, 10.07, 0.54, 0, 0.69);
    block(out, p, dark, foot, 0.37, 2.13, 7.71, 0.5, 0.57);
    jewel(out, p, u, 7.14, 0.04, 1.39, 2.63);
    for (let j = -1; j <= 1; j++) {
      const v = u + j * pitch / 3;
      pane(out, p, dark, v, 0.62, 11.77, 0.43, 0.58);
      block(out, p, jade, v, pitch * 0.21, 12.62, 1.04, -0.56, 0.49);
      block(out, p, beryl, v, pitch * 0.23, 13.66, 0.16, -0.65, 0.55);
    }
  }
}

function watchtower(out: Builder, full: boolean, x: number, z: number, gate: boolean): void {
  const r = gate ? 5.45 : 4.72;
  const h = gate ? 19 : 14.5;
  if (!full) {
    lightTower(out, x, z, r + 0.47, r - 0.47, h, h + 6.4, h + 12, h + 15, jade, jade, gem, gate);
    return;
  }
  const n = 8;
  courses(out, x, z, n, r + 0.47, 0, [
    [r + 0.47, 1.61, dark], [r, 2.14, beryl], [r, h - 1.63, jade],
    [r + 0.25, h - 1.12, dark], [r + 0.47, h - 0.94, gold],
    [r + 0.59, h - 0.22, jade], [r + 0.59, h, beryl], [0, h, dark],
  ]);
  for (let i = 0; i < n; i++) {
    const p = face(x, z, i * pi / 4, r);
    const u = r * Math.tan(pi / 8);
    pane(out, p, dark, 0, u * 1.29, 3.1, h - 5.6, 0.1);
    pane(out, p, gem, 0, u * 1.09, 3.4, h - 6.27, 0.12, 0.79);
    const normal: Vec3 = [Math.sin(i * pi / 4), 0, Math.cos(i * pi / 4)];
    for (const s of signs) out.rib(beryl, p(s * u * 0.76, 2.11, 0), p(s * u * 0.76, h - 1.59, 0), 0.21, 0.24, normal);
    jewel(out, p, 0, h - 5.31, 0.13, u * 0.55, 2.23);
    block(out, p, gold, 0, 0.13, 3.4, h - 10.8, 0.1, 0.18);
  }
  drum(out, full, x, z, n, r - 0.47, h, h + 6.4, 1, jade);
  roof(out, full, x, z, h + 6.4, h + 12, r - 0.07, 0.66, n, gem, gate);
  pinnacle(out, full, x, z, h + 12, h + 15, 0.72);
}

function gateway(out: Builder, detail: Detail): void {
  const full = detail === "full";
  for (const s of signs) {
    const p = face(0, 64.2, s === 1 ? 0 : pi, 4.8);
    archWall(out, jade, p(-10, 0, 0), p(10, 0, 0), {
      kind: "keel", width: 9.6, spring: 9.3, rise: 5.8, top: 18.3, depth: 4.8,
      reveal: dark, revealShade: 0.74,
    }, detail);
    if (!full) continue;
    const head = archHead("keel", 9.6, 5.8, 8);
    const mould = archHead("keel", 11.72, 7.17, 8);
    const normal: Vec3 = [0, 0, s];
    block(out, p, dark, 0, 18.7, 17.21, 0.73, -0.08, 0.33);
    block(out, p, beryl, 0, 18.9, 17.94, 0.36, -0.08, 0.53);
    for (let i = -9; i <= 9; i++) {
      block(out, p, gold, i * 0.92, 0.36, 17.31, 0.61, 0.28, 0.49);
    }
    for (let i = 0; i < head.length - 1; i++) {
      const [a, b] = head[i]!;
      const [c, d] = head[i + 1]!;
      const [e, f] = mould[i]!;
      const [g, h] = mould[i + 1]!;
      const l = p(a, 9.3 + b, 0.41);
      const r = p(c, 9.3 + d, 0.41);
      const u = p(e, 9.3 + f, 0.09);
      const v = p(g, 9.3 + h, 0.09);
      out.quad(beryl, l, r, v, u, i % 2 ? 0.89 : 1);
      out.quad(dark, l, p(a, 9.3 + b, 0), p(c, 9.3 + d, 0), r);
      out.rib(gold, l, r, 0.23, 0.12, normal);
      out.rib(gold, u, v, 0.2, 0.12, normal);
      out.rib(gold, l, u, 0.075, 0.07, normal);
      const inward: Vec3 = [s * (d - b), a - c, 0];
      for (let j = 1; j <= 3; j++) {
        out.rib(bronze, p(a, 9.3 + b, -j * 1.4), p(c, 9.3 + d, -j * 1.4), 0.18, 0.11, inward);
      }
    }
    for (const k of signs) {
      block(out, p, beryl, k * 5.33, 1.06, 0, 9.3, -0.01, 0.34);
      block(out, p, gold, k * 4.88, 0.19, 0, 9.3, 0.31, 0.52);
      block(out, p, gold, k * 5.32, 1.27, 8.93, 0.37, -0.13, 0.61);
      for (let j = 1; j <= 3; j++) block(out, p, bronze, k * 4.8, 0.18, 0, 9.33, -j * 1.4 - 0.09, -j * 1.4 + 0.09);
      jewel(out, p, k * 4.31, 15.84, 0, 0.97, 1.37);
      block(out, p, dark, k * 6.9, 1.72, 0, 13.54, -0.02, 0.35);
      block(out, p, beryl, k * 6.9, 1.31, 0.76, 12.27, 0.31, 0.58);
      block(out, p, gold, k * 6.9, 1.93, 12.91, 0.31, 0.18, 0.72);
      block(out, p, gold, k * 6.9, 0.2, 6.4, 6.51, 0.53, 0.71);
      const [x, , z] = p(k * 6.9, 0, 1.06);
      block(out, p, bronze, k * 6.9, 0.38, 6.03, 0.34, 0.53, 1.34);
      courses(out, x, z, 6, 0.3, 6.21, [
        [0.72, 6.61, gold], [0.61, 8.22, lamp], [0.79, 8.36, gold], [0, 9.13, bronze],
      ]);
    }
  }
  out.box(dark, [-10, 18.3, 59.1], [10, 19.1, 69.3]);
  out.box(gold, [-10, 19.1, 58.86], [10, 19.42, 69.54]);
  courses(out, 0, 64.2, 8, 4.2, 19.42, full ? [
    [4.2, 19.86, dark], [3.24, 20.41, beryl], [3.24, 21.1, jade],
    [4.08, 21.59, gold], [4.08, 21.88, bronze], [0, 21.88, gold],
  ] : [[3.9, 21.88, gold], [4.55, 23.7, gem], [2.62, 25.6, beryl], [0, 25.6, gem]]);
  if (full) {
    const cut = (i: number, radius: number, y: number): Vec3 => [radius * Math.sin(i * pi / 4), y, 64.2 + radius * Math.cos(i * pi / 4)];
    for (let i = 0; i < 8; i++) {
      const a = cut(i, 3.84, 21.88);
      const b = cut(i + 1, 3.84, 21.88);
      const c = cut(i + 0.5, 4.87, 23.7);
      const d = cut(i - 0.5, 4.87, 23.7);
      const e = cut(i, 2.91, 25.6);
      const f = cut(i + 1, 2.91, 25.6);
      out.tri(dark, a, b, c);
      out.tri(gem, a, c, d, 0.83);
      out.tri(gem, d, c, e);
      out.tri(beryl, c, f, e, 0.91);
      out.tri(gem, e, f, [0, 25.6, 64.2]);
      out.stick(gold, a, cut(i, 4.58, 23.85), 0.18);
    }
  }
  for (const s of signs) watchtower(out, full, s * 11.39, 64.2, true);
}

function paving(out: Builder, full: boolean): void {
  courses(out, 0, 0, 8, 61, 0, [[61, 0.06, ashlar], [0, 0.06, ashlar]]);
  if (!full) return;
  const t = Math.tan(pi / 8);
  for (let i = 0; i < 8; i++) {
    const p = face(0, 0, i * pi / 4, 0);
    for (let j = 0; j < 12; j++) {
      const inner = 21 + j * 3.3;
      const outer = inner + 3.26;
      const count = 6 + Math.floor(j / 2);
      for (let k = 0; k < count; k++) {
        const left = t * (2 * k / count - 1) + 0.0006;
        const right = t * (2 * (k + 1) / count - 1) - 0.0006;
        const tone = 0.87 + 0.064 * Math.sin(5.7 * j + 2.1 * k + i);
        out.quad(j === 5 || j === 10 ? sand : ivory,
          p(left * outer, 0.074, outer), p(right * outer, 0.074, outer),
          p(right * inner, 0.074, inner), p(left * inner, 0.074, inner), tone);
      }
    }
  }
}

function avenue(out: Builder, full: boolean): void {
  const edge = (u: number, z: number, y: number): Vec3 => {
    const t = Math.max(0, (z - 70) / 20);
    return [u + 7 * t * t, y, z];
  };
  const start = 29.25;
  if (!full) {
    for (const z of [start, 70, 80]) {
      const end = z === start ? 70 : z + 10;
      const y = end === 90 ? 0 : 0.14;
      out.quad(brick, edge(-4, end, y), edge(4, end, y), edge(4, z, 0.14), edge(-4, z, 0.14));
    }
    return;
  }
  const rows = 180;
  const course = (i: number) => start + (90 - start) * i / rows;
  for (let i = 0; i < rows;) {
    const next = i === 0 ? 120 : i + 3;
    const z = course(i);
    const end = course(next);
    for (const s of signs) {
      const a = s > 0 ? end : z;
      const b = s > 0 ? z : end;
      out.quad(bronze, edge(4 * s, a, 0), edge(4 * s, b, 0), edge(4 * s, b, 0.14), edge(4 * s, a, 0.14), 0.76);
      out.stick(sand, edge(4.13 * s, z, 0.11), edge(4.13 * s, end, 0.11), 0.32, 0.22);
    }
    i = next;
  }
  for (let i = 0; i < rows; i++) {
    const z = course(i);
    const end = course(i + 1);
    out.quad(bronze, edge(-4, end, 0.14), edge(4, end, 0.14), edge(4, z, 0.14), edge(-4, z, 0.14));
    for (let j = 0; j <= 12; j++) {
      const u = (j - 6) * 0.66 - (i % 2) * 0.33;
      const a = Math.max(-3.96, u) + 0.009;
      const b = Math.min(3.96, u + 0.66) - 0.009;
      if (a >= b) continue;
      const tone = 0.9 + 0.095 * Math.sin(i * 12.31 + j * 5.41);
      out.quad(brick, edge(a, end - 0.008, 0.153), edge(b, end - 0.008, 0.153), edge(b, z + 0.008, 0.153), edge(a, z + 0.008, 0.153), tone);
    }
  }
  out.quad(bronze, edge(-4, 90, 0), edge(4, 90, 0), edge(4, 90, 0.14), edge(-4, 90, 0.14));
  for (const s of signs) {
    for (const z of [31, 39, 54, 72, 80, 88]) {
      const [x] = edge(s * 4.92, z, 0);
      courses(out, x, z, 8, 0.43, 0, [
        [0.43, 0.59, ashlar], [0.23, 0.88, gold], [0.12, 3.79, bronze],
        [0.46, 4.08, gold], [0.36, 4.89, lamp], [0.46, 4.99, gold], [0, 5.54, bronze],
      ]);
    }
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  const half = 65 * Math.tan(pi / 8);
  paving(out, full);
  for (let i = 0; i < 8; i++) {
    const a = i * pi / 4;
    if (i === 0) {
      rampart(out, full, a, -half, -10);
      rampart(out, full, a, 10, half);
    } else rampart(out, full, a, -half, half);
    watchtower(out, full, 68.1 * Math.sin(a + pi / 8), 68.1 * Math.cos(a + pi / 8), false);
  }
  gateway(out, detail);
  avenue(out, full);
  const floors = [3, 4, 3, 5, 4, 3, 4, 4, 3, 5, 3, 4, 3, 4, 5, 3];
  for (let i = 0; i < 16; i++) {
    const a = (i + 0.5) * pi / 8;
    const shift = i === 0 ? 2.7 : i === 15 ? -2.7 : 0;
    const [x, , z] = face(0, 0, a, 50.4)(shift, 0, 0);
    house(out, full, x, z, a, shift ? 11 : 16.25, floors[i]!, i);
  }
  for (const s of signs) house(out, full, s * 18, -31, -s * pi / 6, 13.3, 4, 8 + s);
  district(out, full);
  palace(out, full);
  return out.done();
}

const story = { en: "The Wonderful Wizard of Oz, L. Frank Baum (1900)", ja: "ライマン・フランク・ボーム『オズの魔法使い』（1900年）" };

export const emeraldCity: Landmark = {
  id: "emerald-city",
  name: { en: "Emerald City", ja: "エメラルドの都" },
  place: story,
  year: 0,
  status: "fictional",
  statusNote: { en: "Emerald City is a city in the story The Wonderful Wizard of Oz.", ja: "エメラルドの都は『オズの魔法使い』のお話に出てくる都です。" },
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
      en: "We followed Baum’s description of the yellow brick road leading to green walls around a city of many colours.",
      ja: "ボームの物語に合わせて、黄色いれんがの道の先に緑の城壁を築き、その中にいろいろな色の建物を並べました。",
    },
  },
  tags: ["monument", "fictional", "oz", "city", "palace"],
  setting: { surroundings: "grass", light: "crown", lamp: "#ffda88", from: 83, offices: 1.35 },
  build,
};
