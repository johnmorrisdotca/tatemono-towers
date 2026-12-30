import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import { archHead, archWall } from "../parts/arch.ts";
import { figure } from "../parts/monument.ts";
import type { Detail, Landmark } from "../types.ts";

const stone = "ndmStone";
const edge = "ndmEdge";
const carved = "ndmCarving";
const shade = "ndmReveal";
const lead = "ndmLead";
const ridge = "ndmRidge";
const glass = "ndmGlass";
const dark = "ndmVoid";
const pi = Math.PI;
const signs = [-1, 1];
const crossing = -4;
const apse = -40.5;
type Face = (x: number, y: number, depth: number) => Vec3;

function face(x: number, z: number, nx = 0, nz = 1): Face {
  return (u, y, d) => [x + nz * u + nx * d, y, z - nx * u + nz * d];
}

function delta(a: Vec3, b: Vec3): Vec3 {
  return [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  const west = face(0, 62.5);

  function block(p: Face, m: MaterialName, x: number, w: number, y: number, top: number, back: number, front: number, tone = 1): void {
    const a = p(x - w / 2, y, back);
    out.block(m, a, delta(a, p(x + w / 2, y, back)), [0, top - y, 0], delta(a, p(x - w / 2, y, front)), tone);
  }

  function pane(p: Face, m: MaterialName, x: number, w: number, y: number, top: number, z: number, tone = 1): void {
    const a = p(x - w / 2, y, z);
    out.pane(m, a, delta(a, p(x + w / 2, y, z)), [0, top - y, 0], tone);
  }

  function rib(p: Face, m: MaterialName, x: number, y: number, u: number, v: number, z: number, w: number, d: number): void {
    out.rib(m, p(x, y, z), p(u, v, z), w, d, delta(p(0, 0, 0), p(0, 0, 1)));
  }

  function peak(p: Face, m: MaterialName, x: number, y: number, z: number, r: number, h: number): void {
    const base = [p(x - r, y, z + r), p(x + r, y, z + r), p(x + r, y, z - r), p(x - r, y, z - r)];
    for (let i = 0; i < 4; i++) out.tri(m, base[i]!, base[(i + 1) % 4]!, p(x, y + h, z));
  }

  function course(p: Face, x: number, w: number, y: number, z: number, h: number): void {
    block(p, edge, x, w, y, y + h, z - 1.46, z);
    if (!full) return;
    block(p, carved, x, w - 0.14, y - 0.19, y, z - 1.43, z - 0.1, 0.76);
    block(p, stone, x, w + 0.12, y + h, y + h + 0.09, z - 0.6, z + 0.08);
  }

  function ashlar(p: Face, x: number, w: number, base: number, top: number, z: number): void {
    const rows = Math.ceil((top - base) / 0.48);
    const h = (top - base) / rows;
    const width = w / Math.ceil(w / 1.45);
    for (let i = 0; i < rows; i++) {
      for (let j = -(i % 2) / 2; j * width < w - 0.001; j++) {
        const a = Math.max(0, j * width);
        const b = Math.min(w, (j + 1) * width);
        pane(p, stone, x - w / 2 + (a + b) / 2, b - a - 0.012, base + i * h + 0.007,
          base + (i + 1) * h - 0.007, z + 0.009, 0.967 + 0.058 * Math.sin(i * 25.4 + x + j * 3.74));
      }
    }
  }

  function lancet(p: Face, m: MaterialName, x: number, sill: number, spring: number, w: number, rise: number, z: number, n = 4): void {
    pane(p, m, x, w, sill, spring, z);
    const head = archHead("pointed", w, rise, full ? n : 1);
    for (let i = 1; i < head.length; i++) {
      const [u, v] = head[i]!;
      const [a, b] = head[i - 1]!;
      out.tri(m, p(x, spring, z), p(x + u, spring + v, z), p(x + a, spring + b, z));
    }
  }

  // Each step of the archivolt continues down both jambs.
  function arch(p: Face, x: number, y: number, spring: number, w: number, rise: number, z: number,
    profile: readonly (readonly [number, number, MaterialName, number?, number?])[], n = 6, round = false): void {
    const path = (r: number, d: number, lift = 0) => {
      const half = w / 2 + r;
      const points = archHead(round ? "round" : "pointed", 2 * half, rise + r, n)
        .map(([u, v]) => p(x + u, spring + lift + v, d));
      if (spring > y) {
        points.unshift(p(x - half, y, d));
        points.push(p(x + half, y, d));
      }
      return points;
    };
    let inner = path(0, z);
    for (const [r, d, m, tone, lift] of profile) {
      const outer = path(r, d, lift);
      for (let j = 1; j < inner.length; j++) out.quad(m, inner[j - 1]!, inner[j]!, outer[j]!, outer[j - 1]!, tone);
      inner = outer;
    }
  }

  function foil(p: Face, x: number, y: number, z: number, w: number, h: number, lobes: number): void {
    const n = lobes * 4;
    const at = (i: number, outer: boolean) => {
      const t = 2 * pi * i / n;
      const r = outer ? 1 : 0.65 + 0.17 * Math.cos(lobes * (t - pi / 2));
      return p(x + w * r * Math.cos(t), y + h * r * Math.sin(t), z + (outer ? 0 : 0.105));
    };
    for (let i = 0; i < n; i++) {
      out.quad(i % 4 === 1 ? carved : stone, at(i, true), at(i + 1, true), at(i + 1, false), at(i, false));
    }
  }

  function ring(p: Face, m: MaterialName, x: number, y: number, r: number, z: number, outer: number, front: number, n: number, tone = 1): void {
    const at = (i: number, a: number, d: number) => p(x + a * Math.cos(2 * pi * i / n), y + a * Math.sin(2 * pi * i / n), d);
    for (let i = 0; i < n; i++) {
      const a = at(i, outer, front);
      const b = at(i + 1, outer, front);
      if (r === 0) out.tri(m, p(x, y, z), a, b, tone);
      else out.quad(m, a, b, at(i + 1, r, z), at(i, r, z), tone);
    }
  }

  function rose(p: Face, x: number, y: number, r: number, z: number, transept = false): void {
    const n = full ? 72 : 16;
    const ray = (t: number, a: number, d: number) => p(x + r * a * Math.cos(t), y + r * a * Math.sin(t), z + d);
    ring(p, glass, x, y, 0, z, r, z, n);
    if (!full) {
      ring(p, carved, x, y, r, z, r + 0.57, z + 0.15, n);
      for (let i = 0; i < 8; i++) {
        const t = i * pi / 4;
        out.quad(edge, ray(t - 0.15, 0.2, 0.06), ray(t - 0.033, 1, 0.06), ray(t + 0.033, 1, 0.06), ray(t + 0.15, 0.2, 0.06));
      }
      ring(p, stone, x, y, 0, z + 0.09, r * 0.22, z + 0.09, 8);
      return;
    }
    let a = r;
    let depth = z;
    for (const [dr, dz, m, tone] of [
      [0.05, 0.21, carved, 0.72], [0.19, 0.28, edge, 1], [0.27, 0.23, shade, 0.9],
      [0.42, 0.49, stone, 0.83], [0.53, 0.57, edge, 1], [0.64, 0.45, carved, 0.83],
      [0.86, 0.76, stone, 0.92], [1, 0.8, edge, 1], [1.07, -0.03, stone, 0.85],
    ] as const) {
      ring(p, m, x, y, a, depth, r + dr, z + dz, n, tone);
      a = r + dr;
      depth = z + dz;
    }
    const count = transept ? 32 : 24;
    for (const [inner, outer, rays] of [[0.175, 0.52, count / 2], [0.52, 0.99, count]] as const) {
      const angle = 2 * pi / rays;
      const scallop = (i: number, j: number, shift: number, d: number) => {
        const u = j / 8;
        const radius = outer - 0.124 + 0.087 * Math.sin(pi * u) - 0.029 * Math.cos(6 * pi * u);
        return ray((i + u) * angle, radius + shift, d);
      };
      for (let i = 0; i < rays; i++) {
        const t = angle * i;
        const m = i % 3 ? glass : "ndmBlue";
        out.quad(m, ray(t, inner, 0.012), ray(t, outer, 0.012), ray(t + angle, outer, 0.012), ray(t + angle, inner, 0.012));
        rib(p, edge, x + r * inner * Math.cos(t), y + r * inner * Math.sin(t),
          x + r * (outer - 0.12) * Math.cos(t), y + r * (outer - 0.12) * Math.sin(t), z + 0.016, transept ? 0.115 : 0.092, 0.17);
        for (let j = 0; j < 8; j++) {
          out.quad(stone, scallop(i, j, 0.036, 0.19), scallop(i, j + 1, 0.036, 0.19),
            scallop(i, j + 1, 0, 0.19), scallop(i, j, 0, 0.19));
          out.quad(carved, scallop(i, j, 0, 0.19), scallop(i, j + 1, 0, 0.19),
            scallop(i, j + 1, 0, 0.025), scallop(i, j, 0, 0.025), 0.78);
        }
        out.tri(carved, ray(t - angle * 0.28, outer, 0.17), ray(t + angle * 0.28, outer, 0.17), ray(t, outer - 0.134, 0.18));
      }
      ring(p, edge, x, y, r * inner - 0.065, z + 0.22, r * inner + 0.07, z + 0.22, n);
      ring(p, carved, x, y, r * inner - 0.065, z, r * inner - 0.065, z + 0.22, n);
    }
    ring(p, edge, x, y, 0, z + 0.32, 0.26, z + 0.18, 12);
    for (let i = 0; i < 12; i++) {
      const t = i * pi / 6;
      ring(p, carved, x + r * 0.117 * Math.cos(t), y + r * 0.117 * Math.sin(t), r * 0.025, z + 0.12, r * 0.042, z + 0.18, 8);
    }
  }

  function statue(p: Face, x: number, y: number, z: number, h: number, k: number, crown = false): void {
    const lean = 0.025 * Math.sin(4.7 * k);
    const at = (u: number, v: number, d: number) => p(x + h * (u + lean * v), y + h * v, z + h * d);
    const levels = [[0, 0.147], [0.43, 0.131], [0.72, 0.153], [0.805, 0.084],
      [0.83, 0.058], [0.88, 0.087], [0.956, 0.079], [1, 0.025]] as const;
    out.skin(stone, levels.map(([v, r], row) => Array.from({ length: 8 }, (_, i) => {
      const t = i * pi / 4 + (row < 3 ? lean * 7 * row : 0);
      return at(r * Math.sin(t), v, r * 0.79 * Math.cos(t) + (row > 3 ? 0.031 : 0));
    })), { shade: (i, j) => i === 4 || i === 1 && j % 2 ? 0.81 : 1 });
    for (const s of signs) {
      const elbow = at(0.123 * s, 0.526, 0.083);
      out.tube(stone, at(s * 0.106, 0.744, 0), elbow, h * 0.093);
      const hand = at(0.045 * s + lean, 0.52 + s * 0.127 * Math.cos(k), 0.153);
      out.tube(edge, elbow, hand, h * 0.063);
      out.tri(carved, at(0.142 * s, 0.51, 0.086), s > 0 ? hand : elbow, s > 0 ? elbow : hand);
    }
    for (let j = -2; j <= 2; j++) {
      const a = j * 0.048;
      const b = 0.118 - j * j * 0.008;
      const hem = at(a, 0.008 + 0.014 * Math.cos(j + k), b + 0.022);
      const waist = at(a * 0.74 - lean * 1.8, 0.49 + 0.043 * j, b + 0.032);
      out.tri(stone, at(a - 0.027, 0.015, b - 0.019), hem, waist);
      out.tri(carved, hem, at(a + 0.027, 0.013, b - 0.019), waist, 0.85);
    }
    out.tri(edge, at(-0.057, 0.862, 0.088), at(0, 0.784, 0.117), at(0.057, 0.862, 0.088));
    out.tri(edge, at(-0.024, 0.88, 0.085), at(0.024, 0.88, 0.085), at(0, 0.934, 0.122));
    if (crown) {
      const fall = k % 2 ? 1 : -1;
      for (let j = 0; j < 4; j++) {
        const a = 0.13 * j;
        out.quad(j % 2 ? carved : stone, at(-0.126, 0.678 - a * (1 + fall * 0.27), 0.077),
          at(0.126, 0.678 - a * (1 - fall * 0.27), 0.077), at(0.126, 0.742 - a * (1 - fall * 0.27), 0.107),
          at(-0.126, 0.742 - a * (1 + fall * 0.27), 0.107));
      }
      if (k % 3 === 1) out.tube(carved, at(-0.122, 0.07, 0.134), at(-0.089, 0.814, 0.153), h * 0.029);
      const [u, v, d] = at(0, 0.944, 0.027);
      out.turned(carved, [[h * 0.074, v], [h * 0.089, v + 0.061 * h], [0, v + 0.056 * h]], u, d, 8);
      for (let i = -1; i <= 1; i++) {
        out.tri(edge, at(i * 0.056 - 0.027, 1, 0.094), at(i * 0.056 + 0.027, 1, 0.094), at(i * 0.056, 1.049, 0.102));
      }
    }
  }

  function portal(p: Face, x: number, span: number, main: boolean, side = false): void {
    const virgin = !side && x < 0;
    const w = main ? 5.65 : 4.85;
    const spring = main ? 6.12 : virgin ? 5.46 : 5.94;
    const rise = main ? 5.43 : virgin ? 4.71 : 5.33;
    const steps = main ? 6 : 4;
    const spread = main ? 3.68 : 2.73;
    const back = main ? -2.77 : -2.26;
    if (!full) {
      lancet(p, shade, x, 0, spring, w + 2 * spread, rise + spread, 0.03);
      lancet(p, carved, x, 0, spring, w + 1.4 * spread, rise + 0.7 * spread, 0.06);
      pane(p, "ndmOak", x, w, 0, spring, 0.09);
      pane(p, edge, x, 0.52, 0, spring, 0.11);
      return;
    }
    archWall(out, stone, p(x - span / 2, 0, 0), p(x + span / 2, 0, 0), {
      kind: "pointed", width: w + 2 * spread, spring, rise: rise + spread, top: 15.5, depth: 0,
    }, detail);
    lancet(p, carved, x, 0, spring, w, rise, back, 8);
    const inc = spread / steps;
    for (let i = 0; i < steps; i++) {
      const d = back * (1 - i / steps);
      const r = i * inc;
      const depth = -back / steps;
      arch(p, x, 0, spring, w + 2 * r, rise + r, d, [
        [0.12 * inc, d + depth * 0.5, carved, 0.68], [0.35 * inc, d + depth * 0.83, edge],
        [0.6 * inc, d + depth * 0.69, carved, 0.83], [0.84 * inc, d + depth, stone],
        [inc, d + depth, carved, 0.82],
      ], side ? 6 : 8);
      const curve = archHead("pointed", w + 2 * r + inc, rise + r + inc / 2, side ? 8 : 12);
      for (let j = 1; j < curve.length; j++) {
        const [u, v] = curve[j - 1]!;
        const [a, b] = curve[j]!;
        const at = (f: number, t: number, dz: number) =>
          p(x + u + (a - u) * f - (b - v) * t, spring + v + (b - v) * f + (a - u) * t, d + depth + dz);
        const tip = at(0.43, 0, 0.18);
        const rim = [at(0.04, 0, -0.09), at(0.45, -0.24, -0.1), at(0.95, 0, -0.1), at(0.43, 0.25, -0.04)];
        for (let k = 0; k < 4; k++) out.tri(k % 2 ? carved : stone, rim[k]!, rim[(k + 1) % 4]!, tip, k === 0 ? 0.71 : 1);
        if (!side) {
          const f = u < 0 ? 0.78 : 0.22;
          const head = at(f, 0, 0.21);
          out.tri(edge, at(f - 0.13, 0, 0.09), at(f, -0.115, 0.07), head);
          out.tri(stone, at(f, -0.115, 0.07), at(f + 0.13, 0, 0.09), head);
          out.tri(carved, at(f + 0.13, 0, 0.09), at(f, 0.12, 0.09), head);
          out.tri(stone, at(f, 0.12, 0.09), at(f - 0.13, 0, 0.09), head);
        }
      }
      for (const s of signs) {
        const u = x + s * (w / 2 + r + inc / 2);
        block(p, carved, u, inc, 0, 2.46, d - 0.07, d + depth + 0.11);
        block(p, edge, u, inc + 0.03, 2.28, 2.54, d, d + depth + 0.26);
        block(p, stone, u, inc, spring - 0.22, spring, d, d + depth + 0.2);
        if (!side) {
          statue(p, u, 2.54, d + depth + 0.12, spring - 2.87, i + s);
          for (const y of [1.12, 1.76]) {
            pane(p, shade, u, inc * 0.82, y, y + 0.48, d + depth + 0.12);
            ring(p, stone, u, y + 0.24, 0, d + depth + 0.23, 0.204, d + depth + 0.13, 8);
          }
          arch(p, u, spring - 0.32, spring - 0.32, inc * 0.87, 0.33, d + depth + 0.21,
            [[0.076, d + depth + 0.38, edge]], 3);
        }
        else out.tube(edge, p(u, 2.52, d + depth), p(u, spring, d + depth), 0.34);
        peak(p, carved, u, spring, d + depth, 0.26, 0.43);
      }
    }
    arch(p, x, 0, spring, w + 2 * spread, rise + spread, 0, [[0.13, 0.21, edge], [0.23, -0.01, carved]], 8);
    if (virgin) {
      for (const s of signs) {
        const u = x + s * 5.66;
        rib(p, carved, u, 8.93, x, 14.93, 0, 0.45, 0.19);
        rib(p, edge, u, 9.12, x, 15.12, 0.18, 0.16, 0.14);
      }
    }
    for (const s of signs) {
      const u = x + s * w * 0.25;
      pane(p, main || side ? "ndmOak" : dark, u, w / 2, 0, spring - 0.1, back + 0.022);
      for (let i = 0; i < 6; i++) {
        const y = 0.52 + i * 0.91;
        pane(p, "ndmIron", u, w * 0.41, y, y + 0.078, back + 0.05);
        if (main) for (const k of signs) {
          ring(p, "ndmIron", u + k * 0.49, y + 0.21, 0.26, back + 0.06, 0.33, back + 0.07, 10);
          ring(p, "ndmIron", u + k * 0.88, y - 0.16, 0.11, back + 0.06, 0.18, back + 0.09, 8);
        }
      }
    }
    block(p, stone, x, 0.54, 0, spring, back - 0.02, back + 0.45);
    block(p, carved, x, 0.82, 0, 2.33, back, back + 0.61);
    statue(p, x, 2.33, back + 0.52, spring - 2.52, 2);
    for (let i = 0; i < 3; i++) {
      const y = spring + i * rise * 0.245;
      const width = w * [1, 0.93, 0.73][i]!;
      block(p, edge, x, width, y - 0.12, y + 0.035, back, back + 0.24);
      const count = i === 2 ? 5 : 11;
      for (let j = 0; j < count; j++) {
        const u = x + width * ((j + 0.5) / count - 0.5);
        const h = rise * (i === 2 ? 0.419 - 0.102 * Math.abs(j - 2) : 0.2);
        const r = width * 0.44 / count;
        const a = p(u - r, y, back + 0.06);
        const b = p(u + r, y, back + 0.06);
        const c = p(u, y + h * 0.91, back + 0.22);
        const d = p(u + Math.sin(j) * r * 0.47, y + h * 0.36, back + 0.32);
        out.tri(carved, a, b, d, 0.8);
        out.tri(stone, b, c, d);
        out.tri(carved, c, a, d);
        if (!side) {
          const hand = p(u - r * Math.cos(j), y + h * 0.58, back + 0.35);
          out.tri(edge, a, d, hand);
          out.tri(stone, d, b, hand);
          out.tri(carved, hand, b, c, 0.83);
          out.tri(edge, a, hand, c);
        }
        ring(p, stone, u, y + h * 0.85, 0, back + 0.37, h * 0.126, back + 0.11, 6);
      }
    }
  }

  function railing(p: Face, x: number, w: number, y: number, z: number, count: number, h: number): void {
    block(p, edge, x, w, y + h - 0.18, y + h, z - 0.34, z + 0.12);
    const step = w / count;
    for (let i = 0; i < count; i++) {
      const u = x - w / 2 + step * (i + 0.5);
      if (y > 40) {
        foil(p, u, y + h * 0.44, z, step * 0.54, h * 0.47, 3);
        continue;
      }
      out.tube(stone, p(u - step / 2, y, z), p(u - step / 2, y + h - 0.14, z), 0.122);
      arch(p, u, y + h * 0.52, y + h * 0.52, step - 0.13, h * 0.32, z - 0.09,
        [[0, z + 0.07, carved, 0.79], [0.095, z + 0.07, edge]], 2);
    }
  }

  function spout(p: Face, x: number, y: number, z: number, length: number): void {
    const end = z + length;
    out.beam(carved, p(x, y, z), p(x, y + 0.21, end - 0.16), 0.24, 0.24);
    block(p, stone, x, 0.29, y + 0.09, y + 0.38, end - 0.38, end);
    pane(p, dark, x, 0.19, y + 0.14, y + 0.23, end + 0.006);
    for (const s of signs) {
      out.tri(carved, p(x + s * 0.12, y - 0.51, z), p(x + s * 0.12, y + 0.13, s > 0 ? z : end - 0.18),
        p(x + s * 0.12, y + 0.13, s > 0 ? end - 0.18 : z));
      out.tri(stone, p(x + s * 0.1 - 0.06, y + 0.37, end - 0.27), p(x + s * 0.1 + 0.06, y + 0.37, end - 0.27),
        p(x + s * 0.16, y + 0.54, end - 0.36));
    }
  }

  function chimera(x: number, s: number): void {
    const p = face(x, 63.53, 0.6 * s, 0.8);
    out.skin(carved, [[46.08, 0.32, -0.15], [46.53, 0.39, -0.19], [46.99, 0.27, 0],
      [47.13, 0.155, 0.16], [47.33, 0.23, 0.25], [47.54, 0.12, 0.2], [47.59, 0, 0.19]].map(
      ([y, r, z]) => Array.from({ length: 6 }, (_, j) => p(r! * Math.sin(j * pi / 3), y!, z! + r! * Math.cos(j * pi / 3)))));
    for (const k of signs) {
      out.tube(stone, p(k * 0.24, 46.97, 0.02), p(k * 0.26, 46.03, 0.42), 0.14);
      peak(p, carved, k * 0.15, 47.42, 0.17, 0.088, 0.31);
      const tip = p(k * 0.46, 47.3, -0.54);
      const a = p(k * 0.34, 46.26, -0.28);
      const b = p(k * 0.21, 46.94, 0.07);
      out.tri(stone, a, b, tip);
      out.tri(carved, tip, b, a);
    }
    block(p, stone, 0, 0.26, 47.17, 47.34, 0.26, 0.61);
  }

  function gallery(p: Face, x: number, w: number, n: number): void {
    const step = w / n;
    block(p, stone, x, w, 43.4, 44.67, -0.98, 0.11);
    for (let j = 0; j <= n; j++) {
      const u = x - w / 2 + step * j;
      if (!full) {
        block(p, stone, u, 0.38, 34.4, 43.45, -0.61, 0.12);
        continue;
      }
      const r = j % 2 ? 0.147 : 0.188;
      out.tube(edge, p(u, 34.38, -0.14), p(u, 41.02, -0.14), 2 * r);
      block(p, stone, u, 0.49, 34.38, 34.8, -0.41, 0.12);
      block(p, carved, u, 0.46, 40.64, 41.04, -0.4, 0.12);
      if (j === n) break;
      arch(p, u + step / 2, 41, 41, step - 0.24, 0.93, -0.43,
        [[0, 0, carved, 0.75], [0.18, 0.03, edge]], 3);
      for (const s of signs) {
        const c = u + step / 2 + s * (step * 0.5 - 0.17);
        out.tri(stone, p(c - 0.14, 41.17, 0.03), p(c + 0.14, 41.17, 0.03), p(c - s * 0.23, 41.48, 0.07));
      }
      if (j % 2 === 0) {
        archWall(out, stone, p(u, 41, -0.37), p(u + 2 * step, 41, -0.37), {
          width: step * 2 - 0.25, kind: "pointed", spring: 0, rise: 2.32, top: 2.44, depth: 0,
        }, "light");
        arch(p, u + step, 41, 41, step * 2 - 0.25, 2.32, -0.42,
          [[0, -0.04, carved], [0.19, 0.09, edge]], 5);
        ring(p, carved, u + step, 42.34, 0.51, -0.3, 0.76, 0.003, 12);
        foil(p, u + step, 42.34, 0.016, 0.704, 0.73, 3);
        for (const s of signs) rib(p, stone, u + step + s * 0.42, 41.93, u + step, 41.13, 0.01, 0.144, 0.14);
      }
    }
    if (full) {
      course(p, x, w, 44.4, 0.41, 0.32);
      railing(p, x, w, 44.76, 0.08, 2 * n, 1.05);
      for (let j = 0; j < n * 3; j++) {
        const u = x + w * ((j + 0.5) / (n * 3) - 0.5);
        rib(p, carved, u, 43.62, u, 44.21, 0.09, 0.208, 0.17);
      }
    }
  }

  // The gallery of kings stands forward of the rose and its two pairs of windows.
  function facade(): void {
    out.box(stone, [-23.25, 0, 44], [23.25, 34.4, full ? 59.63 : 62.5]);
    if (full) {
      block(west, stone, 0, 45, 15.45, 34.4, -3, -0.64);
      block(west, shade, 0, 44, 15.51, 20.02, -0.76, -0.36);
      for (const s of signs) block(west, stone, s * 22.15, 2.2, 0, 34.4, -3, -0.12);
    }
    portal(west, 0, 15.2, true);
    for (const s of signs) {
      const x = s * 14.3;
      portal(west, x, 13.4, false);
      for (const k of signs) {
        const u = x + k * 2.29;
        lancet(west, glass, u, 20.6, 25.98, 2.26, 1.36, full ? -0.59 : 0.04);
        if (!full) continue;
        arch(west, u, 20.6, 25.98, 2.26, 1.13, -0.58, [
          [0.19, -0.34, carved, 0.72], [0.32, -0.22, edge], [0.46, -0.28, shade],
          [0.72, 0.06, stone], [0.87, 0.11, edge], [0.94, -0.66, carved],
        ], 7, true);
        for (let j = 1; j < 11; j++) pane(west, "ndmIron", u, 2.26, 20.6 + 0.48 * j, 20.64 + 0.48 * j, -0.56);
        for (let j = -2; j <= 2; j++) pane(west, "ndmIron", u + j * 0.41, 0.043, 20.6, 26.26, -0.55);
        const cx = x + k * 4.25;
        for (let j = 0; j < 3; j++) {
          const t = j * 2 * pi / 3;
          ring(west, carved, cx + 0.66 * Math.sin(t), 32.01 - 0.66 * Math.cos(t), 0.49, -0.6, 0.62, -0.42, 12);
        }
      }
      if (!full) continue;
      arch(west, x, 20.8, 25.93, 10.58, 6.64, -0.62,
        [[0.08, -0.13, carved, 0.78], [0.29, 0.04, edge], [0.45, -0.65, stone]], 10);
      ring(west, carved, x, 29.91, 1.53, -0.63, 1.81, -0.32, 32);
      for (let i = 0; i < 8; i++) {
        const t = i * pi / 4;
        ring(west, edge, x + 1.02 * Math.cos(t), 29.91 + 1.02 * Math.sin(t), 0.34, -0.59, 0.445, -0.42, 10);
        rib(west, edge, x, 29.91, x + Math.cos(t) * 0.66, 29.91 + Math.sin(t) * 0.66, -0.62, 0.087, 0.18);
      }
      block(west, stone, x, 0.66, 20.46, 21.28, -0.66, 0.21);
      statue(west, x, 21.25, -0.02, 3.93, s);
    }
    rose(west, 0, 26.45, 4.79, full ? -0.61 : 0.05);
    for (const y of [15.45, 20.04, 33.97]) course(west, 0, 44.6, y, 0.74, 0.45);
    if (full) {
      arch(west, 0, 21.36, 26.45, 11.48, 5.74, -0.53, [
        [0.28, -0.22, carved, 0.72], [0.46, 0.04, stone], [0.59, 0.12, edge],
        [0.72, 0.01, shade], [0.98, 0.33, stone], [1.11, 0.41, edge], [1.19, -0.65, carved],
      ], 17, true);
      for (const s of signs) {
        foil(west, s * 5.41, 32.51, -0.53, 1.01, 0.94, 3);
        out.tube(edge, west(s * 6.08, 21.42, -0.06), west(s * 6.08, 26.55, -0.06), 0.26);
      }
      for (let j = 0; j <= 46; j++) {
        const t = pi * j / 46;
        const x = 6.48 * Math.cos(t);
        const y = 26.45 + 6.48 * Math.sin(t);
        out.tri(edge, west(x - 0.094, y, 0.18), west(x + 0.094, y, 0.18), west(x, y + 0.19, 0.36));
      }
      for (let i = 0; i < 28; i++) {
        const x = (i - 13.5) * 1.556;
        block(west, carved, x, 1.06, 15.9, 16.22, -0.38, 0.58);
        statue(west, x, 16.22, 0.18, 3.43, i, true);
        out.tube(edge, west(x - 0.778, 15.87, 0.45), west(x - 0.778, 19.51, 0.45), 0.18);
        arch(west, x, 19.42, 19.42, 1.37, 0.5, -0.32,
          [[0, 0.52, carved, 0.67], [0.18, 0.58, stone]], 4);
        block(west, carved, x - 0.778, 0.41, 19.24, 19.58, -0.33, 0.69);
      }
      railing(west, 0, 43.6, 20.55, 0.45, 76, 1.44);
      for (let i = -1; i <= 1; i++) {
        block(west, stone, 1.19 * i, 0.71, 20.48, 22.17, -0.52, 0.46);
        statue(west, 1.19 * i, 22.17, 0.13, i ? 3.14 : 3.71, i);
      }
    } else {
      pane(west, shade, 0, 43, 15.9, 20, 0.02);
      for (let i = 0; i < 28; i++) pane(west, stone, (i - 13.5) * 1.53, 0.85, 16.14, 19.76, 0.07);
    }
    for (const x of [-21, -7.6, 7.6, 21]) {
      if (full) {
        block(west, stone, x, 2.21, 0, 15.43, -3, 0.71);
        for (const k of signs) block(west, stone, x + k * 0.93, 0.35, 5.81, 9.21, 0.7, 1.49);
        block(west, stone, x, 2.21, 0, 5.82, 0.7, 1.49);
        block(west, stone, x, 2.21, 9.21, 15.43, 0.7, 1.49);
      } else block(west, stone, x, 2.21, 0, 15.43, -3, 1.5);
      block(west, stone, x, 2.03, 20.41, 34.41, -1.07, 0.94);
      block(west, stone, x, 1.88, 34.4, 45.07, -4, 0.53);
      if (!full) continue;
      ashlar(west, x, 2.21, 0, 5.62, 1.49);
      ashlar(west, x, 2.21, 9.21, 15.43, 1.49);
      ashlar(west, x, 2.03, 20.44, 34.36, 0.94);
      pane(west, shade, x, 1.54, 5.84, 9.2, 0.73);
      block(west, carved, x, 2.25, 5.62, 5.87, 0.69, 1.5);
      statue(west, x, 5.86, 1.11, 3.16, x);
      arch(west, x, 5.86, 8.73, 1.38, 0.72, 1.39, [[0.12, 1.49, carved], [0.19, 1.5, edge]], 4);
      for (const y of [20.49, 25.2, 33.92, 44.53]) course(west, x, 2.58, y, 1.26, 0.26);
      peak(west, stone, x, 25.49, 0.02, 1.17, 1.78);
      for (let j = -1; j <= 1; j++) {
        out.tube(edge, west(x + j * 0.65, 34.18, 0.53), west(x + j * 0.65, 42.24, 0.53), 0.29);
        block(west, carved, x + j * 0.65, 0.47, 41.82, 42.28, 0.28, 0.81);
      }
      arch(west, x, 42.23, 42.23, 1.41, 1.55, 0.54, [[0.07, 0.78, carved], [0.24, 0.82, edge]], 5);
      foil(west, x, 42.89, 0.61, 0.53, 0.51, 3);
      block(west, stone, x, 2.55, 44.8, 45.17, -1.42, 1.31);
      railing(west, x, 2.55, 45.14, 1.04, 3, 1.04);
      for (const k of signs) {
        block(west, carved, x + k * 1.16, 0.23, 45.14, 46.18, -0.34, 1.12);
      }
      chimera(x, Math.sign(x));
      spout(west, x, 44.41, 0.49, 0.96);
    }
    block(west, stone, 0, 43.6, 44.53, 45, -4.2, -0.09);
    gallery(west, 0, 13.55, 10);
    for (const s of signs) gallery(west, s * 14.3, 11.55, 8);
  }

  function belfry(p: Face, front: boolean, half: number): void {
    for (const s of signs) {
      const x = 2.49 * s;
      if (!full) {
        lancet(p, dark, x, 46.03, 58.44, 2.68, 2.32, 0.04);
        continue;
      }
      archWall(out, stone, p(x - 2.49, 45, 0), p(x + 2.49, 45, 0), {
        kind: "pointed", width: 4.82, spring: 14.88, rise: 3.61, top: 21.47, depth: 0,
      }, detail);
      arch(p, x, 45.02, 58.44, 2.24, 2.32, -1.64, [
        [0.04, -1.29, shade, 0.74, 0.06], [0.17, -1.13, stone, 1, 0.18], [0.24, -1.18, carved, 0.8, 0.24],
        [0.32, -0.92, edge, 1, 0.36], [0.45, -0.87, stone, 1, 0.54], [0.53, -0.78, shade, 0.76, 0.61],
        [0.69, -0.49, edge, 1, 0.82], [0.8, -0.52, carved, 0.88, 0.94], [0.95, -0.24, stone, 1, 1.08],
        [1.1, -0.12, edge, 1, 1.22], [1.19, -0.14, carved, 0.8, 1.31], [1.29, 0, stone, 1, 1.44],
        [1.37, 0.17, edge, 1, 1.44], [1.43, -0.04, stone, 1, 1.44],
      ], front ? 8 : 5);
      lancet(p, dark, x, 45.01, 58.44, 2.26, 2.33, -1.65, 8);
      for (let i = 0; i < 6; i++) {
        const y = 46.04 + i * 2.02;
        out.quad("ndmIron", p(x - 1.12, y, -1.24), p(x + 1.12, y, -1.24),
          p(x + 1.12, y + 1.59, -1.63), p(x - 1.12, y + 1.59, -1.63), 0.69);
        pane(p, dark, x, 2.24, y - 0.16, y, -1.24);
        if (front) for (let j = -5; j <= 5; j++) {
          const u = x + j * 0.19;
          out.tri(ridge, p(u - 0.076, y, -1.23), p(u, y - 0.13, -1.21), p(u + 0.076, y, -1.23));
        }
      }
      for (const k of signs) {
        for (let i = 0; i < 3; i++) {
          const u = x + k * (1.37 + i * 0.46);
          const z = -1.06 + i * 0.49;
          const top = 58.77 + i * 0.49;
          out.tube(edge, p(u, 45.1, z), p(u, top, z), 0.235);
          block(p, carved, u, 0.35, top - 0.33, top, z - 0.1, z + 0.21);
        }
      }
      const pier = s * (half - 1.08);
      block(p, stone, s * (half + 4.98) / 2, half - 4.98, 45, 66.47, -2.09, 0);
      block(p, stone, pier, 1.81, 45, 62.07, -0.22, 0.51);
      for (let j = -2; j <= 2; j++) {
        const u = pier + j * 0.44;
        const d = 0.67 - Math.abs(j) * 0.08;
        out.tube(j % 2 ? stone : edge, p(u, 45, d), p(u, 61.78, d), 0.37);
        peak(p, edge, u, 61.74, d, 0.24, 1.31);
        if (front && j % 2) for (let i = 0; i < 35; i++) {
          const y = 46.1 + i * 0.44;
          out.tri(carved, p(u - 0.115, y, d + 0.16), p(u + 0.115, y, d + 0.16), p(u, y + 0.23, d + 0.3));
        }
      }
      arch(p, pier, 61.77, 61.77, 1.56, 1.91, 0.02, [[0, 0.82, carved], [0.23, 0.91, edge]], 5);
      peak(p, edge, pier, 63.64, 0.76, 0.26, 1.23);
      spout(p, pier, 62.17, 0.56, 1.41);
      if (front) for (const [u, v] of archHead("pointed", 5.12, 3.75, 10)) {
        peak(p, carved, x + u, 59.82 + v, 0.13, 0.142, 0.34);
      }
    }
    if (!full) return;
    course(p, 0, 13.82, 64.34, 0.38, 0.18);
    for (let j = -8; j <= 8; j++) {
      const u = j * 0.746;
      out.beam(carved, p(u, 64.61, 0.01), p(u, 66.42, 0.53), 0.23, 0.34);
      rib(p, stone, u, 66.02, u, 66.39, 0.22, 0.35, 0.56);
    }
    course(p, 0, 2 * half, 66.45, 0.61, 0.41);
    railing(p, 0, 2 * half - 0.31, 66.97, 0.27, 22, 1.26);
    for (const s of signs) spout(p, s * 3.51, 66.74, 0.45, 1.29);
  }

  function tower(s: number): void {
    const x = 14.3 * s;
    const z = 53.48;
    const r = 6.84;
    const half = s < 0 ? 7.81 : 7.43;
    out.box(stone, [x - 6.88, 34.4, 44], [x + 6.88, 45, 59.81], 0.9);
    const core = full ? 5.17 : r;
    out.box(full ? dark : stone, [x - core, 45, z - core], [x + core, 66.49, z + core]);
    out.box(stone, [x - half, 66.46, z - 7.38], [x + half, full ? 67 : 69, z + 7.38]);
    for (const k of signs) {
      belfry(face(x, z + r * k, 0, k), k > 0, half);
      belfry(face(x + r * k, z, k, 0), false, 7.38);
      for (const j of signs) {
        block(west, stone, x + k * (half - 0.65), 1.3, 45, 66.5, z + j * 6.47 - 63.31, z + j * 6.47 - 61.69);
        if (full) block(west, carved, x + k * (half - 0.42), 0.81, 66.91, 68.31, z + j * 6.97 - 62.91, z + j * 6.97 - 62.09);
      }
    }
    if (!full) return;
    const side = face(22.76 * s, 53.36, s, 0);
    gallery(side, 0, 16.54, 10);
    for (const k of signs) {
      const u = x + k * 2.58;
      ring(west, dark, u, 40.38, 0, -2.64, 1.11, -2.64, 20);
      ring(west, carved, u, 40.38, 1.1, -2.64, 1.39, -2.44, 20);
      for (const j of signs) lancet(west, dark, u + j * 0.56, 34.67, 38.1, s < 0 ? 0.39 : 0.91, 0.68, -2.62);
    }
    for (let j = -1; j <= 1; j++) {
      const u = j * 6.01;
      block(side, stone, u, 1.45, 0, 34.42, -1.08, 0.98);
      block(side, stone, u, 1.16, 34.4, 45.21, -2.19, 0.47);
      for (const y of [8.52, 15.5, 20.15, 33.98]) course(side, u, 1.72, y, 1.02, 0.29);
    }
    for (const k of signs) {
      const u = 3 * k;
      for (const y of [2.8, 21.35]) windowBay(side, u, 4.13, y, y + 10.88, 0.51);
      const rear = face(x, 44, 0, -1);
      windowBay(rear, k * 3.02, 4.44, 23.46, 32.87, 0.04);
      windowBay(rear, k * 3.02, 3.42, 35.36, 43.57, 0.04);
    }
    const turret = x + s * 5.76;
    out.turned(stone, [[0.99, 66.98], [0.99, 67.98], [1.08, 68.12], [0.23, 68.78], [0.12, 68.82], [0, 69]], turret, z + 5.7, 12);
  }

  function windowBay(p: Face, x: number, w: number, y: number, top: number, z: number): void {
    const rise = Math.min(w * 0.71, (top - y) * 0.34);
    const spring = top - rise;
    lancet(p, glass, x, y, spring, w, rise, z);
    if (!full) return;
    arch(p, x, y, spring, w, rise, z, [[0.095, z + 0.25, carved, 0.64], [0.24, z + 0.33, edge], [0.32, z - 0.03, stone]], 3);
    rib(p, edge, x, y, x, spring - w * 0.1, z, 0.137, 0.21);
    for (const s of signs) {
      arch(p, x + s * w / 4, spring - w * 0.34, spring - w * 0.34, w * 0.46, w * 0.37, z + 0.165,
        [[0.104, z + 0.205, stone]], 4);
      pane(p, "ndmIron", x + s * w / 4, 0.05, y, spring - 0.15, z + 0.05);
    }
    ring(p, stone, x, spring + rise * 0.27, w * 0.166, z + 0.08, w * 0.21, z + 0.19, 12);
    for (let i = 1; i < 7; i++) {
      const v = y + (spring - y) * i / 7;
      pane(p, "ndmIron", x, w, v, v + 0.061, z + 0.038);
    }
    block(p, edge, x, w + 0.61, y - 0.18, y, z - 0.06, z + 0.4);
  }

  // The long flyers clear both aisle roofs in one sweep.
  function flyer(p: Face): void {
    const n = full ? 10 : 2;
    const at = (i: number, s: number, top: boolean) => {
      const angle = i * 1.35 / n;
      const u = Math.sin(angle) / Math.sin(1.35);
      const low = 30.19 - 10.88 * (1 - Math.cos(angle)) / (1 - Math.cos(1.35));
      const high = 32.42 - 9.88 * u ** 2;
      return p(s * 0.49, top ? high : low, 7.05 + u * 13.88);
    };
    for (let i = 0; i < n; i++) {
      const j = i + 1;
      for (const s of signs) {
        const a = s > 0 ? i : j;
        const b = s > 0 ? j : i;
        out.quad(stone, at(a, s, false), at(a, s, true), at(b, s, true), at(b, s, false), 0.963 + 0.035 * Math.cos(8 * i));
      }
      out.quad(edge, at(i, -1, true), at(j, -1, true), at(j, 1, true), at(i, 1, true));
      out.quad(carved, at(i, 1, false), at(j, 1, false), at(j, -1, false), at(i, -1, false), 0.77);
      if (full) out.beam(edge, at(i, 0, true), at(j, 0, true), 1.21, 0.235, [0, 1, 0]);
    }
    block(p, stone, 0, 1.65, 0, 23.33, 19.92, full ? 22.83 : 23.5);
    if (!full) {
      peak(p, stone, 0, 23.33, 21.66, 0.86, 3.96);
      return;
    }
    block(p, stone, 0, 1.87, 0, 8.51, 21.15, 23.5);
    block(p, stone, 0, 1.39, 18.12, 34.64, 6.75, 7.82);
    block(p, carved, 0, 1.52, 31.19, 31.61, 7.15, 8.04);
    for (const [y, bottom, z] of [[8.46, 8.37, 23.47], [13.77, 8.61, 23.25], [18.86, 13.92, 23.04], [23.17, 19.01, 22.83]] as const) {
      if (z < 23.47 && z > 22.83) block(p, stone, 0, 1.65, bottom, y, 22.78, z);
      block(p, y === 23.17 ? edge : carved, 0, 1.86, y, y + 0.21, 19.81, z + 0.03);
      if (y < 23) out.quad(stone, p(-0.85, y + 0.21, z + 0.03), p(0.85, y + 0.21, z + 0.03),
        p(0.82, y + 0.62, z - 0.22), p(-0.82, y + 0.62, z - 0.22));
    }
    block(p, stone, 0, 1.44, 23.38, 25.79, 19.98, 21.49);
    for (const s of signs) {
      out.tube(edge, p(s * 0.59, 23.37, 22.63), p(s * 0.59, 25.77, 22.63), 0.24);
      block(p, carved, 0.59 * s, 0.37, 25.52, 25.81, 22.41, 22.81);
      const flank = face(...([p(0, 0, 21.37)[0], p(0, 0, 21.37)[2], s * delta(p(0, 0, 0), p(1, 0, 0))[0],
        s * delta(p(0, 0, 0), p(1, 0, 0))[2]] as const));
      pane(flank, shade, 0.73 * s, 0.145, 24.07, 25.36, 0.729);
      arch(flank, -0.69 * s, 25.14, 25.14, 1.04, 0.64, 0.49, [[0, 0.71, carved], [0.14, 0.74, stone]], 3);
      out.quad(carved, p(s * 0.91, 25.76, 21.37 + s * 1.59), p(s * 0.91, 25.76, 21.37 - s * 1.59),
        p(0, 27.07, 21.37 - s * 1.59), p(0, 27.07, 21.37 + s * 1.59));
      out.tri(stone, p(-s * 0.91, 25.76, 21.37 + s * 1.59), p(s * 0.91, 25.76, 21.37 + s * 1.59), p(0, 27.07, 21.37 + s * 1.59));
    }
    arch(p, 0, 25.33, 25.33, 1.15, 0.73, 22.53, [[0, 22.91, carved], [0.16, 22.96, edge]], 4);
    lancet(p, shade, 0, 25.87, 26.03, 0.62, 0.54, 22.97, 3);
    arch(p, 0, 25.87, 26.03, 0.62, 0.54, 22.98, [[0.11, 23.07, stone]], 3);
    peak(p, stone, 0, 26.76, 22.68, 0.22, 1.12);
    spout(p, 0, 23.64, 21.47, 1.99);
  }

  function dormer(p: Face, x: number, y: number, z: number, r: number): void {
    block(p, ridge, x, r * 1.77, y - 0.07, y + r, z - 1.66 * r, z + 0.13);
    pane(p, dark, x, r * 1.34, y, y + r * 0.94, z + 0.15);
    out.tri(ridge, p(x - r, y + r, z + 0.21), p(x + r, y + r, z + 0.21), p(x, y + r * 2.34, z + 0.21));
    for (const s of signs) {
      const a = s > 0 ? z + 0.21 : z - r * 1.96;
      const b = s > 0 ? z - r * 1.96 : z + 0.21;
      out.quad(lead, p(x + s * r, y + r, a), p(x + s * r, y + r, b), p(x, y + r * 2.34, b), p(x, y + r * 2.34, a));
    }
  }

  function crest(p: Face, span: number): void {
    const n = Math.ceil(span / 0.68);
    for (let j = 0; j < n; j++) {
      const u = span * ((j + 0.5) / n - 0.5);
      out.tri(ridge, p(u - 0.12, 45.2, 0), p(u + 0.12, 45.2, 0), p(u, 45.98, 0));
      ring(p, ridge, u, 45.49, 0.179, 0.01, 0.266, 0.034, 6);
    }
  }

  function bay(p: Face, span: number, radial: boolean): void {
    const half = (r: number) => radial ? r * Math.sin(pi / 16) : span / 2;
    const d = (r: number) => radial ? r * Math.cos(pi / 16) : r;
    for (const [r, y, top, next, up] of [[21.38, 0, 12.75, 14.47, 16.34], [14.47, 16.34, 19.87, 7.35, 22.38],
      [7.35, 22.38, 35.23, 0, 45.24]] as const) {
      const w = half(r);
      const z = d(r);
      const inner = half(next);
      pane(p, stone, 0, w * 2, y, top, z);
      if (inner === 0) out.tri(lead, p(-w, top, z), p(w, top, z), p(0, up, 0));
      else out.quad(lead, p(-w, top, z), p(w, top, z), p(inner, up, d(next)), p(-inner, up, d(next)));
      if (r === 21.38 || r === 7.35) {
        const n = radial && r > 20 ? 2 : 1;
        for (let j = 0; j < n; j++) {
          windowBay(p, w * ((2 * j + 1) / n - 1), w * 1.36 / n, y + (y ? 0.84 : 2.52), top - 0.91, z + 0.03);
        }
      }
      if (!full) continue;
      block(p, edge, 0, 2 * w + 0.09, top - 0.29, top + 0.03, z - 0.17, z + 0.31);
      block(p, carved, 0, 2 * w, top - 0.51, top - 0.28, z - 0.08, z + 0.16, 0.79);
      if (r === 14.47) {
        for (const s of signs) lancet(p, glass, s * w * 0.38, 16.7, 18.33, w * 0.46, 0.81, z + 0.026);
      }
      const strips = Math.ceil(w * 2.12);
      for (let j = 0; j < strips; j++) {
        const u = j * 2 / strips - 1;
        out.rib(ridge, p(w * u, top, z), p(inner * u, up, d(next)), 0.048, 0.066, [0, 1, 0]);
      }
      if (r === 7.35) {
        for (let j = 1; j < 6; j++) {
          const t = j / 6;
          const a = w + (inner - w) * t;
          const v = top + (up - top) * t;
          const b = z * (1 - t);
          out.rib(lead, p(-a, v, b), p(a, v, b), 0.062, 0.052, [0, 1, 0]);
        }
        if (!radial) {
          dormer(p, 0, 36.28, 6.61, 0.69);
          const normal = delta(p(0, 0, 0), p(0, 0, 1));
          if (normal[0] > 0) crest(p, span);
        }
      }
    }
  }

  function church(): void {
    for (const s of signs) {
      for (const [a, b, count] of [[4, 44, 7], [apse, -12, 5]] as const) {
        const span = (b - a) / count;
        for (let i = 0; i < count; i++) {
          bay(face(0, a + span * (i + 0.5), s, 0), span, false);
          if (i || a > 0) flyer(face(0, a + i * span, s, 0));
        }
        if (a === apse) flyer(face(0, b, s, 0));
      }
    }
    for (let i = 0; i <= 8; i++) {
      const t = pi / 2 + i * pi / 8;
      flyer(face(0, apse, Math.sin(t), Math.cos(t)));
      if (i < 8) bay(face(0, apse, Math.sin(t + pi / 16), Math.cos(t + pi / 16)), 0, true);
    }
    for (const s of signs) {
      const p = face(0, crossing, s, 0);
      out.quad(lead, p(-8, 35.23, 7.35), p(8, 35.23, 7.35), p(8, 45.24, 0), p(-8, 45.24, 0));
      if (full) for (let j = -8; j < 8; j++) out.rib(ridge, p(j, 35.23, 7.35), p(j, 45.24, 0), 0.05, 0.068, [0, 1, 0]);
    }
    const gable = face(0, 44);
    pane(gable, stone, 0, 14.7, 34.4, 35.23, 0);
    out.tri(stone, gable(-7.35, 35.23, 0), gable(7.35, 35.23, 0), gable(0, 45.24, 0));
    if (full) {
      ring(gable, glass, 0, 38.31, 0, 0.03, 2.16, 0.03, 24);
      ring(gable, edge, 0, 38.31, 2.16, 0.03, 2.45, 0.26, 24);
    }
  }

  function transept(s: number): void {
    const p = face(0, crossing, s, 0);
    const wall = face(s * 22.74, crossing, s, 0);
    block(p, stone, 0, 16, 0, 35.21, 0, full ? 20.32 : 22.74);
    if (full) {
      block(p, stone, 0, 16, 15.48, 35.21, 20.32, 22.74);
      portal(wall, 0, 16, false, true);
    } else lancet(wall, shade, 0, 0, 5.8, 9.9, 7.74, 0.03);
    out.tri(stone, wall(-8, 35.21, 0), wall(8, 35.21, 0), wall(0, 46.66, 0));
    rose(wall, 0, 27.38, 6.38, 0.035, true);
    for (const k of signs) {
      const a = k > 0 ? 22.74 : 0;
      const b = k > 0 ? 0 : 22.74;
      out.quad(lead, p(k * 8, 35.21, a), p(k * 8, 35.21, b), p(0, 45.24, b), p(0, 45.24, a));
      const u = k * 7.78;
      block(wall, stone, u, 1.66, 0, 36.13, -2.78, 1.26);
      peak(wall, stone, u, 36.13, 0.36, 0.78, 5.72);
      if (!full) continue;
      for (const y of [7.7, 15.48, 19.83, 34.91]) course(wall, u, 1.91, y, 1.16, 0.25);
      for (const j of signs) out.tube(edge, wall(u + j * 0.58, 20, 1.14), wall(u + j * 0.58, 36.09, 1.14), 0.22);
      out.stick(edge, wall(8 * k, 35.17, 0.21), wall(0, 46.66, 0.21), 0.36, 0.43);
      for (let j = 1; j < 14; j++) peak(wall, carved, k * 8 * j / 14, 46.66 - 11.45 * j / 14, 0.22, 0.19, 0.68);
      for (let j = 0; j < 23; j++) {
        out.rib(ridge, p(k * 8, 35.21, j), p(0, 45.24, j), 0.062, 0.087, [0, 1, 0]);
      }
      const slope = face(11.37 * s, crossing, 0, -s * k);
      if (s > 0 && k < 0) {
        dormer(slope, 2.49, 35.36, 8.14, 1.59);
        block(slope, ridge, 2.49, 2.69, 36.41, 38.88, 4.72, 8.38);
        ring(slope, stone, 2.49, 37.62, 0, 8.41, 1.03, 8.41, 32);
        ring(slope, "ndmIron", 2.49, 37.62, 1.02, 8.42, 1.15, 8.49, 32);
        for (let i = 0; i < 12; i++) {
          const t = i * pi / 6;
          rib(slope, ridge, 2.49 + 0.83 * Math.cos(t), 37.62 + 0.83 * Math.sin(t),
            2.49 + Math.cos(t), 37.62 + Math.sin(t), 8.42, 0.058, 0.026);
        }
        rib(slope, dark, 2.49, 37.62, 2.49, 38.46, 8.45, 0.083, 0.04);
        rib(slope, dark, 2.49, 37.62, 3.04, 37.31, 8.45, 0.098, 0.04);
        for (const j of signs) out.stick(ridge, slope(2.49 + j * 1.63, 38.78, 8.45), slope(2.49, 41.26, 8.45), 0.21);
        out.tri(lead, slope(0.86, 38.78, 8.39), slope(4.12, 38.78, 8.39), slope(2.49, 41.26, 8.39));
      } else dormer(slope, 0, 36.29, 7.18, 0.87);
      if (k < 0) crest(slope, 22.74);
    }
    if (!full) return;
    for (const y of [15.52, 19.92, 35.08]) course(wall, 0, 16.43, y, 0.51, 0.24);
    for (let j = -5; j <= 5; j++) {
      const u = j * 1.16;
      lancet(wall, glass, u, 15.95, 18.69, 0.93, 0.92, 0.043);
      arch(wall, u, 15.95, 18.69, 0.93, 0.92, 0.052, [[0.099, 0.28, edge]], 4);
    }
    for (let j = -4; j <= 4; j++) {
      const u = 1.23 * j;
      const y = 43.39 - 1.47 * Math.abs(u);
      lancet(wall, shade, u, 35.58, y, 0.96, 0.92, 0.03);
      arch(wall, u, 35.58, y, 0.96, 0.92, 0.06, [[0.14, 0.34, edge]], 3);
    }
    ring(wall, glass, 0, 39, 0, 0.36, 2.18, 0.36, 24);
    ring(wall, edge, 0, 39, 2.18, 0.37, 2.45, 0.56, 24);
    railing(wall, 0, 14.6, 35.38, 0.26, 19, 1.27);
    peak(wall, edge, 0, 46.37, 0, 0.31, 1.91);
  }

  // Two open octagonal stages below the needle, with the apostles on the four valleys.
  function spire(): void {
    const at = (i: number, r: number, y: number): Vec3 => [r * Math.sin(i * pi / 4), y, crossing + r * Math.cos(i * pi / 4)];
    const foot = 60.2;
    const radius = (y: number) => 1.99 - (y - foot) * 0.058;
    out.turned(ridge, [[3.34, 39], [3.34, 47.65], [3.61, 48.06], [3.61, 48.37]], 0, crossing, 8);
    if (!full) {
      out.turned(ridge, [[3.53, 48.36], [3.29, 54.2], [2.72, foot], [2, 62], [0.23, 91.34], [0, 96]], 0, crossing, 8);
      for (let j = 0; j < 8; j++) {
        const [x, , z] = at(j, 3.06, foot);
        peak(face(x, z), ridge, 0, 57.36, 0, 0.57, 6.86);
      }
      return;
    }
    out.turned(ridge, [[3.57, 54.05], [3.68, 54.42], [3.33, 54.61], [0, 54.61]], 0, crossing, 8);
    out.turned(lead, [[2.73, 58.67], [3.11, 59.8], [2.57, foot], [1.99, foot], [radius(91), 91]], 0, crossing, 8);
    for (let i = 0; i < 8; i++) {
      const t = (i + 0.5) * pi / 4;
      const p = face(0, crossing, Math.sin(t), Math.cos(t));
      for (let j = 0; j < 6; j++) {
        const y = 42.13 + j * 0.94;
        for (const k of [-1, 0, 1]) {
          const u = k * 0.84;
          const a = p(u - 0.42, y, 3.1);
          const b = p(u, y - 0.47, 3.1);
          const c = p(u + 0.42, y, 3.1);
          const d = p(u, y + 0.47, 3.1);
          const boss = p(u, y, 3.18);
          out.tri(ridge, a, b, boss, 0.73);
          out.tri(ridge, b, c, boss);
          out.tri(lead, c, d, boss, 0.82);
          out.tri(lead, d, a, boss, 0.69);
        }
      }
      for (const [y, top, r, w] of [[48.36, 54.11, 3.04, 2.53], [54.6, 59.83, 2.61, 2.18]] as const) {
        const q: Face = (x, v, d) => p(x, v, r + d);
        archWall(out, ridge, q(-w / 2, y, 0), q(w / 2, y, 0), {
          kind: "pointed", width: w * 0.77, spring: 3.08, rise: 1.43, top: top - y, depth: 0.34,
        }, detail);
        arch(q, 0, y, y + 3.08, w * 0.77, 1.43, 0, [[0.097, 0.12, lead]], 5);
        ring(q, lead, 0, y + 3.65, 0.38, 0.05, 0.49, 0.14, 12);
        out.tube(ridge, q(0, y, 0), q(0, y + 3.24, 0), 0.12);
        for (const s of signs) arch(q, s * w * 0.19, y + 2.67, y + 2.67, w * 0.36, 0.69, -0.06, [[0.09, 0.05, ridge]], 4);
        block(q, ridge, 0, w + 0.13, y + 0.81, y + 0.94, -0.06, 0.21);
        for (let j = -3; j <= 3; j++) out.tube(lead, q(j * w / 7, y, 0.1), q(j * w / 7, y + 0.84, 0.1), 0.073);
      }
      const [x, , z] = at(i, 3.26, 54);
      out.turned(ridge, [[0.221, 47.64], [0.26, 54.33], [0.15, 58.67], [0.39, 59.33], [0.076, 64.76], [0, 65.09]], x, z, 6);
      for (let j = 0; j < 5; j++) {
        const y = 59.54 + j;
        out.turned(lead, [[0.36 - 0.043 * j, y], [0.428 - 0.043 * j, y + 0.15], [0.24 - 0.04 * j, y + 0.28]], x, z, 6);
      }
      for (const s of signs) out.stick(ridge, p(s * 1.09, 59.61, 2.65), p(0, 63.18, 2.42), 0.14);
      ring(p, ridge, 0, 60.63, 0.36, 2.53, 0.51, 2.65, 12);
      out.tube(ridge, at(i, 2.015, foot), at(i, 0.22, 91), 0.093);
      for (let j = 0; j < 12; j++) {
        const y = 64.7 + 2.03 * j;
        const r = radius(y);
        out.stick(ridge, at(i, r, y - 0.44), at(i, r + 0.31, y + 0.13), 0.093);
        out.stick(ridge, at(i, r + 0.31, y + 0.13), at(i, r + 0.43, y - 0.016), 0.097);
        const u = r * Math.sin(pi / 8);
        const d = r * Math.cos(pi / 8) + 0.026;
        for (const s of signs) {
          const a = p(s * u, y, d);
          const b = p(0, y - 1.38, d + 0.074);
          const c = p(0, y - 1.47, d + 0.081);
          const e = p(s * u, y - 0.09, d + 0.005);
          if (s > 0) out.quad(ridge, a, b, c, e);
          else out.quad(ridge, e, c, b, a);
        }
      }
      if (i % 2) {
        for (let j = 0; j < 4; j++) {
          const r = 4.09 + 1.31 * j;
          const y = 48.21 - 1.96 * j;
          const [a, , b] = at(i, r, y);
          out.turned(ridge, [[0.34, y - 7.78], [0.34, y - 0.48], [0.61, y - 0.21], [0.61, y], [0, y]], a, b, 6);
          figure(out, "ndmCopper", [a, y, b], j === 3 ? 2.08 : 3.04, i * pi / 4, detail, j === 1 ? "out" : "down");
          if (j) out.stick(ridge, at(i, r, y - 0.31), at(i, r - 1.31, y + 0.42), 0.37, 0.28);
        }
      }
    }
    out.turned(ridge, [[0.21, 90.94], [0.58, 91.17], [0.63, 91.51], [0.14, 91.79], [0.057, 95.64]], 0, crossing, 12);
    out.stick(ridge, [-0.72, 95.11, crossing], [0.72, 95.11, crossing], 0.078);
    out.turned("ndmGilt", [[0.056, 95.6], [0.19, 95.79], [0, 96]], 0, crossing, 8);
  }

  church();
  facade();
  for (const s of signs) {
    tower(s);
    transept(s);
  }
  spire();
  return out.done();
}

export const notreDame: Landmark = {
  id: "notre-dame",
  name: { en: "Notre-Dame de Paris", ja: "パリのノートルダム大聖堂" },
  place: { en: "Paris, France", ja: "フランス・パリ" },
  year: 1345,
  status: "real",
  height: 96,
  heights: { architectural: 96 },
  heightSource: { en: "English Wikipedia: spire 96 m", ja: "ウィキペディア英語版：尖塔96m" },
  at: { lon: 2.35, lat: 48.853 },
  turn: 295,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by P e z i (CC BY-SA 3.0), Benh LIEU SONG (CC BY-SA 3.0), Georges Redon (Public domain), Mbzt (CC BY-SA 3.0), cjuneau (CC BY 2.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのP e z i（CC BY-SA 3.0）、Benh LIEU SONG（CC BY-SA 3.0）、Georges Redon（パブリックドメイン）、Mbzt（CC BY-SA 3.0）、cjuneau（CC BY 2.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "We followed the west towers, carved entrances, rose window, gallery railings, buttress tops and spire in the pictures.",
      ja: "写真や絵を見ながら、西の二つの塔、入り口の彫刻、バラ窓、回廊の手すり、屋根を支える柱の上の部分と尖塔をなぞりました。",
    },
  },
  tags: ["monument", "cathedral", "paris", "france"],
  setting: { surroundings: "waterfront", light: "flood", lamp: "#ffc978" },
  build,
};
