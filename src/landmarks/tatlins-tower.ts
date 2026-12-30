import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

const oxide = "tatlinsTowerOxide";
const flange = "tatlinsTowerFlange";
const iron = "tatlinsTowerIron";
const plate = "tatlinsTowerPlate";
const steel = "tatlinsTowerSteel";
const nickel = "tatlinsTowerNickel";
const glass = "tatlinsTowerGlass";
const sky = "tatlinsTowerSkyGlass";
const smoke = "tatlinsTowerSmokeGlass";
const stone = "tatlinsTowerStone";
const pi = Math.PI;
const signs = [-1, 1];

function between(a: Vec3, b: Vec3, t: number): Vec3 {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function radial(x: number, y: number, z: number, r: number, a: number): Vec3 {
  return [x + r * Math.sin(a), y, z + r * Math.cos(a)];
}

function shoe(out: Builder, x: number, z: number, r: number, full: boolean): void {
  out.box(stone, [x - r, 0, z - r], [x + r, 2.8, z + r]);
  if (!full) return;
  out.box(steel, [x - r * 0.85, 2.8, z - r * 0.85], [x + r * 0.85, 3.2, z + r * 0.85]);
  for (const i of signs) for (const j of signs) {
    const u = x + i * r * 0.71;
    const v = z + j * r * 0.71;
    out.stick(iron, [u, 3.2, v], [u, 3.65, v], 0.56);
    out.stick(nickel, [u, 3.65, v], [u, 3.86, v], 0.29);
  }
}

// The low circular screen encloses a second ring of raking supports.
const spring = 62;
function base(out: Builder, full: boolean): void {
  const n = full ? 96 : 16;
  const point = (i: number, y: number, r = 154) => radial(0, y, 0, r, 2 * pi * i / n);
  const hoop = (material: MaterialName, r: number, y: number, w: number, h: number) => {
    out.turned(material, [[r - w, y - h], [r + w, y - h], [r + w, y + h],
      [r - w, y + h], [r - w, y - h]], 0, 0, n);
  };
  hoop(oxide, 154, spring, 1.6, 3.3);
  hoop(iron, 154, 10, 1, 1.45);
  hoop(plate, 86, spring, 2.2, 2);
  if (full) {
    hoop(flange, 154, 65.2, 2.1, 0.42);
    hoop(iron, 154, 59, 2, 0.52);
    hoop(steel, 154, 1, 0.5, 0.7);
    hoop(iron, 124, spring, 1.8, 1.6);
    for (let j = 1; j < 14; j++) {
      const y = 1 + j * 4.3;
      for (let i = 0; i < n; i++) out.stick(steel, point(i, y), point(i + 1, y), 0.19);
    }
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 5; k++) {
        const at = (y: number) => between(point(i, y), point(i + 1, y), k / 5);
        out.stick(steel, at(1), at(59), k ? 0.24 : 0.46);
      }
      if (i % 4 === 0) {
        out.stick(plate, point(i, spring, 86), point(i, spring), 2.6, 3.1);
        out.stick(iron, point(i, spring, 124), point(i + 4, spring, 86), 1.8);
      }
    }
  }
  const bays = full ? 16 : 8;
  for (let i = 0; i < bays; i++) {
    const k = n * i / bays;
    const p = point(k, 2.7, 100);
    const q = point(k, spring, 86);
    out.beam(plate, point(k, 0), point(k, spring), 2.5, 2.1);
    out.beam(oxide, p, point(k + n / bays, spring, 86), 4.1);
    shoe(out, p[0], p[2], 4.7, full);
    if (!full) continue;
    out.stick(iron, p, q, 3.6);
    out.stick(plate, p, point(k, spring, 124), 4.2);
    out.stick(iron, p, point(k + n / bays, 2.7, 100), 2.5);
    out.stick(steel, point(k, 0.9, 151), point(k, 0.9, 155), 3.6, 1.8);
  }
}

// Four arches meet at the corners of a square turned across the foot of the spiral.
const rotation = -0.45;
const span = 95;
function rise(side: number): number {
  return side === 0 ? 127 : 138;
}

function arch(side: number, t: number, depth = 0, lift = 0): Vec3 {
  const a = rotation + side * pi / 2;
  const u = -span * Math.cos(pi * t);
  return [u * Math.cos(a) + (span + depth) * Math.sin(a), 2.7 + rise(side) * Math.sin(pi * t) + lift,
    (span + depth) * Math.cos(a) - u * Math.sin(a)];
}

function arches(out: Builder, full: boolean): void {
  const steps = full ? 40 : 9;
  for (let side = 0; side < 4; side++) {
    const foot = arch(side, 0);
    shoe(out, foot[0], foot[2], 7, full);
    const a = rotation + side * pi / 2;
    const normal: Vec3 = [Math.sin(a), 0, Math.cos(a)];
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      const u = (i + 1) / steps;
      out.beam(oxide, arch(side, t), arch(side, u), 5.4, full ? 1.25 : 4, normal);
      if (!full) continue;
      for (const s of signs) {
        out.stick(flange, arch(side, t, s * 1.9), arch(side, u, s * 1.9), 5.9, 0.55, normal);
      }
      out.stick(plate, arch(side, t, -1.9), arch(side, t, 1.9), 1.1, 1.1);
      if (i % 4 === 0) {
        for (const s of signs) {
          out.stick(iron, arch(side, t, s * 2.1), arch(side, t, s * 2.45), 3.5, 3.5);
        }
      }
    }
    const start = Math.asin((spring - 2.7) / rise(side)) / pi;
    const left = arch(side, start);
    const right = arch(side, 1 - start);
    out.beam(iron, left, right, 2.7, 3.6);
    if (full) {
      for (const t of [0.21, 0.79]) {
        const p = arch(side, t);
        out.stick(plate, [p[0], left[1], p[2]], p, 1.5);
      }
      for (const t of [0, 1]) {
        out.stick(oxide, arch(side, t), t ? left : right, 3.8);
        out.stick(plate, arch(side, t), arch(side, t ? start : 1 - start, -3.6), 2.4);
      }
    }
  }
}

// The two chords of each leaning truss draw together above the last crossbar.
function chord(y: number, edge: number, face: number): Vec3 {
  const t = y / 355;
  return [124 - 140 * t + edge * (18 - 17 * t), y, 37 - 71 * t + face * (18 - 16 * t)];
}

function spine(out: Builder, full: boolean): void {
  const joints = [3, spring, 113, 161, 205, 246, 281, 312, 336, 355];
  for (const face of signs) {
    for (const edge of signs) {
      const p = chord(3, edge, face);
      shoe(out, p[0], p[2], 6, full);
      if (!full) out.beam(oxide, chord(2.7, edge, face), chord(355, edge, face), 5.6, 5.6);
    }
    for (let i = 1; i < joints.length; i++) {
      const y = joints[i - 1]!;
      const h = joints[i]!;
      const w = 8.3 - y * 0.017;
      const hand = face;
      const l = chord(y, -1, face);
      const r = chord(y, 1, face);
      out.beam(oxide, l, r, w * 0.54, w * 0.7);
      out.beam(plate, chord(y, hand, face), chord(h, -hand, face), w * 0.48, w * 0.58);
      if (face === 1) {
        out.beam(iron, r, chord(y, 1, -1), w * 0.5);
        out.beam(iron, chord(y, 1, hand), chord(h, 1, -hand), w * 0.39);
      }
      if (!full) continue;
      for (const edge of signs) {
        const p = chord(y, edge, face);
        const q = chord(h, edge, face);
        out.stick(oxide, p, q, w, w * 0.62, [0, 0, 1]);
        for (const s of signs) {
          const dz = s * w * 0.32;
          out.stick(flange, [p[0], y, p[2] + dz], [q[0], h, q[2] + dz], w * 1.12, 0.56, [0, 0, 1]);
        }
        const z = p[2] + face * w * 0.38;
        const cap = chord(y + w, edge, face);
        out.stick(plate, [p[0], y, z], [cap[0], y + w, cap[2] + face * w * 0.38], w * 1.23, 0.46, [0, 0, 1]);
        for (const s of signs) for (let k = 1; k <= 3; k++) {
          const v = y + k * w * 0.25;
          const joint = chord(v, edge, face);
          const x = joint[0] + w * s * 0.39;
          const d = joint[2] + face * w * 0.36;
          out.stick(iron, [x, v, d], [x, v, d + face * 0.42], 0.4);
        }
        if (face === 1) {
          if (edge === -1) {
            out.stick(iron, p, chord(y, edge, -1), w * 0.45);
            out.stick(iron, chord(y, edge, -hand), chord(h, edge, hand), w * 0.28);
          }
          for (const k of [0.24, 0.76]) {
            out.stick(steel, between(p, chord(y, edge, -1), k), between(q, chord(h, edge, -1), k), 0.66);
          }
        }
      }
    }
  }
}

// Half-turns measured at the left and right edges, with the far arc falling back between them.
const levels = [66, 237, 184, 296, 259, 333, 315, 361];
const radii = [143, 87, 86, 58, 50, 37, 27, 23];
const centres = [-3, -22, -18, -21, -23, -24, -26, -25];
function trace(values: number[], t: number, rise: boolean): number {
  const i = Math.min(6, Math.floor(t));
  const f = t - i;
  const a = values[i]!;
  const b = values[i + 1]!;
  const m = i === 0 ? b - a : (b - values[i - 1]!) / 2;
  const n = i === 6 ? (rise ? 11 : b - a) : (values[i + 2]! - a) / 2;
  const curve = a + (b - a) * f * f * (3 - 2 * f) + f * (1 - f) * (m * (1 - f) - n * f);
  return rise ? curve * 0.38 + (a + (b - a) * (0.5 - 0.5 * Math.cos(pi * f))) * 0.62 : curve;
}

function rail(t: number, inset = 0, lift = 0): Vec3 {
  const y = trace(levels, t, true);
  return radial(trace(centres, t, false), y + lift, -0.099 * y, trace(radii, t, false) - inset, pi * (t - 0.5));
}

function band(out: Builder, full: boolean, inner: boolean): void {
  const steps = full ? 280 : 63;
  const section = (t: number, side: number, top: number, lip: number): Vec3 => {
    const width = 1 - t * 0.104;
    const offset = inner ? 13 * width : 0;
    const half = width * (inner ? 2.55 : 4.65);
    const depth = width * (full && !lip ? 0.67 : 1.64);
    return rail(t, offset - side * depth, half * (lip ? lip + top * 0.115 : top));
  };
  for (const lip of full ? [0, -1, 1] : [0]) {
    const material = lip ? flange : inner ? iron : oxide;
    const corners = (t: number) => [
      section(t, 1, -1, lip), section(t, 1, 1, lip), section(t, -1, 1, lip), section(t, -1, -1, lip),
    ] as const;
    let prev = corners(0);
    out.quad(material, prev[0], prev[1], prev[2], prev[3]);
    for (let i = 1; i <= steps; i++) {
      const next = corners(7 * i / steps);
      const tone = full ? 0.96 + 0.04 * Math.cos(Math.floor(i / 4) * 17) : 1;
      for (let j = 0; j < 4; j++) {
        const k = (j + 1) % 4;
        out.quad(material, prev[j]!, next[j]!, next[k]!, prev[k]!, tone * (j === 3 ? 0.66 : 1));
      }
      prev = next;
    }
    out.quad(material, prev[3], prev[2], prev[1], prev[0]);
  }
}

type Bearing = readonly [x: number, y: number, z: number, radius: number];
const lower: Bearing = [-14, 172, -12, 63];
const middle: Bearing = [-33, 260, -27, 35];
const upper: Bearing = [-32, 322, -32, 21];

function bearing(out: Builder, full: boolean, [x, y, z, radius]: Bearing): void {
  const n = full ? 48 : 8;
  for (let i = 0; i < n; i++) {
    const a = 2 * pi * i / n;
    const b = 2 * pi * (i + 1) / n;
    const p = radial(x, y, z, radius, a);
    const q = radial(x, y, z, radius, b);
    out.beam(iron, p, q, 2.5, 3.4);
    if (!full) {
      if (i % 2 === 0) out.beam(steel, p, [x, y, z], 2);
      continue;
    }
    for (const s of signs) {
      out.stick(flange, radial(x, y + s * 1.6, z, radius, a), radial(x, y + s * 1.6, z, radius, b), 3.2, 0.36);
    }
    const inner = radial(x, y, z, radius - 6, a);
    out.stick(steel, inner, radial(x, y, z, radius - 6, b), 1.6, 2.4);
    out.stick(plate, p, i % 4 ? inner : [x, y, z], 1.3, 2.1);
    out.stick(nickel, inner, radial(x, y + 2, z, radius - 6, a), 0.85);
  }
  if (full) out.turned(steel, [[0, y - 4], [8, y - 4], [9, y - 2], [9, y + 3], [0, y + 3]], x, z, 32);
  else out.box(steel, [x - 7, y - 4, z - 7], [x + 7, y + 3, z + 7]);
}

function lattice(out: Builder, full: boolean): void {
  const count = full ? 16 : 6;
  for (let i = 0; i <= count * 7; i++) {
    const t = i / count;
    const a = pi * (t - 0.5);
    const scale = 1 - 0.104 * t;
    const p = rail(t);
    const q = rail(t, 13 * scale);
    const width = (full ? 3.95 : 4.3) * scale;
    if (full) {
      out.stick(plate, p, q, width * 0.72, width);
      const half = 4.65 * scale;
      out.stick(plate, rail(t, -0.89 * scale, -half), rail(t, -0.89 * scale, half), 1.25 * scale, 0.69 * scale,
        [Math.sin(a), 0, Math.cos(a)]);
      for (const s of signs) for (const h of [-0.65, 0, 0.65]) {
        const u = Math.max(0, Math.min(7, t + s * 0.001));
        out.stick(iron, rail(u, -0.7 * scale, half * h), rail(u, -1.57 * scale, half * h), 0.3 * scale);
      }
    }
    if (!i) {
      out.stick(plate, [-154, spring, 0], [-124, spring, 0], 6, 5);
      out.stick(oxide, [-146, 2.7, 0], p, 4.6);
      shoe(out, -146, 0, 5, full);
      continue;
    }
    let foot: Vec3;
    let inside: Vec3;
    if (t > 2) {
      const [x, y, z, r] = t > 6 && p[1] > 329 ? upper : t > 4 && p[1] > 269 ? middle : lower;
      foot = radial(x, y, z, r, a);
      inside = radial(x, y, z, r - Math.min(15, r * 0.32), a);
      if (full) out.stick(plate, foot, inside, 1.6);
    } else {
      const r = 86 + 60 * Math.max(0, 1 - t * 1.5);
      foot = radial(0, spring, 0, r, a);
      inside = radial(0, spring, 0, Math.min(r - 14, 72), a);
      if (full) out.stick(iron, inside, radial(0, spring, 0, 154, a), 2.5, 2.6);
    }
    const normal: Vec3 = [Math.sin(a), 0, Math.cos(a)];
    out.beam(oxide, foot, p, width, width * 0.83, normal);
    if (!full) continue;
    const head = rail(t, 28 * scale);
    out.stick(plate, q, head, width * 0.63, width * 0.72);
    out.stick(iron, inside, head, width * 0.68, width * 0.74, normal);
    const rungs = Math.ceil((p[1] - foot[1]) / (16 * scale + 2));
    for (let k = 1; k < rungs; k++) {
      const f = k / rungs;
      const v = between(foot, p, f);
      const w = between(inside, head, f);
      out.stick(plate, v, w, width * 0.46, width * 0.55);
      if (i % 4 === 0) out.stick(iron, v, between(inside, head, (k + 1) / rungs), width * 0.24);
    }
    if (i % 3 === 0) out.tube(steel, inside, rail(t - 1 / count, 13 * scale), 0.49 * scale);
  }
}

function walk(out: Builder): void {
  for (let i = 0; i < 280; i++) {
    const t = i / 40;
    const u = (i + 1) / 40;
    const p = (v: number, d: number, h: number) => rail(v, d * (1 - 0.104 * v), 2 * (1 - 0.104 * v) + h);
    out.quad(steel, p(t, 0, 0), p(u, 0, 0), p(u, 13, 0), p(t, 13, 0), 0.77 + 0.08 * (i % 2));
    out.quad(iron, p(t, 13, -0.34), p(u, 13, -0.34), p(u, 0, -0.34), p(t, 0, -0.34), 0.64);
    out.stick(plate, p(t, 0, -0.56), p(t, 13, -0.56), 0.54, 0.83);
    for (const d of [2, 11]) {
      out.tube(nickel, p(t, d, 1.38), p(u, d, 1.38), 0.16);
      out.stick(steel, p(t, d, 0), p(t, d, 1.38), 0.19);
    }
  }
}

function glazing(i: number, j: number): MaterialName {
  const f = Math.sin(31 * i + j * 17.4) + Math.cos(i * 0.39 + j * 0.7);
  return f < -1.41 ? smoke : f > 1.34 ? sky : glass;
}

function assembly(out: Builder, full: boolean): void {
  const [x, top, z] = lower;
  const bottom = top - 104;
  const n = full ? 24 : 1;
  if (full) out.turned(iron, [[0, 0], [10, 0], [10, 52], [18, 61], [44, 65], [44, bottom], [0, bottom]], x, z, 48);
  else out.turned(iron, [[10, 0], [10, 55], [44, 65], [44, bottom], [0, bottom]], x, z, 8);
  if (full) out.turned(steel, [[0, bottom], [5, bottom], [5, top]], x, z, 24);
  for (let face = 0; face < 4; face++) {
    const a = face * pi / 2 - 0.16;
    const wall = (i: number, j: number, d = 0): Vec3 => {
      const u = 100 * (i / n - 0.5);
      return [x + u * Math.cos(a) + (50 + d) * Math.sin(a), bottom + 100 * j / n,
        z - u * Math.sin(a) + (50 + d) * Math.cos(a)];
    };
    out.beam(iron, wall(0, 0), wall(0, n), 1.55);
    out.beam(plate, wall(0, 0), wall(n, 0), 1.7, 2.3);
    out.beam(plate, wall(0, n), wall(n, n), 1.7, 2.3);
    const b = radial(x, 2.7, z, 32, a + pi / 4);
    shoe(out, b[0], b[2], 5, full);
    out.beam(iron, b, radial(x, 66, z, 32, a + pi / 4), 5);
    out.beam(iron, [x, top, z], wall(0, n), 2.2);
    out.beam(iron, [x, bottom, z], wall(0, 0), 2.2);
    for (let i = 0; i < n; i++) {
      if (full) {
        out.stick(i % 4 ? nickel : steel, wall(i, 0, 0.12), wall(i, n, 0.12), i % 4 ? 0.19 : 0.55, 0.4);
        out.stick(steel, wall(0, i, 0.1), wall(n, i, 0.1), 0.44, i % 4 ? 0.18 : 0.45);
        if (i % 3 === 0) {
          out.stick(steel, wall(i, n), [x, top - 2, z], 0.77);
          out.stick(steel, wall(i, 0), [x, bottom, z], 0.94);
        }
      }
      for (let j = 0; j < n; j++) {
        const fraction = !full || !i || i === n - 1 || !j || j === n - 1 ? 1 : j % 4 ? 0.09 : 0.24;
        out.pane(full ? glazing(i + face, j) : glass, wall(i, j),
          [100 / n * Math.cos(a), 0, -100 / n * Math.sin(a)], [0, 100 * fraction / n, 0], 0.79 + 0.21 * j / n);
      }
    }
    if (!full) continue;
    for (const s of signs) {
      out.stick(steel, radial(x, 10, z, 9, a), radial(x, 66, z, 42, a + s * 0.55), 2.2);
      out.stick(iron, radial(x, 66, z, 41, a), wall(s < 0 ? 0 : n, 0), 2.5);
      out.tube(nickel, wall(s < 0 ? 0 : n, 0), wall(s < 0 ? n : 0, n), 0.46);
    }
    for (let j = 1; j < 10; j++) {
      const y = j * 4;
      out.stick(nickel, radial(x, y, z, 31, a + pi / 4), radial(x, y, z, 33, a + pi / 4), 0.8, 0.5);
    }
  }
}

function pyramid(out: Builder, full: boolean): void {
  const apex: Vec3 = [-41, 258, -28];
  const n = full ? 20 : 1;
  out.box(steel, [-52, 174, -50], [20, 176, 22]);
  for (let face = 0; face < 4; face++) {
    const a = face * pi / 2 - pi / 4;
    const left = radial(-16, 176, -14, 36 * Math.SQRT2, a);
    const right = radial(-16, 176, -14, 36 * Math.SQRT2, a + pi / 2);
    const point = (i: number, j: number) => between(between(left, right, i / n), apex, j / n);
    out.beam(plate, left, apex, 1.6);
    out.beam(iron, left, right, 1.9);
    for (let i = 0; i < n; i++) {
      if (full) {
        out.stick(steel, point(0, i), point(n, i), 0.44, i % 4 ? 0.24 : 0.6);
        if (i > 0) out.stick(nickel, point(i, 0), point(i, i % 2 ? 15 : 19), 0.29);
      }
      for (let j = 0; j < n - 1; j++) {
        const h = j + (!j || i === 0 || i === n - 1 ? 1 : j % 4 ? 0.13 : 0.34);
        out.quad(glazing(i, j + face), point(i, j), point(i + 1, j), point(i + 1, h), point(i, h), 0.94);
      }
      out.tri(full ? sky : glass, point(i, n - 1), point(i + 1, n - 1), apex);
    }
  }
}

function lantern(out: Builder, full: boolean): void {
  const n = full ? 36 : 8;
  const rows = full ? 14 : 1;
  const [x, yTop, z] = upper;
  const floor = middle[1] + 3;
  const ceiling = yTop - 4;
  const point = (i: number, y: number, r = 18) => radial(x, y, z, r, 2 * pi * i / n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < rows; j++) {
      const y = floor + (ceiling - floor) * j / rows;
      const fraction = !full || !j || j === rows - 1 || i % 9 === 0 ? 1 : 0.24;
      const h = y + fraction * (ceiling - floor) / rows;
      out.quad(full ? glazing(i, j) : glass, point(i, y), point(i + 1, y), point(i + 1, h), point(i, h));
      if (full) out.stick(steel, point(i, y), point(i + 1, y), 0.54, j % 4 ? 0.23 : 0.69);
    }
    if (full) out.stick(i % 3 ? nickel : iron, point(i, floor), point(i, ceiling), i % 3 ? 0.28 : 0.84);
    if (full) {
      for (const h of [floor, ceiling]) out.beam(plate, point(i, h), point(i + 1, h), 1.65, 2.2);
    }
    if (full && i % 3 === 0) {
      for (let j = 0; j < 8; j++) {
        const rib = (k: number) => point(i, 325 + 15 * Math.sin(pi * k / 16), 15.2 * Math.cos(pi * k / 16));
        out.stick(nickel, rib(j), rib(j + 1), 0.44);
      }
    }
  }
  if (full) {
    out.turned(steel, [[0, floor], [18, floor], [18, floor + 0.6]], x, z, n);
    out.turned(steel, [[18, ceiling - 0.6], [18, ceiling], [0, ceiling]], x, z, n);
  } else {
    out.turned(plate, [[0, floor - 2], [18, floor - 2], [18, floor]], x, z, n);
    out.turned(plate, [[18, ceiling], [18, ceiling + 2], [0, ceiling + 2]], x, z, n);
  }
  const steps = full ? 12 : 3;
  const roof: [number, number][] = [[0, 324], [15, 324]];
  for (let i = 0; i <= steps; i++) {
    const a = pi * i / (2 * steps);
    roof.push([15 * Math.cos(a), 325 + 15 * Math.sin(a)]);
  }
  out.turned(glass, roof, x, z, n);
}

function crown(out: Builder, full: boolean): void {
  const n = full ? 32 : 8;
  const rim = (i: number): Vec3 => {
    const a = 2 * pi * i / n;
    return radial(-34, 353 + 4 * Math.sin(a) - 10 * Math.cos(a), -36, 19, a);
  };
  for (let i = 0; i < n; i++) {
    out.beam(plate, rim(i), rim(i + 1), full ? 0.96 : 1.8);
    if (i % 2 === 0) {
      const a = 2 * pi * i / n;
      const foot = radial(upper[0], upper[1], upper[2], upper[3], a);
      out.beam(iron, foot, rim(i), full ? 0.94 : 1.9);
      if (full && i % 4 === 0) out.tube(steel, foot, rim(i + 6), 0.36);
    }
  }
  out.stick(plate, rail(7), chord(355, 1, 1), 2.45);
  out.stick(plate, rail(7), rim(n / 4), 1.9);
  out.stick(steel, [-32, 338, -32], [-32, 367, -32], 1.25);
  out.stick(plate, chord(355, -1, -1), chord(355, 1, 1), 2.2);
  out.stick(steel, [-16, 355, -34], [-16, 386, -34], full ? 0.58 : 1.2);
  const fold: Vec3[] = [[-16, 385, -34], [-14, 381, -33], [-12.5, 377, -34.5], [-10, 373, -34]];
  for (let i = 1; i < fold.length; i++) {
    const p = fold[i - 1]!;
    const q = fold[i]!;
    const a: Vec3 = [p[0], p[1] - 6 + i, p[2]];
    const b: Vec3 = [q[0], q[1] - 5 + i, q[2]];
    out.quad(flange, a, b, q, p);
    out.quad(oxide, p, q, b, a);
  }
  const [x, y, z] = rail(5);
  out.stick(iron, [x, y, z], [x, 400, z], full ? 1.25 : 2.2);
  out.stick(plate, [x, y, z], chord(y, 1, 1), 2.2);
  if (!full) return;
  for (let i = 0; i < 6; i++) {
    const h = y + 11 * i;
    out.stick(steel, [x, h, z], [x, h + 0.8, z], 1.76);
  }
  for (const face of signs) out.tube(steel, [x, 376, z], chord(303, 1, face), 0.24);
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  base(out, full);
  arches(out, full);
  spine(out, full);
  band(out, full, false);
  if (full) band(out, full, true);
  lattice(out, full);
  if (full) walk(out);
  assembly(out, full);
  pyramid(out, full);
  lantern(out, full);
  for (const ring of [lower, middle, upper]) bearing(out, full, ring);
  crown(out, full);
  return out.done();
}

export const tatlinsTower: Landmark = {
  id: "tatlins-tower",
  name: { en: "Tatlin's Tower", ja: "タトリンの塔" },
  place: { en: "Saint Petersburg, Russia", ja: "ロシア・サンクトペテルブルク" },
  year: 0,
  status: "cancelled",
  statusNote: {
    en: "Tatlin’s 1919–20 design was never built, but replicas can be seen in Stockholm, Moscow and Paris.",
    ja: "タトリンが1919年から1920年にかけて考えた塔は建てられませんでしたが、今もストックホルム、モスクワ、パリで模型を見ることができます。",
  },
  height: 400,
  heights: { architectural: 400 },
  heightSource: { en: "English Wikipedia: 400 m", ja: "ウィキペディア英語版：400m" },
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by an unknown photographer (Public domain), TobyJ (CC BY-SA 3.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズの撮影者不明の写真（パブリックドメイン）、TobyJ（CC BY-SA 3.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "We followed the arches, red spiral and leaning frame in the photographs and the outlines of the glass rooms in the exhibition drawing.",
      ja: "写真から足元のアーチ、赤いらせん、傾いた骨組みを、展覧会の絵からガラスの部屋の形をなぞりました。",
    },
  },
  tags: ["monument", "constructivism", "spiral", "russia"],
  setting: { surroundings: "plaza", light: "lattice", lamp: "#ffbf87" },
  build,
};
