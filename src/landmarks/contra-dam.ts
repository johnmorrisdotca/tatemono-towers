import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

const face = "contraDamFace";
const crest = "contraDamCrest";
const pier = "contraDamPier";
const chute = "contraDamChute";
const rail = "contraDamRail";
const steel = "contraDamSteel";
const paint = "contraDamPaint";
const road = "contraDamRoad";
const rock = "contraDamRock";
const sides = [-1, 1];
const deck = 209;
const height = 214;
const radius = 222;
const half = 116;
const pitch = (175 - half) / 6;
const lip = deck - 6;
const lake = deck - 8;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const noise = (i: number) => {
  const n = Math.sin(i * 78.233 + 12.9898) * 43758.5453;
  return n - Math.floor(n);
};

// Stations follow the 380 m road. The centre of the arch bows into the lake.
function at(s: number, y: number, d: number): Vec3 {
  const a = s / radius;
  return [(radius - d) * Math.sin(a), y, radius - 38 - (radius - d) * Math.cos(a)];
}

function batter(y: number): number {
  const t = 1 - y / deck;
  return 2.85 + 18.65 * t ** 3.85 - 1.25 * Math.sin(Math.PI * t);
}

function band(out: Builder, m: MaterialName, a: number, b: number, lo: number, hi: number, back: number, front: number, shade = 1): void {
  const p = at(a, lo, back);
  const q = at(b, lo, back);
  const r = at(a, lo, front);
  out.block(m, p, [q[0] - p[0], 0, q[2] - p[2]], [0, hi - lo, 0], [r[0] - p[0], 0, r[2] - p[2]], shade);
}

function arch(out: Builder, full: boolean): void {
  const top = deck - 1;
  const lifts = full ? 62 : 5;
  const level = (i: number) => top * i / lifts;
  const point = (s: number, y: number, proud = 0) => at(s, y, batter(y) + proud);
  const cols = full ? 140 : 14;
  const bay = half / 7;
  const damp = (s: number, y: number) => {
    const run = 15 + 162 * (Math.abs(s) / half) ** 1.48 + 6 * Math.sin(0.27 * s) + 4 * Math.cos(s * 0.54);
    return clamp((run + 12 - y) / 36);
  };
  const rows = Array.from({ length: lifts + 1 }, (_, j) =>
    Array.from({ length: cols + 1 }, (_, i) => point(mix(-half, half, i / cols), level(j))));
  out.skin(face, rows, {
    closed: false,
    shade: (j, i) => {
      const s = mix(-half, half, i / cols);
      const y = level(j);
      const edge = clamp((Math.abs(s) - half + 7) / 7);
      const pour = 0.045 * noise(Math.floor(s / bay) + 31) + 0.035 * noise(j);
      return Math.max(0.14, 0.92 - pour - 0.043 * noise(i * 17 + j) - edge * 0.16
        - damp(s, y) * (0.44 + noise(i) * 0.22));
    },
  });
  for (const sign of sides) {
    for (const [start, end, h] of [[half, 175, lip], [175, 190, top]] as const) {
      const n = (start === half ? 6 : 2) * (full ? 4 : 1);
      const levels = full ? 16 : 2;
      const wing = Array.from({ length: levels + 1 }, (_, j) =>
        Array.from({ length: n + 1 }, (_, i) => point(sign * mix(start, end, i / n), h * j / levels)));
      out.skin(pier, wing, { closed: false, flip: sign < 0, shade: () => 0.64 });
      if (start === half) {
        for (let i = 0; i < n; i++) {
          const a = sign * mix(start, end, i / n);
          const b = sign * mix(start, end, (i + 1) / n);
          const l = Math.min(a, b);
          const r = Math.max(a, b);
          out.quad(chute, point(l, lip), point(r, lip), at(r, lip, -3.5), at(l, lip, -3.5), 0.64);
        }
      }
    }
    for (const s of [sign * half, -sign * 175]) {
      if (sign < 0) {
        out.quad(pier, at(s, lip, -3.5), point(s, lip), point(s, top), at(s, top, -3.5), 0.6);
        continue;
      }
      out.quad(pier, point(s, lip), at(s, lip, -3.5), at(s, top, -3.5), point(s, top), 0.6);
    }
  }
  for (const [start, end, h, count] of [[-190, -175, top, 2], [-175, -half, lip, 6],
    [-half, half, top, 22], [half, 175, lip, 6], [175, 190, top, 2]] as const) {
    const n = count * (full ? 4 : 1);
    for (let i = 0; i < n; i++) {
      const a = mix(start, end, i / n);
      const b = mix(start, end, (i + 1) / n);
      out.quad(crest, at(b, 0, -3.5), at(a, 0, -3.5), at(a, h, -3.5), at(b, h, -3.5), 0.78);
    }
  }
  if (!full) return;

  // Formwork lifts, vertical contraction joints and lime runs on the downstream concrete.
  for (let j = 0; j < lifts; j++) {
    const y = level(j);
    const h = level(j + 1);
    for (let k = -7; k <= 7; k++) {
      const s = k * bay;
      const wet = damp(s, y);
      const width = 0.075 + 0.085 * clamp((145 - y) / 74);
      out.quad(face, point(s - width, y, 0.045), point(s + width, y, 0.045),
        point(s + width, h, 0.045), point(s - width, h, 0.045), 0.39 - wet * 0.23);
      if (k === 7) continue;
      const edge = width + 0.17 + 0.46 * noise(j + 15 * k) * (1 - y / top);
      out.quad(face, point(s + width, y, 0.04), point(s + edge, y, 0.04),
        point(s + edge, h, 0.04), point(s + width, h, 0.04), 0.71 - wet * 0.4);
      for (let f = 0; f < 4; f++) {
        const a = s + f * bay / 4;
        const b = a + bay / 4;
        const seam = j % 3 === 0 ? 0.115 : 0.066;
        out.quad(face, point(a, y, 0.025), point(b, y, 0.025), point(b, y + seam, 0.025),
          point(a, y + seam, 0.025), 0.57 + 0.17 * noise(17 * j + k) - 0.34 * damp(a, y));
      }
    }
  }
  for (let i = 0; i < 188; i++) {
    const s = i === 0 ? -85 : mix(-114, 109, noise(i * 43));
    const j = i === 0 ? 34 : Math.floor(14 + 46 * Math.sqrt(noise(i + 77)));
    const w = i === 0 ? 9.8 : 0.36 + 3.9 * noise(i * 13);
    const h = level(j);
    const pale = i % 8 !== 7;
    const strands = i === 0 ? 16 : 4;
    const tone = pale ? 1 - 0.09 * noise(i) : 0.66;
    out.quad(face, point(s, h - 0.32, 0.085), point(s + w, h - 0.32, 0.085),
      point(s + w, h, 0.085), point(s, h, 0.085), tone - 0.27 * damp(s, h));
    for (let f = 0; f < strands; f++) {
      const x = s + w * f / strands;
      const len = 1 + Math.floor(noise(i * 4 + f) ** 2 * (i === 0 ? 18 : 7));
      const width = (0.24 + noise(i + f) * 0.63) * w / strands;
      for (let k = 0; k < len; k++) {
        const y = level(j - k - 1);
        const a = width * (1 - k / len);
        const b = width * (1 - (k + 0.88) / len);
        const d = 0.06 + 0.006 * (f % 4);
        out.quad(face, point(x, y, d), point(x + b, y, d), point(x + a, level(j - k), d),
          point(x, level(j - k), d), mix(tone, 0.84, k / len) - damp(x, y) * (pale ? 0.31 : 0.48));
      }
    }
  }
}

// Six independent spillways on each shoulder. Each bucket turns up above the next one.
function spillways(out: Builder, full: boolean, sign: number): void {
  const drops = [89, 72, 57, 43, 31, 21];
  const steps = full ? 32 : 5;
  for (let i = 0; i < 6; i++) {
    const s = sign * (half + pitch * (i + 0.5));
    const left = s - pitch / 2;
    const right = s + pitch / 2;
    const drop = drops[i]!;
    const reach = 42 - 4.6 * i;
    const floor = deck - drop - 54;
    const profile = (t: number) => {
      const descent = t < 0.16 ? t * t / 0.32 : t < 0.72 ? t - 0.08 : 0.78 - (1 - t) ** 2 / 0.56;
      return lip - (drop - 6) * descent / 0.78 + 0.85 * clamp((t - 0.87) / 0.13) ** 2;
    };
    const ridge = (t: number) => profile(t) + 1.05 + 3.95 * (1 - clamp(t * 3.2)) ** 2 + 5.6 * clamp((t - 0.68) / 0.19);
    for (let j = 0; j < steps; j++) {
      const t = j / steps;
      const u = (j + 1) / steps;
      const d = mix(2.75, reach, t);
      const e = mix(2.75, reach, u);
      const y = profile(t);
      const h = profile(u);
      const tone = 0.53 + 0.36 * Math.min(1, 5 * t) + 0.09 * noise(j + i * 17) - 0.14 * clamp((t - 0.72) / 0.23);
      out.quad(chute, at(left, h, e), at(right, h, e), at(right, y, d), at(left, y, d), tone);
      out.quad(pier, at(left, floor, d), at(left, floor, e), at(left, h, e), at(left, y, d), 0.76);
      out.quad(pier, at(right, floor, e), at(right, floor, d), at(right, y, d), at(right, h, e), 0.78);
      for (const side of sides) {
        const width = full ? 0.46 : 0.67;
        const a = side < 0 ? left : right - width;
        const b = a + width;
        const high = ridge(t);
        const low = ridge(u);
        out.quad(pier, at(a, low, e), at(b, low, e), at(b, high, d), at(a, high, d));
        out.quad(pier, at(a, y, d), at(a, h, e), at(a, low, e), at(a, high, d), side > 0 ? 0.65 : 0.86);
        out.quad(pier, at(b, h, e), at(b, y, d), at(b, high, d), at(b, low, e), side < 0 ? 0.63 : 0.79);
        if (!full) continue;
        const x = side < 0 ? b : a - 0.68;
        out.quad(chute, at(x, h + 0.055, e), at(x + 0.68, h + 0.055, e),
          at(x + 0.68, y + 0.055, d), at(x, y + 0.055, d), tone * 0.73);
      }
      if (j === 13) {
        out.stick(pier, at(left, h + 0.1, e), at(right, h + 0.1, e), 0.24, 0.24);
      }
    }
    const end = profile(1);
    out.quad(pier, at(left, floor, reach), at(right, floor, reach), at(right, end, reach), at(left, end, reach), 0.74);
    for (const side of sides) {
      const width = full ? 0.46 : 0.67;
      const a = side < 0 ? left : right - width;
      const b = a + width;
      out.quad(pier, at(a, end, reach), at(b, end, reach), at(b, ridge(1), reach), at(a, ridge(1), reach), 0.83);
      band(out, pier, a, b, lip, deck - 1, -7, 2.76);
      if (!full) continue;
      out.quad(pier, at(a, lip, -10), at(a, lip, -7), at(a, deck - 1, -7), at(a, lip + 3.6, -10), 0.79);
      out.quad(pier, at(b, lip, -7), at(b, lip, -10), at(b, lip + 3.6, -10), at(b, deck - 1, -7));
      out.quad(crest, at(a, deck - 1, -7), at(b, deck - 1, -7), at(b, lip + 3.6, -10), at(a, lip + 3.6, -10));
      out.quad(pier, at(b, lip, -10), at(a, lip, -10), at(a, lip + 3.6, -10), at(b, lip + 3.6, -10));
      out.quad(pier, at(a, lip, -10), at(b, lip, -10), at(b, lip, -7), at(a, lip, -7), 0.56);
    }
    if (!full) continue;
    const turn = (t: number, y: number, inner: boolean) => {
      const angle = t * 1.34;
      const r = inner ? 3.44 : 3.9;
      return at(s + sign * (pitch / 2 - 3.9 + r * Math.cos(angle)), y, reach - 0.16 + r * Math.sin(angle));
    };
    for (let k = 0; k < 8; k++) {
      const t = (sign > 0 ? k : 8 - k) / 8;
      const u = t + sign / 8;
      const high = ridge(1);
      const low = end - 1.55;
      out.quad(pier, turn(u, low, false), turn(t, low, false), turn(t, high, false), turn(u, high, false), 0.72);
      out.quad(chute, turn(t, low, true), turn(u, low, true), turn(u, high, true), turn(t, high, true), 0.61);
      out.quad(crest, turn(t, high, true), turn(u, high, true), turn(u, high, false), turn(t, high, false));
      out.quad(pier, turn(t, low, false), turn(u, low, false), turn(u, low, true), turn(t, low, true), 0.55);
      const centre = at(s + sign * (pitch / 2 - 3.9), end, reach - 0.16);
      out.tri(chute, centre, turn(u, end, true), turn(t, end, true), 0.77);
      out.tri(pier, [centre[0], low, centre[2]], turn(t, low, true), turn(u, low, true), 0.53);
    }
    for (const t of [0, 1]) {
      const a = (t === 1) === (sign > 0);
      out.quad(pier, turn(t, end - 1.55, a), turn(t, end - 1.55, !a), turn(t, ridge(1), !a), turn(t, ridge(1), a));
      const centre = (y: number) => at(s + sign * (pitch / 2 - 3.9), y, reach - 0.16);
      const low = end - 1.55;
      if (a) out.quad(pier, centre(low), turn(t, low, true), turn(t, end, true), centre(end), 0.73);
      else out.quad(pier, turn(t, low, true), centre(low), centre(end), turn(t, end, true), 0.73);
    }
    out.quad(crest, at(left, end - 0.9, reach + 0.06), at(right, end - 0.9, reach + 0.06),
      at(right, end, reach + 0.06), at(left, end, reach + 0.06));
    for (let k = 0; k < 16; k++) {
      const x = left + 0.45 + k * 0.55;
      const h = end - 1 - noise(k + 13 * i) ** 2 * 8;
      out.quad(pier, at(x, h, reach + 0.04), at(x + 0.13, h, reach + 0.04),
        at(x + 0.54, end - 0.8, reach + 0.04), at(x, end - 0.8, reach + 0.04), 0.24 + 0.28 * noise(k));
    }
    if (i === 0) {
      const jamb = sign * (half - 0.035);
      const opening = (d: number, y: number) => at(jamb, y, 20 + sign * d);
      out.quad(pier, opening(-1.5, 89), opening(1.5, 89), opening(1.5, 104), opening(-1.5, 104), 0.13);
      out.quad(pier, opening(-1.5, 104), opening(1.5, 104), opening(0.9, 104.7), opening(-0.9, 104.7), 0.14);
    }
  }
}

function roadway(out: Builder, full: boolean): void {
  const n = full ? 152 : 32;
  for (let i = 0; i < n; i++) {
    const a = 380 * (i / n - 0.5);
    const b = 380 * ((i + 1) / n - 0.5);
    const h = full ? deck : deck + 0.8;
    out.quad(road, at(a, h, 3.5), at(b, h, 3.5), at(b, h, -3.5), at(a, h, -3.5), 0.96 + 0.04 * noise(i));
    out.quad(crest, at(a, deck - 1, 3.5), at(b, deck - 1, 3.5), at(b, h, 3.5), at(a, h, 3.5), 0.85);
    out.quad(crest, at(b, deck - 1, -3.5), at(a, deck - 1, -3.5), at(a, h, -3.5), at(b, h, -3.5));
    if (!full) continue;
    out.quad(crest, at(a, deck - 1, -3.5), at(b, deck - 1, -3.5), at(b, deck - 1, 3.5), at(a, deck - 1, 3.5), 0.43);
    band(out, crest, a, b, deck - 0.04, deck + 1.03, -3.5, -3.23);
    band(out, crest, a, b, deck - 0.04, deck + 0.16, 3.11, 3.5, 0.91);
    for (const z of [-2.37, 2.54]) {
      out.quad(paint, at(a, deck + 0.014, z + 0.095), at(b, deck + 0.014, z + 0.095),
        at(b, deck + 0.014, z), at(a, deck + 0.014, z));
    }
    if (i % 3 === 0) {
      band(out, steel, a + 0.1, a + 0.55, deck - 0.02, deck + 0.023, -2.96, -2.54, 0.73);
      for (let k = 1; k <= 5; k++) {
        const x = a + 0.075 * k + 0.1;
        out.stick(rail, at(x, deck + 0.026, -2.96), at(x, deck + 0.026, -2.54), 0.022);
      }
    }
    if ((a >= -2.51 && b <= 2.51) || Math.abs(Math.abs((a + b) / 2) - 143.75) < 0.01) continue;
    for (const y of [deck + 0.26, deck + 1.22, deck + 1.42]) {
      out.stick(rail, at(a, y, 3.33), at(b, y, 3.33), 0.086, 0.065);
    }
    for (let k = 0; k < 14; k++) {
      const x = mix(a, b, k / 14);
      const post = k === 0;
      out.stick(rail, at(x, deck + (post ? 0.14 : 0.25), 3.33), at(x, deck + (post ? 1.42 : 1.23), 3.33),
        post ? 0.1 : 0.033, post ? 0.09 : 0.042);
    }
  }
  if (!full) return;
  for (const sign of sides) {
    const lookout = sign * 143.75;
    band(out, crest, lookout - 1.42, lookout + 1.42, deck - 0.51, deck, 3.42, 5.02);
    for (const y of [deck + 0.28, deck + 1.18, deck + 1.42]) {
      out.stick(rail, at(lookout - 1.4, y, 4.95), at(lookout + 1.4, y, 4.95), 0.075);
      for (const side of sides) {
        const s = lookout + side * 1.4;
        out.stick(rail, at(s, y, 3.33), at(s, y, 4.95), 0.075);
      }
    }
    for (let k = -7; k <= 7; k++) {
      const s = lookout + k * 0.2;
      out.stick(rail, at(s, deck, 4.95), at(s, deck + 1.42, 4.95), k % 7 === 0 ? 0.1 : 0.04);
    }
    for (const s of [174, 182]) {
      const x = s * sign;
      out.tube(steel, at(x, deck, -2.97), at(x, deck + 3.65, -2.97), 0.13);
      out.stick(steel, at(x, deck + 3.6, -2.97), at(x, deck + 3.74, -2), 0.09);
      band(out, paint, x - 0.17, x + 0.17, deck + 3.54, deck + 3.74, -2.4, -1.76);
    }
    const x = sign * 180;
    band(out, crest, x - 1.1, x + 1.1, deck, deck + 1.04, 0.7, 3.13);
    band(out, "contraDamGlass", x - 1, x + 1, deck + 1.04, deck + 2.42, 0.8, 3.06);
    band(out, paint, x - 1.22, x + 1.22, deck + 2.42, deck + 2.6, 0.59, 3.23);
    for (const k of [-1, 0, 1]) {
      band(out, rail, x + k - 0.04, x + k + 0.04, deck + 1, deck + 2.43, 0.79, 3.09);
    }
    band(out, steel, x - 0.47, x + 0.47, deck, deck + 2.2, 0.67, 0.82);
    band(out, steel, x - 0.14, x + 0.14, deck, deck + 1.1, 0.15, 0.5);
    for (let k = 0; k < 8; k++) {
      band(out, k % 2 ? paint : "contraDamRed", x - 0.05, x + 0.05, deck + 0.92, deck + 1.06, -2.9 + k * 0.4, -2.5 + k * 0.4);
    }
  }
}

function jump(out: Builder, full: boolean): void {
  const p = (x: number, y: number, d: number): Vec3 => [x, deck + y, d - 38];
  out.box(steel, p(-2.55, -0.37, 2.9), p(2.55, 0.1, 7.8));
  out.box(paint, p(5, 0, -2.9), p(8.6, 2.52, -0.5));
  if (!full) {
    for (const x of sides) out.box(steel, p(2 * x - 0.13, 0, 4), p(2 * x + 0.13, 4.7, 4.3));
    out.box(steel, p(-2.2, 4.7, 3.9), p(2.2, 5, 7.7));
    return;
  }
  out.box(steel, p(5.3, 0, -0.51), p(6.2, 2.1, -0.45));
  out.box("contraDamGlass", p(6.7, 1.08, -0.52), p(8.2, 2.12, -0.44));
  out.box(rail, p(4.9, 2.52, -3), p(8.7, 2.67, -0.4));
  out.box(paint, p(-2.85, 3.06, -2.72), p(2.85, 3.23, 3.5));
  out.box(steel, p(-2.5, 2.74, 3.25), p(2.5, 2.93, 7.58));
  out.box(rail, p(-0.68, 2.77, 7.56), p(0.68, 2.93, 10.55));
  out.box("contraDamRed", p(-1.43, 2.94, 6.86), p(1.43, 3.14, 7.56));
  for (const sign of sides) {
    const x = 2.3 * sign;
    for (const d of [-2.3, 3.38, 7.4]) {
      out.stick(steel, p(x, 0, d), p(x, d === -2.3 ? 3.1 : 4.83, d), 0.14);
    }
    out.stick(steel, p(x, -3.45, 2.54), p(x, -0.27, 7.54), 0.17);
    out.stick(steel, p(x, 0.07, 3.4), p(x, 2.84, 7.46), 0.12);
    out.stick(rail, p(x, 4.78, 3.4), p(x, 4.78, 7.4), 0.1);
    out.tube(rail, p(x, 4.75, 3.4), p(x, 2.9, 7.48), 0.053);
    out.tube(steel, p(x, 4.75, 7.4), p(sign * 0.63, 2.89, 10.52), 0.047);
    for (let k = 0; k <= 4; k++) {
      const d = 7.55 + k * 0.74;
      out.stick(rail, p(sign * 0.63, 2.91, d), p(sign * 0.63, 4.04, d), 0.052);
    }
    for (const y of [3.5, 4.04]) out.stick(rail, p(sign * 0.63, y, 7.55), p(sign * 0.63, y, 10.54), 0.05);
    for (let k = 0; k < 6; k++) {
      const d = 3.36 + 0.86 * k;
      out.stick(rail, p(x, 0.09, d), p(x, 1.21, d), 0.056);
    }
    for (const y of [0.52, 1.2, 3.47, 4.06]) {
      out.tube(rail, p(x, y, 3.35), p(x, y, y < 2 ? 7.68 : 7.46), 0.06);
    }
    for (let k = 0; k < 12; k++) {
      const d = -0.28 + k * 0.3;
      const y = 0.24 * (k + 1);
      if (sign < 0) out.box(rail, p(-2.4, y - 0.07, d), p(-1.4, y, d + 0.32));
      if (k % 3 === 0) out.stick(steel, p(sign * 0.5 - 1.9, y, d), p(sign * 0.5 - 1.9, y + 0.96, d), 0.055);
    }
    const sx = sign * 0.5 - 1.9;
    out.stick(steel, p(sx, 0, -0.34), p(sx, 2.82, 3.24), 0.11);
    out.stick(rail, p(sx, 1.2, -0.28), p(sx, 4.08, 3.32), 0.06);
  }
  for (const d of [3.38, 7.4]) out.box(steel, p(-2.42, 4.72, d - 0.12), p(2.42, 5, d + 0.12));
  out.box("contraDamRed", p(-0.64, 4.24, 7.1), p(0.64, 4.75, 7.72));
  out.tube(steel, p(0, 4.3, 7.5), p(0, 1.04, 7.5), 0.058);
  out.box("contraDamRed", p(-0.78, 0.1, 6.98), p(0.78, 0.2, 7.85));
}

// The gorge narrows to the toe and opens again below the buckets.
function valley(s: number, y: number, d: number): Vec3 {
  const station = Math.max(-190, Math.min(190, s));
  const depth = Math.max(-4, Math.min(44, d));
  const [x, , z] = at(station, y, depth);
  return [x + 0.85 * (s - station), y, z + (d - depth) * (d > 44 ? 1 - 0.48 * (station / 190) ** 2 : 1)];
}

const riverCentre = (d: number) => 4.8 * Math.sin((d - 21) * 0.064);

function ground(s: number, d: number): number {
  const a = Math.abs(s - riverCentre(d) * clamp(1 - Math.abs(s) / 65));
  const ridge = 5 * Math.sin(0.19 * s + 0.14 * d) + 3 * Math.cos(0.44 * s - 0.13 * d)
    + 8 * (noise(s * 23 + d) - 0.5) + 4 * Math.sin(s * 0.064 - d * 0.21);
  const rise = 0.83 * (a - 8) + 0.56 * Math.max(0, a - 101) + 0.67 * Math.max(0, a - 173);
  const spur = (s > 0 ? 21 : 11) * clamp((d - 45) / 27) * clamp((a - 72) / 69);
  const cut = clamp((a - 110) / 78) * Math.max(0, d - 8) * 1.48;
  const gorge = rise + ridge * clamp((a - 8) / 31) + spur - cut - 0.34 * Math.max(0, d - 39);
  const bank = 214 * clamp((a - 139 + 5 * Math.sin(0.13 * d + 0.08 * s)) / 39) * clamp((16 - d) / 12);
  const rear = 214 * clamp((-d - 24 + 4 * Math.sin(0.12 * s)) / 30);
  const edge = Math.min(clamp((232 - a) / (39 + 5 * Math.cos(d * 0.12))),
    clamp((d + 102) / 36), clamp((106 - d) / (54 + 9 * Math.sin(s * 0.071))));
  const peak = 208.4 + 2.7 * Math.sin(0.11 * s + 0.16 * d) + 2.3 * noise(s + 19 * d);
  return Math.max(0, Math.min(peak, Math.max(gorge, bank, rear))) * edge;
}

function crag(out: Builder, p: Vec3, key: number, leafy: boolean): void {
  const [x, y, z] = p;
  const r = (leafy ? 3.3 : 2.6) + 3.8 * noise(key);
  const h = Math.min(213.94 - y, r * (leafy ? 1.42 : 0.75));
  if (h < 0.7) return;
  const tint = noise(key + 5) + 0.24 * Math.sin(0.1 * x + 0.13 * z);
  const m = !leafy ? "contraDamGneiss" : tint < 0.38 ? "contraDamWood" : tint < 0.85 ? "contraDamBrush" : "contraDamLeaves";
  const toe: Vec3 = [x, Math.max(0, y - r * (leafy ? 1.52 : 2.35)), z];
  const peak: Vec3 = [x + r * 0.18, y + h, z - r * 0.11];
  const ring = (high: boolean) => Array.from({ length: 5 }, (_, k): Vec3 => {
    const a = 2 * Math.PI * k / 5 + key;
    const w = r * (0.74 + 0.36 * noise(key + k)) * (high ? 0.69 : 1);
    const level = high ? 0.68 + 0.23 * noise(key - k) : 0.36 * noise(key * 7 + k);
    return [x + w * Math.sin(a), y + h * level, z + w * Math.cos(a)];
  });
  const bottom = ring(false);
  const top = leafy ? ring(true) : bottom;
  for (let k = 0; k < 5; k++) {
    const next = (k + 1) % 5;
    out.tri(m, toe, bottom[next]!, bottom[k]!, 0.29 + 0.26 * noise(key + k));
    if (leafy) out.quad(m, bottom[k]!, bottom[next]!, top[next]!, top[k]!, 0.52 + 0.39 * noise(key - k));
    out.tri(m, peak, top[k]!, top[next]!, (leafy ? 0.72 : 0.42) + 0.27 * noise(2 * key + k));
  }
}

function gorge(out: Builder, full: boolean): void {
  const divide = (knots: number[]) => {
    const values = [knots[0]!];
    for (let i = 1; i < knots.length; i++) {
      const a = knots[i - 1]!;
      const b = knots[i]!;
      const n = full ? Math.ceil((b - a) / 4.5) : 1;
      for (let j = 1; j <= n; j++) values.push(mix(a, b, j / n));
    }
    return values;
  };
  const depths = divide([-102, -82, -66, -58, -34, -4, 0, 5, 16, 32, 44, 67, 88, 106]);
  const bank = divide([0, 10, 40, 70, 92, 116, 135, 155, 175, 184, 190, 204, 218, 232]);
  const stations = [...bank.slice(1).reverse().map(s => -s), ...bank];
  const columns = stations.length - 1;
  const forest = (s: number, d: number) => {
    const a = Math.abs(s);
    const border = 166 - 0.85 * Math.max(0, d - 31) + 13 * Math.sin(0.16 * d + 0.06 * s) + (s < 0 ? 0 : -13);
    return d < -10 || a > 184 || (d > 10 && a > border);
  };
  const outcrops: { p: Vec3; key: number; leafy: boolean }[] = [];
  const rows = depths.map((d, j) => stations.map((station, i) => {
    const key = j * 151 + i;
    const fixed = [0, 184, 190, 232].includes(Math.abs(station));
    const s = station + (fixed ? 0 : (noise(key) - 0.5) * (full ? 1.9 : 4));
    const y = ground(s, d);
    const p = valley(s, y, d);
    if (full && y > 3 && y < 213 && (d > 8 || Math.abs(s) > 198 || (d < -10 && (y > lake || d < -66)))) {
      const leafy = forest(s, d) && noise(key + 13) > 0.09;
      const clear = d > 49 || Math.abs(s) > 183 || d < -10 || y < 85;
      if (clear && noise(key + 11) < (leafy ? 0.92 : 0.28)) outcrops.push({ p, key, leafy });
    }
    return p;
  }));
  outcrops.sort((a, b) => noise(a.key * 31) - noise(b.key * 31));
  for (const { p, key, leafy } of outcrops.slice(0, 1900)) crag(out, p, key, leafy);
  for (let j = 1; j < rows.length; j++) {
    const near = rows[j]!;
    const far = rows[j - 1]!;
    for (let i = 0; i < columns; i++) {
      const a = near[i]!;
      const b = near[i + 1]!;
      const c = far[i + 1]!;
      const d = far[i]!;
      const key = j * 151 + i;
      const ledge = clamp(1 - (Math.abs(a[1] - c[1]) + Math.abs(b[1] - d[1])) / (full ? 17 : 70));
      const green = forest((stations[i]! + stations[i + 1]!) / 2, depths[j]!);
      const shade = 0.46 + 0.22 * ledge + 0.25 * noise(key);
      const m = !green ? rock : ledge > 0.4 ? "contraDamBrush" : noise(key + 8) < 0.34 ? "contraDamShade" : "contraDamWood";
      if (noise(key + 9) < 0.5) {
        out.tri(m, a, b, c, shade);
        out.tri(m, a, c, d, shade + 0.06);
      } else {
        out.tri(m, a, b, d, shade + 0.04);
        out.tri(m, b, c, d, shade);
      }
    }
  }
  const n = full ? 96 : 24;
  for (let i = 0; i < n; i++) {
    const a = mix(-184, 184, i / n);
    const b = mix(-184, 184, (i + 1) / n);
    out.quad("contraDamLake", valley(a, lake, -1.6), valley(b, lake, -1.6),
      valley(b, lake, -62), valley(a, lake, -62));
  }
  const course = divide([17, 32, 44, 67, 88, 106]);
  const shore = (d: number, sign: number) =>
    valley(riverCentre(d) + sign * (9.4 + 1.6 * Math.sin(d * 0.18)), 0.075, d);
  for (let i = 1; i < course.length; i++) {
    const start = course[i - 1]!;
    const end = course[i]!;
    out.quad("contraDamRiver", shore(end, -1), shore(end, 1), shore(start, 1), shore(start, -1));
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  arch(out, full);
  for (const sign of sides) spillways(out, full, sign);
  roadway(out, full);
  jump(out, full);
  gorge(out, full);
  return out.done();
}

export const contraDam: Landmark = {
  id: "contra-dam",
  name: { en: "Contra Dam", ja: "コントラダム" },
  place: { en: "Ticino, Switzerland", ja: "スイス・ティチーノ州" },
  year: 1965,
  status: "real",
  height,
  heights: { architectural: 220 },
  heightSource: {
    en: "English Wikipedia gives 220 m from the foundation. The 214 m above the river is estimated from photographs.",
    ja: "ウィキペディア英語版では基礎からの高さは220mです。川からの高さは写真から214mと見積もりました。",
  },
  at: { lon: 8.84777778, lat: 46.19666667 },
  turn: 94,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Wladyslaw (CC BY-SA 3.0), Audrix (CC BY-SA 3.0), Samorost (CC BY 3.0), GabrielleMerk (CC BY-SA 4.0), Sergey Norin (CC BY 2.0), dconvertini (CC BY-SA 2.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのWladyslaw（CC BY-SA 3.0）、Audrix（CC BY-SA 3.0）、Samorost（CC BY 3.0）、GabrielleMerk（CC BY-SA 4.0）、Sergey Norin（CC BY 2.0）、dconvertini（CC BY-SA 2.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "We followed the curve of the wall, the six chutes on each bank and the central jump platform in the photographs, and estimated the height above the river.",
      ja: "写真を見て、ダムの壁の曲がり方、両岸に六つずつ並ぶ水路、中央のジャンプ台をなぞり、川からの高さを見積もりました。",
    },
  },
  tags: ["dam", "arch", "verzasca", "switzerland"],
  setting: { surroundings: "rock", light: "flood", lamp: "#ffdfaf" },
  build,
};
