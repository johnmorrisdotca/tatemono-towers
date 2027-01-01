import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

const concrete = "berlinTvTowerConcrete";
const steel = "berlinTvTowerSteel";
const silver = "berlinTvTowerSilver";
const blue = "berlinTvTowerBlueSteel";
const aluminium = "berlinTvTowerAluminium";
const glass = "berlinTvTowerGlass";
const bronze = "berlinTvTowerBronze";
const iron = "berlinTvTowerIron";
const red = "berlinTvTowerRed";
const white = "berlinTvTowerWhite";
const shell = "berlinTvTowerShell";
const lobby = "berlinTvTowerLobby";
const steps = "berlinTvTowerSteps";
const turn = 2 * Math.PI;
const signs = [-1, 1];

function point(a: number, r: number, y: number, offset = 0): Vec3 {
  return [r * Math.sin(a) + offset * Math.cos(a), y, r * Math.cos(a) - offset * Math.sin(a)];
}

function rim(out: Builder, m: MaterialName, inner: number, r: number, y: number, h: number, n: number): void {
  out.turned(m, [[inner, y], [r, y], [r, y + h], [inner, y + h]], 0, 0, n, i => i === 0 ? 0.55 : 1);
}

function rail(out: Builder, m: MaterialName, r: number, y: number, n: number, width: number): void {
  for (let i = 0; i < n; i++) {
    out.stick(m, point(turn * i / n, r, y), point(turn * (i + 1) / n, r, y), width);
  }
}

function shaft(out: Builder, full: boolean): void {
  const radius = (y: number): number => 4.56 + 4.48 * Math.pow(Math.max(0, 1 - y / 191), 1.46);
  const n = full ? 64 : 16;
  if (full) {
    const rows: Vec3[][] = [];
    for (let i = 0; i <= 92; i++) {
      const y = i * 2 + 13;
      for (const dy of [-0.055, 0, 0.055]) {
        const r = radius(y + dy) - (dy === 0 ? 0.012 : 0);
        rows.push(Array.from({ length: n }, (_, k) => point(turn * k / n, r, y + dy)));
      }
    }
    out.skin(concrete, rows, {
      shade: (i, j) => (i % 3 === 1 ? 0.9 : 0.989) + 0.008 * Math.sin(2.7 * j + Math.floor(i / 3) * 13),
    });
    for (const y of [49, 92, 136, 179]) {
      for (let i = 0; i < 6; i++) {
        const a = (i + 0.5) * turn / 6;
        const r = radius(y);
        out.stick(iron, point(a, r - 0.05, y), point(a, r + 0.24, y), 0.36, 0.28);
        out.stick(aluminium, point(a, r + 0.2, y), point(a, r + 0.29, y + 0.28), 0.28, 0.23);
        out.tube(red, point(a, r + 0.25, y + 0.24), point(a, r + 0.25, y + 0.4), 0.19);
      }
    }
  }
  out.turned(concrete, full ? [[9.04, 0], [radius(13), 13]] :
    [[9.04, 0], [radius(85), 85], [radius(150), 150], [4.56, 197]], 0, 0, n);
  for (const y of [185.1, 188.05]) {
    rim(out, aluminium, 4.5, 6.42, y, 1.96, n);
    if (!full) continue;
    rim(out, iron, 4.5, 6.44, y - 0.18, 0.18, n);
    rim(out, silver, 6.3, 6.48, y + 0.24, 0.085, n);
    rim(out, silver, 6.3, 6.48, y + 1.75, 0.09, n);
    for (let j = 0; j < 40; j++) {
      const a = j * turn / 40;
      out.rib(steel, point(a, 6.39, y), point(a, 6.39, y + 1.98), 0.055, 0.085, point(a, 1, 0));
    }
  }
  if (full) {
    rim(out, iron, 4.5, 4.76, 195.3, 0.16, n);
    rim(out, aluminium, 4.5, 5.52, 196.59, 0.56, n);
  }
}

const centre = 212.1;
const radius = 16.05;
const globe = (y: number): number => Math.sqrt(radius * radius - (y - centre) ** 2);
const bays = 60;

// Each steel panel rises to a point. The heavier vertical seams come every three panels.
function facets(out: Builder, low: number, high: number, rows: number): void {
  const start = Math.asin((low - centre) / radius);
  const step = (Math.asin((high - centre) / radius) - start) / rows;
  for (let i = 0; i < rows; i++) {
    const t = start + i * step;
    const y0 = centre + radius * Math.sin(t);
    const y1 = centre + radius * Math.sin(t + step);
    const peak = radius + 0.165;
    const r = peak * Math.cos(t + step / 2);
    const y = centre + peak * Math.sin(t + step / 2);
    const tone = y < 202 ? 0.76 : y < 209 ? 0.88 : 1;
    for (let j = 0; j < bays; j++) {
      const a = turn * j / bays;
      const b = turn * (j + 1) / bays;
      const p = point(a, globe(y0), y0);
      const q = point(b, globe(y0), y0);
      const s = point(b, globe(y1), y1);
      const u = point(a, globe(y1), y1);
      const tip = point((a + b) / 2, r, y);
      const shade = tone * (0.972 + 0.028 * Math.cos(j * 3.73 + i * 8.21));
      out.tri(blue, p, q, tip, shade);
      out.tri(steel, q, s, tip, shade * 0.92);
      out.tri(silver, s, u, tip, shade);
      out.tri(steel, u, p, tip, shade);
      if (j % 3 === 0) out.rib(aluminium, p, u, 0.072, 0.05, point(a, 1, 0));
    }
    if (i > 0 && i % 2 === 0) {
      out.turned(aluminium, [[globe(y0 - 0.02) + 0.022, y0 - 0.02], [globe(y0 + 0.02) + 0.022, y0 + 0.02]], 0, 0, bays);
    }
  }
}

function windows(out: Builder, bottom: number, top: number): void {
  const r0 = globe(bottom);
  const r1 = globe(top);
  for (let j = 0; j < bays; j++) {
    const a = j * turn / bays;
    const b = (j + 1) * turn / bays;
    const corner = (x: number, h: number, recess = 0): Vec3 => {
      const r = r0 + h * (r1 - r0) - recess;
      const y = bottom + h * (top - bottom);
      return point((a + b) / 2, r * Math.cos(Math.PI / bays), y, (2 * x - 1) * r * Math.sin(Math.PI / bays));
    };
    const frame = [corner(0, 0), corner(1, 0), corner(1, 1), corner(0, 1)];
    const lip = [corner(0.075, 0.07), corner(0.925, 0.07), corner(0.925, 0.91), corner(0.075, 0.91)];
    const pane = [corner(0.075, 0.07, 0.12), corner(0.925, 0.07, 0.12), corner(0.925, 0.91, 0.12), corner(0.075, 0.91, 0.12)];
    for (let k = 0; k < 4; k++) {
      const next = (k + 1) % 4;
      out.quad(aluminium, frame[k]!, frame[next]!, lip[next]!, lip[k]!, 0.9);
      out.quad(iron, lip[k]!, lip[next]!, pane[next]!, pane[k]!);
    }
    const warm = top > 206 && (j + 2) % 13 < 4;
    out.quad(warm ? bronze : glass, pane[0]!, pane[1]!, pane[2]!, pane[3]!, 0.79 + 0.19 * Math.sin(7.6 * j));
    out.rib(silver, frame[0]!, frame[3]!, j % 3 === 0 ? 0.095 : 0.05, 0.07, point(a, 1, 0));
  }
}

function sphere(out: Builder, full: boolean): void {
  if (!full) {
    for (const [m, levels] of [
      [blue, [196.68, 198.8, 202.1]], [glass, [202.1, 204.7]], [steel, [204.7, 206.1]],
      [glass, [206.1, 208.95]], [steel, [208.95, 213.6, 218.9, 223.4, 226.8]],
    ] as const) {
      out.turned(m, levels.map(y => [globe(y), y] as const), 0, 0, 24);
    }
    return;
  }
  facets(out, 196.68, 202.1, 6);
  windows(out, 202.1, 204.7);
  facets(out, 204.7, 206.1, 1);
  windows(out, 206.1, 208.95);
  facets(out, 208.95, 218.68, 6);
  out.turned(iron, [[globe(218.68), 218.68], [globe(219.14), 219.14]], 0, 0, bays);
  facets(out, 219.14, 226.8, 7);
  for (const y of [202.1, 208.95, 218.68, 219.14, 223.3]) {
    const r = globe(y);
    rim(out, aluminium, r - 0.24, r + 0.16, y - 0.075, 0.15, bays);
    if (y > 210) continue;
    rail(out, iron, r + 0.35, y, bays, 0.095);
    for (let j = 0; j < bays; j++) {
      const a = turn * j / bays;
      out.stick(steel, point(a, r, y), point(a, r + 0.36, y), 0.085);
    }
  }
  for (let j = 0; j < 120; j++) {
    const a = j * turn / 120;
    out.rib(steel, point(a, globe(218.68) - 0.02, 218.68), point(a, globe(219.14) - 0.02, 219.14), 0.27, 0.055, point(a, 1, 0));
  }
  // The maintenance cradle runs on the two tracks around the windows.
  const a = -1.34;
  for (const y of [202.1, 208.95]) {
    out.stick(iron, point(a, globe(y), y), point(a, 16.82, y), 1.75, 0.18);
  }
  for (const s of signs) out.stick(iron, point(a, 16.7, 202.1, s * 0.8), point(a, 16.7, 209, s * 0.8), 0.09);
  out.stick(blue, point(a, 16.65, 202.15), point(a, 16.65, 207.7), 1.52, 0.16, point(a, 1, 0), 0.63);
}

function dish(out: Builder, a: number, h: number, r: number, size: number): void {
  out.stick(iron, point(a, 4.32, h - 0.25), point(a, r, h), 0.14);
  const face = (j: number, depth: number, scale: number): Vec3 => {
    const t = turn * j / 20;
    return point(a, depth, h + scale * Math.sin(t), scale * Math.cos(t));
  };
  for (let i = 0; i < 20; i++) {
    const p = face(i, r, size);
    const q = face(i + 1, r, size);
    const u = face(i, r - size * 0.7, size * 0.85);
    const v = face(i + 1, r - size * 0.7, size * 0.85);
    out.tri(white, point(a, r - 0.045, h), p, q, 0.94);
    out.quad(aluminium, p, u, v, q);
    out.tri(iron, point(a, r - size * 0.7, h), v, u);
  }
}

function galleries(out: Builder, full: boolean): void {
  const n = full ? bays : 24;
  out.turned(full ? concrete : iron, [
    [globe(226.8), 226.8], [6.28, 226.8], [6.28, 228.1], [4.48, 229.3], [4.48, 248.78],
  ], 0, 0, n, () => 0.7);
  rim(out, aluminium, 4.4, 7.77, 227.68, 1.62, n);
  rim(out, aluminium, 2.65, 7.96, 247.12, 1.66, n);
  if (!full) {
    out.turned(iron, [[6.05, 229.3], [6.05, 247.12]], 0, 0, n);
    return;
  }
  for (const y of [227.7, 247.18]) {
    rim(out, iron, 4.44, 7.8, y - 0.14, 0.14, n);
    rim(out, iron, 7.5, y < 230 ? 7.8 : 8, y + 0.72, 0.12, n);
    for (let j = 0; j < 30; j++) {
      const a = turn * j / 30;
      const r = y < 230 ? 7.74 : 7.93;
      out.rib(steel, point(a, r, y), point(a, r, y + 1.58), 0.065, 0.08, point(a, 1, 0));
    }
  }
  for (let j = 0; j < 12; j++) {
    const a = turn * (j + 0.5) / 12;
    out.stick(aluminium, point(a, 6.39, 229.25), point(a, 6.39, 247.15), 0.17, 0.18);
    out.stick(iron, point(a, 6.83, 229.28), point(a, 6.83, 246.3), 0.085);
    for (const h of [233.2, 238.3, 243.4]) {
      out.stick(iron, point(a, 4.4, h), point(a, 6.87, h), 0.12);
      if ((j + Math.round(h)) % 3 === 0) {
        out.stick(white, point(a, 6.92, h - 0.7), point(a, 7.06, h + 0.62), 0.45, 0.28, point(a, 1, 0));
      }
    }
  }
  for (const y of [229.3, 232.52, 235.05, 237.58, 240.11, 242.64, 245.17]) {
    rim(out, iron, 4.37, 6.27, y, 0.24, n);
    rim(out, aluminium, 6.15, 6.34, y + 0.12, 0.18, n);
    for (const h of [0.8, 1.33]) rail(out, h < 1 ? iron : aluminium, 6.22, y + h, 36, 0.065);
    for (let j = 0; j < 36; j++) {
      const a = turn * j / 36;
      out.stick(aluminium, point(a, 6.22, y + 0.25), point(a, 6.22, y + 1.34), 0.055);
      if (j % 3 !== 0) continue;
      out.stick(iron, point(a, 4.4, y - 0.62), point(a, 6.14, y), 0.105);
      if (j % 4 !== 0) out.stick(blue, point(a, 5.1, y + 0.24), point(a, 5.1, y + 1.18), 0.64, 0.56, point(a, 1, 0), 0.65);
    }
  }
  for (const [a, h, r, size] of [
    [-0.36, 230.66, 7.42, 0.56], [0.11, 230.55, 7.34, 0.64], [0.59, 233.8, 7.23, 0.48],
    [1.33, 230.82, 8.67, 1.08], [1.52, 244.8, 8.25, 1.23], [2.24, 231.16, 7.5, 0.92],
    [2.84, 237.22, 7, 0.49], [3.37, 242.78, 7.12, 0.73], [4.33, 230.9, 7.27, 0.82],
    [4.81, 236.72, 7.23, 0.52], [5.59, 243.75, 7.22, 0.66], [5.82, 238.93, 7, 0.38],
  ] as const) dish(out, a, h, r, size);
  const a = -1.63;
  out.stick(aluminium, point(a, 7.4, 248.8), point(a, 8.7, 248.8), 1.76, 1.02);
  out.stick(steel, point(a, 8.46, 248.8), point(a, 8.83, 234.1), 0.62, 0.42);
  out.stick(steel, point(a, 8.83, 234.1), point(a, 6.23, 230.38), 0.54, 0.4);
  out.tube(iron, point(a, 8.62, 248.75), point(a, 9.36, 234.57), 0.065);
  out.stick(iron, point(a, 9.36, 234.57), point(a, 8.72, 234.24), 0.11);
}

function antenna(out: Builder, full: boolean): void {
  const n = full ? 36 : 8;
  const profile = [
    [248.78, 2.99], [250.45, 2.69], [256.75, 2.1], [264.95, 2.03],
    [270.16, 1.68], [276.32, 1.68], [282.5, 1.68], [288.26, 1.68], [294.08, 1.68],
    [299.55, 1.57], [305.14, 1.04], [311.22, 1.04], [317.21, 1.04], [323.73, 1.04],
    [329.82, 1.04], [334.84, 1.04], [339.92, 1.04], [345.01, 0.84], [350.16, 0.84],
    [355.34, 0.84], [360.57, 0.84], [365.84, 0.84],
  ] as const;
  for (let i = 1; i < profile.length; i++) {
    const [y, r] = profile[i - 1]!;
    const [top, end] = profile[i]!;
    const m = i % 2 ? red : white;
    if (i === 4 || i === 10) {
      out.turned(m, [[r, y], [end, y + 0.42], [end, top]], 0, 0, n);
    } else if (i === 17) {
      out.turned(m, [[r, y], [r, 342.95], [end, top]], 0, 0, n);
    } else out.turned(m, [[r, y], [end, top]], 0, 0, n);
  }
  for (const [y, r, core] of [[254, 4.1, 2.2], [264.95, 3.08, 1.66], [299.55, 2.74, 1], [324.65, 2.3, 1]] as const) {
    rim(out, aluminium, core - 0.08, r, y - 0.18, 0.32, n);
    if (!full) continue;
    for (const dy of [0.5, 0.89, 1.28]) rail(out, white, r - 0.05, y + dy, 18, 0.059);
    for (let j = 0; j < 18; j++) {
      const a = turn * j / 18;
      out.stick(white, point(a, r - 0.05, y + 0.1), point(a, r - 0.05, y + 1.3), 0.074);
      out.stick(iron, point(a, core, y - 0.57), point(a, r - 0.08, y - 0.17), 0.095, 0.14);
    }
  }
  const tipHeight = full ? 366.88 : 368;
  const tipRadius = full ? 0.27 : 0.84;
  out.turned(red, full
    ? [[0.84, 365.84], [0.8, 366.17], [tipRadius, 366.17], [tipRadius, tipHeight]]
    : [[0.84, 365.84], [tipRadius, tipHeight]], 0, 0, n);
  for (let i = 0; i < n; i++) {
    out.tri(red, [0, tipHeight, 0], point(turn * i / n, tipRadius, tipHeight), point(turn * (i + 1) / n, tipRadius, tipHeight));
  }
  if (!full) return;
  for (const [base, pitch, count, r, reach, spread, shift] of [
    [257.1, 1.58, 2, 2.08, 2.64, 0.42, 0], [273.04, 1.51, 16, 1.68, 2.18, 0.7, 0.13],
    [305.26, 1.53, 12, 1.04, 1.72, 0.51, 0.82],
  ] as const) {
    for (let j = 0; j < (count === 2 ? 12 : 4); j++) {
      const a = shift + j * turn / (count === 2 ? 12 : 4);
      for (let i = 0; i < count; i++) {
        const y = base + pitch * i;
        out.stick(iron, point(a, r - 0.06, y), point(a, reach, y + 0.11), 0.086);
        out.stick(iron, point(a, reach, y + 0.11, -spread), point(a, reach, y + 0.11, spread), 0.064);
        for (const s of signs) {
          out.stick(iron, point(a, reach, y + 0.11, s * spread), point(a, reach + 0.04, y + 0.38, s * spread), 0.048);
        }
      }
    }
  }
  rim(out, white, 0.24, 0.35, 366.54, 0.29, n);
  rail(out, red, 1.45, 366.98, 24, 0.07);
  rail(out, iron, 1.08, 366.44, 24, 0.052);
  for (let j = 0; j < 8; j++) {
    const a = j * turn / 8;
    out.tube(red, point(a, 0.73, 366.1), point(a, 1.45, 366.98), 0.072);
    out.tube(iron, point(a, 1.45, 366.98), point(a, 0.87, 367.65), 0.052);
    out.tube(iron, point(a, 0.87, 367.65), point(a, 0.04, 367.93), 0.052);
  }
  out.box(iron, [-0.055, 367.85, -0.055], [0.055, 368, 0.055]);
}

// The white folds spread from narrow feet beside the stairs to the long eaves.
function fan(out: Builder, x: number, z: number, full: boolean): void {
  const count = full ? 12 : 8;
  const edge = (i: number, row: number, dy: number): Vec3 => {
    const t = i / count;
    const ridge = i % 2;
    if (row === 0) return [x * (10.35 + t * 2.2), 0.56 + dy, z * (24.35 + 0.24 * ridge)];
    if (row === 1) return [x * (8.84 + t * 28.6), 11.16 + 1.16 * ridge + dy, z * (19.3 + 2.44 * ridge)];
    return [x * (9.25 + t * 28.5), 11.12 + 0.62 * ridge + dy, z * 12.6];
  };
  const face = (a: Vec3, b: Vec3, c: Vec3, d: Vec3, shade: number): void => {
    if (x * z > 0) out.quad(shell, a, b, c, d, shade);
    else out.quad(shell, d, c, b, a, shade);
  };
  const depth = full ? -0.37 : -0.47;
  out.box(steps, [x * 11.45 - 1.42, 0, z * 24.42 - 0.75], [x * 11.45 + 1.42, 0.59, z * 24.42 + 0.75]);
  for (let i = 0; i < count; i++) {
    for (let row = 0; row < 2; row++) {
      const p = (j: number, k: number, dy = 0): Vec3 => edge(i + j, row + k, dy);
      face(p(0, 0), p(1, 0), p(1, 1), p(0, 1), i % 2 ? 0.88 : 1);
      if (row === 1) face(p(0, 1), p(1, 1), p(1, 1, depth), p(0, 1, depth), 0.83);
      if (!full) continue;
      face(p(0, 1, depth), p(1, 1, depth), p(1, 0, depth), p(0, 0, depth), 0.69);
      if (i === 0) face(p(0, 0), p(0, 1), p(0, 1, depth), p(0, 0, depth), 0.83);
      if (i === count - 1) face(p(1, 0, depth), p(1, 1, depth), p(1, 1), p(1, 0), 0.83);
      if (i % 2) out.stick(shell, p(0, 0), p(0, 1), 0.075);
    }
  }
}

function facade(out: Builder, a: number, r: number, middle: number, length: number, count: number): void {
  const p = (u: number, y: number, d = 0): Vec3 => point(a, r + d, y, middle + u);
  for (const h of [1.08, 3.31, 7.46, 9.56]) {
    out.stick(aluminium, p(-length / 2, h, 0.055), p(length / 2, h, 0.055), 0.135, 0.095);
  }
  for (const h of [6.41, 6.85]) {
    out.stick(white, p(-length / 2, h, 0.52), p(length / 2, h, 0.52), 0.072);
  }
  const w = length / count;
  for (let j = 0; j <= count; j++) {
    const u = j * w - length / 2;
    out.stick(aluminium, p(u, 0, 0.05), p(u, 10.33, 0.05), 0.13, 0.21, point(a, 1, 0));
    out.stick(white, p(u, 5.8, 0.52), p(u, 6.88, 0.52), 0.065);
    if (j === count) continue;
    for (const y of [0.18, 5.98]) {
      out.pane(lobby, p(u, y, 0.023), point(a, 0, 0, w), [0, 4.13, 0], 0.73 + 0.23 * Math.cos(j * 2.3 + y));
      out.rib(iron, p(u + w / 2, y), p(u + w / 2, y + 4.15), 0.067, 0.09, point(a, 1, 0));
    }
    for (const h of [4.74, 5.36]) {
      const c = p(u + w / 2, h, 0.65);
      const hole = (k: number): Vec3 => p(u + w / 2 + 0.134 * Math.cos(k * turn / 10), h + 0.134 * Math.sin(k * turn / 10), 0.65);
      for (let k = 0; k < 10; k++) out.tri(iron, c, hole(k), hole(k + 1));
    }
  }
}

function pavilion(out: Builder, full: boolean): void {
  out.box(lobby, [-10.25, 0, -16], [10.25, 14.16, 16]);
  out.box(iron, [-11.15, 14.16, -16.9], [11.15, 14.82, 16.9]);
  for (const x of signs) {
    const cx = x * 30.7;
    out.box(lobby, [cx - 20.48, 0, -14], [cx + 20.48, 10.3, 14]);
    out.box(shell, [cx - 21.12, 4.32, -14.64], [cx + 21.12, 5.93, 14.64]);
    out.box(shell, [cx - 21.55, 10.3, -15.32], [cx + 21.55, 11.32, 15.32]);
    if (full) {
      out.box(aluminium, [cx - 20.4, 11.32, -14.2], [cx + 20.4, 11.46, 14.2], 0.76);
      facade(out, x * Math.PI / 2, 51.18, 0, 28, 14);
      for (let i = 0; i < 5; i++) {
        const u = cx + x * (i * 6.6 - 13.2);
        out.box(iron, [u - 2.3, 11.45, -4.5], [u + 2.3, 11.75, 4.5]);
        for (let j = -3; j <= 3; j++) {
          out.box(blue, [u - 2.19, 11.74, j * 1.24 - 0.57], [u + 2.19, 11.88, j * 1.24 + 0.57]);
        }
      }
    }
    for (const z of signs) {
      fan(out, x, z, full);
      if (full) facade(out, z === 1 ? 0 : Math.PI, 14, z * cx, 40.96, 20);
    }
  }
  for (const z of signs) {
    const a = z === 1 ? 0 : Math.PI;
    const p = (u: number, y: number, r: number): Vec3 => point(a, r, y, u);
    const count = full ? 30 : 1;
    for (let i = 0; i < count; i++) {
      const t = (i + 1) / count;
      const depth = 14.7 - t * 11.3;
      const w = 10.3 - t * 2.9;
      out.block(steps, p(-w, 0, 15.95), point(a, 0, 0, 2 * w), [0, 5.4 * t, 0], point(a, depth, 0));
    }
    out.stick(aluminium, p(-10.24, 10.96, 16.06), p(10.24, 10.96, 16.06), 0.18, 4.31);
    if (!full) continue;
    for (let i = -5; i <= 5; i++) {
      const u = i * 2.02;
      out.stick(silver, p(u, 0, 16.15), p(u, 14.16, 16.15), 0.12, 0.31, point(a, 1, 0));
      if (i === 5) continue;
      out.pane(glass, p(u, 5.41, 16.04), point(a, 0, 0, 2.02), [0, 3.26, 0], 0.86);
      out.rib(aluminium, p(u + 1.01, 5.41, 16.05), p(u + 1.01, 8.68, 16.05), 0.07, 0.12, point(a, 1, 0));
    }
    for (const y of [5.42, 8.74, 10.97, 13.18]) {
      out.stick(iron, p(-10.25, y, 16.17), p(10.25, y, 16.17), 0.22, 0.12);
    }
    for (const s of signs) {
      for (let i = 0; i < 3; i++) {
        const dy = 0.36 + 0.36 * i;
        out.stick(silver, p(s * 9.75, 0.25 + dy, 30.2), p(s * 7.21, 5.4 + dy, 19.35), 0.07);
        out.stick(silver, p(s * 7.21, 5.4 + dy, 19.35), p(s * 7.21, 5.4 + dy, 16.1), 0.07);
      }
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        const u = s * (9.75 - 2.54 * t);
        const h = 0.25 + 5.15 * t;
        const d = 30.2 - 10.85 * t;
        out.stick(aluminium, p(u, h - 0.24, d), p(u, h + 1.1, d), 0.085);
      }
    }
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  pavilion(out, full);
  shaft(out, full);
  sphere(out, full);
  galleries(out, full);
  antenna(out, full);
  return out.done();
}

export const berlinTvTower: Landmark = {
  id: "berlin-tv-tower",
  name: { en: "Berlin TV Tower", ja: "ベルリンテレビ塔" },
  place: { en: "Berlin, Germany", ja: "ドイツ・ベルリン" },
  year: 1969,
  height: 368,
  heights: { architectural: 368 },
  heightSource: { en: "English Wikipedia: 368 m", ja: "ウィキペディア英語版：368m" },
  at: { lon: 13.40944444, lat: 52.52083333 },
  turn: 230,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Christian Wolf (www.c-w-design.de) (CC BY-SA 3.0 de), Flocci Nivis (CC BY-SA 4.0), Thomas Wolf, www.foto-tw.de (CC BY-SA 3.0), Diego Delso (CC BY-SA 4.0), Dontpanic (Dogcow on de.wikipedia) (CC BY-SA 3.0), dronepicr (CC BY 2.0), Tobi85 (CC BY-SA 4.0), Virtual-Pano (CC BY-SA 4.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのChristian Wolf (www.c-w-design.de)（CC BY-SA 3.0 de）、Flocci Nivis（CC BY-SA 4.0）、Thomas Wolf, www.foto-tw.de（CC BY-SA 3.0）、Diego Delso（CC BY-SA 4.0）、Dontpanic (Dogcow on de.wikipedia)（CC BY-SA 3.0）、dronepicr（CC BY 2.0）、Tobi85（CC BY-SA 4.0）、Virtual-Pano（CC BY-SA 4.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "The folded white roofs, tapering shaft, pointed steel panels and two rows of windows around the sphere, and striped antenna were traced from the photographs.",
      ja: "写真を見ながら、白い屋根の折り目、上に向かって細くなる塔、球を包む先のとがった鋼板と2段の窓、アンテナのしま模様をなぞりました。",
    },
  },
  tags: ["tower", "television", "berlin", "germany"],
  status: "real",
  setting: { surroundings: "plaza", light: "flood", lamp: "#fff0cd", rings: [92, 136, 179, 244, 265, 299.55, 324.65] },
  build,
};
