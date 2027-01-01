import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh } from "../mesh.ts";
import { archWall } from "../parts/arch.ts";
import type { Detail, Landmark } from "../types.ts";
import { add, scale, sub, unit, type Vec3 } from "../vec.ts";

const steel = "sydneyHarbourBridgeSteel";
const edge = "sydneyHarbourBridgeEdge";
const web = "sydneyHarbourBridgeWeb";
const granite = "sydneyHarbourBridgeGranite";
const dress = "sydneyHarbourBridgeDress";
const joint = "sydneyHarbourBridgeJoint";
const recess = "sydneyHarbourBridgeRecess";
const road = "sydneyHarbourBridgeRoad";
const rail = "sydneyHarbourBridgeRail";
const light = "sydneyHarbourBridgeLight";
const signs = [-1, 1];
const halfTrack = 14.2;
// The shore ledge under the arch bearings is about 4 m above mean sea level.
const ground = 4;
const summit = 134;
const height = summit - ground;

// From the crown towards either shore, at the pins of the fourteen panels.
const upper = [131.45, 131.05, 129.82, 127.85, 125.1, 121.65, 117.5, 112.7, 107.25, 101.2, 94.55, 87.4, 79.8, 71.95, 64];
const lower = [113.45, 112.9, 111.25, 108.52, 104.7, 99.8, 93.82, 86.75, 78.6, 69.38, 59.1, 47.7, 35.2, 21.65, 7];

function grade(x: number): number {
  const t = Math.abs(x);
  return 57.5 - ground - 0.007 * t - 0.012 * Math.max(0, t - 90) - 0.009 * Math.max(0, t - 180);
}

function node(i: number, top: boolean, side: number): Vec3 {
  return [18 * i, (top ? upper : lower)[Math.abs(i)]! - ground, side * halfTrack];
}

function strip(out: Builder, a: Vec3, b: Vec3, width: number): void {
  const run = sub(b, a);
  const across = scale(unit([-run[1], run[0], 0]), width);
  for (const s of signs) {
    const v = scale(across, s);
    out.pane(steel, sub(a, scale(v, 0.5)), run, v);
  }
}

// The climbing stairs sit between two handrails on the broad top cover plate.
function stair(out: Builder, a: Vec3, run: Vec3): void {
  const p = (t: number, h: number, z: number): Vec3 => add(add(a, scale(run, t)), [0, 1.35 + h, z]);
  const n = 36;
  for (let i = 0; i < n; i++) {
    const t = i / n, u = (i + 1) / n;
    const dy = run[1] / n;
    const h = 0.06 + Math.max(0, dy);
    out.pane(edge, p(t, h, 0.52), [0.5, 0, 0], [0, 0, -1.04]);
    const at = dy < 0 ? u : t;
    out.pane(steel, p(at, 0.06 - Math.min(0, dy), -0.52), [0, 0, 1.04], [0, dy, 0]);
    for (const s of signs) {
      out.pane(web, p(t + 0.01, 0.022, s * 1.26 + 0.045), scale(run, 0.005), [0, 0, -0.09]);
    }
  }
  for (const s of signs) {
    const z = s * 0.59;
    out.stick(edge, p(0, 0.1, z), p(1, 0.1, z), 0.12, 0.31);
    out.stick(rail, p(0, 1.16, z), p(1, 1.16, z), 0.08);
    for (let j = 0; j < 4; j++) {
      const foot = p(j / 4, 0, z);
      const cap = foot[0] === 0 ? height : foot[1] + 1.16;
      out.stick(edge, foot, [foot[0], cap, foot[2]], 0.088);
    }
    if (a[0] + run[0] === 252) out.stick(edge, p(1, 0, z), p(1, 1.16, z), 0.088);
  }
}

function chord(out: Builder, a: Vec3, b: Vec3, top: boolean, full: boolean): void {
  const run = sub(b, a);
  const h = top ? 1.35 : 1.6;
  const radius = full ? h : top ? summit - upper[0]! : 2;
  const low = top && !full ? 1.35 : radius;
  const p = (y: number, z: number): Vec3 => add(a, [0, y, z]);
  if (!full) {
    if (a[0] === -252) out.pane(steel, p(-low, -1.6), [0, 0, 3.2], [0, radius + low, 0]);
    if (b[0] === 252) out.pane(steel, add(b, [0, -low, -1.6]), [0, radius + low, 0], [0, 0, 3.2]);
    for (const s of signs) {
      out.pane(steel, p(s > 0 ? -low : radius, s * 1.6), run, [0, s * (radius + low), 0]);
      out.pane(steel, p(s > 0 ? radius : -low, s * 1.6), run, [0, 0, -s * 3.2]);
    }
    return;
  }
  out.block(steel, p(-h, -1.51), run, [0, h * 2, 0], [0, 0, 3.02]);
  for (const s of signs) {
    for (const y of [-h, h - 0.16]) out.block(edge, p(y, s * 1.46), run, [0, 0.16, 0], [0, 0, s * 0.21], 0.88);
  }
  if (top) stair(out, a, run);
}

// Two face plates, with open diagonal lacing along both edges of the member.
function member(out: Builder, a: Vec3, b: Vec3, width: number, full: boolean): void {
  if (!full) {
    strip(out, a, b, width + 0.35);
    return;
  }
  const run = sub(b, a);
  const across = unit([run[1], -run[0], 0]);
  const p = (t: number, w: number, z: number): Vec3 => add(add(add(a, scale(run, t)), scale(across, w)), [0, 0, z]);
  const count = Math.ceil(Math.hypot(...run) / 3.25);
  for (const s of signs) {
    out.stick(steel, p(0, 0, s * 1.08), p(1, 0, s * 1.08), width, 0.19, [0, 0, 1]);
    const w = s * (width / 2 - 0.1);
    for (let j = 0; j < count; j++) {
      const z = j % 2 === 0 ? 1.06 : -1.06;
      out.stick(web, p(j / count, w, z), p((j + 1) / count, w, -z), 0.22, 0.17, across);
    }
    const end = s < 0 ? 0 : 1;
    const near = end - s * 2.45 / Math.hypot(...run);
    out.stick(steel, p(end, 0, 0), p(near, 0, 0), width + 0.22, 2.44, [0, 0, 1], 0.91);
  }
}

function jointPlate(out: Builder, p: Vec3, top: boolean): void {
  const s = top ? -1 : 1;
  for (const f of signs) {
    const point = (u: number, h: number, depth = 1.54): Vec3 => add(p, [f * u, s * h, f * depth]);
    const a = point(-2.32, 0), b = point(2.32, 0), c = point(1.05, 2.7), d = point(-1.05, 2.7);
    if (top) out.quad(edge, b, a, d, c, 0.81);
    else out.quad(edge, a, b, c, d, 0.81);
    for (const k of signs) for (let j = 0; j < 4; j++) {
      const v = 0.3 + j * 0.61;
      out.pane(web, point(k * (1.97 - 0.45 * v) - 0.07, v, 1.56), [0.14 * f, 0, 0], [0, 0.14, 0]);
    }
  }
}

function bracing(out: Builder, i: number, top: boolean, full: boolean): void {
  const clear = (k: number): boolean => top || Math.abs(k) <= 9 || Math.abs(k) >= 12;
  if (!clear(i)) return;
  const a = node(i, top, -1), b = node(i, top, 1);
  if (!full) {
    if (i % 2 === 0) out.beam(web, a, b, 0.95, 1.15);
    return;
  }
  const p = (t: number, h: number): Vec3 => [a[0], a[1] + h, a[2] + t * 2 * halfTrack];
  for (const s of signs) {
    out.stick(steel, p(0, s * 0.76), p(1, s * 0.76), 0.86, 0.24);
    if (i < 14 && clear(i + 1)) {
      const u = node(i, top, s), v = node(i + 1, top, -s);
      out.stick(web, add(u, [0, s * 0.22, 0]), add(v, [0, s * 0.22, 0]), 0.67, 0.46);
    }
  }
  for (let j = 0; j < 8; j++) {
    const h = j % 2 ? -0.76 : 0.76;
    out.stick(steel, p(j / 8, h), p((j + 1) / 8, -h), 0.25, 0.27);
  }
}

function hanger(out: Builder, i: number, side: number, full: boolean): void {
  const a = node(i, false, side);
  const y = grade(a[0]);
  const p = (dx: number, h: number, dz = 0): Vec3 => [a[0] + dx, h, a[2] + side * dz];
  if (!full) {
    strip(out, p(0, y, 0), a, 0.88);
    return;
  }
  const neck = a[1] - Math.min(10, (a[1] - y) * 0.4);
  out.stick(steel, p(0, y - 2), p(0, neck), 0.57, 0.74);
  for (const s of signs) {
    out.stick(steel, p(0, neck), p(0.8 * s, a[1]), 0.35, 0.51, [0, 0, 1]);
    out.stick(edge, p(0, y + 4.8), p(3.55 * s, y + 5.28), 0.22, 0.24);
    out.stick(steel, p(2.3 * s, y + 5.23), p(4.12 * s, y + 5.23), 0.56, 0.39);
    out.stick(light, p(2.56 * s, y + 5), p(4 * s, y + 5), 0.49, 0.1);
  }
  out.stick(edge, p(0, neck - 0.45), p(0, neck + 0.42), 0.92, 0.91);
  out.stick(web, p(0, y - 2.2), p(0, y + 1.7), 1.19, 1.15);
  out.stick(edge, p(0, y + 1.55), p(0, y + 1.84), 1.45, 1.38);
}

function arch(out: Builder, full: boolean): void {
  for (let i = -14; i <= 14; i++) {
    for (const top of [false, true]) {
      bracing(out, i, top, full);
      for (const s of signs) {
        const p = node(i, top, s);
        if (i < 14) chord(out, p, node(i + 1, top, s), top, full);
        if (full) jointPlate(out, p, top);
      }
    }
    for (const s of signs) {
      const top = node(i, true, s);
      member(out, node(i, false, s), top, Math.abs(i) === 14 ? 2.65 : 1.83, full);
      if (i !== 0) member(out, node(i - Math.sign(i), false, s), top, 1.45, full);
      if (Math.abs(i) <= 9) hanger(out, i, s, full);
    }
  }
}

function deckRun(out: Builder, x: number, end: number, full: boolean): void {
  const run: Vec3 = [end - x, grade(end) - grade(x), 0];
  const p = (z: number, h: number): Vec3 => [x, grade(x) + h, z];
  const slab = (m: MaterialName, z: number, width: number, y: number, depth: number): void => {
    out.block(m, p(z, y), run, [0, depth, 0], [0, 0, width]);
  };
  if (!full) {
    slab(steel, -24.4, 48.8, -6.8, 7.55);
    return;
  }
  slab(road, -24.4, 48.8, -1.5, 1.5);
  for (const s of signs) {
    slab(web, 23.8 * s, s * 0.6, -2.4, 2.55);
    slab(steel, 22.8 * s, s * 1.14, -6.77, 0.72);
    slab(edge, 23.7 * s, s * 0.6, -6.2, 0.12);
    slab(steel, 13.6 * s, s * 1.2, -6.15, 4.75);
    slab(edge, 13.4 * s, s * 1.6, -6.49, 0.46);
    slab(joint, 21.8 * s, s * 2.4, 0, 0.27);
    for (const z of [11.35, 15.73, 21.65]) slab(edge, z * s, s * 0.26, 0, 0.92);
    for (const h of [0.74, 1.54]) slab(steel, 24.11 * s, 0.12 * s, h, 0.12);
    for (const z of [11.1, 16.13, 21.36]) slab(light, z * s, 0.12 * s, 0, 0.02);
  }
  slab(web, -21.62, 5.6, 0, 0.09);
  for (const centre of [-20.19, -17.38]) {
    for (const s of signs) slab(rail, centre + 0.72 * s - 0.07, 0.14, 0.17, 0.18);
    slab(web, centre, 0.055, 5.85, 0.055);
    for (let j = 0; j < 75; j++) {
      const at = add(p(centre + 1.12, 0.18), scale(run, (j + 0.5) / 75));
      out.pane(joint, at, [0.28, 0, 0], [0, 0, -2.24], 0.72);
    }
  }
  for (const z of [-7.5, -3.75, 0, 3.75, 7.5, 18.75]) for (let j = 0; j < 10; j++) {
    out.pane(light, add(p(z, 0.025), scale(run, (j + 0.3) / 10)), scale(run, 0.036), [0, 0, -0.14]);
  }
  for (let j = 0; j < 30; j++) for (const s of signs) {
    const a = add(p(s * 24.16, 0.17), scale(run, j / 30));
    out.stick(steel, a, add(a, [0, 1.48, 0]), 0.12);
  }
}

function floorBeam(out: Builder, x: number): void {
  const p = (dx: number, z: number, h: number): Vec3 => [x + dx, grade(x + dx) + h, z];
  out.stick(web, p(0, -24, -3.7), p(0, 24, -3.7), 0.68, 4.6);
  out.stick(steel, p(0, -24, -6.12), p(0, 24, -6.12), 1.25, 0.38);
  if (x % 36 === 0) {
    out.stick(steel, p(0, -21.8, 0), p(0, -21.8, 7.9), 0.26);
    out.stick(edge, p(0, -21.8, 5.94), p(0, -16.8, 5.94), 0.16);
    out.stick(rail, p(0, -21.8, 7.7), p(0, -17.38, 5.94), 0.11);
  }
  for (const s of signs) {
    const z = 23.4 * s;
    out.stick(steel, p(0, z, -6.5), p(0, z, -1.7), 0.6, 0.73);
    if (x === 360) continue;
    out.stick(web, p(0, z, -5.89), p(18, -z, -5.89), 0.37, 0.42);
    for (let j = 0; j < 4; j++) {
      const h = j % 2 === 0 ? -6.23 : -2;
      out.stick(steel, p(4.5 * j, z, h), p(4.5 * (j + 1), z, -8.23 - h), 0.38, 0.54, [0, 0, 1]);
    }
  }
}

function approach(out: Builder, end: number, full: boolean): void {
  const p = (x: number, z: number, h: number): Vec3 => [end * x, grade(x) + h, z];
  for (const s of signs) {
    const z = 18 * s;
    const a = p(294, z, -16), b = p(355, z, -16);
    if (full) out.stick(steel, a, b, 1.55, 1.12);
    else strip(out, a, b, 1.65);
    for (let j = 0; j < 6; j++) {
      const x = 294 + 61 * j / 6, next = x + 61 / 6;
      const lo = p(x, z, -16), hi = p(x, z, -5.7);
      if (!full) {
        strip(out, lo, p(next, z, -5.7), 0.88);
        strip(out, hi, p(next, z, -16), 0.88);
        continue;
      }
      out.stick(steel, lo, hi, 0.77, 0.98);
      out.stick(web, lo, p(next, z, -5.7), 0.57, 0.72, [0, 0, 1]);
      out.stick(steel, hi, p(next, z, -16), 0.57, 0.72, [0, 0, 1]);
      out.stick(web, lo, p(next, -z, -16), 0.44);
      if (s === 1) out.stick(steel, lo, p(x, -z, -16), 0.73);
    }
    const x = 355 * end;
    out.box(granite, [x - 3.9, 0, z - 4.7], [x + 3.9, 35 - ground, z + 4.7], 0.9);
    if (full) {
      out.box(joint, [x - 4.8, 0, z - 5.7], [x + 4.8, 4, z + 5.7]);
      out.box(dress, [x - 4.4, 31 - ground, z - 5.2], [x + 4.4, 32.2 - ground, z + 5.2]);
    }
  }
  const x = 355 * end;
  out.box(granite, [x - 4.2, 34 - ground, -23], [x + 4.2, grade(355) - 5.9, 23]);
}

type Face = (u: number, y: number, depth: number) => Vec3;

function trim(out: Builder, p: Face, material: MaterialName, u: number, width: number, y: number, h: number, d: number, depth: number, shade = 1): void {
  const a = p(u - width / 2, y, d);
  out.block(material, a, sub(p(u + width / 2, y, d), a), [0, h, 0], sub(p(u - width / 2, y, d + depth), a), shade);
}

function masonry(out: Builder, p: Face, y: number, top: number, w: number, endWidth: number, depth: number, endDepth: number): void {
  const rows = Math.ceil((top - y) / 1.04);
  const h = (top - y) / rows;
  const pitch = 2 * w / Math.ceil(2 * w / 2.7);
  for (let j = 0; j < rows; j++) {
    const half = w + (endWidth - w) * (j + 1) / rows;
    const d = depth + (endDepth - depth) * j / rows;
    for (let k = -w - (j % 2) * pitch / 2; k < half; k += pitch) {
      const a = Math.max(k, -half) + 0.023, b = Math.min(k + pitch, half) - 0.023;
      if (b - a < 0.08) continue;
      const tone = 0.95 + 0.05 * Math.sin(73 * j + k * 51);
      const foot = y + j * h + 0.024;
      const at = p(a, foot, d + 0.026);
      out.pane(granite, at, sub(p(b, foot, d + 0.026), at),
        sub(p(a, foot + h - 0.048, d + 0.026 + (endDepth - depth) / rows), at), tone);
    }
  }
}

function portal(out: Builder, p: Face, width: number, depth: number, through: boolean): void {
  const at = (u: number, y: number, d: number): Vec3 => p(u, y, depth + d);
  const opening = through ? 8.4 : 7.15;
  archWall(out, granite, at(-width, 51.5, 0), at(width, 51.5, 0), {
    width: opening, spring: 7.7, top: 21, depth: through ? depth : 1.24,
    ...(through ? {} : { back: joint }),
    revealShade: through ? 0.52 : 0.69,
    moulding: { material: dress, width: 0.52, depth: 0.38 },
  }, "full");
  for (const s of signs) {
    const u = s * (width - 1.03);
    trim(out, at, dress, u, 1.82, 51.5, 21, -0.02, 0.32, 0.91);
    trim(out, at, joint, s * (width - 2.19), 0.23, 51.5, 21, 0.01, 0.08);
    trim(out, at, dress, s * opening / 2, 1.04, 58.78, 0.48, -0.13, 0.69);
    const margin = opening / 2 + 0.55;
    const span = width - margin - 2.48;
    for (let j = 1; j < 21; j++) {
      const a = s * (margin + span / 2);
      out.pane(joint, at(a - span / 2, 51.5 + j, 0.035), sub(at(span, 0, 0), at(0, 0, 0)), [0, 0.046, 0]);
    }
  }
  if (!through) {
    trim(out, at, dress, 0, 8.5, 51.5, 1.02, -1.24, 2.48);
    trim(out, at, granite, 0, 7.85, 52.52, 1.33, -0.16, 1.16);
    trim(out, at, dress, 0, 8.23, 53.85, 0.27, -0.2, 1.4);
    trim(out, at, recess, 0, 2.4, 53, 4.15, -1.25, 0.1);
  }
  trim(out, at, joint, 0, 1.1, 65.1, 6.42, 0, 0.12);
  trim(out, at, dress, 0, 0.42, 65.08, 6.5, 0.09, 0.16);
}

function doorway(out: Builder, p: Face): void {
  trim(out, p, recess, 0, 6.2, 7, 6.85, 10.45, 1.1);
  for (const s of signs) trim(out, p, dress, s * 3.45, 0.79, 7, 7.4, 10.46, 1.36);
  for (let j = -3; j <= 3; j++) trim(out, p, granite, j * 1.18, 1.14, 13.85, 1.5, 10.2, 1.85, j % 2 ? 0.84 : 0.96);
  for (let j = 0; j < 9; j++) trim(out, p, steel, 0, 5.8, 10.3 + j * 0.36, 0.13, 11.51, 0.17);
  trim(out, p, granite, 0, 1.12, 17.7, 1, 9.97, 0.96);
}

// The long faces have blind arches. The shorter faces open onto the footways.
function pylon(out: Builder, x: number, z: number, full: boolean): void {
  const tier = (y: number, top: number, a: number, b: number, w: number, d: number, m: MaterialName, stone = false): void => {
    for (const s of signs) for (const broad of [true, false]) {
      const p: Face = (u, h, v) => broad ? [x + s * u, h - ground, z + s * v] : [x + s * v, h - ground, z - s * u];
      const left = broad ? a : b, front = broad ? b : a;
      const right = broad ? w : d, back = broad ? d : w;
      if (full && y === 51.5) {
        portal(out, p, left, front, !broad);
        continue;
      }
      out.quad(full && stone ? joint : m, p(-left, y, front), p(left, y, front), p(right, top, back), p(-right, top, back));
      if (!full || !stone) continue;
      masonry(out, p, y, top, left, right, front, back);
      if (y === 7) {
        for (const k of signs) {
          const foot = p(k * (left - 1.42), y, front);
          const head = p(k * (right - 1.03), top, back);
          out.rib(granite, foot, head, 2.16, 0.46, sub(p(0, 0, 1), p(0, 0, 0)));
        }
        if (broad && z * s > 0) {
          doorway(out, p);
          trim(out, p, dress, 0, 6.12, 43.7, 6.6, 8.36, 0.89);
          trim(out, p, granite, 0, 8, 50.3, 1.2, 8.3, 1.41);
          for (const k of signs) {
            out.stick(joint, p(k * 1.29, 34.3, 9.64), p(k * 1.29, 41.6, 9.15), 0.51, 0.15);
          }
        }
      } else {
        trim(out, p, recess, 0, broad ? 4.1 : 2.3, 77.83, 0.86, back - 0.17, 1.01);
        trim(out, p, dress, 0, broad ? 4.9 : 3.1, 78.69, 0.35, back - 0.12, 1.07);
        for (const k of signs) trim(out, p, joint, k * 1.17, 0.43, 74.86, 0.8, back - 0.05, 1.19);
      }
    }
    const cap = top - ground;
    out.quad(m, [x - w, cap, z + d], [x + w, cap, z + d], [x + w, cap, z - d], [x - w, cap, z - d]);
  };
  tier(7, 51.5, 18.9, 11.4, 13.3, 8.4, granite, true);
  tier(51.5, 72.5, 13.3, 8.4, 13.3, 8.4, granite);
  if (full) tier(72.5, 73.5, 13.81, 8.87, 13.26, 8.52, dress);
  tier(full ? 73.5 : 72.5, 82.1, 12.83, 8.05, 11.32, 6.87, granite, true);
  tier(82.1, 85.9, 10.76, 6.52, 10.12, 6.2, granite);
  if (full) tier(85.9, 86.5, 10.33, 6.35, 10.33, 6.35, dress);
  tier(full ? 86.5 : 85.9, 89.3, 8.29, 5.31, 8.29, 5.31, joint);
  if (full) {
    tier(89.3, 89.68, 8.44, 5.49, 8.44, 5.49, dress);
    out.box(joint, [x - 6.85, 89.68 - ground, z - 4], [x + 6.85, 89.75 - ground, z + 4]);
    const s = Math.sign(z);
    out.block(joint, [x - 13.3, 51.5 - ground, s * 24.3], [26.6, 0, 0], [0, 1.04, 0], [0, 0, s * 8.9]);
  }
}

function abutment(out: Builder, end: number, full: boolean): void {
  const x = 282 * end;
  const ledge = 4.1 - ground;
  out.block(joint, [end * 246, 0, -42], [end * 59, 0, 0], [0, ledge, 0], [0, 0, 84]);
  out.block(granite, [end * 260, ledge, -41.5], [end * 44, 0, 0], [0, 2.9, 0], [0, 0, 83]);
  out.box(granite, [x - 14, 7 - ground, -22], [x + 14, 46.5 - ground, 22], 0.84);
  for (const s of signs) {
    pylon(out, x, s * 29.55, full);
    const z = s * halfTrack;
    out.box(granite, [252 * end - 5.8, ledge, z - 5.5], [252 * end + 5.8, 5.74 - ground, z + 5.5], 0.85);
    if (!full) continue;
    out.box(web, [252 * end - 3.1, 5.74 - ground, z - 2.95], [252 * end + 3.1, 7.18 - ground, z + 2.95]);
    out.tube(edge, [252 * end, 7.54 - ground, z - 2.42], [252 * end, 7.54 - ground, z + 2.42], 2.28);
    for (let j = 0; j < 3; j++) {
      const h = 8.7 - ground + 12 * j;
      out.stick(steel, [252 * end, h, z], [252 * end, h + 12, -z], 0.88, 0.91);
      if (s === 1) out.stick(steel, [252 * end, h + 12, z], [252 * end, h + 12, -z], 1.23);
    }
    out.block(dress, [end * 259.7, 6.43 - ground, s * 41], [end * 44.6, 0, 0], [0, 0.57, 0], [0, 0, s * 0.82]);
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  arch(out, full);
  for (let x = -360; x < 360; x += 90) deckRun(out, x, x + 90, full);
  if (full) for (let x = -360; x <= 360; x += 18) floorBeam(out, x);
  for (const s of signs) {
    abutment(out, s, full);
    approach(out, s, full);
  }
  return out.done();
}

export const sydneyHarbourBridge: Landmark = {
  id: "sydney-harbour-bridge",
  name: { en: "Sydney Harbour Bridge", ja: "シドニー・ハーバーブリッジ" },
  place: { en: "Sydney, Australia", ja: "オーストラリア・シドニー" },
  year: 1932,
  height,
  heights: { architectural: height },
  heightSource: {
    en: "English Wikipedia puts the arch summit 134 m above mean sea level. The cruise ship photograph suggests the ground under the arch bearings is about 4 m above sea level, giving an estimated height of 130 m.",
    ja: "ウィキペディア英語版では、平均海面からアーチの頂上まで134mです。客船が写る写真から、アーチを支える地面は海面より約4m高いと見て、そこから頂上までを約130mとしました。",
  },
  at: { lon: 151.21055556, lat: -33.85222222 },
  turn: 102,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by No machine-readable author provided. CommonsHelper2 Bot assu (CC BY-SA 3.0), Saberwyn (CC BY-SA 3.0), Chen Hualin (CC BY-SA 4.0), -wuppertaler (CC BY 4.0), Tamgarat (CC0), Xyxyzyz (CC0), Sardaka (CC BY-SA 3.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのNo machine-readable author provided. CommonsHelper2 Bot assu（CC BY-SA 3.0）、Saberwyn（CC BY-SA 3.0）、Chen Hualin（CC BY-SA 4.0）、-wuppertaler（CC BY 4.0）、Tamgarat（CC0）、Xyxyzyz（CC0）、Sardaka（CC BY-SA 3.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "The towers, arches and hangers follow the harbour photographs, and Coolcaesar (CC BY-SA 3.0) took the close-up of the stairs listed under the upload bot’s name.",
      ja: "港の写真から塔とアーチと橋桁をつる棒をなぞり、階段には、投稿用のボットの名前で載っているCoolcaesar撮影の写真（CC BY-SA 3.0）を使いました。",
    },
  },
  tags: ["monument", "bridge", "arch", "steel"],
  status: "real",
  setting: { surroundings: "water", light: "lattice", lamp: "#66e5c7" },
  build,
};
