import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import { archWall } from "../parts/arch.ts";
import { column } from "../parts/column.ts";
import { curve, dome, type Profile } from "../parts/dome.ts";
import { figure } from "../parts/monument.ts";
import { ring, type Point } from "../parts/plan.ts";
import type { Detail, Landmark } from "../types.ts";

const HEIGHT = 133.3;
const CROSSING = -28;
const PI = Math.PI;
const BAY = PI / 8;
const sides = [-1, 1] as const;
const stone = "peterStone";
const warm = "peterWarm";
const drum = "peterDrum";
const lead = "peterLead";
const rib = "peterRib";
const gold = "peterGold";
const marble = "peterStatue";
const glass = "peterGlass";

function bay(out: Builder, x: number, z: number, angle = 0) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const normal: Vec3 = [s, 0, c];
  const at = (u: number, y: number, d = 0): Vec3 => [x + c * u + s * d, y, z - s * u + c * d];
  function panel(m: MaterialName, u: number, w: number, low: number, high: number, d: number, shade = 1): void {
    out.pane(m, at(u - w / 2, low, d), [w * c, 0, -w * s], [0, high - low, 0], shade);
  }
  function block(m: MaterialName, u: number, w: number, low: number, high: number, back: number, front: number, shade = 1): void {
    out.block(m, at(u - w / 2, low, back), [w * c, 0, -w * s], [0, high - low, 0], [s * (front - back), 0, c * (front - back)], shade);
  }
  return { out, at, normal, angle, panel, block };
}

type Bay = ReturnType<typeof bay>;

function radial(out: Builder, x: number, z: number, angle: number, radius: number): Bay {
  return bay(out, x + radius * Math.sin(angle), z + radius * Math.cos(angle), angle);
}

function roundel(b: Bay, m: MaterialName, centre: MaterialName, u: number, y: number, d: number,
  rx: number, ry: number, relief: number, inner: number, n: number, tilt = 0, shade = 1): void {
  const c = Math.cos(tilt);
  const s = Math.sin(tilt);
  const point = (i: number, r: number, h: number): Vec3 => {
    const a = (2 * PI * i) / n;
    const v = ry * r * Math.sin(a);
    return b.at(u + rx * r * Math.cos(a), y + c * v + s * h, d - s * v + c * h);
  };
  const middle = point(0, 0, 0.72 * relief);
  for (let i = 0; i < n; i++) {
    const a = point(i, 1, relief);
    const p = point(i + 1, 1, relief);
    const q = point(i + 1, inner, relief * 0.72);
    const r = point(i, inner, relief * 0.72);
    b.out.quad(m, point(i, 1, -0.06), point(i + 1, 1, -0.06), p, a, 0.72);
    b.out.quad(m, a, p, q, r, shade);
    b.out.tri(centre, middle, r, q, shade);
  }
}

function pediment(b: Bay, width: number, y: number, rise: number, d: number, curved: boolean, size: number): void {
  const n = curved ? 10 : 2;
  const edge = (i: number, h: number, depth: number): Vec3 => {
    const t = (2 * i) / n - 1;
    return b.at(t * width / 2, y + rise * (1 - (curved ? t * t : Math.abs(t))) + h, depth);
  };
  b.block(stone, 0, width + size, y - size, y, d - size, d + 1.8 * size);
  for (let i = 0; i < n; i++) {
    const a = edge(i, 0, d);
    const p = edge(i + 1, 0, d);
    if (i > 0) b.out.tri(warm, b.at((i / n - 0.5) * width, y, d), p, a, 0.8);
    if (i + 1 < n) b.out.tri(warm, b.at((i / n - 0.5) * width, y, d), b.at(((i + 1) / n - 0.5) * width, y, d), p, 0.8);
    const front = d + 2 * size;
    b.out.quad(warm, a, p, edge(i + 1, 0, front), edge(i, 0, front), 0.58);
    b.out.quad(stone, edge(i, 0, front), edge(i + 1, 0, front), edge(i + 1, size, front), edge(i, size, front));
    b.out.quad(stone, edge(i, size, front), edge(i + 1, size, front), edge(i + 1, size, d - size), edge(i, size, d - size));
  }
}

function frame(b: Bay, w: number, y: number, top: number, d: number, trim: number, fill: MaterialName, shade = 1): void {
  b.panel(warm, 0, w + trim * 2.6, y - trim * 1.4, top + trim * 1.3, d + 0.015, 0.58);
  b.panel(fill, 0, w, y, top, d + 0.04, shade);
  for (const s of sides) {
    const u = s * (w + trim) / 2;
    b.out.rib(stone, b.at(u, y, d), b.at(u, top, d), trim, trim, b.normal);
  }
  b.block(stone, 0, w + trim * 2.5, top, top + trim, d, d + trim * 1.35);
  b.block(stone, 0, w + trim * 3, y - trim, y, d, d + trim * 1.6);
}

function balustrade(b: Bay, w: number, y: number, h: number, d: number, count: number, turned: boolean): void {
  b.block(stone, 0, w, y, y + h * 0.16, d - 0.26, d + 0.26, 0.87);
  b.block(stone, 0, w, y + h * 0.82, y + h, d - 0.3, d + 0.3);
  for (let i = 0; i < count; i++) {
    const u = (turned ? w - 0.94 : w) * ((i + 0.5) / count - 0.5);
    const a = b.at(u, y + h * 0.16, d);
    const p = b.at(u, y + h * 0.82, d);
    if (turned) {
      b.out.turned(stone, [
        [0.15, a[1]], [0.096, y + h * 0.28], [0.164, y + h * 0.42],
        [0.077, y + h * 0.68], [0.14, p[1]],
      ], a[0], a[2], 6, (j) => j === 2 ? 0.85 : 1);
    } else b.out.rib(stone, a, p, 0.22, 0.19, b.normal);
  }
}

function acanthus(b: Bay, u: number, y: number, d: number, w: number, h: number, flare: number): void {
  const foot = b.at(u, y, d);
  const ridge = b.at(u + flare * 0.65, y + h * 0.74, d + h * 0.42);
  const curl = b.at(u + flare, y + h * 0.92, d + h * 0.58);
  for (const s of sides) {
    const edge = b.at(u + flare * 0.57 + s * w * 0.5, y + h * 0.68, d + h * 0.2);
    const tip = b.at(u + flare + s * w * 0.31, y + h, d + h * 0.47);
    if (s > 0) {
      b.out.tri(stone, foot, edge, ridge, 0.94);
      b.out.quad(stone, ridge, edge, tip, curl);
    } else {
      b.out.tri(warm, foot, ridge, edge, 0.76);
      b.out.quad(stone, edge, ridge, curl, tip, 0.88);
    }
  }
}

function shaft(b: Bay, u: number, d: number, foot: number, top: number, r: number, m: MaterialName, rich = false): void {
  const [x, , z] = b.at(u, foot, d);
  b.block(m, u, 2.65 * r, foot, foot + 0.48 * r, d - 1.3 * r, d + 1.3 * r);
  const profile: Profile = [
    [1.28 * r, foot + 0.48 * r], [r, foot + 0.83 * r], [0.85 * r, top - 2.05 * r],
    [1.13 * r, top - 1.7 * r], [r, top - 1.52 * r], [(rich ? 1.52 : 1.43) * r, top - 0.42 * r],
  ];
  b.out.turned(m, profile, x, z, rich ? 12 : 7, (i) => i === 2 || i === 4 ? 0.82 : 1);
  b.block(m, u, 2.95 * r, top - 0.42 * r, top, d - 1.44 * r, d + (rich ? 1.83 : 1.44) * r);
  if (rich) {
    for (const k of [-1, -0.5, 0, 0.5, 1]) {
      acanthus(b, u + k * 0.78 * r, top - 2.04 * r, d + (0.96 - k * k * 0.28) * r,
        0.65 * r, 1.68 * r, k * 0.48 * r);
    }
    for (const s of sides) {
      b.out.tube(stone, b.at(u + s * r, top - 0.63 * r, d + 1.38 * r),
        b.at(u + s * 1.42 * r, top - 0.63 * r, d + 1.38 * r), 0.48 * r);
    }
  }
}

// coursed travertine: no two blocks quite one colour
function ashlar(b: Bay, left: number, right: number, low: number, high: number, d: number): void {
  const hash = (a: number, c: number): number => {
    const v = Math.sin(a * 127.1 + c * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  for (let y = low, row = 0; y < high - 0.05; y += 1.32, row++) {
    for (let u = left, i = 0; u < right - 0.05; i++) {
      const next = Math.min(right, u + 1.5 + 1.8 * hash(u + left * 0.37, row));
      const pick = hash(row + 0.5, u + i);
      const material = low > 30 ? (pick > 0.9 ? "peterTan" : stone) : pick > 0.84 ? stone : "peterTan";
      b.panel(material, (u + next) / 2, next - u - 0.035, y, Math.min(high, y + 1.285), d, (low > 30 ? 0.96 : 0.93) + (low > 30 ? 0.05 : 0.1) * hash(u, row + 9));
      u = next;
    }
  }
}

function pilaster(b: Bay, u: number, w: number, d: number, high: boolean): void {
  const y = high ? 33.6 : 2;
  const top = high ? 43.35 : 28.65;
  const a = high ? 0.45 : 1.05;
  b.out.rib(stone, b.at(u, y, 0), b.at(u, top, 0), w, d, b.normal);
  b.block(stone, u, w * 1.22, y, y + a * 0.57, -0.04, d + a * 0.26, 0.92);
  b.block(stone, u, w * 1.28, top - a * 0.58, top, -0.04, d + a * 0.88);
  b.panel(warm, u, w * 1.04, top - 2.35 * a, top - a * 0.58, d + 0.02, 0.64);
  for (const k of [-1, 0, 1]) {
    acanthus(b, u + k * w * 0.23, top - 2.35 * a, d, w * 0.41, 1.83 * a, k * w * 0.18);
  }
}

// The chapels step in and out along the nave. Three rounded arms close the crossing.
function body(out: Builder, full: boolean): void {
  const outline: Point[] = [[58, 110], [58, 92], [49, 92], [49, 44], [50, 44], [50, 22],
    [46, 22], [46, 0], [56, 0], [56, -15]];
  const n = full ? 7 : 5;
  for (let i = 1; i < n; i++) outline.push([56 + 19 * Math.sin(PI * i / n), -29.5 + 14.5 * Math.cos(PI * i / n)]);
  outline.push([56, -44], [52, -44], [52, -69], [41, -80], [28, -80]);
  const count = full ? 5 : 3;
  for (let i = 1; i < count; i++) outline.push([28 * Math.cos(PI * i / (2 * count)), -80 - 30 * Math.sin(PI * i / (2 * count))]);
  outline.push([0, -110]);
  for (let i = 1; i < outline.length; i++) {
    const [x0, z0] = outline[i - 1]!;
    const [x1, z1] = outline[i]!;
    if (z1 < z0) {
      if (x1 === 0) out.tri("peterRoof", [-x0, 44, z0], [x0, 44, z0], [0, 44, z1]);
      else out.quad("peterRoof", [-x0, 44, z0], [x0, 44, z0], [x1, 44, z1], [-x1, 44, z1]);
    }
    const length = Math.hypot(x1 - x0, z1 - z0);
    for (const sign of sides) {
      const angle = sign * Math.atan2(z0 - z1, x1 - x0);
      const wall = bay(out, sign * (x0 + x1) / 2, (z0 + z1) / 2, angle);
      wall.panel("peterTan", 0, length, 0, 28.6, 0, 0.94);
      wall.panel(stone, 0, length, 28.6, 44, 0, 0.92);
      if (!full) {
        wall.panel(stone, 0, length, 29, 33.6, 0.09);
        wall.panel(stone, 0, length, 43, 45.5, 0.08);
        continue;
      }
      for (const [lo, hi, d, shade] of [
        [0, 2, 0.84, 0.88], [2, 2.35, 1, 1], [28.6, 29.4, 1.16, 0.85], [29.4, 32.6, 0.82, 0.96],
        [32.6, 33.05, 1.18, 0.7], [33.05, 33.6, 1.68, 1], [43.28, 43.7, 0.72, 0.74], [43.7, 44.3, 1.04, 1],
      ] as const) wall.block(stone, 0, length + Math.min(0.3 * d, 0.3), lo, hi, -0.12, d, shade);
      if (length < 6) {
        wall.block(stone, 0, length, 44.3, 45.5, -0.34, 0.35);
        continue;
      }
      const bays = Math.max(1, Math.round(length / 12.8));
      const w = length / bays;
      balustrade(wall, length, 44.3, 1.2, 0.12, Math.ceil(length / 0.72), false);
      for (let j = 0; j < bays; j++) {
        const [x, , z] = wall.at((j + 0.5) * w - length / 2, 0);
        const b = bay(out, x, z, angle);
        for (const s of sides) {
          pilaster(b, s * w * 0.384, w * 0.159, 0.64, false);
          b.out.rib(stone, b.at(s * w * 0.384, 33.6), b.at(s * w * 0.384, 43.35), w * 0.124, 0.34, b.normal);
        }
        const opening = Math.min(w * 0.32, 4.2);
        const niche = (i + j) % 3 === 0;
        frame(b, opening, 14.6, 23.7, 0, 0.37, niche ? warm : glass, niche ? 0.71 : 0.87);
        pediment(b, 1.47 * opening, 24.48, 1.56, 0.29, (j + i) % 2 === 0, 0.32);
        if (!niche) {
          b.panel(stone, 0, 0.13, 14.6, 23.7, 0.09);
          for (const y of [17.7, 20.8]) b.panel(stone, 0, opening, y, y + 0.11, 0.09);
        }
        b.panel(warm, 0, opening * 1.1, 5, 10, 0.03, 0.68);
        b.panel(niche ? glass : warm, 0, opening * 0.9, 5.35, 9.65, 0.05, 0.87);
        b.block(stone, 0, opening * 1.24, 10, 10.42, 0, 0.46);
        frame(b, opening * 0.92, 35.75, 40.34, 0, 0.33, glass, 0.81);
        b.block(stone, 0, 1.35, 44.3, 45.6, -0.41, 0.57);
      }
    }
  }
}

function roofs(out: Builder, full: boolean): void {
  for (const [angle, length] of [[0, 120], [PI, 71], [PI / 2, 64], [-PI / 2, 64]] as const) {
    const b = bay(out, 0, CROSSING, angle);
    b.block(warm, 0, 34, 43.96, 45.14, 0, length, 0.88);
    const p = (u: number, d: number): Vec3 => b.at(u, 48 - Math.abs(u) * 2.86 / 17, d);
    out.quad("peterRoof", p(-17, length), p(0, length), p(0, 0), p(-17, 0));
    out.quad("peterRoof", p(0, length), p(17, length), p(17, 0), p(0, 0));
    out.tri(warm, p(-17, length), p(17, length), p(0, length));
    if (!full) continue;
    b.block("peterRoof", 0, 0.7, 47.89, 48.28, 0, length);
    for (const s of sides) {
      b.block(stone, s * 17, 0.48, 44.9, 45.34, 0, length);
      for (let d = 32; d < length; d += 2) out.rib("peterRoof", p(s * 17, d), p(0, d), 0.105, 0.09, [0, 1, 0]);
    }
  }
  for (const s of sides) {
    for (const z of full ? [20, 46, 72] : [20]) {
      const x = s * 22;
      out.prism(warm, ring(8, 3.42, BAY, x, z), 44, 48.6);
      if (full) {
        for (let i = 0; i < 8; i++) radial(out, x, z, i * PI / 4, 3.17).panel(glass, 0, 1.25, 45.12, 47.9, 0.02);
        out.turned(stone, [[3.14, 48.1], [3.61, 48.4], [3.61, 48.74], [3, 48.74]], x, z, 16);
      }
      dome(out, lead, [[3, 48.6], [2.68, 50.12], [1.86, 51.3], [0, 52]], x, z, full ? "full" : "light", { segs: full ? 16 : 6 });
    }
  }
}

function steps(out: Builder, full: boolean): void {
  const n = full ? 14 : 3;
  for (let i = 0; i < n; i++) {
    const y = (i * 2) / n;
    out.box(stone, [-51, y, 109.96], [51, (i + 1) * 2 / n, 135 - (23 * i) / n], i % 2 ? 0.92 : 0.97, "-y -z");
  }
  for (const s of sides) {
    const x = s < 0 ? -54 : 55;
    const b = bay(out, x, 126, -s * 0.19);
    b.block(stone, 0, 5, 0, 6, -2.5, 2.5);
    if (!full) {
      out.stick(marble, b.at(0, 6), b.at(0, 11.55), 1.55);
      continue;
    }
    b.block(warm, 0, 6.2, 0, 0.8, -3.1, 3.1);
    b.block(stone, 0, 5.6, 0.8, 1.28, -2.8, 2.8);
    b.block(stone, 0, 5.65, 5.52, 6, -2.83, 2.83);
    frame(b, 3.6, 1.92, 4.89, 2.5, 0.17, warm, 0.88);
    figure(out, marble, b.at(0, 6), 5.55, b.angle, "full", "down");
    for (const k of [-1, 0, 1]) out.tube(marble, b.at(k * 0.52, 6.05, 0.5), b.at(0.18 + k * 0.31, 9.64, 0.38), 0.18, 0.91);
    if (s > 0) {
      out.stick(drum, b.at(1, 6), b.at(0.89, 9.47, 0.24), 0.14);
      out.stick(drum, b.at(0.46, 8.66, 0.23), b.at(1.34, 8.66, 0.23), 0.12);
    } else {
      roundel(b, stone, warm, 0.91, 8.31, 0.3, 0.32, 0.32, 0.14, 0.53, 10);
      out.stick(stone, b.at(0.91, 8.08, 0.36), b.at(0.57, 7.11, 0.46), 0.16);
    }
  }
}

function grille(b: Bay, width: number, y: number, top: number, d: number, n: number): void {
  for (let i = 1; i < n; i++) b.panel(rib, (i / n - 0.5) * width, 0.066, y, top, d, 0.65);
  for (let h = y + 1.2; h < top; h += 1.2) b.panel(rib, 0, width, h, h + 0.075, d + 0.01, 0.69);
}

function portal(b: Bay, end: boolean, small: boolean, niche: boolean, span: number): void {
  const { at, out, block, panel } = b;
  const w = end ? 7 : small || niche ? 3.25 : 5.8;
  const y = end ? 0 : 2;
  if (end || small || niche) {
    const spring = end ? 11 : niche ? 8.12 : 6.94;
    archWall(out, "peterTan", at(-span / 2, y), at(span / 2, y), {
      width: w, spring: spring - y, sill: niche ? 1.93 : 0, top: 16.32 - y,
      depth: end ? 12 : niche ? 0.92 : 4, back: niche ? warm : "opening",
      reveal: warm, revealShade: end ? 0.43 : 0.66,
      moulding: { material: warm, width: end ? 0.47 : 0.24, depth: 0.38 },
    }, "full");
    if (end) {
      for (const s of sides) {
        pilaster(b, s * 4.25, 1.36, 0.71, false);
        block(stone, s * 4.12, 2.16, 10.68, 11.1, -0.02, 1.08);
      }
      block(stone, 0, 0.74, 14.19, 15.18, -0.02, 0.62);
      return;
    }
    if (niche) {
      block(stone, 0, 5.5, 3.47, 3.94, -0.02, 0.83);
      for (const s of sides) block(warm, s * 2.42, 0.45, 3.9, 11.19, 0, 0.46);
      pediment(b, 6, 11.28, 1.48, 0.29, true, 0.31);
    } else {
      block(stone, 0, 4.14, 9.28, 9.62, 0, 0.52);
      roundel(b, warm, stone, 0, 10.58, 0.07, 1.32, 0.73, 0.33, 0.75, 12);
    }
  } else {
    for (const s of sides) {
      panel("peterTan", s * (span + w) / 4, (span - w) / 2, y, 10.5, 0);
      const u = s * w / 2;
      out.quad(warm, at(u, y, -2.5 - s * 2.5), at(u, y, -2.5 + s * 2.5),
        at(u, 10.5, -2.5 + s * 2.5), at(u, 10.5, -2.5 - s * 2.5), 0.54);
      shaft(b, s * 2.79, 0.24, y, 10.5, 0.49, drum);
    }
    panel("opening", 0, w, y, 10.5, -5);
    panel("peterTan", 0, span, 10.5, 16.32, 0);
    block(warm, 0, w + 1.32, 10.5, 11.11, -5, 0.83, 0.78);
    block(stone, 0, w + 1.68, 11.11, 11.38, 0, 1.03);
  }
  if (!niche) {
    const width = w - 0.52;
    const depth = small ? -1.53 : -2.19;
    block("peterDoor", 0, width, y, 5.75, small ? -4 : -5, depth, 0.4);
    for (let j = -5; j <= 5; j++) {
      const u = j * width / 11;
      out.rib("peterDoor", at(u, y, depth), at(u, 6.43, depth), 0.064, 0.12, b.normal);
      for (const s of sides) out.stick(drum, at(u - width / 22, 6.02 - s * 0.36, depth + 0.04),
        at(u + width / 22, 6.02 + s * 0.36, depth + 0.04), 0.041);
    }
    for (const h of [5.6, 6.38]) block("peterDoor", 0, width, h, h + 0.12, depth, depth + 0.16);
  }
  frame(b, small ? 2.5 : 3.24, 13.32, 15.15, 0, 0.27, niche ? warm : "opening", 0.84);
}

function loggia(b: Bay, span: number, small: boolean, niche: boolean, centre: boolean): void {
  const w = small ? 2.64 : niche ? 2.93 : 3.68;
  const spring = small ? 22.87 : 23.23;
  const depth = niche ? 1.06 : 1.19;
  archWall(b.out, warm, b.at(-span / 2, 16.32), b.at(span / 2, 16.32), {
    width: w, sill: 1.32, spring: spring - 16.32, top: 12.28, depth,
    back: niche ? warm : glass, revealShade: 0.36, shade: niche ? 0.88 : 0.96,
    moulding: { material: stone, width: 0.26, depth: 0.38 },
  }, "full");
  if (!niche) {
    grille(b, w, 17.7, spring, -depth + 0.06, 7);
    for (let i = 1; i < 8; i++) b.out.stick(rib, b.at(0, spring, -depth + 0.07),
      b.at(w * Math.cos(i * PI / 8) / 2, spring + w * Math.sin(i * PI / 8) / 2, -depth + 0.07), 0.046);
  }
  const broad = !small && !niche;
  const width = broad ? 6.29 : 4.52;
  for (const s of sides) {
    if (broad) shaft(b, s * 2.35, 0.4, 17.42, 25.78, 0.34, warm);
    else b.block(stone, s * (w / 2 + 0.4), 0.39, 17.36, 25.77, 0, 0.4);
    b.block(warm, s * (width / 2 - 0.75), 0.48, 15.55, 16.56, 0, 0.79, 0.73);
  }
  pediment(b, width + 0.18, 26.03, broad ? 1.52 : 1.31, 0.39, broad, 0.3);
  b.block(warm, 0, width, 16.32, 16.67, -0.25, 1.06, 0.74);
  b.block(stone, 0, width + 0.26, 16.67, 16.96, -0.25, 1.37);
  balustrade(b, width, 16.96, 1.37, 1.01, broad ? 12 : 8, true);
  for (const s of sides) b.block(stone, s * (width - 0.45) / 2, 0.48, 16.95, 18.42, 0, 1.28);
  if (centre) {
    roundel(b, stone, warm, 0, 14.21, 0.12, 1.45, 0.96, 0.5, 0.65, 16);
    for (const s of sides) b.out.stick(stone, b.at(-s, 13.4, 0.64), b.at(s, 15.03, 0.64), 0.16);
  }
}

function attic(out: Builder, full: boolean): void {
  const front = bay(out, 0, 110);
  front.panel(stone, 0, 116, 33.6, 44, 0);
  if (full) ashlar(front, -58, 58, 33.6, 43.28, 0.006);
  for (const x of [-47, -33, -21.7, -9.1, 0, 9.1, 21.7, 33, 47]) {
    const a = Math.abs(x);
    const b = bay(out, x, 110);
    const w = a === 47 ? 4.85 : a === 21.7 ? 4.56 : 3.14;
    if (!full) {
      b.panel(a === 47 ? "opening" : glass, 0, w, a === 47 ? 35.1 : 36, a === 47 ? 41.74 : 39.54, 0.06);
      continue;
    }
    if (a < 47) {
      frame(b, w, 35.91, 39.21, 0, 0.32, a === 33 || a === 21.7 ? warm : glass, 0.59);
      if (a === 21.7) {
        pediment(b, 7.6, 40.09, 2.03, 0.34, false, 0.32);
        roundel(b, stone, warm, 0, 40.83, 0.54, 1.34, 0.94, 0.37, 0.79, 16);
      }
    } else {
      frame(b, w, 35.04, 41.35, 0, 0.55, "opening");
      for (const s of sides) {
        b.block(stone, s * 3.17, 0.5, 34.56, 42.5, 0, 0.8);
        b.block(warm, s * 3.17, 0.94, 40.85, 41.94, 0, 1.02);
      }
      b.block("peterDoor", 0, 4.75, 40.25, 40.59, 0, 0.61);
      for (const offset of x < 0 ? [0] : [-1.1, 1.1]) {
        const r = x < 0 ? 1.34 : 0.82;
        out.turned("peterDoor", [[r, 36.8], [r * 0.73, 37.21], [r * 0.53, 38.68], [0.17, 39.13], [0.17, 40.3]], x + offset, 110.37, 12);
        out.tube("peterDoor", b.at(offset, 36.34, 0.37), b.at(offset, 37, 0.37), 0.29);
      }
      balustrade(b, 4.85, 35.06, 1.14, 0.84, 14, false);
    }
  }
  if (full) {
    for (const s of sides) {
      for (const x of [5.4, 12.6, 16.4, 27.4, 38.7, 54.6]) pilaster(front, s * x, 1.78, 0.7, true);
    }
    front.block(warm, 0, 117.3, 43.28, 43.75, 0, 1.56, 0.63);
    front.block(stone, 0, 118.24, 43.75, 44.3, -0.4, 2.09);
    balustrade(front, 116, 44.3, 1.2, 0.61, 268, false);
  } else front.block(stone, 0, 117.6, 43.4, 45.5, -0.3, 1);
}

function entablature(out: Builder, full: boolean): void {
  const b = bay(out, 0, 110);
  if (full) {
    for (const [x, w, d] of [[0, 116, 1.5], [0, 58.8, 3.12], [0, 29.9, 3.68], [-39, 5, 2], [39, 5, 2]] as const) {
      for (const [lo, hi, over, shade] of [
        [28.48, 28.97, 0.29, 0.73], [28.97, 29.34, 0.03, 0.93], [29.34, 29.68, 0.26, 1],
        [29.68, 31.98, 0, 0.89], [31.98, 32.41, 0.47, 0.67], [32.41, 32.86, 0.91, 0.58],
        [32.86, 33.36, 1.42, 1], [33.36, 33.6, 1.62, 1],
      ] as const) b.block(stone, x, w + over * 1.5, lo, hi, -0.06, d + over, shade);
    }
    const projection = (x: number) => Math.abs(x) < 14.95 ? 3.68 : Math.abs(x) < 29.4 ? 3.12
      : Math.abs(Math.abs(x) - 39) < 2.5 ? 2 : 1.5;
    for (let i = -84; i <= 84; i++) {
      if (i % 19 === 8 || i % 17 === -5) continue;
      const x = i * 0.48;
      const w = 0.11 + 0.09 * Math.sin(i * 3.7) ** 2;
      const d = projection(x) + 0.032;
      const shift = 0.18 * Math.sin(i * 2.3);
      out.quad("peterDoor", b.at(x - w / 2, 30.36, d), b.at(x + w / 2, 30.36, d),
        b.at(x + w / 2 + shift, 31.37, d), b.at(x - w / 2 + shift, 31.37, d), 0.61);
      if (i % 3) b.panel("peterDoor", x, 0.32, 30.35, 30.45, d + 0.008, 0.67);
    }
    for (let i = -76; i <= 76; i++) {
      const x = i * 0.76;
      const d = projection(x);
      b.block(warm, x, 0.4, 32.19, 32.63, d, d + 1.14, 0.93);
    }
  } else b.block(stone, 0, 117, 28.5, 33.6, -0.04, 3.4);
  const peak = bay(out, 0, 113.6);
  for (const s of sides) {
    const a = peak.at(s * 15, 33.6);
    const p = peak.at(0, 41);
    const q = peak.at(s * 15, 33.6, -3.62);
    const r = peak.at(0, 41, -3.62);
    if (s === 1) out.quad(stone, p, a, q, r);
    else out.quad(stone, a, p, r, q);
  }
  out.tri(warm, peak.at(-15, 33.6), peak.at(15, 33.6), peak.at(0, 41), 0.91);
  if (!full) return;
  for (const s of sides) {
    for (const [width, y, high, depth, thickness, shade] of [
      [13.65, 33.72, 40.18, 0.26, 0.55, 0.58], [14.26, 33.84, 40.63, 0.58, 0.24, 0.99], [15.16, 33.76, 41, 0.9, 0.41, 1],
    ] as const) out.stick(stone, peak.at(s * width, y, depth / 2), peak.at(0, high, depth / 2), thickness, depth, [0, 0, 1], shade);
    out.stick(stone, peak.at(-s * 1.62, 34.45, 0.48), peak.at(s * 1.57, 37.79, 0.48), 0.29);
    roundel(peak, stone, warm, s * 1.5, 34.62, 0.4, 0.48, 0.5, 0.36, 0.54, 10);
    for (let i = 0; i < 4; i++) {
      const u = s * (1.31 + 0.37 * Math.sin(i));
      acanthus(peak, u, 34.64 + i * 0.72, 0.32, 0.69, 1.06, s * 0.38);
    }
  }
  peak.block(stone, 0, 30.87, 33.58, 33.94, 0, 1.04);
  roundel(peak, stone, warm, 0, 36.35, 0.32, 1.48, 1.98, 0.44, 0.76, 20);
  roundel(peak, warm, drum, 0, 36.35, 0.65, 0.96, 1.31, 0.3, 0.73, 16);
  for (const u of [-0.51, 0, 0.51]) acanthus(peak, u, 35.7, 0.84, 0.49, 1.2, u * 0.47);
  out.turned(stone, [[0.75, 37.88], [0.85, 38.15], [0.53, 38.4], [0.56, 38.58], [0.14, 39.05]], 0, 114.02, 12);
}

function clock(out: Builder, x: number, full: boolean): void {
  const b = bay(out, x, 110.82);
  const y = 48.55;
  b.block(warm, 0, 7.1, 44.3, 46.31, -1.34, 0.19);
  if (!full) {
    roundel(b, warm, "peterClock", 0, y, 0, 3.07, 3.07, 0.56, 0.76, 10);
    b.block(stone, 0, 1.72, 51.21, 54, -0.62, 0.54);
    return;
  }
  // the carved backing behind each clock, its scrolls, and the tiara over crossed keys
  const outline: readonly (readonly [number, number])[] = [[-4.4, 45.2], [-4.7, 46.6], [-3.6, 47.4], [-3.9, 49], [-3.3, 50.4], [-2.2, 51.6],
    [-0.9, 52.4], [0.9, 52.4], [2.2, 51.6], [3.3, 50.4], [3.9, 49], [3.6, 47.4], [4.7, 46.6], [4.4, 45.2]];
  for (let i = 0; i < outline.length; i++) {
    const [u0, y0] = outline[i]!;
    const [u1, y1] = outline[(i + 1) % outline.length]!;
    out.tri(stone, b.at(0, 48.6, -0.35), b.at(u1, y1, -0.35), b.at(u0, y0, -0.35), 0.9);
    out.quad(stone, b.at(u0, y0, -0.35), b.at(u1, y1, -0.35), b.at(u1, y1, -1.15), b.at(u0, y0, -1.15), 0.8);
    if (i + 1 < outline.length) out.tube(stone, b.at(u0, y0, -0.3), b.at(u1, y1, -0.3), 0.38);
  }
  for (let i = 0; i < 32; i++) {
    const around = (k: number): Vec3 => b.at(3.02 * Math.sin((k * PI) / 16), y + 3.02 * Math.cos((k * PI) / 16), 0.34);
    out.tube(stone, around(i), around(i + 1), 0.5, i % 2 ? 0.93 : 1);
  }
  for (const s of sides) {
    for (const [cu, cy, r] of [[3.75, 46.35, 0.85], [2.75, 51, 0.6]] as const) {
      const curl = (k: number): Vec3 => {
        const t = k * 0.55;
        const out_ = r * (1 - k / 20);
        return b.at(s * (cu + out_ * Math.cos(t)), cy + out_ * Math.sin(t), -0.08);
      };
      for (let k = 0; k < 16; k++) out.tube(stone, curl(k), curl(k + 1), 0.28);
    }
    out.tube(marble, b.at(-1.9 * s, 51.05, 0.05), b.at(1.7 * s, 53.05, 0.05), 0.24);
    out.tube(marble, b.at(1.7 * s, 53.05, 0.05), b.at(2.15 * s, 52.6, 0.05), 0.24);
    for (let k = 0; k < 8; k++) {
      const eye = (j: number): Vec3 => b.at(s * (-2.15 + 0.38 * Math.cos((j * PI) / 4)), 50.9 + 0.38 * Math.sin((j * PI) / 4), 0.05);
      out.tube(marble, eye(k), eye(k + 1), 0.17);
    }
  }
  roundel(b, stone, warm, 0, y, -1.1, 3.22, 3.22, 1.61, 0.84, 32);
  roundel(b, warm, "peterClock", 0, y, 0.24, 2.68, 2.68, 0.41, 0.87, 40);
  roundel(b, gold, glass, 0, y, 0.55, 1.03, 1.03, 0.17, 0.83, 24);
  const dial = (a: number, r: number, d: number): Vec3 => b.at(r * Math.sin(a), y + r * Math.cos(a), d);
  for (let i = 0; i < 60; i++) {
    const a = i * PI / 30;
    out.rib("peterDoor", dial(a, i % 5 === 0 ? 1.37 : 2.01, 0.55), dial(a, 2.22, 0.55), i % 5 === 0 ? 0.14 : 0.047, 0.065, b.normal);
  }
  for (const [a, r] of [[x < 0 ? -1.07 : 0.34, 1.28], [x < 0 ? 2.1 : 3.22, 1.97]] as const) {
    out.stick(gold, dial(a, -0.39, 0.77), dial(a, r, 0.77), 0.13);
  }
  roundel(b, gold, gold, 0, y, 0.72, 0.26, 0.26, 0.14, 0.7, 10);
  for (const s of sides) {
    b.block(stone, 4.6 * s, 3.83, 44.31, 45.19, -1.17, 0.71);
    figure(out, marble, b.at(4.84 * s, 45.19, 0.1), 3.38, -s * 0.98, "full", "out");
    for (let i = 0; i < 4; i++) out.tube(marble, b.at(4.65 * s, 46.49, -0.26),
      b.at((5.44 + 0.29 * i) * s, 48.85 - i * 0.52, -0.46), 0.39, 1 - i * 0.055);
    for (const [u, h, r] of [[3.44, 46.24, 1.06], [3.31, 48.04, 0.63], [2.18, 51.32, 0.74]] as const) {
      roundel(b, stone, warm, u * s, h, -0.32, r, r, 0.88, 0.61, 14);
    }
    out.stick(stone, b.at(2.58 * s, 50.71), b.at(0.54 * s, 52.91), 0.49);
    for (let i = 0; i < 7; i++) {
      const a = 0.46 + i * 0.32;
      acanthus(b, s * 3.04 * Math.sin(a), y + 3.04 * Math.cos(a) - 0.32, 0.24,
        0.71, 0.92, s * 0.58 * Math.sin(a));
    }
    out.stick(marble, b.at(s * 4.57, 47.38, 0.22), b.at(s * 3.02, 48.76, 0.63), 0.37);
    out.stick(marble, b.at(s * 4.43, 46.77, 0.38), b.at(s * 3.71, 45.81, 0.93), 0.68);
  }
  out.turned(stone, [[0.75, 51.9], [1.05, 52.3], [0.78, 52.55], [0.9, 52.8], [0.62, 53.05], [0.7, 53.25], [0.3, 53.6], [0, 53.75]], x, 110.82, 14);
  b.block(stone, 0, 0.15, 53.42, 54, -0.08, 0.08);
}

function saint(out: Builder, x: number, y: number, h: number, i: number): void {
  const centre = x === 0;
  const side = i % 2 ? -1 : 1;
  const b = bay(out, x, 110.3, centre ? -0.06 : 0.38 * Math.sin(i * 2.7));
  const lean = centre ? 0 : 0.25 * Math.cos(i * 1.7);
  const at = (u: number, v: number, d: number) => b.at(u, y + v * h, d);
  const robe = [
    [0, 0.91, 0.64, 0], [0.09, 0.87, 0.61, -lean], [0.36, 0.76, 0.58, lean],
    [0.51, 0.87, 0.62, lean], [0.62, 0.71, 0.5, 0], [0.76, 0.98, 0.59, -lean],
    [0.82, 0.73, 0.46, -lean], [0.85, 0.31, 0.32, -lean],
  ] as const;
  const rows = robe.map(([v, w, depth, offset]) => Array.from({ length: 14 }, (_, j) => {
    const a = j * PI / 7 + side * (v - 0.5) * 0.74;
    const fold = j % 2 ? 0.85 : 1.1;
    return at(offset + w * fold * Math.sin(a), v, depth * fold * Math.cos(a));
  }));
  for (let k = 1; k < rows.length; k++) {
    const lower = rows[k - 1]!;
    const upper = rows[k]!;
    for (let j = 0; j < lower.length; j++) {
      const next = (j + 1) % lower.length;
      out.quad(marble, lower[j]!, lower[next]!, upper[next]!, upper[j]!, j % 2 ? 0.83 : 1);
    }
  }
  const [hx, , hz] = at(-lean, 0.87, 0.09);
  out.turned(marble, [[0.28, y + h * 0.82], [0.27, y + h * 0.86], [0.39, y + h * 0.91],
    [0.41, y + h * 0.962], [0.29, y + h * 0.991], [0, y + h]], hx, hz, 8, (k) => k === 2 ? 0.89 : 1);
  out.tube(marble, at(-lean, 0.925, 0.36), at(-lean + side * 0.05, 0.89, 0.55), 0.2);
  if (i % 3 !== 1) out.tube(marble, at(-lean, 0.9, 0.32), at(-lean, 0.83, 0.46), 0.4, 0.81);
  for (const s of sides) {
    const active = s === side;
    const raised = active && (centre || i === 4 || i === 7 || i === 9);
    const reach = active && (i === 1 || i === 5 || i === 11);
    const shoulder = at(s * 0.69 - lean, 0.765, 0);
    const elbow = at(s * (raised || reach ? 1.24 : 1.01) - lean, raised ? 0.71 : 0.59, 0.28);
    const hand = centre && active ? [1.19, 0.69, 0.24] as const
      : centre ? [-1.47, 0.91, 0.68] as const
      : raised ? [s * 1.51, 0.928, 0.64] as const
      : reach ? [s * 1.94, 0.7, 0.57] as const
      : active ? [s * 0.3, 0.68, 0.79] as const
      : [s * (i % 3 ? 0.76 : 1.04), i % 3 ? 0.46 : 0.56, 0.65] as const;
    const [u, v, d] = hand;
    const wrist = at(u, v, d);
    out.tube(marble, shoulder, elbow, 0.69, 0.96);
    out.tube(marble, elbow, at(s * 0.83, 0.46, 0.17), 0.53, 0.84);
    out.tube(marble, elbow, wrist, 0.43);
    out.tube(marble, wrist, at(u + s * 0.06, v + (raised || centre ? 0.048 : -0.042), d + 0.07), 0.32);
    if (active && !centre && (raised || i === 1 || i === 3)) {
      const tilt = i === 4 ? 0.39 : -0.16;
      out.stick(drum, at(u - tilt * v, 0, d), at(u + tilt * (1.09 - v), 1.09, d), 0.115);
    } else if (!active && !centre && i % 3 === 0) {
      b.block(stone, u * 0.77, 0.77, y + 0.47 * h, y + 0.65 * h, 0.42, 0.78, 0.93);
    }
  }
  for (const v of [0.42, 0.49]) {
    const middle = at(-0.06 * side, v + 0.09, 0.61);
    out.tube(marble, at(-side * 0.76 + lean, v, 0.28), middle, 0.28, 0.94);
    out.tube(marble, middle, at(side * 0.72 - lean, v + 0.28, 0.35), 0.32);
  }
}

function facade(out: Builder, full: boolean): void {
  steps(out, full);
  const b = bay(out, 0, 110);
  if (full) {
    b.block(warm, 0, 82, 0, 2, -18, 0.18);
    for (const s of sides) {
      b.block(stone, 50 * s, 16, 0, 0.31, -18, 0.18);
      for (const x of [39, 54]) pilaster(b, s * x, 3.05, 1.36, false);
    }
  } else b.panel(stone, 0, 116, 0, 28.5, 0);
  for (const [x, span] of [[-45, 11], [-33, 10], [-20, 10], [-8.5, 6], [0, 8], [8.5, 6], [20, 10], [33, 10], [45, 11]] as const) {
    const f = bay(out, x, 110);
    const a = Math.abs(x);
    if (full) {
      portal(f, a === 45, a === 8.5, a === 33, span);
      loggia(f, span, a === 8.5, a === 33, x === 0);
    } else {
      f.panel(a === 33 ? warm : "opening", 0, a === 45 ? 7 : a === 8.5 ? 3 : 5.53, 1, a === 45 ? 13.78 : 10.5, 0.08, 0.72);
      f.panel(a === 33 ? warm : glass, 0, 3.74, 17.37, 25, 0.08, 0.76);
      f.panel(warm, 0, 5.82, 16.3, 17.47, 0.12, 0.68);
    }
  }
  if (full) {
    for (const s of sides) {
      for (const [left, right] of [[4, 5.5], [11.5, 15], [25, 28], [38, 39.5], [50.5, 58]] as const) {
        b.panel("peterTan", s * (left + right) / 2, right - left, left >= 38 ? 0 : 2, 28.6, 0);
        ashlar(b, s > 0 ? left : -right, s > 0 ? right : -left, left >= 38 ? 0 : 2, 28.48, 0.006);
      }
    }
  }
  for (const x of [-27, -16.6, -12.4, -4.8, 4.8, 12.4, 16.6, 27]) {
    if (!full) {
      out.rib(warm, b.at(x, 1), b.at(x, 28.5), 2.83, 2.92, b.normal);
      continue;
    }
    column(out, "peterColumn", [x, 1, 111.5], 27.5, 1.4, "full", { order: "corinthian", segs: 18, taper: 0.91, capital: stone });
    // the drums of a shaft differ a little in colour
    for (let y = 2.1 + 0.9 * Math.abs(Math.sin(x)), i = 0; y < 23; i++) {
      const tall = 2.3 + 1.7 * Math.abs(Math.sin(x * 3.1 + i * 2.3));
      const r = 1.412 - 0.126 * (y + tall / 2 - 2) / 23.4 + 0.035 * Math.sin((Math.PI * (y + tall / 2 - 2)) / 23.4);
      if (i % 2 === 0) out.turned("peterColumn", [[r, y], [r, y + tall]], x, 111.5, 18, () => 0.94);
      y += tall + 0.6;
    }
    b.block(stone, x, 3.74, 1.85, 2.28, -0.39, 3.37);
    for (let i = 0; i < 12; i++) {
      const leaf = radial(out, x, 111.5, i * PI / 6, 1.26);
      acanthus(leaf, 0, 25.55, -0.04, 0.89, 2.31, i % 2 ? 0.24 : -0.24);
      acanthus(leaf, 0.33, 25.33, 0, 0.67, 1.31, 0.07);
      out.tube(stone, leaf.at(-0.28, 27.85, 0.92), leaf.at(0.28, 27.85, 0.92), 0.58);
    }
    b.block(stone, x, 4.41, 28.09, 28.51, -0.62, 3.79);
  }
  attic(out, full);
  entablature(out, full);
  for (const s of sides) clock(out, 47 * s, full);
  const saints = [-55, -38.5, -27, -15.8, -12, -4.8, 0, 6, 13, 17.7, 28, 40, 56];
  saints.forEach((x, i) => {
    const h = x === 0 ? 6 : 5.7;
    const y = x === 0 ? 46.66 : 46.08;
    if (!full) {
      out.stick(marble, [x, 45.45, 110.3], [x, y + h, 110.3], 1.72);
      return;
    }
    b.block(stone, x, 2.21, 44.26, y, -0.86, 1.47);
    b.block(warm, x, 2.43, y - 0.51, y - 0.3, -1, 1.59, 0.78);
    b.block(stone, x, 2.68, y - 0.3, y, -1.08, 1.68);
    saint(out, x, y, h, i);
  });
  b.block("peterDoor", 1.16, 0.23, 46.52, 53.35, 0.48, 0.73);
  b.block("peterDoor", 1.16, 2.46, 51.72, 51.96, 0.47, 0.74);
}

function garland(b: Bay): void {
  const point = (j: number): Vec3 => {
    const t = (j - 5) / 5;
    return b.at(3.16 * t, 74.12 + t * t * 1.44, 0.39 - t * t * 0.24);
  };
  for (let j = 0; j < 10; j++) {
    b.out.tube(warm, point(j), point(j + 1), 0.66 + (j % 2) * 0.19, 0.7 + (j % 2) * 0.23);
    const t = (j - 4.5) / 5;
    acanthus(b, t * 3.16, 73.69 + t * t * 1.44, 0.47 - t * t * 0.24, 0.62, 0.87, 0.41 * t);
  }
  for (const s of sides) {
    roundel(b, stone, warm, s * 3.12, 75.6, -0.19, 0.57, 0.58, 0.69, 0.59, 8);
    b.out.stick(stone, b.at(s * 3.19, 75.43, 0.27), b.at(s * 3.46, 74.09, 0.12), 0.25);
  }
}

function greatDrum(out: Builder, full: boolean): void {
  if (!full) {
    out.turned(drum, [[33, 44], [33, 55], [27, 55], [27, 72], [27.5, 72], [27.5, 77], [26, 77]], 0, CROSSING, 16);
  } else {
    out.turned(drum, [
      [32, 44], [32, 47.08], [33, 47.48], [33, 48.31], [32, 48.31], [32, 53.07],
      [32.5, 53.4], [32.5, 54.12], [33, 54.4], [33, 55], [26.33, 55],
    ], 0, CROSSING, 64, (i) => i === 1 || i === 7 ? 0.68 : 0.94);
    out.prism(drum, ring(16, 27, BAY / 2, 0, CROSSING), 55, 69.1, { top: false, shade: 0.87 });
    out.turned(drum, [
      [26.2, 68.9], [27.28, 69.09], [27.28, 69.56], [27, 69.56], [27, 70.91], [27.64, 71.26],
      [27.64, 71.95], [26.8, 71.95], [26.8, 76.18], [27.28, 76.5], [27.28, 77], [25.9, 77],
    ], 0, CROSSING, 64, (i) => i === 4 || i === 8 ? 0.67 : 0.96);
  }
  for (let i = 0; i < 16; i++) {
    const a = BAY * i;
    const window = radial(out, 0, CROSSING, a, full ? 27 * Math.cos(BAY / 2) : 27);
    const pier = radial(out, 0, CROSSING, a + BAY / 2, 26.5);
    if (!full) {
      window.panel(glass, 0, 3.8, 58, 65.86, 0.1);
      out.rib(stone, pier.at(0, 55, -0.46), pier.at(0, 72, -0.46), 4.84, 4.43, pier.normal);
      continue;
    }
    frame(window, 3.64, 58.09, 65.39, 0, 0.49, glass, 0.74);
    grille(window, 3.62, 58.09, 65.39, 0.09, 6);
    window.block(drum, 0, 5.26, 55, 57.56, -0.03, 0.47);
    pediment(window, 6.36, 66.44, 1.45, 0.56, i % 2 === 0, 0.34);
    pier.block(drum, 0, 4.56, 55, 69, -0.58, 1.74, 0.94);
    pier.block(warm, 0, 5.43, 55, 55.78, -0.14, 4.26);
    for (const s of sides) shaft(pier, s * 1.21, 2.83, 55.78, 69, 0.79, drum, true);
    for (const [y, top, w, d, shade] of [
      [69, 69.61, 5.36, 4.03, 0.85], [69.61, 70.94, 5.05, 3.78, 1],
      [70.94, 71.43, 5.55, 4.34, 0.63], [71.43, 72.05, 5.96, 4.72, 1],
    ] as const) pier.block(drum, 0, w, y, top, -0.6, d, shade);
    pier.block(drum, 0, 1.56, 71.95, 76.92, -0.09, 0.91);
    pier.block(stone, 0, 2.14, 76.04, 77.03, 0, 1.18);
    garland(radial(out, 0, CROSSING, a, 26.78));
  }
}

// Each lead panel has a square dormer at its foot and two oval lights farther up.
function dormers(out: Builder, a: number, profile: Profile): void {
  for (const y of [86, 95, 102]) {
    const i = profile.findIndex((p) => p[1] >= y);
    const [r0, y0] = profile[i - 1]!;
    const [r1, y1] = profile[i]!;
    const slope = (r0 - r1) / (y1 - y0);
    const b = radial(out, 0, CROSSING, a, r0 - (y - y0) * slope);
    if (y === 86) {
      b.block(drum, 0, 2.4, y - 1.08, y + 0.86, -0.61, 0.73);
      frame(b, 1.59, y - 0.67, y + 0.53, 0.73, 0.24, "opening");
      pediment(b, 3.18, y + 1.08, 0.63, 0.92, false, 0.24);
      b.block(rib, 0, 2.74, y + 0.79, y + 1.09, -0.65, 1.13);
      b.panel(rib, 0, 0.078, y - 0.66, y + 0.52, 0.82);
    } else {
      const tilt = Math.atan(slope);
      const big = y === 95;
      const r = big ? 1.53 : 1.01;
      roundel(b, rib, glass, 0, y, -0.07, r, r * 1.12, 0.62, 0.68, 16, tilt);
      const hood = (j: number, scale: number, depth: number) => {
        const t = j * PI / 8;
        const v = r * scale * 1.12 * Math.sin(t);
        return b.at(r * scale * Math.cos(t), y + v * Math.cos(tilt) + depth * Math.sin(tilt),
          v * -Math.sin(tilt) + depth * Math.cos(tilt) - 0.07);
      };
      for (let j = 0; j < 8; j++) {
        out.quad(stone, hood(j, 1.09, 0.42), hood(j + 1, 1.09, 0.42), hood(j + 1, 1.09, 0.91), hood(j, 1.09, 0.91));
        out.quad(rib, hood(j, 1.09, 0.91), hood(j + 1, 1.09, 0.91), hood(j + 1, 0.82, 0.85), hood(j, 0.82, 0.85));
        out.quad(warm, hood(j, 0.82, 0.85), hood(j + 1, 0.82, 0.85), hood(j + 1, 0.82, 0.54), hood(j, 0.82, 0.54), 0.58);
      }
      if (big) {
        roundel(b, drum, "opening", 0, y + 0.26, 0.34, 1.09, 0.94, 0.28, 0.74, 12, tilt);
        b.block(stone, 0, 2.52, y - 0.74, y - 0.47, 0.04, 1.31);
        for (const u of [-0.41, 0, 0.41]) out.stick(rib, b.at(u, y - 0.24, 1.04), b.at(u, y + 0.89, 0.34), 0.085);
      }
    }
  }
}

function greatDome(out: Builder, full: boolean): void {
  const measured: Profile = [[26, 77], [25, 85], [22.6, 92], [18.2, 99], [13.25, 103.2], [8, 106]];
  const profile = full ? curve(measured, 3) : measured;
  const segs = full ? 128 : 32;
  const shell = profile.map(([r, y]) => ring(segs, r, 0, 0, CROSSING).map(([x, z]): Vec3 => [x, y, z]));
  out.skin(lead, shell, { shade: (j, k) => full ? (k % 8 === 4 || k % 8 === 3 ? 0.68 : 0.89 + 0.045 * Math.cos(7 * k + j)) : 1 });
  for (let i = 0; i < 16; i++) {
    const a = BAY * (i + 0.5);
    const b = bay(out, 0, CROSSING, a);
    const section = full
      ? [[-1.11, -0.08], [-1.02, 0.4], [-0.87, 0.91], [-0.35, 0.91], [-0.23, 0.23],
        [0.23, 0.23], [0.35, 0.91], [0.87, 0.91], [1.02, 0.4], [1.11, -0.08]] as const
      : [[-0.7, 0.09], [0.7, 0.09]] as const;
    const rows = profile.map(([r, y], j) => {
      const [ra, ya] = profile[Math.max(0, j - 1)]!;
      const [rb, yb] = profile[Math.min(profile.length - 1, j + 1)]!;
      const t = Math.atan2(ra - rb, yb - ya);
      return section.map(([u, h]) => b.at(u * (0.41 + 0.59 * r / 26), y + h * Math.sin(t), r + h * Math.cos(t)));
    });
    for (let j = 1; j < rows.length; j++) {
      const low = rows[j - 1]!;
      const high = rows[j]!;
      for (let k = 1; k < high.length; k++) {
        const valley = full && k === 5;
        const shade = valley ? 0.48 : full && (k === 4 || k === 6) ? 0.71 : 1;
        out.quad(valley ? lead : rib, low[k - 1]!, low[k]!, high[k]!, high[k - 1]!, shade);
      }
    }
    if (!full) continue;
    for (const k of [-3, -2, -1, 1, 2, 3]) {
      const seam = bay(out, 0, CROSSING, i * BAY + k * BAY / 8);
      for (let j = 1; j < profile.length; j++) {
        const [r0, y0] = profile[j - 1]!;
        const [r1, y1] = profile[j]!;
        out.quad(lead, seam.at(-0.039, y0 + 0.02, r0 + 0.032), seam.at(0.039, y0 + 0.02, r0 + 0.032),
          seam.at(0.039, y1 + 0.02, r1 + 0.032), seam.at(-0.039, y1 + 0.02, r1 + 0.032), 0.61);
      }
    }
    dormers(out, i * BAY, profile);
  }
  if (full) {
    for (let i = 2; i < profile.length - 1; i += 2) {
      const [r, y] = profile[i]!;
      out.turned(lead, [[r + 0.047, y - 0.025], [r + 0.03, y + 0.032]], 0, CROSSING, 128, () => 0.74);
    }
  }
}

function cross(out: Builder, x: number, z: number, base: number, top: number, width: number, bar: number): void {
  out.box(gold, [x - bar / 2, base, z - bar / 2], [x + bar / 2, top, z + bar / 2]);
  const y = top - 0.31 * (top - base);
  out.box(gold, [x - width / 2, y - bar / 2, z - bar * 0.55], [x + width / 2, y + bar / 2, z + bar * 0.55]);
}

function lantern(out: Builder, full: boolean): void {
  if (full) {
    out.turned(drum, [[7.78, 105.86], [8.18, 106.16], [8.18, 106.66], [4.93, 106.66], [4.93, 108], [4.59, 108], [4.59, 115]], 0, CROSSING, 48);
    out.turned("peterDoor", [[8.05, 107.81], [8.05, 108.04], [7.76, 108.04]], 0, CROSSING, 64);
    for (let i = 0; i < 96; i++) {
      const b = radial(out, 0, CROSSING, i * PI / 48, 7.91);
      out.tube("peterDoor", b.at(0, 106.66), b.at(0, 107.94), i % 6 === 0 ? 0.21 : 0.093);
    }
    for (let i = 0; i < 16; i++) {
      const b = radial(out, 0, CROSSING, i * BAY, 4.59);
      b.panel("opening", 0, 1.07, 108.26, 113.12, 0.025);
      for (let j = 0; j < 6; j++) {
        const arch = (k: number) => b.at(0.535 * Math.cos(k * PI / 6), 113.12 + 0.535 * Math.sin(k * PI / 6), 0.025);
        out.tri("opening", b.at(0, 113.12, 0.025), arch(j), arch(j + 1));
      }
      const pair = radial(out, 0, CROSSING, (i + 0.5) * BAY, 5.51);
      pair.block(drum, 0, 1.38, 106.66, 108.07, -1.21, 0.58);
      for (const s of sides) shaft(pair, s * 0.365, 0, 108.07, 115, 0.252, stone);
      pair.block(stone, 0, 1.54, 114.88, 115.44, -1.21, 0.65);
      pair.block(drum, 0, 0.74, 115.38, 117.92, -1.38, -0.39);
      pair.block(stone, 0, 0.94, 117.76, 118.19, -1.23, -0.14);
      const [x, , z] = pair.at(0, 0, -0.57);
      out.turned(stone, [[0.38, 118.17], [0.2, 118.53], [0.36, 118.86], [0.15, 119.25],
        [0.41, 119.49], [0.41, 119.64], [0.17, 119.72], [0, 120.14]], x, z, 7, (j) => j === 3 ? 0.67 : 1);
    }
    out.turned(drum, [[4.56, 114.83], [5.9, 115.21], [5.9, 115.72], [4.82, 116], [4.65, 117.54], [5, 117.79], [5, 118.08], [3.94, 118.08]], 0, CROSSING, 48);
    dome(out, lead, [[4.73, 116], [4.04, 118], [3.11, 119.56], [2.12, 121.46], [1.42, 123.31], [1, 125.48]], 0, CROSSING, "full",
      { segs: 48, ribs: { material: rib, width: 0.22, depth: 0.28, count: 16, turn: BAY / 2 } });
    out.turned(drum, [[1.02, 125.06], [1.28, 125.38], [1.28, 125.67], [0.68, 125.79], [0.68, 126.56]], 0, CROSSING, 24);
  } else {
    out.turned(drum, [[8, 106], [8, 108], [5.7, 108], [5.7, 115], [4.75, 116], [2.23, 121], [0.83, 126.48]], 0, CROSSING, 12);
    for (let i = 0; i < 12; i++) radial(out, 0, CROSSING, i * PI / 6, 5.72).panel("opening", 0, 1.52, 108.1, 114.6, 0.03);
  }
  const n = full ? 12 : 4;
  const ball = Array.from({ length: n + 1 }, (_, i): Point => {
    const a = PI * (i / n - 0.5);
    return [1.25 * Math.cos(a), 127.48 + 1.25 * Math.sin(a)];
  });
  dome(out, gold, ball, 0, CROSSING, full ? "full" : "light", { segs: full ? 24 : 8 });
  cross(out, 0, CROSSING, 128.51, HEIGHT, 2.63, full ? 0.24 : 0.36);
}

function chapel(out: Builder, x: number, full: boolean): void {
  const z = -2;
  if (full) {
    out.turned(drum, [[8.97, 44], [8.97, 45.38], [9.43, 45.67], [9.43, 46], [0, 46]], x, z, 32);
    const w = 2 * 8.2 * Math.tan(BAY);
    for (let i = 0; i < 8; i++) {
      const a = i * 2 * BAY;
      const b = radial(out, x, z, a, 8.2);
      archWall(out, drum, b.at(-w / 2, 46), b.at(w / 2, 46), {
        width: 3.57, spring: 6.5, sill: 0.55, top: 9.92, depth: 1.72, revealShade: 0.56,
        moulding: { material: stone, width: 0.29, depth: 0.24 },
      }, "full");
      const inner = 6.48 * Math.tan(BAY);
      archWall(out, warm, b.at(inner, 46, -1.72), b.at(-inner, 46, -1.72),
        { width: 3.57, spring: 6.5, sill: 0.55, top: 9.92, depth: 0, shade: 0.54 }, "full");
      const corner = radial(out, x, z, a + BAY, 8.64);
      for (const s of sides) shaft(corner, s * 0.77, 0.27, 46, 55.92, 0.51, drum);
      corner.block(stone, 0, 3.17, 55.87, 56.53, -1.08, 1.32);
      corner.block(stone, 0, 1.29, 56.53, 58.09, -1.51, 0.29);
      b.panel(warm, 0, 4.91, 56.7, 57.68, 0.06, 0.71);
    }
    out.turned(drum, [[0, 55.9], [9.44, 55.9], [9.44, 56.5], [8.23, 56.5], [8.23, 57.64], [8.58, 57.86], [8.58, 58.14], [7.63, 58.14]], x, z, 32);
    dome(out, lead, curve([[7.7, 58], [7.45, 60.46], [6.43, 62.84], [4.54, 64.63], [2.07, 66]], 2),
      x, z, "full", { segs: 32, ribs: { material: rib, count: 8, turn: BAY, width: 0.37, depth: 0.31 } });
    out.turned(drum, [[2.07, 65.96], [2.4, 66.34], [2.4, 66.64], [1.36, 66.64], [1.36, 70.13], [2.06, 70.13], [2.06, 70.6], [1.58, 70.95], [1.58, 72]], x, z, 16);
    for (let i = 0; i < 8; i++) {
      const b = radial(out, x, z, 2 * BAY * i, 1.36);
      b.panel(glass, 0, 0.89, 66.67, 69.95, 0.025);
      const pier = radial(out, x, z, (2 * i + 1) * BAY, 1.79);
      out.tube(stone, pier.at(0, 66.64), pier.at(0, 70.13), 0.39);
    }
    dome(out, lead, [[1.61, 71.9], [0.83, 72.97], [0.27, 74.33]], x, z, "full",
      { segs: 16, ribs: { material: rib, count: 8, width: 0.12, depth: 0.13 } });
  } else {
    out.turned(drum, [[9, 44], [9, 58], [7.7, 58]], x, z, 8);
    for (let i = 0; i < 8; i++) radial(out, x, z, 2 * BAY * i, 9).panel("opening", 0, 3.4, 46, 54, 0.01);
    out.turned(lead, [[7.7, 58], [6.74, 62], [4.14, 65], [2, 66]], x, z, 8);
    out.turned(drum, [[2, 66], [2, 71], [0.26, 74.38]], x, z, 6);
  }
  cross(out, x, z, 74.22, 76, 1.04, 0.14);
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  body(out, full);
  roofs(out, full);
  facade(out, full);
  greatDrum(out, full);
  greatDome(out, full);
  lantern(out, full);
  for (const s of sides) chapel(out, s * 38.7, full);
  return out.done();
}

export const stPetersBasilica: Landmark = {
  id: "st-peters-basilica",
  name: { en: "St. Peter's Basilica", ja: "サン・ピエトロ大聖堂" },
  place: { en: "Vatican City", ja: "バチカン市国" },
  year: 1626,
  height: HEIGHT,
  heightSource: { en: "Vatican: 133.30 m from street level to the top of the cross", ja: "バチカン公式サイト：地上から十字架の先まで133.30m" },
  at: { lon: 12.45333, lat: 41.90222 },
  turn: 90,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Alvesgaspar (CC BY-SA 4.0), Jebulon (CC0), BEntley314 (CC0), Rabax63 (CC BY-SA 4.0) and lafiguradelpadre Congreso (CC BY 2.0), Wikimedia Commons, the section in C. H. Moore, Character of Renaissance Architecture (public domain) and the plan by Etienne (Li) (CC BY-SA 3.0). Sizes from the Vatican's website.",
      ja: "Alvesgaspar（CC BY-SA 4.0）、Jebulon（CC0）、BEntley314（CC0）、Rabax63（CC BY-SA 4.0）、lafiguradelpadre Congreso（CC BY 2.0）の写真（ウィキメディア・コモンズ）、C. H. Moore『Character of Renaissance Architecture』の断面図（パブリックドメイン）、Etienne (Li) の平面図（CC BY-SA 3.0）をなぞって作成。寸法はバチカン公式サイトによります",
    },
    basedOn: {
      en: "The view from St. Peter's Square, with the two clocks and thirteen statues above the five entrances, the two chapel domes and the sixteen ribs rising to the lantern of the great dome.",
      ja: "サン・ピエトロ広場から見た姿。5つの入口の上に2つの時計と13体の像が並びます。奥には礼拝堂のドームが2つあり、大ドームの上の頂塔（ランタン）まで16本のリブが伸びています",
    },
  },
  tags: ["monument", "church", "vatican"],
  status: "real",
  setting: { surroundings: "plaza", light: "flood", lamp: "#ffe5be" },
  build,
};

