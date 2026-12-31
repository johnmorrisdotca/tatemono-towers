import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

const face = "jinpingIDamFace";
const back = "jinpingIDamBack";
const crest = "jinpingIDamCrest";
const pier = "jinpingIDamPier";
const gate = "jinpingIDamGate";
const steel = "jinpingIDamSteel";
const crane = "jinpingIDamCrane";
const hoist = "jinpingIDamHoist";
const road = "jinpingIDamRoad";
const glass = "jinpingIDamGlass";
const lamp = "jinpingIDamLamp";
const rock = "jinpingIDamRock";
const ledge = "jinpingIDamLedge";
const slate = "jinpingIDamSlate";
const scrub = "jinpingIDamScrub";
const lake = "jinpingIDamLake";
const river = "jinpingIDamRiver";
const wake = "jinpingIDamWake";
const jet = "jinpingIDamJet";
const foam = "jinpingIDamFoam";
const sides = [-1, 1];
const half = 568.6 / 2;
const radius = 302;
const deck = 256;
const pool = deck - 5;
const height = 271;
const pi = Math.PI;

function grain(i: number, j: number): number {
  const v = Math.sin(i * 73.174 + j * 19.637) * 43127.17;
  return v - Math.floor(v);
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

// The centre line bows upstream. The crown cantilever thickens towards the toe.
function arc(s: number, y: number, d: number): Vec3 {
  const a = s / radius;
  return [(radius - d) * Math.sin(a), y, radius - 65 - (radius - d) * Math.cos(a)];
}

function depth(s: number, y: number, upstream = false): number {
  const t = 1 - y / deck;
  const bend = 9 * t * (s / 200) ** 2 - 5.7 * Math.sin(pi * t);
  return bend + (upstream ? -8 + 4 * t * t : 8 + 49 * t * t);
}

function wall(s: number, y: number, offset = 0): Vec3 {
  return arc(s, y, depth(s, y) + offset);
}

function stations(full: boolean): number[] {
  const right = [0];
  if (full) {
    for (let i = 0; i < 15; i++) {
      const a = right[right.length - 1]!;
      const b = i < 3 ? a + 20 : 60 + (half - 60) * (i - 2) / 12;
      right.push(a + 0.8 + grain(i, 0), a + 4, mix(a, b, 0.4), mix(a, b, 0.6), b - 4, b - 0.14, b);
    }
  } else {
    right.push(4, 16, 20, 24, 36, 40, 44, 84, 124, 164, 204, 244, half);
  }
  return [...right.slice(1).reverse().map((s) => -s), ...right];
}

function shell(out: Builder, full: boolean): void {
  const ss = stations(full);
  const yy = [0];
  for (const top of [68, 136, 146, 197, 235, 252, deck]) {
    const base = yy[yy.length - 1]!;
    const n = full ? Math.ceil((top - base) / 4.4) : 1;
    for (let k = 1; k <= n; k++) {
      const y = mix(base, top, k / n);
      if (full) yy.push(y - 0.065);
      yy.push(y);
    }
  }
  for (let i = 1; i < ss.length; i++) {
    const a = ss[i - 1]!;
    const b = ss[i]!;
    const mid = Math.abs((a + b) / 2);
    const seam = b - a < 0.2;
    const panel = Math.floor((i - 1) / 7);
    const runoff = grain(i, 14);
    for (let j = 1; j < yy.length; j++) {
      const lo = yy[j - 1]!;
      const hi = yy[j]!;
      if (lo >= 235 && hi <= 252 && ((mid > 4 && mid < 16) || (mid > 24 && mid < 36))) continue;
      if (lo >= 136 && hi <= 146 && Math.abs(mid - 20 * Math.round(mid / 20)) < 4 && mid < 44) continue;
      const damp = Math.exp(-lo / 29) * 0.23 + (lo < 136 && mid < 46 ? 0.1 * Math.exp((lo - 136) / 39) : 0);
      let tone = 0.98 - damp;
      if (full) {
        tone -= 0.055 * grain(panel, 7) + 0.045 * grain(panel, j) + 0.022 * grain(i, j);
        tone -= runoff ** 5 * (0.085 + 0.07 * Math.cos(lo / 25 + i));
        if (grain(panel, j) > 0.968) tone += 0.085;
        if (hi - lo < 0.1) tone *= 0.77;
        if (seam) tone *= 0.53;
      }
      out.quad(face, wall(a, lo), wall(b, lo), wall(b, hi), wall(a, hi), tone);
      if (!full || seam || hi - lo < 1 || grain(i, j + 9) < 0.68) continue;
      const x = mix(a, b, 0.08 + 0.54 * grain(i, j));
      const w = (b - a) * (0.04 + 0.26 * grain(j, i));
      const y = mix(lo, hi, grain(i + 6, j) * 0.86);
      out.quad(face, wall(x, y, 0.035), wall(x + w * 0.24, y + 0.12, 0.035),
        wall(x + w, hi, 0.035), wall(x, hi, 0.035), tone * (runoff > 0.82 ? 0.78 : 0.925));
    }
    out.quad(full ? crest : road, arc(a, deck, -8), arc(a, deck, 8), arc(b, deck, 8), arc(b, deck, -8));
  }

  const rear = (s: number, y: number) => arc(s, y, depth(s, y, true));
  for (let i = 1; i < ss.length; i++) {
    const a = ss[i - 1]!;
    const b = ss[i]!;
    let lo = 0;
    for (const hi of full ? [64, 128, 192, 239, pool, deck] : [pool, deck]) {
      out.quad(back, rear(b, lo), rear(a, lo), rear(a, hi), rear(b, hi), hi <= pool ? 0.72 : 0.96);
      lo = hi;
    }
    const l = arc(a, pool, 0);
    const r = arc(b, pool, 0);
    out.quad(lake, [l[0], pool, -198], l, r, [r[0], pool, -198]);
  }
  for (const side of sides) {
    const s = side * half;
    const end = (y: number, k: number) => k * side > 0 ? wall(s, y) : rear(s, y);
    out.quad(back, end(0, 1), end(0, -1), end(deck, -1), end(deck, 1));
  }
}

// The flip buckets narrow and turn up at their downstream lips.
function outlet(out: Builder, full: boolean, s: number, high: boolean, open: boolean): void {
  const y = high ? 235 : 136;
  const h = high ? 17 : 10;
  const w = high ? 6 : 4;
  const p = (x: number, v: number, d: number) => wall(s + x, y + v, d);
  const inside = high ? -10 : -15;
  const rim = (d: number) => [p(-w, 0, d), p(w, 0, d), p(w, h, d), p(-w, h, d)];
  const mouth = rim(0);
  const leaf = rim(inside);
  for (let i = 0; i < 4; i++) {
    const k = (i + 1) % 4;
    out.quad(pier, mouth[i]!, mouth[k]!, leaf[k]!, leaf[i]!, i === 0 ? 0.8 : i === 2 ? 0.32 : 0.54);
  }
  out.quad(gate, leaf[0]!, leaf[1]!, leaf[2]!, leaf[3]!, open ? 0.23 : 0.69);
  if (full) {
    for (let v = open ? 5 : 0.6; v < h; v += 1.45) {
      out.stick(gate, p(-w, v, inside + 0.2), p(w, v, inside + 0.2), 0.55, 0.22);
    }
    for (const side of sides) {
      for (const d of [inside + 1.1, -2.2]) {
        out.stick(steel, p(side * (w - 0.12), 0, d), p(side * (w - 0.12), h, d), 0.36, 0.44);
      }
      out.stick(pier, p(side * (w + 0.52), 0, 0.25), p(side * (w + 0.52), h, 0.25), 1.16, 1.6);
    }
    out.stick(crest, p(-w - 1.1, h + 0.48, 0.4), p(w + 1.1, h + 0.48, 0.4), 1.7, 1.05);
  }
  const length = high ? 16 : 7;
  const count = full ? 9 : 2;
  const bucket = (i: number, k: number, lift: number) => {
    const t = i / count;
    const drop = high ? -8 * t * t * (3 - 2 * t) + 1.1 * t ** 5 : -0.65 * t + 1.1 * t * t;
    return p(k * (w - t * 0.56), drop + lift, t * length - 0.2);
  };
  for (let i = 0; i < count; i++) {
    const a = (x: number, v: number) => bucket(i, x, v);
    const b = (x: number, v: number) => bucket(i + 1, x, v);
    out.quad(pier, a(-1, 0), b(-1, 0), b(1, 0), a(1, 0), 0.85);
    out.quad(pier, a(-1, -2), a(1, -2), b(1, -2), b(-1, -2), 0.58);
    for (const side of sides) {
      const l = side < 0 ? a : b;
      const r = side < 0 ? b : a;
      const rise = high ? 3.2 : 1.45;
      out.quad(pier, l(side, -2), r(side, -2), r(side, rise), l(side, rise));
      if (full) {
        const k = side * (1 - 0.66 / w);
        out.quad(pier, r(k, 0), l(k, 0), l(k, rise), r(k, rise), 0.76);
        out.quad(crest, l(side, rise), r(side, rise), r(k, rise), l(k, rise));
        if (i === count - 1) {
          const left = Math.min(side, k);
          const right = Math.max(side, k);
          out.quad(crest, b(left, 0), b(right, 0), b(right, rise), b(left, rise));
        }
      }
    }
    if (i === count - 1) out.quad(crest, b(-1, -2), b(1, -2), b(1, 0), b(-1, 0));
  }
}

function roadway(out: Builder): void {
  const segments = 216;
  for (let i = 0; i < segments; i++) {
    const a = half * (2 * i / segments - 1);
    const b = half * (2 * (i + 1) / segments - 1);
    const strip = (m: MaterialName, y: number, l: number, r: number) =>
      out.quad(m, arc(a, y, l), arc(a, y, r), arc(b, y, r), arc(b, y, l));
    strip(road, deck + 0.04, -3.6, 4.8);
    if (i % 3 === 0) strip(crest, deck + 0.07, 0.51, 0.68);
    for (const side of sides) {
      const z = side * 7.72;
      const beam = (m: MaterialName, d: number, v: number, w: number, h: number) =>
        out.stick(m, arc(a, deck + v, d), arc(b, deck + v, d), w, h);
      beam(crest, z, -0.34, 1.14, 1.25);
      beam(steel, z, 1.39, 0.115, 0.115);
      beam(steel, z, 0.86, 0.074, 0.074);
      out.stick(steel, arc(a, deck + 0.18, z), arc(a, deck + 1.41, z), 0.115);
      strip(crest, deck + 0.07, 0.6 + side * 3.91, 0.75 + side * 3.91);
      if (Math.abs(a) < 100) beam(gate, -1.45 + side * 5.4, 0.16, 0.21, 0.28);
    }
    if (i % 10 === 3 && Math.abs(a) > 60 && Math.abs(a) < 265) {
      const p = (v: number, z: number) => arc(a, deck + v, z);
      out.stick(steel, p(0, 6.35), p(0.95, 6.35), 0.32);
      out.tube(steel, p(0.9, 6.35), p(7.5, 6.35), 0.16);
      out.tube(steel, p(7.47, 6.35), p(8.3, 4.18), 0.12);
      out.stick(lamp, p(8.28, 4.6), p(8.28, 3.45), 0.46, 0.24);
    }
  }
}

function gantry(out: Builder, full: boolean, s: number, small: boolean): void {
  const paint = small ? hoist : crane;
  const scale = small ? 0.71 : 1;
  const p = (x: number, v: number, z: number) => arc(s + x * scale, deck + v * scale, z - 1.45);
  for (const side of sides) {
    for (const d of sides) {
      out.stick(paint, p(side * 7, 0, d * 5.4), p(side * 5, 11, d * 5.4), 1.04 * scale);
      if (!full) continue;
      out.stick(gate, p(side * 5.4, 0.57, d * 5.4), p(side * 8.5, 0.57, d * 5.4), 0.71, 0.87);
      out.stick(paint, p(side * 6.7, 1.7, d * 5.4), p(side * 5.1, 10, -d * 5.4), 0.29);
      out.stick(steel, p(side * 5.3, 9.8, d * 5.4), p(side * 8.9, 11.75, d * 5.4), 0.27);
    }
    out.stick(paint, p(-9, 11.4, side * 5.4), p(9, 11.4, side * 5.4), 1.26, 1.8 * scale);
    out.stick(paint, p(side * 5, 11, -5.9), p(side * 5, 11, 5.9), 1.08, 1.5 * scale);
    if (full) {
      for (let i = -9; i < 9; i++) {
        out.stick(steel, p(i, 12.26, side * 5.9), p(i, 13.26, side * 5.9), 0.07);
      }
      out.stick(steel, p(-9, 13.26, side * 5.9), p(9, 13.26, side * 5.9), 0.09);
      out.stick(steel, p(side * 1.3, 5, -3.6), p(side * 1.3, 12, -3.6), 0.09);
    }
  }
  out.stick(paint, p(0, 12.42, -6), p(0, 12.42, 6), 6 * scale, 0.6 * scale);
  out.stick(crest, p(-2.5, 13.75, -2), p(2.5, 13.75, -2), 5, 2.5 * scale);
  if (!full) return;
  out.stick(hoist, p(-1.7, 5, -3.6), p(1.7, 5, -3.6), 0.72, 0.82);
  out.stick(glass, p(-2.2, 13.8, 0.53), p(2.2, 13.8, 0.53), 0.17, 1.2 * scale);
  out.stick(glass, p(6.3, 10.1, 3), p(6.3, 10.1, 5.5), 2.1 * scale, 2.25 * scale);
  out.stick(paint, p(6.3, 9, 2.7), p(6.3, 9, 5.6), 2.3 * scale, 0.4);
  for (let i = 0; i < 26; i++) {
    const v = 1 + 0.36 * i;
    out.stick(steel, p(7.45 - v * 2 / 11, v, 5), p(7.45 - v * 2 / 11, v, 5.82), 0.085);
  }
}

function discharge(out: Builder, full: boolean, side: number): void {
  const [x, y, z] = wall(side * 20, 137.78, -6);
  const reach = 191;
  const stream = (t: number, u: number, v: number): Vec3 => {
    const slope = (18 - 2 * (y + 18) * t) / reach;
    const spread = (1.88 + 7.8 * t * t) / Math.sqrt(1 + slope * slope);
    return [x - side * 6 * t + u * (2.68 + 9 * t ** 1.85),
      Math.max(0.08, (1 - t) * (y + (y + 18) * t) + v * spread * Math.min(1, 15 * (1 - t))),
      z + reach * t - slope * v * spread];
  };
  const steps = full ? 38 : 9;
  const around = full ? 14 : 6;
  const rows = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    return Array.from({ length: around }, (_, j) => {
      const angle = 2 * pi * j / around;
      const r = 1 + (grain(i, j + side) - 0.5) * t * 0.36;
      return stream(t, r * Math.cos(angle), r * Math.sin(angle));
    });
  });
  out.skin(jet, rows, { shade: (i, j) => 0.91 + 0.09 * grain(i, j) });
  for (let i = 0; i < (full ? 39 : 3); i++) {
    const a = 2 * pi * grain(i, side);
    const d = 0.16 + grain(21, i) * 0.93;
    const n = full ? 19 : 6;
    const sheet = Array.from({ length: n + 1 }, (_, j) => {
      const t = j / n;
      const r = 1.01 + d * t ** 1.4 + 0.16 * t * grain(i, j);
      const angle = a + 0.11 * Math.sin(t * 10 + i);
      const width = (full ? 0.032 + grain(i, 27) * 0.17 : 0.5) * (1 - t * 0.45);
      return [angle, angle + width].map((k) => stream(t, r * Math.cos(k), r * Math.sin(k)));
    });
    out.skin(i % 3 === 0 ? jet : foam, sheet, { closed: false });
  }
  const [cx, , cz] = stream(1, 0, 0);
  const count = full ? 40 : 9;
  for (let i = 0; i < (full ? 4 : 2); i++) {
    const ripple = (j: number): Vec3 => {
      const a = 2 * pi * (j % count) / count;
      const r = (1 - 0.18 * i) * (0.87 + 0.19 * grain(j % count, i));
      return [cx + 29 * Math.cos(a) * r, 0.14 + i * 0.065, cz + 9 - 46 * Math.sin(a) * r];
    };
    for (let j = 0; j < count; j++) {
      out.tri(i === 0 ? wake : i % 2 ? foam : jet, [cx, 0.14 + i * 0.065, cz + 9], ripple(j), ripple(j + 1));
    }
  }
  if (!full) return;
  for (let i = 0; i < 86; i++) {
    const a = i * 2.4;
    const r = 3 + 19 * grain(i, side);
    const x0 = cx + r * Math.cos(a);
    const z0 = cz + r * 1.35 * Math.sin(a);
    const h = (1 - r / 24) * (3 + 13 * grain(i, 32));
    const tuft = (j: number, t: number): Vec3 => {
      const k = j * pi / 3;
      const b = (1 - t * 0.87) * (1.4 + grain(i, j) * 3.4);
      return [x0 + b * Math.sin(k) + t * h * Math.cos(a) * 0.56,
        0.08 + t * h, z0 + b * Math.cos(k) + h * t * (0.7 + Math.sin(a))];
    };
    for (let j = 0; j < 6; j++) {
      out.quad(i % 4 ? foam : jet, tuft(j, 0), tuft((j + 1) % 6, 0), tuft((j + 1) % 6, 1), tuft(j, 1));
      if (j > 0 && j < 5) out.tri(foam, tuft(0, 1), tuft(j, 1), tuft(j + 1, 1));
    }
  }
}

// Narrow shelves in the gorge widen into the high banks of the reservoir.
function gorge(out: Builder, full: boolean): void {
  const runs = [-236, -204, -190, -104, -42, 10, 57, 88, 132, 175, 209, 236];
  const section = [[0, 0], [51, 0], [72, 23], [101, 63], [113, 87], [142, 122],
    [173, 174], [205, 222], [222, 245], [235, 262], [264, 265], [296, 202], [342, 0]] as const;
  const across = full ? 4 : 1;
  const along = full ? 7 : 1;
  for (const side of sides) {
    const bank = (i: number, j: number): Vec3 => {
      const u = i / across;
      const v = j / along;
      const m = Math.min(section.length - 2, Math.floor(u));
      const k = Math.min(runs.length - 2, Math.floor(v));
      const end = section[m + 1]!;
      const start = section[m]!;
      const x = mix(start[0], end[0], u - m);
      const z = mix(runs[k]!, runs[k + 1]!, v - k);
      const bench = side < 0 && z >= 82 && z <= 178;
      const profile = (index: number, h: number) => {
        if (side > 0 && z >= 88 && z <= 141 && index === 2) return 3;
        if (bench && index === 2) return 9;
        if (bench && index === 3) return 14;
        return h;
      };
      const y = mix(profile(m, start[1]), profile(m + 1, end[1]), u - m);
      const rear = z < -204 ? 265 : Math.max(0, 265 - (z + 204) * 1.64);
      const fade = Math.min(1, (236 + z) / 32, (236 - z) / 27);
      const cut = Math.max(0, Math.min(1, (z - 61) / 150));
      const bankHeight = y * (1 - cut * (side > 0 ? 0.32 : 0.46));
      const ridge = Math.max(bankHeight, rear * Math.min(1, (342 - x) / 78));
      const relief = Math.min(1, y / 39, Math.max(0, (263 - y) / 42), (342 - x) / 35);
      const gully = Math.sin(z / 15 + x / 25 + side) + 0.65 * Math.sin(z / 8 - x / 31);
      const rough = grain(i * side, j) - 0.5;
      const dz = j % along === 0 ? 0 : (grain(j, side * i) - 0.5) * 1.7;
      const dx = i === 0 || x >= 235 ? 0 : (3.1 * Math.sin(z / 24 + side) + 2.2 * rough) * Math.min(1, x / 48);
      const detail = relief * (gully * 7.6 + rough * 12) + (y > 259 ? 2.2 * Math.cos(z / 14 + side) : 0);
      return [side * (x + dx), Math.max(0, Math.min(268, ridge + detail)) * fade, z + dz];
    };
    for (let i = 1; i <= (section.length - 1) * across; i++) {
      for (let j = 1; j <= (runs.length - 1) * along; j++) {
        const a = bank(i - 1, j - 1);
        const b = bank(i - 1, j);
        const c = bank(i, j);
        const d = bank(i, j - 1);
        const y = (a[1] + b[1] + c[1] + d[1]) / 4;
        if (y === 0) continue;
        const slope = Math.abs(d[1] + c[1] - a[1] - b[1]) / (2 * Math.abs(d[0] - a[0]));
        const strata = Math.sin(0.15 * y + a[2] * 0.047 + side);
        const g = grain(i, side * j);
        const m = y > 155 && slope < 0.67 && g < 0.53 ? scrub :
          slope > 2.35 || strata < -0.84 ? slate : slope < 0.76 || strata > 0.93 ? ledge : rock;
        const shade = 0.75 + g * 0.18 + 0.07 * strata;
        const facet = (p: Vec3, q: Vec3, r: Vec3, tone: number) => {
          if (side > 0) out.tri(m, p, q, r, tone);
          else out.tri(m, r, q, p, tone);
        };
        if (g > 0.54) {
          facet(a, b, c, shade);
          facet(c, d, a, shade * 0.92);
        } else {
          facet(a, b, d, shade * 0.96);
          facet(b, c, d, shade);
        }
      }
    }
  }
  out.quad(river, [-107, 0.08, -27], [-107, 0.08, 236], [107, 0.08, 236], [107, 0.08, -27]);
  out.quad(river, [-107, 0, 236], [107, 0, 236], [107, 0.08, 236], [-107, 0.08, 236]);
  if (!full) return;
  for (let i = 0; i < 260; i++) {
    const x = (grain(i, 1) - 0.5) * 96;
    const z = -5 + grain(i, 2) * 232;
    const length = Math.min(235 - z, 1.5 + 11 * grain(i, 3));
    out.tri(wake, [x, 0.105, z], [x + 0.6, 0.105, z + length], [x + 0.55, 0.105, z + length * 0.35], 0.83);
  }
}

function riverside(out: Builder, full: boolean): void {
  out.box(pier, [-103, 0, 91], [-59, 17, 169], 0.82, "-y");
  out.box(crest, [-96, 17, 100], [-70, 36, 159], 0.94, "-y");
  out.box(steel, [-97, 36, 99], [-69, 37, 160]);
  out.box(glass, [-70.2, 25, 102], [-69.8, 34, 157], 0.82);
  out.box(gate, [-90, 17, 158.8], [-79, 29, 159.2]);
  if (full) {
    for (let i = 0; i <= 11; i++) {
      const z = 102 + i * 5;
      out.block(pier, [-70.2, 17, z - 0.38], [0.94, 0, 0], [0, 19, 0], [0, 0, 0.76]);
      if (i === 11) continue;
      for (let k = 1; k <= 3; k++) {
        out.stick(steel, [-69.7, 25, z + 1.25 * k], [-69.7, 34, z + 1.25 * k], 0.11);
      }
      if (i % 4 === 1) out.box(lamp, [-69.84, 30.6, z + 1.34], [-69.78, 33.9, z + 2.45], 0.78);
      out.box(gate, [-70.1, 17, z + 0.86], [-69.87, 21.5, z + 4.1]);
      out.box(steel, [-70, 21.5, z + 0.56], [-68.7, 21.84, z + 4.4]);
    }
    for (const y of [25, 27.9, 30.5, 34]) out.stick(steel, [-69.72, y, 102], [-69.72, y, 157], 0.16);
    for (let i = 0; i < 7; i++) {
      out.box(glass, [-95 + i * 3.5, 30, 158.9], [-92.25 + i * 3.5, 34, 159.13]);
      out.box(road, [-90, 18 + 1.5 * i, 159.1], [-79, 18.12 + 1.5 * i, 159.24]);
    }
    for (let i = 0; i < 80; i++) {
      const z = 142 - i * 0.34;
      const h = (i + 1) * 17 / 80;
      out.block(pier, [-59.2, 0, z - 0.34], [3.7, 0, 0], [0, h, 0], [0, 0, 0.34]);
      if (i % 5 === 4) out.stick(steel, [-55.7, h, z], [-55.7, h + 1, z], 0.085);
    }
    out.stick(steel, [-55.7, 1.21, 142], [-55.7, 18, 115.14], 0.13);
    for (let i = 0; i < 26; i++) {
      const z = 92 + i * 3;
      out.stick(steel, [-59.4, 17, z], [-59.4, 18.15, z], 0.11);
      if (i < 25 && i !== 8) out.stick(steel, [-59.4, 18.12, z], [-59.4, 18.12, z + 3], 0.12);
    }
  }

  const n = full ? 24 : 6;
  const point = (i: number, r: number, x: number): Vec3 => [x, 15 + r * Math.sin(pi * i / n), 117 + r * Math.cos(pi * i / n)];
  out.box(pier, [58, 0, 103], [99, 5, 131], 0.84, "-y");
  out.box(gate, [72, 5, 108], [91, 15, 126], 0.26);
  for (const z of [105, 126]) out.box(pier, [64, 5, z], [93, 15, z + 3]);
  for (let i = 0; i < n; i++) {
    const p = (r: number, x: number) => point(i, r, x);
    const q = (r: number, x: number) => point(i + 1, r, x);
    out.quad(crest, p(12, 64), q(12, 64), q(9, 64), p(9, 64));
    out.quad(pier, p(12, 64), p(12, 94), q(12, 94), q(12, 64));
    out.quad(pier, p(9, 64), q(9, 64), q(9, 73), p(9, 73), 0.48);
    out.tri(gate, [72, 15, 117], p(9, 72), q(9, 72), 0.26);
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  gorge(out, full);
  shell(out, full);
  for (const s of [-30, -10, 10, 30]) outlet(out, full, s, true, false);
  for (const s of [-40, -20, 0, 20, 40]) outlet(out, full, s, false, Math.abs(s) === 20);
  for (const side of sides) discharge(out, full, side);
  if (full) roadway(out);
  gantry(out, full, -29, false);
  gantry(out, full, 56, true);
  riverside(out, full);
  return out.done();
}

export const jinpingIDam: Landmark = {
  id: "jinping-i-dam",
  name: { en: "Jinping-I Dam", ja: "錦屏第一ダム" },
  place: { en: "China", ja: "中国" },
  year: 2013,
  status: "real",
  height,
  heights: { architectural: 305 },
  heightSource: { en: "English Wikipedia", ja: "ウィキペディア英語版" },
  at: { lon: 101.63083333, lat: 28.18277778 },
  turn: 65,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Our own model from the written description in English Wikipedia",
      ja: "ウィキペディア英語版の文章の説明をもとに作った独自のモデルです",
    },
    basedOn: {
      en: "We followed the description of the double-curved arch, four crest gates and five lower outlets and estimated the height above the river.",
      ja: "縦にも横にも曲がるアーチと上の4つの水門、下の5つの放水口の説明をもとに、川からの高さを見積もりました。",
    },
  },
  tags: ["dam", "arch", "hydropower", "China"],
  setting: { surroundings: "rock", light: "flood", lamp: "#ffe6bc" },
  build,
};
