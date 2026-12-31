import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

const face = "karibaDamFace";
const crest = "karibaDamCrest";
const pier = "karibaDamPier";
const steel = "karibaDamSteel";
const rail = "karibaDamRail";
const red = "karibaDamCrane";
const glass = "karibaDamGlass";
const foam = "karibaDamFoam";
const sides = [-1, 1] as const;
const radius = 320;
const centre = radius - 66;
const reach = 289.5;
const height = 111.5;
const tau = 2 * Math.PI;
const { sin, cos, abs, max, min } = Math;

function grain(i: number): number {
  const f = sin(i * 39.731 + 6.38) * 43758.5453;
  return f - Math.floor(f);
}

function range(a: number, b: number, n: number): number[] {
  return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
}

// Distances along the middle of the road, with positive offsets towards the gorge.
function arc(s: number, y: number, d: number): Vec3 {
  return [(radius - d) * sin(s / radius), y, centre - (radius - d) * cos(s / radius)];
}

function batter(y: number): number {
  const t = 1 - y / 100;
  return 6.5 - 9.5 * t + 21.5 * t * t;
}

function wall(s: number, y: number, d = 0): Vec3 {
  return arc(s, y, batter(y) + d);
}

function back(s: number, y: number): Vec3 {
  return wall(s, y, -13 - 11 * (1 - y / 100) ** 1.35);
}

function tone(s: number, y: number): number {
  const top = Math.exp((y - 100) / 28);
  const wash = 0.5 + 0.5 * sin(s * 0.21 + sin(s * 0.74) + y * 0.012);
  const course = grain(Math.floor((s + 0.01) / 12));
  const band = Math.exp(-(((y - 72 - 7 * sin(s / 43)) / 19) ** 2));
  let light = 0.78 + 0.14 * course - top * (0.11 + 0.39 * wash);
  light -= band * (0.22 + 0.15 * sin(0.046 * s)) + 0.11 * wash;
  light += 0.085 * sin(0.054 * s + y * 0.041) + 0.054 * grain(s * 12 + y);
  if (y <= 66 && abs(s) <= 38) {
    const seam = abs(s - Math.round(s / 12) * 12);
    const streak = Math.exp(-(((seam - 1.45) / (0.83 + (66 - y) * 0.018)) ** 2));
    const tide = 22 + 14 * cos((s + 22) / 8) + 7 * wash + 4 * sin(2 * s);
    const wet = min(1, max(0, (tide - y + 5) / 10));
    light *= (1 - 0.83 * streak) * (1 - wet * (s < 6 ? 0.89 : 0.54));
    light *= 0.89 - 0.22 * wash;
  }
  return max(0.018, min(1, light * (y < 3 ? 0.45 : 1)));
}

function concrete(out: Builder, full: boolean): void {
  const ends = range(36, reach, full ? 21 : 8);
  const stations = [...ends.slice(1).reverse().map(s => -s), ...range(-36, 36, 6), ...ends.slice(1)];
  const cols: number[] = [];
  for (let i = 1; i < stations.length; i++) {
    const a = stations[i - 1]!;
    const b = stations[i]!;
    const s = (a + b) / 2;
    if (abs(s) < 36) {
      cols.push(a, s - 4.4);
      if (full) cols.push(s - 3.6, s - 2, s, s + 2, s + 3.6);
      cols.push(s + 4.4);
    } else if (full) cols.push(...range(a, b, 5).slice(0, -1));
    else cols.push(a);
  }
  cols.push(reach);
  for (let i = 1; i < cols.length; i++) {
    const a = cols[i - 1]!;
    const b = cols[i]!;
    out.quad("karibaDamRoad", wall(a, 100), wall(b, 100), back(b, 100), back(a, 100));
    if (!full) out.quad(crest, wall(a, 100), wall(b, 100), arc(b, 101, 6.5), arc(a, 101, 6.5));
  }
  const lower = full ? range(0, 66, 30) : [0, 30, 66];
  const middle = range(66, 78, full ? 6 : 1);
  const upper = range(78, 100, full ? 11 : 1);
  const levels = [...lower, ...middle.slice(1), ...upper.slice(1)];
  const panel = (ss: number[], ys: number[]) => {
    out.skin(face, ys.map(y => ss.map(s => wall(s, y))), {
      closed: false,
      shade: (r, c) => full ? tone(ss[c]!, ys[r]!) :
        ys[r]! <= 66 && abs(ss[c]!) <= 36 ? 0.14 + ys[r]! * 0.005 : 0.78,
    });
  };
  panel(cols, lower);
  panel(cols, upper);
  let start = -reach;
  for (let i = 0; i < 6; i++) {
    const s = 12 * i - 30;
    panel(cols.filter(x => x >= start && x <= s - 4.4), middle);
    start = s + 4.4;
    outlet(out, s, i === 1 || i === 4, full);
  }
  panel(cols.filter(x => x >= start), middle);
  out.skin(pier, (full ? [0, 30, 60, 84, 95, 100] : [0, 100]).map(y => cols.map(s => back(s, y))), {
    closed: false, flip: true, shade: r => r === 0 ? 0.58 : 0.94,
  });
  for (const dir of sides) {
    const s = dir * reach;
    for (let j = 1; j < levels.length; j++) {
      const a = levels[j - 1]!;
      const b = levels[j]!;
      const u = dir > 0 ? a : b;
      const v = dir > 0 ? b : a;
      out.quad(pier, wall(s, u), back(s, u), back(s, v), wall(s, v));
    }
  }
  if (!full) return;

  // Pale lime at the construction joints, with dark runs below the spillway.
  for (let i = 1; i < stations.length; i++) {
    const a = stations[i - 1]!;
    const b = stations[i]!;
    const w = b - a;
    for (let j = 1; j < levels.length; j++) {
      const y = levels[j - 1]!;
      const h = levels[j]!;
      const shade = grain(i * 59 + j);
      const wet = abs(a) <= 36 && y < 66;
      const joint = wet ? 0.52 + 0.48 * grain(i) : 0.19;
      out.quad(face, wall(a, y, 0.045), wall(a + joint, y, 0.045),
        wall(a + joint, h, 0.045), wall(a, h, 0.045), wet ? 0.045 : 0.13 + 0.12 * shade);
      if (shade > 0.12 && (!wet || y > 57)) {
        const width = (0.14 + grain(i) * 0.23) * (y > 72 ? 0.37 : 1);
        out.quad("karibaDamLime", wall(a - width, y, 0.055), wall(a, y, 0.055),
          wall(a, h, 0.055), wall(a - width * (0.58 + shade), h, 0.055), 0.63 + shade * 0.37);
      }
      if ((y < 66 || y >= 78 || abs(a + 6) > 36) && (y >= 70 || shade > 0.64)) {
        for (let k = 0; k < 2; k++) {
          const l = a + k * w / 2;
          const r = l + w / 2;
          out.quad(face, wall(l, y, 0.033), wall(r, y, 0.033), wall(r, y + 0.086, 0.033),
            wall(l, y + 0.086, 0.033), tone(l, y) * 0.55);
        }
      }
    }
    for (let j = 0; j < 16; j++) {
      const key = i * 117 + j;
      const s = a + 0.35 + (w - 0.7) * grain(key);
      const lime = j % 5 === 0;
      const spill = abs(s) < 36 && j > 6;
      const y = spill ? 65.9 : lime && abs(s) > 36 ? 30 + 67 * grain(key + 50) : 99.9;
      const length = min(y - 0.2, abs(s) < 36 && !spill ? 21.7 : 72,
        (spill ? 68 : lime ? 8 : 32) * (0.07 + grain(key + 23)));
      const width = (spill ? 1.05 : 0.51) * (0.15 + grain(key + 30));
      const d = 0.06 + j * 0.002;
      const mark = (t: number, side: number) => wall(s + width * (0.07 * sin(t * 16 + key) +
        side * (1 - 0.95 * t) * (0.65 + 0.33 * cos(t * 11 + key))), y - length * t, d);
      const count = Math.ceil(length / 4);
      for (let k = 0; k < count; k++) {
        const t = k / count;
        const u = (k + 1) / count;
        out.quad(lime ? "karibaDamLime" : face, mark(u, -1), mark(u, 1), mark(t, 1), mark(t, -1),
          lime ? 0.87 + 0.11 * grain(key) : (spill ? 0.034 : 0.09) + 0.12 * grain(key) + t * 0.16);
      }
    }
    if (abs(a + 6) < 36) continue;
    for (let j = 0; j < 3; j++) {
      const key = i * 29 + j;
      const s = a + 2 + 8 * grain(key);
      const y = 13 + 72 * grain(key + 8);
      const width = 0.19 + 0.94 * grain(key + 17);
      out.quad("karibaDamLime", wall(s - width, y, 0.09), wall(s + width, y, 0.09),
        wall(s + 0.8 * width, y + 0.48, 0.09), wall(s - width, y + 0.3, 0.09), 0.85);
      for (let k = -2; k <= 2; k++) {
        const t = s + k * width * 0.41;
        out.tri("karibaDamLime", wall(t - 0.09, y, 0.1), wall(t, y - 0.5 - 5.3 * grain(key + k), 0.1),
          wall(t + 0.1, y, 0.1), 0.91);
      }
    }
  }
}

function outlet(out: Builder, s: number, open: boolean, full: boolean): void {
  const p = (x: number, y: number, d: number) => wall(s + x, y, d);
  const a = -4.4;
  const b = 4.4;
  for (const dir of sides) {
    const x = dir * b;
    const l = dir < 0 ? 0 : -3.6;
    const r = dir < 0 ? -3.6 : 0;
    out.quad(pier, p(x, 66, l), p(x, 66, r), p(x, 78, r), p(x, 78, l), 0.61);
  }
  out.quad("karibaDamIron", p(a, 66, 0), p(b, 66, 0), p(b, 66, -3.6), p(a, 66, -3.6));
  out.quad(pier, p(a, 78, -3.6), p(b, 78, -3.6), p(b, 78, 0), p(a, 78, 0), 0.41);
  out.quad(steel, p(a, 66, -3.6), p(b, 66, -3.6), p(b, 78, -3.6), p(a, 78, -3.6), 0.16);
  out.quad("karibaDamIron", p(a, 64.8, 1.6), p(b, 64.8, 1.6), p(b, 66, 1.6), p(a, 66, 1.6), 0.78);
  out.quad("karibaDamIron", p(a, 66, 1.6), p(b, 66, 1.6), p(b, 66, 0), p(a, 66, 0));
  out.quad(steel, p(a, 64.8, 0), p(b, 64.8, 0), p(b, 64.8, 1.6), p(a, 64.8, 1.6), 0.37);
  if (full) {
    for (const dir of sides) {
      const x = 4.4 * dir;
      const outer = x + dir * 1.48;
      const edge = (y: number, d: number, side: number) => p(side === dir ? outer : x, y, d);
      const profile = [[59.5, -0.04], [62.7, 0.87], [65.1, 3.04], [67.2, 3.04], [77.6, 0.66], [78.2, -0.04]] as const;
      for (let i = 1; i < profile.length; i++) {
        const [y, d] = profile[i - 1]!;
        const [h, e] = profile[i]!;
        out.quad(pier, edge(y, d, -1), edge(y, d, 1), edge(h, e, 1), edge(h, e, -1), i < 3 ? 0.66 : 0.93);
        for (const k of sides) {
          const u = k === 1 ? y : h;
          const v = k === 1 ? h : y;
          out.quad(pier, edge(u, k === 1 ? d : e, k), edge(u, -0.14, k),
            edge(v, -0.14, k), edge(v, k === 1 ? e : d, k), 0.68);
        }
      }
      out.stick(steel, p(dir * 4.21, 66, -2.94), p(dir * 4.21, 78, -2.94), 0.34, 0.52);
      out.stick("karibaDamIron", p(dir * 4, 66.2, -2.7), p(dir * 4, 77.9, -2.7), 0.12);
      out.stick("karibaDamIron", p(x, 62.6, 0.81), p(x, 65.3, 3.02), 0.34, 0.38);
      out.stick(steel, p(x, 65.2, 2.96), p(x, 66.4, -2.85), 0.32, 0.46);
      for (let j = 0; j < 6; j++) {
        const t = j / 6;
        out.stick(rail, p(x, 66.7 + t * 10.5, 3.05 - t * 2.35),
          p(x + dir * 0.31, 66.7 + t * 10.5, 3.05 - t * 2.35), 0.14, 0.15);
      }
    }
    out.stick("karibaDamIron", p(a, 66, 1.44), p(b, 66, 1.44), 0.53, 0.38);
    out.stick(crest, p(a, 77.95, 0.28), p(b, 77.95, 0.28), 0.91, 0.28);
    for (let j = open ? 12 : 0; j < 14; j++) {
      const y = 66.53 + j * 0.82;
      const d = -2.9 + 0.92 * cos((y - 67) / 7);
      out.stick(steel, p(-4.14, y, d), p(4.14, y, d), 0.84, 0.49, undefined, 0.53);
      out.stick(rail, p(-4.14, y + 0.16, d + 0.42), p(4.14, y + 0.16, d + 0.42), 0.14, 0.13, undefined, 0.68);
    }
    if (!open) {
      for (const x of [-3.45, -1.7, 0, 1.7, 3.45]) {
        out.stick(steel, p(x, 66, -3.39), p(x, 78, -3.39), 0.35, 0.24);
      }
    }
  }
  if (open) discharge(out, s, full);
}

function discharge(out: Builder, s: number, full: boolean): void {
  const throwLength = s < 0 ? 88 : 83;
  const jet = (t: number, a: number, scale: number): Vec3 => {
    const froth = full ? 1 + t * (0.086 * sin(9 * a + 31 * t) + 0.113 * cos(5 * a - 24 * t + s)) : 1;
    const x = (4.08 + t * t * 6.7) * Math.sign(cos(a)) * abs(cos(a)) ** (0.49 + t * 0.51) * froth * scale;
    const v = (4.72 - 3.7 * t + 4 * t * t) * Math.sign(sin(a)) * abs(sin(a)) ** (0.57 + t * 0.43) * scale * froth;
    const y = 0.05 + (1 - t) * (71.08 + 62 * t) + v * (1 - t ** 4);
    const d = 3.2 + throwLength * t + v * t;
    const p = arc(s, y, d);
    return [p[0] + x * cos(s / radius), y, p[2] + x * sin(s / radius)];
  };
  const steps = range(0, 1, full ? 32 : 6);
  const n = full ? 24 : 6;
  out.skin("karibaDamJet", steps.map(t => Array.from({ length: n }, (_, i) => jet(t, tau * i / n, 1))), {
    shade: (r, c) => 0.65 + 0.19 * sin(tau * c / n) + 0.16 * grain(r + 83 * c),
  });
  if (full) {
    for (let j = 0; j < 68; j++) {
      const angle = tau * j / 68;
      const a = grain(j + s) * 0.68;
      const b = min(1, a + 0.24 + 0.63 * grain(j + 9));
      const ribbon = (t: number, side: number) => {
        const u = a + (b - a) * t;
        const r = 0.97 + sin(Math.PI * t) * (0.11 + u * 0.58 * grain(j * 7));
        return jet(u, angle + 0.057 * sin(19 * t + j) + side * (0.009 + 0.061 * sin(Math.PI * t)), r);
      };
      out.skin(j % 4 ? foam : "karibaDamSurge", range(0, 1, 13).map(t => [ribbon(t, -1), ribbon(t, 1)]),
        { closed: false, shade: r => 0.87 + 0.13 * grain(j * 31 + r) });
    }
  }
  const [x, , z] = jet(1, Math.PI / 2, 0);
  const rings = full ? [[1, 0.06], [0.78, 0.23], [0.62, 0.84], [0.46, 3.35], [0.29, 2], [0.12, 1]] as const
    : [[1, 0.06], [0.39, 2.9]] as const;
  const count = full ? 52 : 9;
  const rows = rings.map(([r, h], k) => Array.from({ length: count }, (_, i): Vec3 => {
    const a = tau * i / count;
    const f = r * (0.81 + 0.32 * grain(i + s));
    return [x + 19 * f * sin(a), 0.05 + h * (0.52 + grain(i * 7 + k)), z + f * (25 * cos(a) + 5)];
  }));
  out.skin(foam, rows, { shade: (r, c) => r === 0 ? 0.68 : 0.88 + 0.12 * grain(r * 45 + c) });
  const last = rows[rows.length - 1]!;
  for (let i = 0; i < count; i++) out.tri(foam, last[i]!, last[(i + 1) % count]!, [x, 0.35, z]);
  if (!full) return;
  for (let i = 0; i < 94; i++) {
    const a = i * 2.4;
    const r = 0.51 + 0.8 * grain(i * 13);
    const u = x + sin(a) * 17 * r;
    const v = z + (cos(a) * 24 + 6) * r;
    const h = 0.19 + 6.8 * max(0, 1.13 - r) * grain(i);
    const w = 0.34 + 1.7 * grain(i + 4);
    const spray = [0, 0.58, 1].map(t => Array.from({ length: 5 }, (_, j): Vec3 => {
      const b = tau * j / 5;
      const d = w * (1 - 0.91 * t);
      return [u + d * sin(b) + t * h * sin(a), 0.05 + h * t * (0.82 + 0.34 * grain(i + j)),
        v + d * cos(b) + t * h * cos(a)];
    }));
    out.skin(i % 4 ? foam : "karibaDamSurge", spray);
    const lip = spray[2]!;
    for (let j = 1; j < 4; j++) out.tri(foam, lip[0]!, lip[j]!, lip[j + 1]!);
  }
}

function road(out: Builder, full: boolean): void {
  const n = 168;
  for (let i = 0; full && i < n; i++) {
    const a = reach * (2 * i / n - 1);
    const b = reach * (2 * (i + 1) / n - 1);
    const strip = (m: MaterialName, d: number, y: number, e: number, h: number, shade = 1) =>
      out.quad(m, arc(a, y, d), arc(b, y, d), arc(b, h, e), arc(a, h, e), shade);
    for (const dir of sides) {
      const hi = dir === 1 ? 6.5 : -4.33;
      const lo = dir === 1 ? 4.33 : -6.5;
      strip(crest, hi, 99.92, hi, 100.19, 0.75);
      strip(crest, hi, 100.19, lo, 100.19);
      strip(crest, lo, 100.19, lo, 99.92, 0.78);
      const d = 6.22 * dir;
      const h = dir === 1 ? 101.04 : 100.47;
      strip(crest, d + 0.25, 100.18, d + 0.25, h, 0.86);
      strip(crest, d + 0.25, h, d - 0.25, h);
      strip(crest, d - 0.25, h, d - 0.25, 100.18);
      out.stick(rail, arc(a, h, d), arc(a, 101.34, d), 0.09);
      out.stick(rail, arc(a, 101.33, d), arc(b, 101.33, d), 0.095);
      if (dir < 0) out.stick(rail, arc(a, 100.93, d), arc(b, 100.93, d), 0.064);
      if (abs(a) < 57) out.stick(steel, arc(a, 100.25, dir * 5.16), arc(b, 100.25, dir * 5.16), 0.16, 0.13);
    }
    if (i % 12 === 5 && abs(a) > 39) {
      out.tube(steel, arc(a, 100.1, -5.75), arc(a, 106.25, -5.75), 0.13);
      out.tube(rail, arc(a, 106.18, -5.75), arc(a, 106.71, -4.3), 0.094);
      out.stick("karibaDamLime", arc(a, 106.69, -4.53), arc(a, 106.69, -3.65), 0.36, 0.19);
    }
  }
  for (const s of [-13.2, 0.6, 27]) {
    const m = s === 27 ? "karibaDamCabin" : red;
    const top = s === 27 ? 105.6 : 109;
    const a = s / radius;
    const p = (x: number, y: number, d: number): Vec3 => {
      const q = arc(s, y, d);
      return [q[0] + x * cos(a), y, q[2] + x * sin(a)];
    };
    const beam = (mat: MaterialName, x: number, y: number, d: number, w: number, h: number, depth: number) =>
      out.block(mat, p(x, y, d), [w * cos(a), 0, w * sin(a)], [0, h, 0], [-depth * sin(a), 0, depth * cos(a)]);
    if (!full && s === 27) continue;
    for (const k of sides) {
      const d = k * 5.16;
      for (const j of sides) {
        const x = j * 3.15;
        if (!full && k === -1) continue;
        out.stick(m, p(x, 100.16, d), p(x * 0.77, top - 1, d), 0.72, 0.68);
        if (!full) continue;
        beam(steel, x - 0.86, 100.26, d - 0.32, 1.72, 0.54, 0.64);
        beam(m, x - 0.53, 100.77, d - 0.46, 1.06, 0.56, 0.92);
        if (k === 1) beam(m, x - 0.46, top - 1.45, -5.59, 0.92, 1.1, 11.18);
        out.stick(m, p(x, 101.25, d), p(x * 0.77, top - 1, k * 3.23), 0.31);
      }
      if (!full && k === -1) continue;
      beam(m, -5.44, top - 1.58, d - 0.56, 10.88, 1.58, 1.12);
      if (full) {
        for (let j = -5; j <= 5; j++) beam(m, j - 0.07, top - 1.6, d - 0.65, 0.14, 1.62, 1.3);
        beam(rail, -5.36, top + 0.56, d - 0.07, 10.72, 0.07, 0.14);
        for (let j = -5; j <= 5; j += 2) beam(rail, j, top, d - 0.045, 0.075, 0.6, 0.09);
      }
    }
    if (s === 27) {
      beam(m, -3.51, top - 0.82, -2.8, 7.02, 0.82, 5.6);
      beam(m, -2.3, top, -2.8, 4.6, 1.6, 5.6);
      beam(glass, -1.83, top + 0.38, 2.78, 3.66, 0.91, 0.06);
      continue;
    }
    beam(m, -1.56, top, 3.04, 3.12, 2.5, 2.54);
    if (!full) continue;
    beam(steel, -1.27, top + 0.62, 5.57, 2.54, 1.27, 0.05);
    for (let i = 0; i < 3; i++) beam(glass, -1.18 + i * 0.82, top + 0.7, 5.61, 0.72, 1.1, 0.045);
    for (const k of sides) {
      beam(m, k * 1.74 - 0.21, top - 0.32, -5.55, 0.42, 0.47, 10.94);
      beam(glass, k * 1.56 - 0.035, top + 0.67, 3.33, 0.07, 1.15, 1.97);
      beam(rail, -3.38 + 0.34 * k, 100.71, 5.59, 0.076, 8.42, 0.09);
    }
    for (let j = 0; j < 25; j++) beam(rail, -3.72, 100.92 + j * 0.33, 5.61, 0.75, 0.06, 0.09);
    for (const k of sides) {
      for (let j = 0; j < 5; j++) {
        const d = -5.16 + j * 2.064;
        out.stick(m, p(k * 3.14, top - 1.34, d), p(k * 3.14, top - 0.36, d + 1.032), 0.13);
        out.stick(m, p(k * 3.14, top - 0.36, d + 1.032), p(k * 3.14, top - 1.34, d + 2.064), 0.13);
      }
    }
    beam(steel, -1.58, top - 0.44, -4.44, 3.16, 1.24, 2.6);
  }
}

// The pool cuts into bare shelves on the left and a wooded spur on the right.
function gorge(out: Builder, full: boolean): void {
  const axis = (x: number) => centre - Math.sqrt(radius ** 2 - min(abs(x), 252) ** 2);
  const water = (m: MaterialName, width: number, n: number, y: number, end: number) => {
    const columns = range(-width, width, n);
    const pool = end > 0;
    const rows = range(0, 1, full ? 12 : 1).map(t => columns.map((x): Vec3 => {
      const z = axis(x);
      return [x, y, max(z, end) - t * abs(end - z)];
    }));
    out.skin(m, rows, { closed: false, shade: (r, c) => {
      const t = r / (rows.length - 1);
      const u = abs(columns[c]!) / width;
      if (pool) return 0.94 - 0.46 * t ** 2 - 0.27 * u ** 3 + 0.05 * sin(c * 0.36 + r);
      return 0.85 - 0.28 * u ** 4 - 0.22 * (1 - t) ** 4 + 0.1 * cos(c * 0.28 + t);
    } });
  };
  water("karibaDamLake", 225, full ? 54 : 16, 95.5, -141.3);
  water("karibaDamRiver", 105, full ? 36 : 8, 0.05, 72);
  const half = full ? range(0, 285, 57) : [0, 52, 70, 89, 105, 149, 193, 225, 246, 260, 270, 285];
  const xs = [...half.slice(1).reverse().map(x => -x), ...half];
  const vs = full ? [-1, -0.96, -0.92, -0.88, -0.84, -0.8, -0.76, -0.72, -0.68, -0.6,
    -0.48, -0.36, -0.24, -0.12, -0.06, ...range(0, 1, 20), 1.08, 1.17]
    : [-1, -0.8, -0.76, -0.69, -0.48, -0.12, 0, 0.23, 0.42, 0.72, 1, 1.17];
  const rows = vs.map((v, j) => xs.map((x, i): Vec3 => {
    const key = i * 153 + j;
    const u = abs(x);
    const sign = Math.sign(x);
    const bend = 6 * sin(6 * v + sign) + 3.1 * cos(14 * v + sign) - 4 * v;
    const foot = 65 + bend + (x > 0 ? 5 : 0);
    const rough = full ? 2 * grain(key) - 1 : 0;
    const xx = x + (u > 45 && u < 280 && v !== 0 ? 1.55 * rough : 0);
    const start = axis(xx);
    const run = max(28 + 2 * sin(x / 8), 72 - start - min(16, max(0, u - 106) * 0.22));
    const rim = -143 + 1.5 * sin(x / 19);
    const edge = -175 + 9 * cos(x / 32) + 4 * sin(x / 9);
    const z = v < -0.8 ? rim + (edge - rim) * (-v - 0.8) * 5 :
      v < 0 ? start + (start - rim) * v / 0.8 :
      start + run * v + (v > 1 ? (v - 1) * (12 * sin(x / 11) + 8 * cos(x / 6)) :
        v > 0 && v < 1 ? 0.018 * run * (grain(key + 4) - 0.5) : 0);
    const strata = 2.7 * sin(0.12 * u + 0.07 * z) + 1.8 * cos(0.23 * u - 0.11 * z);
    const shelf = max(0, u - foot + 1.7 * rough);
    const toe = min(9, shelf * 0.31) + min(1, shelf / 12) * (strata * 0.53 + 1.3 * rough);
    const high = min(103, 0.64 * (u - 67) + strata + 1.4 * rough);
    const fall = max(0, (z - start - 13) / (run - 13));
    let y = max(toe, high * max(0, 1 - fall) ** 1.35 + min(fall, 1) * (toe + strata + 2 * rough));
    if (u < 92) y = toe;
    if (u < foot - 3) y = 0;
    if (v < 0) {
      const shore = 185 + 14 * sin(v * 11 + sign) + 9 * cos(v * 7 + sign);
      const inlet = 93 + 4 * sin(x / 18) + 2.3 * cos(x / 8) + 55 * (-v - 0.69);
      y = max(y, min(87, -v * 570), 89 + 0.73 * (u - shore), inlet);
      if (v <= -0.76) y = max(y, 99 + 1.6 * sin(x / 12));
      y = min(y, 101.3 + 1.6 * sin(x / 16 + v * 17) + 1.2 * rough);
    }
    if (u >= 225 && u <= 270 && z > -12 && z - start < 14) y = 99.85;
    if (u > 270) y *= (285 - u) / 15;
    if (v < -0.8) y *= max(0, (1 + v) * 5) ** 0.76;
    if (v > 1) y *= max(0, (1.17 - v) / 0.17);
    return [xx, y, z];
  }));
  for (let j = 1; j < rows.length; j++) {
    for (let i = 1; i < xs.length; i++) {
      const a = rows[j]![i - 1]!;
      const b = rows[j]![i]!;
      const c = rows[j - 1]![i]!;
      const d = rows[j - 1]![i - 1]!;
      const key = j * 127 + i;
      const y = (a[1] + b[1] + c[1] + d[1]) / 4;
      if (y === 0) continue;
      const x = (a[0] + c[0]) / 2;
      const z = (a[2] + c[2]) / 2;
      const lake = vs[j]! <= 0;
      const base = (a[1] + c[1]) / 2;
      const grove = sin(x * 0.073 + z * 0.09) + 0.6 * cos(x * 0.13 - z * 0.16);
      const wooded = (x > 0 && y > 15 || y > 79 || lake || y > 24 && grove > 1) &&
        !(abs(x) > 221 && z > -12 && z - axis(x) < 14);
      const cover = wooded && grove + 0.55 * grain(key) > -0.76;
      const steep = max(abs(a[1] - c[1]), abs(b[1] - d[1])) > (full ? 7 : 39);
      const seam = sin(y * 1.3 - z * 0.12 + x * 0.04);
      const m = cover ? grove > 0.13 ? "karibaDamWood" : "karibaDamScrub"
        : steep || y < 4 ? "karibaDamBasalt" : seam > 0.25 ? "karibaDamRock" : "karibaDamShelf";
      const shade = (steep ? 0.51 : 0.74) + grain(key * 3) * 0.23;
      out.tri(m, a, b, c, shade);
      out.tri(m, a, c, d, shade * (0.8 + 0.2 * grain(key + 1)));
      if (!full || (i + 2 * j) % 3 !== 0 || lake && base < 95 || base < 1 ||
        abs(z - axis(x)) < 14 || abs(x) > 276) continue;
      if (cover || !lake && base > 17 && grain(key + 7) > 0.79) {
        const r = (cover ? 3.7 : 1.5) + 3.1 * grain(key + 11);
        const h = min(110, base + 1.36 * r);
        const crown = (top: boolean) => Array.from({ length: 6 }, (_, k): Vec3 => {
          const angle = k * tau / 6 + key;
          const w = r * (0.71 + 0.46 * grain(key + k)) * (top ? 0.67 : 1);
          return [x + w * sin(angle), base + (h - base) * ((top ? 0.68 : 0.17) +
            0.25 * grain(key - k)), z + w * cos(angle)];
        });
        const lower = crown(false);
        const upper = crown(true);
        for (let k = 0; k < 6; k++) {
          const next = (k + 1) % 6;
          out.tri("karibaDamWood", lower[next]!, lower[k]!, [x, base - 1, z], 0.39);
          out.quad("karibaDamWood", lower[k]!, lower[next]!, upper[next]!, upper[k]!, 0.62 + 0.36 * grain(key + k));
          out.tri(grove > 0.6 ? "karibaDamLeaves" : "karibaDamScrub", upper[k]!, upper[next]!,
            [x + 0.6, h, z - 0.5], 0.68 + grain(key - k) * 0.31);
        }
      } else if (!wooded && y < 72) {
        const w = 1.4 + grain(key + 31) * 4.7;
        out.prism("karibaDamBasalt", [[x - w, z], [x - 0.5 * w, z + 2], [x + w, z + 0.72],
          [x + w * 0.68, z - 1.7], [x - 0.75 * w, z - 1]], max(0, base - 5), base + 0.25 * w,
          { flare: 1.24, top: y < 7 ? "karibaDamRock" : "karibaDamShelf", shade: 0.63 + 0.35 * grain(key) });
      }
    }
  }
}

function station(out: Builder, full: boolean): void {
  out.box(pier, [-272, 79, -8], [-237, 100.2, 27.2]);
  out.box("karibaDamCabin", [-269, 100.2, 0], [-240, 108.3, 18]);
  out.box(crest, [-269.6, 108.3, -0.6], [-239.4, 109, 18.6]);
  for (const dir of sides) {
    const x = dir * 94;
    out.box(pier, [x - 2.2, 0, -44], [x + 2.2, 15, 63]);
    out.box(crest, [x - 2.42, 15, -44], [x + 2.42, 15.58, 63.2]);
    const a = dir * reach;
    const b = dir * (reach + 10);
    const start = min(a, b);
    const end = max(a, b);
    out.quad("karibaDamRoad", arc(start, 100, 6.5), arc(end, 100, 6.5),
      arc(end, 100, -6.5), arc(start, 100, -6.5));
    if (!full) continue;
    for (const d of [-6.16, 6.16]) {
      out.stick(crest, arc(a, 100.39, d), arc(b, 100.39, d), 0.68, 1.08);
      out.stick(rail, arc(a, 101.29, d), arc(b, 101.29, d), 0.11);
      for (let j = 0; j <= 4; j++) {
        const s = a + dir * 2.5 * j;
        out.stick(rail, arc(s, 100.85, d), arc(s, 101.34, d), 0.11);
      }
    }
    for (let i = 0; i < 3; i++) {
      const d = -4.35 + 2.9 * i;
      const p = (y: number, offset: number) => arc(a + dir * 3, y, d + offset);
      out.stick(rail, p(100, 0), p(102.2, 0), 0.12);
      out.stick(rail, p(100.25, 0), p(100.25, 2.9), 0.09);
      out.stick(rail, p(102.1, 0), p(102.1, 2.9), 0.09);
      out.stick(rail, p(102.1, 0), p(100.25, 2.9), 0.07);
      out.stick(rail, p(100.25, 0), p(102.1, 2.9), 0.07);
    }
    out.stick(rail, arc(a + dir * 3, 100, 4.35), arc(a + dir * 3, 102.2, 4.35), 0.12);
  }
  if (!full) return;
  for (let i = 0; i < 9; i++) {
    const x = -267.8 + 3.05 * i;
    for (const y of [101.45, 105.27]) {
      out.pane(glass, [x, y, 18.03], [2.21, 0, 0], [0, 1.86, 0]);
      out.block(rail, [x + 1.07, y, 18.04], [0.075, 0, 0], [0, 1.86, 0], [0, 0, 0.08]);
      out.block(crest, [x - 0.1, y - 0.17, 18], [2.41, 0, 0], [0, 0.17, 0], [0, 0, 0.21]);
    }
  }
  for (let i = 0; i < 6; i++) {
    out.pane(glass, [-239.98, 105, 17 - 2.8 * i], [0, 0, -2.2], [0, 2.1, 0]);
  }
  out.box(steel, [-240.01, 100.2, 6], [-239.9, 104.6, 12]);
  for (let i = 0; i < 16; i++) {
    out.block(rail, [-239.88, 100.36 + i * 0.26, 6.1], [0.09, 0, 0], [0, 0.075, 0], [0, 0, 5.8], 0.61);
  }
  out.box(crest, [-268, 100.2, 18], [-265, 104.27, 20]);
  for (let i = 0; i < 22; i++) {
    out.block(pier, [-268, 100.2, 20 + 0.32 * i], [3, 0, 0], [0, 0.185 * (22 - i), 0], [0, 0, 0.32]);
  }
  for (const x of [-267.9, -265.1]) {
    out.stick(rail, [x, 105.22, 20], [x, 101.16, 27.04], 0.075);
    for (let i = 0; i <= 22; i += 2) {
      const z = 20 + i * 0.32;
      const y = 104.27 - 0.185 * i;
      out.stick(rail, [x, y - 0.04, z], [x, y + 0.97, z], 0.066);
    }
  }
  for (const dir of sides) {
    const x = dir * 94;
    for (let i = 0; i < 14; i++) {
      const z = -43 + 8 * i;
      out.block(pier, [x - dir * 2.24, 0, z], [dir * 0.17, 0, 0], [0, 15, 0], [0, 0, 0.13], 0.44);
      if (i < 13) out.block(pier, [x - dir * 2.32, 6.1, z], [dir * 0.24, 0, 0], [0, 0.23, 0], [0, 0, 7.9], 0.59);
    }
    // Stepped drainage gallery where the arch enters the rock.
    for (let i = 0; i < 34; i++) {
      const s = dir * (65 + 6 * i);
      const y = 2.2 + (i < 6 ? 2.4 * i : 14.4 + 2.94 * (i - 6));
      const h = i < 6 ? 2.4 : 2.94;
      const l = dir > 0 ? s : s - 6;
      const r = l + 6;
      const low = dir > 0 ? y : y + h;
      const high = dir > 0 ? y + h : y;
      const a = wall(l, low, 3.4);
      const b = wall(r, high, 3.4);
      out.quad(crest, a, b, wall(r, high, -0.15), wall(l, low, -0.15));
      out.quad(pier, wall(l, max(0, low - 5), 3.4), wall(r, max(0, high - 5), 3.4), b, a, 0.8);
      out.stick(crest, a, b, 0.38, 0.46);
      if (i % 4 === 1) {
        const p = (u: number, v: number) => wall(s + dir * u, y + v, 0.12);
        const u = dir > 0 ? 0 : 1.6;
        out.quad(steel, p(u, 0.86), p(1.6 - u, 0.86), p(1.6 - u, 2.04), p(u, 2.04), 0.36);
        out.stick(pier, p(0, 2.05), p(1.6, 2.05), 0.71, 0.23);
      }
    }
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  gorge(out, full);
  concrete(out, full);
  road(out, full);
  station(out, full);
  return out.done();
}

export const karibaDam: Landmark = {
  id: "kariba-dam",
  name: { en: "Kariba Dam", ja: "カリバダム" },
  place: { en: "Zambia and Zimbabwe", ja: "ザンビアとジンバブエの国境" },
  year: 1960,
  status: "real",
  height,
  heights: { architectural: 128 },
  heightSource: { en: "English Wikipedia (128 m from the foundation)", ja: "ウィキペディア英語版（基礎から128m）" },
  at: { lon: 28.76166667, lat: -16.52222222 },
  turn: 56,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Rhys Jones (CC BY 2.0), Suesen (CC BY-SA 3.0), JonGT (CC BY-SA 4.0), Manfidza (CC BY-SA 4.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのRhys Jones（CC BY 2.0）、Suesen（CC BY-SA 3.0）、JonGT（CC BY-SA 4.0）、Manfidza（CC BY-SA 4.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "We followed the curve of the wall, the six gates and the road along the top in the photographs, and estimated the height above the river.",
      ja: "写真を見て、ダムの壁の曲がり方、六つの水門、上を通る道路をなぞり、川の水面からの高さを見積もりました。",
    },
  },
  tags: ["dam", "arch", "zambia", "zimbabwe"],
  setting: { surroundings: "rock", light: "flood", lamp: "#ffdbac" },
  build,
};
