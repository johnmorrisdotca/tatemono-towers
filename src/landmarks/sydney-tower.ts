import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

const gold = "sydneyTowerGold";
const trim = "sydneyTowerTrim";
const reveal = "sydneyTowerReveal";
const glass = "sydneyTowerGlass";
const reflection = "sydneyTowerReflection";
const walk = "sydneyTowerWalk";
const bronze = "sydneyTowerBronze";
const iron = "sydneyTowerIron";
const cable = "sydneyTowerCable";
const steel = "sydneyTowerSteel";
const white = "sydneyTowerWhite";
const tau = Math.PI * 2;
const bays = 84;
const pitch = tau / bays;
const roof = 36;
const waist = 217.5;
const lower = 171.5;
const throat = 3.27;
const slope = 0.118;
const turretRim = 10.61;

function point(a: number, r: number, y: number, across = 0): Vec3 {
  return [r * Math.sin(a) + across * Math.cos(a), y, r * Math.cos(a) - across * Math.sin(a)];
}

function slab(out: Builder, m: MaterialName, r: number, bottom: number, top: number, n: number, shade = 1): void {
  out.turned(m, [[r, bottom], [r, top]], 0, 0, n, () => shade);
  for (let i = 0; i < n; i++) {
    const a = tau * i / n;
    const b = tau * (i + 1) / n;
    out.tri(m, [0, bottom, 0], point(b, r, bottom), point(a, r, bottom), shade * 0.72);
    out.tri(m, [0, top, 0], point(a, r, top), point(b, r, top), shade);
  }
}

function rail(out: Builder, m: MaterialName, r: number, y: number, width: number, n: number): void {
  for (let i = 0; i < n; i++) {
    out.tube(m, point(tau * i / n, r, y), point(tau * (i + 1) / n, r, y), width);
  }
}

function podium(out: Builder, full: boolean): void {
  const plan = [[-61.5, 46], [-54.5, 53], [54.5, 53], [61.5, 46],
    [61.5, -46], [54.5, -53], [-54.5, -53], [-61.5, -46]] as const;
  const facade = "sydneyTowerFacade";
  const roofMaterial = "sydneyTowerRoof";
  out.prism(glass, plan, 0, 6, { top: false });
  out.prism(facade, plan, 6, roof, { top: roofMaterial });
  if (!full) return;
  for (let i = 0; i < plan.length; i++) {
    const [x, z] = plan[i]!;
    const [u, v] = plan[(i + 1) % plan.length]!;
    const length = Math.hypot(u - x, v - z);
    const count = Math.round(length / 2.45);
    const dx = (u - x) / count;
    const dz = (v - z) / count;
    const nx = (z - v) / length;
    const nz = (u - x) / length;
    const p = (j: number, y: number, d: number): Vec3 => [x + dx * j + nx * d, y, z + dz * j + nz * d];
    for (const y of [6, 31, roof]) {
      out.stick(steel, p(0, y, 0), p(count, y, 0), y === 6 ? 0.8 : 0.32, 0.28);
    }
    for (let j = 0; j < count; j++) {
      out.rib(steel, p(j, 0, 0), p(j, roof + 0.12, 0), 0.11, 0.23, [nx, 0, nz]);
      const shade = 0.88 + 0.1 * Math.sin(j * 0.81 + i);
      out.pane(reflection, p(j, 6.2, 0.025), [dx, 0, dz], [0, 10.5, 0], shade);
      out.pane(facade, p(j, 16.75, 0.025), [dx, 0, dz], [0, 14.1, 0], shade);
    }
  }
  slab(out, roofMaterial, 5, roof, roof + 0.65, 48);
  rail(out, steel, 21.7, roof + 0.17, 0.36, 56);
}

function shaft(out: Builder, full: boolean): void {
  out.turned(full ? iron : bronze, [[full ? 2.61 : 2.8, roof], [full ? 2.61 : 2.8, 254]], 0, 0, full ? 56 : 12);
  slab(out, iron, 6.52, lower - 0.28, lower + 0.08, full ? 56 : 16);
  slab(out, steel, 3.46, waist - 0.72, waist + 0.72, full ? 56 : 12);
  if (!full) return;
  for (let i = 0; i < 28; i++) {
    const a = tau * i / 28;
    const tangent = point(a, 0, 0, 1);
    out.stick(bronze, point(a, 2.69, roof), point(a, 2.69, 253.1), 0.22, 0.46, tangent);
    out.rib(reveal, point(a, 2.8, roof, -0.21), point(a, 2.8, 253.1, -0.21), 0.023, 0.025, point(a, 1, 0));
    for (let y = roof + 1.8; y < 253; y += 3.6) {
      out.pane(iron, point(a, 2.807, y, -0.23), point(a, 0, 0, 0.46), [0, 0.045, 0], 0.72);
      out.pane(steel, point(a, 2.811, y + 0.12, 0.18), point(a, 0, 0, 0.025), [0, 0.045, 0], 0.67);
    }
    out.stick(iron, point(a, 2.7, lower - 0.42), point(a, 6.46, lower - 0.42), 0.13, 0.31);
    out.stick(steel, point(a, 6.38, lower), point(a, 6.38, lower + 0.9), 0.055);
    out.stick(iron, point(a, 3.45, waist - 0.65), point(a, 3.45, waist + 0.65), 0.19, 0.14);
  }
  rail(out, cable, 6.38, lower + 0.9, 0.055, 56);
  rail(out, steel, 6.38, lower + 0.48, 0.04, 56);
  for (const h of [-0.76, 0, 0.76]) {
    slab(out, cable, 3.57, waist + h - 0.065, waist + h + 0.065, 56);
  }
}

// Each straight stay passes tangentially by the shaft at the narrow collar.
function stays(out: Builder, full: boolean): void {
  const count = full ? 28 : 8;
  for (let i = 0; i < count; i++) {
    for (const hand of [-1, 1]) {
      const a = tau * (i + hand * 0.25) / count;
      const at = (y: number) => point(a, throat, y, hand * slope * (y - waist));
      const foot = at(roof);
      out.tube(cable, foot, at(252.7), full ? 0.094 : 0.32);
      if (!full) continue;
      const bearing = Math.atan2(foot[0], foot[2]);
      out.stick(steel, point(bearing, 20.61, roof + 0.32), point(bearing, 22.62, roof + 0.32), 0.86, 0.64);
      out.tube(iron, at(roof + 0.54), at(roof + 1.13), 0.41);
      for (const [bottom, top] of [[roof + 1, roof + 2.38], [lower - 0.86, lower + 0.78],
        [waist - 1.08, waist + 1.08], [251.2, 252.68]] as const) {
        out.tube(steel, at(bottom), at(top), 0.17);
        for (const y of [bottom, top]) out.tube(cable, at(y - 0.075), at(y + 0.075), 0.225);
      }
    }
  }
}

function underside(out: Builder, full: boolean): void {
  const n = full ? bays : 16;
  slab(out, iron, 5.83, 252.5, 253.84, n);
  slab(out, full ? bronze : iron, turretRim, 253.72, 254, n, 0.75);
  if (!full) return;
  for (const r of [5.51, 6.38, 10.34, turretRim]) {
    out.turned(iron, [[r - 0.11, 253.23], [r, 253.23], [r, 253.77]], 0, 0, bays);
  }
  for (let i = 0; i < 30; i++) {
    const a = tau * i / 30;
    out.stick(iron, point(a, 5.79, 253.48), point(a, 10.58, 253.48), 0.17, 0.52);
    out.stick(iron, point(a, 5.78, 253.2), point(a, 10.58, 253.2), 0.33, 0.085);
    out.stick(steel, point(a, 5.46, 252.5), point(a, 5.46, 251.87), 0.055);
  }
  rail(out, steel, 5.46, 251.88, 0.06, 60);
  rail(out, steel, 10.4, 253.12, 0.085, bays);
  const a = -0.42;
  for (const s of [-1, 1]) {
    out.stick(iron, point(a, 5.7, 252.88, s * 0.53), point(a, 11.47, 252.88, s * 0.53), 0.14, 0.29);
    out.stick(steel, point(a, 6, 253.16, s * 0.53), point(a, 6, 252.9, s * 0.53), 0.13);
    out.stick(steel, point(a, 10.34, 253.27, s * 0.53), point(a, 10.34, 252.9, s * 0.53), 0.13);
    out.stick(steel, point(a, 10.5, 253.88, s * 0.53), point(a, 11.47, 253.88, s * 0.53), 0.05);
    out.stick(steel, point(a, 11.47, 252.88, s * 0.53), point(a, 11.47, 253.88, s * 0.53), 0.05);
  }
  for (let j = 0; j <= 18; j++) {
    const r = 5.75 + j * 0.316;
    out.stick(iron, point(a, r, 252.94, -0.53), point(a, r, 252.94, 0.53), 0.18, 0.1);
  }
}

// The four rows of windows lean out together. The bottom row has a low transom.
function turret(out: Builder, full: boolean): void {
  const radius = (y: number) => turretRim + (y - 254) * (12 - turretRim) / 14;
  const rows = [[254.48, 256.96], [258.58, 260.38], [262.02, 263.82], [265.43, 267.19]] as const;
  const n = full ? bays : 16;
  let bottom = 254;
  for (const [low, high] of rows) {
    out.turned(gold, [[radius(bottom), bottom], [radius(low), low]], 0, 0, n);
    const inset = full ? 0.075 : 0;
    if (full) {
      out.turned(reveal, [[radius(low), low], [radius(low) - inset, low]], 0, 0, n);
      out.turned(reveal, [[radius(high) - inset, high], [radius(high), high]], 0, 0, n);
    }
    for (let i = 0; i < n; i++) {
      const a = tau * i / n;
      const b = tau * (i + 1) / n;
      const r = radius(low) - inset;
      const t = radius(high) - inset;
      const light = full && Math.sin(i * 0.42 + high * 0.8) + 0.4 * Math.sin(i * 2.61) > 0.95;
      out.quad(light ? reflection : glass, point(a, r, low), point(b, r, low), point(b, t, high), point(a, t, high),
        full ? 0.87 + 0.12 * Math.cos(i * 1.7 + low) : 1);
      if (!full) continue;
      for (const y of [low, high]) {
        out.stick(trim, point(a, radius(y), y), point(b, radius(y), y), 0.065, 0.056);
      }
      if (bottom === 254) {
        out.stick(gold, point(a, radius(255.24) - 0.04, 255.24), point(b, radius(255.24) - 0.04, 255.24), 0.085, 0.065);
      }
      out.stick(reveal, point(a, r, low), point(a, t, high), 0.105, 0.12, point(a, 1, 0));
    }
    bottom = high;
  }
  out.turned(gold, [[radius(bottom), bottom], [12, 268]], 0, 0, n);
  out.turned(full ? steel : gold, [[12, 268], [7, 268]], 0, 0, n);
  if (!full) return;
  for (let i = 0; i < bays; i++) {
    const a = pitch * i;
    const b = pitch * (i + 1);
    out.stick(gold, point(a, 10.6, 254), point(a, 11.99, 268), 0.094, 0.107, point(a, 1, 0));
    out.rib(trim, point(a, 10.645, 254), point(a, 12.035, 268), 0.042, 0.029, point(a, 1, 0));
    out.stick(trim, point(a, 10.62, 254.06), point(b, 10.62, 254.06), 0.09, 0.1);
    out.stick(gold, point(a, 12, 268), point(b, 12, 268), 0.14, 0.13);
    out.stick(gold, point(a, 11.95, 268), point(a, 11.95, 268.94), 0.065);
    out.quad(walk, point(a, 11.95, 268.07), point(b, 11.95, 268.07),
      point(b, 11.95, 268.88), point(a, 11.95, 268.88), 0.84);
    out.stick(iron, point(a, 7.1, 268.025), point(a, 11.92, 268.025), 0.05, 0.055);
    out.stick(steel, point(a, 8.27, 268), point(a, 8.27, 269.1), 0.05);
  }
  rail(out, trim, 11.95, 268.92, 0.078, bays);
  for (const y of [268.46, 268.8, 269.1]) rail(out, steel, 8.27, y, 0.048, bays);
  for (const angle of [1.02, 1.02 + Math.PI]) skywalk(out, angle);
}

function skywalk(out: Builder, a: number): void {
  const p = (x: number, r: number, y: number) => point(a, r, y, x);
  out.block(walk, p(-2.4, 11.7, 267.91), point(a, 0, 0, 4.8), [0, 0.09, 0], point(a, 2.51, 0));
  for (let i = -5; i <= 5; i++) {
    const x = i * 0.48;
    out.stick(reveal, p(x, 11.62, 267.84), p(x, 14.22, 267.84), 0.079, 0.18);
    if (i % 2 !== 0) out.stick(trim, p(x, 14.22, 268), p(x, 14.22, 269.22), 0.075);
  }
  for (let j = 0; j <= 5; j++) {
    const r = 11.72 + j * 0.5;
    out.stick(gold, p(-2.4, r, 267.96), p(2.4, r, 267.96), 0.09, 0.115);
  }
  for (const y of [268.09, 268.56, 269.13]) {
    out.stick(trim, p(-2.4, 14.22, y), p(2.4, 14.22, y), 0.058);
    for (const x of [-2.4, 2.4]) out.stick(gold, p(x, 11.7, y), p(x, 14.22, y), 0.065);
  }
  for (const x of [-2.4, 2.4]) {
    for (const r of [11.72, 12.97]) out.stick(gold, p(x, r, 268), p(x, r, 269.2), 0.074);
    out.stick(reveal, p(x, 11.64, 266.86), p(x, 13.49, 267.84), 0.095);
  }
}

function drum(out: Builder, r: number, bottom: number, top: number, courses: number): void {
  const h = (top - bottom) / courses;
  out.turned(reveal, [[r - 0.055, bottom], [r - 0.055, top]], 0, 0, bays);
  for (let i = 0; i < bays; i++) {
    const a = (i + 0.5) * pitch;
    const w = 2 * r * Math.sin(pitch / 2);
    const d = r * Math.cos(pitch / 2);
    for (let j = 0; j < courses; j++) {
      out.block(gold, point(a, d - 0.068, bottom + j * h + 0.009, -w / 2),
        point(a, 0, 0, w), [0, h - 0.018, 0], point(a, 0.068, 0),
        0.96 + 0.04 * Math.cos(i * 0.85 + j * 4.6));
    }
    out.rib(trim, point(i * pitch, r - 0.01, bottom), point(i * pitch, r - 0.01, top), 0.036, 0.041, point(i * pitch, 1, 0));
  }
  rail(out, trim, r, bottom + 0.04, 0.079, bays);
  rail(out, steel, r, top - 0.03, 0.085, bays);
}

function aerial(out: Builder, a: number, r: number, y: number, height: number, size: number): void {
  const cy = y + height;
  out.tube(steel, point(a, r, y), point(a, r, cy), 0.078);
  out.tube(steel, point(a, r - 0.12, cy), point(a, r + 0.28, cy), 0.13);
  const rim = (i: number, depth: number, radius: number) =>
    point(a, r + depth, cy + radius * Math.sin(i * tau / 16), radius * Math.cos(i * tau / 16));
  for (let i = 0; i < 16; i++) {
    const p = rim(i, 0.37, size);
    const q = rim(i + 1, 0.37, size);
    const s = rim(i, 0.15, size * 0.82);
    const t = rim(i + 1, 0.15, size * 0.82);
    out.tri(white, point(a, r + 0.4, cy), p, q);
    out.quad(steel, s, t, q, p);
    out.tri(white, point(a, r + 0.15, cy), t, s, 0.78);
  }
}

function crown(out: Builder, full: boolean): void {
  if (!full) {
    slab(out, gold, 7.12, 268, 277.2, 16);
    out.turned(white, [[5.6, 277.2], [5.6, 278.7], [7.23, 280.1]], 0, 0, 16);
    slab(out, gold, 7.23, 280.1, 282.85, 16);
    return;
  }
  drum(out, 7.12, 268, 277.2, 6);
  out.turned(steel, [[7.12, 277.2], [5.45, 277.2]], 0, 0, bays);
  const neck = [[5.45, 277.2], [5.45, 278.02], [5.51, 278.54], [5.68, 279.03],
    [5.98, 279.44], [6.38, 279.75], [6.84, 279.94], [7.23, 280.06]] as const;
  out.skin(white, neck.map(([r, y]) => Array.from({ length: bays }, (_, i) => point(i * pitch, r, y))),
    { shade: (row) => 0.9 - 0.04 * row });
  for (let i = 0; i < bays; i++) {
    const a = pitch * i;
    for (let j = 1; j < neck.length; j++) {
      const [r, y] = neck[j - 1]!;
      const [s, z] = neck[j]!;
      out.stick(steel, point(a, r, y), point(a, s, z), 0.047, 0.083, point(a, 0, 0, 1));
    }
    if (i % 3 === 0) out.tube(white, point(a, 6.96, 277.2), point(a, 6.96, 278.12), 0.064);
  }
  rail(out, white, 6.96, 277.56, 0.045, bays);
  rail(out, white, 6.96, 278.1, 0.063, bays);
  drum(out, 7.23, 280.06, 282.85, 2);
  out.turned(steel, [[7.23, 282.85], [6.95, 282.85], [6.95, 282.66], [0.55, 282.66]], 0, 0, bays);
  for (let i = 0; i < 12; i++) {
    const a = i * tau / 12;
    if (i % 3 !== 1) aerial(out, a + 0.08, 6.78, 277.2, 1.01 + 0.18 * (i % 3), i % 3 ? 0.25 : 0.4);
    if (i % 3 === 1) aerial(out, a, 6.15, 282.66, 0.6, 0.23);
    const h = 283.4 + (i % 5) * 0.58;
    out.tube(steel, point(a, 6.46, 282.66), point(a, 6.46, h), 0.063);
    out.tube(white, point(a, 6.46, h), point(a, 6.46, h + 0.89), 0.032);
    if (i % 2 === 0) {
      out.stick(steel, point(a, 6.46, h - 0.44, -0.42), point(a, 6.46, h - 0.44, 0.42), 0.05);
      for (const t of [-0.42, 0.42]) out.tube(steel, point(a, 6.46, h - 0.47, t), point(a, 6.46, h + 0.38, t), 0.047);
    }
  }
}

function mast(out: Builder, full: boolean): void {
  const n = full ? 32 : 8;
  out.turned(white, [[0.84, 282.66], [0.56, 287.76], [0.43, 288.06], [0.41, 303.18]], 0, 0, n);
  slab(out, white, 1.32, 302.99, 303.18, n);
  slab(out, steel, full ? 0.19 : 0.32, 303.18, 305, n);
  slab(out, white, full ? 0.052 : 0.16, 305, full ? 308.79 : 309, n);
  if (!full) return;
  for (let i = 0; i < 12; i++) {
    const a = i * tau / 12;
    out.stick(white, point(a, 0.86, 282.66), point(a, 0.59, 287.82), 0.078, 0.18, point(a, 1, 0));
    out.stick(steel, point(a, 0.38, 302.56), point(a, 1.13, 303.05), 0.06);
    out.tube(white, point(a, 1.26, 303.12), point(a, 1.26, 304.33), 0.043);
    if (i % 2 === 0) {
      const top = 304.96 + (i % 5) * 0.39;
      out.tube(steel, point(a, 1.26, 303.96), point(a, 1.26, top), 0.058);
      out.tube(white, point(a, 1.26, top), point(a, 1.26, top + 0.84), 0.029);
    }
  }
  for (let j = 0; j < 6; j++) rail(out, steel, 0.434 - j * 0.003, 289.03 + 2.29 * j, 0.026, n);
  out.box(white, [-1.07, 288.65, -0.11], [1.07, 288.79, 0.11]);
  for (const h of [303.54, 303.94, 304.33]) rail(out, white, 1.26, h, 0.042, n);
  out.box(steel, [-0.99, 301.99, -0.42], [-0.36, 302.99, 0.42]);
  out.box(white, [-0.93, 302.13, 0.42], [-0.47, 302.83, 0.45]);
  out.tube(white, [0.4, 303.18, 0.25], [0.4, 304.74, 0.25], 0.11);
  out.turned("sydneyTowerBeacon", [[0.12, 304.7], [0.135, 305.01], [0.06, 305.15]], 0.4, 0.25, 16);
  const beaconRim = (i: number, r: number, y: number): Vec3 =>
    [0.4 + r * Math.sin(i * tau / 16), y, 0.25 + r * Math.cos(i * tau / 16)];
  for (let i = 0; i < 16; i++) {
    out.tri("sydneyTowerBeacon", [0.4, 305.15, 0.25], beaconRim(i, 0.06, 305.15), beaconRim(i + 1, 0.06, 305.15));
    out.tri("sydneyTowerBeacon", [0.4, 304.7, 0.25], beaconRim(i + 1, 0.12, 304.7), beaconRim(i, 0.12, 304.7));
  }
  slab(out, steel, 0.09, 304.99, 307.03, 12);
  out.turned(steel, [[0.044, 308.72], [0.119, 308.78], [0.14, 308.87], [0.104, 308.96], [0.035, 309]], 0, 0, 16);
  for (let i = 0; i < 16; i++) {
    out.tri(steel, [0, 309, 0], point(i * tau / 16, 0.035, 309), point((i + 1) * tau / 16, 0.035, 309));
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  podium(out, full);
  shaft(out, full);
  stays(out, full);
  underside(out, full);
  turret(out, full);
  crown(out, full);
  mast(out, full);
  return out.done();
}

export const sydneyTower: Landmark = {
  id: "sydney-tower",
  name: { en: "Sydney Tower", ja: "シドニー・タワー" },
  place: { en: "Sydney, Australia", ja: "オーストラリア・シドニー" },
  year: 1981,
  height: 309,
  heights: { architectural: 309 },
  heightSource: { en: "English Wikipedia: 309 m", ja: "ウィキペディア英語版：309m" },
  at: { lon: 151.2089, lat: -33.8704 },
  turn: 91,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Chris Olszewski (CC BY-SA 4.0), Joe Brockmeier (CC BY-SA 2.0), Adam.J.W.C. (CC BY-SA 2.5), Sardaka (CC BY-SA 4.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのChris Olszewski（CC BY-SA 4.0）、Joe Brockmeier（CC BY-SA 2.0）、Adam.J.W.C.（CC BY-SA 2.5）、Sardaka（CC BY-SA 4.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "The photographs show the crossing cables around the shaft, the four rows of windows on the flared gold turret and the white mast.",
      ja: "写真を見ながら、柱の周りで交差するケーブル、上に向かって広がる金色の展望台に並ぶ4段の窓、白いマストをなぞりました。",
    },
  },
  tags: ["observation", "tower", "sydney", "australia"],
  status: "real",
  setting: { surroundings: "city", light: "crown", lamp: "#ffd184", from: 254 },
  build,
};
