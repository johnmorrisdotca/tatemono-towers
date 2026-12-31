import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

const stone = "arcLimestone";
const trim = "arcMoulding";
const carving = "arcCarving";
const recess = "arcRecess";
const joint = "arcJoint";
const terrace = "arcTerrace";
const signs = [-1, 1];
const pi = Math.PI;
const width = 22.41;
const depth = 11.105;
const great = 7.31;
const small = 4.22;
const pier = (width + great) / 2;
const height = 49.54;

type Face = (x: number, y: number, z: number) => Vec3;
type Pair = readonly [number, number];
type Course = readonly [top: number, projection: number, material: MaterialName, shade?: number];

function face(nx: number, nz: number, offset: number): Face {
  return (x, y, z) => [nz * x + nx * (offset + z), y, -nx * x + nz * (offset + z)];
}

function block(out: Builder, p: Face, m: MaterialName, x: number, w: number, y: number, top: number, back: number, front: number, shade = 1): void {
  const a = p(x - w / 2, y, back);
  const b = p(x + w / 2, y, back);
  const c = p(x - w / 2, y, front);
  out.block(m, a, [b[0] - a[0], 0, b[2] - a[2]], [0, top - y, 0], [c[0] - a[0], 0, c[2] - a[2]], shade);
}

function panel(out: Builder, p: Face, m: MaterialName, x: number, w: number, y: number, h: number, z: number, shade = 1): void {
  const a = p(x - w / 2, y, z);
  const b = p(x + w / 2, y, z);
  out.pane(m, a, [b[0] - a[0], 0, b[2] - a[2]], [0, h, 0], shade);
}

function frame(out: Builder, p: Face, x: number, y: number, w: number, h: number, t: number, z: number, m: MaterialName, shade = 1): void {
  for (const s of signs) {
    const a = y + s * (h - t) / 2;
    block(out, p, m, x, w, a - t / 2, a + t / 2, -0.01, z, shade);
    block(out, p, m, x + s * (w - t) / 2, t, y - h / 2 + t, y + h / 2 - t, -0.01, z, shade);
  }
}

function courses(out: Builder, p: Face, x: number, w: number, back: number, front: number, base: number, levels: readonly Course[]): void {
  let y = base;
  for (const [top, lip, m, shade] of levels) {
    block(out, p, m, x, w + 2 * lip, y, top, back - lip, front + lip, shade);
    y = top;
  }
}

function ashlar(out: Builder, p: Face, x: number, w: number, base: number, top: number, rows: number, shade = 1): void {
  const h = (top - base) / rows;
  const step = w / Math.ceil(w / 2.15);
  for (let i = 0; i < rows; i++) {
    const offset = (i % 2) * 0.5;
    for (let j = -offset; j * step < w - 0.001; j++) {
      const a = Math.max(0, j * step);
      const b = Math.min(w, (j + 1) * step);
      const tone = 0.986 + 0.014 * Math.sin(i * 17.3 + j * 81.7 + i * j * 4.1);
      panel(out, p, stone, x - w / 2 + (a + b) / 2, b - a - 0.012, base + h * i + 0.007, h - 0.014, 0.008, shade * tone);
    }
  }
}

function boss(out: Builder, p: Face, x: number, y: number, rx: number, ry: number, profile: readonly Pair[], n: number, m: MaterialName): void {
  const point = (j: number, r: number, z: number) => p(x + rx * r * Math.cos(2 * pi * j / n), y + ry * r * Math.sin(2 * pi * j / n), z);
  for (let i = 1; i < profile.length; i++) {
    const [a, z] = profile[i - 1]!;
    const [b, d] = profile[i]!;
    for (let j = 0; j < n; j++) {
      if (b === 0) out.tri(m, point(j, a, z), point(j + 1, a, z), point(j, 0, d));
      else out.quad(m, point(j, a, z), point(j + 1, a, z), point(j + 1, b, d), point(j, b, d), b > a ? 0.76 : 1);
    }
  }
}

// The rosettes lie at the backs of stepped square recesses in the barrel.
function coffer(out: Builder, p: Face, r: number, spring: number, a: number, b: number, d: number, span: number): void {
  const mid = (a + b) / 2;
  const s = Math.sin(mid);
  const c = Math.cos(mid);
  const chord = r * Math.cos((b - a) / 2);
  const half = r * Math.sin((b - a) / 2);
  const at = (u: number, v: number, h: number) =>
    p(s * (chord - h) + c * u * half, spring + c * (chord - h) - s * u * half, d + span * v / 2);
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
  const corner = (i: number, k: number, h: number) => {
    const [x, y] = corners[i % 4]!;
    return at(x * k, y * k, h);
  };
  let size = 1;
  let level = 0;
  for (const [k, h, m, shade] of [
    [0.86, 0, carving, 0.8], [0.81, 0.055, trim, 0.98], [0.72, 0.055, trim, 0.92],
    [0.68, -0.09, recess, 0.71], [0.61, -0.115, carving, 0.92], [0.57, -0.27, recess, 0.7],
  ] as const) {
    for (let i = 0; i < 4; i++) out.quad(m, corner(i, size, level), corner(i + 1, size, level), corner(i + 1, k, h), corner(i, k, h), shade);
    size = k;
    level = h;
  }
  out.quad(joint, corner(0, size, level), corner(1, size, level), corner(2, size, level), corner(3, size, level), 0.75);
  const petal = (t: number, k: number, h: number) => at(k * Math.cos(t), k * Math.sin(t), h);
  for (let i = 0; i < 8; i++) {
    const t = i * pi / 4;
    const root = petal(t, 0.09, -0.085);
    const ridge = petal(t, 0.33, -0.006);
    const tip = petal(t, i % 2 ? 0.72 : 0.56, -0.27);
    const left = petal(t - pi / 8, 0.39, -0.26);
    const right = petal(t + pi / 8, 0.39, -0.26);
    out.tri(carving, root, left, ridge, 0.86);
    out.tri(trim, ridge, left, tip);
    out.tri(carving, ridge, tip, right, 0.85);
    out.tri(carving, root, ridge, right);
    out.quad(carving, petal(t, 0.21, -0.13), petal(t + pi / 4, 0.21, -0.13),
      petal(t + pi / 4, 0.14, 0.022), petal(t, 0.14, 0.022), 0.88);
    out.tri(trim, at(0, 0, 0.075), petal(t, 0.14, 0.022), petal(t + pi / 4, 0.14, 0.022));
  }
}

function vault(out: Builder, full: boolean, main: boolean, side: number): void {
  const r = main ? great : small;
  const spring = main ? 21.88 : 14.46;
  const top = main ? 31 : 21.88;
  const half = main ? depth : (width - great) / 2;
  const center = main ? 0 : side * pier;
  const bays = main ? 13 : 9;
  const rows = main ? 3 : 5;
  const n = full ? bays * 2 : main ? 14 : 10;
  const field = full ? (main ? 3.16 : 4.08) : half;
  const axis = main ? face(0, 1, center) : face(1, 0, center);
  const angle = (j: number) => pi * (j / n - 0.5);
  const at = (p: Face, i: number, radius: number, z: number) =>
    p(radius * Math.sin(angle(i)), spring + radius * Math.cos(angle(i)), z);
  if (full) {
    for (let i = 0; i < bays; i++) {
      for (let j = 0; j < rows; j++) {
        coffer(out, axis, r, spring, angle(2 * i), angle(2 * i + 2), field * ((2 * j + 1) / rows - 1), 2 * field / rows);
      }
    }
  } else {
    for (let i = 0; i < n; i++) out.quad(recess, at(axis, i, r, -half), at(axis, i + 1, r, -half), at(axis, i + 1, r, half), at(axis, i, r, half), 0.88);
  }
  for (const s of signs) {
    const p = main ? face(0, s, half) : face(s, 0, half + center * s);
    for (let i = 0; i < n; i++) {
      const a = at(p, i, r, 0);
      const b = at(p, i + 1, r, 0);
      out.quad(stone, a, b, p(r * Math.sin(angle(i + 1)), top, 0), p(r * Math.sin(angle(i)), top, 0), full ? 0.86 : 1);
    }
    const scale = main ? 1 : 0.63;
    const strip = (ra: number, za: number, rb: number, zb: number, m: MaterialName, shade: number) => {
      for (let i = 0; i < n; i++) {
        out.quad(m, at(p, i, ra, za), at(p, i + 1, ra, za), at(p, i + 1, rb, zb), at(p, i, rb, zb), shade);
      }
    };
    if (!full) {
      strip(r, 0.04, r + 1.19 * scale, 0.04, trim, 1);
      continue;
    }
    // Each flat coffer spans two facets of the round moulding.
    const rim = (i: number) => at(p, i, i % 2 ? r * Math.cos(pi / n) : r, field - half);
    let radius = r;
    let z = field - half;
    const lip = z * 0.955;
    for (let i = 0; i < n; i++) {
      out.quad(trim, rim(i), rim(i + 1), at(p, i + 1, r, lip), at(p, i, r, lip), 0.91);
    }
    z = lip;
    for (const [fraction, delta, m, shade] of [
      [0.09, 0.13, recess, 0.8], [0.14, 0.1, carving, 0.88],
      [0.18, 0, trim, 1], [0.27, 0, stone, 0.91], [0.3, 0.12, joint, 0.89],
      [0.36, 0.08, trim, 1], [0.4, 0.17, recess, 0.85], [0.66, 0.17, carving, 0.81],
      [0.7, 0.04, trim, 1], [0.76, 0, trim, 0.92], [0.82, 0.11, recess, 0.74],
      [0.88, 0.07, carving, 0.89], [0.91, 0, trim, 1], [1, 0, stone, 0.95],
    ] as const) {
      const next = (field - half) * (1 - fraction);
      strip(radius, z, r + delta * scale, next, m, shade);
      radius = r + delta * scale;
      z = next;
    }
    for (const [dr, dz, m, shade] of [
      [0, 0.14, trim, 0.92], [0.24, 0.14, trim, 1], [0.31, 0.06, recess, 0.8],
      [0.53, 0.08, stone, 0.98], [0.62, 0.22, trim, 1], [0.74, 0.22, trim, 1],
      [0.8, 0.09, joint, 0.84], [1.07, 0.09, recess, 0.92], [1.14, 0.3, trim, 1],
      [1.27, 0.34, trim, 1], [1.39, 0.22, carving, 0.96], [1.43, -0.01, recess, 0.78],
    ] as const) {
      strip(radius, z, r + dr * scale, dz * scale, m, shade);
      radius = r + dr * scale;
      z = dz * scale;
    }
    for (let j = 0; j < n * 3; j++) {
      const a = (j + 0.21) / 3;
      const b = (j + 0.79) / 3;
      const tooth = (i: number, dr: number, h = 0.205) => at(p, i, r + dr * scale, h * scale);
      out.quad(carving, tooth(a, 0.81), tooth(b, 0.81), tooth(b, 1.06), tooth(a, 1.06));
      out.quad(carving, tooth(a, 0.81, 0.09), tooth(b, 0.81, 0.09), tooth(b, 0.81), tooth(a, 0.81), 0.79);
      const leaf = (i: number, f: number, h: number) => at(p, i, r + h * scale, (field - half) * (1 - f));
      const root = leaf(a - 0.15, 0.4, 0.17);
      const tip = leaf(b + 0.17, 0.66, 0.17);
      const ridge = leaf(b, 0.55, 0.012);
      out.tri(trim, root, leaf(b + 0.12, 0.47, 0.17), ridge, 0.9);
      out.tri(carving, root, ridge, leaf(a, 0.59, 0.17), 0.82);
      out.tri(trim, ridge, tip, leaf(a, 0.59, 0.17));
      const spine = leaf(a, 0.51, 0.005);
      const edge = leaf(a - 0.35, 0.56, 0.17);
      out.tri(carving, root, spine, edge, 0.91);
      out.tri(trim, spine, tip, edge, 0.96);
      out.tri(carving, spine, ridge, tip, 0.81);
      if (main) {
        out.quad(trim, leaf(a, 0.078, 0.096), leaf(b, 0.078, 0.096), leaf(b, 0.139, 0.09), leaf(a, 0.139, 0.09), 0.87);
        out.quad(carving, leaf(a, 0.805, 0.073), leaf(b, 0.805, 0.073), leaf(b, 0.88, 0.061), leaf(a, 0.88, 0.061));
      }
    }
    if (main) {
      block(out, p, carving, 0, 1.36, 29.1, 30.88, -0.4, 0.48);
      block(out, p, trim, 0, 1.62, 30.63, 30.93, -0.08, 0.62);
      for (let k = -3; k <= 3; k++) out.rib(trim, p(k * 0.13, 29.16, 0.47), p(k * 0.19, 30.64, 0.47), 0.09, 0.1, [0, 0, s]);
    } else {
      for (const k of signs) {
        for (let j = 0; j < 7; j++) {
          const t = j * pi / 12;
          spindle(out, p, [k * 4.97, 19.35, 0.02], [k * (4.92 - 2.12 * Math.cos(t)), 19.29 - 2.08 * Math.sin(t), 0.05], 0.21, 0.17, 0.94, 5);
        }
        boss(out, p, k * 4.76, 19.07, 0.35, 0.35, [[1, 0.04], [0.71, 0.21], [0, 0.28]], 10, carving);
      }
    }
  }
}

// Bent limbs and folds are carved around their own axes in the plane of the relief.
function spindle(out: Builder, p: Face, a: Vec3, b: Vec3, w: number, thick: number, shade = 1, n = 7, taper = 0.75): void {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const length = Math.hypot(dx, dy);
  const point = (t: number, u: number, z: number) => p(a[0] + dx * t + dy * u / length, a[1] + dy * t - dx * u / length, a[2] + (b[2] - a[2]) * t + z);
  const ring = (t: number, k: number) => Array.from({ length: n }, (_, i) =>
    point(t, w * k * Math.sin(i * 2 * pi / n), thick * k * Math.cos(i * 2 * pi / n)));
  const lo = ring(0.23, 1);
  const hi = ring(0.72, taper);
  out.skin(carving, [lo, hi], { shade: (_, i) => shade * (0.92 + 0.08 * Math.cos(i * 2 * pi / n)) });
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    out.tri(carving, point(0, 0, 0), lo[j]!, lo[i]!, shade * 0.83);
    out.tri(carving, point(1, 0, 0), hi[i]!, hi[j]!, shade);
  }
}

function head(out: Builder, p: Face, x: number, y: number, d: number, r: number, turn: number, helmet: boolean): void {
  const rows = [
    [-1.09, 0.26, 0.27], [-0.88, 0.62, 0.63], [-0.35, 0.84, 0.86], [0.05, 0.9, 0.82],
    [0.22, 0.94, 0.96], [0.69, 0.87, 0.89], [0.99, 0.59, 0.61], [1.13, 0.04, 0.04],
  ] as const;
  const at = (u: number, v: number, z: number) => p(x + r * (u + turn * z), y + r * v, d + r * (z - turn * u) * 0.88);
  out.skin(carving, rows.map(([v, w, z]) => Array.from({ length: 12 }, (_, i) => at(w * Math.sin(i * pi / 6), v, z * Math.cos(i * pi / 6)))), {
    shade: (i) => i === 3 ? 0.73 : i < 2 ? 0.85 : 1,
  });
  for (const s of signs) {
    const cheek = at(-s * 0.18, -0.32, 0.86);
    const nose = at(0, -0.34, 1.24);
    out.tri(trim, at(0, 0.18, 0.93), s > 0 ? cheek : nose, s > 0 ? nose : cheek, 0.93);
    out.tube(carving, at(s * 0.14, 0.13, 0.93), at(s * 0.62, 0.18, 0.73), r * 0.14);
    out.tube(recess, at(s * 0.19, 0, 0.87), at(s * 0.56, 0.02, 0.73), r * 0.09, 0.77);
  }
  out.tube(recess, at(-0.28, -0.55, 0.8), at(0.28, -0.55, 0.8), r * 0.1);
  if (helmet) {
    spindle(out, p, [x, y + 0.15 * r, d], [x, y + 1.61 * r, d], r * 1.12, r, 0.92, 12);
    spindle(out, p, [x - r, y + r * 0.39, d + 0.46 * r], [x + r, y + r * 0.39, d + 0.46 * r], 0.17 * r, 0.56 * r, 1.04, 7, 1);
    spindle(out, p, [x, y + r, d], [x - turn * 4 * r, y + 2.31 * r, d - r * 0.34], 0.45 * r, 0.43 * r, 0.87);
  } else {
    for (let i = 0; i < 9; i++) {
      const t = (i - 4) * 0.49;
      const u = x + Math.sin(t) * r * 0.91;
      const v = y + Math.cos(t) * r;
      spindle(out, p, [u, v - 0.41 * r, d + r * 0.28], [u + turn * r, v + 0.36 * r, d + 0.41 * r], 0.32 * r, 0.53 * r, 0.88 + i % 3 * 0.04, 5);
    }
  }
}

type Arm = readonly [elbowX: number, elbowY: number, handX: number, handY: number];

function person(out: Builder, p: Face, x: number, y: number, d: number, h: number, lean: number, stride: number, left: Arm, right: Arm, robe: boolean, helmet: boolean, flying = false): void {
  const shoulder = x + lean;
  const chest = y + 0.755 * h;
  const waist = y + 0.48 * h;
  const limb = (a: Vec3, b: Vec3, r: number, shade = 1) => {
    const dx = (b[0] - a[0]) * 0.16;
    const dy = (b[1] - a[1]) * 0.16;
    spindle(out, p, [a[0] - dx, a[1] - dy, a[2]], [b[0] + dx, b[1] + dy, b[2]], r * h, r * h * 0.84, shade, 8, 0.76);
  };
  const body = [
    [0.39, 0.088, 0.01], [0.48, 0.112, 0], [0.565, 0.081, 0.17], [0.67, 0.117, 0.55],
    [0.735, 0.149, 0.89], [0.784, 0.13, 1], [0.811, 0.055, 1], [0.887, 0.045, 1],
  ] as const;
  out.skin(carving, body.map(([v, r, t]) => Array.from({ length: 12 }, (_, i) =>
    p(x + lean * t + h * r * Math.sin(pi * i / 6), y + h * v, d + h * Math.min(0.074, r) * Math.cos(pi * i / 6)))));
  head(out, p, shoulder + lean * 0.1, y + h * 0.918, d + h * 0.024, h * 0.075, lean > 0 ? 0.31 : -0.34, helmet);
  for (const s of signs) {
    const [ex, ey, hx, hy] = s < 0 ? left : right;
    const elbow: Vec3 = [ex, ey, d + 0.034 * h];
    const hand: Vec3 = [hx, hy, d + 0.068 * h];
    limb([shoulder + s * 0.111 * h, chest, d], elbow, 0.048);
    limb(elbow, hand, 0.037, 0.97);
    spindle(out, p, [hx, hy - 0.056 * h, hand[2]], [hx + s * 0.018 * h, hy + 0.047 * h, hand[2]], 0.033 * h, 0.03 * h);
    const foot = x + s * stride + (flying ? 0.55 : 0);
    const ankle = y + (flying ? (s < 0 ? 1.27 : 0.52) : 0);
    const knee: Vec3 = flying
      ? [x + (s < 0 ? -1.83 : 1.46), y + (s < 0 ? 3.19 : 1.62), d + (s < 0 ? 0.43 : 0.14)]
      : [x + s * stride * 0.62 - lean * 0.55, y + h * (s === 1 ? 0.25 : 0.29), d + (s === 1 ? 0.02 : 0.08) * h];
    limb([x + s * 0.061 * h, waist, d], knee, 0.071, 0.95);
    limb(knee, [foot, ankle + h * 0.055, d], 0.048);
    spindle(out, p, [foot - s * 0.041 * h, ankle + 0.05 * h, d], [foot + s * 0.112 * h, ankle + 0.015 * h, d + 0.055 * h], h * 0.035, h * 0.047);
  }
  const hem = robe ? 0.025 : flying ? 0.413 : 0.315;
  const flare = robe ? stride + 0.19 : 0.146 * h;
  const folds = [hem, hem + 0.05, (hem + 0.53) / 2, 0.485, 0.558];
  out.skin(carving, folds.map((v, row) => Array.from({ length: 32 }, (_, i) => {
    const t = pi * i / 16;
    const k = (v - hem) / (0.558 - hem);
    const twist = 8 * t + 2.5 * k + 0.8 * Math.sin(t * 3 + k);
    const ridge = 1 + 0.17 * Math.cos(twist) + 0.045 * Math.sin(5 * t);
    return p(x - lean * 0.4 * (1 - k) + (flare * (1 - k) + 0.095 * h * k) * Math.sin(t) * ridge,
      y + h * (v + (row < 2 ? 0.052 * Math.sin(t + 0.65) ** 2 : 0.016 * Math.sin(t))),
      d + h * (0.092 + 0.019 * Math.sin(k * pi)) * Math.cos(t) * ridge);
  })), { shade: (i, j) => 0.89 + 0.13 * Math.cos(j * pi / 2 + i * 0.46) });
  for (let j = 0; j < 4; j++) {
    const u = j * h * 0.018;
    spindle(out, p, [x - h * 0.094, waist + u, d + h * 0.082], [shoulder + h * 0.12 - u, chest + u * 0.72, d + 0.058 * h], h * 0.024, h * 0.033, 0.91 + j * 0.04);
  }
}

function mantle(out: Builder, p: Face, path: readonly (readonly [number, number, number, number])[]): void {
  const folds = Array.from({ length: 19 }, (_, j) => {
    const t = j / 18;
    return path.map(([x, y, z, spread], i) => {
      const wave = Math.sin(t * 9 * pi + i * 0.56);
      return p(x, y + (t - 0.5) * spread, z + Math.sin(t * pi) * 0.21 + wave * 0.105);
    });
  });
  out.skin(carving, folds, { closed: false, shade: (i, j) => 0.89 + 0.13 * Math.sin(i * pi / 2 + j * 0.56) });
}

function wing(out: Builder, p: Face, x: number, y: number, z: number, w: number, h: number): void {
  spindle(out, p, [x, y, z], [x + w, y + h, z * 0.56], 0.27 * Math.abs(w), 0.29, 0.82, 9);
  for (let j = 0; j < 12; j++) {
    const t = j / 11;
    const u = x + w * (0.09 + 0.73 * t);
    const v = y + h * (0.04 + 0.94 * t) + Math.abs(w) * 0.14 * Math.sin(pi * t);
    spindle(out, p, [u, v, z + 0.11], [u + 0.39 * w, v - (0.56 - 0.38 * t) * Math.abs(w), 0.01], 0.083 * Math.abs(w), 0.17, 0.91 + 0.08 * t, 6, 0.55);
    spindle(out, p, [u - 0.09 * w, v + 0.09, z + 0.19], [u + 0.15 * w, v - 0.45, z + 0.23], 0.081 * Math.abs(w), 0.14, 1, 5);
  }
}

function group(out: Builder, p: Face, x: number, front: boolean, full: boolean): void {
  const q: Face = (u, y, z) => p(x + u, y, z);
  const right = x > 0;
  if (!full) {
    for (const s of signs) {
      spindle(out, q, [s * 2, 6.15, 0.55], [s * 1.45, 13.36, 0.4], 1.31, 0.89, 0.84, 4);
      spindle(out, q, [0, 14, 0.32], [s * 3.38, 18.23, 0.19], 1.15, 0.64, 0.9, 4);
    }
    spindle(out, q, [0, 6.12, 0.57], [right ? -0.64 : 0.34, 17.51, 0.43], 1.56, 1.1, 0.97, 5);
    spindle(out, q, [right ? -0.64 : 0.34, 16.04, 0.55], [right ? -0.64 : 0.34, 18.36, 0.5], 0.68, 0.59, 1, 4);
    return;
  }
  for (const s of signs) {
    spindle(out, q, [s * 1.26, 6.27, 0.1], [s * 1.56, 13.8, 0.17], 1.64, 0.64, 0.64, 10);
    for (let j = 0; j < 5; j++) {
      const u = s * (1.46 + j * 0.42);
      spindle(out, q, [u * 0.57, 8.63 + j * 0.49, 0.36], [u, 14.78 - j * 0.33, -0.03], 0.34, 0.36, 0.77 + j * 0.031);
    }
  }
  const departure = front && right;
  const leader = departure ? -0.64 : right ? 0.33 : -0.14;
  spindle(out, q, [0, 10.5, 0.16], [leader, 17.98, 0.12], 1.99, 0.67, 0.69, 12);
  const peace = !front && right;
  if (departure || peace) {
    for (const s of signs) {
      const reach = departure ? s * 3.12 + 0.58 : s * 2.14;
      wing(out, q, leader, 15.79, 0.36, reach, departure ? 1.82 - 0.52 * s : 2.68);
    }
  } else if (front) wing(out, q, -0.39, 15.21, 0.24, -2.47, 2.31);
  mantle(out, q, [
    [-3.23, 9.57, 0.06, 1.24], [-2.58, 10.76, 0.31, 4.52], [-1.56, 12.52, 0.45, 4.46],
    [-0.33, 12.88, 0.34, 3.31], [1.36, 12.5, 0.39, 4.39], [2.72, 11.68, 0.33, 4.84], [3.37, 10.27, 0.04, 1.32],
  ]);
  if (departure) {
    person(out, q, 0.12, 11.31, 0.84, 6.19, -0.69, 1.78, [-2.27, 16.12, -3.41, 16.02], [1.31, 16.37, 0.94, 18.08], false, true, true);
    out.stick(trim, q(-3.26, 16, 1.26), q(-5.11, 15.88, 1.27), 0.12, 0.17);
    out.stick(carving, q(-3.62, 15.68, 1.26), q(-3.67, 16.38, 1.27), 0.11);
    mantle(out, q, [
      [-1.87, 14.59, 1.28, 0.37], [-0.88, 14.56, 1.34, 0.91], [0.13, 14.01, 1.36, 1.43],
      [1.01, 13.7, 1.23, 1.97], [2.37, 13.93, 0.76, 2.37], [3.32, 13.41, 0.29, 2.31], [3.76, 12.31, 0.03, 0.62],
    ]);
    for (let j = 0; j < 8; j++) {
      spindle(out, q, [-0.78 + j * 0.12, 17.37, 0.91], [-0.43 + j * 0.24, 18.64 - 0.017 * j * j, 0.54], 0.17, 0.19, 0.95, 5);
    }
    head(out, q, 1.02, 11.83, 0.87, 0.43, -0.52, true);
    spindle(out, q, [0.51, 9.54, 0.51], [1.17, 11.72, 0.85], 0.64, 0.43);
    spindle(out, q, [-2.91, 8.04, 1.12], [-0.13, 9.71, 1.41], 0.13, 0.12);
  } else {
    const lift = front ? 0.36 : -0.24;
    person(out, q, 0.06, 11.14, 0.68, 6.57, leader, 0.84,
      peace ? [-1.31, 15.09, -1.94, 13.94] : [-1.4, 15.17, -2.38, 15.67 + lift],
      peace ? [1.55, 15.24, 2.34, 14.62] : [1.56, 15.62, 1.98, 17.21 + lift], true, !front);
    for (let j = 0; j < (peace ? 0 : 4); j++) {
      const u = 1.52 + j * 0.47;
      out.tube(carving, q(0.48, 11.63, 0.24), q(u, 17.56 - j * 0.33, 0.22), 0.11);
      spindle(out, q, [u - 0.13, 17.24 - j * 0.33, 0.22], [u + 0.15, 18.33 - j * 0.33, 0.22], 0.21, 0.19);
    }
    if (front) {
      out.tube(trim, q(-0.32, 16.97, 1.2), q(-3.4, 16.09, 1.19), 0.14);
      spindle(out, q, [-3.86, 15.95, 1.18], [-2.87, 16.23, 1.19], 0.35, 0.33, 0.96, 9, 0.28);
      for (let i = 0; i < 15; i++) {
        const t = pi * (i / 14 - 0.5);
        const u = 0.18 + 0.88 * Math.sin(t);
        const v = 12.49 + 0.61 * Math.cos(t);
        spindle(out, q, [u, v, 1.33], [u + 0.28 * Math.sin(t + 0.7), v + 0.37 * Math.cos(t + 0.7), 1.46], 0.13, 0.11, 0.97, 5);
      }
    } else if (peace) {
      spindle(out, q, [-2.57, 10.94, 0.42], [-1.67, 14.67, 0.67], 0.95, 0.48, 0.86, 10);
      spindle(out, q, [-1.61, 14.6, 0.74], [-3.46, 13.05, 1.12], 0.55, 0.38, 1, 10);
      for (let j = 0; j < 9; j++) {
        spindle(out, q, [-1.58 + j * 0.09, 14.57 - j * 0.22, 0.63], [-1.16 + j * 0.11, 13.58 - j * 0.26, 0.74], 0.19, 0.21, 0.8, 5);
      }
      boss(out, q, -2.32, 14.11, 0.115, 0.091, [[1, 1.07], [0, 1.18]], 8, recess);
      out.tube(trim, q(-3.17, 13.13, 1.36), q(-1.63, 13.97, 1.21), 0.09);
    } else {
      for (let j = 0; j < 11; j++) {
        const u = -2.11 - 0.65 * Math.sin(j * 0.39);
        spindle(out, q, [u, 11.9 + j * 0.52, 0.34], [u - 0.81, 13.06 + j * 0.51, 0.08], 0.28, 0.23, 0.92, 5);
      }
    }
  }
  person(out, q, -2.19, 6.47, 0.52, right ? 4.92 : 5.62, 0.39, 0.59, [-3.11, 9.44, -3.54, right ? 10.51 : 8.63], [-1.05, 10.13, -0.64, 11.33], !right, false);
  person(out, q, 2.01, 6.52, 0.61, front ? 5.64 : 6.1, -0.44, 0.73, [0.58, 10.58, 0.15, 12.13], [2.78, 10.13, 2.31, 9.47], true, right);
  person(out, q, -0.24, 6.41, 1.04, right ? 5.57 : 6.27, departure ? -0.69 : peace ? 0.68 : 0.37, right ? 1.33 : 0.84,
    [-1.72, 10.83, -2.32, departure ? 12.39 : 10.61], [0.92, 10.14, 1.59, right ? 11.33 : 10.84], !right && front, !right);
  mantle(out, q, [
    [-2.83, 7.37, 0.54, 1.36], [-2.14, 8.62, 0.9, 2.92], [-1.27, 9.23, 1.07, 2.31],
    [-0.37, 9.6, 1.46, 0.65], [0.46, 9.24, 1.35, 0.98], [1.54, 8.51, 1.02, 1.76], [2.91, 6.78, 0.33, 0.39],
  ]);
  if (departure) {
    boss(out, q, 2.41, 10.03, 0.9, 1.4, [[1, 0.57], [1, 1.17], [0.9, 1.26], [0.81, 1.2], [0.26, 1.51], [0, 1.58]], 22, carving);
    out.tube(carving, q(-1.98, 8.49, 0.96), q(-2.79, 15.58, 0.97), 0.088);
  } else if (peace) {
    person(out, q, -1.73, 6.42, 1.06, 3.14, 0.49, 0.74, [-2.41, 8.18, -2.64, 7.62], [-0.93, 8.79, -0.86, 9.33], false, false);
    for (let j = 0; j < 9; j++) {
      const u = 2.22 + 0.16 * j;
      out.tube(carving, q(2.18, 6.61, 0.94), q(u, 8.6 + j * 0.13, 0.92), 0.09);
      spindle(out, q, [u, 8.5 + j * 0.13, 0.92], [u + 0.14, 9.4 + j * 0.13, 0.91], 0.13, 0.12, 1, 5);
    }
  } else {
    person(out, q, 1.72, 6.43, 1.05, 3.35, -0.51, 1.08, [0.49, 8.8, 0.22, 9.47], [2.46, 8.48, 2.89, 7.78], true, false);
    for (let j = 0; j < 8; j++) {
      const v = 11.54 + 0.58 * j;
      spindle(out, q, [-1.82, v, 0.31], [-3.22 + 0.17 * j, v + 1.68, 0.08], 0.34, 0.32, 0.91);
    }
  }
}

function spandrel(out: Builder, p: Face, s: number): void {
  const edge = (i: number, outer: boolean) => {
    const t = pi * i / 40;
    const r = outer ? 8.94 / Math.max(Math.sin(t), Math.cos(t)) : 8.69;
    return p(s * r * Math.sin(t), 21.88 + r * Math.cos(t), 0.024);
  };
  for (let j = 0; j < 20; j++) {
    const a = s > 0 ? j : j + 1;
    const b = s > 0 ? j + 1 : j;
    out.quad(recess, edge(a, false), edge(b, false), edge(b, true), edge(a, true), 0.87);
  }
  block(out, p, trim, 8.94 * s, 0.135, 21.88, 30.94, 0, 0.17);
  block(out, p, trim, 4.49 * s, 8.98, 30.81, 30.95, 0, 0.18);
  for (let j = 0; j < 12; j++) {
    const t = j / 11;
    spindle(out, p, [(6.32 + 0.44 * t) * s, 29.48 - t * 0.81, 0.24],
      [(7.17 + 1.66 * t) * s, 30.71 - t * t * 2.01, 0.04], 0.22, 0.18, 1 - 0.14 * t, 6, 0.54);
    spindle(out, p, [5.92 * s, 29.58 + 0.31 * t, 0.21],
      [(2.31 + 2.74 * t) * s, 30.67 - 1.35 * t, 0.05], 0.14, 0.13, 0.92, 5);
  }
  spindle(out, p, [7.99 * s, 27.28, 0.12], [5.89 * s, 30.13, 0.24], 0.68, 0.4, 1, 10);
  head(out, p, 5.94 * s, 30.09, 0.36, 0.41, -0.3 * s, false);
  spindle(out, p, [6.41 * s, 29.37, 0.44], [4.82 * s, 29.66, 0.41], 0.24, 0.21);
  spindle(out, p, [5.04 * s, 29.58, 0.42], [3.36 * s, 30.39, 0.24], 0.19, 0.18);
  spindle(out, p, [6.14 * s, 29.6, 0.28], [7.72 * s, 29.95, 0.46], 0.23, 0.24);
  spindle(out, p, [7.53 * s, 30.04, 0.41], [8.19 * s, 28.81, 0.37], 0.19, 0.17);
  for (let j = 0; j < 5; j++) {
    spindle(out, p, [(6.27 + 0.22 * j) * s, 29.41 - 0.21 * j, 0.46],
      [(7.72 + 0.15 * j) * s, 28.82 - j * 0.51, 0.28], 0.21, 0.19, 1, 6);
  }
  for (let j = 0; j < 7; j++) {
    const x = 7.16 + 0.23 * j;
    spindle(out, p, [x * s, 28.89 - 0.09 * j, 0.31], [(8.77 - j * 0.04) * s, 24.78 + j * 0.48, 0.04], 0.32, 0.27, 0.92 + 0.07 * (j % 2));
  }
}

// The long procession and the six battle scenes are cut in low relief.
function procession(out: Builder, p: Face, x: number, y: number, w: number, h: number, count: number, seed: number, z: number): void {
  const step = w / count;
  for (let j = 0; j < count; j++) {
    const t = j * 4.37 + seed;
    const u = x - w / 2 + (j + 0.5) * step;
    const scale = h * (0.82 + 0.143 * Math.cos(t));
    const lean = (h > 3 ? 0.49 : 0.32) * Math.sin(t);
    const part = (a: number, b: number, c: number, d: number, r: number, relief: number, shade: number, n = 5) => {
      const dx = (c - a) * step;
      const dy = (d - b) * scale;
      const k = r * step / Math.hypot(dx, dy);
      const point = (i: number) => {
        const angle = i * 2 * pi / n;
        const f = 0.5 + 0.5 * Math.sin(angle);
        return p(u + a * step + dx * f + dy * k * Math.cos(angle), y + b * scale + dy * f - dx * k * Math.cos(angle), z);
      };
      const peak = p(u + (a + c) * step / 2, y + (b + d) * scale / 2, z + relief);
      for (let i = 0; i < n; i++) out.tri(carving, point(i), point(i + 1), peak, shade);
    };
    const arm = 0.61 + 0.31 * Math.sin(t + 1);
    const rank = h / scale;
    part(0.52, 0.17, 0.46 - lean, 0.81 * rank, 0.44, 0.14, 0.72);
    part(0.46 - lean, 0.7 * rank, 0.52 - lean, 0.94 * rank, 0.21, 0.16, 0.87, 6);
    part(0.52 - lean, 0.66 * rank, 0.92, 0.93 * rank, 0.117, 0.15, 0.82);
    part(-0.36 - lean, 0, 0.07, 0.51, 0.18, 0.17, 0.91);
    part(0.27 + lean, 0, -0.04, 0.49, 0.16, 0.15, 0.81);
    part(-lean, 0.26, lean, 0.66, 0.39, 0.24, 0.94, 7);
    part(0, 0.43, lean, 0.87, 0.34, 0.29, 1, 7);
    part(lean, 0.77, lean - 0.07, 1, 0.196, 0.25, 1, 7);
    part(lean - 0.07, 0.78, -0.79, arm, 0.133, 0.27, 0.96);
    part(lean + 0.05, 0.75, 0.78, 0.46 - 0.23 * Math.cos(t), 0.14, 0.25, 0.98);
    if (j % 3 === 1) part(-0.42, 0.52, -0.79, 1.01 * rank, 0.053, 0.24, 1);
    if (h > 3) {
      part(-0.57, 0.06, 0.53, 0.24, 0.23, 0.32, 0.92, 7);
      part(lean - 0.36, 0.81, lean + 0.27, 0.91, 0.11, 0.32, 0.96);
      part(lean, 0.72, lean + 0.74, 0.91, 0.2, 0.21, 0.87);
      for (let i = 0; i < 4; i++) part(-0.32 + 0.17 * i, 0.27, lean + 0.034 * i, 0.64, 0.057, 0.31, 0.98);
      if (j % 3 === 0) part(0.33, 0.27, 0.48, 0.71, 0.24, 0.34, 0.96, 10);
      if (j % 8 === (seed > 0 ? 3 : 5)) {
        const dir = seed > 0 ? 1 : -1;
        part(-1.52, 0.37, 1.29, 0.44, 0.61, 0.57, 0.94, 10);
        part(0.71 * dir, 0.35, 1.36 * dir, 0.87, 0.43, 0.55, 1, 8);
        part(1.17 * dir, 0.83, 1.94 * dir, 0.64, 0.25, 0.49, 0.94, 7);
        for (const k of signs) {
          part(k * 0.91, 0.39, k * 1.34, 0.19, 0.18, 0.46, 1);
          part(k * 1.34, 0.22, k * 1.04, 0.01, 0.1, 0.4, 0.93);
        }
      }
    }
  }
}

function battle(out: Builder, p: Face, x: number, w: number, full: boolean, seed: number): void {
  const y = 26.28;
  if (!full) {
    panel(out, p, recess, x, w, y - 2.57, 5.14, 0.04);
    panel(out, p, carving, x, w - 1.1, y - 1.96, 3.92, 0.08, 0.88);
    return;
  }
  frame(out, p, x, y, w, 5.91, 0.21, 0.32, trim);
  frame(out, p, x, y, w - 0.42, 5.49, 0.23, 0.115, recess, 0.72);
  frame(out, p, x, y, w - 0.88, 5.03, 0.36, 0.245, stone);
  frame(out, p, x, y, w - 1.6, 4.31, 0.12, 0.37, trim);
  panel(out, p, joint, x, w - 1.84, y - 2.035, 4.07, 0.024, 0.77);
  procession(out, p, x, y - 1.94, w - 2.18, 3.87, Math.round((w - 2) / 1.14), seed, 0.023);
}

function impost(out: Builder, p: Face, x: number, w: number, y: number, scale: number): void {
  let base = y - 2.06 * scale;
  for (const [h, d, m, shade] of [
    [-1.91, 0.14, trim, 1], [-1.13, 0.09, recess, 0.9], [-1, 0.2, trim, 1],
    [-0.84, 0.26, carving, 0.93], [-0.71, 0.34, recess, 0.83],
    [-0.37, 0.55, trim, 1], [-0.24, 0.61, trim, 1], [0, 0.32, carving, 0.91],
  ] as const) {
    block(out, p, m, x, w + d * scale * 2, base, y + h * scale, -0.016, d * scale, shade);
    base = y + h * scale;
  }
  const count = Math.round(w / (0.89 * scale));
  const pitch = w / count;
  for (let i = 0; i < count; i++) {
    const u = x + (i - count / 2) * pitch;
    for (const [a, b, c, d] of [
      [0, 0, 0.86, 0.14], [0.72, 0.14, 0.14, 0.56], [0.29, 0.56, 0.43, 0.14],
      [0.29, 0.28, 0.14, 0.28], [0.43, 0.28, 0.17, 0.14], [0, 0.14, 0.14, 0.7], [0, 0.84, 1, 0.14],
    ] as const) panel(out, p, stone, u + (a + c / 2) * pitch, c * pitch, y + (-1.87 + b * 0.72) * scale, d * 0.72 * scale, 0.103 * scale);
  }
}

function piers(out: Builder, full: boolean, s: number): void {
  const p = face(0, s, depth);
  const flank = face(s, 0, width);
  const inside = face(-s, 0, -great);
  const w = width - great;
  const length = depth - small;
  const mid = (depth + small) / 2;
  const outer = face(0, s, depth + 0.16);
  const field = width - 8.92;
  for (const k of signs) {
    const x = k * pier;
    const inner = face(0, -s, -small);
    courses(out, p, x, w, -length, 0, 0, full ? [
      [0.21, 0.71, recess], [0.47, 0.58, stone], [0.76, 0.46, stone], [1.7, 0.34, carving],
      [1.83, 0.39, trim], [2.11, 0.27, stone], [2.31, 0.21, recess], [2.5, 0.15, trim],
    ] : [[0.71, 0.58, recess], [2.5, 0.26, stone]]);
    block(out, p, stone, x, w, 2.5, 14.46, -length, 0, full ? 0.81 : 1);
    block(out, p, stone, x, 6.14, 0, 6.13, -0.22, 1.38, 0.95);
    if (full) {
      // The broad face steps back along the jamb of the great arch.
      const center = k * (width - field / 2);
      block(out, p, stone, center, field, 2.5, 19.82, -0.01, 0.16, 0.84);
      ashlar(out, outer, center, field, 2.5, 19.82, 30);
      ashlar(out, p, k * (great + 8.92) / 2, 8.92 - great, 2.5, 19.82, 30);
      ashlar(out, flank, k * mid, length, 2.5, 14.46, 21);
      ashlar(out, inside, k * mid, length, 2.5, 14.46, 21, 0.87);
      ashlar(out, inner, -x, w, 2.5, 14.46, 21, 0.8);
      const plinth = face(0, s, depth + 1.38);
      ashlar(out, plinth, x, 6.14, 2.5, 5.71, 6);
      courses(out, p, x, 6.14, -0.06, 1.38, 0, [
        [0.21, 0.54, recess], [0.47, 0.41, stone], [0.74, 0.34, trim], [1.73, 0.21, stone],
        [1.93, 0.26, trim], [2.17, 0.19, carving], [2.5, 0.1, stone],
      ]);
      courses(out, p, x, w, -length, 0.16, 5.61, [[5.74, 0.09, recess], [5.88, 0.19, stone], [6.02, 0.24, trim]]);
      courses(out, p, x, 6.14, -0.09, 1.38, 5.61, [
        [5.78, 0.16, carving], [6, 0.32, trim], [6.13, 0.2, recess], [6.28, 0.12, stone], [6.5, 0.04, trim],
      ]);
      for (let i = -2; i <= 2; i++) {
        const u = -x + i * 2.06;
        frame(out, inner, u, 7.32, 2.01, 7.42, 0.105, 0.12, carving, 0.9);
        panel(out, inner, stone, u, 1.8, 3.715, 7.21, 0.029, 0.69);
      }
      frame(out, inner, -x, 12.13, 10.59, 1.94, 0.16, 0.17, carving);
      panel(out, inner, recess, -x, 10.27, 11.32, 1.62, 0.023, 0.76);
      procession(out, inner, -x, 11.38, 9.93, 1.48, 10, x, 0.022);
      impost(out, inner, -x, w - 0.5, 14.46, 0.62);
      frame(out, inside, k * mid, 11.39, 4.72, 15.27, 0.11, 0.093, stone, 0.91);
      for (let j = 0; j < 3; j++) {
        panel(out, inside, stone, k * mid, 4.43, 4.08 + j * 4.92, 4.36, 0.026, 0.79);
        const v = 4.02 + j * 4.92;
        boss(out, inside, k * mid, v, 0.48, 0.39, [[1, 0.024], [0.79, 0.12], [0, 0.06]], 12, carving);
        for (const dir of signs) {
          for (let a = 0; a < 5; a++) {
            const t = a * 0.58 - 1.22;
            const u = k * mid + dir * 0.41 * Math.cos(t);
            spindle(out, inside, [u, v + 0.38 * Math.sin(t), 0.084],
              [u + dir * 0.23, v + 0.38 * Math.sin(t) + 0.22, 0.06], 0.085, 0.073, 0.95, 4);
          }
        }
      }
      impost(out, outer, x, w, 21.88, 1);
      for (const wall of [inside, flank]) impost(out, wall, k * (small + 0.64), 1.28, 14.46, 0.63);
    } else {
      block(out, p, trim, x, 6.63, 5.73, 6.38, -0.11, 1.67);
      block(out, p, trim, x, w + 0.83, 20.67, 21.88, -0.23, 0.54);
    }
    group(out, full ? outer : p, x, s > 0, full);
    battle(out, full ? face(0, s, depth + 0.05) : p, x + k * 0.68, 10.63, full, x + s);
    if (full) spandrel(out, p, k);
  }
  const side = face(s, 0, pier);
  for (const k of signs) {
    block(out, side, stone, k * mid, length, 14.46, 21.88, -w / 2, w / 2, full ? 0.83 : 1);
    if (full) {
      ashlar(out, flank, k * mid, length, 14.46, 21.88, 13);
      ashlar(out, inside, k * mid, length, 14.46, 21.88, 13, 0.87);
    }
  }
  block(out, side, stone, 0, depth * 2, 21.88, 31, -w / 2, w / 2, full ? 0.84 : 1);
  if (full) {
    for (const k of signs) {
      block(out, p, stone, k * (width + 8.92) / 2, width - 8.92, 21.88, 31, 0, 0.05, 0.96);
      ashlar(out, face(0, s, depth + 0.05), k * (width + 8.92) / 2, width - 8.92, 21.88, 31, 16);
    }
    ashlar(out, flank, 0, depth * 2, 21.88, 31, 16);
    impost(out, flank, 0, depth * 2, 21.88, 1);
    impost(out, inside, 0, depth * 2 - 0.36, 21.88, 0.84);
  } else block(out, flank, trim, 0, depth * 2 + 0.48, 20.67, 21.88, -0.02, 0.54);
  battle(out, flank, 0, 19.61, full, s * 7);
}

function attic(out: Builder, p: Face, span: number, n: number, full: boolean): void {
  const pitch = (span - 1.36) / n;
  const y = 42.69;
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5 - n / 2) * pitch;
    if (!full) {
      boss(out, p, x, y, 0.98, 0.98, [[1, 0.035], [0, 0.26]], 7, recess);
      continue;
    }
    panel(out, p, stone, x, pitch - 0.72, y - 1.79, 3.58, 0.012, 0.92);
    frame(out, p, x, y, pitch - 0.69, 3.66, 0.107, 0.096, trim);
    boss(out, p, x, y, 0.96, 0.96, [
      [1.04, 0], [1.04, 0.11], [0.96, 0.2], [0.86, 0.23], [0.79, 0.14],
      [0.71, 0.27], [0.43, 0.37], [0.13, 0.39], [0, 0.44],
    ], 20, carving);
    for (let j = 0; j < 12; j++) {
      const t = j * pi / 6;
      const stud = (a: number, r: number, z: number) => p(x + r * Math.cos(a), y + r * Math.sin(a), z);
      const tip = stud(t, 0.87, 0.278);
      out.tri(trim, stud(t - 0.063, 0.86, 0.21), stud(t, 0.92, 0.2), tip);
      out.tri(trim, stud(t, 0.92, 0.2), stud(t + 0.063, 0.86, 0.21), tip);
      out.tri(carving, stud(t + 0.063, 0.86, 0.21), stud(t - 0.063, 0.86, 0.21), tip);
    }
  }
  if (!full) return;
  for (let i = 0; i <= n; i++) {
    const x = (i - n / 2) * pitch;
    block(out, p, trim, x, 0.77, 40.61, 44.79, 0, 0.18);
    block(out, p, recess, x, 0.36, 41.13, 44.34, 0.17, 0.21, 0.71);
    for (const k of signs) {
      block(out, p, carving, x + k * 0.218, 0.098, 41.02, 44.38, 0.18, 0.32);
      const base = y + k * 1.77;
      block(out, p, trim, x, 0.94, base - 0.17, base + 0.17, -0.04, 0.36);
    }
    boss(out, p, x, 44.07, 0.215, 0.22, [[1, 0.2], [0, 0.41]], 10, trim);
  }
  procession(out, p, 0, 32.16, span - 0.18, 1.86, n * 6, span, 0.028);
  for (let i = 0; i < n * 4; i++) {
    const u = ((i + 0.5) / (n * 4) - 0.5) * span;
    block(out, p, stone, u, 0.55, 34.27, 35.28, 0, 1.19, 0.9);
    block(out, p, trim, u, 0.73, 35.03, 35.28, 0.14, 1.29);
    block(out, p, carving, u, 0.44, 34.16, 34.54, 0, 0.68, 0.87);
  }
  const origin = p(0, 0, 0);
  const normal = p(0, 0, 1);
  const facing: Vec3 = [normal[0] - origin[0], 0, normal[2] - origin[2]];
  for (let i = 0; i < n * 11; i++) {
    const u = ((i + 0.5) / (n * 11) - 0.5) * span;
    out.rib(trim, p(u, 35.97, 1.43), p(u, 36.26, 1.43), 0.21, 0.14, facing);
    out.rib(carving, p(u, 45.43, 0.12), p(u, 45.78, 0.12), 0.19, 0.2, facing);
  }
  for (let i = 0; i < n * 5; i++) {
    const u = ((i + 0.5) / (n * 5) - 0.5) * (span - 1.18);
    const wide = i % 5 === 2;
    block(out, p, stone, u, wide ? 0.7 : 0.32, 47.66, 48.78, -0.94, -0.38);
    block(out, p, trim, u, wide ? 0.81 : 0.51, 48.57, 48.79, -1, -0.32);
    block(out, p, carving, u, wide ? 0.8 : 0.54, 47.71, 47.93, -1, -0.32);
    if (wide) {
      block(out, p, carving, u, 0.81, 48.93, 49.19, -1.04, -0.28);
      spindle(out, p, [u, 49.03, -0.64], [u, height, -0.64], 0.32, 0.3, 0.94, 8);
    }
  }
}

function crown(out: Builder, full: boolean): void {
  const p = face(0, 1, 0);
  courses(out, p, 0, width * 2, -depth, depth, 31, full ? [
    [31.34, 0.1, stone], [31.66, 0.18, trim], [31.81, 0.28, recess], [32.04, 0.39, trim],
    [32.15, 0.14, joint], [34.04, 0.03, recess, 0.79], [34.21, 0.32, trim],
    [34.42, 0.51, carving], [35.25, 0.59, recess, 0.82], [35.38, 1.36, recess],
    [35.86, 1.48, trim], [35.97, 1.55, stone], [36.26, 1.43, recess],
    [36.38, 1.61, trim], [36.87, 1.52, stone], [37.07, 1.68, trim], [37.24, 1.74, carving],
    [37.49, 0.25, recess], [37.84, 0.17, trim], [39.09, 0, stone], [39.25, 0.07, carving],
    [40.46, 0, stone], [40.63, 0.09, trim], [44.78, 0, stone, 0.97], [44.99, 0.11, trim],
    [45.43, 0.05, stone], [45.78, 0.12, recess], [46, 0.41, carving],
    [46.43, 0.64, trim], [46.61, 0.72, stone], [46.83, 0.83, trim], [47.11, -0.24, terrace],
  ] : [
    [32, 0.28, trim], [34.23, 0, recess], [35.29, 0.65, carving], [37.24, 1.74, trim],
    [45.59, 0, stone], [46.83, 0.83, trim], [height, -0.37, carving],
  ]);
  for (const s of signs) {
    const front = face(0, s, depth);
    const side = face(s, 0, width);
    attic(out, front, width * 2, 10, full);
    attic(out, side, depth * 2, 5, full);
    if (!full) continue;
    for (const [wall, span] of [[front, width * 2 - 0.56], [side, depth * 2 - 2.08]] as const) {
      block(out, wall, stone, 0, span, 47.11, 47.55, -1.04, -0.28);
      block(out, wall, trim, 0, span, 47.55, 47.72, -1.1, -0.22);
      block(out, wall, trim, 0, span, 48.77, 49.03, -1.04, -0.28);
    }
    for (const k of signs) block(out, front, carving, k * (width - 0.66), 0.76, 47.71, 48.78, -1.04, -0.28);
  }
  if (!full) return;
  for (let i = -10; i <= 10; i++) {
    for (let j = -5; j <= 5; j++) {
      out.pane(stone, [i * 2.02 - 1, 47.12, j * 1.8 + 0.89], [2, 0, 0], [0, 0, -1.78], 0.85 + 0.024 * Math.sin(i * 8 + j));
    }
  }
  const roof: Face = (x, z, h) => [x, 47.11 + h, -z];
  boss(out, roof, 0, 0, 7.39, 3.28, [
    [1, 0], [1, 0.26], [0.95, 0.32], [0.95, 1.31], [0.97, 1.4],
    [0.96, 1.51], [0.87, 1.58], [0.74, 1.74], [0.46, 1.89], [0, 1.96],
  ], 48, terrace);
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  for (const s of signs) {
    piers(out, full, s);
    vault(out, full, false, s);
  }
  vault(out, full, true, 0);
  crown(out, full);
  return out.done();
}

export const arcDeTriomphe: Landmark = {
  id: "arc-de-triomphe",
  name: { en: "Arc de Triomphe", ja: "凱旋門" },
  place: { en: "Paris, France", ja: "フランス・パリ" },
  year: 1836,
  height,
  heights: { architectural: height },
  heightSource: { en: "English Wikipedia: 49.54 m", ja: "ウィキペディア英語版：49.54m" },
  at: { lon: 2.295, lat: 48.8738 },
  turn: 116,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Cedric.chan (CC BY-SA 3.0), Siren-Com (CC BY-SA 3.0), Boaz Meiri (CC BY-SA 3.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのCedric.chan（CC BY-SA 3.0）、Siren-Com（CC BY-SA 3.0）、Boaz Meiri（CC BY-SA 3.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "I followed the arches, groups of figures, rows of shields and flowers in the vaulted ceilings in the photographs.",
      ja: "写真を見ながら、アーチ、人物の像、並んだ盾、天井の花の形をなぞりました。",
    },
  },
  tags: ["monument", "arch", "paris", "france"],
  status: "real",
  setting: { surroundings: "plaza", light: "flood", lamp: "#ffc878" },
  build,
};
