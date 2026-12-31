import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

const plaster = "himPlaster";
const lime = "himLime";
const soffit = "himSoffit";
const tile = "himTile";
const ridge = "himRidge";
const iron = "himIron";
const shadow = "himShadow";
const signs = [-1, 1];
const sides = [0, 1, 2, 3];
const up: Vec3 = [0, 1, 0];

interface Work {
  out: Builder;
  full: boolean;
}

interface Plan {
  x: number;
  z: number;
  a: number;
  b: number;
  angle?: number;
}

type Point = (u: number, y: number, d: number) => Vec3;
type Wave = readonly [side: number, half: number, height: number];

function face(plan: Plan, side: number): Point {
  const angle = (plan.angle ?? 0) + side * Math.PI / 2;
  const x = Math.sin(angle);
  const z = Math.cos(angle);
  return (u, y, d) => [plan.x + z * u + x * d, y, plan.z - x * u + z * d];
}

function edge(a: Vec3, b: Vec3): Vec3 {
  return [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
}

function raised(p: Vec3, h: number): Vec3 {
  return [p[0], p[1] + h, p[2]];
}

function panel(out: Builder, p: Point, mat: MaterialName, u: number, y: number, d: number, w: number, h: number, shade = 1): void {
  const a = p(u - w / 2, y, d);
  out.pane(mat, a, edge(a, p(u + w / 2, y, d)), [0, h, 0], shade);
}

function block(out: Builder, p: Point, mat: MaterialName, u: number, y: number, d: number, w: number, h: number, depth: number, shade = 1): void {
  const a = p(u - w / 2, y, d);
  out.block(mat, a, edge(a, p(u + w / 2, y, d)), [0, h, 0], edge(a, p(u - w / 2, y, d + depth)), shade);
}

function storey(out: Builder, plan: Plan, bottom: number, top: number): void {
  block(out, face(plan, 0), plaster, 0, bottom, -plan.b, plan.a * 2, top - bottom, plan.b * 2);
}

function grain(i: number): number {
  const v = Math.sin(i * 71.137 + 5.27) * 43758.5453;
  return v - Math.floor(v);
}

// The battered stonework turns almost vertical at the parapet.
function foundation({ out, full }: Work, plan: Plan, height = 14.8, spread = 3.5, link = false): void {
  const rows = full ? Math.round(height * (link ? 0.84 : 1.06)) : 3;
  const flare = (r: number) => spread * (1 - r / rows) ** 2.05;
  for (const side of sides) {
    const p = face(plan, side);
    const a = side % 2 ? plan.b : plan.a;
    const b = side % 2 ? plan.a : plan.b;
    const corner = (s: number, r: number) => p(s * (a + flare(r)), height * r / rows, b + flare(r));
    for (let j = 0; j < rows; j++) {
      const left = corner(-1, j);
      const right = corner(1, j);
      out.quad(full ? "himJoint" : "himGranite", left, right, corner(1, j + 1), corner(-1, j + 1), 0.86 + 0.21 * j / rows);
      if (!full) continue;
      const seed = j * 413 + side * 711 + plan.x * 31 + plan.z;
      const count = Math.max(2, Math.round((2 * a + 2 * flare(j)) / (1.43 + 0.59 * grain(seed))));
      const joint = (k: number, t: number) => {
        if (k === 0 || k === count) return k / count;
        const stagger = (j % 2 ? 1 : -1) * (k === 1 || k === count - 1 ? 0.31 : 0.16);
        return (k + stagger + 0.55 * (grain(seed + k) - 0.5) + (t - 0.5) * 0.38 * (grain(seed + k * 53) - 0.5)) / count;
      };
      const seam = (r: number, u: number) => {
        if (r === 0 || r === rows) return 0;
        return 0.14 * Math.sin(0.73 * u + 47 * r) + 0.098 * Math.sin(2.19 * u - 7 * r);
      };
      for (let i = 0; i < count; i++) {
        const n = seed + i * 17;
        const quoin = i === 0 || i === count - 1;
        const mat = quoin || grain(n) < 0.13 ? "himBuff" : grain(n) < 0.56 ? "himGrey" : "himGranite";
        const shade = (quoin ? 0.86 : 0.72) + 0.22 * grain(n + 9) + 0.1 * j / rows;
        const stone = (s: number, t: number, k: number) => {
          const f = joint(i, t) * (1 - s) + joint(i + 1, t) * s;
          const u = (2 * f - 1) * a;
          const r = j + t + (1 - t) * seam(j, u) + t * seam(j + 1, u);
          const dr = flare(j) + (r - j) * (flare(j + 1) - flare(j));
          return p((2 * f - 1) * (a + dr), r * height / rows, b + dr + 0.045 + 0.129 * grain(n + k));
        };
        const cut = (k: number) => (quoin ? 0.026 : 0.034) + (quoin ? 0.085 : 0.32) * grain(n + k * 13);
        const l = stone(0.009, cut(1), 1);
        const bl = stone(cut(2), 0.017, 2);
        const br = stone(1 - cut(3), 0.017, 3);
        const r = stone(0.991, cut(4), 4);
        const h = stone(0.991, 1 - cut(5), 5);
        const tr = stone(1 - cut(6), 0.983, 6);
        const tl = stone(cut(7), 0.983, 7);
        const v = stone(0.009, 1 - cut(8), 8);
        out.tri(mat, l, bl, v, shade * 0.9);
        if (!quoin && grain(n + 37) < 0.3) {
          const mid = stone(0.46, 0.53, 11);
          out.quad(mat, v, bl, mid, tl, shade);
          out.tri(mat, bl, br, mid, shade * 0.84);
          out.quad(mat, br, r, h, mid, shade * 0.96);
          out.tri(mat, mid, h, tl, shade * 1.06);
        } else {
          out.quad(mat, bl, br, tl, v, shade);
          out.quad(mat, br, r, h, tl, shade * 0.96);
        }
        out.tri(mat, h, tr, tl, shade * 1.05);
      }
    }
  }
  const p = face(plan, 0);
  out.quad("himGranite", p(-plan.a, height, plan.b), p(plan.a, height, plan.b), p(plan.a, height, -plan.b), p(-plan.a, height, -plan.b));
}

function windowBay({ out, full }: Work, p: Point, u: number, y: number, d: number, w: number, h: number, bars: number, open = false): void {
  if (!full) {
    panel(out, p, open ? shadow : "himReveal", u, y, d + 0.035, w, h);
    return;
  }
  const normal = edge(p(0, 0, 0), p(0, 0, 1));
  panel(out, p, soffit, u, y - 0.055, d + 0.012, w + 0.17, h + 0.16, 0.84);
  panel(out, p, open ? shadow : "himJoint", u, y, d + 0.024, w, h, open ? 1 : 0.87);
  const pitch = w / (bars + 1);
  for (let i = 1; i <= bars; i++) {
    const x = u - w / 2 + pitch * i;
    out.rib(open ? ridge : lime, p(x, y, d + 0.021), p(x, y + h, d + 0.021), pitch * (open ? 0.17 : 0.68), open ? 0.048 : 0.125, normal);
  }
  if (open) {
    for (const t of [0.33, 0.68]) panel(out, p, ridge, u, y + h * t, d + 0.075, w, 0.043);
  }
  out.rib(plaster, p(u - w / 2 - 0.09, y - 0.07, d), p(u + w / 2 + 0.09, y - 0.07, d), 0.115, 0.15, normal);
  out.quad(soffit, p(u - w / 2, y + h, d + 0.025), p(u + w / 2, y + h, d + 0.025),
    p(u + w / 2 + 0.09, y + h + 0.09, d + 0.15), p(u - w / 2 - 0.09, y + h + 0.09, d + 0.15), 0.8);
}

function loophole(out: Builder, p: Point, u: number, y: number, d: number): void {
  panel(out, p, soffit, u, y, d + 0.014, 0.32, 0.34, 0.77);
  panel(out, p, plaster, u, y + 0.042, d + 0.025, 0.245, 0.265, 0.95);
}

function dropBox(out: Builder, p: Point, u: number, d: number, y: number, w: number): void {
  const q = (s: number, h: number, v: number) => p(u + s * (w / 2 - 0.23 * h), y + h * 1.81, d + v);
  out.quad(plaster, q(-1, 0, 0.64), q(1, 0, 0.64), q(1, 1, 0.09), q(-1, 1, 0.09), 0.93);
  for (const s of signs) {
    const a = s > 0 ? 0.64 : 0;
    const b = s > 0 ? 0 : 0.64;
    out.quad(soffit, q(s, 0, a), q(s, 0, b), q(s, 1, b * 0.14), q(s, 1, a * 0.14));
  }
  block(out, p, lime, u, y - 0.13, d, w + 0.08, 0.14, 0.7);
  panel(out, p, shadow, u, y - 0.21, d + 0.035, w * 0.74, 0.08);
}

function crest(out: Builder, p: Point, u: number, y: number, d: number, size: number): void {
  const [x, , z] = p(u, y, d);
  out.turned(ridge, [[0.34 * size, y], [0.21 * size, y + 0.22 * size], [0.16 * size, y + 0.54 * size], [0.038 * size, y + 0.83 * size]], x, z, 6);
  const at = (a: number, h: number) => p(u + a * size, y + h * size, d + 0.26 * size);
  for (const s of signs) {
    const a = at(0, 0.31);
    const b = at(s * 0.48, -0.14);
    const c = at(s * 0.36, 0.21);
    out.tri(ridge, a, s > 0 ? b : c, s > 0 ? c : b);
    out.rib(iron, at(s * 0.12, 0.17), at(s * 0.33, 0.57), size * 0.085, size * 0.08, edge(at(0, 0), p(u, y, d + size)));
  }
}

// Each shachi bends back over the ridge, with a forked tail above the head.
function shachi({ out, full }: Work, p: Point, d: number, top: number, size: number): void {
  const point = (u: number, h: number, v: number) => p(u * size, top + h * size, d + v * size);
  const rings = full
    ? [[-1.29, 0, 0.17, 0.27], [-1.07, 0.09, 0.225, 0.33], [-0.85, 0.06, 0.18, 0.23], [-0.63, -0.055, 0.125, 0.155], [-0.39, -0.1, 0.072, 0.09], [-0.23, -0.065, 0.045, 0.08]] as const
    : [[-1.29, 0, 0.2, 0.29], [-0.71, 0, 0.15, 0.2], [0, -0.1, 0.035, 0.15]] as const;
  const count = full ? 8 : 4;
  out.skin(iron, rings.map(([h, v, a, b]) => Array.from({ length: count }, (_, j) => {
    const angle = 2 * Math.PI * j / count;
    return point(a * Math.sin(angle), h, v + b * Math.cos(angle));
  })));
  if (!full) return;
  for (const s of signs) {
    const a = point(-0.06, -0.38, -0.11);
    const b = point(0.06, -0.38, -0.11);
    const c = point(0, s > 0 ? 0 : -0.055, -0.08 + s * 0.32);
    const e = point(0, -0.24, 0.015);
    out.tri(ridge, a, b, c);
    out.tri(ridge, b, a, e);
    out.tri(iron, a, c, e);
    out.tri(iron, c, b, e);
    out.stick(ridge, point(s * 0.14, -1.04, 0.22), point(s * 0.26, -0.69, 0.36), 0.055 * size);
    out.stick(ridge, point(s * 0.12, -0.89, -0.02), point(s * 0.32, -0.68, -0.21), 0.095 * size);
  }
  for (let i = 0; i < 4; i++) {
    const h = -0.86 + i * 0.125;
    out.stick(ridge, point(0, h, -0.12 - i * 0.02), point(0, h + 0.14, -0.36), 0.07 * size);
  }
}

function roll(out: Builder, mat: MaterialName, a: Vec3, b: Vec3, across: Vec3, height: number): void {
  const offset = (v: Vec3, s: number): Vec3 => [v[0] + s * across[0], v[1] - 0.007, v[2] + s * across[2]];
  const c = raised(a, height);
  const d = raised(b, height);
  out.quad(mat, offset(a, -1), c, d, offset(b, -1), 0.88);
  out.quad(mat, c, offset(a, 1), offset(b, 1), d);
}

function tileEnd(out: Builder, p: Point, u: number, y: number, d: number, rim: boolean): void {
  const a = (x: number, h: number) => p(u + x, y + h, d);
  out.quad(ridge, a(-0.052, -0.088), a(0.052, -0.088), a(0.1, 0), a(-0.1, 0));
  out.quad(tile, a(-0.1, 0), a(0.1, 0), a(0.052, 0.089), a(-0.052, 0.089), 1.16);
  if (rim) panel(out, p, iron, u, y - 0.046, d + 0.009, 0.093, 0.092);
}

// The kara-hafu rises out of the eaves in a low double curve.
function skirt(work: Work, plan: Plan, y: number, run: number, rise: number, over: number, kind: "main" | "keep" | "wall", waves: Wave[] = []): void {
  const { out, full } = work;
  const main = kind === "main";
  const wall = kind === "wall";
  const steps = full ? 2 : 1;
  const lift = main ? 0.64 : wall ? 0.28 : 0.48;
  const thickness = main ? 0.49 : wall ? 0.28 : 0.37;
  for (const side of sides) {
    const p = face(plan, side);
    const a = side % 2 ? plan.b : plan.a;
    const b = side % 2 ? plan.a : plan.b;
    const wave = waves.find(([i]) => side === i);
    const n = full ? wave ? Math.ceil(a / 0.54) : main ? 7 : wall ? 3 : 4 : wave ? 5 : wall ? 1 : 2;
    const level = (s: number, t: number) => {
      const r = wave ? Math.min(1, Math.abs(s * a) / wave[1]) : 1;
      const hump = wave ? wave[2] * (1 - r ** 3) ** 4 : 0;
      return y + rise * t * (0.58 + 0.42 * t) + (1 - t) * (lift * s ** 6 + hump);
    };
    const at = (s: number, t: number, dy = 0, inset = 0) => p(s * (a - run * t), level(s, t) + dy, b - run * t - inset);
    const height = (u: number, t: number) => {
      const q = u * n / (a - run * t);
      const k = Math.floor(q);
      return level(k / n, t) * (1 - q + k) + level((k + 1) / n, t) * (q - k);
    };
    const back = Math.min(1, (over + 0.16) / run);
    const under = (s: number, t: number, dy = 0) =>
      p(s * (a - run * back * t), level(s, 0) - thickness - t * (level(s, 0) - y + 0.14) + dy, b - 0.085 - (run * back - 0.085) * t);
    for (let i = -n; i < n; i++) {
      const l = i / n;
      const r = (i + 1) / n;
      for (let j = 0; j < steps; j++) {
        const t = j / steps;
        const h = (j + 1) / steps;
        out.quad(full ? tile : "himRoll", at(l, t), at(r, t), at(r, h), at(l, h), main ? 1.19 : 1.04);
      }
      const band = (mat: MaterialName, low: number, high: number, inset: number, shade: number) => {
        out.quad(mat, at(l, 0, low, inset), at(r, 0, low, inset), at(r, 0, high), at(l, 0, high), shade);
      };
      if (full) {
        band(tile, -0.097, 0, 0, 1);
        band(lime, -thickness * 0.77, -0.097, 0.052, 1);
        out.quad(plaster, under(l, 0), under(r, 0), at(r, 0, -thickness * 0.77, 0.052), at(l, 0, -thickness * 0.77, 0.052), 0.92);
        out.quad(soffit, under(r, 0), under(l, 0), under(l, 1), under(r, 1), 0.98);
        if (main || wave) out.rib(lime, under(l, 0.34), under(r, 0.34), 0.16, 0.18, [0, -1, 0]);
      } else {
        band(tile, -thickness, 0, 0, 1);
        out.quad(soffit, at(r, 0, -thickness), at(l, 0, -thickness), at(l, back, -thickness), at(r, back, -thickness));
      }
    }
    if (!full) continue;
    const count = Math.round(2 * a / (main ? 0.345 : wall ? 0.46 : 0.42));
    const across = edge(p(0, 0, 0), p(main ? 0.113 : 0.092, 0, 0));
    for (let i = 0; i < count; i++) {
      const u = a * (2 * (i + 0.5) / count - 1);
      const end = Math.min(1, (a - Math.abs(u)) / run);
      const row = (t: number) => p(u, height(u, t), b - run * t);
      for (let j = 0; j < steps && j / steps < end; j++) {
        roll(out, wall ? "himRoll" : lime, row(j / steps), row(Math.min(end, (j + 1) / steps)), across, 0.088);
      }
      if (!wall || plan.z > 10 && side === 0) tileEnd(out, p, u, height(u, 0) - 0.022, b + 0.018, main && side !== 2);
    }
    const rafters = Math.max(2, Math.round(2 * a / (main ? 0.57 : wall ? 1.22 : 0.94)));
    for (let i = 0; i < rafters; i++) {
      const s = (i + 0.5) * 2 / rafters - 1;
      out.rib(lime, under(s, 1, 0.01), under(s, 0.025, 0.01), 0.16, 0.19, [0, -1, 0]);
      if (i % (main ? 3 : 2) === 0 && Math.abs(s) < 0.96 && (!wall || plan.z > 10)) {
        out.rib(plaster, under(s, 1, main ? -0.99 : -0.68), under(s, 0.34, -0.12), 0.21, 0.19, [0, -1, 0]);
      }
    }
    for (let j = 0; j < steps; j++) out.stick(ridge, at(1, j / steps, 0.075), at(1, (j + 1) / steps, 0.075), 0.265, 0.22, up);
    out.stick(iron, at(1, 0, 0.05), at(1, 0, wall ? 0.32 : 0.48, -0.14), 0.15, 0.16);
    if (main) out.stick(ridge, at(1, 0, 0.08), at(0.98, 0.055, 0.36), 0.21, 0.18);
    if (wave) {
      crest(out, p, 0, level(0, 0), b - 0.08, main ? 1.01 : 0.66);
      const apex = level(0, 0) - thickness;
      block(out, p, lime, 0, apex - 0.46, b - 0.48, 0.26, 0.48, 0.32);
      for (const s of signs) {
        out.rib(lime, p(0, apex - 0.37, b - 0.21), p(s * 0.74, apex - 0.08, b - 0.21), 0.2, 0.11, edge(p(0, 0, 0), p(0, 0, 1)));
        const u = s * wave[1] * 0.88;
        crest(out, p, u, height(u, 0), b - 0.1, 0.54);
      }
    }
  }
}

interface Gable {
  half: number;
  base: number;
  rise: number;
  front: number;
  rear: number;
  fish?: number;
  windows?: number;
}

// The end walls sit behind the swept verge and its hanging plaster carving.
function gable(work: Work, p: Point, centre: number, g: Gable): void {
  const { out, full } = work;
  const { half, base, rise, front, rear, fish, windows } = g;
  const n = full ? (half > 7 ? 7 : 5) : 2;
  const length = front - rear;
  const sag = full ? Math.min(0.16, length * 0.022) : 0;
  const high = (s: number, t: number) => base + (1 - Math.abs(s)) * (rise * (1 - 0.46 * Math.abs(s)) - sag * 4 * t * (1 - t));
  const roof = (s: number, t: number) => p(centre + s * half, high(s, t), front - t * length);
  const courses = full ? 2 : 1;
  for (let j = 0; j < courses; j++) {
    const a = j / courses;
    const b = (j + 1) / courses;
    for (let k = -n; k < n; k++) {
      const l = k / n;
      const r = (k + 1) / n;
      out.quad(full ? tile : "himRoll", roof(l, a), roof(r, a), roof(r, b), roof(l, b), 1.14);
    }
    if (full) {
      out.stick(ridge, raised(roof(0, a), 0.11), raised(roof(0, b), 0.11), 0.36, 0.32, up);
      out.stick(iron, raised(roof(0, a), 0.31), raised(roof(0, b), 0.31), 0.23, 0.15, up);
    }
  }
  if (full) {
    const rows = Math.max(2, Math.round(length / 0.38));
    const across = edge(p(0, 0, 0), p(0, 0, 0.121));
    for (let j = 0; j < rows; j++) {
      const t = (j + 0.5) / rows;
      const point = (s: number) => p(centre + s * half, high(s, 0) - (1 - Math.abs(s)) * sag * 2 * Math.min(t, 1 - t), front - t * length);
      for (let k = -n; k < n; k++) {
        roll(out, fish && base < 30 ? "himRoll" : lime, point(k / n), point((k + 1) / n), across, 0.08);
      }
    }
  }
  for (const sign of fish ? signs : [1]) {
    const q: Point = (u, h, d) => p(centre + u * sign, h, d * sign);
    const d = sign > 0 ? front : -rear;
    const inset = fish ? 0.52 : Math.min(length * 0.3, 1.24);
    const wall = d - inset;
    const deep = half > 7 ? 0.94 : half >= 4 ? 0.66 : 0.47;
    const trim = (s: number, dy: number, v: number) => q(s * half, high(s, 0) + dy, v);
    const foot = (s: number) => q(s * half, base - deep, wall);
    for (let i = -n; i < n; i++) {
      const l = i / n;
      const r = (i + 1) / n;
      const a = trim(l, -deep, wall);
      const b = trim(r, -deep, wall);
      if (i === -n) out.tri(plaster, a, foot(r), b, 0.92);
      else if (i === n - 1) out.tri(plaster, foot(l), b, a, 0.92);
      else out.quad(plaster, foot(l), foot(r), b, a, 0.92);
      out.quad(soffit, trim(r, -deep, d), trim(l, -deep, d), a, b, 0.96);
      out.quad(lime, trim(l, -deep, d), trim(r, -deep, d), trim(r, full ? -0.11 : 0, d), trim(l, full ? -0.11 : 0, d));
      if (full) {
        out.quad(ridge, trim(l, -0.11, d), trim(r, -0.11, d), trim(r, 0, d), trim(l, 0, d));
        out.rib(ridge, trim(l, 0, d - 0.015), trim(r, 0, d - 0.015), 0.19, 0.105, up);
        out.quad(soffit, trim(l, -deep + 0.1, d + 0.012), trim(r, -deep + 0.1, d + 0.012), trim(r, -deep + 0.16, d + 0.012), trim(l, -deep + 0.16, d + 0.012), 0.8);
        if (half >= 4) {
          out.rib(plaster, trim(l, -deep + 0.05, d), trim(r, -deep + 0.05, d), 0.1, 0.088, edge(q(0, 0, 0), q(0, 0, 1)));
        }
      }
    }
    if (fish) {
      shachi(work, q, d - 0.13, fish, fish === 46.4 ? 1 : 0.65);
    } else if (full) crest(out, q, 0, base + rise + 0.04, d - 0.05, half > 7 ? 1.26 : 0.92);
    if (windows) {
      const large = half > 7;
      const pitch = large ? 1.84 : 0.99;
      for (let i = 0; i < windows; i++) {
        windowBay(work, q, (i - (windows - 1) / 2) * pitch, base + (large ? 1.86 : 0.73), wall, pitch * 0.78, large ? 1.19 : 0.61, large ? 5 : 2);
      }
    }
    if (!full) continue;
    const ends = Math.round(Math.hypot(half, rise) / 0.38);
    for (let k = -ends; k <= ends; k++) {
      const t = k * n / ends;
      const i = Math.floor(t);
      const y = high(i / n, 0) * (1 + i - t) + high((i + 1) / n, 0) * (t - i);
      tileEnd(out, q, k * half / ends, y - 0.006, d + 0.094, half >= 4);
    }
    const h = base + rise - deep;
    const scale = Math.min(1.57, rise * 0.34);
    block(out, q, plaster, 0, base - deep, wall - 0.04, half * 1.77, 0.17, 0.18);
    block(out, q, lime, 0, h - scale * 0.98, wall, scale * 0.23, scale, inset - 0.07);
    for (const s of signs) {
      const v = d - 0.06;
      const leaf = (x: number, y: number) => q(x * scale * s, h + y * scale, v);
      const a = leaf(0, 0.06);
      const b = leaf(1.13, -0.79);
      const c = leaf(0.33, -0.66);
      const e = leaf(0, -1.03);
      out.tri(lime, a, s > 0 ? c : b, s > 0 ? b : c);
      out.tri(plaster, a, s > 0 ? e : c, s > 0 ? c : e);
      const normal = edge(q(0, 0, 0), q(0, 0, 1));
      const curl = [[0, -0.94], [0.27, -0.87], [0.4, -0.65], [0.27, -0.49], [0.17, -0.62]] as const;
      let prev = e;
      for (const [x, y] of curl) {
        const next = leaf(x, y);
        out.rib(lime, prev, next, scale * 0.108, scale * 0.085, normal);
        prev = next;
      }
      out.rib(plaster, leaf(0.42, -0.6), leaf(0.97, -0.85), scale * 0.11, scale * 0.055, normal);
    }
  }
}

function crown(work: Work, plan: Plan, y: number, top: number, side: number): void {
  const main = top === 46.4;
  const run = main ? 1.72 : 1.28;
  const hip = y + (main ? 0.51 : 0.44);
  skirt(work, plan, y, run, hip - y, main ? 2.38 : 1.25, main ? "main" : "keep", main ? [[0, 3.41, 1.24], [2, 3.41, 1.24]] : []);
  const a = plan.a - run;
  const b = plan.b - run;
  storey(work.out, { ...plan, a, b }, hip - 0.75, hip);
  const front = side % 2 ? a : b;
  gable(work, face(plan, side), 0, {
    half: side % 2 ? b : a, base: hip, rise: top - (main ? 1.585 : 1.07) - hip, front, rear: -front, fish: top,
  });
}

function mainKeep(work: Work): void {
  const { out, full } = work;
  const plan = { x: 0, z: 0, a: 13.5, b: 10.5 };
  foundation(work, plan);
  const levels = [
    [13.5, 10.5, 14.8, 19, 16.07, 1.46],
    [12.5, 9.5, 19.28, 23.5, 20.39, 1.48],
    [10, 7.5, 23.94, 29, 25.91, 1.31],
    [8, 6, 29.47, 35, 31.58, 1.23],
    [6, 4.75, 35.41, 41.5, 37.62, 1.55],
  ] as const;
  levels.forEach(([a, b, lo, y, sill, h], i) => {
    storey(out, { ...plan, a, b }, lo, y + (i === 4 ? 0.13 : 0.49));
    for (const side of sides) {
      const p = face(plan, side);
      const end = side % 2 === 1;
      const half = end ? b : a;
      const d = end ? a : b;
      const count = (end ? [6, 6, 4, 4, 3] : [6, 6, 5, 4, 5])[i]!;
      const pitch = i === 4 ? (end ? 1.89 : 1.66) : (2 * half - (i === 0 ? 8.3 : 4.56)) / (count - 1);
      if (full) {
        panel(out, p, soffit, 0, y - 0.81, d + 0.008, half * 2, 0.46, 0.96);
        if (i === 0) {
          for (const s of signs) dropBox(out, p, s * (half - 1.54), d, 16.08, 3.05);
        }
        if (i === 4) {
          for (const bar of [sill - 0.14, sill + h + 0.14]) block(out, p, lime, 0, bar, d, 2 * half, 0.105, 0.094);
          for (let k = -3; k <= 3; k++) panel(out, p, lime, k * half / 3.1, sill + h + 0.24, d + 0.03, 0.105, 1.4);
        }
      }
      for (let k = 0; k < count; k++) {
        const u = (k - (count - 1) / 2) * pitch;
        if (side === 0 && i === 1 && Math.abs(u) < 5.25) continue;
        if (end && i === 2 && Math.abs(u) < 4.2) continue;
        if (i === 4) {
          windowBay(work, p, u, sill, d, end ? 0.71 : 0.59, h, 3, true);
          if (full) {
            block(out, p, plaster, u + pitch * 0.45, sill, d, pitch * 0.47, h, 0.114, 0.97);
          }
        } else {
          const single = end && (k === 1 || k === count - 2);
          if (single) windowBay(work, p, u, sill, d, 1.04, h, 3, i === 0);
          else for (const s of signs) windowBay(work, p, u + s * 0.48, sill, d, 0.77, h, 2, end && i === 0);
          if (full && k + 1 < count) loophole(out, p, u + pitch * 0.5, sill + 0.23, d);
        }
      }
      if (full && i === 3) {
        for (const u of [-1.6, -0.52, 0.52, 1.6]) {
          for (const h of [33.91, 34.16]) panel(out, p, "himReveal", u, h, d + 0.025, 0.64, 0.107);
        }
      }
    }
  });
  const front = face(plan, 0);
  block(out, front, plaster, 0, 19.36, 9.46, 9.6, 4.53, 1.17);
  windowBay(work, front, 0, 19.94, 10.63, 9.02, 3.51, 29);
  if (full) {
    for (const h of [19.82, 21.53, 23.44]) block(out, front, lime, 0, h, 10.64, 9.51, 0.15, 0.21);
    for (const s of signs) {
      block(out, front, lime, s * 4.64, 19.68, 10.62, 0.24, 4.06, 0.24);
      block(out, front, plaster, s * 1.51, 19.88, 10.64, 0.18, 3.62, 0.18);
    }
  }
  skirt(work, { ...plan, a: 15.83, b: 12.83 }, 19, 3.51, 1.42, 2.33, "main");
  skirt(work, { ...plan, a: 14.77, b: 11.77 }, 23.5, 4.97, 2.18, 2.27, "main", [[0, 5.96, 1.96], [2, 5.62, 1.53]]);
  skirt(work, { ...plan, a: 12.24, b: 9.74 }, 29, 4.46, 2.23, 2.24, "main");
  skirt(work, { ...plan, a: 10.48, b: 8.48 }, 35, 4.67, 1.99, 2.48, "main", [[1, 3.89, 1.47], [3, 3.89, 1.47]]);
  for (const side of [1, 3]) {
    const p = face(plan, side);
    gable(work, p, 0, { half: 7.15, base: 19.06, rise: 4.16, front: 15.78, rear: 12.22 });
    gable(work, p, 0, { half: 10.98, base: 23.62, rise: 8.36, front: 14.74, rear: 9.77, windows: 5 });
  }
  for (const side of [0, 2]) {
    const p = face(plan, side);
    for (const s of signs) {
      gable(work, p, s * 5.94, { half: 5.16, base: 29.08, rise: 3.86, front: 9.72, rear: 5.78, windows: 2 });
    }
    gable(work, p, 0, { half: 4.81, base: 35.09, rise: 3.26, front: 8.44, rear: 4.53, windows: 2 });
  }
  crown(work, { ...plan, a: 8.38, b: 7.13 }, 41.5, 46.4, 1);
}

function bellWindow(work: Work, p: Point, u: number, y: number, d: number): void {
  const { out, full } = work;
  windowBay(work, p, u, y, d, 1.08, 0.86, 4);
  if (!full) return;
  panel(out, p, plaster, u, y, d + 0.16, 0.91, 0.87, 0.95);
  const head = (k: number) => {
    const t = k / 4;
    return p(u + 0.54 * t, y + 0.86 + 0.48 * (1 - Math.abs(t) ** 0.68) ** 0.54, d + 0.167);
  };
  for (let i = -4; i < 4; i++) {
    out.tri(soffit, p(u, y + 0.8, d + 0.164), head(i + 1), head(i));
    out.rib(iron, head(i), head(i + 1), 0.089, 0.058, edge(p(0, 0, 0), p(0, 0, 1)));
  }
  for (const s of signs) out.stick(iron, p(u + s * 0.64, y, d + 0.1), head(s * 4), 0.08);
  block(out, p, ridge, u, y - 0.075, d, 1.64, 0.1, 0.18);
}

function smallKeep(work: Work, plan: Plan, top: number, side: number): void {
  const { out, full } = work;
  foundation(work, plan, 14.8, 2.92);
  const first = 18.02;
  const second = 21.19;
  const third = top - 2.68;
  const upper = { ...plan, a: plan.a - 1.92, b: plan.b - 1.87 };
  storey(out, plan, 14.8, first + 0.31);
  storey(out, { ...plan, a: plan.a - 0.43, b: plan.b - 0.43 }, first, second + 0.31);
  storey(out, upper, second + 0.21, third + 0.06);
  for (const i of sides) {
    const p = face(plan, i);
    const a = i % 2 ? plan.b : plan.a;
    const b = i % 2 ? plan.a : plan.b;
    for (const s of signs) {
      windowBay(work, p, s * 1.35, 15.68, b, 1.09, 1.13, 3, true);
      windowBay(work, p, s * 2.88, 18.71, b - 0.43, 1.05, 1.09, 3);
      bellWindow(work, p, s * 1.47, second + 1.19, i % 2 ? upper.a : upper.b);
      if (full) {
        dropBox(out, p, s * (a - 1), b, 15.7, 1.89);
        loophole(out, p, s * 2.74, 15.84, b);
      }
    }
    windowBay(work, p, 0, 18.71, b - 0.43, 1.16, 1.09, 3);
  }
  skirt(work, { ...plan, a: plan.a + 1.33, b: plan.b + 1.33 }, first, 1.88, 0.87, 1.33, "keep", [[side, 3.38, 0.94]]);
  skirt(work, { ...plan, a: plan.a + 1.03, b: plan.b + 1.03 }, second, 3.1, 1.31, 1.46, "keep", [[(side + 1) % 4, 3.32, 1.19]]);
  for (const i of [side, (side + 2) % 4]) {
    const d = (i % 2 ? plan.a : plan.b) + 0.98;
    gable(work, face(plan, i), 0, { half: 4.28, base: second + 0.03, rise: 2.62, front: d, rear: d - 3.1, windows: 2 });
  }
  crown(work, { ...upper, a: upper.a + 1.25, b: upper.b + 1.25 }, third, top, (side + 1) % 4);
}

function corridor(work: Work, x: number, z: number, endX: number, endZ: number): void {
  const { out, full } = work;
  const a = Math.hypot(endX - x, endZ - z) / 2;
  const plan = { x: (x + endX) / 2, z: (z + endZ) / 2, a, b: 2.18, angle: Math.atan2(z - endZ, endX - x) };
  foundation(work, plan, 14.8, 2.42, true);
  storey(out, plan, 14.8, 18.19);
  storey(out, { ...plan, b: 1.91 }, 17.91, 21.28);
  for (const side of [0, 2]) {
    const p = face(plan, side);
    const count = Math.max(1, Math.floor(2 * a / 3.56));
    for (let i = 0; i < count; i++) {
      const u = a * ((2 * i + 1) / count - 1);
      windowBay(work, p, u, 15.69, 2.18, 1.14, 1.09, 3, i % 2 === 0);
      windowBay(work, p, u, 18.82, 1.91, 1.23, 1.04, 3);
      if (full) loophole(out, p, u + 1.28, 16.08, 2.18);
    }
  }
  skirt(work, { ...plan, a: a + 0.95, b: 3.13 }, 17.87, 1.35, 0.61, 0.95, "wall");
  skirt(work, { ...plan, a: a + 1.14, b: 3.05 }, 20.85, 2.96, 1.47, 1.14, "wall");
  block(out, face(plan, 0), ridge, 0, 22.23, -0.17, (a - 1.64) * 2, 0.34, 0.34);
}

function parapet(work: Work): void {
  const { out, full } = work;
  const west = { x: -10.45, z: 12.18, a: 10.9, b: 1.96 };
  const east = { x: 11.35, z: 12.66, a: 11.12, b: 2.43 };
  for (const plan of [west, east]) {
    const lower = plan === east;
    const foot = lower ? 9.7 : 10.82;
    const eave = lower ? 14.48 : 15.58;
    const p = face(plan, 0);
    foundation(work, plan, foot, 2.25, true);
    storey(out, plan, foot, eave + 0.21);
    for (const u of lower ? [-6.2, -1.45, 4.75, 8.25] : [-7.1, -1.67, 3.52, 4.79]) {
      windowBay(work, p, u, foot + 1.19, plan.b, lower || u < -5 ? 1.95 : 0.94, 0.94, lower || u < -5 ? 6 : 3);
      if (full) loophole(out, p, u - 1.47, foot + 0.93, plan.b);
    }
    if (full) {
      for (const u of lower ? [-9.14, 1.69] : [-9.57, 7.91]) dropBox(out, p, u, plan.b, foot + 1.38, 2.5);
    }
    if (lower) {
      for (const u of [-6.23, 1.23]) windowBay(work, p, u, 12.96, plan.b, 1.92, 0.9, 6);
      skirt(work, { ...plan, a: plan.a + 0.74, b: plan.b + 0.74 }, 12.34, 0.87, 0.41, 0.74, "wall");
    }
    const run = plan.b + 0.89;
    skirt(work, { ...plan, a: plan.a + 0.89, b: run }, eave, run - 0.12, 1.32, 0.89, "wall");
    block(out, p, ridge, 0, eave + 1.22, -0.18, (plan.a - plan.b) * 2 + 0.36, 0.37, 0.36);
    if (!lower) {
      gable(work, p, -7.12, { half: 2.82, base: eave + 0.04, rise: 1.66, front: run - 0.02, rear: -0.31 });
      gable(work, face(plan, 1), 0, { half: 2.39, base: eave + 0.07, rise: 1.37, front: plan.a + 0.84, rear: plan.a - 2.15 });
    }
  }
  const turret = { ...east, x: 18.85, a: 3.59 };
  storey(out, turret, 14.65, 17.58);
  windowBay(work, face(turret, 0), 0, 15.86, turret.b, 1.59, 0.96, 5);
  skirt(work, { ...turret, a: 4.55, b: 3.39 }, 17.32, 3.28, 1.24, 0.96, "wall");
  block(out, face(turret, 0), ridge, 0, 18.46, -0.16, 2.58, 0.34, 0.32);
  gable(work, face(turret, 0), 0, { half: 3.02, base: 17.35, rise: 2.13, front: 3.36, rear: -0.31 });
}

function build(detail: Detail): Mesh {
  const work = { out: new Builder(), full: detail === "full" };
  mainKeep(work);
  smallKeep(work, { x: -23.8, z: -0.72, a: 5.61, b: 5.26 }, 27.36, 3);
  smallKeep(work, { x: -22.54, z: -22.18, a: 5.23, b: 5.04 }, 26.98, 3);
  smallKeep(work, { x: 18, z: -14, a: 5.26, b: 5.55 }, 26.93, 1);
  corridor(work, -19.53, -0.72, -12.38, -0.72);
  corridor(work, -25.88, -4.91, -24.61, -18.26);
  corridor(work, -18.52, -21.57, 13.94, -14.64);
  corridor(work, 12.05, -8.03, 17.46, -10.16);
  parapet(work);
  return work.out.done();
}

export const himejiCastle: Landmark = {
  id: "himeji-castle",
  name: { en: "Himeji Castle", ja: "姫路城" },
  place: { en: "Himeji, Japan", ja: "日本・兵庫県姫路市" },
  year: 1609,
  height: 46.4,
  heights: { architectural: 46.4 },
  heightSource: { en: "English Wikipedia: main keep 46.4 m", ja: "ウィキペディア英語版：大天守46.4m" },
  at: { lon: 134.6939, lat: 34.8394 },
  turn: 185,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Nikos Kitsakis (CC BY-SA 4.0), Seattleite7 (CC BY-SA 4.0), Gilles Desjardins (CC BY-SA 4.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのNikos Kitsakis（CC BY-SA 4.0）、Seattleite7（CC BY-SA 4.0）、Gilles Desjardins（CC BY-SA 4.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "I followed the curved eaves, gables and barred windows of the main keep and the three smaller keeps in photographs from the south-west and west.",
      ja: "南西と西からの写真を見て、大天守と三つの小天守の軒の反りや破風、格子窓の形をなぞりました。",
    },
  },
  tags: ["monument", "castle", "himeji", "japan"],
  status: "real",
  setting: { surroundings: "garden", light: "flood", lamp: "#fff4e0" },
  build,
};
