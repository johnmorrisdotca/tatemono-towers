import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

const face = "aswanHighDamFace";
const riprap = "aswanHighDamRiprap";
const crest = "aswanHighDamCrest";
const road = "aswanHighDamRoad";
const kerb = "aswanHighDamKerb";
const paint = "aswanHighDamPaint";
const steel = "aswanHighDamSteel";
const pier = "aswanHighDamPier";
const gate = "aswanHighDamGate";
const glass = "aswanHighDamGlass";
const crane = "aswanHighDamCrane";
const rock = "aswanHighDamRock";
const cleft = "aswanHighDamCleft";
const ledge = "aswanHighDamLedge";
const garden = "aswanHighDamGarden";
const reeds = "aswanHighDamReeds";
const sand = "aswanHighDamSand";
const granite = "aswanHighDamGranite";
const sides = [-1, 1];
const deck = 86;
const lake = 73;
const height = 156;

function grain(i: number, j: number): number {
  const v = Math.sin(71.31 * i + 193.13 * j) * 21731.53;
  return v - Math.floor(v);
}

// The bends in the maintenance roads are much tighter than the bow of the crest.
function site(x: number, y: number, z: number): Vec3 {
  const bow = 25 * (x / 640) ** 2 * Math.max(0, Math.min(1, (114 - z) / 94));
  const bend = Math.max(0, (x + 320) / 960) ** 2;
  const sweep = z <= 20 ? 0 : z <= 114 ? 37 * (z - 20) / 94
    : z <= 128 ? 37 : z <= 210 ? 37 + 44 * (z - 128) / 82
    : z <= 228 ? 81 : 81 + Math.min(1, (z - 228) / 75) * 54;
  return [x, y, z + bow + bend * sweep];
}

function strip(out: Builder, m: MaterialName, a: number, b: number, y: number, back: number, front: number, shade = 1): void {
  out.quad(m, site(a, y, front), site(b, y, front), site(b, y, back), site(a, y, back), shade);
}

type Level = readonly [z: number, y: number];

// A pitched stone skin above the first bench, with finer, sand-covered fill below.
function slope(out: Builder, full: boolean, m: MaterialName, left: number, right: number,
  [z0, y0]: Level, [z1, y1]: Level, courses: number, shade: number): void {
  const rows = full ? courses : 1;
  const n = Math.ceil((right - left) / (full ? 4 : 160));
  const point = (i: number, j: number): Vec3 => {
    const inside = i > 0 && i < n && j > 0 && j < rows;
    const u = inside ? grain(i + z0, j) - 0.5 : 0;
    const v = inside ? grain(j, i - z1) - 0.5 : 0;
    const t = (j + 0.58 * v) / rows;
    const stagger = inside && j % 2 ? 0.38 : 0;
    const x = left + (right - left) * (i + stagger + 0.46 * u) / n;
    return site(x, y0 + (y1 - y0) * t + u * (y0 === deck ? 0.32 : 0.12), z0 + (z1 - z0) * t);
  };
  for (let i = 0; i < n; i++) {
    const panel = grain(Math.floor(i / 4), z1);
    for (let j = 0; j < rows; j++) {
      const a = point(i, j + 1);
      const b = point(i + 1, j + 1);
      const c = point(i + 1, j);
      const d = point(i, j);
      if (!full) {
        out.quad(m, a, b, c, d, shade);
        continue;
      }
      const r = grain(i, j + z0);
      const stain = panel < 0.09 ? 0.8 + 0.2 * j / rows : 1;
      const repair = grain(Math.floor(i / 3), Math.floor(j / 2) + z0) > 0.96;
      const tone = repair ? 1 : shade * stain * (0.82 + panel * 0.06 + r * 0.12);
      out.tri(m, a, b, c, tone);
      if (y0 === deck && r < 0.47) {
        const joint = (v: Vec3): Vec3 => [
          v[0] * 0.964 + c[0] * 0.036, v[1] * 0.964 + c[1] * 0.036 + 0.024,
          v[2] * 0.964 + c[2] * 0.036,
        ];
        out.quad(m, a, b, joint(b), joint(a), tone * 0.53);
      }
      if (r > (y0 === deck ? 0.52 : 0.92)) {
        const p: Vec3 = [0.4 * a[0] + 0.35 * c[0] + 0.25 * d[0],
          0.4 * a[1] + 0.35 * c[1] + 0.25 * d[1] + 0.11,
          0.4 * a[2] + 0.35 * c[2] + 0.25 * d[2]];
        out.tri(m, a, c, p, tone * 0.83);
        out.tri(m, c, d, p, tone);
        out.tri(m, d, a, p, tone * 0.94);
      } else out.tri(m, a, c, d, tone * (0.93 + 0.07 * grain(j, i)));
    }
  }
}

function end(out: Builder, x: number, side: number, levels: readonly Level[]): void {
  for (let i = 1; i < levels.length; i++) {
    const [z, y] = levels[i - 1]!;
    const [w, h] = levels[i]!;
    const a = site(x, 0, z);
    const b = site(x, y, z);
    const c = site(x, h, w);
    const d = site(x, 0, w);
    if (y > 0) out.tri(rock, a, side > 0 ? b : c, side > 0 ? c : b);
    if (h > 0) out.tri(rock, a, side > 0 ? c : d, side > 0 ? d : c);
  }
}

function berm(out: Builder, full: boolean, left: number, right: number, y: number, z: number, width: number): void {
  for (let a = left; a < right; a += full ? 16 : 160) {
    const b = Math.min(right, a + (full ? 16 : 160));
    if (!full) {
      strip(out, crest, a, b, y, z, z + width, 0.89);
      continue;
    }
    const center = z + width / 2;
    strip(out, sand, a, b, y, z, center - 3.6, 0.94);
    strip(out, road, a, b, y, center - 3.6, center + 3.6, y === 7 ? 0.85 : 1);
    strip(out, crest, a, b, y, center + 3.6, z + width);
    strip(out, kerb, a, b, y + 0.025, z + 0.35, z + 0.76, 0.8);
    if (y === 7) {
      const lip = z + width - 0.38;
      out.stick(crest, site(a, y + 0.47, lip), site(b, y + 0.47, lip), 0.58, 0.98);
      out.stick(paint, site(a, y + 1, lip), site(b, y + 1, lip), 0.72, 0.1);
    }
    if (a % 48 === 0 && y !== 56) {
      const u = z + 1;
      out.tube(steel, site(a, y, u), site(a, y + 7.7, u), 0.19);
      out.stick(steel, site(a - 1.1, y + 7, u), site(a + 1.1, y + 7, u), 0.13);
      if (a + 48 <= right) {
        const mid = site(a + 24, y + 5.9, u);
        out.stick(kerb, site(a, y + 7, u), mid, 0.055);
        out.stick(kerb, mid, site(a + 48, y + 7, u), 0.055);
      }
    }
    for (let j = 0; j < 8; j++) {
      const x = a + j * 2;
      const u = center + 3.6;
      const m = j % 2 ? kerb : paint;
      strip(out, m, x, x + 2, y + 0.18, u, u + 0.32);
      out.quad(m, site(x, y, u + 0.32), site(x + 2, y, u + 0.32),
        site(x + 2, y + 0.18, u + 0.32), site(x, y + 0.18, u + 0.32));
    }
  }
}

function stairs(out: Builder, x: number, [z, y]: Level, [w, h]: Level): void {
  const n = Math.ceil((y - h) / 0.18);
  const step = (i: number, j: number, dx: number) =>
    site(x + dx, y + 0.18 - i * (y - h) / n, z + j * (w - z) / n);
  for (let i = 0; i < n; i++) {
    const a = step(i, i + 1, -1.2);
    const b = step(i, i + 1, 1.2);
    out.quad(crest, a, b, step(i, i, 1.2), step(i, i, -1.2));
    out.quad(pier, step(i + 1, i + 1, -1.2), step(i + 1, i + 1, 1.2), b, a, 0.79);
  }
  for (const s of sides) {
    out.stick(crest, step(0, 0, s * 1.22), step(n, n, s * 1.22), 0.27, 0.68);
  }
}

function fill(out: Builder, full: boolean): void {
  const upper = [[-306, 0], [-76, 70], [-20, deck], [20, deck], [114, 56]] as const;
  const lower = [[114, 56], [128, 56], [210, 30], [228, 30], [303, 7], [324, 7], [346, 0]] as const;
  const yard = [[114, 56], [128, 56], [150, 49], [218, 49], [229, 34],
    [244, 34], [266, 14], [294, 14], [312, 0]] as const;
  slope(out, full, riprap, -640, 640, upper[0], upper[1], 1, 0.65);
  slope(out, full, riprap, -640, 640, upper[1], upper[2], 10, 0.94);
  slope(out, full, face, -640, 640, upper[3], upper[4], 25, 0.86);
  berm(out, full, -640, 640, 56, 114, 14);
  for (const [a, b] of [[-640, -576], [-320, 640]] as const) {
    slope(out, full, face, a, b, lower[1], lower[2], 17, 1);
    berm(out, full, a, b, 30, 210, 18);
    slope(out, full, face, a, b, lower[3], lower[4], 15, 0.98);
    berm(out, full, a, b, 7, 303, 21);
    slope(out, full, face, a, b, lower[5], lower[6], 3, 0.77);
    end(out, a, -1, lower);
    end(out, b, 1, lower);
  }
  for (const s of sides) {
    end(out, s * 640, s, upper);
    end(out, -448 + s * 128, s, yard);
  }
  for (let i = 2; i < yard.length; i++) {
    const [z, y] = yard[i - 1]!;
    const [w, h] = yard[i]!;
    const m = y === h ? ledge : pier;
    for (let a = -576; a < -320; a += full ? 8 : 128) {
      const b = a + (full ? 8 : 128);
      out.quad(m, [a, h, w], [b, h, w], [b, y, z], [a, y, z], 0.85 + 0.15 * grain(a, i));
      if (full && h !== y) {
        out.pane(pier, [a, h + 0.02, w + 0.03], [0.12, 0, 0], [0, y - h, z - w], 0.48);
        const length = 0.3 + 0.65 * grain(i, a);
        out.tri(pier, [a + 1, y, z + 0.06], [a + 1.4, y - length * (y - h), z + length * (w - z) + 0.06],
          [a + 2.6, y, z + 0.06], 0.68);
      }
    }
  }
  if (!full) return;
  for (const x of [-280, 248]) {
    stairs(out, x, upper[3], upper[4]);
    stairs(out, x, lower[1], lower[2]);
    stairs(out, x, lower[3], lower[4]);
  }
}

function highway(out: Builder, full: boolean): void {
  const span = full ? 16 : 160;
  for (let a = -640; a < 640; a += span) {
    const b = a + span;
    strip(out, road, a, b, deck, -13, 13);
    strip(out, crest, a, b, deck, -20, -13);
    strip(out, crest, a, b, deck, 13, 20);
    if (!full) continue;
    strip(out, crest, a, b, deck + 0.12, -1.6, 1.6, 0.81);
    for (const s of sides) {
      strip(out, paint, a, b, deck + 0.02, s * 12.4 - 0.09, s * 12.4 + 0.09);
      strip(out, paint, a + 2, a + 8, deck + 0.02, s * 7.1 - 0.09, s * 7.1 + 0.09);
      const z = s * 19.55;
      for (const y of [deck + 0.55, deck + 1.14]) out.stick(steel, site(a, y, z), site(b, y, z), 0.1, 0.09);
      for (let x = a; x < b; x += 4) {
        out.stick(steel, site(x, deck, z), site(x, deck + 1.16, z), 0.12);
        for (let j = 0; j < 2; j++) {
          const u = x + 2 * j;
          const k = s * 13;
          const m = j ? paint : kerb;
          strip(out, m, u, u + 2, deck + 0.22, k - 0.3, k + 0.3);
          out.quad(m, site(u, deck, k + 0.3), site(u + 2, deck, k + 0.3),
            site(u + 2, deck + 0.22, k + 0.3), site(u, deck + 0.22, k + 0.3));
        }
      }
    }
  }
  for (let a = 640; a < 880; a += span) {
    const b = Math.min(880, a + span);
    strip(out, road, a, b, deck, -13, 13);
    for (const s of sides) {
      const u = 20 * s;
      strip(out, crest, a, b, deck, Math.min(u, 13 * s), Math.max(u, 13 * s));
      const l = s > 0 ? a : b;
      const r = s > 0 ? b : a;
      out.quad(sand, site(l, 84, u + 6 * s), site(r, 84, u + 6 * s), site(r, deck, u), site(l, deck, u));
    }
  }
  out.quad(sand, site(880, 84, 26), site(880, 84, -26), site(880, deck, -20), site(880, deck, 20));
  for (const s of sides) {
    const step = full ? 8 : 160;
    for (let x = full ? -608 : -640; x < 864; x += step) {
      const z = 16.2 * s;
      const b = Math.min(x + step, 864);
      const h = (u: number) => deck + 3.4 + (full ? grain(u, s) * 1.25 : 0);
      const w = (u: number) => full ? 2.3 + grain(s, u) * 0.65 : 3;
      const p = (u: number, v: number, y: number) => site(u, y, z + v);
      const tint = 0.68 + 0.31 * grain(x, 3 * s);
      if (full) out.stick(rock, p(x + 4, 0, deck), p(x + 4, 0, deck + 1.6), 0.46);
      const foot = full ? deck + 1.45 : deck;
      const top = (u: number, side: number) => p(u, side * w(u), h(u));
      out.quad(garden, p(x, 1.9, foot), p(b, 1.9, foot), top(b, 1), top(x, 1), tint);
      out.quad(garden, p(b, -1.9, foot), p(x, -1.9, foot), top(x, -1), top(b, -1), tint);
      out.quad(garden, top(x, 1), top(b, 1), top(b, -1), top(x, -1), tint);
      if (full) {
        if (x === -608) out.quad(garden, p(x, -1.9, foot), p(x, 1.9, foot), top(x, 1), top(x, -1), tint);
        if (b === 864) out.quad(garden, p(b, 1.9, foot), p(b, -1.9, foot), top(b, -1), top(b, 1), tint);
        out.quad(garden, p(x, -1.9, foot), p(b, -1.9, foot), p(b, 1.9, foot), p(x, 1.9, foot), 0.59);
      }
    }
  }
  if (!full) return;
  for (let x = -608; x <= 864; x += 32) {
    const z = site(x, deck, 0)[2];
    out.tube(steel, [x, deck, z], [x, 87.3, z], 0.34);
    out.tube(steel, [x, 87.3, z], [x, 94.1, z], 0.17);
    for (const s of sides) {
      out.tube(steel, [x, 94, z], [x, 94.9, z + s * 1.15], 0.1);
      const t = z + s * 1.26;
      out.box(kerb, [x - 0.2, 94.84, t - 0.42], [x + 0.2, 95.12, t + 0.42]);
      out.box("aswanHighDamLamp", [x - 0.16, 94.74, t - 0.36], [x + 0.16, 94.84, t + 0.36]);
    }
  }
}

// Five folded leaves open above the circular viewing gallery.
function lotus(out: Builder, full: boolean): void {
  const polar = (a: number, r: number, y: number): Vec3 => [804 + r * Math.cos(a), y, -31 + r * Math.sin(a)];
  const n = full ? 40 : 10;
  for (let j = 0; j < n; j++) {
    const a = j * 2 * Math.PI / n;
    const b = (j + 1) * 2 * Math.PI / n;
    out.quad(crest, polar(a, 49, 84), polar(a, 46, 86), polar(b, 46, 86), polar(b, 49, 84));
    out.tri(crest, polar(a, 46, 86), polar(a, 0, 86), polar(b, 46, 86));
    out.quad(granite, polar(a, 22, 86), polar(a, 21, 87), polar(b, 21, 87), polar(b, 22, 86));
    out.tri(granite, polar(a, 21, 87), polar(a, 0, 87), polar(b, 21, 87));
    out.quad(granite, polar(a, 12, 127), polar(a, 12, 130), polar(b, 12, 130), polar(b, 12, 127), 0.8);
    out.quad(granite, polar(a, 12, 130), polar(a, 8, 130), polar(b, 8, 130), polar(b, 12, 130));
    if (full) {
      out.quad(granite, polar(b, 8, 127), polar(b, 8, 130), polar(a, 8, 130), polar(a, 8, 127));
      out.quad(granite, polar(b, 12, 127), polar(b, 8, 127), polar(a, 8, 127), polar(a, 12, 127));
      out.quad(glass, polar(a, 12.03, 127.8), polar(a, 12.03, 129.5),
        polar(b - 0.035, 12.03, 129.5), polar(b - 0.035, 12.03, 127.8));
    }
  }
  for (let i = 0; i < 5; i++) {
    const a = i * 2 * Math.PI / 5 + 0.18;
    const leaf = (r: number, w: number, y: number): Vec3 => {
      const [x, , z] = polar(a, r, y);
      return [x - w * Math.sin(a), y, z + w * Math.cos(a)];
    };
    const tiers = [[87, 13.2, 7.6, 5.1], [117, 14.1, 8.3, 5.4],
      [137, 16.4, 10.9, 4.7], [147, 17.8, 14, 3.6]] as const;
    let last: Vec3[] | undefined;
    for (const [y, r, inner, w] of tiers) {
      const ring = [leaf(r, 0, y), leaf(r - 2.2, w, y), leaf(inner, w * 0.68, y),
        leaf(inner + 0.9, 0, y), leaf(inner, -w * 0.68, y), leaf(r - 2.2, -w, y)];
      if (last) {
        for (let k = 0; k < 6; k++) {
          const j = (k + 1) % 6;
          out.quad(granite, last[k]!, ring[k]!, ring[j]!, last[j]!, k === 2 || k === 3 ? 0.72 : 1);
        }
      }
      last = ring;
    }
    for (let k = 0; k < 6; k++) out.tri(granite, last![k]!, leaf(19, 0, height), last![(k + 1) % 6]!);
  }
}

// Each bank climbs in benches from the waterline to a wind-scoured plateau.
type Station = readonly [along: number, foot: number, ridge: number, top: number];

function bank(out: Builder, full: boolean, side: number, stations: readonly Station[]): void {
  const profile = full
    ? [[0, 0], [0.06, 0.08], [0.19, 0.16], [0.32, 0.35], [0.44, 0.38], [0.56, 0.59],
      [0.69, 0.62], [0.81, 0.83], [0.93, 0.86], [1, 1], [1.32, 1], [1.48, 0.8],
      [1.58, 0.77], [1.74, 0.45], [1.85, 0.4], [2, 0]] as const
    : [[0, 0], [0.32, 0.35], [0.69, 0.62], [1, 1], [1.32, 1], [2, 0]] as const;
  let prev: Vec3[] | undefined;
  let row = 0;
  for (let i = 1; i < stations.length; i++) {
    const [a, b, c, d] = stations[i - 1]!;
    const [w, x, y, z] = stations[i]!;
    const count = full ? Math.ceil((w - a) / 15) : 1;
    for (let j = i === 1 ? 0 : 1; j <= count; j++) {
      const t = j / count;
      const along = a + (w - a) * t;
      const foot = b + (x - b) * t;
      const ridge = c + (y - c) * t;
      const top = d + (z - d) * t;
      const notch = full ? grain(row, 13 + side) - 0.5 : 0;
      const line = profile.map(([u, v], k): Vec3 => {
        const rough = full ? grain(k * 31 + side, row) - 0.5 : 0;
        const west = side === 1 && along >= -125 && along <= 116;
        const outer = (side === 1 ? 1040 : side ? 819 : 473) + 19 * Math.sin(along / 59);
        const shoulder = west ? 894 : ridge + 0.34 * (outer - ridge);
        const dist = u <= 1 ? foot + u * (ridge - foot) : u <= 1.32 ? shoulder
          : shoulder + (u - 1.32) / 0.68 * (outer - shoulder);
        const edge = dist + (u === 2 ? 0 : (notch * 11 + rough * 4) * (1 - 0.57 * v));
        const h = top * v * (1 + (notch * 0.065 + rough * 0.067) * (v === 1 ? west ? 0 : 0.29 : 1));
        return side ? [side * edge, h, along] : [along, h, -edge];
      });
      if (prev) {
        for (let k = 1; k < line.length; k++) {
          const a0 = prev[k - 1]!;
          const b0 = line[k - 1]!;
          const c0 = line[k]!;
          const d0 = prev[k]!;
          const shelf = Math.abs(profile[k]![1] - profile[k - 1]![1]) < 0.07;
          const fissure = grain(k, row) < 0.08 && profile[k]![0] <= 1;
          const m = shelf ? ledge : k === 1 || fissure ? cleft : rock;
          const tone = 0.89 + 0.12 * Math.sin(along / 45 + k) * grain(row, k);
          if (side === -1) {
            out.tri(m, a0, d0, c0, tone * 0.96);
            out.tri(m, a0, c0, b0, tone);
          } else {
            out.tri(m, a0, b0, c0, tone);
            out.tri(m, a0, c0, d0, tone * 0.96);
          }
        }
      }
      prev = line;
      row++;
    }
  }
}

// Low, flat spits of alluvium flank the tailrace.
function spit(out: Builder, full: boolean, x: number, z: number, rx: number, rz: number, h: number): void {
  const n = full ? 52 : 9;
  const edge = (i: number, r: number, y: number): Vec3 => {
    const a = (i % n) * 2 * Math.PI / n;
    const u = r * (0.95 + 0.08 * Math.sin(3 * a) + 0.09 * grain(i % n, x));
    return [x + rx * u * (Math.cos(a) + 0.23 * Math.sin(a)), y, z + rz * u * Math.sin(a)];
  };
  for (let i = 0; i < n; i++) {
    const a = edge(i, 0.76, h);
    const b = edge(i + 1, 0.76, h);
    const m = h < 3 ? garden : sand;
    out.tri(m, a, [x, h, z], b, 0.89 + 0.1 * grain(x, i));
    if (!full) {
      out.quad(rock, edge(i, 1, 0), a, b, edge(i + 1, 1, 0));
      continue;
    }
    const lip = (j: number) => edge(j, 0.92, h * (0.22 + 0.38 * grain(z, j % n)));
    out.quad(rock, lip(i), a, b, lip(i + 1), 0.71 + grain(i, z) * 0.29);
    out.quad(cleft, edge(i, 1, 0), lip(i), lip(i + 1), edge(i + 1, 1, 0));
    if (grain(x, i) < 0.35) {
      out.tri(reeds, edge(i, 0.71, h + 0.04), edge(i, 0.43, h + 0.04), edge(i + 1, 0.71, h + 0.04));
    }
  }
  if (!full) return;
  for (let i = 0; i < 19; i++) {
    const [u, , v] = edge(i * 7, 0.51, h);
    const palm = h > 3 && i % 4 === 0;
    const y = h + (palm ? 7.5 : 1.3) + grain(i, x) * 1.8;
    const r = 2 + 2.1 * grain(i, z);
    if (palm) out.tube(rock, [u - 0.7, h, v], [u, y, v], 0.44);
    const frond = (k: number, length: number, rise: number): Vec3 =>
      [u + r * length * Math.cos(k), y + rise, v + r * length * Math.sin(k)];
    for (let j = 0; j < 7; j++) {
      const a = j * 2 * Math.PI / 7;
      const b = (j + 1) * 2 * Math.PI / 7;
      if (palm) {
        const tip = frond((a + b) / 2, 1.17, -1.6);
        out.quad(j % 2 ? garden : reeds, frond(a, 0.44, 0.5), [u, y, v], frond(b, 0.44, 0.5), tip);
      } else {
        out.tri(garden, frond(a, 1, h - y), [u, y, v], frond(b, 1, h - y), 0.65 + 0.32 * grain(i, j));
      }
    }
  }
}

function valley(out: Builder, full: boolean): void {
  out.pane("aswanHighDamLake", [-632, lake, -18], [1264, 0, 0], [0, 0, -318]);
  bank(out, full, 0, [
    [-766, 230, 310, 0], [-663, 241, 304, 82], [-471, 263, 317, 78],
    [-287, 217, 282, 80], [-184, 167, 279, 85], [-61, 245, 304, 79],
    [137, 218, 310, 78], [258, 124, 288, 89], [399, 191, 283, 82],
    [510, 238, 316, 78], [674, 159, 304, 85], [787, 219, 314, 0],
  ]);
  const reach = [[278, -617, 570], [370, -620, 443], [434, -572, 298], [513, -543, 253],
    [568, -475, 334], [631, -407, 397], [705, -361, 342], [798, -320, 229]] as const;
  for (let i = 1; i < reach.length; i++) {
    const [a, l, r] = reach[i - 1]!;
    const [b, u, v] = reach[i]!;
    out.quad("aswanHighDamRiver", [u, 0.06, b], [v, 0.06, b], [r, 0.06, a], [l, 0.06, a]);
  }
  for (const s of sides) {
    const east = s < 0;
    bank(out, full, s, [
      [-451, 522, 608, 0], [-374, 532, 597, 82], [-315, east ? 489 : 317, 601, 86],
      [-224, east ? 556 : 439, 611, 84], [-125, 557, 603, 85], [-44, 546, 609, 85],
      [42, 568, 616, 85], [116, 553, 637, 85], [223, east ? 581 : 459, 661, 68],
      [315, east ? 576 : 389, 645, 54], [370, east ? 563 : 367, 615, 47],
      [434, east ? 511 : 226, 571, 51], [513, east ? 465 : 174, 529, 55],
      [568, east ? 383 : 255, 505, 49], [631, east ? 332 : 324, 538, 39],
      [705, east ? 294 : 269, 476, 43], [798, east ? 234 : 166, 405, 29],
      [849, east ? 226 : 154, 439, 0],
    ]);
    if (!full) continue;
    for (let i = 0; i < 135; i++) {
      const z = 359 + grain(i, s) * 202;
      const x = s * ((east ? 551 : 192) + (east ? (360 - z) * 0.72 : Math.abs(z - 492) * 0.74) + 56 * grain(i, 6));
      const r = 1.1 + grain(17, i) ** 3 * 9;
      const tip: Vec3 = [x + r * 0.22, r * (0.37 + grain(3, i) * 0.6), z];
      const foot = (j: number): Vec3 => [x + r * Math.cos(j * Math.PI / 3), 0, z - 0.76 * r * Math.sin(j * Math.PI / 3)];
      for (let j = 0; j < 6; j++) out.tri(j % 3 ? rock : cleft, foot(j), foot(j + 1), tip, 0.76 + 0.24 * grain(i, j));
    }
  }
  spit(out, full, -247, 423, 74, 100, 6.3);
  spit(out, full, 236, 462, 85, 61, 5.2);
  spit(out, full, 103, 554, 33, 13, 1.8);
  spit(out, full, -154, 519, 23, 11, 1.2);
  if (full) {
    for (let i = 0; i < 460; i++) {
      const z = 367 + 411 * grain(i, 7);
      const x = -151 + 286 * grain(9, i) + Math.sin(z * 0.043) * 16;
      const l = 1.2 + 19 * grain(i, 22) ** 2;
      const w = 0.15 + 0.66 * grain(i, 33);
      out.quad("aswanHighDamCurrent", [x, 0.083, z + l], [x + w, 0.083, z],
        [x - 0.07 * l, 0.083, z - l], [x - w, 0.083, z], 0.65 + 0.34 * grain(i, 1));
    }
  }
}

function intake(out: Builder, full: boolean): void {
  out.box(pier, [-572, 0, -205], [-324, 76, -171], 0.92, "-y");
  out.box(crest, [-574, 76, -207], [-322, 77, -169]);
  for (let i = 0; i < 6; i++) {
    const x = -548 + i * 40;
    out.box(gate, [x - 14, 77, -199], [x + 14, 77.6, -177]);
    out.box(crest, [x - 4, 74.5, -169], [x + 4, 76, -29]);
    if (!full) continue;
    for (let j = -12; j <= 12; j += 2) {
      out.stick(steel, [x + j, 77.65, -199], [x + j, 77.65, -177], 0.21, 0.22);
    }
    for (const s of sides) {
      const u = x + 3.8 * s;
      out.stick(steel, [u, 77, -169], [u, 77, -29], 0.11);
      for (let z = -169; z < -29; z += 7) out.stick(steel, [u, 76, z], [u, 77, z], 0.13);
      out.box(pier, [x + 16 * s - 1.2, 0, -206], [x + 16 * s + 1.2, 78, -174]);
    }
    for (let z = -150; z < -38; z += 26) out.box(pier, [x - 2, 0, z], [x + 2, 74.5, z + 2.4]);
  }
  for (const s of sides) {
    const z = -188 + s * 15;
    out.box(steel, [-571, 77, z - 0.23], [-325, 77.38, z + 0.23]);
    out.box(crane, [-513, 77.38, z - 1.1], [-503, 78.9, z + 1.1]);
    for (const k of sides) {
      const x = -508 + k * 3.6;
      out.stick(crane, [x, 78.9, z], [x, 92, z - 1.6 * s], 1.1, 1.3);
      if (!full) continue;
      out.stick(steel, [x, 78.9, z], [x - k * 7.2, 92, z - 1.6 * s], 0.27);
      out.stick(steel, [x, 92, -204], [x, 92, -172], 0.47);
      for (let j = 0; j < 8; j++) {
        const t = -204 + 4 * j;
        out.stick(crane, [x, 92, t], [x, 94.6, t + 2], 0.3);
        out.stick(crane, [x, 94.6, t + 2], [x, 92, t + 4], 0.3);
      }
    }
  }
  out.box(crane, [-512.4, full ? 94.5 : 92, -205], [-503.6, 95.3, -171]);
  out.box(gate, [-511, 95.3, -192], [-505, 97.6, -184]);
  out.box(crane, [-511.3, 97.6, -192.4], [-504.7, 98, -183.6]);
}

function pylons(out: Builder): void {
  for (const [x, z, foot] of [[-666, 226, 50], [-642, 402, 33], [579, 322, 29], [483, 525, 36]] as const) {
    const tier = [[0, 6], [18, 3.6], [32, 1.7], [39, 2.2], [46, 1.1], [52, 0.55]] as const;
    const corner = (i: number, j: number): Vec3 => {
      const [y, r] = tier[i]!;
      const k = j % 4;
      return [x + (k < 2 ? -r : r), foot + y, z + (k === 1 || k === 2 ? r : -r)];
    };
    for (let i = 1; i < tier.length; i++) {
      for (let j = 0; j < 4; j++) {
        const a = corner(i - 1, j);
        const b = corner(i, j);
        const c = corner(i, j + 1);
        out.stick(steel, a, b, 0.38);
        out.stick(steel, b, c, 0.21);
        out.stick(steel, a, c, 0.17);
        out.stick(steel, corner(i - 1, j + 1), b, 0.17);
      }
    }
    for (const s of sides) {
      for (const [y, length] of [[39, 14], [46, 9]] as const) {
        const tip: Vec3 = [x + length * s, foot + y, z];
        out.stick(steel, [x, foot + y, z], tip, 0.37);
        out.stick(steel, [x, foot + y + 5, z], tip, 0.24);
        out.tube(gate, tip, [tip[0], foot + y - 3, z], 0.53);
      }
    }
  }
}

function switchyard(out: Builder, full: boolean): void {
  for (let i = 0; i < 6; i++) {
    const x = -548 + i * 40;
    out.box(pier, [x - 17, 49, 163], [x + 17, 49.6, 211], 0.88);
    out.box(gate, [x - 11, 49.6, 181], [x + 11, 54, 189]);
    if (!full) {
      out.box(steel, [x - 15, 49.6, 203], [x - 13, 66, 206]);
      out.box(steel, [x + 13, 49.6, 203], [x + 15, 66, 206]);
      out.box(steel, [x - 18, 65, 203], [x + 18, 67, 206]);
      continue;
    }
    for (const z of [168, 206]) {
      for (const s of sides) {
        const u = x + s * 14;
        for (const k of sides) out.stick(steel, [u + k * 1.8, 49.6, z], [u + k * 0.4, 65, z], 0.44);
        out.stick(steel, [u - 1.1, 58, z], [u + 1.1, 58, z], 0.28);
        out.stick(steel, [u - 1.8, 49.6, z], [u + 1.1, 58, z], 0.19);
        out.stick(steel, [u + 1.1, 58, z], [u - 0.4, 65, z], 0.19);
      }
      for (const h of [65, 66.5]) out.stick(steel, [x - 18, h, z], [x + 18, h, z], 0.25);
      for (let j = 0; j < 18; j++) {
        const u = x - 18 + 2 * j;
        out.stick(steel, [u, j % 2 ? 65 : 66.5, z], [u + 2, j % 2 ? 66.5 : 65, z], 0.15);
      }
    }
    for (let j = 0; j < 22; j++) {
      out.block(steel, [x - 10.8 + j, 50, 180.4], [0.28, 0, 0], [0, 3.6, 0], [0, 0, 9.2]);
    }
    for (const u of [x - 9, x, x + 9]) {
      for (const z of [168, 206]) {
        out.tube(gate, [u, 62, z], [u, 65, z], 0.26);
        for (let j = 0; j < 4; j++) out.tube(steel, [u, 62 + j * 0.68, z], [u, 62.26 + j * 0.68, z], 0.61);
        out.tube(steel, [u, 62, z], [u, 58, 185], 0.11);
      }
      out.tube(gate, [u, 54, 185], [u, 58, 185], 0.53);
      out.block(pier, [u - 1.4, 49.6, 195], [2.8, 0, 0], [0, 0.6, 0], [0, 0, 3.6]);
      out.tube(gate, [u, 50.2, 197], [u, 56, 197], 0.78);
      out.stick(steel, [u, 56, 197], [u, 58, 185], 0.19);
      out.stick(steel, [u, 56, 197], [u, 62, 206], 0.19);
      const wire = (t: number): Vec3 => [u, 62 - 11 * t * (1 - t), 168 + 38 * t];
      for (let j = 0; j < 6; j++) out.stick(steel, wire(j / 6), wire((j + 1) / 6), 0.09);
    }
  }
}

function powerhouse(out: Builder, full: boolean): void {
  out.box(pier, [-570, 0, 281], [-326, 8, 343], 0.81, "-y");
  out.box(pier, [-570, 8, 283], [-326, 21, 345]);
  out.box(crest, [-572, 7, 282], [-324, 8.4, 351]);
  out.box(crest, [-572, 21, 281], [-324, 22.6, 347]);
  for (let i = 0; i <= 12; i++) {
    const x = -568 + i * 20;
    out.box(pier, [x - 1.7, 0, 342], [x + 1.7, 7, 352], 0.93, "-y");
    if (i === 12) break;
    out.pane(gate, [x + 1.7, 0, 343.1], [16.6, 0, 0], [0, 7, 0], 0.63);
    out.pane(glass, [x + 1, 13, 345.06], [18, 0, 0], [0, 6.8, 0]);
    if (!full) continue;
    out.block(pier, [x - 0.96, 8.4, 345], [1.92, 0, 0], [0, 12.6, 0], [0, 0, 0.87]);
    out.block(crest, [x, 12.5, 345], [20, 0, 0], [0, 0.5, 0], [0, 0, 0.61]);
    out.pane(gate, [x + 8.4, 8.4, 345.08], [3.2, 0, 0], [0, 3.7, 0]);
    out.stick(steel, [x + 10, 8.4, 345.11], [x + 10, 12.1, 345.11], 0.09);
    for (let j = 1; j < 10; j++) {
      const u = x + 1 + j * 1.8;
      out.block(crest, [u - 0.08, 13, 345], [0.16, 0, 0], [0, 6.8, 0], [0, 0, 0.24]);
      out.stick(steel, [u, 0, 343.3], [u, 7, 343.3], 0.23, 0.46);
    }
    for (const y of [15.2, 17.6]) out.pane(steel, [x + 1, y, 345.13], [18, 0, 0], [0, 0.14, 0]);
    out.box(pier, [x + 3, 22.6, 299], [x + 17, 23.8, 326]);
    out.box(crest, [x + 2.7, 23.8, 298.7], [x + 17.3, 24.1, 326.3]);
    out.pane(glass, [x + 3.2, 22.7, 326.04], [13.6, 0, 0], [0, 0.92, 0]);
    for (const z of [287, 338]) {
      out.stick(steel, [x, 22.73, z], [x + 20, 22.73, z], 0.34, 0.28);
    }
    out.pane(pier, [x, 22.63, 347], [0.16, 0, 0], [0, 0, -66], 0.65);
    out.stick(steel, [x, 9.54, 350.5], [x + 20, 9.54, 350.5], 0.12);
    for (let j = 0; j < 5; j++) out.stick(steel, [x + 4 * j, 8.4, 350.5], [x + 4 * j, 9.54, 350.5], 0.11);
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  valley(out, full);
  fill(out, full);
  highway(out, full);
  lotus(out, full);
  intake(out, full);
  if (full) pylons(out);
  switchyard(out, full);
  powerhouse(out, full);
  return out.done();
}

export const aswanHighDam: Landmark = {
  id: "aswan-high-dam",
  name: { en: "Aswan Dam", ja: "アスワン・ハイ・ダム" },
  place: { en: "Egypt", ja: "エジプト" },
  year: 1970,
  height,
  heights: { architectural: 111 },
  heightSource: {
    en: "English Wikipedia gives 111 m from the foundation. The height above the river is estimated from photographs.",
    ja: "ウィキペディア英語版では基礎から111mです。川の水面からの高さは写真から推定しました。",
  },
  at: { lon: 32.87777778, lat: 23.97055556 },
  turn: 350,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Mhmd515 (CC BY-SA 4.0), Visanu Euarchukiati (CC BY-SA 4.0), David Berkowitz from New York, NY, USA (CC BY 2.0), René Hourdry (CC BY-SA 4.0), Photo: Przemyslaw \"Blueshade\" Idzkiewicz (CC BY-SA 1.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのMhmd515（CC BY-SA 4.0）、Visanu Euarchukiati（CC BY-SA 4.0）、David Berkowitz from New York, NY, USA（CC BY 2.0）、René Hourdry（CC BY-SA 4.0）、Photo: Przemyslaw \"Blueshade\" Idzkiewicz（CC BY-SA 1.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "I followed the stone slopes, roads and power station in the photos and the cross section, estimating the height above the river.",
      ja: "写真と断面図を見て、石の斜面や道路、発電所の形をなぞり、川の水面からの高さを推定しました。",
    },
  },
  tags: ["dam", "nile", "egypt", "hydroelectric"],
  setting: { surroundings: "desert", light: "flood", lamp: "#ffe2b5" },
  build,
};
