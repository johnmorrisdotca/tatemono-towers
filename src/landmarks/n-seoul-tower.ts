import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Plan } from "../parts/plan.ts";
import type { Detail, Landmark } from "../types.ts";

const concrete = "nSeoulTowerConcrete";
const enamel = "nSeoulTowerEnamel";
const silver = "nSeoulTowerSilver";
const steel = "nSeoulTowerSteel";
const frame = "nSeoulTowerFrame";
const glass = "nSeoulTowerGlass";
const sky = "nSeoulTowerSky";
const red = "nSeoulTowerRed";
const white = "nSeoulTowerWhite";
const lamp = "nSeoulTowerLamp";
const paving = "nSeoulTowerPaving";
const plinth = "nSeoulTowerPlinth";
const height = 236.7;
const tau = 2 * Math.PI;
const up: Vec3 = [0, 1, 0];

function at(a: number, r: number, y: number, offset = 0): Vec3 {
  return [r * Math.sin(a) + offset * Math.cos(a), y, r * Math.cos(a) - offset * Math.sin(a)];
}

type Course = readonly [material: MaterialName, radius: number, y: number, shade?: number];

function courses(out: Builder, n: number, radius: number, base: number, rows: readonly Course[]): void {
  let r = radius;
  let y = base;
  for (const [m, next, top, shade = 1] of rows) {
    out.turned(m, [[r, y], [next, top]], 0, 0, n, () => shade);
    r = next;
    y = top;
  }
}

function rail(out: Builder, n: number, r: number, y: number, h: number, m: MaterialName): void {
  for (let i = 0; i < n; i++) {
    const a = tau * i / n;
    const b = tau * (i + 1) / n;
    out.stick(m, at(a, r, y), at(a, r, y + h), 0.055);
    for (const dy of [h * 0.49, h]) {
      out.tube(m, at(a, r, y + dy), at(b, r, y + dy), dy === h ? 0.063 : 0.04);
    }
  }
}

// The long west end of the plaza steps back below the round entrance hall.
const footprint: Plan = [
  [-42, 8], [-38, 12], [-27, 12], [-22, 17], [9, 17], [15, 15],
  [19, 11], [21, 5], [21, -6], [18, -12], [12, -16], [4, -18],
  [-19, -18], [-23, -15], [-39, -15], [-44, -10], [-44, 3],
];

function plaza(out: Builder, full: boolean): void {
  const plan = (s: number): Plan => footprint.map(([x, z]) => [(x + 9) * s - 9, z * s]);
  const levels = full ? [1, 1, 0.97, 0.87] : [1, 0.89];
  const rise = 16 / levels.length;
  levels.forEach((scale, floor) => {
    const y = floor * rise;
    const top = y + rise;
    const soffit = top - 0.55;
    const wall = plan(scale);
    out.prism(floor === 0 && full ? plinth : glass, wall, y, soffit, { top: false });
    const lip = plan(scale + 0.036);
    out.prism(enamel, lip, soffit, top, { top: paving });
    const terrace = floor >= 1;
    wall.forEach(([x, z], i) => {
      const [endX, endZ] = wall[(i + 1) % wall.length]!;
      const [ax, az] = lip[i]!;
      const [bx, bz] = lip[(i + 1) % lip.length]!;
      out.quad(steel, [x, soffit, z], [endX, soffit, endZ], [bx, soffit, bz], [ax, soffit, az], 0.64);
      if (!full) return;
      const length = Math.hypot(endX - x, endZ - z);
      const dx = (endX - x) / length;
      const dz = (endZ - z) / length;
      const point = (t: number, h: number, d: number): Vec3 => [x + t * dx - d * dz, y + h, z + t * dz + d * dx];
      const bays = Math.ceil(length / 2.15);
      const step = length / bays;
      out.stick(frame, point(0, 3.31, 0.03), point(length, 3.31, 0.03), 0.14, 0.23);
      out.stick(silver, point(0, 0.38, 0.04), point(length, 0.38, 0.04), 0.18, 0.13);
      for (let j = 0; j < bays; j++) {
        const t = step * j;
        const pier = j % 3 === 0;
        const door = i === 3 && floor === 0 && Math.abs(x + t + step / 2) < 4.3;
        const sill = door ? 0.02 : 0.45;
        const edge: Vec3 = [dx * step, 0, dz * step];
        out.pane(glass, point(t, sill, 0.025), edge, [0, 3.25 - sill, 0], 0.78 + 0.15 * Math.cos(j * 2 + i));
        out.pane(sky, point(t, 2.65, 0.033), edge, [0, 0.56, 0], 0.76);
        out.rib(pier ? enamel : frame, point(t, 0, 0), point(t, 3.46, 0), pier ? 0.27 : 0.087, pier ? 0.3 : 0.12, [-dz, 0, dx]);
        if (door) out.stick(silver, point(t + 0.19, 0.84, 0.1), point(t + 0.19, 1.54, 0.1), 0.045, 0.16);
        if (!terrace) continue;
        const post = (f: number, h: number): Vec3 => [ax + (bx - ax) * f, top + h, az + (bz - az) * f];
        const a = j / bays;
        const b = (j + 1) / bays;
        out.stick(steel, post(a, 0), post(a, 1.09), 0.06);
        out.stick(silver, post(a, 1.08), post(b, 1.08), 0.075);
        out.stick(steel, post(a, 0.53), post(b, 0.53), 0.035);
      }
    });
  });
  const n = full ? 48 : 14;
  courses(out, n, 11.8, 16, [
    [glass, 11.8, 19.85], [steel, 14.7, 20.28, 0.72], [enamel, 14.7, 20.75], [paving, 4.8, 20.75],
  ]);
  if (!full) return;
  for (let i = 0; i < n; i++) {
    const a = tau * i / n;
    out.stick(silver, at(a, 11.8, 16), at(a, 11.8, 19.9), 0.105, 0.18, at(a, 1, 0));
    out.stick(steel, at(a, 11.7, 19.65), at(a, 14.65, 20.22), 0.095, 0.18);
    if (i % 4 === 0) out.tube(enamel, at(a, 13.5, 16), at(a, 13.5, 20.16), 0.31);
  }
  rail(out, 48, 14.49, 20.75, 1.04, steel);
  out.box(steel, [-7.5, 3.09, 17], [7.5, 3.31, 21.6]);
  out.box(enamel, [-7.6, 3.31, 17], [7.6, 3.49, 21.68]);
  for (const x of [-7, -4.7, 4.7, 7]) out.tube(silver, [x, 0, 21.1], [x, 3.1, 21.1], 0.18);
  for (let i = -6; i <= 6; i++) out.stick(silver, [i * 1.14, 3.09, 17], [i * 1.14, 3.09, 21.6], 0.075, 0.14);
  out.box(plinth, [-33, 16, -9], [-18, 18.42, -2]);
  out.box(silver, [-33.25, 18.42, -9.25], [-17.75, 18.6, -1.75]);
  for (let j = 0; j < 12; j++) {
    const y = 16.14 + j * 0.186;
    out.block(steel, [-32.7, y, -2.02], [14.4, 0, 0], [0, 0.088, 0], [0, -0.063, 0.19]);
  }
  for (let i = 0; i < 5; i++) {
    const x = -31.5 + 2.92 * i;
    out.box(enamel, [x - 1.1, 18.6, -6.7], [x + 1.1, 19.14, -4.45]);
    out.prism(frame, Array.from({ length: 16 }, (_, k) => [x + 0.88 * Math.sin(tau * k / 16), -5.57 + 0.88 * Math.cos(tau * k / 16)]), 19.14, 19.24);
    for (let k = -3; k <= 3; k++) {
      const w = Math.sqrt(0.77 - k * k * 0.049);
      out.stick(silver, [x - w, 19.25, -5.57 + k * 0.22], [x + w, 19.25, -5.57 + k * 0.22], 0.037);
    }
  }
}

function dish(out: Builder, a: number, y: number, r: number): void {
  const dishPoint = (i: number, size: number, d: number): Vec3 =>
    at(a, 8.03 + d * r, y + r * size * Math.sin(tau * i / 20), r * size * Math.cos(tau * i / 20));
  out.stick(steel, at(a, 5, y), at(a, 8.06, y), 0.18);
  out.stick(steel, at(a, 5, y - 1.6), at(a, 7.8, y), 0.14);
  for (let i = 0; i < 20; i++) {
    const p = dishPoint(i, 1, 0.32);
    const q = dishPoint(i + 1, 1, 0.32);
    const u = dishPoint(i, 0.52, 0.085);
    const v = dishPoint(i + 1, 0.52, 0.085);
    out.tri(white, dishPoint(0, 0, 0), u, v, 0.89);
    out.quad(white, u, p, q, v);
    out.tri(silver, dishPoint(0, 0, -0.15), q, p);
    if (i % 5 === 0) out.stick(steel, p, dishPoint(0, 0, 0.72), 0.034);
  }
  out.stick(frame, dishPoint(0, 0, 0.65), dishPoint(0, 0, 0.84), 0.18);
}

function shaft(out: Builder, full: boolean): void {
  const radius = (y: number) => 5.23 - (y - 16) * 0.0086;
  const n = full ? 96 : 16;
  const jointDepth = 0.018;
  const top = 101.75;
  if (full) {
    // Shallow horizontal joints follow successive lifts of the concrete.
    for (let i = 0, y = 20.75; y < top; i++, y += 1.5) {
      const r = radius(y);
      courses(out, n, r - jointDepth, y, [
        [concrete, r, y + 0.045, 0.83],
        [concrete, radius(y + 1.44), y + 1.44, 0.985 + 0.012 * Math.cos(i * 3.7)],
        [concrete, radius(y + 1.5) - jointDepth, y + 1.5, 0.89],
      ]);
    }
    courses(out, n, radius(top) - jointDepth, top, [
      [enamel, 5.16, 102.42], [white, 5.32, 102.47], [silver, 5.32, 102.82],
      [frame, 6.39, 103.35], [steel, 13.55, 106.06, 0.69], [silver, 13.77, 106.06],
      [steel, 13.77, 106.31], [enamel, 13.43, 106.37],
    ]);
  } else {
    courses(out, n, radius(20.75), 20.75, [[concrete, 4.49, top], [steel, 13.43, 106.37]]);
  }
  for (const [y, r] of [[36.9, 9.18], [43.65, 7.56], [49.2, 9.03]] as const) {
    if (!full && y === 43.65) continue;
    const h = full ? 0.38 : 1.12;
    courses(out, full ? 48 : 12, 4.9, y - h - 0.35, [
      [frame, r, y - h], [steel, r, y], [silver, 4.86, y],
    ]);
    if (!full) continue;
    rail(out, 48, r - 0.07, y, 1.03, frame);
    for (let j = 0; j < 24; j++) {
      const a = j * tau / 24;
      out.stick(steel, at(a, 4.91, y - h - 0.43), at(a, r - 0.02, y - h - 0.055), 0.13, 0.21);
      out.stick(frame, at(a, 4.91, y - 2.07), at(a, r - 0.9, y - h - 0.17), 0.1, 0.15);
      if (y === 49.2 || j % 2) continue;
      out.stick(steel, at(a, 6.5, y), at(a, 6.5, y + (y < 40 ? 6.27 : 5.06)), 0.12);
    }
  }
  if (!full) return;
  for (let i = 0; i < 7; i++) dish(out, 0.35 + tau * i / 7, 39.84 + 0.58 * Math.sin(i * 2), i % 2 ? 1.44 : 1.04);
  for (let i = 0; i < 12; i++) {
    const a = tau * (i + 0.5) / 12;
    out.stick(steel, at(a, 6.52, 43.65), at(a, 6.52, 48.68), 0.13);
    for (const t of [-0.37, 0.37]) {
      out.stick(silver, at(a, 6.52, 45), at(a, 6.9, 45, t), 0.093);
      out.stick(silver, at(a, 6.52, 47), at(a, 6.9, 47, t), 0.093);
      out.stick(white, at(a, 6.97, 44.49, t), at(a, 6.97, 47.81, t), 0.46, 0.21, at(a, 1, 0));
    }
  }
}

// Six bays from north to northeast in the observation gallery.
function gallery(out: Builder, full: boolean, y: number, r: number, h: number, level: number): void {
  if (!full) {
    courses(out, 16, r, y, [[glass, r, y + h]]);
    return;
  }
  const step = tau / 48;
  const d = r * Math.cos(step / 2);
  const span = 2 * r * Math.sin(step / 2);
  for (let i = 0; i < 48; i++) {
    const a = (i + 0.5) * step;
    const normal = at(a, 1, 0);
    const edge = at(a, 0, 0, span);
    const p = (u: number, v: number, depth: number) => at(a, d + depth, y + v, u - span / 2);
    const closed = level === 0 && (i < 8 || (i > 18 && i < 29) || i > 43);
    const tone = 0.86 + 0.095 * Math.sin(3 * a + level) + 0.04 * Math.cos(i * 8.6);
    out.pane(closed ? steel : glass, p(0, 0, -0.14), edge, [0, h, 0], tone);
    if (!closed) {
      out.pane(sky, p(0, h * 0.61, -0.133), edge, [0, h * 0.39, 0], tone * 0.79);
      out.pane(frame, p(0, 0.07, -0.13), edge, [0, 0.14, 0], 0.84);
    }
    out.rib(frame, p(0, 0, -0.18), p(0, h, -0.18), 0.18, 0.23, normal);
    out.rib(i % 3 === 0 ? silver : steel, p(0, 0, 0.04), p(0, h, 0.04), 0.093, 0.057, normal);
    for (const v of [0.035, h - 0.035]) out.stick(frame, p(0, v, -0.06), p(span, v, -0.06), 0.26, 0.07, up);
    out.stick(silver, p(0, 0.023, 0.105), p(span, 0.023, 0.105), 0.065, 0.055);
  }
}

function observatory(out: Builder, full: boolean): void {
  const n = full ? 48 : 16;
  if (full) {
    // Spokes and circular purlins below the broad lower drum.
    for (let j = 0; j < 24; j++) {
      const a = j * tau / 24;
      out.stick(frame, at(a, 5.22, 102.61), at(a, 13.67, 105.89), 0.21, 0.36);
      out.stick(silver, at(a, 5.22, 102.43), at(a, 13.68, 105.73), 0.29, 0.061);
      out.stick(steel, at(a + tau / 48, 7.65, 103.67), at(a + tau / 48, 13.63, 105.94), 0.09, 0.16);
    }
    for (const r of [5.55, 6.42, 7.76, 9.48, 11.06, 12.65, 13.64]) {
      const y = 102.58 + (r - 5.22) * 0.39;
      for (let i = 0; i < 48; i++) out.stick(silver, at(tau * i / 48, r, y), at(tau * (i + 1) / 48, r, y), 0.089, 0.135);
    }
  }
  const tiers = [
    [106.37, 108.13, 110.1, 13.43],
    [110.1, 112.02, 114.23, 13.43],
    [114.23, 116.28, 118.52, 13.43],
    [121.05, 122.04, 124.01, 10.93],
    [124.01, 125.76, 128.53, 10.93],
  ] as const;
  tiers.forEach(([base, sill, top, r], level) => {
    if (full) {
      courses(out, n, r, base, [
        [frame, r, base + 0.15], [silver, r + 0.11, base + 0.21],
        [enamel, r + 0.11, sill - 0.18, level === 0 ? 0.84 : 0.97],
        [silver, r + 0.16, sill - 0.15], [enamel, r + 0.16, sill], [steel, r - 0.2, sill],
      ]);
      for (let j = 0; j < n; j++) {
        const a = j * tau / n;
        out.rib(steel, at(a, r + 0.1, base + 0.2), at(a, r + 0.1, sill - 0.15), 0.023, 0.025, at(a, 1, 0));
      }
    } else {
      courses(out, n, r, base, [[enamel, r, sill]]);
    }
    gallery(out, full, sill, r, top - sill, level);
  });
  if (full) {
    courses(out, n, 13.2, 118.52, [
      [frame, 13.54, 118.52], [silver, 13.54, 118.93], [enamel, 13.54, 119.56],
      [steel, 13.89, 119.56], [enamel, 13.89, 119.94], [silver, 10.71, 120.16],
      [frame, 10.71, 120.94], [steel, 10.93, 121.05],
    ]);
    rail(out, 48, 13.62, 119.95, 1.05, steel);
    courses(out, n, 10.72, 128.53, [
      [steel, 11.32, 128.53], [frame, 11.32, 129.17], [steel, 12.07, 129.53],
      [enamel, 12.07, 130.21], [silver, 11.78, 130.36], [enamel, 8.36, 130.85],
      [frame, 8.36, 131.86], [silver, 8.58, 131.86], [white, 8.58, 132.26], [steel, 3.4, 132.26],
    ]);
    rail(out, 48, 11.62, 130.36, 0.93, steel);
    const a = 2.24;
    for (let j = 0; j < 10; j++) {
      const y = 106.34 + j * 1.36;
      const p = (x: number, h: number) => at(a, 13.99, y + h, x);
      for (const s of [-1, 1]) {
        out.stick(silver, p(s * 0.72, 0), p(s * 0.72, 1.36), 0.072);
        out.stick(steel, p(s * 0.72, 0), p(-s * 0.72, 1.36), 0.043);
        out.stick(steel, at(a, 13.36, y, s * 0.72), p(s * 0.72, 0), 0.074);
      }
      out.stick(steel, p(-0.72, 0), p(0.72, 0), 0.067);
    }
  } else {
    courses(out, n, 13.43, 118.52, [[enamel, 13.43, 120.1], [steel, 10.93, 120.1], [frame, 10.93, 121.05]]);
    courses(out, n, 10.93, 128.53, [[steel, 12.07, 129.5], [enamel, 12.07, 130.48], [silver, 7.4, 132.26], [steel, 3.5, 132.26]]);
  }
}

function platform(out: Builder, y: number, r: number, inner: number, m: MaterialName): void {
  courses(out, 24, inner, y - 0.48, [[steel, r, y - 0.21, 0.72], [m, r, y], [silver, inner, y]]);
  rail(out, 24, r - 0.08, y, 0.9, m);
}

// The transmitter narrows in stages above the equipment decks.
const mast = [
  [132.26, 6.66, white, 3],
  [142.2, 4.12, red, 4],
  [154.5, 3.44, white, 5],
  [168.3, 3.05, red, 4],
  [179.4, 2.69, white, 4],
  [190.1, 2.42, red, 5],
  [201.3, 1.63, white, 5],
  [212, 1.31, red, 5],
  [221.6, 0.87, white, 0],
] as const;

function transmitter(out: Builder, full: boolean): void {
  const n = full ? 16 : 8;
  const coreScale = full ? 0.29 : 1;
  if (full) {
    courses(out, 32, 4.6, 132.26, [[white, 4.6, 136.92], [silver, 2.25, 137.65], [steel, 1.18, 142.2]]);
    platform(out, 135.81, 8.03, 4.52, white);
    platform(out, 142.2, 6.72, 1.09, red);
    platform(out, 150.43, 5.18, 1.05, red);
    platform(out, 168.3, 4.27, 0.92, white);
    platform(out, 190.1, 3.22, 0.81, red);
    platform(out, 212, 1.96, 0.48, red);
    for (let i = 0; i < 16; i++) {
      const a = i * tau / 16;
      out.stick(white, at(a, 5.71, 132.26), at(a, 7.77, 135.63), 0.16);
      out.stick(steel, at(a, 4.05, 137.08), at(a, 6.56, 142.04), 0.16);
      if (i % 2 === 0) {
        out.stick(silver, at(a, 5.81, 142.2), at(a, 5.81, 146.83), 0.12);
        out.stick(white, at(a, 5.81, 144.23), at(a, 5.81, 146.65), 0.59, 0.34, at(a, 1, 0));
        out.tube(red, at(a, 7.14, 135.81), at(a, 7.14, 140.61), 0.095);
        out.tube(white, at(a, 7.14, 140.61), at(a, 7.14, 143.6), 0.069);
      }
    }
  }
  for (let i = 0; i < mast.length - 1; i++) {
    const [base, r, paint, count] = mast[i]!;
    const [top, end] = mast[i + 1]!;
    if (!full) {
      const outer = i === 0 ? 7.46 : r;
      courses(out, 8, outer, base, [[paint, end, top]]);
      if (i === 0) courses(out, 10, 4, top - 1.58, [[red, 6.72, top - 1.1], [red, 6.72, top], [silver, end, top]]);
      continue;
    }
    const gauge = r > 3 ? 0.22 : r * 0.069;
    const step = (top - base) / count;
    const section = (j: number) => r + (end - r) * j / count;
    if (i > 0) out.turned(paint, [[r * coreScale, base], [end * coreScale, top]], 0, 0, n, () => 0.72);
    const sides = i === 0 ? 8 : 4;
    for (let k = 0; k < sides; k++) {
      const a = (k + 0.5) * tau / sides + 0.19;
      const b = a + tau / sides;
      const mid = (a + b) / 2;
      const foot = at(a, r, base);
      const head = at(a, end, top);
      out.stick(paint, foot, head, gauge * 1.43, gauge * 1.43, at(a, 1, 0));
      out.tube(steel, at(a, r * 0.86, base), at(a, end * 0.86, top), gauge * 0.73);
      for (let j = 0; j < count; j++) {
        const y = base + step * j;
        const lo = section(j);
        const hi = section(j + 1);
        const left = at(a, lo, y);
        const right = at(b, lo, y);
        out.stick(paint, left, right, gauge * 0.79);
        out.stick(paint, left, at(b, hi, y + step), gauge * 0.57);
        out.stick(paint, right, at(a, hi, y + step), gauge * 0.57);
        if (i === 0) continue;
        const d = lo * Math.cos(Math.PI / sides);
        const reach = lo * 0.96;
        const arm = at(mid, reach, y);
        out.stick(paint, at(mid, d, y), arm, gauge * 0.67);
        out.stick(paint, arm, at(mid, hi * 0.96, y + step), gauge * 0.65);
        if (i === 3 || i === 5) continue;
        const w = Math.min(0.81, lo * 0.42);
        for (const s of [-1, 1]) {
          const x = s * w * 0.58;
          out.stick(silver, at(mid, reach, y), at(mid, reach, y, x), gauge * 0.47);
          out.stick(paint, at(mid, reach, y, x), at(mid, hi * 0.96, y + step * 0.87, x), w * 0.84, 0.16, at(mid, 1, 0));
        }
      }
    }
  }
  const [collarY, collarRadius] = mast[mast.length - 1]!;
  courses(out, n, collarRadius * coreScale, collarY, [
    [white, 0.91, collarY, 0.72],
    [white, 0.91, 222.17], [white, 0.53, 222.35], [white, 0.53, 227.84],
    [red, 0.45, 227.84], [red, 0.45, 231.46], [red, 0.24, 231.46],
    [red, 0.24, 236.25], [lamp, 0.18, 236.56],
  ]);
  for (let i = 0; i < n; i++) out.tri(lamp, at(tau * i / n, 0.18, 236.56), at(tau * (i + 1) / n, 0.18, 236.56), [0, height, 0]);
  if (!full) return;
  for (let i = 0; i < 4; i++) {
    const a = tau * i / 4 + 0.19;
    out.stick(white, at(a, 0.53, 222.29), at(a, 0.53, 227.78), 0.13, 0.17);
    for (const [y, r] of [[142.2, 6.64], [168.3, 4.19], [190.1, 3.14], [212, 1.88]] as const) {
      out.stick(steel, at(a, r, y), at(a, r, y + 1.04), 0.11);
      out.stick(lamp, at(a, r, y + 1.04), at(a, r, y + 1.36), 0.26);
    }
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  plaza(out, full);
  shaft(out, full);
  observatory(out, full);
  transmitter(out, full);
  return out.done();
}

export const nSeoulTower: Landmark = {
  id: "n-seoul-tower",
  name: { en: "N Seoul Tower", ja: "Nソウルタワー" },
  place: { en: "Seoul, South Korea", ja: "韓国・ソウル" },
  year: 1975,
  height,
  heights: { architectural: height },
  heightSource: {
    en: "The supplied N Seoul Tower height check gives 236.7 m from the ground to the antenna tip. English Wikipedia gives 236 m.",
    ja: "Nソウルタワーの高さについて提供された資料では、地面からアンテナの先まで236.7mです。ウィキペディア英語版では236mです。",
  },
  at: { lon: 126.988276, lat: 37.551216 },
  turn: 186,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by travel oriented from Manila, Philippines (CC BY-SA 2.0), lumoplank (CC0), Josh Hallett from Winter Haven, FL, USA (CC BY-SA 2.0), Café Bene (CC BY-SA 3.0), CYAN (CC BY-SA 4.0), Chris Dickey from Las Vegas, USA (CC BY 2.0), TWNB (CC0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのtravel oriented from Manila, Philippines（CC BY-SA 2.0）、lumoplank（CC0）、Josh Hallett from Winter Haven, FL, USA（CC BY-SA 2.0）、Café Bene（CC BY-SA 3.0）、CYAN（CC BY-SA 4.0）、Chris Dickey from Las Vegas, USA（CC BY 2.0）、TWNB（CC0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "We traced the rows of windows, radial beams and stepped red and white mast from photographs and used them to estimate the proportions, including the diameters of the observatory (about 28 m) and the shaft just below it (about 9 m).",
      ja: "写真から展望台に並ぶ窓、その下で放射状に広がる梁、段々と細くなる赤と白のアンテナをなぞり、展望台の直径（約28m）やすぐ下の柱の直径（約9m）など、各部分の大きさを写真から見積もりました。",
    },
  },
  tags: ["tower", "observation", "broadcast", "seoul"],
  status: "real",
  setting: { surroundings: "grass", light: "flood", lamp: "#508cff", rings: [142.2, 168.3, 190.1, 212] },
  build,
};
