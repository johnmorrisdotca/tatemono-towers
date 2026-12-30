import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import { archHead, archWall } from "../parts/arch.ts";
import { dome } from "../parts/dome.ts";
import type { Detail, Landmark } from "../types.ts";

const marble = "hassanIiMosqueMarble";
const ivory = "hassanIiMosqueIvory";
const granite = "hassanIiMosqueGranite";
const carving = "hassanIiMosqueCarving";
const screen = "hassanIiMosqueScreen";
const shadow = "hassanIiMosqueShadow";
const cedar = "hassanIiMosqueCedar";
const bronze = "hassanIiMosqueBronze";
const gold = "hassanIiMosqueGold";
const tile = "hassanIiMosqueTile";
const jade = "hassanIiMosqueJade";
const turquoise = "hassanIiMosqueTurquoise";
const blue = "hassanIiMosqueBlue";
const cobalt = "hassanIiMosqueCobalt";
const roofTile = "hassanIiMosqueRoof";
const paving = "hassanIiMosquePaving";
const inlay = "hassanIiMosqueInlay";
const seawall = "hassanIiMosqueSeawall";
const zellij = "hassanIiMosqueZellij";
const signs = [-1, 1];
const bearings = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const;
const pi = Math.PI;
const deck = 8.4;
const diagonal = Math.SQRT1_2;
const towerX = 68.5 * diagonal;
const towerZ = towerX;
const height = 210;

type Face = (x: number, y: number, depth: number) => Vec3;
type Band = readonly [offset: number, depth: number, material: MaterialName, shade?: number];

// From the seawall the minaret faces us squarely and the two walls of the hall recede behind it.
function site(x: number, y: number, z: number): Vec3 {
  return [(x + z) * diagonal, y, (z - x) * diagonal];
}

function wall(cx: number, cz: number, nx: number, nz: number, distance: number, base = deck): Face {
  return (x, y, d) => site(cx + nz * x + nx * (distance + d), base + y, cz - nx * x + nz * (distance + d));
}

function towerLevel(y: number): number {
  return deck + 0.977 * y;
}

function towerFace(nx: number, nz: number, distance: number): Face {
  return (x, y, d) => [towerX + nz * x + nx * (distance + d), towerLevel(y), towerZ - nx * x + nz * (distance + d)];
}

function panel(out: Builder, p: Face, m: MaterialName, x: number, w: number, y: number, top: number, d: number, shade = 1): void {
  const a = p(x - w / 2, y, d);
  const b = p(x + w / 2, y, d);
  out.pane(m, a, [b[0] - a[0], 0, b[2] - a[2]], [0, p(x, top, d)[1] - a[1], 0], shade);
}

function block(out: Builder, p: Face, m: MaterialName, x: number, w: number, y: number, top: number, back: number, front: number, shade = 1): void {
  const a = p(x - w / 2, y, back);
  const b = p(x + w / 2, y, back);
  const c = p(x - w / 2, y, front);
  out.block(m, a, [b[0] - a[0], 0, b[2] - a[2]], [0, p(x, top, back)[1] - a[1], 0], [c[0] - a[0], 0, c[2] - a[2]], shade);
}

function surround(out: Builder, p: Face, x: number, w: number, y: number, top: number, t: number, d: number, m: MaterialName): void {
  for (const s of signs) block(out, p, m, x + s * (w - t) / 2, t, y, top, 0, d);
  for (const h of [y, top - t]) block(out, p, m, x, w - 2 * t, h, h + t, 0, d);
}

// The smaller arches narrow again at the springing line.
function arch(out: Builder, p: Face, x: number, foot: number, spring: number, w: number, rise: number,
  d: number, fill: MaterialName | null, steps: number, bands: readonly Band[] = [], throat = 0.09): void {
  const head = archHead("pointed", 2, 1, steps);
  const at = (i: number, r: number, z: number) => {
    const jamb = i < 0 || i >= head.length;
    const [u, v] = head[Math.max(0, Math.min(i, head.length - 1))]!;
    const swell = 1 + throat * Math.sin(pi * Math.min(1, v * 1.7));
    return p(x + u * (w / 2 + r) * swell, jamb ? foot : spring + v * (rise + r), d + z);
  };
  if (fill) {
    panel(out, p, fill, x, w, foot, spring, d);
    const center = p(x, spring, d);
    for (let i = 0; i + 1 < head.length; i++) out.tri(fill, center, at(i + 1, 0, 0), at(i, 0, 0));
  }
  let r = 0;
  let z = 0;
  for (const [next, depth, m, shade] of bands) {
    for (let i = -1; i < head.length; i++) {
      out.quad(m, at(i, r, z), at(i + 1, r, z), at(i + 1, next, depth), at(i, next, depth), shade);
    }
    r = next;
    z = depth;
  }
}

function lozenge(out: Builder, p: Face, m: MaterialName, x: number, y: number, rx: number, ry: number, d: number, shade = 1): void {
  const a = p(x, y - ry, d);
  const b = p(x + rx, y, d);
  const c = p(x - rx, y, d);
  out.pane(m, a, [b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]], shade);
}

function star(out: Builder, p: Face, x: number, y: number, r: number, d: number, m: MaterialName, points = 8): void {
  const at = (i: number) => {
    const a = i * pi / points;
    const radius = i % 2 ? r * 0.55 : r;
    return p(x + radius * Math.cos(a), y + radius * Math.sin(a), d);
  };
  const center = p(x, y, d + Math.min(0.09, r * 0.22));
  for (let i = 0; i < 2 * points; i++) out.tri(m, center, at(i), at(i + 1), i % 2 ? 0.84 : 1);
}

// Interlocking lozenges in the long panels of pierced stone.
function lattice(out: Builder, p: Face, x: number, w: number, y: number, top: number, d: number, cols: number, rows: number): void {
  const dx = w / cols;
  const dy = (top - y) / rows;
  panel(out, p, carving, x, w, y, top, d);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const u = x - w / 2 + (i + 0.5) * dx;
      const v = y + (j + 0.5) * dy;
      const at = (a: number, b: number, h: number) => p(u + dx * a, v + dy * b, d + h);
      const knot = (i + j) % 2 === 0;
      lozenge(out, p, knot ? zellij : screen, u, v, dx * 0.32, dy * 0.37, d + 0.018);
      lozenge(out, p, knot ? blue : granite, u, v, dx * 0.14, dy * 0.2, d + 0.034);
      for (const s of signs) {
        const a = at(0, -0.5 * s, 0.1);
        const b = at(0.5, 0, 0.1);
        const c = at(0, 0.5 * s, 0.1);
        const e = at(-0.5, 0, 0.1);
        const inner = at(0, -0.33 * s, 0.06);
        out.quad(ivory, a, s > 0 ? b : e, at(0.34 * s, 0, 0.06), inner, 0.95);
        out.quad(marble, s > 0 ? b : e, c, at(0, 0.33 * s, 0.06), at(0.34 * s, 0, 0.06), 0.96);
      }
      if (i && j) {
        lozenge(out, p, ivory, u - dx / 2, v - dy / 2, dx * 0.24, dy * 0.31, d + 0.12);
        lozenge(out, p, carving, u - dx / 2, v - dy / 2, dx * 0.08, dy * 0.15, d + 0.14);
      }
    }
  }
}

function gate(out: Builder, p: Face, x: number, w: number, h: number, d: number): void {
  const spring = h - w * 0.74;
  arch(out, p, x, 0, spring, w, h - spring, d, cedar, 7, [
    [0.13, 0.07, bronze], [0.35, 0.23, carving, 0.75], [0.56, 0.3, ivory], [0.66, 0, granite],
  ]);
  for (const s of signs) {
    const u = x + s * w / 4;
    panel(out, p, bronze, u, w * 0.47, 0.08, spring, d + 0.026);
    for (let j = 0; j < 3; j++) {
      const v = spring * (j + 0.5) / 3;
      panel(out, p, tile, u, w * 0.398, v - spring * 0.145, v + spring * 0.145, d + 0.044, 0.63);
      lozenge(out, p, bronze, u, v, 0.19 * w, spring * 0.14, d + 0.061);
      star(out, p, u, v, Math.min(w * 0.16, spring * 0.11), d + 0.08, gold);
    }
  }
  star(out, p, x, spring + w * 0.27, w * 0.26, d + 0.025, bronze, 12);
}

function portal(out: Builder, p: Face, x: number, span: number, top: number, major: boolean, full: boolean): void {
  const w = span * 0.77;
  const rise = w * 0.61;
  const spring = top - rise - 3.2;
  const door = major ? w * 0.47 : w * 0.28;
  const doorTop = major ? top * 0.56 : top * 0.315;
  if (!full) {
    arch(out, p, x, 0, spring, w, rise, 0.04, carving, 3, [], 0);
    arch(out, p, x, 0, spring, w - 1.7, rise - 0.9, 0.09, marble, 3, [], 0);
    arch(out, p, x, 0, doorTop - door * 0.7, door, door * 0.7, 0.15, major ? shadow : bronze, 3);
    return;
  }
  archWall(out, marble, p(x - span / 2, 0, 0), p(x + span / 2, 0, 0), {
    kind: "pointed", width: w, spring, rise, top, depth: 1.8, reveal: granite, revealShade: 0.76,
  }, "full");
  panel(out, p, ivory, x, w + 0.2, 0, top - 1, -1.8, 0.93);
  arch(out, p, x, 0, spring, w, rise, 0, null, 8, [
    [0.15, 0.23, ivory], [0.39, 0.23, granite], [0.52, 0.3, ivory], [0.66, 0.01, carving],
  ], 0);
  const head = archHead("pointed", w, rise, 8);
  for (let j = 0; j + 1 < head.length; j++) {
    const [a, b] = head[j]!;
    const [c, e] = head[j + 1]!;
    const tooth = (t: number, z: number) => p(x + a + (c - a) * t, spring + b + (e - b) * t, z);
    for (let k = 0; k < 3; k++) {
      const l = (k + 0.06) / 3;
      const r = (k + 0.94) / 3;
      const tip = p(x + (a + (c - a) * (l + r) / 2) * 0.962, spring + (b + (e - b) * (l + r) / 2) * 0.962, -0.42);
      out.tri(ivory, tooth(l, 0.02), tip, tooth(r, 0.02));
      out.tri(marble, tooth(l, 0.02), tooth(l, -0.94), tip, 0.84);
      out.tri(granite, tip, tooth(r, -0.94), tooth(r, 0.02), 0.81);
      out.tri(marble, tooth(l, -0.94), tooth(r, -0.94), tip, 0.9);
    }
  }
  const field = w * 0.46;
  arch(out, p, x, 0, spring, field, field * 0.77, -1.76, marble, 8,
    [[0.18, 0.17, granite], [0.46, 0.22, ivory], [0.58, 0.04, carving]]);
  for (let row = 0; row < 20; row++) {
    const y = (row + 0.5) * (spring + field * 0.7) / 20;
    const reach = y <= spring ? 1 : Math.sqrt(Math.max(0, 1 - ((y - spring) / (field * 0.71)) ** 2));
    for (let col = -4; col <= 4; col++) {
      const offset = col + (row % 2) * 0.5;
      if (y < doorTop + 0.6 || Math.abs(offset) + 0.5 > 4.5 * reach) continue;
      const u = x + offset * field / 9;
      lozenge(out, p, ivory, u, y, field * 0.052, 0.49, -1.72);
      lozenge(out, p, carving, u, y, field * 0.025, 0.29, -1.7);
    }
  }
  gate(out, p, x, door, doorTop, -1.64);
  for (const s of signs) {
    const u = x + s * (w / 2 + 0.12);
    out.tube(granite, p(u, 0.7, 0.23), p(u, spring, 0.23), 0.62);
    for (const y of [0, spring - 0.55]) block(out, p, ivory, u, 0.94, y, y + 0.72, -0.1, 0.71);
    const jamb = x + s * (span / 2 - 0.22);
    block(out, p, ivory, jamb, 0.4, 0, top, -0.01, 0.32);
    panel(out, p, granite, jamb, 0.16, 0.3, top - 0.25, 0.34);
    const slit = x + s * w * 0.386;
    arch(out, p, slit, 0, spring * 0.93, w * 0.109, w * 0.105, -1.73, carving, 5,
      [[0.13, 0.07, ivory], [0.21, 0.02, granite]]);
    arch(out, p, slit, 0, spring * 0.38, w * 0.078, w * 0.072, -1.64, screen, 4);
    for (let k = 0; k < 7; k++) {
      lozenge(out, p, ivory, slit, spring * (0.53 + 0.064 * k), 0.39, 0.41, -1.59);
    }
    const relief = x + s * w * 0.39;
    arch(out, p, relief, top - 7, top - 5.7, 1.13, 1.25, 0.035, carving, 5, [[0.22, 0.12, ivory]]);
    star(out, p, relief, top - 3.2, 0.84, 0.025, marble);
  }
  block(out, p, ivory, x, span, top - 0.39, top, -2, 0.38);
}

// The green roof has a broad flat centre above the middle nave.
function roof(out: Builder, cx: number, cz: number, width: number, depth: number, y: number,
  top: number, flatW: number, flatD: number, full: boolean): void {
  block(out, wall(cx, cz, 0, 1, 0), cedar, 0, width, y - 0.92, y, -depth / 2, depth / 2);
  for (const [nx, nz] of bearings) {
    const half = (nx ? depth : width) / 2;
    const end = (nx ? flatD : flatW) / 2;
    const run = (nx ? width - flatW : depth - flatD) / 2;
    const p = wall(cx, cz, nx, nz, (nx ? width : depth) / 2);
    const at = (s: number, f: number, lift = 0) => p(s * (half + (end - half) * f), y + (top - y) * f + lift, -run * f);
    const rows = full ? Math.ceil(Math.hypot(top - y, run) / 0.38) : 1;
    for (let j = 0; j < rows; j++) {
      const a = j / rows;
      const b = (j + 1) / rows;
      out.quad(roofTile, at(-1, a), at(1, a), at(1, b), at(-1, b), 0.95 + 0.05 * Math.sin(j * 5));
      if (full) out.quad(roofTile, at(-1, a, 0.04), at(1, a, 0.04), at(1, a + 0.18 / rows, 0.04), at(-1, a + 0.18 / rows, 0.04), 0.72);
    }
    if (!full) continue;
    out.stick(jade, at(-1, 0), at(-1, 1), 0.49, 0.51);
    out.stick(jade, at(-1, 1), at(1, 1), 0.36);
    block(out, p, jade, 0, half * 2, y - 0.27, y + 0.05, -0.42, 0.17);
    for (let k = -Math.floor(half); k <= Math.floor(half); k++) {
      const f = Math.min(1, (half - Math.abs(k)) / (half - end));
      if (f > 0) out.rib(tile, p(k, y, 0), p(k, y + f * (top - y), -run * f), 0.14, 0.11, site(nx, 0, nz));
    }
  }
  const cap = wall(cx, cz, 0, 1, 0);
  out.quad(roofTile, cap(-flatW / 2, top, flatD / 2), cap(flatW / 2, top, flatD / 2),
    cap(flatW / 2, top, -flatD / 2), cap(-flatW / 2, top, -flatD / 2));
  if (full && flatW > 40) {
    for (let j = -25; j < 25; j++) {
      out.pane(roofTile, cap(2 * j + 0.04, top + 0.03, flatD / 2), site(1.92, 0, 0), site(0, 0, -flatD), j % 2 ? 0.88 : 0.95);
      out.rib(tile, cap(2 * j, top, -flatD / 2), cap(2 * j, top, flatD / 2), 0.17, 0.12, [0, 1, 0]);
    }
    out.stick(bronze, cap(0, top + 0.08, -flatD / 2), cap(0, top + 0.08, flatD / 2), 0.25);
    for (const s of signs) block(out, cap, tile, 0, flatW, top, top + 0.42, s * 16.5 - 0.34, s * 16.5 + 0.34);
  }
}

function hall(out: Builder, full: boolean): void {
  const inset = full ? 2 : 0;
  const centre = wall(0, 0, 0, 1, 0);
  block(out, centre, marble, 0, 200 - 2 * inset, 0, 27, -50 + inset, 50 - inset);
  block(out, centre, marble, 0, 156, 27, 41.8, -39, 39);
  for (const [nx, nz] of bearings) {
    const half = nx ? 50 : 100;
    const count = nx ? 3 : 9;
    const span = 2 * half / count;
    const p = wall(0, 0, nx, nz, nx ? 100 : 50);
    for (let i = 0; i < count; i++) {
      const x = (i + 0.5) * span - half;
      const major = nx ? i === 1 : i === 2 || i === 6 || (i === 4 && nz < 0);
      const top = major ? (nx ? 35.6 : 32.5) : 27;
      if (major) block(out, p, marble, x, span, 27, top, -9.5, -inset);
      if (full) {
        out.quad(marble, p(x - span / 2, top, 0), p(x + span / 2, top, 0),
          p(x + span / 2, top, -2), p(x - span / 2, top, -2));
        if (major) {
          for (const s of signs) block(out, p, marble, x + s * (span / 2 - 0.12), 0.24, 27, top, -2.1, 0.01);
        }
      }
      portal(out, p, x, span, top, major, full);
    }
    for (const s of signs) {
      block(out, p, marble, s * (half - 1.3), 2.6, 0, 28.3, -2.7, 0.48);
      if (full) {
        block(out, p, ivory, s * (half - 1.3), 2.86, 27.7, 28.45, -2.79, 0.65);
        panel(out, p, carving, s * (half - 1.3), 0.8, 1, 27, 0.5);
      }
    }
    const upper = wall(0, 0, nx, nz, nx ? 78 : 39);
    const length = nx ? 78 : 156;
    const bays = nx ? 3 : 9;
    for (let i = 0; i < bays; i++) {
      const x = length * ((i + 0.5) / bays - 0.5);
      arch(out, upper, x, 28, 32.4, 11.8, 7.2, 0.035, full ? carving : granite, full ? 6 : 3);
      if (!full) continue;
      arch(out, upper, x, 28, 32.4, 11, 6.7, 0.065, marble, 6, [[0.12, 0.16, ivory]]);
      for (const s of signs) {
        arch(out, upper, x + s * 1.72, 28.1, 32.7, 2.48, 2.6, 0.095, screen, 5,
          [[0.19, 0.14, ivory], [0.41, 0, granite]]);
        panel(out, upper, carving, x + s * 1.72, 0.22, 28.1, 32.7, 0.12);
      }
      star(out, upper, x, 36.5, 1.16, 0.11, ivory);
    }
    if (full) {
      block(out, upper, granite, 0, length, 39.9, 40.42, -0.2, 0.65);
      block(out, upper, ivory, 0, length + 2, 40.42, 41.13, -0.3, 1.03);
      const brackets = Math.floor(length / 1.35);
      for (let j = 0; j < brackets; j++) {
        const x = length * ((j + 0.5) / brackets - 0.5);
        out.stick(cedar, upper(x, 39.75, 0.18), upper(x, 41.2, 1.94), 0.42, 0.56);
      }
    }
  }
  roof(out, 0, 0, 160, 82, 42, 60, 100, 34, full);
  for (const s of signs) {
    block(out, centre, marble, s * 84.3, 12.6, 27, 29.3, -34, 34);
    roof(out, s * 84.35, 0, 12.7, 68, 30, 33.1, 3, 54, full);
  }
}

function gallery(out: Builder, p: Face, bays: number, full: boolean): void {
  const half = bays * 3.25;
  for (let i = 0; i < bays; i++) {
    const x = (i + 0.5) * 6.5 - half;
    const raised = i === 0 || i === bays - 1 || x === 0;
    const top = raised ? 13.6 : 11.7;
    const opening = { kind: "pointed", width: raised ? 4.32 : 4.85, spring: 6.2, rise: raised ? 4.9 : 3.85, top, reveal: granite } as const;
    archWall(out, marble, p(x - 3.25, 0, 0), p(x + 3.25, 0, 0), { ...opening, depth: 3.1 }, full ? "full" : "light");
    archWall(out, marble, p(x + 3.25, 0, -3.1), p(x - 3.25, 0, -3.1), { ...opening, depth: 0 }, full ? "full" : "light");
    block(out, p, ivory, x, 6.5, top - 0.12, top + 0.4, -3.38, 0.3);
    if (full) {
      arch(out, p, x, 0, 6.2, opening.width, opening.rise, 0, null, 8, [[0.18, 0.15, ivory], [0.32, 0, carving]], 0);
      for (const s of signs) {
        const u = x + s * (opening.width / 2 + 0.16);
        out.tube(granite, p(u, 0, 0.04), p(u, 6.2, 0.04), 0.42);
        block(out, p, ivory, u, 0.63, 5.87, 6.31, -0.3, 0.34);
        block(out, p, marble, u, 0.68, 0, 1.08, -0.34, 0.38);
      }
      block(out, p, paving, x, 6.5, top + 0.4, top + 0.58, -3.42, 0.34);
      if (raised) {
        arch(out, p, x, 0, 4.4, 3.45, 3.34, -1.46, null, 8,
          [[0.22, 0.13, ivory], [0.48, 0.02, marble]], 0);
        for (const s of signs) {
          const jamb = x + s * 2.92;
          block(out, p, marble, jamb, 0.67, 0, top, -0.08, 0.45);
          panel(out, p, screen, jamb, 0.54, 0.3, 13.28, 0.47);
          for (let k = 0; k < 22; k++) lozenge(out, p, ivory, jamb, 0.6 + 0.59 * k, 0.25, 0.28, 0.49);
        }
      }
    }
    if (raised) for (const s of signs) block(out, p, marble, x + s * 3.16, 0.18, 11.7, top, -3.1, 0);
  }
  for (const s of signs) block(out, p, marble, s * (half - 0.32), 0.78, 0, 12.6, -3.22, 0.11);
}

// Closely spaced openings run along the edge of the platform above the Atlantic.
function platform(out: Builder, full: boolean): void {
  const centre = wall(0, 0, 0, 1, 0, 0);
  for (const [half, back, front] of [[109, -58, 58], [53, 58, 96]] as const) {
    out.quad(paving, centre(-half, deck, front), centre(half, deck, front), centre(half, deck, back), centre(-half, deck, back));
    out.quad(seawall, centre(-half, 0, back), centre(half, 0, back), centre(half, 0, front), centre(-half, 0, front));
  }
  const edge = (p: Face, width: number, count: number, vents: boolean) => {
    if (!full) {
      panel(out, p, seawall, 0, width, 0, deck, 0, 0.84);
      return;
    }
    const pitch = width / count;
    const w = pitch * (vents ? 0.38 : 0.57);
    const a = p(0, 0, 0);
    const b = p(0, 0, 1);
    const normal: Vec3 = [b[0] - a[0], 0, b[2] - a[2]];
    block(out, p, marble, 0, width, deck - 0.34, deck, -0.94, 0.16);
    panel(out, p, vents ? paving : screen, 0, width, 0, deck - 0.34, -0.92, vents ? 0.87 : 0.67);
    for (let i = 0; i < count; i++) {
      const x = (i + 0.5) * pitch - width / 2;
      archWall(out, seawall, p(x - pitch / 2, 0, 0), p(x + pitch / 2, 0, 0), {
        kind: "pointed", width: w, spring: 5.72, rise: 1.06, top: deck - 0.34,
        depth: 0.92, reveal: carving, revealShade: 0.72,
      }, "light");
      if (vents) {
        arch(out, p, x, 5.08, 5.72, w, 1.06, -0.9, shadow, 3, [], 0);
        for (const s of signs) {
          out.rib(marble, p(x, 6.81, 0), p(x + s * pitch * 0.47, 8, 0), 0.11, 0.06, normal);
        }
      }
      panel(out, p, carving, x + pitch * 0.39, 0.12, 0, 7.94, 0.018, 0.83);
    }
  };
  edge(wall(0, -58, 0, -1, 0, 0), 218, 68, false);
  edge(wall(0, 96, 0, 1, 0, 0), 106, 33, true);
  for (const s of signs) {
    edge(wall(109 * s, 0, s, 0, 0, 0), 116, 36, false);
    edge(wall(81 * s, 58, 0, 1, 0, 0), 56, 17, false);
    edge(wall(53 * s, 77, s, 0, 0, 0), 38, 12, true);
  }
  if (!full) return;
  for (let j = 0; j < 9; j++) {
    for (let i = -10; i <= 10; i++) {
      const x = i * 4.8;
      const z = 53 + j * 4.8;
      for (const [r, lift, m] of [[2.39, 0.012, inlay], [1.98, 0.023, marble]] as const) {
        out.pane(m, centre(x, deck + lift, z + r), site(r, 0, -r), site(-r, 0, -r), 0.93);
      }
      out.pane(inlay, centre(x - 0.29, deck + 0.034, z + 0.29), site(0.58, 0, 0), site(0, 0, -0.58));
    }
  }
}

// The large star on each face is flanked by two half stars at the corners.
function mosaic(out: Builder, p: Face, x: number, y: number, radius: number, d: number, rays: number): void {
  const at = (k: number, r: number) => {
    const t = k * pi / rays;
    return p(x + radius * r * Math.cos(t), y + radius * r * Math.sin(t), d);
  };
  const first = x === 13 ? rays / 2 : x === -13 ? -rays / 2 : 0;
  const count = Math.abs(x) === 13 ? rays : 2 * rays;
  for (let i = first; i < first + count; i++) {
    let a = 0.09;
    let b = 0.09;
    out.tri(ivory, p(x, y, d), at(i, a), at(i + 1, b));
    for (const [inner, outer, m, alternate] of [
      [0.14, 0.24, cobalt, blue], [0.21, 0.31, marble, zellij], [0.4, 0.34, jade, zellij],
      [0.47, 0.57, cobalt, blue], [0.52, 0.61, turquoise, zellij], [0.77, 0.68, blue, jade],
      [0.85, 0.78, zellij, cobalt], [0.91, 1, jade, blue],
    ] as const) {
      const c = i % 2 ? outer : inner;
      const e = i % 2 ? inner : outer;
      out.quad(i % 2 ? alternate : m, at(i, a), at(i, c), at(i + 1, e), at(i + 1, b));
      a = c;
      b = e;
    }
  }
}

function merlons(out: Builder, p: Face, half: number, y: number, count: number, h: number, full: boolean): void {
  const pitch = (2 * half - 1) / (count - 1);
  for (let i = 0; i < count; i++) {
    const x = -half + 0.5 + pitch * i;
    const w = pitch * 0.83;
    if (!full) {
      block(out, p, marble, x, w * 0.72, y, y + h * 0.82, -1, 0);
      continue;
    }
    for (let j = 0; j < 4; j++) {
      const base = y + h * j / 4;
      block(out, p, j === 3 ? ivory : marble, x, w * (1 - 0.27 * j), base, base + h / 4, -1, 0.02);
    }
    lozenge(out, p, granite, x, y + 0.32 * h, w * 0.21, h * 0.23, 0.046);
  }
}

function crown(out: Builder, p: Face, full: boolean): void {
  panel(out, p, zellij, 0, 26, 132.7, 150, 0.04);
  panel(out, p, screen, 0, 25.7, 127.5, 132.4, 0.06);
  if (full) {
    for (let j = 0; j < 11; j++) {
      for (let i = 0; i < 17; i++) {
        const x = (i - 8) * 1.51;
        const y = 141.35 + (j - 5) * 1.49;
        lozenge(out, p, (j + i) % 2 ? blue : cobalt, x, y, 0.73, 0.73, 0.062);
        lozenge(out, p, (i + 2 * j) % 5 ? jade : granite, x, y, 0.23, 0.25, 0.082);
      }
    }
    for (const x of [-13, 0, 13]) mosaic(out, p, x, 141.35, 6.48, 0.11, 24);
    for (const s of signs) {
      for (const t of signs) mosaic(out, p, 6.5 * s, 141.35 + 5.08 * t, 2.56, 0.13, 8);
    }
    for (const y of [132.8, 149.55]) {
      panel(out, p, jade, 0, 26, y, y + 0.34, 0.135);
      for (let k = -20; k <= 20; k++) lozenge(out, p, ivory, k * 0.625, y + 0.17, 0.24, 0.14, 0.15);
    }
    for (let i = -5; i <= 5; i++) {
      const x = i * 2.3;
      arch(out, p, x, 127.56, 130.3, 1.46, 1.26, 0.085, shadow, 5, [[0.2, 0.26, ivory]]);
      for (const s of signs) {
        block(out, p, ivory, x + s * 0.91, 0.35, 127.45, 131, -0.02, 0.51);
        block(out, p, marble, x + s * 0.91, 0.54, 130.42, 131.12, -0.02, 0.66);
      }
      lozenge(out, p, jade, x, 131.64, 0.42, 0.33, 0.39);
    }
  } else {
    star(out, p, 0, 141.35, 7.2, 0.09, blue);
    lozenge(out, p, turquoise, 0, 141.35, 2.4, 2.4, 0.2);
  }
  merlons(out, p, 13, 150.8, 9, 4.1, full);
}

function shaft(out: Builder, p: Face, full: boolean): void {
  panel(out, p, zellij, 0, 19, 103.1, 126.5, 0.047);
  arch(out, p, 0, 103, 112.8, 13.3, 10.9, 0.09, marble, full ? 12 : 3, full ? [
    [0.33, 0.11, granite], [0.66, 0.38, ivory], [1.58, 0.4, marble], [1.86, 0.32, ivory], [2.14, 0, carving],
  ] : [], 0);
  arch(out, p, 0, 103, 110, 9.8, 7.7, 0.14, tile, full ? 9 : 3, full ? [[0.36, 0.25, ivory]] : []);
  arch(out, p, 0, 103, 108.8, 7.6, 6.2, 0.19, shadow, full ? 8 : 3, full ? [[0.28, 0.16, ivory]] : []);
  if (full) {
    const head = archHead("keel", 16.2, 12.24, 13);
    for (const [u, v] of head) {
      lozenge(out, p, ivory, u, 112.8 + v, 0.74, 0.88, 0.54);
      lozenge(out, p, granite, u, 112.8 + v, 0.24, 0.31, 0.58);
    }
    for (const s of signs) {
      arch(out, p, 1.76 * s, 103, 108, 2.54, 2.69, 0.22, cobalt, 6,
        [[0.24, 0.22, ivory], [0.43, 0.05, granite]]);
      star(out, p, s * 7.46, 123.97, 1.12, 0.079, turquoise);
      for (let j = 0; j < 6; j++) {
        for (let i = 0; i < 6 - j; i++) {
          lozenge(out, p, jade, s * (8.85 - i * 0.9), 125.9 - j * 0.9, 0.39, 0.39, 0.069);
        }
      }
    }
  }
  for (let i = -2; i <= 2; i++) {
    arch(out, p, i * 3.15, 102.45, 105, 2.15, 1.86, 0.43, shadow, full ? 5 : 2,
      full ? [[0.19, 0.14, ivory], [0.45, 0.03, granite]] : []);
    if (full) block(out, p, ivory, i * 3.15 - 1.49, 0.34, 102.3, 105.18, -0.02, 0.65);
  }
  for (const s of [-1, 0, 1]) {
    const x = 7.25 * s;
    const w = s ? 3.3 : 9.42;
    if (full) {
      lattice(out, p, x, w, s ? 31.4 : 35.8, 102.25, 0.045, s ? 2 : 6, s ? 33 : 30);
      surround(out, p, x, w + 0.49, 26.1, 102.6, 0.2, 0.27, ivory);
      if (!s) {
        for (const y of [43.4, 58.5, 70.4, 92.8]) {
          lozenge(out, p, granite, 0, y, 4.52, 5.49, 0.21);
          lozenge(out, p, marble, 0, y, 4.25, 5.18, 0.24);
          star(out, p, 0, y, 4.09, 0.28, carving, 12);
          star(out, p, 0, y, 3.55, 0.38, ivory, 12);
          star(out, p, 0, y, 2.25, 0.48, zellij);
          star(out, p, 0, y, 1.43, 0.58, marble);
          for (let k = 0; k < 8; k++) {
            const a = k * pi / 4;
            lozenge(out, p, blue, 2.6 * Math.cos(a), y + 2.6 * Math.sin(a), 0.24, 0.32, 0.51);
          }
        }
      }
    } else {
      panel(out, p, carving, x, w, 26, 102.25, 0.06);
      if (!s) for (const y of [44, 60, 71, 93]) lozenge(out, p, marble, 0, y, 4.2, 5.2, 0.1);
    }
    arch(out, p, x, 26.5, s ? 29.2 : 31, s ? 1.9 : 3.4, s ? 1.85 : 3.06, 0.19, shadow,
      full ? 5 : 2, full ? [[0.2, 0.12, ivory], [0.45, 0, granite]] : []);
  }
  panel(out, p, ivory, 0, 9.38, 77, 84.75, 0.21);
  for (let k = -1; k <= 1; k++) {
    arch(out, p, k * 2.82, 78.1, 81, 1.62, 1.75, 0.26, shadow, full ? 5 : 2,
      full ? [[0.18, 0.09, ivory], [0.37, 0.01, carving]] : []);
  }
  if (full) {
    surround(out, p, 0, 10, 76.9, 84.94, 0.27, 0.33, marble);
    surround(out, p, 0, 19.9, 25.7, 126.95, 0.32, 0.41, ivory);
    surround(out, p, 0, 20.7, 25.3, 127.32, 0.16, 0.18, carving);
    block(out, p, ivory, 0, 19.5, 102.1, 102.55, -0.02, 0.72);
    for (const s of signs) {
      block(out, p, granite, s * 12.59, 0.56, 0, 127.35, -0.02, 0.12);
      block(out, p, ivory, s * 12.1, 0.26, 0, 127.35, -0.02, 0.21);
      for (let j = 0; j < 91; j++) {
        panel(out, p, marble, s * 11.16, 1.57, 1.39 * j, 1.39 * j + 1.36, 0.027, 0.94 + 0.05 * Math.cos(j * 23));
      }
    }
    surround(out, p, 0, 18.75, 0, 21.54, 0.32, 0.24, granite);
    surround(out, p, 0, 17.65, 0, 20.99, 0.21, 0.39, ivory);
    arch(out, p, 0, 0, 9.6, 12, 8.97, 0.04, carving, 10, [
      [0.43, 0.3, ivory], [0.76, 0.31, granite], [1.15, 0.15, marble], [1.39, 0.02, carving],
    ]);
    gate(out, p, 0, 7.3, 13.3, 0.12);
    star(out, p, 0, 15.8, 1.74, 0.08, ivory, 12);
  } else arch(out, p, 0, 0, 9.6, 9, 7, 0.06, bronze, 3);
}

function minaret(out: Builder, full: boolean): void {
  const square = (m: MaterialName, r: number, y: number, top: number, shade = 1) =>
    out.box(m, [towerX - r, towerLevel(y), towerZ - r], [towerX + r, towerLevel(top), towerZ + r], shade);
  square(marble, 13, 0, 150.8);
  square(ivory, 13.38, 126.95, 127.54);
  square(ivory, 13.32, 132.21, 132.78);
  square(ivory, 13.26, 149.94, 150.81);
  square(marble, 7.52, 150.8, 180.25);
  square(jade, 7.77, 174.28, 178.6);
  square(ivory, 7.95, 178.6, 179.31);
  if (full) {
    square(granite, 13.22, 126.6, 126.97, 0.79);
    square(carving, 13.17, 131.94, 132.24);
    square(blue, 7.86, 174.18, 174.88);
    square(tile, 7.91, 178.13, 178.61);
  }
  for (const [nx, nz] of bearings) {
    const p = towerFace(nx, nz, 13);
    shaft(out, p, full);
    crown(out, p, full);
    const q = towerFace(nx, nz, 7.52);
    if (full) {
      lattice(out, q, 0, 7.64, 158.6, 173.1, 0.06, 6, 10);
      surround(out, q, 0, 8.36, 151.1, 173.63, 0.29, 0.23, ivory);
      for (const s of signs) {
        block(out, q, ivory, s * 5.62, 0.94, 150.8, 174.2, -0.1, 0.36);
        panel(out, q, granite, s * 6.37, 0.21, 151, 174.1, 0.04);
      }
      for (let i = -5; i <= 5; i++) {
        lozenge(out, q, blue, i * 1.35, 176.5, 0.67, 1.54, 0.28);
        star(out, q, i * 1.35, 176.5, 0.58, 0.3, turquoise);
      }
    } else panel(out, q, screen, 0, 7.64, 151, 173.1, 0.04);
    for (let i = -1; i <= 1; i++) {
      arch(out, q, i * 2.45, 151, i ? 156.8 : 159.1, 1.68, 2.65, 0.23, shadow, full ? 5 : 2,
        full ? [[0.19, 0.17, ivory], [0.32, 0, carving]] : []);
    }
    merlons(out, q, 7.52, 180.25, 7, 1.97, full);
  }
  dome(out, ivory, [[7.15, 184.4], [7.19, 186.7], [6.88, 188.85], [6.17, 190.64],
    [5.09, 192.1], [3.62, 193.26], [1.86, 193.98], [0.67, 194.23], [0, 194.28]],
  towerX, towerZ, full ? "full" : "light", full ? { lobes: { count: 16, depth: 0.095 }, shade: (_, j) => j % 8 === 0 ? 0.81 : 1 } : { segs: 8 });
  out.turned(bronze, [[0.94, 193.91], [0.94, 194.6], [0.3, 195.1], [0.2, 206.4], [0, height]], towerX, towerZ, full ? 16 : 6);
  for (const [y, r] of [[197.63, 2.04], [202.02, 1.46], [205.28, 0.84]] as const) {
    const steps = full ? 12 : 4;
    const profile = Array.from({ length: steps + 1 }, (_, i): [number, number] => {
      const t = pi * (i / steps - 0.5);
      return [r * Math.cos(t), y + r * Math.sin(t)];
    });
    dome(out, gold, profile, towerX, towerZ, full ? "full" : "light", { segs: full ? 24 : 6 });
    if (full) out.turned(bronze, [[0.28, y - r - 0.39], [r * 0.54, y - r], [r * 0.41, y - r + 0.29]], towerX, towerZ, 16);
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  platform(out, full);
  hall(out, full);
  minaret(out, full);
  gallery(out, wall(0, 92.1, 0, 1, 0), 15, full);
  for (const s of signs) gallery(out, wall(s * 48.75, 69.5, s, 0, 0), 6, full);
  return out.done();
}

export const hassanIiMosque: Landmark = {
  id: "hassan-ii-mosque",
  name: { en: "Hassan II Mosque", ja: "ハッサン2世モスク" },
  place: { en: "Casablanca, Morocco", ja: "モロッコ・カサブランカ" },
  year: 1993,
  status: "real",
  height,
  heights: { architectural: height },
  heightSource: { en: "English Wikipedia: 210 m", ja: "ウィキペディア英語版：210m" },
  at: { lon: -7.6327, lat: 33.6085 },
  turn: 235,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Milamber's portfolio (CC BY 2.0), Nabil Elminaoui (CC BY-SA 3.0), Fraguando (CC BY-SA 4.0), Ayman.mesa25 (CC BY-SA 4.0), FuriousYogi (CC BY-SA 4.0), Walaadari (CC BY-SA 4.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのMilamber's portfolio（CC BY 2.0）、Nabil Elminaoui（CC BY-SA 3.0）、Fraguando（CC BY-SA 4.0）、Ayman.mesa25（CC BY-SA 4.0）、FuriousYogi（CC BY-SA 4.0）、Walaadari（CC BY-SA 4.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "We followed the roof and arches of the prayer hall, the patterned tiles on the square minaret and the small dome at the top in the photographs.",
      ja: "写真を見ながら、礼拝堂の屋根とアーチ、四角い塔のタイルの模様と、塔の上の小さなドームをなぞりました。",
    },
  },
  tags: ["monument", "mosque", "minaret", "casablanca", "morocco"],
  setting: { surroundings: "waterfront", light: "flood", lamp: "#ffda99", show: false },
  build,
};
