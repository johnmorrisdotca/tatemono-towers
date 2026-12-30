import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import { archWall } from "../parts/arch.ts";
import { column } from "../parts/column.ts";
import { dome } from "../parts/dome.ts";
import type { Detail, Landmark } from "../types.ts";
import { hash } from "../vec.ts";

const pi = Math.PI;
const levels = [0, 10.5, 22.3, 33.9, 48] as const;
const arcade = [
  { sill: 0, spring: 5.65 },
  { sill: 1.5, spring: 1.5 + 4.6 },
  { sill: 1.5, spring: 1.5 + 4.6 },
] as const;
const orders = ["doric", "ionic", "corinthian"] as const;

// The eighty passages divide the walk round the outside into equal lengths.
function pierAngles(): number[] {
  const step = pi / 4096;
  const lengths = [0];
  let length = 0;
  for (let i = 0; i < 2048; i++) {
    const t = (i + 0.5) * step;
    length += step * Math.hypot(94.5 * Math.cos(t), 78 * Math.sin(t));
    lengths.push(length);
  }
  let j = 1;
  const quarter = Array.from({ length: 20 }, (_, k) => {
    const s = length * (k + 0.5) / 20;
    while (lengths[j]! < s) j++;
    return step * (j - 1 + (s - lengths[j - 1]!) / (lengths[j]! - lengths[j - 1]!));
  });
  const half = [...quarter, ...quarter.slice().reverse().map((a) => pi - a)];
  return [...half, ...half.map((a) => a + pi)];
}

const angles = pierAngles();
const angle = (i: number): number => angles[(i + 79) % 80]!;
const point = (i: number, inset: number, y: number): Vec3 => {
  const t = angle(i);
  return [(94.5 - inset) * Math.sin(t), y, (78 - inset + Math.max(0, inset - 13) / 76) * Math.cos(t)];
};

function bay(i: number, inset: number) {
  const a = point(i, inset, 0);
  const b = point(i + 1, inset, 0);
  const h = Math.hypot(b[0] - a[0], b[2] - a[2]) / 2;
  const x = (b[0] - a[0]) / (2 * h);
  const z = (b[2] - a[2]) / (2 * h);
  const along = (w: number): Vec3 => [x * w, 0, z * w];
  const normal = (d: number): Vec3 => [-z * d, 0, x * d];
  const at = (u: number, y: number, d = 0): Vec3 => [a[0] + (h + u) * x - d * z, y, a[2] + (h + u) * z + d * x];
  return { h, along, normal, at };
}

type Bay = ReturnType<typeof bay>;

function slab(out: Builder, b: Bay, m: MaterialName, u: number, w: number, y: number, top: number, back: number, front: number, shade = 1): void {
  out.block(m, b.at(u - w / 2, y, back), b.along(w), [0, top - y, 0], b.normal(front - back), shade);
}

function panel(out: Builder, b: Bay, m: MaterialName, left: number, right: number, y: number, top: number, d: number, shade = 1): void {
  out.pane(m, b.at(left, y, d), b.along(right - left), [0, top - y, 0], shade);
}

function band(out: Builder, i: number, m: MaterialName, from: number, y: number, to: number, top: number, shade = 1): void {
  out.quad(m, point(i, from, y), point(i + 1, from, y), point(i + 1, to, top), point(i, to, top), shade);
}

function end(out: Builder, b: Bay, m: MaterialName, side: number, from: number, to: number, depth: number): void {
  const { at, h } = b;
  const x = side * h;
  const a = side > 0 ? 0 : -depth;
  out.quad(m, at(x, from, a), at(x, from, -depth - a), at(x, to, -depth - a), at(x, to, a), 0.83);
}

function windowWall(out: Builder, b: Bay, m: MaterialName, y: number, top: number, depth: number, half: number, sill: number, head: number, shade: number, cap = true): void {
  const { at, h } = b;
  const section = (l: number, r: number, low: number, high: number): void => {
    panel(out, b, m, l, r, low, high, 0, shade);
    panel(out, b, "romanBrick", r, l, low, high, -depth, 0.82 * shade);
  };
  if (half === 0) section(-h, h, y, top);
  else {
    section(-h, -half, y, top);
    section(half, h, y, top);
    section(-half, half, y, sill);
    section(-half, half, head, top);
    out.quad("romanBrickDark", at(-half, sill), at(-half, sill, -depth), at(-half, head, -depth), at(-half, head), 0.77);
    out.quad("romanBrickDark", at(half, sill, -depth), at(half, sill), at(half, head), at(half, head, -depth), 0.66);
    out.quad("travertineShade", at(-half, sill), at(half, sill), at(half, sill, -depth), at(-half, sill, -depth));
    out.quad("romanBrickDark", at(-half, head, -depth), at(half, head, -depth), at(half, head), at(-half, head), 0.53);
  }
  if (cap) out.quad(m, at(-h, top), at(h, top), at(h, top, -depth), at(-h, top, -depth), shade);
}

function passage(out: Builder, b: Bay, m: MaterialName, y: number, top: number, width: number, spring: number, sill: number, depth: number, shade: number, outer = false, fine = false): void {
  const { at, h } = b;
  const detail = outer || fine ? "full" : "light";
  const arch = { width, spring, sill, top: top - y };
  archWall(out, m, at(-h, y), at(h, y), {
    ...arch, depth, shade, reveal: outer || fine ? "travertineShade" : "romanBrickDark",
    revealShade: shade * 0.66,
  }, detail);
  archWall(out, outer ? "travertineShade" : "romanBrick", at(h, y, -depth), at(-h, y, -depth), {
    ...arch, depth: 0, shade: shade * 0.78,
  }, detail);
}

// The wedge-shaped stones fan out above the impost, with a darker joint at the spring.
function archStones(out: Builder, b: Bay, i: number, y: number, radius: number, outer: boolean, brick: boolean): void {
  const { at, h } = b;
  const m = brick ? "romanBrick" : "travertine";
  const edge = (k: number, r: number, d: number): Vec3 => at(-r * Math.cos(k * pi / 16), y + r * Math.sin(k * pi / 16), d);
  for (let k = 0; k < 16; k++) {
    const wear = hash(i, k, y);
    const s = radius + (outer ? 0.23 : 0.47) + 0.14 * wear;
    const d = outer ? 0.14 : 0.08;
    const stone = brick || wear < 0.16 ? "romanBrick" : wear < 0.31 ? "travertineShade" : m;
    out.quad("travertineShade", edge(k, radius, 0), edge(k + 1, radius, 0), edge(k + 1, radius, d), edge(k, radius, d), 0.69);
    out.quad(stone, edge(k, radius, d), edge(k + 1, radius, d), edge(k + 1, s, 0), edge(k, s, 0), 0.91 + 0.2 * wear);
  }
  for (const sign of [-1, 1]) {
    const w = h - radius + 0.15;
    slab(out, b, m, sign * (h - w / 2), w, y - 0.19, y + 0.035, outer ? -2.41 : -2.06, 0.2, 1.04);
    panel(out, b, "travertineShade", sign * (h - w / 2) - w / 2, sign * (h - w / 2) + w / 2, y - 0.28, y - 0.19, 0.09, 0.69);
  }
}

function railing(out: Builder, b: Bay): void {
  for (let j = -7; j <= 7; j++) {
    const x = j * 0.29;
    out.stick("opening", b.at(x, 0, -0.36), b.at(x, 3, -0.36), 0.048, 0.048, b.along(1), 0.55);
  }
  for (const y of [0.32, 2.82]) {
    out.stick("opening", b.at(-2.28, y, -0.33), b.at(2.28, y, -0.33), 0.073, 0.05, [0, 1, 0], 0.55);
  }
}

function weathering(out: Builder, b: Bay, i: number, k: number, spring: number): void {
  const floor = levels[k]!;
  const high = levels[k + 1]! - (k ? 3.1 : 2.35);
  const { at, h } = b;
  for (const sign of [-1, 1]) {
    const seed = i * 7 + sign;
    const height = floor + 0.55 + 1.64 * hash(seed, k, 2);
    const x = sign * (h + 2.25) / 2;
    const w = (h - 2.25) / 2;
    out.quad(hash(seed, k, 3) < 0.6 ? "romanBrick" : "travertineShade",
      at(x - w, floor, 0.012), at(x + w, floor, 0.012), at(x + w, height, 0.012), at(x - w, height - 0.36, 0.012), 1.07);
    const u = sign * (1.98 + 0.32 * hash(seed, k, 4));
    const low = floor + spring + 1.93 + hash(seed, k, 5) * 0.21;
    const l = sign > 0 ? u - 0.31 : -h;
    const r = sign > 0 ? h : u + 0.31;
    out.quad(hash(seed, k, 6) < 0.74 ? "romanBrick" : "travertineShade",
      at(l, low - (sign < 0 ? 0.63 : 0), 0.016), at(r, low - (sign > 0 ? 0.63 : 0), 0.016),
      at(r, high, 0.016), at(l, high, 0.016), 1.06);
    for (let j = 0; j < 7; j++) {
      const upper = j >= 4;
      const p = sign * (upper ? 1.89 + hash(seed, j, k) * 0.94 : 2.35 + hash(seed, j, k) * 0.44);
      const v = upper ? high - 0.17 - hash(k, seed, j) * 0.52
        : floor + 0.35 + (spring - 0.93) * hash(k, seed, j);
      const size = 0.054 + 0.082 * hash(j, k, seed);
      panel(out, b, "opening", p - size / 2, p + size / 2, v, v + size * 0.88, 0.03, 0.54);
    }
  }
}

function order(out: Builder, i: number, level: number, brick: boolean): void {
  const t = angle(i);
  const facing = Math.atan2(78 * Math.sin(t), 94.5 * Math.cos(t));
  const bottom = levels[level]! + (level ? 1.43 : 0);
  const high = levels[level + 1]! - (level ? 3.1 : 2.35);
  const foot = point(i, 0, bottom);
  const m = brick || hash(i, level, 21) < 0.24 ? "romanBrick" : "travertine";
  const x = Math.cos(facing);
  const z = Math.sin(facing);
  const plinth = (y: number, top: number, w: number, d: number): void => {
    out.block("travertine", [foot[0] - w * x / 2 - 0.18 * z, y, foot[2] + w * z / 2 - 0.18 * x],
      [w * x, 0, -w * z], [0, top - y, 0], [d * z, 0, d * x]);
  };
  if (level) plinth(levels[level]!, bottom, 1.53, 0.71);
  if (level < 2) {
    column(out, m, foot, high - bottom, 0.55, "full", {
      order: orders[level]!, base: true, capital: "travertine", segs: 8, facing, flutes: 0,
    });
    return;
  }
  plinth(bottom, bottom + 0.21, 1.4, 0.87);
  dome(out, m, [
    [0.67, bottom + 0.21], [0.72, bottom + 0.32], [0.53, bottom + 0.44], [0.55, bottom + 0.53],
    [0.48, high - 1.14], [0.53, high - 1.06], [0.49, high - 0.97],
    [0.6, high - 0.62], [0.55, high - 0.55], [0.74, high - 0.19],
  ], foot[0], foot[2], "full", { segs: 16, sweep: [facing - 1.62, facing + 1.62] });
  for (let j = -3; j <= 3; j++) {
    const a = facing + j * 0.44;
    const leaf = (s: number, r: number, y: number): Vec3 => [foot[0] + r * Math.sin(a + s), high - y, foot[2] + r * Math.cos(a + s)];
    out.quad("travertine", leaf(-0.13, 0.49, 1), leaf(0.13, 0.49, 1), leaf(0.21, 0.74, 0.49), leaf(-0.21, 0.74, 0.49), 1.04);
    out.tri("travertineShade", leaf(-0.21, 0.74, 0.49), leaf(0.21, 0.74, 0.49), leaf(0, 0.64, 0.36));
  }
  plinth(high - 0.19, high, 1.58, 0.97);
}

function cornice(out: Builder, i: number, level: number, full: boolean): void {
  const y = levels[level + 1]!;
  const attic = level === 3;
  if (full) {
    if (!attic) {
      const base = y - (level ? 3.1 : 2.35);
      const wear = hash(i, level, 13);
      const m = wear < 0.49 || i > 15 ? "romanBrick" : "travertine";
      band(out, i, "travertineShade", 0, base, -0.42, base + 0.17, 0.71);
      band(out, i, "travertine", -0.42, base + 0.17, -0.42, base + 0.46);
      band(out, i, "travertine", -0.42, base + 0.46, -0.14, base + 0.55);
      band(out, i, m, -0.14, base + 0.55, -0.14, y - 0.8, 0.96);
      const b = bay(i, 0);
      const x = (hash(level, i, 11) - 0.5) * 3.1;
      const w = 0.46 + hash(i, level, 7);
      out.quad(wear < 0.49 ? "travertineShade" : "romanBrick",
        b.at(x - w, base + 0.56, 0.16), b.at(x + w, base + 0.56, 0.16),
        b.at(x + w * 0.92, y - 0.84, 0.16), b.at(x - w * 0.8, y - 0.92, 0.16), 0.98);
      band(out, i, "travertineShade", -0.17, y - 1.04, -0.17, y - 0.97, 0.69);
    }
    band(out, i, "travertineShade", attic ? 0 : -0.14, y - (attic ? 1.2 : 0.8), -0.49, y - 0.65, 0.66);
    band(out, i, "travertine", -0.49, y - 0.65, -0.49, y - 0.48);
    if (!attic && hash(i, level, 17) < 0.62) {
      const start = 0.06 + 0.71 * hash(level, i, 14);
      const stop = start + 0.055 + 0.11 * hash(i, 19, level);
      const lip = (t: number, depth: number, v: number): Vec3 => {
        const a = point(i, -depth, v);
        const b = point(i + 1, -depth, v);
        return [a[0] + t * (b[0] - a[0]), v, a[2] + t * (b[2] - a[2])];
      };
      const cuts = [0, start, start + 0.024, stop - 0.018, stop, 1];
      const edge = cuts.map((t, j) => {
        const gap = j === 2 || j === 3;
        return [lip(t, 0.49, y - 0.48), lip(t, gap ? 0.29 : 0.7, y - 0.35),
          lip(t, gap ? 0.34 : 0.7, y - 0.12), lip(t, 0.61, y)];
      });
      for (let j = 0; j < edge.length - 1; j++) {
        const a = edge[j]!;
        const b = edge[j + 1]!;
        for (let k = 0; k < 3; k++) {
          const m = j === 2 ? "romanBrick" : k === 0 ? "travertineShade" : "travertine";
          out.quad(m, a[k]!, b[k]!, b[k + 1]!, a[k + 1]!, k === 0 || j === 2 ? 0.72 : 1.04);
        }
      }
    } else {
      band(out, i, "travertineShade", -0.49, y - 0.48, -0.7, y - 0.35, 0.72);
      band(out, i, "travertine", -0.7, y - 0.35, -0.7, y - 0.12, 1.05);
      band(out, i, "travertine", -0.7, y - 0.12, -0.61, y);
    }
  } else {
    band(out, i, "travertineShade", 0, y - 0.8, -0.7, y - 0.43, 0.76);
    band(out, i, "travertine", -0.7, y - 0.43, -0.61, y, 1.05);
  }
  band(out, i, "travertine", -0.61, y, attic ? 2.48 : 0, y);
}

function attic(out: Builder, i: number, b: Bay): void {
  const { at, h } = b;
  const window = i % 2 === 0;
  const slot = i === 14 || i === 11 || i === 7 || i === 2 || i === -5 || i === -12;
  if (slot) windowWall(out, b, "travertine", 33.9, 35.15, 2.4, 0.34 + 0.19 * hash(i, 2, 1), 34.04, 34.82, 1, false);
  windowWall(out, b, "travertine", slot ? 35.15 : 33.9, 47.86, 2.4, window ? 0.8 : 0, 39, 41.2, 1.04);
  band(out, i, "travertineShade", 0, 35.16, -0.27, 35.31, 0.82);
  band(out, i, "travertine", -0.27, 35.31, 0, 35.54);
  for (const u of i === 15 ? [-h, h] : [-h]) {
    slab(out, b, "travertine", u, 1.22, 33.9, 46.8, -0.13, 0.22);
    slab(out, b, "travertine", u, 1.5, 35.26, 35.65, -0.08, 0.4);
    slab(out, b, "travertine", u, 1.55, 46.15, 46.83, -0.12, 0.46);
  }
  for (const u of [-2.06, 0, 2.06]) {
    slab(out, b, "travertine", u, 0.71, 43.18, 43.8, -0.04, 0.82);
    out.quad("opening", at(u - 0.15, 43.81, 0.59), at(u + 0.15, 43.81, 0.59), at(u + 0.15, 43.81, 0.28), at(u - 0.15, 43.81, 0.28));
    slab(out, b, "travertine", u, 0.54, 46.36, 47.28, -0.05, 0.64, 0.95);
    panel(out, b, "opening", u - 0.14, u + 0.14, 47.49, 47.69, 0.71, 0.76);
  }
  for (let row = 0; row < 12; row++) {
    const y = 35.55 + row * 0.88;
    let l = -h;
    for (let k = 0; l < h - 0.06; k++) {
      const wear = hash(i, row, k);
      const r = Math.min(h, l + 0.76 + hash(k, i, row) * 1.51);
      const left = l;
      l = r + 0.016;
      if (window && left < 0.81 && r > -0.81 && y < 41.2 && y + 0.85 > 39) continue;
      panel(out, b, "travertine", left, r, y, y + 0.86, 0.013, 1.1 - 0.08 * wear);
      if (r - left > 0.57 && hash(row, k, i) < 0.21) {
        const x = left + 0.22;
        panel(out, b, "romanBrickDark", x, x + 0.16, y + 0.16, y + 0.31, 0.027, 0.39);
      }
    }
  }
  if (Math.abs(i) === 15) end(out, b, "romanBrick", Math.sign(i), 33.9, 48, 2.4);
}

function flatArch(out: Builder, b: Bay, y: number, spring: number, r: number): void {
  const p = (x: number, high: number): Vec3 => b.at(x, high, 0.045);
  panel(out, b, "opening", -r, r, y, spring, 0.045, 0.83);
  const a = p(-r, spring);
  const c = p(0, spring + r);
  const e = p(r, spring);
  out.tri("opening", a, e, c);
  out.tri("opening", a, c, p(-0.74 * r, spring + 0.68 * r));
  out.tri("opening", c, e, p(0.74 * r, spring + 0.68 * r));
}

function facade(out: Builder, i: number, full: boolean): void {
  const b = bay(i, 0);
  const brick = i > 15;
  const m = brick ? "romanBrick" : "travertine";
  for (let k = 0; k < 3 && i <= 18 - k; k++) {
    const y = levels[k]!;
    const top = levels[k + 1]!;
    const { spring, sill } = arcade[k]!;
    if (full) {
      passage(out, b, m, y, top, 4.5, spring, sill, 2.4, 0.99 + 0.09 * hash(i, k, 1), true);
      archStones(out, b, i, y + spring, 2.25, true, brick || hash(i, k, 26) < 0.23);
      weathering(out, b, i, k, spring);
      if (!k) railing(out, b);
      order(out, i, k, brick);
      if (i === 18 - k) order(out, i + 1, k, true);
      if (k) {
        band(out, i, "travertineShade", 0, y + 1.26, -0.23, y + 1.4);
        band(out, i, "travertine", -0.23, y + 1.4, 0, y + 1.5);
      }
      band(out, i, "romanBrickDark", 6.65, top - 0.64, 2.26, top - 0.64, 0.62);
      band(out, i, "romanBrick", 2.27, top, 6.67, top, 0.82);
      if (i === -15 || i === 18 - k) end(out, b, "romanBrick", i < 0 ? -1 : 1, y, top, 2.4);
    } else {
      band(out, i, m, 0, y, 0, top);
      flatArch(out, b, y + sill, y + spring, 2.25);
    }
    cornice(out, i, k, full);
    if (i === 18 - k) {
      slab(out, b, "romanBrick", 0, b.h * 2, top, top + 1.29, -1.16, 0, 0.93);
      if (full) {
        slab(out, b, "travertine", 0, b.h * 2, top + 1.29, top + 1.44, -1.18, 0.1);
        slab(out, b, "romanBrick", b.h - 0.67, 1.34, top + 1.4, top + 1.68, -1.34, 0.05);
      }
    }
  }
  if (!brick) {
    if (full) attic(out, i, b);
    else {
      band(out, i, "travertine", 0, 33.9, 0, 48, 0.94);
      band(out, i, "romanBrick", 2.4, 48, 2.4, 33.9, 0.84);
      if (i % 2 === 0) panel(out, b, "opening", -0.8, 0.8, 39, 41.2, 0.05);
    }
    cornice(out, i, 3, full);
  }
}

// The eastern prop has a single long rake. At the west a shorter rake braces each step.
function buttress(out: Builder, i: number, side: number, y: number, height: number, run: number, depth: number): void {
  const a = point(i, 0, y);
  const t = angle(i);
  const x = 94.5 * Math.cos(t);
  const z = -78 * Math.sin(t);
  const l = Math.hypot(x, z);
  const p = (s: number, h: number, d: number): Vec3 => [a[0] + (s * x - d * z) / l, y + h, a[2] + (s * z + d * x) / l];
  const left = side < 0 ? -run : -0.42;
  const right = side < 0 ? 0.42 : run;
  const lTop = side < 0 ? -0.58 : left;
  const rTop = side < 0 ? right : 0.58;
  const face = (d: number) => [p(left, 0, d), p(right, 0, d), p(rTop, height, d), p(lTop, height, d)] as const;
  const front = face(side < 0 ? -0.24 : 0.94);
  const back = face(-depth);
  out.quad("romanBrick", ...front);
  out.quad("romanBrickDark", back[3], back[2], back[1], back[0]);
  for (let j = 0; j < 4; j++) {
    const next = (j + 1) % 4;
    out.quad("romanBrick", front[j]!, back[j]!, back[next]!, front[next]!, 0.88);
  }
}

// The popes' tablet over the west arches, round headed with a cross; its lettering is only lines.
function plaque(out: Builder, b: Bay): void {
  const { at } = b;
  const r = 1.2;
  const head = (k: number, d: number): Vec3 => at(-r * Math.cos(k * pi / 12), 11.3 + r * Math.sin(k * pi / 12), d);
  slab(out, b, "travertine", 0, 3.5, 8.65, 11.3, -0.1, 0.56, 1.17);
  for (let k = 0; k < 12; k++) {
    out.tri("travertine", at(0, 11.3, 0.56), head(k + 1, 0.56), head(k, 0.56), 1.17);
    out.quad("travertine", head(k, 0.56), head(k + 1, 0.56), head(k + 1, -0.1), head(k, -0.1));
  }
  panel(out, b, "opening", -0.09, 0.09, 11.32, 12.32, 0.58, 0.8);
  panel(out, b, "opening", -0.36, 0.36, 11.88, 12.06, 0.58, 0.8);
  for (let line = 0; line < 6; line++) {
    const y = 8.95 + line * 0.37;
    panel(out, b, "travertineShade", -1.45 + 0.5 * hash(line, 1, 2), 1.45 - 0.5 * hash(line, 2, 3), y, y + 0.11, 0.575, 0.85);
  }
}

function west(out: Builder, full: boolean): void {
  for (let k = 0; k < 3; k++) {
    const y = levels[k]!;
    const top = levels[k + 1]!;
    const { spring, sill } = arcade[k]!;
    const first = 19 - k;
    const last = k === 2 ? first - 1 : first + 1;
    buttress(out, first, 1, y, top - 0.48 - y, 3.42, 3.74);
    for (let i = first; i <= last; i++) {
      const b = bay(i, -0.72);
      if (full) {
        passage(out, b, "romanBrick", y, top, 4.5, spring, sill, 4.32, 0.99, true);
        archStones(out, b, i, y + spring, 2.25, true, true);
        if (!k) railing(out, b);
        slab(out, b, "travertineShade", 0, 2 * b.h, top - 0.45, top - 0.27, -0.22, 0.18);
        slab(out, b, "travertine", 0, 2 * b.h, top - 0.27, top, -0.27, 0.31);
        slab(out, b, "travertine", b.h - 0.54, 1.08, y, y + 0.57, -0.12, 0.14);
        if (!k && i === first) plaque(out, b);
      } else {
        band(out, i, "romanBrick", -0.72, y, -0.72, top);
        flatArch(out, b, y + sill, y + spring, 2.25);
      }
      band(out, i, "romanBrick", -0.72, top, 3.65, top);
      if (i === first) end(out, b, "romanBrick", -1, y, top, 4.32);
      if (i === last) end(out, b, "romanBrick", 1, y, top, 4.32);
    }
    if (k < 2) buttress(out, last + 1, 1, y, top - 0.35 - y, 4.8, 4.16);
  }
  buttress(out, 16, 1, 33.9, 13.48, 5.36, 3.42);
}

function brokenTop(i: number): number {
  if (i <= 15) return 33;
  const south = Math.abs(i - 40);
  if (south < 7) return 24.8 + 1.74 * hash(i, 2, 9);
  return 27.05 + 3.65 * (0.5 + 0.5 * Math.cos((i - 23) * 0.32)) + 1.18 * hash(i, 3, 6);
}

function breach(out: Builder, b: Bay, i: number, top: number): void {
  const { at, h } = b;
  const y = levels[1];
  const sill = y + 1.5;
  const peak = Math.min(top - 0.54, 23.25 + hash(i, 2, 5) * 2.57);
  const edge = [
    [-2.25, sill], [-2.25, 19.84], [-2.03, 21.8], [-1.64, 22.1],
    [-1.39, peak - 0.97], [-0.82, peak - 0.41], [-0.27, peak - 0.56],
    [0.23, peak], [1.08, peak - 0.32], [1.51, peak - 0.96],
    [1.97, 21.49], [2.25, 21.22], [2.25, sill],
  ] as const;
  for (const [l, r, high] of [[-h, -2.25, top], [2.25, h, top], [-2.25, 2.25, sill]] as const) {
    panel(out, b, "romanBrick", l, r, y, high, 0);
    panel(out, b, "romanBrickDark", r, l, y, high, -2.04);
  }
  for (let j = 1; j < edge.length; j++) {
    const [x, v] = edge[j - 1]!;
    const [u, w] = edge[j]!;
    out.quad("travertineShade", at(x, v), at(x, v, -2.04), at(u, w, -2.04), at(u, w), 0.71);
    if (x === u) continue;
    out.quad("romanBrick", at(x, v), at(u, w), at(u, top), at(x, top), 0.96);
    out.quad("romanBrickDark", at(u, w, -2.04), at(x, v, -2.04), at(x, top, -2.04), at(u, top, -2.04));
  }
  out.quad("travertine", at(-2.25, sill), at(2.25, sill), at(2.25, sill, -2.04), at(-2.25, sill, -2.04));
  out.quad("romanBrick", at(-h, top), at(h, top), at(h, top, -2.04), at(-h, top, -2.04));
}

function innerWall(out: Builder, i: number, full: boolean): void {
  const b = bay(i, 6.5);
  const { h } = b;
  const open = i > 15;
  const top = brokenTop(i);
  const broken = [22, 26, 31, 38, 43, 52, 57, 61].includes(i);
  const window = !broken && (i % 7 === 2 || i % 7 === 5 || i % 2 === 0);
  const head = top - 1.04;
  const sill = Math.max(22.66, head - (i % 3 === 0 ? 3.06 : 2.27));
  for (let k = 0; k < 2; k++) {
    const y = levels[k]!;
    const high = levels[k + 1]!;
    const { spring, sill: floor } = arcade[k]!;
    const gap = k === 1 && broken;
    if (full) {
      if (gap) breach(out, b, i, top);
      else if (!open && !k) {
        band(out, i, "romanBrickDark", 6.5, y, 6.5, high, 0.59);
        band(out, i, "romanBrickDark", 8.54, high, 8.54, y, 0.59);
      } else passage(out, b, "romanBrick", y, high, 4.5, spring, floor, 2.04, open ? 0.96 : 0.54, false, open);
      if (open) {
        if (!gap) archStones(out, b, i, y + spring, 2.25, false, i >= 34 && i <= 46);
        if (!k && i > 20) railing(out, b);
        for (const sign of [-1, 1]) {
          const u = sign * (h + 2.25) / 2;
          const width = h - 2.25;
          const stone = i >= 34 && i <= 46 ? 0.52 : 0.93;
          const stop = y + spring - 0.94 + (k ? 5.52 : 4.34) * hash(i, k, sign);
          const d = 0.21 + 0.23 * hash(k, i, sign);
          slab(out, b, "travertine", u, width, y, stop, -0.27, d, 0.96 + 0.12 * hash(k, i, sign));
          if (k && stop > y + 6) {
            slab(out, b, "travertineShade", u + sign * 0.1, width - 0.2, stop - 0.07, stop + 0.65, -0.19, d - 0.04, 1.07);
          }
          for (let j = 0; j < 6; j++) {
            const low = y + (stop - y) * j / 6;
            const x = u + (hash(i, j, sign) - 0.5) * 0.53;
            const v = low + 0.12 + 0.24 * hash(j, i, k);
            panel(out, b, "travertineShade", u - width / 2, u + width / 2, low, low + 0.034, d + 0.009, 0.79);
            panel(out, b, "opening", x, x + 0.11, v, v + 0.14, d + 0.014, stone);
          }
        }
        if (gap) continue;
        band(out, i, "travertineShade", 6.49, high - 0.57, 6.22, high - 0.28);
        band(out, i, "travertine", 6.22, high - 0.28, 6.48, high, 0.89);
      }
      band(out, i, "romanBrickDark", 13.1, high - 0.53, 8.41, high - 0.53, 0.59);
      band(out, i, "romanBrick", 8.42, high, 13.07, high, 0.77);
    } else if (open) {
      band(out, i, "travertine", 6.5, y, 6.5, high, 0.87);
      flatArch(out, b, y + floor, gap ? 20 : y + spring, 2.25);
      band(out, i, "travertineShade", 6.45, high - 0.64, 6.45, high);
    }
  }
  if (!full) {
    if (open) {
      band(out, i, "romanBrick", 6.5, 22.3, 6.5, top);
      if (window) panel(out, b, "opening", -0.82, 0.82, sill, head, 0.04);
    }
    band(out, i, "romanBrick", 6.5, top, 8.6, top);
    band(out, i, "romanBrickDark", 8.6, top, 8.6, 16);
    return;
  }
  if (!broken) windowWall(out, b, "romanBrick", 22.3, top, 2.04, window ? 0.83 : 0, sill, head, open ? 0.93 : 0.62);
  for (const sign of [-1, 1]) {
    end(out, b, "romanBrickDark", sign, 22.3, top, 2.04);
    if (open && hash(i, 17, sign) > 0.16) {
      const high = Math.min(top - 0.24, 22.91 + 3.44 * hash(i, 6, sign));
      const w = 0.53 + 0.32 * hash(sign, 9, i);
      const d = 0.3 + 0.29 * hash(sign, i, 4);
      slab(out, b, "travertine", sign * (h - w / 2), w, 21.93, high, -0.31, d, 0.94 + 0.12 * hash(i, sign, 5));
      slab(out, b, "travertineShade", sign * (h - w * 0.34), w * 0.68, high - 0.06, high + 0.23, -0.22, d - 0.09, 1.08);
    }
  }
  if (!open) return;
  for (let row = 0; row < 3; row++) {
    for (let j = -4; j <= 4; j++) {
      const x = j * 0.68 + 0.12 * hash(i, j, row);
      const y = top - 0.76 - row * 0.87 + 0.16 * hash(j, i, row);
      if (y < 22.4 || hash(i, row, j) < 0.24 || (window && Math.abs(x) < 1 && y < head) || (broken && Math.abs(x) < 2.3)) continue;
      const size = 0.12 + 0.092 * hash(row, j, i);
      panel(out, b, "opening", x, x + size, y, y + size, 0.024, 0.58);
    }
  }
  for (let j = 0; j < 3; j++) {
    const rise = hash(i, 2, j);
    if (rise < 0.25) continue;
    const x = (j - 1) * h * 2 / 3;
    slab(out, b, "romanBrick", x, h * 0.65, top - 0.12, top + rise * 0.68, -1.98, -0.03, 0.94);
  }
}

function galleries(out: Builder, i: number): void {
  const b = bay(i, 13);
  const high = 14.2 + 6.6 * (0.5 + 0.5 * Math.cos(i * 0.46)) + hash(i, 1, 3) * 3.1;
  band(out, i, "romanBrickDark", 13, 0, 13, 10.5, 0.59);
  band(out, i, "romanBrickDark", 15.25, 10.5, 15.25, 0, 0.62);
  band(out, i, "romanBrickDark", i <= 20 ? 1.51 : 8.42, 0.012, 13, 0.012, 0.46);
  if (high > 16.5) {
    passage(out, b, "romanBrick", 10.5, high, 3.72, 3.74, 0.34, 2.25, 0.85);
  } else {
    slab(out, b, "romanBrick", 0, b.h * 2, 10.5, 11.25, -2.25, 0, 0.82);
    slab(out, b, "romanBrick", -b.h + 0.68, 1.36, 11.25, high, -2.25, 0, 0.78);
    return;
  }
  band(out, i, "tufa", 13, high, 15.34, high, 0.93);
  for (const sign of [-1, 1]) end(out, b, "romanBrickDark", sign, 10.5, high, 2.25);
}

// Radial walls stand free where the vault and its tier of seats have fallen in.
function radial(out: Builder, i: number, outer: number, high: number, inner: number, low: number, width: number, base: number): void {
  const t = angle(i);
  const at = (r: number, y: number, side: number): Vec3 => {
    const p = point(i, r, y);
    return [p[0] + side * width * Math.cos(t) / 2, y, p[2] - side * width * Math.sin(t) / 2];
  };
  const a = at(outer, high, -1);
  const b = at(outer, high, 1);
  const c = at(inner, low, 1);
  const d = at(inner, low, -1);
  out.quad("tufa", a, b, c, d, 0.97);
  out.quad("romanBrick", at(outer, base, 1), at(inner, base, 1), c, b, 0.83);
  out.quad("romanBrickDark", at(inner, base, -1), at(outer, base, -1), a, d, 0.87);
  out.quad("romanBrick", at(inner, base, 1), at(inner, base, -1), d, c, 0.77);
  out.quad("romanBrick", at(outer, base, -1), at(outer, base, 1), b, a, 0.84);
}

function cavea(out: Builder, i: number, full: boolean): void {
  const seats = i >= 18 && i <= 25;
  band(out, i, "travertineShade", 51, 4.5, 51, 0, 0.84);
  band(out, i, "travertine", 49.9, 4.5, 51, 4.5);
  if (!full) {
    band(out, i, "romanBrick", 8.6, 16, 32, 10.3, 0.81);
    band(out, i, seats ? "romanSeat" : "tufa", 32, 10.3, 49.9, 4.5, 0.9);
    if (i % 4 === 0) radial(out, i, 10, 17.7, 49, 5.2, 1.12, 4);
    return;
  }
  const crown = 17.3 + hash(i, 1, 8) * 2.3;
  const middle = 11.74 + hash(i, 3, 9) * 1.3;
  const near = 7.5 + hash(i, 2, 7) * 0.83;
  radial(out, i, 14.8, crown, 24.5, 15.18, 0.9, 0);
  radial(out, i, 24.5, 14.43, 35.6, middle - 0.75, 0.78, 0);
  radial(out, i, 35.6, middle - 1.14, 44.7, near - 0.25, 0.67, 0);
  if (!seats) radial(out, i, 44.7, near - 0.28, 50.2, 4.5, 0.64, 0);
  for (const [offset, base, spring, top, span] of [
    [21, 10.2, 3.28, 15.9, 0.76], [32, 6.3, 2.71, 11.2, 0.7], [42.4, 3.15, 2.04, 7.02, 0.69],
  ] as const) {
    const b = bay(i, offset);
    const width = 2 * span * b.h;
    passage(out, b, "romanBrickDark", base, top, width, spring, 0, 1.86, 0.92);
    band(out, i, "romanBrick", offset, top, offset + 1.95, top, 0.94);
    band(out, i, "romanBrickDark", offset + 2, base, offset - 5.9, base, 0.55);
    band(out, i, "romanBrickDark", offset - 5.9, top, offset - 5.9, base, 0.42);
    band(out, i, "romanBrickDark", offset + 1.86, base, offset + 1.86, 0, 0.77);
  }
  const damage = hash(i, 3, 2);
  if (damage > 0.27) band(out, i, "tufa", 15.1, crown - 0.64, 21, 15.9, 0.7 + 0.28 * damage);
  if (i % 5 !== 1) {
    band(out, i, "romanBrick", 22.88, 12.31, 26.4, 12.3, 0.84);
    band(out, i, "tufa", 26.4, 12.3, 32, 11.2, 0.86);
  }
  if (damage < 0.74) {
    band(out, i, "tufa", 33.86, 9.7, 39.4, 7.36, 0.74 + damage * 0.23);
    band(out, i, "romanBrick", 39.4, 7.36, 42.4, 7.02);
  }
  if (seats) {
    for (let k = 0; k < 6; k++) {
      const edge = 49.9 - k * 0.91;
      const y = 4.5 + k * 0.42;
      band(out, i, "romanSeat", edge, y + 0.42, edge, y, 0.86);
      band(out, i, "romanSeat", edge - 0.91, y + 0.42, edge, y + 0.42, 1.03);
    }
    band(out, i, "romanSeat", 44.24, 7.02, 44.44, 7.02);
  } else {
    band(out, i, "tufa", 44.26, 5.25 + damage, 48.5, 4.5, 0.86);
    band(out, i, "romanBrick", 48.5, 4.5, 49.9, 4.5, 0.79);
  }
  for (const r of [21, 32, 42.4]) {
    if (hash(i, r, 7) < 0.23) continue;
    const b = bay(i, r);
    const y = r === 21 ? 15.9 : r === 32 ? 11.2 : 7.02;
    slab(out, b, "tufa", -b.h * 0.43, b.h * (0.45 + hash(i, r, 2)), y - 0.12, y + 0.12 + hash(i, r, 4) * 0.71, -1.39, -0.28, 0.8 + hash(i, r, 9) * 0.21);
  }
}

function arena(out: Builder, full: boolean): void {
  for (let i = 0; i < 80; i++) out.tri("tufa", [0, 0, 0], point(i, 51, 0), point(i + 1, 51, 0), 0.48);
  const edge = (z: number): number => 43.5 * Math.sqrt(Math.max(0, 1 - (z / 27.5) ** 2));
  const limit = 27.5 * Math.sqrt(1 - (20 / 43.5) ** 2);
  const strips = full ? 64 : 8;
  for (let j = 0; j < strips; j++) {
    const a = -limit + 2 * limit * j / strips;
    const b = -limit + 2 * limit * (j + 1) / strips;
    const l: Vec3 = [-edge(a), 4.5, a];
    const r: Vec3 = [-edge(b), 4.5, b];
    const c: Vec3 = [-20, 4.5, b];
    const d: Vec3 = [-20, 4.5, a];
    const shade = 0.88 + 0.12 * hash(3, 1, j);
    if (!j) out.tri("arenaBoards", d, r, c, shade);
    else if (j === strips - 1) out.tri("arenaBoards", l, c, d, shade);
    else out.quad("arenaBoards", l, r, c, d, shade);
  }
  out.box("arenaBoards", [-20.21, 4.24, -limit], [-20, 4.5, limit], 0.89, "+y");
  if (!full) return;
  // The long east-west service corridors are exposed except under the timber floor.
  for (let row = -7; row <= 7; row++) {
    const z = row * 3.48;
    const half = edge(Math.abs(z) + 0.39);
    const start = Math.max(-20, -half);
    if (half > 20) out.box("romanBrickDark", [-half, 0, z - 0.39], [-20, 4.4, z + 0.39], 0.84, "-y");
    const count = Math.ceil((half - start) / 3.1);
    for (let j = 0; j < count; j++) {
      const x = start + (half - start) * j / count;
      const next = start + (half - start) * (j + 1) / count;
      const high = 3 + 1.76 * hash(row, j, 2);
      const shade = 0.73 + 0.24 * hash(row, j, 7);
      const w = 0.33 + 0.13 * hash(j, row, 4);
      out.box(j % 5 === 3 ? "romanBrickDark" : "tufa", [x, 0, z - w], [next, high, z + w], shade, "-y");
      if ((j + row) % 3 !== 0) out.box("tufa", [x + 0.08, high - 0.04, z - 0.32], [x + 0.79, high + 0.22, z + 0.31], 1.04, "-y");
      if (row < 7 && j % 4 === Math.abs(row) % 4 && Math.abs(x) + 0.67 < edge(z + 3.48)) {
        out.box("romanBrick", [x, 0, z + 0.29], [x + 0.63, high - 0.48, z + 3.21], 0.76, "-y");
      }
    }
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  for (let i = -15; i < 65; i++) {
    if (i <= 18) facade(out, i, full);
    innerWall(out, i, full);
    if (full) galleries(out, i);
    cavea(out, i, full);
    // the passages behind stay in shadow, except where the ruin is broken right through
    if (full && hash(i, 4, 2) > 0.16) band(out, i, "romanBrickDark", 9.6, 0, 9.6, i >= -15 && i <= 18 ? 20 : 19, 0.6);
  }
  buttress(out, -15, -1, 0, 47.37, 13.56, 4.28);
  west(out, full);
  arena(out, full);
  return out.done();
}

export const colosseum: Landmark = {
  id: "colosseum",
  name: { en: "Colosseum", ja: "コロッセオ" },
  place: { en: "Rome, Italy", ja: "イタリア・ローマ" },
  year: 80,
  height: 48,
  heightSource: { en: "English Wikipedia: outer wall 48 m", ja: "ウィキペディア英語版：外壁48m" },
  at: { lon: 12.4922, lat: 41.8903 },
  turn: 17,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by FeaturedPics (CC BY-SA 4.0), Diliff (CC BY-SA 2.5), AlexanderVanLoon (CC BY-SA 3.0), Julian Lupyan (CC0) and Livioandronico2013 (CC BY-SA 4.0), and a public domain section, Wikimedia Commons; heights and arena size from English Wikipedia",
      ja: "ウィキメディア・コモンズのFeaturedPics（CC BY-SA 4.0）、Diliff（CC BY-SA 2.5）、AlexanderVanLoon（CC BY-SA 3.0）、Julian Lupyan（CC0）、Livioandronico2013（CC BY-SA 4.0）の写真と、著作権の切れた断面図をなぞって作成。高さと競技場の広さはウィキペディア英語版によります",
    },
    basedOn: {
      en: "The ruins today, with 31 bays of the north wall, a sloping brick buttress at the east end, stepped arches at the west, and the underground passages exposed below the broken tiers of seats",
      ja: "今も北側に残る外壁の31区画と、東端の斜めのれんがの支え、西端の階段状のアーチを描きました。崩れた客席の下には地下通路が見えます",
    },
  },
  tags: ["monument", "arena", "roman", "italy"],
  build,
};
