import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

const concrete = "harbourCentrePrecast";
const joint = "harbourCentreJoint";
const bronze = "harbourCentreBronze";
const glass = "harbourCentreGlass";
const blind = "harbourCentreBlind";
const lift = "harbourCentreLift";
const sky = "harbourCentreMirror";
const deck = "harbourCentreDeck";
const ivory = "harbourCentreIvory";
const metal = "harbourCentreSilver";
const roof = "harbourCentreRoof";
const base = "harbourCentreBase";
const brick = "harbourCentreBrick";
const red = "harbourCentreRed";
const axis = -16.8;
const height = 177.1;
const tau = 2 * Math.PI;
const sides = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const;

type Face = (x: number, y: number, d: number) => Vec3;
type Pair = readonly [number, number];

function face(x: number, z: number, nx: number, nz: number): Face {
  return (u, y, d) => [x + nz * u + nx * d, y, z - nx * u + nz * d];
}

function panel(out: Builder, p: Face, m: MaterialName, x: number, y: number, w: number, h: number, d: number, shade = 1): void {
  const a = p(x - w / 2, y, d);
  const b = p(x + w / 2, y, d);
  out.pane(m, a, [b[0] - a[0], 0, b[2] - a[2]], [0, h, 0], shade);
}

function block(out: Builder, p: Face, m: MaterialName, x: number, y: number, w: number, h: number, d: number, depth: number, shade = 1): void {
  const a = p(x - w / 2, y, d);
  const b = p(x + w / 2, y, d);
  const c = p(x - w / 2, y, d + depth);
  out.block(m, a, [b[0] - a[0], 0, b[2] - a[2]], [0, h, 0], [c[0] - a[0], 0, c[2] - a[2]], shade);
}

function store(out: Builder, full: boolean): void {
  out.box(brick, [-43.5, 0, -27], [20.5, 21, -18.5]);
  out.box(brick, [-43.5, 0, -18.5], [-29.5, 21, 19], 1, "-z");
  out.box(base, [-29.5, 0, -18.5], [20.5, 21.1, 26.5], 1, "-z");
  out.box(roof, [-43.5, 21, -27], [20.5, 21.12, -18.5]);
  out.box(roof, [-43.5, 21, -18.5], [-29.5, 21.12, 19]);
  for (const [p, span, count] of [
    [face(-11.5, -27, 0, -1), 64, 16],
    [face(-43.5, -4, -1, 0), 46, 12],
    [face(-36.5, 19, 0, 1), 14, 4],
    [face(20.5, -22.75, 1, 0), 8.5, 2],
  ] as const) {
    const bay = span / count;
    for (let i = 0; i < count; i++) {
      const x = (i + 0.5 - count / 2) * bay;
      const w = bay - 0.94;
      panel(out, p, lift, x, 0.15, bay - 0.6, 4.35, 0.03);
      if (full) {
        block(out, p, concrete, x - bay / 2 + 0.32, 0, 0.64, 5, 0, 0.38);
        block(out, p, brick, x - bay / 2 + 0.3, 5, 0.6, 14.9, 0, 0.23);
        block(out, p, concrete, x - bay / 2 + 0.3, 19.35, 0.85, 0.54, 0, 0.35);
        for (const s of [-1, 1]) block(out, p, bronze, x + s * 0.7, 0.14, 0.1, 4.37, 0, 0.11);
        block(out, p, bronze, x, 3.2, bay - 0.6, 0.13, 0, 0.12);
      }
      for (let j = 0; j < 4; j++) {
        const y = 5.6 + j * 3.55;
        panel(out, p, glass, x, y, w, 2.53, 0.035, 0.85 + 0.07 * ((i + j) % 3));
        if (!full) continue;
        for (const s of [-1, 1]) {
          block(out, p, concrete, x + s * (w / 2 + 0.055), y, 0.11, 2.58, 0, 0.17);
          block(out, p, bronze, x + s * w / 6, y, 0.064, 2.53, 0, 0.1);
        }
        block(out, p, bronze, x, y + 1.88, w, 0.08, 0, 0.1);
        block(out, p, concrete, x, y - 0.17, w + 0.36, 0.19, 0, 0.3);
        block(out, p, concrete, x, y + 2.53, w + 0.24, 0.21, 0, 0.18, 0.87);
      }
    }
    for (const [y, h, d] of [[4.48, 0.51, 0.49], [19.82, 0.44, 0.49], [20.94, 0.3, 0.37]] as const) {
      block(out, p, concrete, 0, y, span, h, -0.1, d + 0.1);
    }
    if (full) {
      block(out, p, bronze, 0, 4.37, span, 0.14, 0, 1.85);
      block(out, p, concrete, 0, 20.28, span, 0.14, 0, 0.62);
    }
  }

  // The sloping bank of roof lights above Cordova Street.
  out.box(base, [-29.5, 21.1, -18.5], [20.5, 26.1, 21.8]);
  out.quad(base, [-29.5, 21.1, 26.5], [20.5, 21.1, 26.5], [20.5, 26.1, 21.8], [-29.5, 26.1, 21.8]);
  out.tri(base, [20.5, 21.1, 26.5], [20.5, 21.1, 21.8], [20.5, 26.1, 21.8]);
  out.tri(base, [-29.5, 21.1, 21.8], [-29.5, 21.1, 26.5], [-29.5, 26.1, 21.8]);
  out.box(concrete, [-18.4, 26.1, -18.4], [18.4, 28.2, 18.4], 0.78);
  for (const [p, span, count] of [
    [face(-4.5, 26.5, 0, 1), 50, 20],
    [face(20.5, 4, 1, 0), 45, 18],
    [face(-29.5, 22.75, -1, 0), 7.5, 3],
  ] as const) {
    for (let j = 0; j < 5; j++) {
      const y = j === 0 ? 0.2 : 5.4 + (j - 1) * 4;
      const h = j === 0 ? 4.2 : 2.75;
      if (!full) {
        panel(out, p, glass, 0, y, span - 1.5, h, 0.05);
        continue;
      }
      for (let i = 0; i < count; i++) {
        const x = (i + 0.5 - count / 2) * 2.5;
        panel(out, p, j === 0 ? lift : glass, x, y, 1.84, h, 0.04);
        block(out, p, base, x - 1.25 + 0.28, y - 0.2, 0.56, h + 0.48, 0, 0.4);
        block(out, p, bronze, x, y, 0.08, h, 0, 0.12);
        block(out, p, concrete, x, y - 0.15, 1.96, 0.15, 0, 0.3, 0.78);
      }
    }
    if (full) {
      block(out, p, bronze, 0, 4.35, span, 0.24, 0, 1.6);
      block(out, p, base, 0, 20.76, span, 0.34, 0, 0.38);
    }
  }
  for (let i = 0; i < 17; i++) {
    const x = -26.1 + 2.38 * i;
    out.pane(sky, [x, 21.5, 26.18], [1.97, 0, 0], [0, 3.9, -3.666], 0.89);
    if (!full) continue;
    for (let k = 0; k <= 4; k++) {
      const u = x + k * 1.97 / 4;
      out.stick(bronze, [u, 21.46, 26.23], [u, 25.44, 22.49], 0.072, 0.14, [1, 0, 0]);
    }
    for (const t of [0, 0.5, 1]) {
      const y = 21.5 + t * 3.9;
      const z = 26.2 - t * 3.666;
      out.stick(bronze, [x, y, z], [x + 1.97, y, z], 0.12);
    }
  }
}

// Each precast panel has a bevel, a deep reveal and a pair of bronze-framed lights.
function windowBay(out: Builder, p: Face, x: number, y: number, seed: number): void {
  const rectangle = (w: number, h: number, d: number) => [
    p(x - w, y - h, d), p(x + w, y - h, d), p(x + w, y + h, d), p(x - w, y + h, d),
  ];
  const shapes = [rectangle(2.164, 1.872, 0.36), rectangle(1.57, 1.28, 0.36),
    rectangle(1.51, 1.22, 0.29), rectangle(1.51, 1.22, 0.025), rectangle(1.43, 1.14, 0.025)];
  const tone = 0.96 + 0.032 * Math.sin(seed * 13);
  for (let j = 0; j < 4; j++) {
    const a = shapes[j]!;
    const b = shapes[j + 1]!;
    for (let i = 0; i < 4; i++) {
      const k = (i + 1) % 4;
      const shade = j === 0 ? tone : j === 1 ? 0.86 : i === 0 ? 0.78 : i === 2 ? 0.34 : 0.54;
      out.quad(j === 3 ? bronze : concrete, a[i]!, a[k]!, b[k]!, b[i]!, shade);
    }
  }
  for (const s of [-1, 1]) {
    const u = x + s * 0.715;
    const n = (seed * 71 + 17 * s + 43) % 101;
    panel(out, p, glass, u, y - 1.14, 1.43, 2.28, 0.024, 0.72 + n * 0.0034);
    if (n < 31) {
      const drop = 0.35 + (n % 9) * 0.23;
      panel(out, p, blind, u, y + 1.14 - drop, 1.41, drop, 0.031, 0.52 + 0.012 * n);
      panel(out, p, bronze, u, y + 1.11 - drop, 1.41, 0.035, 0.035);
    } else if (n > 89) {
      for (let i = 0; i < 3; i++) panel(out, p, ivory, u, y + 0.4 + 0.19 * i, 0.82, 0.045, 0.032, 0.6);
    }
  }
  block(out, p, bronze, x, y - 1.15, 0.074, 2.3, 0.015, 0.09);
  block(out, p, metal, x, y - 1.24, 3.05, 0.052, 0.025, 0.35, 0.76);
}

function offices(out: Builder, full: boolean): void {
  out.box(full ? joint : concrete, [-17.79, 28.2, -17.79], [17.79, 112.9, 17.79]);
  for (const [nx, nz] of sides) {
    const p = face(17.79 * nx, 17.79 * nz, nx, nz);
    for (let i = 0; i < 8; i++) {
      if (nz === -1 && (i === 3 || i === 4)) continue;
      const x = (i - 3.5) * 4.38;
      for (let j = 0; j < 21; j++) {
        const y = 30.1 + 3.8 * j;
        if (full) windowBay(out, p, x, y, 8 * j + i + 251 * (nx + 2 * nz + 2));
        else panel(out, p, glass, x, y - 1.18, 3.06, 2.36, 0.03);
      }
      if (!full) continue;
      for (const s of [-1, 1]) {
        block(out, p, concrete, x + s * 1.095, 108.03, 2.15, 3.94, 0, 0.36, 0.94);
        block(out, p, concrete, x + s * 1.095, 112.02, 2.15, 0.85, 0, 0.36);
      }
    }
    if (!full) continue;
    block(out, p, concrete, 0, 112.87, 36.32, 0.13, -0.18, 0.57);
    block(out, p, concrete, 0, 28.12, 36.34, 0.12, -0.1, 0.52);
    for (let j = 0; j < 22; j++) {
      const y = 28.2 + j * 3.8;
      block(out, p, concrete, 17.84, y + 0.02, 0.62, j === 21 ? 4.85 : 3.76, -0.26, 0.62);
    }
    for (const s of [-1, 1]) {
      block(out, p, concrete, s * 17.49, 28.2, 0.07, 84.7, 0, 0.35);
    }
  }
  out.box(roof, [-17.62, 112.9, -17.62], [17.62, 112.94, 17.62]);
  if (!full) return;
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = s * 11.5;
      const z = 0.5 + 4.5 * i;
      out.box(metal, [x - 2.5, 112.94, z - 1.9], [x + 2.5, 114.22, z + 1.9], 0.8);
      for (const k of [-1, 1]) {
        const u = x + k * 1.16;
        out.turned(bronze, [[1.01, 114.22], [1.01, 114.36], [0.02, 114.36]], u, z, 20);
        for (let j = -4; j <= 4; j++) {
          const r = Math.sqrt(1 - j * j * 0.04);
          out.stick(metal, [u - r, 114.38, z + j * 0.2], [u + r, 114.38, z + j * 0.2], 0.045);
        }
      }
    }
    out.box(metal, [s * 6 - 0.42, 112.94, -12], [s * 6 + 0.42, 113.65, 10], 0.76);
    out.box(metal, [s * 8.5 - 2.5, 112.94, 9], [s * 8.5 + 2.5, 113.65, 10], 0.76);
  }
}

function elevators(out: Builder, full: boolean): void {
  const p = face(0, -23.7, 0, -1);
  block(out, p, concrete, 0, 21.12, 8.82, 100.7, -6.2, 6.2, 0.93);
  block(out, p, bronze, 0, 21.12, 6.68, 100.7, 0, 0.12);
  for (const s of [-1, 1]) {
    const x = s * 1.65;
    panel(out, p, glass, x, 21.15, 2.96, 100.64, 0.14, 0.74);
    block(out, p, concrete, s * 3.64, 21.12, 0.68, 100.7, 0, 0.72);
    if (full) {
      for (let i = 0; i < 27; i++) {
        const y = 21.2 + i * 3.8;
        block(out, p, bronze, x, y, 3.02, 0.07, 0.1, 0.13);
        for (const u of [-0.66, 0.66]) panel(out, p, bronze, x + u, y, 0.045, Math.min(3.8, 121.8 - y), 0.16);
        const side = face(-s * 4.41, -20.9, -s, 0);
        panel(out, side, joint, 0, y, 5.6, 0.044, 0.015);
      }
      for (const k of [-1, 1]) {
        block(out, p, metal, x + k * 1.42, 21.12, 0.095, 100.7, 0.12, 0.85);
        block(out, p, bronze, x + k * 1.18, 21.12, 0.058, 100.7, 0.12, 0.16);
      }
    }
    const y = s > 0 ? 100.4 : 39.6;
    const back = full ? 0.28 : 0.12;
    block(out, p, lift, x, y, 2.75, 3.62, back, 1.83 - back);
    if (!full) continue;
    for (const h of [0, 0.44, 2.79, 3.45]) block(out, p, bronze, x, y + h, 2.81, 0.17, 0.24, 1.67);
    for (let i = -1; i <= 1; i++) {
      panel(out, p, i === 1 ? sky : lift, x + i * 0.89, y + 0.62, 0.85, 2.16, 1.86, 0.89);
      block(out, p, metal, x + i * 0.89 - 0.43, y + 0.6, 0.052, 2.19, 1.82, 0.08);
    }
    block(out, p, metal, x, y + 1.36, 2.77, 0.074, 1.82, 0.1);
  }
  block(out, p, concrete, 0, 21.12, 0.42, 100.7, 0, 0.78);
  block(out, p, metal, 0, 21.12, 0.15, 100.7, 0.78, 0.13);
}

function supports(out: Builder, full: boolean): void {
  out.box(concrete, [-5.6, 112.9, axis - 5.6], [5.6, 126.25, axis + 5.6], 0.82);
  for (const [nx, nz] of sides) {
    const p = face(0, axis, nx, nz);
    if (nz !== -1) {
      block(out, p, concrete, 0, 112.9, 7.4, 9.2, 5.5, 1.47, 0.91);
      if (full) {
        for (const y of [114.9, 117.2, 119.5, 121.8]) panel(out, p, joint, 0, y, 7.4, 0.05, 6.99);
        for (const s of [-1, 1]) {
          block(out, p, metal, s * 3.35, 113, 0.18, 7.4, 6.95, 0.34);
          for (let i = 0; i < 7; i++) panel(out, p, bronze, s * 2.36, 119.7 + 0.12 * i, 1.1, 0.077, 7);
        }
      }
    }
    // Four broad haunches spread out below the circular soffit.
    const a = p(-5.6, 120.2, 5.6);
    const b = p(5.6, 120.2, 5.6);
    const c = p(5.6, 126.2, 13.05);
    const d = p(-5.6, 126.2, 13.05);
    out.quad(concrete, a, b, c, d, 0.8);
    out.tri(concrete, b, p(5.6, 126.2, 5.6), c, 0.68);
    out.tri(concrete, a, d, p(-5.6, 126.2, 5.6), 0.68);
    if (!full) continue;
    for (let i = -3; i <= 3; i++) {
      out.stick(base, p(i * 1.4, 120.2, 5.6), p(i * 1.4, 126.2, 13.05), 0.038);
    }
    for (const t of [0.32, 0.64]) {
      out.stick(base, p(-5.6, 120.2 + t * 6, 5.6 + t * 7.45), p(5.6, 120.2 + t * 6, 5.6 + t * 7.45), 0.052);
    }
  }
}

function radial(a: number, r: number, y: number): Vec3 {
  return [r * Math.sin(a), y, axis + r * Math.cos(a)];
}

function disc(out: Builder, m: MaterialName, radius: number, y: number, n: number, bottom = false): void {
  for (let i = 0; i < n; i++) {
    const a = radial(i * tau / n, radius, y);
    const b = radial((i + 1) * tau / n, radius, y);
    out.tri(m, [0, y, axis], bottom ? b : a, bottom ? a : b, bottom ? 0.66 : 1);
  }
}

function lookout(out: Builder, full: boolean): void {
  const n = full ? 80 : 20;
  disc(out, concrete, 15.2, 126.2, n, true);
  for (const [r, y, top] of [[15.2, 126.2, 128.58], [17.45, 130.65, 133.22], [19.94, 135.65, 138.62]] as const) {
    out.turned(ivory, [[r, y], [r, top]], 0, axis, n);
    if (!full) continue;
    for (let i = 0; i < n; i++) {
      const a = i * tau / n;
      const b = (i + 1) * tau / n;
      const mid = (a + b) / 2;
      const p = face(0, axis, Math.sin(mid), Math.cos(mid));
      const w = 2 * r * Math.sin(tau / (2 * n));
      const d = r * Math.cos(tau / (2 * n));
      for (const s of [-1, 1]) {
        panel(out, p, ivory, s * w / 4, y + 0.05, w / 2 - 0.023, top - y - 0.1, d + 0.018, 0.93 + 0.055 * Math.cos(i * 1.3 + s));
      }
      out.stick(metal, radial(a, r, y), radial(a, r, top), 0.032);
      if (r === 15.2) out.stick(base, radial(a, 14.99, y), radial(a, 7.1, y), 0.031);
    }
    const lip = y + (top - y) * (r === 15.2 ? 0.48 : 0.7);
    if (r < 19) {
      out.turned(bronze, [[r, lip - 0.085], [r + 0.11, lip - 0.085], [r + 0.11, lip]], 0, axis, n);
      out.turned(ivory, [[r + 0.11, lip], [r + 0.16, lip + 0.12], [r, lip + 0.17]], 0, axis, n);
    }
    out.turned(metal, [[r, top - 0.15], [r + 0.09, top - 0.12], [r + 0.09, top], [r, top]], 0, axis, n);
  }
  for (const [r, lo, radius, hi] of [[15.2, 128.58, 17.45, 130.65], [17.45, 133.22, 19.94, 135.65]] as const) {
    if (!full) {
      out.turned(deck, [[r, lo], [radius, hi]], 0, axis, n);
      continue;
    }
    out.turned(bronze, [[r, lo], [r + 0.15, lo + 0.09]], 0, axis, n);
    out.turned(bronze, [[radius - 0.24, hi - 0.17], [radius, hi - 0.17], [radius, hi]], 0, axis, n);
    for (let i = 0; i < n; i++) {
      const a = i * tau / n;
      const b = (i + 1) * tau / n;
      const u = radial(a, r + 0.15, lo + 0.09);
      const v = radial(a, radius - 0.24, hi - 0.17);
      const glint = Math.cos(a * 4 + r) ** 18;
      out.quad(deck, u, radial(b, r + 0.15, lo + 0.09), radial(b, radius - 0.24, hi - 0.17), v, 0.72 + 0.22 * glint + 0.06 * Math.sin(i * 2));
      out.stick(metal, u, v, 0.068, 0.085, [Math.cos(a), 0, -Math.sin(a)]);
    }
  }
  disc(out, roof, 19.94, 138.62, n);
  out.turned(bronze, [[9, 138.62], [9, 140.43], [9.5, 140.43]], 0, axis, 12);
  out.turned(ivory, [[9.5, 140.43], [9.5, 146]], 0, axis, 12);
  disc(out, roof, 9.5, 146, 12);
  if (!full) return;
  out.turned(ivory, [[19.94, 138.62], [19.94, 138.82], [19.64, 138.82], [19.64, 138.62]], 0, axis, n);
  out.turned(metal, [[9.5, 142.98], [9.56, 142.98], [9.56, 143.09], [9.5, 143.09]], 0, axis, 12);
  for (let i = 0; i < 40; i++) {
    const a = i * tau / 40;
    out.stick(metal, radial(a, 9, 138.63), radial(a, 19.7, 138.63), 0.065, 0.07, undefined, 0.74);
  }
  for (let i = 0; i < 12; i++) {
    const a = i * tau / 12;
    const b = (i + 1) * tau / 12;
    out.stick(metal, radial(a, 9.5, 146), radial(b, 9.5, 146), 0.105);
    out.stick(metal, radial(a, 9.5, 140.43), radial(a, 9.5, 146), 0.062);
    const foot = radial(a, 8.25, 146);
    const y = 146.88 + (i % 4) * 0.52;
    out.tube(metal, foot, radial(a, 8.25, y), 0.092);
    if (i % 3 === 0) {
      const p = face(foot[0], foot[2], Math.sin(a), Math.cos(a));
      block(out, p, bronze, 0, y - 0.52, 0.24, 0.34, -0.12, 0.55);
      for (let k = 0; k < 16; k++) {
        const edge = (j: number, d: number) => p(0.56 * Math.sin(j * tau / 16), y - 0.31 + 0.56 * Math.cos(j * tau / 16), d);
        out.tri(ivory, p(0, y - 0.31, 0.37), edge(k + 1, 0.53), edge(k, 0.53));
        out.tri(metal, p(0, y - 0.31, 0.17), edge(k, 0.53), edge(k + 1, 0.53));
      }
    } else {
      out.tube(bronze, radial(a, 8.25, y), radial(a, 8.25, y + 0.64), 0.044);
    }
  }
}

function flag(out: Builder, full: boolean): void {
  const cloth = (t: number, h: number, d: number): Vec3 => [
    -3.95 * t, 173.24 - 1.55 * t + 1.75 * h, axis + 0.45 * Math.sin(t * tau) + d,
  ];
  const count = full ? 24 : 4;
  for (const s of [-1, 1]) {
    for (let i = 0; i < count; i++) {
      const a = (s > 0 ? i + 1 : i) / count;
      const b = (s > 0 ? i : i + 1) / count;
      out.quad(i < count / 4 || i >= 3 * count / 4 ? red : ivory, cloth(a, 0, 0), cloth(b, 0, 0), cloth(b, 1, 0), cloth(a, 1, 0));
    }
    if (!full) continue;
    const leaf: Pair[] = [[0, 0.91], [0.09, 0.75], [0.17, 0.8], [0.13, 0.56], [0.25, 0.68],
      [0.27, 0.59], [0.41, 0.62], [0.36, 0.49], [0.42, 0.46], [0.2, 0.29], [0.23, 0.22],
      [0.02, 0.25], [0.02, 0.09], [0, 0.09]];
    for (const k of [-1, 1]) {
      const point = ([u, h]: Pair): Vec3 => cloth(0.5 + k * u * 0.43, h, s * 0.045);
      for (let i = 0; i < leaf.length - 1; i++) {
        const a = point(leaf[i]!);
        const b = point(leaf[i + 1]!);
        out.tri(red, point([0, 0.46]), k === s ? a : b, k === s ? b : a);
      }
    }
  }
}

function mast(out: Builder, full: boolean): void {
  out.turned(ivory, [[0.73, 146], [0.6, 154.7], [0.48, 162.5], [0.38, 168.7], [0.16, 169.2], [0.115, height]], 0, axis, full ? 24 : 8);
  disc(out, metal, 0.115, height, full ? 24 : 8);
  for (const [y, r] of [[154.7, 1.94], [162.5, 1.76], [168.7, 1.59]] as const) {
    if (!full) {
      out.turned(ivory, [[0.35, y - 0.56], [r, y - 0.56], [r, y + 0.56], [0.12, y + 0.56]], 0, axis, 10);
      continue;
    }
    out.turned(ivory, [[r - 0.32, y - 0.55], [r, y - 0.55], [r, y + 0.55], [r - 0.32, y + 0.55], [r - 0.32, y - 0.55]], 0, axis, 32);
    for (const h of [y - 0.42, y + 0.28]) {
      out.turned(metal, [[r, h], [r + 0.045, h], [r + 0.045, h + 0.092], [r, h + 0.092]], 0, axis, 32);
    }
    for (let i = 0; i < 6; i++) {
      const a = i * tau / 6;
      out.stick(metal, radial(a, 0.22, y), radial(a, r - 0.18, y), 0.26, 0.23);
      out.stick(metal, radial(a, 0.27, y - 0.78), radial(a, r - 0.25, y - 0.08), 0.105);
    }
  }
  if (full) {
    for (const s of [-1, 1]) out.stick(metal, [s * 0.19, 146, axis + 0.79], [s * 0.19, 168.7, axis + 0.54], 0.052);
    for (let i = 0; i < 73; i++) {
      const y = 146.25 + 0.31 * i;
      const z = axis + 0.79 - (y - 146) * 0.011;
      out.stick(metal, [-0.23, y, z], [0.23, y, z], 0.045);
    }
  }
  flag(out, full);
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  store(out, full);
  offices(out, full);
  elevators(out, full);
  supports(out, full);
  lookout(out, full);
  mast(out, full);
  return out.done();
}

export const harbourCentre: Landmark = {
  id: "harbour-centre",
  name: { en: "Vancouver Lookout at Harbour Centre", ja: "ハーバーセンターのバンクーバー展望台" },
  place: { en: "Vancouver, Canada", ja: "カナダ・バンクーバー" },
  year: 1977,
  height,
  heights: { architectural: 147, roof: 146 },
  heightSource: {
    en: "English Wikipedia: 177.1 m including the antenna mast, 147 m to the architectural top and 146 m to the roof from Cordova Street (139.6 m from Hastings Street).",
    ja: "ウィキペディア英語版：アンテナの先まで177.1m、建物の高さは147m。屋上まではコルドバ通りから146m、ヘイスティングス通りから139.6mです。",
  },
  at: { lon: -123.1123, lat: 49.2846 },
  turn: 45,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Diego Delso (CC BY-SA 4.0), David Herrera (CC BY 2.0), Joe Mabel (CC BY-SA 3.0), Kelam (CC BY-SA 3.0), Xicotencatl (CC BY-SA 4.0), JOHN SMITH (CC BY-SA 3.0), Xiao23 (CC BY-SA 3.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのDiego Delso（CC BY-SA 4.0）、David Herrera（CC BY 2.0）、Joe Mabel（CC BY-SA 3.0）、Kelam（CC BY-SA 3.0）、Xicotencatl（CC BY-SA 4.0）、JOHN SMITH（CC BY-SA 3.0）、Xiao23（CC BY-SA 3.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "Traced from the photographs of the rows of recessed office windows, the two outside lifts, the sloping glass bands of the round lookout and the three rings on the mast.",
      ja: "写真を見ながら、奥まったオフィスの窓の並び、外側のエレベーター2台、丸い展望台の傾いたガラス窓、アンテナの柱の3つの輪をなぞりました。",
    },
  },
  tags: ["tower", "lookout", "vancouver", "canada"],
  status: "real",
  setting: { surroundings: "waterfront", light: "crown", lamp: "#ffdaa1", from: 126.2 },
  build,
};
