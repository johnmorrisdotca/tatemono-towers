import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

const face = "itaipuDamFace";
const pier = "itaipuDamPier";
const crest = "itaipuDamCrest";
const stain = "itaipuDamStain";
const hall = "itaipuDamHall";
const roof = "itaipuDamRoof";
const road = "itaipuDamRoad";
const pipe = "itaipuDamPipe";
const joint = "itaipuDamJoint";
const steel = "itaipuDamSteel";
const rail = "itaipuDamRail";
const rust = "itaipuDamCrane";
const glass = "itaipuDamGlass";
const gate = "itaipuDamGate";
const rock = "itaipuDamRock";
const ledge = "itaipuDamLedge";
const grass = "itaipuDamGrass";
const brush = "itaipuDamBrush";
const lake = "itaipuDamLake";
const river = "itaipuDamRiver";
const wake = "itaipuDamWake";
const foam = "itaipuDamFoam";
const basalt = "itaipuDamBasalt";
const reeds = "itaipuDamReeds";
const oxide = "itaipuDamOxide";
const silt = "itaipuDamSilt";
const sides = [-1, 1];
const tau = Math.PI * 2;
const height = 146;
const noise = (i: number) => 0.5 + 0.5 * Math.sin(i * 73.813 + 3.1 * Math.sin(i * 9.41));

// The west bank curves downstream beyond the last turbine.
function station(x: number, y: number, z: number): Vec3 {
  if (x >= -397) return [x, y, z];
  const a = (-397 - x) / 180;
  return [-397 - (87 - z) * Math.sin(a), y, 87 - (87 - z) * Math.cos(a)];
}

function barrage(out: Builder, full: boolean): void {
  const breaks = [-633, -570, -397, -363, 181, 227, 363, 465];
  for (let k = 1; k < breaks.length; k++) {
    const start = breaks[k - 1]!;
    const length = breaks[k]! - start;
    const turbines = start === -363 || start === 227;
    const count = Math.round(length / (turbines ? 34 : 17));
    const step = length / count;
    const bays = full ? count : start < -397 ? Math.ceil(count / 2) : 1;
    for (let j = 0; j < bays; j++) {
      const a = start + length * j / bays;
      const b = start + length * (j + 1) / bays;
      const strip = (m: MaterialName, y: number, z: number, h: number, d: number, shade = 1) =>
        out.quad(m, station(a, y, z), station(b, y, z), station(b, h, d), station(a, h, d), shade);
      const tone = full ? 0.66 + 0.23 * noise(a) : 0.78;
      strip(face, 0, -24, 109, -76, tone);
      strip(crest, 109, -76, 124, -76, 0.88 + 0.12 * noise(b));
      strip(road, 124, -76, 124, -93);
      strip(crest, 124, -93, 0, -93, 0.84);
      if (start >= -570) {
        const l = station(a, 118, -91);
        const r = station(b, 118, -91);
        out.quad(lake, l, r, [r[0], 118, -252], [l[0], 118, -252]);
      }
      if (!full) continue;
      strip(crest, 108.5, -75.5, 109.8, -75.5);
      strip(stain, 107.9, -75.94, 108.5, -75.94);
      strip(crest, 122.7, -75.55, 124, -75.55);
      strip(crest, 124, -75.55, 124, -77.4);
      strip(crest, 124, -91.3, 124, -93.3);
      for (const z of [-77, -92]) {
        for (const h of [124.55, 125.15]) out.stick(rail, station(a, h, z), station(b, h, z), 0.13);
        const posts = turbines ? 8 : 4;
        for (let n = 0; n < posts; n++) {
          const x = a + (b - a) * n / posts;
          out.stick(rail, station(x, 124, z), station(x, 125.2, z), 0.14);
        }
      }
      for (const z of [-78.5, -90.5]) out.stick(steel, station(a, 124.15, z), station(b, 124.15, z), 0.35);
      for (const z of [-81, -88]) strip(pipe, 124.035, z, 124.035, z - 0.17);
      out.quad(pipe, station(a, 124.04, -84.4), station(a + 5, 124.04, -84.4),
        station(a + 5, 124.04, -84.6), station(a, 124.04, -84.6));
      if (turbines || j % 2 === 0) {
        out.tube(pipe, station(a, 124, -77.8), station(a, 135.7, -77.8), 0.42);
        out.stick(rail, station(a, 135.55, -77.8), station(a, 136.1, -80.6), 0.27);
        out.stick(pipe, station(a, 136.1, -80.1), station(a, 136.1, -82), 0.6, 0.36);
      }
      const mark = (m: MaterialName, x: number, w: number, y: number, h: number, shade: number, dz: number) => {
        const z = (v: number) => -76 + Math.max(0, 109 - v) * 52 / 109 + dz;
        out.quad(m, station(x, y, z(y)), station(x + w, y, z(y)), station(x + w, h, z(h)), station(x, h, z(h)), shade);
      };
      for (const [y, h] of [[0, 109], [109, 124]] as const) mark(stain, a, 0.16, y, h, 0.78, 0.09);
      for (let n = 0; n < (turbines ? 26 : 12); n++) {
        const x = a + 1 + (step - 3) * noise(a + n * 3);
        const h = n % 2 ? 122.6 : 108;
        mark(n % 9 === 0 ? oxide : stain, x, 0.13 + noise(x) * 1.5,
          h - (n % 2 ? 10 : 53) * noise(x + 2), h, 0.62 + 0.54 * noise(n + b), 0.06 + n * 0.006);
      }
      for (let y = 48; y < 107; y += 4) mark(stain, a, step, y, y + 0.09, 0.94, 0.14);
      mark(crest, a + 3, 2.7, 113, 116 + noise(a), 0.96, 0.15);
      mark(gate, a + 7.9, 1, 110.6, 113.8, 0.9, 0.16);
      mark(stain, a, step, 118.2, 118.38, 1, 0.14);
      if (turbines) {
        mark(stain, a + 17, 0.24, 109, 124, 0.77, 0.25);
        mark(gate, a + 24.9, 1.16, 110.6, 113.8, 0.9, 0.26);
        mark(hall, a + 20, 4.8, 114.5, 118, 0.93, 0.26);
      }
    }
    for (let i = 0; i < count; i++) {
      const x = start + i * step;
      const row = (y: number, w: number, d: number, tip: number) => {
        const back = -76 + (109 - y) * 52 / 109 - 0.3;
        return [station(x - w, y, back), station(x - tip, y, d), station(x + tip, y, d), station(x + w, y, back)];
      };
      const foot = row(0, 5.6, 14, 3.4);
      const shoulder = row(93, turbines ? 7.3 : 4.8, -54, 1.65);
      const crown = row(109, step / 2, -75.6, 0.5);
      const ribs = full ? [foot, row(43, 5.2, -11, 2.55), row(86, 4.8, -47.98, 1.776),
        shoulder, row(103, step * 0.37, -67, 1.1), crown] : [foot, shoulder, crown];
      for (let n = 1; n < ribs.length; n++) {
        const lo = ribs[n - 1]!;
        const hi = ribs[n]!;
        for (let c = 0; c < 3; c++) {
          out.quad(pier, lo[c]!, lo[c + 1]!, hi[c + 1]!, hi[c]!,
            (c === 1 ? 0.98 : c === 0 ? 0.52 : 0.74) + 0.12 * noise(x + c));
        }
      }
      if (!full) continue;
      for (let t = 0; t < 7; t++) {
        const y = 46 + t * 6.7;
        const z = -11 - (y - 43) * 0.86;
        const w = 2.55 - (y - 43) * 0.018;
        out.quad(stain, station(x - w, y, z + 0.05), station(x + w, y, z + 0.05),
          station(x + w, y + 0.15, z - 0.079), station(x - w, y + 0.15, z - 0.079), 1.05);
      }
      for (let n = 0; n < 5; n++) {
        const u = x - 1.52 + 0.63 * n;
        const v = 51 + 36 * noise(u);
        out.quad(n === 2 && i % 4 === 0 ? hall : stain, station(u, v, -10.91 - (v - 43) * 0.86),
          station(u + 0.18, v, -10.91 - (v - 43) * 0.86), station(u + 0.53, 93, -53.91), station(u, 93, -53.91), 0.96);
      }
    }
  }
}

// Each white elbow disappears into a sloping concrete hood above the transformer yard.
function intake(out: Builder, x: number, full: boolean): void {
  const hood = (y: number, w: number, z: number): Vec3[] => [
    [x - w, y, -76 + (109 - y) * 52 / 109 - 1], [x - w, y, z - 3],
    [x - w + 2.4, y, z], [x + w - 2.4, y, z], [x + w, y, z - 3],
    [x + w, y, -76 + (109 - y) * 52 / 109 - 1],
  ];
  const rows = [hood(63, 11.1, 2.3), hood(77, 10, -7), hood(87, 8.9, -34)];
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1]!;
    const b = rows[i]!;
    for (let j = 0; j < 5; j++)
      out.quad(pier, a[j]!, a[j + 1]!, b[j + 1]!, b[j]!,
        (j === 2 ? (i === 1 ? 0.72 : 0.86) : j === 1 ? 0.78 : 0.49) + noise(x) * 0.15);
  }
  const low = rows[0]!;
  const high = rows[2]!;
  for (let j = 1; j < 5; j++) {
    out.tri(pier, low[0]!, low[j + 1]!, low[j]!, 0.44);
    out.tri(pier, high[0]!, high[j]!, high[j + 1]!, 0.87);
  }
  const ring = (y: number, z: number, r: number, slope: number) =>
    Array.from({ length: full ? 24 : 6 }, (_, i): Vec3 => {
      const a = tau * i / (full ? 24 : 6);
      return [x + r * Math.sin(a), y + slope * r * Math.cos(a), z + r * Math.cos(a)];
    });
  if (!full) {
    out.skin(pipe, [ring(42, 3.3, 8.6, 0), ring(63.2, -5.9, 7, 0)]);
    return;
  }
  out.skin(pipe, [ring(42, 3.3, 8.65, 0), ring(42.45, 3.3, 8.65, 0), ring(44, 3.2, 7.3, 0),
    ring(46, 2.7, 6.94, 0.21), ring(49, 1.5, 6.88, 0.39), ring(67, -7.68, 6.88, 0.41)]);
  for (const [y, z, r, s, w] of [[42.35, 3.3, 8.72, 0, 0.2], [46, 2.7, 7.05, 0.21, 0.19],
    [50, 0.99, 6.99, 0.39, 0.15], [54, -1.05, 7.42, 0.41, 0.54],
    [59, -3.6, 7.02, 0.41, 0.23]] as const) {
    out.skin(joint, [ring(y - 0.14, z + 0.07, r - 0.65, s), ring(y, z, r, s)]);
    out.skin(pipe, [ring(y, z, r, s), ring(y + w, z - w * s, r, s), ring(y + w + 0.09, z - w * s, r - 0.65, s)]);
  }
  for (let i = 0; i < 24; i++) {
    const a = tau * i / 24;
    out.block(joint, [x + 8.13 * Math.sin(a) - 0.11, 42.5, 3.19 + 8.13 * Math.cos(a)],
      [0.22, 0, 0], [0, 0.28, 0], [0, 0, 0.22]);
  }
  for (let i = 0; i < 9; i++) {
    const u = x - 7.2 + 1.6 * i;
    const y = 63 + noise(u) * 10;
    out.pane(i === 3 ? hall : stain, [u, y, 2.38 - (y - 63) * 9.3 / 14], [0.14 + noise(u + 5), 0, 0],
      [0, 77 - y, -(77 - y) * 9.3 / 14], 0.69 + noise(u) * 0.36);
    out.pane(stain, [u, 77, -6.91], [0.55 + noise(u), 0, 0], [0, 10, -27], 0.8 + 0.44 * noise(u + 5));
  }
  for (let i = 0; i < 5; i++)
    out.pane(stain, [x - 7.5, 63.4 + 3 * i, 2.17 - 3 * i * 9.3 / 14], [15, 0, 0], [0, 0.15, -0.1]);
  out.rib(stain, [x - 8.6, 63.2, 2.2], [x + 8.6, 63.2, 2.2], 0.52, 0.26, [0, 0, 1]);
  out.block(pier, [x - 8, 86.8, -48], [16, 0, 0], [0, 1.2, 0], [0, 0, 13], 0.84);
  for (const s of sides) {
    out.block(steel, [x + s * 10.8 - 0.8, 42, 8], [1.6, 0, 0], [0, 3.8, 0], [0, 0, 2]);
    for (let i = 0; i < 3; i++) {
      const u = x + s * (8.6 + i * 2.35);
      out.tube(rail, [u, 42, 12], [u, 49, 12], 0.45);
      for (let j = 0; j < 4; j++) out.tube(glass, [u, 46 + j * 0.67, 12], [u, 46.35 + j * 0.67, 12], 0.81);
    }
  }
}

function gantry(out: Builder, x: number, y: number, z: number, full: boolean): void {
  const h = y === 124 ? height : y + 19.5;
  out.box(rail, [x - 6.8, h - 7.8, z - 6.4], [x + 6.8, h - 0.4, z + 6.4], 0.96);
  out.box(rust, [x - 7, h - 0.45, z - 6.7], [x + 7, h, z + 6.7]);
  for (const s of sides) {
    const u = x + 5.7 * s;
    if (!full) {
      out.pane(rust, [u - s - 1, y, z + 6.6], [2, 0, 0], [s, h - y, 0]);
      out.pane(rust, [u - s + 1, y, z - 6.6], [-2, 0, 0], [s, h - y, 0]);
      continue;
    }
    for (const t of sides) {
      const v = z + 6 * t;
      out.stick(rust, [u - s, y, v], [u, h - 0.15, v], 1.65, 1.75);
      out.stick(rust, [u - s, y + 1.2, v], [u - 1.9 * s, h - 7.6, v], 0.55);
      out.block(steel, [u - s - 1.9, y, v - 0.78], [3.8, 0, 0], [0, 1.5, 0], [0, 0, 1.56]);
      out.stick(rust, [u - s, y + 2.5, v], [u - 3.6 * s, y + 1.1, v], 0.57);
    }
    out.stick(rust, [u, h - 7.8, z - 6.6], [u, h - 7.8, z + 6.6], 0.9);
    out.stick(rust, [x - 7, h - 7.8, z + s * 6.4], [x + 7, h - 7.8, z + s * 6.4], 0.85);
    out.stick(rust, [x + s * 6.4, h - 7.8, z + 6.5], [x + s * 6.4, h - 0.4, z + 6.5], 0.82);
    out.stick(rust, [x - 6, y + 1.2, z + s * 6], [x + 6, y + 1.2, z + s * 6], 0.69);
    for (let n = 0; n < 7; n++)
      out.rib(joint, [x - 4.5 + n * 1.5, h - 6.6, z + s * 6.39], [x - 4.5 + n * 1.5, h - 0.3, z + s * 6.39], 0.15, 0.1, [0, 0, s]);
    out.tube(steel, [x + s * 0.86, h - 11.4, z], [x + s * 0.86, h - 6.6, z], 0.14);
  }
  if (!full) return;
  out.box(steel, [x - 1.26, h - 12, z - 0.7], [x + 1.26, h - 11, z + 0.7]);
  out.box(rust, [x - 6.4, h - 10, z + 2.3], [x - 3.6, h - 6.6, z + 5.8]);
  out.pane(glass, [x - 6.2, h - 9, z + 5.85], [2.4, 0, 0], [0, 1.9, 0]);
  for (let n = 0; n < 26; n++)
    out.stick(rail, [x + 4.4 + n * 0.03, y + 1.3 + n * 0.43, z + 6.65],
      [x + 5.65 + n * 0.03, y + 1.3 + n * 0.43, z + 6.65], 0.1);
}

function assembly(out: Builder, x: number, full: boolean): void {
  out.box(pier, [x - 22, 0, -15], [x + 22, 42, 109], 0.83);
  out.box(hall, [x - 20, 42, -12], [x + 20, 67, 106]);
  out.box(roof, [x - 21, 67, -13], [x + 21, 68, 107]);
  if (!full) return;
  out.pane(stain, [x - 20, 65.9, 106.1], [40, 0, 0], [0, 1.1, 0], 0.86);
  for (let i = 0; i < 8; i++) {
    const u = x - 19.9 + i * 5;
    out.pane(crest, [u, 42.1, 106.04], [4.85, 0, 0], [0, 23.6, 0], 0.75 + noise(u) * 0.22);
    out.rib(joint, [u, 42, 106], [u, 67, 106], 0.26, 0.23, [0, 0, 1]);
    out.pane(steel, [u + 1.1, 43.3, 106.14], [1.9, 0, 0], [0, 2, 0]);
  }
  for (let i = 0; i < 21; i++) {
    const u = x - 19.5 + 1.95 * i;
    out.rib(rail, [u, 68, -12], [u, 68, 106], 0.31, 0.19, [0, 1, 0]);
    out.pane(stain, [u, 42, 106.07], [0.16 + 0.74 * noise(u), 0, 0], [0, 9 + noise(u + 1) * 15, 0], 1.36);
    out.pane(stain, [u, 0, 109.07], [0.12 + 1.5 * noise(u), 0, 0], [0, 21 + noise(u + 1) * 20, 0]);
  }
  for (const s of sides) {
    const u = x + s * 20;
    for (let i = 0; i < 25; i++) {
      const z = -12 + i * 4.72;
      out.pane(crest, [u + s * 0.05, 42, z + (s > 0 ? 4.68 : 0)], [0, 0, -4.68 * s], [0, 24.8, 0], 0.8 + noise(i + x) * 0.16);
      out.rib(hall, [u, 42, z], [u, 67, z], 0.21, 0.21, [s, 0, 0]);
    }
    for (const z of [0, 73]) {
      out.pane(gate, [u + s * 0.31, 42, z + s * 6.8], [0, 0, -s * 13.6], [0, 10.8, 0]);
      for (let n = 0; n < 12; n++)
        out.pane(steel, [u + s * 0.38, 42.4 + n * 0.84, z + s * 6.3], [0, 0, -s * 12.6], [0, 0.7, 0]);
      out.stick(crest, [u, 53.2, z - 7.3], [u, 53.2, z + 7.3], 1.6, 0.6);
    }
  }
  out.box(steel, [x - 11, 41.6, 106], [x + 9, 42.35, 110.5]);
  out.pane(gate, [x - 8, 42, 106.19], [4.2, 0, 0], [0, 5.4, 0]);
  for (let i = 0; i < 16; i++) {
    out.stick(rail, [x - 10 + i * 1.2, 42, 110], [x - 10 + i * 1.2, 43.6, 110], 0.11);
    out.block(steel, [x + 9 + i * 0.36, 41.9 - i * 0.22, 107], [0.43, 0, 0], [0, 0.22, 0], [0, 0, 2.6]);
  }
  out.stick(rail, [x - 10, 43.6, 110], [x + 8, 43.6, 110], 0.12);
  out.stick(steel, [x + 9, 41.7, 109.2], [x + 14.8, 38.2, 109.2], 0.36);
}

function controlHouse(out: Builder, full: boolean): void {
  out.box(glass, [-57, 42, 21], [41, 68.4, 45]);
  out.box(hall, [-58, 68.4, 20], [42, 69.3, 46]);
  out.box(roof, [-29, 69.3, 25], [12, 72.1, 39]);
  for (let i = 0; i < 6; i++) {
    const y = 42.4 + i * 4.34;
    out.block(hall, [-58, y, 20], [100, 0, 0], [0, 1.15, 0], [0, 0, 26], 1.06);
    if (!full) continue;
    for (const s of sides) {
      const z = 33 + 12 * s;
      out.rib(stain, [-58, y - 0.1, z + s], [42, y - 0.1, z + s], 0.33, 0.15, [0, 0, s]);
      for (let j = 0; j < 45; j++) {
        const x = -56.9 + j * 2.17;
        out.pane(glass, [x + (s < 0 ? 2.02 : 0), y + 1.16, z + 0.05 * s], [s * 2.02, 0, 0], [0, 2.85, 0], 0.61 + noise(i * 63 + j) * 0.68);
        out.rib(rail, [x, y + 1.1, z], [x, y + 4.35, z], 0.12, 0.16, [0, 0, s]);
      }
      out.rib(rail, [-57, y + 2.29, z], [41, y + 2.29, z], 0.13, 0.2, [0, 0, s]);
      for (let j = 0; j < 10; j++)
        out.rib(joint, [-8 + s * 49, y, 22 + 2.38 * j], [-8 + s * 49, y + 4.34, 22 + 2.38 * j], 0.19, 0.2, [s, 0, 0]);
    }
  }
  if (!full) return;
  for (let i = 0; i <= 10; i++)
    out.block(hall, [-57.5 + 9.8 * i, 42, 19.8], [1, 0, 0], [0, 27.6, 0], [0, 0, 26.4]);
  for (let i = 0; i < 8; i++) {
    const x = -26 + i * 4.8;
    out.block(rail, [x, 72, 27], [3.8, 0, 0], [0, 1.1, 0], [0, 0, 9]);
    for (let j = 0; j < 5; j++) out.pane(steel, [x + 0.3, 73.14, 35 - 1.5 * j], [3.2, 0, 0], [0, 0, -0.63]);
  }
  out.tube(steel, [18, 69, 30], [18, 92, 30], 0.52);
  for (let i = 0; i < 4; i++) out.stick(rail, [16, 82 + 2 * i, 30], [20, 82 + 2 * i, 30], 0.22);
}

function generatingBay(out: Builder, x: number, full: boolean): void {
  intake(out, x, full);
  out.block(roof, [x - 16.7, 42, 22], [33.4, 0, 0], [0, 0.85, 0], [0, 0, 41], 0.78 + 0.2 * noise(x));
  const count = 2;
  for (let i = 0; i < count; i++) {
    const u = x - 17 + i * 34 / count;
    out.box(pier, [u, 0, 79], [u + 5.8, 34, 96], 0.7 + noise(u) * 0.27, "-y +y -z");
    if (!full) continue;
    out.block(pier, [u + 0.18, 0, 95.8], [5.44, 0, 0], [0, 17, -2.8], [0, 0, 3], 0.63);
    out.block(stain, [u + 5.8, 25, 83], [11.2, 0, 0], [0, 9, 0], [0, 0, 8], 0.73);
    out.pane(gate, [u + 6, 26, 91.05], [10.8, 0, 0], [0, 7.8, 0]);
    out.block(pier, [u + 5.7, 31.8, 91], [11.4, 0, 0], [0, 2.2, 0], [0, 0, 4.8], 0.68);
    out.pane(stain, [u, 32.9, 96.04], [17, 0, 0], [0, 1.1, 0], 0.73);
    out.pane(basalt, [u + 5.8, 0, 83.1], [11.2, 0, 0], [0, 25, 0], 0.54);
    for (let j = 0; j < 7; j++)
      out.rib(steel, [u + 5.95, 26.6 + j, 91], [u + 16.85, 26.6 + j, 91], 0.42, 0.33, [0, 0, 1]);
    for (let j = 0; j < 10; j++) {
      const a = u + j * 0.54;
      const h = 11 + noise(a) * 22;
      out.pane(j % 4 ? stain : oxide, [a, 0, 96.08], [0.11 + 0.39 * noise(a + 9), 0, 0], [0, h, 0], 0.7 + noise(a) * 0.49);
      out.pane(j === 2 ? hall : stain, [u + j * 1.67, 34, 96.06], [0.19 + 0.91 * noise(a), 0, 0], [0, 2 + noise(a) * 5.8, 0]);
      if (j > 0) out.pane(j % 3 ? stain : oxide, [a, 0, 98.86], [0.45, 0, 0], [0, 17, -2.8], 0.62 + noise(a) * 0.55);
    }
    for (let j = 0; j < 6; j++) out.pane(stain, [u, 4 + j * 5, 96.12], [5.8, 0, 0], [0, 0.13, 0], 0.74);
    out.pane(stain, [u, 34, 96.11], [0.18, 0, 0], [0, 8, 0], 0.68);
  }
  if (!full) return;
  out.pane(oxide, [x - 17, 39.8, 96.2], [34, 0, 0], [0, 0.7, 0], 0.91);
  out.block(hall, [x - 17, 41.85, 93.7], [34, 0, 0], [0, 0.44, 0], [0, 0, 2.8]);
  for (const z of [72, 84]) {
    out.block(oxide, [x - 17, 42.1, z - 0.65], [34, 0, 0], [0, 0.28, 0], [0, 0, 1.3]);
    for (let j = 0; j < 10; j++)
      out.pane(joint, [x - 16 + j * 3.4, 42.42, z + 0.58], [0.45, 0, 0], [0, 0, -1.16]);
  }
  for (let i = 0; i < 14; i++) {
    const u = x - 16.35 + i * 2.35;
    out.pane(roof, [u, 42.89, 62.4], [2.23, 0, 0], [0, 0, -39.8], 0.91 + 0.13 * noise(i + x));
    out.rib(joint, [u, 42.85, 22], [u, 42.85, 63], 0.15, 0.2, [0, 1, 0]);
  }
  for (let j = 0; j < 5; j++)
    out.rib(steel, [x - 16.6, 42.85, 24 + 9.3 * j], [x + 16.6, 42.85, 24 + 9.3 * j], 0.33, 0.22, [0, 1, 0]);
  out.block(steel, [x - 16, 42, 16], [10, 0, 0], [0, 2.4, 0], [0, 0, 3]);
  for (let j = 0; j < 8; j++) {
    out.block(joint, [x - 15.7 + 1.22 * j, 42.3, 15.6], [0.37, 0, 0], [0, 2.35, 0], [0, 0, 3.8]);
    out.stick(rail, [x - 17 + j * 4.25, 42, 95.5], [x - 17 + j * 4.25, 43.45, 95.5], 0.16);
  }
  for (const y of [42.65, 43.4]) out.stick(rail, [x - 17, y, 95.5], [x + 17, y, 95.5], 0.15);
}

function powerhouse(out: Builder, full: boolean): void {
  for (const [start, count] of [[-363, 16], [227, 4]] as const) {
    const end = start + count * 34;
    out.box(gate, [start, 0, -46], [end, 34, 83]);
    out.box(pier, [start, 34, -45], [end, 42, 96]);
    out.box(road, [start, 42, 65], [end, 42.1, 92]);
    if (full) {
      out.box(crest, [start, 40.8, 95.9], [end, 41.8, 96.5]);
      for (const z of [72, 84]) out.stick(steel, [start, 42.53, z], [end, 42.53, z], 0.39);
      for (const z of [67, 89]) out.pane(pipe, [start, 42.15, z], [end - start, 0, 0], [0, 0, -0.24]);
    }
    for (let i = 0; i < count; i++) generatingBay(out, start + 17 + 34 * i, full);
  }
  for (const x of [-384, 204]) assembly(out, x, full);
  out.box(pier, [181, 0, -32], [227, 41.9, 95], 0.78);
  controlHouse(out, full);
  for (const x of [-359, 325]) gantry(out, x, 124, -84.5, full);
  for (const x of [-240, 328]) gantry(out, x, 42.1, 78, full);
  if (!full) return;
  for (const x of [-92, 131]) {
    out.box(hall, [x - 4, 42, 85], [x + 4, 49, 94]);
    out.box(crest, [x - 4.5, 49, 84.5], [x + 4.5, 50, 94.5]);
    out.pane(glass, [x - 3, 45, 94.1], [6, 0, 0], [0, 2.9, 0]);
  }
  for (const x of [-329, -261, -159, -57, 45, 147, 261, 329]) {
    out.block(pier, [x - 20, 87.9, -54], [40, 0, 0], [0, 1.8, 0], [0, 0, 24]);
    out.rib(hall, [x - 20, 89.4, -30], [x + 20, 89.4, -30], 0.75, 0.55, [0, 0, 1]);
    for (let j = -2; j <= 2; j++) {
      const u = x + j * 9;
      out.stick(pier, [u, 78, -58], [u, 88, -31], 1.6, 1.9);
      out.stick(rail, [u, 89.6, -30.3], [u, 91, -30.3], 0.17);
    }
    out.stick(rail, [x - 20, 91, -30.3], [x + 20, 91, -30.3], 0.22);
    for (const s of sides) {
      out.stick(steel, [x + 16 * s, 89.7, -36], [x + 16 * s, 101, -36], 0.6);
      out.stick(steel, [x + 16 * s, 100.8, -36], [x + 16 * s, 89.5, -49], 0.49);
    }
    out.stick(steel, [x - 17, 101, -36], [x + 17, 101, -36], 0.82);
    for (let j = -1; j <= 1; j++) {
      const u = x + j * 11;
      out.tube(rail, [u, 96, -36], [u, 101, -36], 0.53);
      for (let n = 0; n < 8; n++) out.tube(glass, [u, 96 + n * 0.59, -36], [u, 96.34 + n * 0.59, -36], 1.05);
      const cable = (t: number): Vec3 => [u - j * t * 4.95 + (j === 0 ? 8.4 * t : 0), 96 - 47 * t - 11 * t * (1 - t), -36 + 48 * t];
      for (let n = 0; n < 5; n++) out.tube(steel, cable(n / 5), cable((n + 1) / 5), 0.13);
    }
  }
}

// Basalt benches narrow to a grassy spur between the two tailraces.
function island(out: Builder, full: boolean): void {
  const outline = [[174, 125], [208, 117], [226, 146], [225, 180], [210, 212], [194, 246],
    [162, 284], [132, 308], [101, 317], [108, 290], [102, 266], [118, 232], [127, 196], [147, 158]] as const;
  const rows: Vec3[][] = [[], [], [], [], []];
  const cuts = full ? 15 : 1;
  for (let i = 0; i < outline.length; i++) {
    const [x, z] = outline[i]!;
    const [a, b] = outline[(i + 1) % outline.length]!;
    for (let j = 0; j < cuts; j++) {
      const u = x + (a - x) * j / cuts;
      const v = z + (b - z) * j / cuts;
      const w = full ? noise(i * cuts + j) : 0.5;
      const h = 1 - 0.84 * Math.max(0, (v - 203) / 114);
      for (const [k, scale, y] of [[0, 1.12, 0], [1, 1, 11], [2, 0.81, 12], [3, 0.74, 24], [4, 0.68, 25]] as const) {
        const inset = k >= 2 ? Math.max(0, v - 201) * 0.33 : 0;
        rows[k]!.push([167 + (u - 167) * scale + 2.6 * w + inset * 0.57,
          y * h * (0.96 + w * 0.08), 215 + (v - 215) * scale + w - inset]);
      }
    }
  }
  for (let i = 0; i < rows[0]!.length; i++) {
    const j = (i + 1) % rows[0]!.length;
    for (let k = 0; k < 4; k++) {
      const a = rows[k]!;
      const b = rows[k + 1]!;
      out.quad(k === 1 ? reeds : k === 3 ? ledge : noise(i + k) < 0.46 ? basalt : rock,
        a[j]!, a[i]!, b[i]!, b[j]!, 0.63 + 0.37 * noise(i));
      if (full && k % 2 === 0 && i % 3 !== 0) {
        const p = a[i]!;
        const q = b[i]!;
        const foot: Vec3 = [p[0] + 0.2 * (q[0] - p[0]), p[1] + 0.2 * (q[1] - p[1]), p[2] + 0.2 * (q[2] - p[2])];
        if (foot[1] > 1.5)
          out.rib(noise(i) < 0.4 ? ledge : basalt, foot, q, 0.6 + noise(i), 0.66, [p[0] - 167, 0, p[2] - 215]);
      }
    }
    out.tri(grass, [173, 25.4, 201], rows[4]![j]!, rows[4]![i]!, 0.88 + 0.12 * noise(i / 6));
  }
  out.box(road, [198, 19, 163], [410, 22, 176]);
  for (let i = 0; i < 4; i++)
    out.block(pier, [232 + 40 * i, 0, 164], [5, 0, 0], [0, 19, 0], [0, 0, 11], 0.79);
  if (full) for (const z of [163, 176]) {
    out.stick(oxide, [198, 20.7, z], [410, 20.7, z], 0.63, 1.3);
    out.pane(rail, [198, 22.04, z === 163 ? 164.3 : 175], [212, 0, 0], [0, 0, -0.2]);
    out.stick(rail, [198, 23.2, z], [410, 23.2, z], 0.17);
    for (let i = 0; i < 53; i++) out.stick(steel, [198 + i * 4, 22, z], [198 + i * 4, 23.2, z], 0.13);
  }
}

function valley(out: Builder, full: boolean): void {
  type Bank = [x: number, z: number, dx: number, dz: number, y: number];
  const edge: Bank[] = [];
  const left: Bank[] = [];
  const right: Bank[] = [];
  for (const [z, l, r, lh, rh, west, east] of [
    [337, 249, 242, 0, 0, 350, 328], [316, 267, 251, 12, 9, 401, 367],
    [273, 303, 284, 22, 17, 441, 408], [236, 318, 311, 23, 22, 465, 426],
    [202, 346, 329, 32, 23, 484, 453], [174, 349, 351, 33, 22, 502, 466],
    [161, 362, 355, 35, 22, 518, 470], [125, 357, 362, 37, 30, 543, 480],
    [105, 381, 369, 41, 38, 563, 488], [79, 411, 382, 46, 43, 588, 496],
    [62, 433, 389, 67, 51, 606, 504], [42, 469, 392, 129, 56, 617, 512],
    [12, 489, 408, 128, 76, 622, 522], [-21, 497, 403, 129, 97, 623, 530],
    [-51, 499, 395, 128, 128, 619, 536], [-96, 493, 396, 128, 129, 616, 537],
    [-147, 485, 392, 124, 124, 602, 527], [-205, 481, 390, 123, 123, 590, 510],
  ] as const) {
    left.push([-l, z, l - west, z === -205 ? -106 : 0, lh]);
    right.push([r, z, east - r, z === -205 ? -106 : 0, rh]);
  }
  edge.push(...left);
  for (let i = -5; i <= 4; i++) edge.push([83 * i, -205, i * 9, -106, 122 + 1.7 * noise(i)]);
  edge.push(...right.reverse());
  const cuts = full ? 7 : 1;
  const bands = full ? [[0, 0], [0.044, 0.13], [0.078, 0.44], [0.15, 0.46], [0.18, 0.75],
    [0.24, 0.77], [0.285, 0.985], [0.34, 1], [0.53, 1], [0.72, 0.99],
    [0.82, 0.83], [0.93, 0.45], [1, 0]] as const
    : [[0, 0], [0.31, 1], [0.72, 0.99], [1, 0]] as const;
  let previous: Vec3[] = [];
  for (let i = 0; i <= (edge.length - 1) * cuts; i++) {
    const j = Math.min(edge.length - 2, Math.floor(i / cuts));
    const a = edge[j]!;
    const b = edge[j + 1]!;
    const mix = (k: number) => a[k]! + (b[k]! - a[k]!) * (i / cuts - j);
    const row = bands.map(([f, h], k): Vec3 => {
      const t = f + (full && f > 0 && f < 1 ? 0.023 * (noise(i * 14 + k) - 0.5) : 0);
      const rough = full ? (noise(i * 18 + k) - 0.5) * (h > 0.9 ? 0.014 : 0.09) : 0;
      return [mix(0) + mix(2) * t, mix(4) * h * (1 + rough), mix(1) + mix(3) * t];
    });
    if (i > 0) {
      for (let k = 1; k < row.length; k++) {
        const flat = full ? k === 3 || k === 5 || (k >= 7 && k <= 10) : k === 2;
        const m = flat ? (full && (k === 10 || k === 5) ? reeds : grass)
          : full && k === 1 ? ledge : k === 12 || noise(i) < 0.31 ? basalt : rock;
        const shade = flat ? 0.83 + 0.17 * noise(i / 6 + k) : 0.67 + 0.31 * noise(i * 13 + k);
        out.tri(m, previous[k - 1]!, row[k - 1]!, row[k]!, shade);
        out.tri(m, previous[k - 1]!, row[k]!, previous[k]!, shade * 0.93);
      }
      if (full && mix(1) >= 79 && mix(1) < 316) {
        const path = (points: Vec3[], fraction: number): Vec3 => {
          const p = points[7]!;
          const q = points[8]!;
          return [p[0] + fraction * (q[0] - p[0]), p[1] + fraction * (q[1] - p[1]) + 0.25, p[2]];
        };
        for (const [f, g, material] of [[0.21, 0.79, road], [0.19, 0.21, rail], [0.79, 0.81, rail]] as const)
          out.quad(material, path(previous, f), path(row, f), path(row, g), path(previous, g));
      }
      if (full && mix(1) > 70 && mix(4) > 12 && noise(i) > 0.24) {
        for (let n = 0; n < 5; n++) {
          const [x, y, z] = row[n % 2 === 0 ? 5 : 7]!;
          const size = 2.1 + 4 * noise(i * 5 + n);
          const u = x - Math.sign(x) * n * 2;
          const v = z + 6 * noise(i + n) - 3;
          if (u > 0 && v > 157 && v < 183) continue;
          out.prism(n === 4 ? reeds : brush, [[u - size, v], [u - 1, v + size], [u + size, v + 2], [u + 1, v - size]],
            Math.max(0, y - 14), y + size * 0.81, { flare: 1.55, shade: 0.68 + 0.3 * noise(u) });
        }
      }
    }
    previous = row;
  }
  for (let i = 1; i < left.length && left[i - 1]![1] > -30; i++) {
    const point = (n: number, s: number): Vec3 => {
      const [x, z] = s < 0 ? left[n]! : right[right.length - n - 1]!;
      return [x + 0.4 * s, 0.08, z];
    };
    out.quad(river, point(i - 1, -1), point(i - 1, 1), point(i, 1), point(i, -1));
  }
  island(out, full);
}

function discharge(out: Builder, full: boolean): void {
  const x = 39.4;
  for (let layer = 0; layer < (full ? 3 : 1); layer++) {
    const strips = full ? 19 : 3;
    const steps = full ? 13 : 3;
    const at = (i: number, j: number): Vec3 => {
      const t = j / steps;
      const u = 2 * i / strips - 1;
      const wave = noise(i * 37 + j + layer * 28);
      return [x - 3 * t * t + u * (4 + t * t * (7.4 + layer)) + t * (wave - 0.5),
        0.18 + (24.8 - layer * 0.87 - u * u * 2) * (1 - t * t) + wave * t * (1 - t) * 3,
        83 + t * (46 - layer * 4 + wave * 2 - u * u * 6)];
    };
    for (let i = 0; i < strips; i++) {
      if (full && layer !== 1 && (i + layer * 3) % 5 === 0) continue;
      for (let j = 0; j < steps; j++)
        out.quad(layer === 1 || i % 4 === 0 ? wake : foam, at(i, j + 1), at(i + 1, j + 1),
          at(i + 1, j), at(i, j), 0.82 + 0.18 * noise(i * 13 + j));
    }
  }
  const patches = full ? 72 : 1;
  for (let i = 0; i < patches; i++) {
    const u = i === 0 ? x - 3 : x - 3 + 31 * (noise(i) - 0.5);
    const v = i === 0 ? 126 : 116 + 23 * noise(i + 6);
    const r = i === 0 ? 16 : 1 + 3.5 * noise(i + 2);
    const rim = (j: number): Vec3 => [u + r * Math.sin(j * tau / 9), 0.1, v + r * Math.cos(j * tau / 9)];
    for (let j = 0; j < 9; j++)
      out.tri(i % 4 === 0 ? wake : foam, [u, i === 0 ? 0.48 : 0.6 + noise(i) * 1.8, v], rim(j), rim(j + 1), 0.87 + 0.13 * noise(i + j));
  }
  if (!full) return;
  for (let i = 0; i < 37; i++) {
    const u = -287 + noise(i + 2) * 371;
    const v = 119 + noise(i + 9) * 111;
    const radius = 5 + noise(i - 8) * 14;
    for (let j = 0; j < 3; j++) {
      const angle = 2.1 * j + noise(i) * 4;
      const point = (n: number, outer: number): Vec3 => {
        const a = angle + n * 0.21;
        const r = radius * (0.73 + 0.12 * j + 0.05 * noise(i + n)) + outer * Math.sin(n * Math.PI / 8);
        return [u + r * Math.sin(a), 0.12 + 0.028 * j, v + 0.72 * r * Math.cos(a)];
      };
      const tint = j === 1 ? wake : silt;
      out.tri(tint, point(0, 0), point(1, 1.3), point(1, 0), 0.84);
      for (let n = 1; n < 7; n++)
        out.quad(tint, point(n, 0), point(n, 1.3), point(n + 1, 1.3), point(n + 1, 0),
          0.81 + 0.17 * noise(n + i));
      out.tri(tint, point(7, 0), point(7, 1.3), point(8, 0), 0.84);
    }
  }
  for (let i = 0; i < 210; i++) {
    const u = -342 + noise(i) * 468;
    const v = 103 + noise(2 * i + 7) * 116;
    const r = 1.5 + 7 * noise(i - 11);
    out.tri(wake, [u - r, 0.105, v], [u, 0.15, v + 0.3 + noise(u)], [u + r, 0.105, v - 0.5], 0.64 + 0.33 * noise(v));
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  valley(out, full);
  barrage(out, full);
  powerhouse(out, full);
  discharge(out, full);
  return out.done();
}

export const itaipuDam: Landmark = {
  id: "itaipu-dam",
  name: { en: "Itaipu Dam", ja: "イタイプダム" },
  place: { en: "Brazil and Paraguay", ja: "ブラジルとパラグアイ" },
  year: 1984,
  status: "real",
  height,
  heights: { architectural: 196 },
  heightSource: {
    en: "English Wikipedia gives 196 m from the foundation. The height above the river is estimated from photographs.",
    ja: "ウィキペディア英語版によると、土台からの高さは196mです。川面からの高さは写真から推定しました。",
  },
  at: { lon: -54.588, lat: -25.408 },
  turn: 185,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Jonas de Carvalho (CC BY-SA 2.0), International Hydropower Association (CC BY 2.0), Leandro Neumann Ciuffo (CC BY 2.0), LEONARDO DASILVA (CC BY 3.0), Paulo Guereta (CC BY 2.0), bergie (CC BY-SA 2.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのJonas de Carvalho（CC BY-SA 2.0）、International Hydropower Association（CC BY 2.0）、Leandro Neumann Ciuffo（CC BY 2.0）、LEONARDO DASILVA（CC BY 3.0）、Paulo Guereta（CC BY 2.0）、bergie（CC BY-SA 2.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "We traced the bend in the dam, the concrete ribs, the twenty white pipes and the powerhouse from the photographs, and estimated the height above the river.",
      ja: "写真を見て、ダムの曲がり方、コンクリートの支え、白い管20本と発電所の形をなぞり、川面からの高さを推定しました。",
    },
  },
  tags: ["dam", "hydroelectric", "brazil", "paraguay"],
  setting: { surroundings: "grass", light: "flood", lamp: "#fffdf5" },
  build,
};
