import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import { archWall } from "../parts/arch.ts";
import { column } from "../parts/column.ts";
import { figure } from "../parts/monument.ts";
import type { Detail, Landmark } from "../types.ts";

const stone = "buckinghamPalacePortland";
const trim = "buckinghamPalaceDressings";
const base = "buckinghamPalaceRustication";
const shadow = "buckinghamPalaceUndercut";
const slate = "buckinghamPalaceSlate";
const lead = "buckinghamPalaceLead";
const sash = "buckinghamPalaceSash";
const glass = "buckinghamPalaceGlass";
const iron = "buckinghamPalaceIron";
const gold = "buckinghamPalaceGilt";
const marble = "buckinghamPalaceMarble";
const bronze = "buckinghamPalaceBronze";
const gravel = "buckinghamPalaceGravel";
const sides = [-1, 1];
const pi = Math.PI;
const gateZ = 94;
const memorialZ = 150;
const height = 24;

type Face = (x: number, y: number, z: number) => Vec3;

function face(x: number, z: number, nx = 0, nz = 1): Face {
  return (u, y, d) => [x + u * nz + d * nx, y, z - u * nx + d * nz];
}

function panel(out: Builder, p: Face, m: MaterialName, x: number, w: number, y: number, h: number, z: number, shade = 1): void {
  const a = p(x - w / 2, y, z);
  const b = p(x + w / 2, y, z);
  out.pane(m, a, [b[0] - a[0], 0, b[2] - a[2]], [0, h, 0], shade);
}

function block(out: Builder, p: Face, m: MaterialName, x: number, w: number, y: number, top: number, back: number, front: number, shade = 1): void {
  const a = p(x - w / 2, y, back);
  const b = p(x + w / 2, y, back);
  const c = p(x - w / 2, y, front);
  out.block(m, a, [b[0] - a[0], 0, b[2] - a[2]], [0, top - y, 0], [c[0] - a[0], 0, c[2] - a[2]], shade);
}

function roundel(out: Builder, p: Face, m: MaterialName, x: number, y: number, z: number, r: number, h: number, n = 16): void {
  const at = (i: number, k: number, d: number) => p(x + r * k * Math.cos(2 * pi * i / n), y + h * k * Math.sin(2 * pi * i / n), z + d * r);
  for (let i = 0; i < n; i++) {
    out.quad(m, at(i, 1, 0), at(i + 1, 1, 0), at(i + 1, 0.79, 0.29), at(i, 0.79, 0.29), 0.86);
    out.quad(m, at(i, 0.79, 0.29), at(i + 1, 0.79, 0.29), at(i + 1, 0.6, 0.1), at(i, 0.6, 0.1), 0.7);
    out.tri(m, at(i, 0.6, 0.1), at(i + 1, 0.6, 0.1), at(0, 0, 0.37));
  }
}

function pediment(out: Builder, p: Face, w: number, y: number, h: number, full: boolean): void {
  const r = w / 2;
  const a = p(-r, y, 0);
  const b = p(r, y, 0);
  const c = p(0, y + h, 0);
  out.tri(stone, a, b, c, 0.68);
  const back = w > 16 ? -2.8 : -2.1;
  out.quad(lead, a, c, p(0, y + h, back), p(-r, y, back));
  out.quad(lead, c, b, p(r, y, back), p(0, y + h, back));
  out.tri(stone, p(r, y, back), p(-r, y, back), p(0, y + h, back));
  if (!full) return;
  block(out, p, trim, 0, w + 0.32, y - 0.17, y + 0.06, -0.6, 0.39);
  const crest = h * 0.235;
  roundel(out, p, trim, 0, y + h * 0.4, 0.01, crest, crest * 1.16, 24);
  if (w > 16) {
    const at = (u: number, v: number, d: number) => p(u * crest, y + v * crest, d);
    for (let j = -3; j <= 3; j++) {
      const u = j * 0.16;
      out.quad(stone, at(u - 0.08, 1.14 + u * u, 0.34), at(u + 0.08, 1.14 + u * u, 0.34),
        at(u + 0.08, 2.21, 0.38), at(u - 0.08, 2.21, 0.38), j % 2 ? 0.77 : 1);
      out.tri(trim, at(u - 0.14, 2.56, 0.19), at(u + 0.14, 2.56, 0.19), at(u * 1.25, 2.94 - u * u, 0.24));
    }
    block(out, p, trim, 0, crest * 1.22, y + 2.43 * crest, y + 2.58 * crest, 0, 0.29);
  }
  for (const s of sides) {
    const edge = (t: number, dy: number, d: number) => p(s * r * t, y + h * (1 - t) + dy, d);
    for (const [dy, d, size, m] of [[-0.38, 0.06, 0.22, shadow], [-0.26, 0.19, 0.12, trim], [-0.1, 0.24, 0.23, stone], [0.04, 0.29, 0.11, lead]] as const) {
      out.stick(m, edge(-0.005, dy, d), edge(1.015, dy, d), 2 * d + 0.02, size, [0, 1, 0]);
    }
    const count = Math.round(r / 0.34);
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      block(out, p, trim, s * t * r, 0.16, y + h * (1 - t) - 0.45, y + h * (1 - t) - 0.27, 0.04, 0.22);
    }
    const at = (u: number, v: number, z: number) => p(u * s * crest, y + v * crest, z * crest);
    for (const [u, v, end, top, size] of [
      [0.9, 0.7, 2.18, 1.72, 0.44], [2.18, 1.72, 1.86, 2.12, 0.34],
      [1.79, 1.47, 1, 1.97, 0.18], [1.22, 1.06, 2.46, 0.32, 0.24],
      [2.07, 1.4, 3.18, 0.68, 0.21], [0.42, 0.33, 3.94, 0.41, 0.18],
    ]) {
      out.tube(trim, at(u!, v!, 0.16), at(end!, top!, 0.16), crest * size!);
    }
    roundel(out, p, trim, s * 1.83 * crest, y + 2.03 * crest, 0.02, crest * 0.34, crest * 0.43, 8);
    for (let i = 0; i < 5; i++) {
      const u = 2.6 + 0.55 * i;
      out.tri(trim, at(u - s * 0.38, 0.31, 0.06), at(u + s * 0.38, 0.31, 0.06), at(u + 0.53, 1.32 - i * 0.16, 0.29));
    }
    roundel(out, p, stone, s * 2.84 * crest, y + crest * 0.83, 0.04, crest * 0.49, crest * 0.44, 10);
    for (let i = 0; i < 8; i++) {
      const t = i * pi / 4;
      const leaf = (a: number, k: number) => at(1.64 + k * Math.cos(a), 1.26 + k * Math.sin(a), 0.28);
      out.tri(trim, leaf(t - s * 0.31, 0.24), leaf(t, 0.79), leaf(t + s * 0.31, 0.24));
    }
  }
}

function windowBay(out: Builder, p: Face, x: number, y: number, w: number, h: number, full: boolean, east: boolean): void {
  const tint = 1.04 + 0.28 * Math.sin(x * 2.71 + y * 0.83);
  if (!full) {
    panel(out, p, glass, x, w, y, h, 0.04);
    return;
  }
  const top = y + h;
  panel(out, p, shadow, x, w + 0.42, y - 0.14, h + 0.36, 0.042, 0.54);
  panel(out, p, sash, x, w + 0.11, y - 0.055, h + 0.11, 0.054);
  panel(out, p, glass, x, w, y, h, 0.063, tint);
  const short = h < 1;
  const bars = h > 3 ? 4 : 6;
  panel(out, p, sash, x, h > 3 ? 0.092 : 0.045, y, h, 0.079);
  if (!short) {
    for (let i = 1; i < bars; i++) {
      panel(out, p, sash, x, w, y + h * i / bars, i === 3 ? 0.075 : 0.023, 0.086, i === 3 ? 1 : 0.74);
    }
    for (const s of sides) panel(out, p, sash, x + s * w / 4, 0.022, y, h, 0.076);
    if (east) {
      panel(out, p, glass, x, w, top - h / bars + 0.078, h / bars - 0.08, 0.071, tint * 0.58);
      for (const s of sides) {
        const u = x + s * (w / 2 + 0.077);
        const near = s > 0 ? 0.18 : 0.06;
        const far = s > 0 ? 0.06 : 0.18;
        out.quad(base, p(u, y, near), p(u, top, near), p(u, top, far), p(u, y, far), 0.63);
      }
    }
  }
  if (!east) {
    panel(out, p, trim, x, w + 0.54, y - 0.17, 0.115, 0.09);
    panel(out, p, trim, x, w + 0.56, top + 0.1, 0.19, 0.08);
    return;
  }
  for (const s of sides) {
    block(out, p, stone, x + s * (w / 2 + 0.18), 0.21, y - 0.14, top + 0.25, -0.02, 0.18);
    panel(out, p, trim, x + s * (w / 2 + 0.12), 0.055, y - 0.08, h + 0.24, 0.191);
  }
  block(out, p, trim, x, w + 0.64, y - 0.23, y - 0.09, 0, 0.29);
  block(out, p, stone, x, w + 0.59, top + 0.09, top + 0.29, 0, 0.21, 0.92);
  if (short || y < 4) return;
  block(out, p, shadow, x, w + 0.68, top + 0.29, top + 0.39, 0, 0.28);
  block(out, p, trim, x, w + 0.85, top + 0.39, top + 0.52, 0, 0.35);
  if (y > 11 && (Math.abs(x) > 0.1 || w < 1.45)) return;
  const head = top + 0.52;
  const half = w / 2 + 0.64;
  const n = y > 11 ? 8 : 2;
  const apex = (i: number, d: number) => {
    const t = 2 * i / n - 1;
    return p(x + t * half, head + 0.61 * (1 - t * t), d);
  };
  for (let i = 0; i < n; i++) {
    out.tri(base, p(x, head, 0.16), apex(i + 1, 0.16), apex(i, 0.16), 0.68);
    out.stick(trim, apex(i, 0.21), apex(i + 1, 0.21), 0.43, 0.135);
  }
  roundel(out, p, stone, x, head + 0.16, 0.17, 0.18, 0.19, 8);
}

function pilaster(out: Builder, p: Face, x: number, w: number, full: boolean, fluted: boolean): void {
  if (!full) {
    panel(out, p, trim, x, w, 6.1, 11.65, 0.12);
    return;
  }
  block(out, p, stone, x, w, 6.1, 17.68, 0, 0.35);
  for (const [y, h, k, z] of [[6.15, 0.52, 1.32, 0.58], [6.67, 0.14, 1.23, 0.5], [6.86, 0.13, 1.13, 0.43],
    [16.31, 0.12, 1.09, 0.46], [17.36, 0.18, 1.32, 0.56], [17.54, 0.14, 1.46, 0.63]] as const) {
    block(out, p, trim, x, w * k, y, y + h, 0, z);
  }
  if (fluted) {
    for (let i = -3; i <= 3; i++) {
      const u = x + w * i / 8;
      for (const s of sides) {
        const a = u + s * 0.026;
        out.quad(stone, p(a - 0.026, 7, 0.376 - 0.024 * s), p(a + 0.026, 7, 0.376 + 0.024 * s),
          p(a + 0.026, 16.31, 0.376 + 0.024 * s), p(a - 0.026, 16.31, 0.376 - 0.024 * s), s < 0 ? 0.71 : 0.97);
      }
    }
  } else {
    for (let i = 1; i <= 11; i++) panel(out, p, base, x, w, 7 + 0.8 * i, 0.024, 0.36);
  }
  panel(out, p, shadow, x, w, 16.43, 0.93, 0.36);
  for (let i = -2; i <= 2; i++) {
    const u = x + i * w * 0.18;
    for (const s of sides) {
      out.tri(stone, p(u + (s - 1) * w * 0.064, 16.44, 0.37), p(u + (s + 1) * w * 0.064, 16.44, 0.37),
        p(u + i * 0.07, 17.32 - Math.abs(i) * 0.12, 0.64), s < 0 ? 0.73 : 1);
      out.tri(trim, p(u - 0.09, 16.61, 0.45), p(u + 0.09, 16.61, 0.45), p(u + s * 0.14, 16.92, 0.58));
    }
  }
  for (const s of sides) roundel(out, p, trim, x + s * w * 0.47, 17.16, 0.37, 0.21, 0.21, 8);
}

function balustrade(out: Builder, p: Face, w: number, y: number, bays: number): void {
  block(out, p, base, 0, w, y, y + 0.15, -0.22, 0.22);
  block(out, p, stone, 0, w, y + 0.88, y + 1.03, -0.24, 0.24, 0.83);
  block(out, p, trim, 0, w, y + 1.03, y + 1.09, -0.27, 0.27);
  const pitch = w / bays;
  for (let i = 0; i <= bays; i++) {
    const x = -w / 2 + pitch * i;
    block(out, p, stone, x, 0.66, y + 0.15, y + 0.88, -0.2, 0.2);
    if (i === bays) break;
    const count = Math.floor((pitch - 0.62) / 0.31);
    for (let j = 0; j < count; j++) {
      const u = x + 0.31 + (pitch - 0.62) * (j + 0.5) / count;
      for (const s of sides) {
        const at = (a: number, v: number) => p(u + s * a, y + v, 0.113 * s);
        for (const [lo, hi, r, t] of [[0.15, 0.32, 0.083, 0.133], [0.32, 0.68, 0.133, 0.059], [0.68, 0.88, 0.059, 0.108]] as const) {
          out.quad(trim, at(-r, lo), at(r, lo), at(t, hi), at(-t, hi));
        }
      }
      out.beam(stone, p(u, y + 0.15, 0), p(u, y + 0.88, 0), 0.16, 0.105);
    }
  }
}

// The carriage passages run through the rusticated storey into the quadrangle.
function eastRange(out: Builder, x: number, w: number, z: number, detail: Detail): void {
  const full = detail === "full";
  const centre = x === 0;
  const end = Math.abs(x) > 40;
  const pavilion = centre || end;
  const p = face(x, z);
  const r = centre ? 2.07 : 1.73;
  const spring = centre ? 2.96 : 2.5;
  const half = w / 2;
  const lip = pavilion ? 1.62 : 0.51;
  const back = 39 - z;
  block(out, p, base, 0, w, 5.65, 19.35, back, 0, pavilion ? 0.78 : 0.91);
  if (end) block(out, p, base, 0, w, 0, 5.65, back, 0);
  else {
    for (const s of sides) {
      block(out, p, base, s * (half + r + 0.85) / 2, half - r - 0.85, 0, 5.65, back, 0);
      const d = s > 0 ? 0 : back;
      archWall(out, base, p(-s * (r + 0.85), 0, d), p(s * (r + 0.85), 0, d), {
        kind: "round", width: 2 * r, spring, top: 5.65, depth: s > 0 ? -back : 0,
        reveal: shadow, revealShade: 0.29,
      }, detail);
    }
    if (full) {
      const at = (i: number, rad: number, d: number) => p(rad * Math.cos(pi * i / 17), spring + rad * Math.sin(pi * i / 17), d);
      for (let i = 0; i < 17; i++) {
        const outer = r + (i === 8 ? 0.61 : i % 2 ? 0.37 : 0.5);
        const a = i + 0.027;
        const b = i + 0.973;
        out.quad(stone, at(a, r, 0.23), at(a, outer, 0.23), at(b, outer, 0.23), at(b, r, 0.23), i % 2 ? 0.77 : 0.96);
        out.quad(base, at(a, r + 0.1, 0.24), at(a, r + 0.16, 0.24), at(b, r + 0.16, 0.24), at(b, r + 0.1, 0.24), 0.67);
        out.quad(stone, at(a, r, 0), at(a, r, 0.23), at(b, r, 0.23), at(b, r, 0), 0.7);
        out.quad(stone, at(a, outer, 0.23), at(a, outer, 0), at(b, outer, 0), at(b, outer, 0.23));
      }
      for (const s of sides) block(out, p, stone, s * (r + 0.22), 0.44, 0, spring, -0.1, 0.23);
    }
  }
  block(out, p, trim, 0, w, 5.65, 6.13, -0.5, centre ? 60 - z : lip + 0.26);
  block(out, p, trim, 0, w, 18.98, 19.49, -0.6, lip + 0.41);
  if (full) {
    for (let i = 0; i < 15; i++) {
      const y = i * 0.375;
      const gap = end ? 0 : Math.sqrt(Math.max(0, (r + 0.37) ** 2 - Math.max(0, y - spring) ** 2));
      for (const s of sides) {
        const u = s * (half + gap) / 2;
        panel(out, p, shadow, u, half - gap, y, 0.071, 0.012, 0.57);
        out.quad(stone, p(u - (half - gap) / 2, y + 0.071, 0.013), p(u + (half - gap) / 2, y + 0.071, 0.013),
          p(u + (half - gap) / 2, y + 0.124, 0.039), p(u - (half - gap) / 2, y + 0.124, 0.039), 0.76);
        panel(out, p, stone, u, half - gap, y + 0.124, 0.25, 0.039, 0.85 + Math.cos(1.81 * i) * 0.046);
      }
    }
    for (let i = 0; i < 17; i++) {
      const n = Math.ceil(w / 1.8);
      for (let j = 0; j < n; j++) {
        panel(out, p, stone, (j + 0.5) * w / n - half, w / n - 0.022, 6.14 + i * 0.67, 0.653, 0.012,
          (pavilion ? 0.81 : 0.885) + Math.sin(i * 9 + j * 31) * 0.035);
      }
    }
    for (const [y, h, d, m] of [
      [3.56, 0.12, 0.14, trim], [5.3, 0.14, 0.22, stone], [5.46, 0.19, 0.4, shadow],
      [16.12, 0.15, 0.18, stone], [17.68, 0.19, lip + 0.1, trim], [17.87, 0.69, lip, stone],
      [18.56, 0.14, lip + 0.12, trim], [18.7, 0.28, lip + 0.18, shadow], [19.44, 0.12, lip + 0.5, lead],
    ] as const) {
      if (!end && y < 5.3) {
        for (const s of sides) block(out, p, m, s * (half + r + 0.45) / 2, half - r - 0.45, y, y + h, 0, d);
      } else block(out, p, m, 0, w, y, y + h, 0, d);
    }
    const teeth = Math.floor(w / 0.36);
    for (let i = 0; i < teeth; i++) {
      const u = w * (i + 0.5) / teeth - half;
      out.rib(stone, p(u, 18.74, lip + 0.17), p(u, 18.98, lip + 0.17), 0.18, 0.16, [0, 0, 1]);
    }
    block(out, p, base, 0, w, 17.16, 17.68, 0, 0.16, 0.75);
    block(out, p, shadow, 0, w, 5.24, 5.32, 0, 0.26, 0.68);
    if (end) {
      const side = face(Math.sign(x) * 54, 48, Math.sign(x), 0);
      block(out, side, stone, 0, 18.6, 18.38, 19.48, -0.45, 0.38);
    }
  }
  const pitch = pavilion ? (centre ? 3.62 : 3.39) : w / 7;
  const count = pavilion ? 1 : 3;
  for (let i = -count; i <= count; i++) {
    const u = i * pitch;
    windowBay(out, p, u, 6.36, 1.48, 3.29, full, true);
    windowBay(out, p, u, 12.02, pavilion && i === 0 ? 1.46 : 1.38, 2.74, full, true);
    if (full) windowBay(out, p, u, 16.54, 1.27, 0.51, full, true);
    if (end || i !== 0) {
      if (end && i === 0) {
        panel(out, p, iron, 0, 1.65, 0.05, 3.24, 0.085);
        if (full) {
          for (const s of sides) {
            block(out, p, stone, 0.96 * s, 0.25, 0, 3.52, 0, 0.31);
            for (let j = 0; j < 3; j++) panel(out, p, slate, 0.4 * s, 0.61, 0.27 + j, 0.79, 0.1, 0.47);
          }
        }
      } else windowBay(out, p, u, 1.08, 1.38, 2.18, full, true);
      if (full) windowBay(out, p, u, 4.12, 1.12, 0.55, full, true);
    }
  }
  if (pavilion) {
    for (const s of sides) {
      pilaster(out, p, s * (half - 0.72), 1.29, full, false);
      for (let i = 0; i < (centre ? 2 : 1); i++) {
        const u = s * pitch * (i + 0.5);
        if (full) column(out, stone, p(u, 6.13, 0.96), 11.55, 0.66, detail, { order: "corinthian", flutes: 16, segs: 14, capital: stone });
        else block(out, p, trim, u, 1.16, 6.13, 17.68, 0, 1.53);
      }
      if (full && centre) {
        block(out, p, stone, s * 7.12, 1.76, 6.13, 17.68, 0, 1.32, 0.92);
        for (let j = 1; j < 14; j++) panel(out, p, base, s * 7.12, 1.76, 6.23 + j * 0.72, 0.026, 1.33);
        panel(out, p, base, s * 7.12, 1.51, 13.96, 1.82, 1.34, 0.75);
        roundel(out, p, trim, s * 7.12, 14.81, 1.35, 0.71, 0.86);
        for (let j = 0; j < 10; j++) {
          const t = j * pi / 5;
          const petal = (a: number, k: number) => p(s * 7.12 + k * 0.72 * Math.cos(a), 14.81 + k * 0.88 * Math.sin(a), 1.48 + 0.16 * k);
          out.tri(stone, petal(t - 0.29, 0.71), petal(t, 1.16), petal(t + 0.29, 0.71));
        }
      }
    }
    const top = centre ? height : 22.11;
    block(out, p, stone, 0, w - 0.38, 19.35, top - 0.24, back + 1.2, -0.61, 0.87);
    block(out, p, lead, 0, w - 0.13, top - 0.24, top, back + 1.08, -0.48, 0.72);
    pediment(out, face(x, z + lip + 0.16), w + 0.88, 19.5, centre ? 3.48 : 2.47, full);
    if (full) {
      block(out, p, trim, 0, w - 0.06, top - 0.74, top - 0.52, back + 1, -0.38);
      for (const s of sides) block(out, p, stone, s * (half - 2.6), 0.71, 19.46, top - 0.34, -0.71, -0.3);
    }
  } else {
    for (let i = -3; i < 3; i++) pilaster(out, p, (i + 0.5) * pitch, 1.11, full, true);
    block(out, p, stone, 0, w, 19.35, full ? 20.31 : 21.4, -0.62, 0.25, 0.9);
    if (full) {
      balustrade(out, face(x, z), w, 20.31, 7);
      block(out, p, lead, 0, w, 21.4, 21.48, -0.31, 0.31, 0.76);
    }
  }
  if (!full) return;
  if (centre) {
    balustrade(out, face(0, 59.76), 12.8, 6.13, 4);
    block(out, p, base, 0, 18.6, 5.36, 5.65, 0, 2.89, 0.78);
    block(out, p, stone, 0, 18.85, 5.76, 5.96, 2.85, 3.32);
    block(out, p, shadow, 0, 18.6, 5.66, 5.76, 2.86, 3.21);
    for (const s of sides) {
      block(out, p, stone, s * 7.85, 2.9, 6.13, 7.12, 1.45, 60 - z);
      for (let i = 0; i < 3; i++) {
        const u = s * (2.87 + i * 1.47);
        block(out, p, stone, u, 0.6, 4.55, 5.65, 0, 1.38);
        out.stick(stone, p(u, 4.51, 0.92), p(u, 5.44, 2.77), 0.61, 0.54);
        block(out, p, stone, u, 0.58, 5.03, 5.39, 1.88, 2.72);
        roundel(out, p, trim, u, 5.21, 2.73, 0.29, 0.29);
      }
    }
  } else balustrade(out, face(x, z + lip), w - 0.54, 6.13, end ? 3 : 7);
}

function roof(out: Builder, p: Face, w: number, depth: number, y: number, rise: number, full: boolean): void {
  const at = (u: number, d: number, k: number) => p(u * (w / 2 - k * 4.2), y + rise * k, d * depth * (0.5 - 0.34 * k));
  for (const s of sides) {
    out.quad(slate, at(-s, s, 0), at(s, s, 0), at(s, s, 1), at(-s, s, 1));
    out.quad(slate, at(s, s, 0), at(s, -s, 0), at(s, -s, 1), at(s, s, 1), 0.89);
  }
  out.quad(lead, at(-1, 1, 1), at(1, 1, 1), at(1, -1, 1), at(-1, -1, 1));
  if (!full) return;
  for (const s of sides) {
    for (let i = -1; i <= 1; i += 2) out.stick(lead, at(i, s, 0), at(i, s, 1), 0.13);
    out.stick(lead, at(-1, s, 1), at(1, s, 1), 0.16);
    const bays = Math.floor(w / 6);
    for (let i = 1; i < bays - 1; i++) {
      const u = w * ((i + 0.5) / bays - 0.5);
      const d = depth * s * 0.31;
      if (y > 19 && (s > 0 || i % 5 !== 3)) continue;
      if (i % 4 === 1 || y > 19) {
        block(out, p, stone, u, 2.64, y, y + rise + 1.28, d - 0.7, d + 0.7);
        block(out, p, trim, u, 2.95, y + rise + 1.11, y + rise + 1.37, d - 0.85, d + 0.85);
        for (let j = -2; j <= 2; j++) block(out, p, base, u + 0.48 * j, 0.31, y + rise + 1.37, y + rise + 1.89, d - 0.17, d + 0.17);
      } else {
        const a = p(u, 0, d);
        const b = p(u, 0, d + s);
        const q = face(a[0], a[2], b[0] - a[0], b[2] - a[2]);
        block(out, q, lead, 0, 1.85, y, y + rise * 0.85, -1.8, 0.7);
        block(out, q, slate, 0, 2.06, y + rise * 0.85, y + rise * 0.93, -1.9, 0.84);
        panel(out, q, glass, 0, 1.26, y + rise * 0.48, rise * 0.32, 0.72);
        panel(out, q, sash, 0, 0.06, y + rise * 0.48, rise * 0.32, 0.74);
      }
    }
  }
}

function rangeWindows(out: Builder, p: Face, width: number, bays: number, full: boolean, court: boolean, passages = false): void {
  if (full) {
    for (const [y, h, d, m] of [[5.42, 0.4, 0.32, trim], [11.14, 0.19, 0.19, stone],
      [15.81, 0.28, 0.24, trim], [17.75, 0.27, 0.36, shadow], [18.02, 0.36, 0.54, trim]] as const) {
      block(out, p, m, 0, width, y, y + h, 0, d);
    }
  }
  for (let i = 0; i < bays; i++) {
    const x = (i + 0.5 - bays / 2) * width / bays;
    if (full) {
      if (!passages || (Math.abs(x) > 3 && Math.abs(Math.abs(x) - 24.55) > 3)) windowBay(out, p, x, 1.34, 1.47, 2.49, full, false);
      windowBay(out, p, x, 16.44, 1.36, 0.74, full, false);
      if (i > 0 && (i % 3 === 0 || i === bays - 3)) {
        block(out, p, stone, x - width / bays / 2, 0.94, 5.82, 15.81, 0, 0.3);
      }
    }
    if (full || !court) {
      windowBay(out, p, x, 6.63, 1.68, 3.4, full, false);
      windowBay(out, p, x, 12.11, 1.56, 2.64, full, false);
    }
  }
}

function quadrangle(out: Builder, detail: Detail): void {
  const full = detail === "full";
  out.box(gravel, [-35, 0, -33], [35, 0.035, 39]);
  out.box(stone, [-54, 0, -56], [54, 18.51, -33]);
  roof(out, face(0, -44.5), 107.2, 22.3, 18.51, 3.04, full);
  roof(out, face(0, 47.4), 106, 15.3, 19.35, 0.71, full);
  for (const s of sides) {
    const p = face(44.5 * s, 3, s, 0);
    block(out, p, stone, 0, 72, 0, 18.51, -9.5, 9.5, 0.96);
    roof(out, p, 71.5, 18.4, 18.51, 2.83, full);
    rangeWindows(out, face(54 * s, 0.65, s, 0), 113.3, 27, full, false);
    rangeWindows(out, face(35 * s, 3, -s, 0), 72, 17, full, true);
    rangeWindows(out, face(0, s === 1 ? -33 : 39, 0, s), 70, 17, full, true, s < 0);
  }
  const garden = face(0, -56, 0, -1);
  rangeWindows(out, garden, 108, 25, full, false);
  block(out, garden, stone, 0, 24, 0, 5.89, 0, 3.86);
  block(out, garden, trim, 0, 24, 16.98, 18.54, 0, 3.86);
  pediment(out, face(0, -59.54, 0, -1), 24, 18.54, 3.6, full);
  for (let i = -3; i <= 3; i++) {
    const u = 3.57 * i;
    if (full) column(out, trim, garden(u, 5.89, 2.91), 11.09, 0.57, detail, { order: "ionic", segs: 10 });
    else block(out, garden, trim, u, 1.1, 5.89, 16.98, 2.36, 3.46);
    if (full) windowBay(out, face(0, -59.86, 0, -1), u, 0.46, 1.9, 3.87, true, false);
  }
}

function lamp(out: Builder, x: number, z: number, y: number, cluster: boolean): void {
  const stem = cluster ? 2.16 : 1.42;
  out.turned(iron, [[0.43, y], [0.43, y + 0.17], [0.32, y + 0.22], [0.16, y + 0.51],
    [0.105, y + 0.57], [0.14, y + 0.64], [0.078, y + 0.86], [0.067, y + stem - 0.14],
    [0.11, y + stem - 0.09], [0.09, y + stem]], x, z, 8);
  for (let i = 0; i < 24; i++) {
    const twist = (k: number, d: number) => [x + 0.083 * Math.sin(k * pi / 3),
      y + 0.81 + (stem - 0.99) * k / 24 + d, z + 0.083 * Math.cos(k * pi / 3)] as Vec3;
    out.quad(iron, twist(i, 0), twist(i + 1, 0), twist(i + 1, 0.036), twist(i, 0.036), 1.46);
  }
  for (const s of sides) {
    const q = face(x, z);
    out.tube(iron, q(0, y + 0.53, 0), q(s * 0.29, y + 0.24, 0), 0.115);
    roundel(out, q, iron, s * 0.24, y + 0.31, 0.04, 0.129, 0.125, 7);
  }
  for (const i of cluster ? [-1, 0, 1] : [0]) {
    const u = x + 0.82 * i;
    const foot = y + stem - Math.abs(i) * 0.68;
    if (i) {
      out.tube(iron, [x, y + 0.56, z], [u, foot, z], 0.091);
      out.tube(iron, [x, y + 1.03, z], [u, foot, z], 0.084);
    }
    out.turned(iron, [[0.07, foot], [0.12, foot + 0.12], [0.27, foot + 0.2], [0.27, foot + 0.26]], u, z, 6);
    out.turned("buckinghamPalaceLantern", [[0.24, foot + 0.26], [0.32, foot + 0.86]], u, z, 6);
    out.turned(iron, [[0.32, foot + 0.86], [0.4, foot + 0.91], [0.41, foot + 0.98],
      [0.28, foot + 1.01], [0.17, foot + 1.14], [0.055, foot + 1.18]], u, z, 6);
    out.turned(gold, [[0.05, foot + 1.18], [0.078, foot + 1.25], [0, foot + 1.31]], u, z, 6);
    for (let j = 0; j < 6; j++) {
      const a = j * pi / 3;
      const at = (r: number, v: number): Vec3 => [u + r * Math.sin(a), foot + v, z + r * Math.cos(a)];
      out.beam(iron, at(0.24, 0.25), at(0.33, 0.89), 0.037);
      const jewel = at(0.377, 0.914);
      out.turned(gold, [[0, foot + 0.851], [0.039, foot + 0.9], [0, foot + 0.95]], jewel[0], jewel[2], 4);
    }
  }
}

function rail(out: Builder, left: number, right: number, gate: boolean, full: boolean): void {
  const p = face((left + right) / 2, gateZ);
  const w = right - left;
  const r = w / 2;
  const centre = left < 0 && right > 0;
  const shoulder = !gate && Math.min(Math.abs(left), Math.abs(right)) === 4.24;
  const top = (x: number) => {
    if (shoulder) return 3.03 + 1.31 * ((1 - Math.sign(left) * x / r) / 2) ** 2;
    return gate ? 3.98 + (centre ? 1.42 : 0.82) * (1 + Math.cos(pi * x / r)) / 2 : 3.03;
  };
  if (!gate) block(out, p, base, 0, w, 0, 0.44, -0.31, 0.31);
  if (!full) {
    block(out, p, iron, 0, w, gate ? 0 : 0.44, top(0), -0.07, 0.07, gate ? 1 : 1.5);
    if (gate) for (const s of sides) panel(out, p, gold, s * r * 0.5, r * 0.48, 2.1, 1.28, 0.09);
    return;
  }
  const n = 2 * Math.round(w / 0.39);
  const pitch = w / n;
  for (const y of [0.48, 0.74, 2.32]) block(out, p, iron, 0, w, y, y + 0.085, -0.095, 0.095);
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * pitch - r;
    const h = top(x);
    const start = x - pitch / 2;
    const end = x + pitch / 2;
    out.beam(iron, p(x, gate ? 0.09 : 0.44, 0), p(x, h, 0), gate ? 0.078 : 0.056);
    const tip = p(x, h + 0.32, 0);
    const foot = p(x, h - 0.01, 0);
    const point = (j: number) => p(x + 0.064 * Math.sin(j * pi / 2), h + 0.13, 0.061 * Math.cos(j * pi / 2));
    for (let j = 0; j < 4; j++) {
      out.tri(gold, point(j), point(j + 1), tip);
      out.tri(gold, point(j + 1), point(j), foot);
    }
    if (gate || shoulder) {
      for (const d of [0, -0.48]) out.beam(d ? iron : gold, p(start, top(start) + d, 0), p(end, top(end) + d, 0), 0.117, 0.083);
    }
    for (const s of sides) {
      const u = x + s * pitch;
      out.quad(iron, p(x - 0.021, h - 0.44, 0.05), p(x + 0.021, h - 0.44, 0.05),
        p(u + 0.021, top(u), 0.05), p(u - 0.021, top(u), 0.05));
      const petal = (a: number, v: number) => p(x + s * a, h + v, 0.034);
      out.quad(gold, petal(0.031 - s * 0.016, 0.041), petal(0.031 + s * 0.016, 0.041),
        petal(0.073 + s * 0.026, 0.163), petal(0.073 - s * 0.026, 0.163));
      out.tri(gold, petal(0.073 - s * 0.026, 0.163), petal(0.096, 0.117), petal(0.073 + s * 0.026, 0.163));
    }
    if (i > 0) {
      const a = (h + top(x - pitch)) / 2 - 0.22;
      out.quad(gold, p(start - 0.06, a, 0.08), p(start, a - 0.082, 0.08),
        p(start + 0.06, a, 0.08), p(start, a + 0.082, 0.08));
    }
  }
  if (shoulder) return;
  if (!gate) {
    for (const d of [0, -0.44]) block(out, p, d ? iron : gold, 0, w, top(0) + d - 0.06, top(0) + d + 0.015, -0.078, 0.078);
    return;
  }
  block(out, p, iron, 0, 0.2, 0.1, top(0), -0.13, 0.13);
  for (const s of sides) {
    const x = r * s / 2;
    roundel(out, p, gold, x, 2.87, 0.11, 0.64, 0.78, 24);
    roundel(out, p, iron, x, 2.87, 0.27, 0.38, 0.47);
    for (let j = -2; j <= 2; j++) {
      const u = x + j * 0.109;
      out.tri(gold, p(u - 0.098, 3.67, 0.19), p(u + 0.098, 3.67, 0.19), p(u + j * 0.043, 4.03 - Math.abs(j) * 0.043, 0.26));
      out.tri(gold, p(u - 0.048, 2.72, 0.42), p(u + 0.049, 2.65, 0.42), p(u + 0.083, 3.17, 0.45));
    }
    for (let i = 0; i < 12; i++) {
      const a = i * pi / 6;
      const leaf = (t: number, k: number) => p(x + 0.84 * k * Math.cos(t), 2.87 + k * Math.sin(t), 0.17);
      out.tri(gold, leaf(a - 0.15, 0.7), leaf(a, 1.14), leaf(a + 0.16, 0.7));
      roundel(out, p, iron, x + 1.12 * Math.cos(a), 2.87 + 1.22 * Math.sin(a), 0.065, 0.19, 0.22, 6);
    }
  }
}

function lionMask(out: Builder, p: Face, m: MaterialName, y: number, z: number, r: number): void {
  const at = (u: number, v: number, d: number) => p(u * r, y + v * r, z + d * r);
  roundel(out, p, m, 0, y, z, r, r * 1.09, 12);
  for (let i = 0; i < 16; i++) {
    const a = pi * i / 8;
    const lock = (t: number, k: number, d: number) => at(k * Math.cos(t), k * Math.sin(t), d);
    out.tri(m, lock(a - 0.25, 0.49, 0.38), lock(a, 1.19, 0.04), lock(a + 0.25, 0.49, 0.38), i % 2 ? 0.69 : 1);
  }
  for (const s of sides) {
    out.tri(m, at(s * 0.44 - 0.22, 0.38, 0.28), at(s * 0.44 + 0.22, 0.38, 0.28), at(s * 0.69, 0.85, 0.45));
    out.tri(m, at(0.27 * s + 0.21, 0.15, 0.43), at(0.27 * s - 0.21, 0.15, 0.43), at(0.24 * s, -0.01, 0.54), 0.28);
    roundel(out, p, m, s * r * 0.17, y - r * 0.28, z + r * 0.34, r * 0.28, r * 0.25, 6);
  }
  out.tri(m, at(-0.17, -0.12, 0.55), at(0, -0.32, 0.61), at(0.17, -0.12, 0.55), 0.31);
}

function forecourt(out: Builder, full: boolean): void {
  out.box(gravel, [-54, 0, 55.88], [54, 0.054, gateZ]);
  rail(out, -4.24, 4.24, true, full);
  for (const s of sides) {
    const side = face(53.82 * s, (gateZ + 57.3) / 2, s, 0);
    block(out, side, base, 0, 36.7, 0, 0.52, -0.31, 0.31);
    if (full) {
      for (const y of [0.66, 2.62, 3.01]) block(out, side, iron, 0, 36.7, y, y + 0.08, -0.06, 0.06);
      for (let j = 0; j < 156; j++) {
        const u = (j - 77.5) * 36.7 / 156;
        out.beam(iron, side(u, 0.52, 0), side(u, 3.09, 0), 0.06);
        out.tri(gold, side(u - 0.066, 3.09, 0), side(u + 0.066, 3.09, 0), side(u, 3.36, 0));
      }
      for (const u of [-6.12, 6.12]) {
        block(out, side, stone, u, 1.02, 0, 3.52, -0.51, 0.51);
        block(out, side, trim, u, 1.28, 3.52, 3.81, -0.64, 0.64);
      }
    }
    for (const [a, b, gate] of [[4.24, 7.1, false], [7.1, 11.4, false], [11.4, 21.1, false],
      [21.1, 28.1, true], [28.1, 41, false], [41, 54, false]] as const) {
      rail(out, s > 0 ? a : -b, s > 0 ? b : -a, gate, full);
    }
    for (const u of [4.24, 7.1, 11.4, 21.1, 28.1, 41, 54]) {
      const main = u === 4.24;
      const h = main ? 6.64 : u === 21.1 || u === 28.1 ? 4.89 : 3.62;
      const p = face(s * u, gateZ);
      const w = main ? 1.62 : 1.04;
      block(out, p, stone, 0, w, 0, h, -w / 2, w / 2);
      if (!full) continue;
      for (const [y, thick, k] of [[0, 0.53, 1.29], [0.53, 0.19, 1.19], [h - 1.13, 0.13, 1.12],
        [h - 0.37, 0.16, 1.18], [h - 0.21, 0.21, 1.38], [h, 0.17, 1.12]] as const) {
        block(out, p, trim, 0, w * k, y, y + thick, -w * k / 2, w * k / 2);
      }
      for (const k of sides) {
        block(out, p, stone, w * k * 0.42, w * 0.22, 0.69, h - 0.37, w * 0.42, w * 0.59);
        out.tube(stone, p(0, h - 1.43, w / 2), p(k * w * 0.24, h - 1.29, w * 0.6), 0.14);
      }
      panel(out, p, base, 0, w * 0.68, h - 1, 0.63, w / 2 + 0.012);
      lionMask(out, p, trim, h - 0.73, w / 2 + 0.018, 0.29);
      if (main) {
        for (let i = 0; i < 12; i++) {
          const arc = (j: number) => p(0.98 * Math.cos(pi * j / 12), h - 0.29 + 0.89 * Math.sin(pi * j / 12), 0.93);
          out.beam(stone, arc(i), arc(i + 1), 0.48, 0.21);
          out.tri(base, p(0, h - 0.29, 0.82), arc(i), arc(i + 1));
        }
      }
      for (let i = 0; i < 5; i++) {
        roundel(out, p, trim, (i % 2 ? -1 : 1) * 0.091, h - 1.35 - i * 0.23, w / 2, 0.29 - 0.039 * i, 0.24, 6);
      }
      lamp(out, s * u, gateZ, h + 0.17, main);
    }
  }
}

// The red road passes between the palace gates and the circular stone apron.
function approach(out: Builder, full: boolean): void {
  const z = memorialZ;
  const n = full ? 48 : 12;
  const ring = (i: number, r: number, y: number): Vec3 => [r * Math.sin(2 * pi * i / n), y, z + r * Math.cos(2 * pi * i / n)];
  out.box(gravel, [-54, 0, gateZ], [54, 0.036, z - 30], 0.65, "-y");
  out.box(lead, [-54, 0.036, gateZ], [54, 0.105, gateZ + 5.6], 1.18, "-y");
  for (const s of sides) {
    out.quad(gravel, [(s - 1) * 15.5, 0.036, z], [(s + 1) * 15.5, 0.036, z],
      [(s + 1) * 27, 0.036, z - 30], [(s - 1) * 27, 0.036, z - 30], 0.65);
    const edge = (k: number, y: number): Vec3 => [s * (42.5 + k * s * 11.5), y, z - 15 - k * s * 15];
    out.quad(gravel, edge(-1, 0), edge(1, 0), edge(1, 0.036), edge(-1, 0.036));
    if (!full) continue;
    for (let j = 0; j < 12; j++) {
      const x = s * (6.2 + 4.15 * j);
      out.turned(iron, [[0.19, 0.1], [0.125, 0.29], [0.096, 0.88], [0.14, 0.99], [0, 1.07]], x, gateZ + 5.13, 6);
      if (j !== 11 && j !== 4) {
        for (const y of [0.41, 0.86]) out.beam(iron, [x, y, gateZ + 5.13], [x + s * 4.15, y, gateZ + 5.13], 0.055);
      }
    }
    const x = s * 21.5;
    out.turned(iron, [[0.51, 0.036], [0.47, 0.63], [0.23, 1.21], [0.15, 4.87], [0.24, 5.1]], x, z - 16, 10);
    lamp(out, x, z - 16, 5.1, true);
  }
  for (let i = -n / 4; i < n / 4; i++) {
    out.tri(gravel, [0, 0.036, z], ring(i, 31, 0.036), ring(i + 1, 31, 0.036), 0.65);
    out.quad(gravel, ring(i, 31, 0), ring(i + 1, 31, 0), ring(i + 1, 31, 0.036), ring(i, 31, 0.036));
  }
  out.turned(lead, [[23.5, 0], [23.5, 0.14], [0, 0.14]], 0, z, n, () => 1.21);
  if (!full) return;
  out.turned(stone, [[23.54, 0.04], [23.54, 0.16], [22.94, 0.16], [22.94, 0.14]], 0, z, n, () => 0.79);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < 5; j++) {
      const r = 13 + j * 1.99;
      const a = i + (j % 2) * 0.5;
      out.quad(stone, ring(a, r, 0.147), ring(a, r + 1.96, 0.147), ring(a + 0.99, r + 1.96, 0.147),
        ring(a + 0.99, r, 0.147), 0.72 + 0.035 * Math.sin(7 * i + 2 * j));
    }
  }
}

// The drapery spreads over the knees of the seated figures and trails behind Victory.
function statue(out: Builder, p: Face, m: MaterialName, y: number, h: number, seated: boolean, winged: boolean): void {
  const flying = winged && m === gold;
  const at = (x: number, v: number, d: number) => {
    const lean = flying ? 0.18 * Math.sin(v * pi * 0.89) - 0.09 : 0;
    return p((x + lean * 0.34) * h, y + h * v, (d + lean) * h);
  };
  const profile = seated ? [
    [0, 0.225, 0.15, 0.185], [0.06, 0.239, 0.18, 0.17], [0.25, 0.178, 0.16, 0.15],
    [0.42, 0.205, 0.215, 0.12], [0.49, 0.18, 0.21, 0.1], [0.54, 0.143, 0.11, 0],
    [0.67, 0.158, 0.112, -0.015], [0.738, 0.191, 0.12, -0.024], [0.79, 0.102, 0.087, -0.016], [0.85, 0.05, 0.054, 0],
  ] : [
    [0, 0.116, 0.086, 0], [0.065, 0.173, 0.125, -0.046], [0.27, 0.132, 0.11, 0.007],
    [0.43, 0.125, 0.098, 0.019], [0.55, 0.091, 0.084, 0.03], [0.63, 0.1, 0.074, 0.042],
    [0.72, 0.134, 0.087, 0.044], [0.778, 0.136, 0.069, 0.041], [0.823, 0.052, 0.052, 0.036], [0.88, 0.036, 0.044, 0.04],
  ];
  out.skin(m, profile.map((row, i) => Array.from({ length: 32 }, (_, j) => {
    const [v, w, r, d] = row as [number, number, number, number];
    const t = j * pi / 16;
    const fold = 1 + (i < 6 ? 0.19 : 0.044) * Math.sin(9 * t + 0.74 * i + Math.sin(t * 3));
    const train = flying ? Math.max(0, 0.58 - v) * Math.max(0, -Math.cos(t)) * 0.46 : 0;
    const knee = seated && i < 5 ? 0.068 * Math.sin(t * 2) ** 2 : 0;
    return at(w * fold * Math.sin(t), v + (i === 0 ? 0 : 0.016 * Math.sin(3 * t + i)), d + (r + knee) * fold * Math.cos(t) - train);
  })), { shade: (i, j) => 0.92 + 0.08 * Math.sin(9 * j * pi / 16 + 0.74 * i) });
  const center = seated ? 0.014 : 0.054;
  const rad = seated ? 0.093 : 0.074;
  const head = at(0, 0.91, center);
  out.turned(m, [[0.29, 0.816], [0.74, 0.849], [0.98, 0.914], [0.91, 0.96], [0.53, 0.994], [0, 1]]
    .map(([r, v]) => [r! * rad * h, y + h * v!] as const), head[0], head[2], 12);
  out.tri(m, at(-0.019, 0.886, center + rad * 0.93), at(0.019, 0.886, center + rad * 0.93), at(0, 0.932, center + rad * 1.25));
  for (const s of sides) {
    const u = s * rad * 0.38;
    out.tri(m, at(u - 0.02, 0.924, center + rad * 0.94), at(u, 0.903, center + rad * 0.96), at(u + 0.02, 0.924, center + rad * 0.94), 0.44);
    const mantle = [
      [0.787, 0.102, 0.071], [0.732, 0.184, 0.06], [0.59, 0.213, 0.016],
      [0.43, 0.241, 0.072], [0.22, 0.236, 0.195], [0.014, 0.31, 0.249],
    ] as const;
    if (seated) {
      out.skin(m, mantle.map(([v, x, d], index) => Array.from({ length: 13 }, (_, j) => {
        const a = j * pi / 12;
        const fold = 0.014 * Math.sin(8 * a + index);
        return at(s * (x + 0.084 * Math.sin(a) + fold), v, d + (0.17 + fold) * (Math.cos(a) - 0.48));
      })), { closed: false, flip: s > 0, shade: (_, j) => 0.89 + 0.1 * Math.cos(j * 2) });
    }
  }
  for (let j = -4; j <= 4; j++) {
    const t = j * 0.49;
    out.tube(m, at(rad * Math.sin(t), 0.931, center + rad * Math.cos(t)), at(0.73 * rad * Math.sin(t), 0.984, center + 0.71 * rad * Math.cos(t)), 0.039 * h, 0.88);
  }
  for (const s of sides) {
    const shoulder = at(s * (seated ? 0.156 : 0.109), 0.738, 0.014);
    const elbow = flying && s < 0 ? at(-0.297, 0.891, 0.163) : at(s * 0.19, 0.551, 0.084);
    const hand = flying && s < 0 ? at(-0.384, 1.129, 0.261) : at(s * (s < 0 ? 0.035 : 0.243), 0.543 + s * 0.035, 0.242);
    out.tube(m, shoulder, elbow, h * (seated ? 0.114 : 0.086));
    out.tube(m, elbow, hand, h * 0.068);
    out.turned(m, [[0, hand[1] - h * 0.055], [0.037 * h, hand[1]], [0.022 * h, hand[1] + 0.054 * h], [0, hand[1] + 0.059 * h]], hand[0], hand[2], 7);
    if (!winged) continue;
    for (let i = 0; i < 14; i++) {
      const t = i / 13;
      const u = (flying ? 0.257 : 0.22) + (flying ? 0.32 : 0.196) * Math.sin(t * pi * 0.62);
      const v = (flying ? 0.64 : 0.55) + t * (flying ? 0.76 : 0.67);
      const reach = flying ? 0.36 : 0.17;
      const feather = [
        [0.072, 0.693, -0.016, 0.036], [0.16, 0.65 + t * 0.19, -0.071, 0.073],
        [u * 0.75, 0.58 * v + 0.24, -reach * 0.62, 0.056],
        [u * 0.98, v - 0.065, -reach * 0.9, 0.033], [u, v, -reach, 0.002],
      ] as const;
      out.skin(m, feather.map(([x, up, d, r]) => Array.from({ length: 6 }, (_, k) => {
        const a = r * Math.sin(k * pi / 3);
        return at(s * x + (1.4 * t - 0.28) * a, up - s * (1 - t * 0.59) * a, d + 0.48 * r * Math.cos(k * pi / 3));
      })), { shade: (_, k) => (0.76 + 0.24 * t) * (k === 1 ? 0.78 : 1) });
    }
  }
}

function memorial(out: Builder, detail: Detail): void {
  const full = detail === "full";
  const z = memorialZ;
  const p = face(0, z);
  if (full) {
    for (let i = 0; i < 9; i++) {
      const r = 13 - i * 0.42;
      out.turned(marble, [[r, i * 0.16], [r, i * 0.16 + 0.16], [r - 0.43, i * 0.16 + 0.16]], 0, z, 48);
    }
    out.turned(marble, [[9.65, 1.44], [0, 1.44]], 0, z, 48);
    for (const s of sides) {
      const x = s * 13.5;
      out.turned(marble, [[7.9, 0], [7.9, 0.36], [7.62, 0.47], [7.58, 1.49], [7.87, 1.62],
        [7.87, 1.83], [7.14, 1.83], [7.14, 1.15]], x, z, 40, i => i === 2 ? 0.76 : 0.94);
      out.turned("buckinghamPalacePool", [[7.16, 1.54], [0, 1.54]], x, z, 40);
      for (const t of sides) {
        const q = face(s * 15.8, z + t * 7.1, s * 0.6, t * 0.8);
        const wall = face(10.7 * s, z + t * 6.53, -0.22 * s, t * 0.9755);
        block(out, wall, marble, 0, 9.31, 0, 1.72, -0.33, 0.33, 0.82);
        block(out, wall, marble, 0, 9.46, 1.72, 1.93, -0.47, 0.47);
        block(out, q, marble, 0, 3.94, 0, 1.98, -1.55, 1.55, 0.87);
        block(out, q, marble, 0, 4.17, 1.98, 2.21, -1.68, 1.68);
        block(out, q, bronze, 0, 3.73, 2.21, 2.34, -1.49, 1.49);
        panel(out, q, bronze, 0, 3.27, 0.49, 1.22, 1.56);
        figure(out, bronze, q(0.79, 2.34, -0.19), 3.68, Math.atan2(s * 0.6, t * 0.8), detail, "out");
        out.tube(bronze, q(0.39, 5.06, -0.19), q(-0.13, 4.23, 0.61), 0.24);
        out.tube(bronze, q(-0.51, 3.37, -1.21), q(-0.51, 3.54, 0.89), 1.18);
        out.tube(bronze, q(-0.51, 3.14, -1.04), q(-0.51, 3.44, -1.04), 1.27);
        for (const k of sides) {
          for (const j of sides) {
            const u = -0.51 + k * 0.34;
            const d = j * 0.91 + k * 0.16;
            out.tube(bronze, q(u, 2.38, d), q(u, 3.45, j * 0.71), 0.32);
            out.tube(bronze, q(u, 2.99, j * 0.79), q(u, 3.51, j * 0.73), 0.52);
            block(out, q, bronze, u, 0.39, 2.34, 2.54, d - 0.15, d + 0.34);
          }
        }
        const head = q(-0.51, 0, 0.87);
        out.turned(bronze, [[0.42, 3.09], [0.75, 3.61], [0.66, 4.15], [0, 4.46]], head[0], head[2], 12);
        lionMask(out, face(head[0], head[2], s * 0.6, t * 0.8), bronze, 3.89, 0.55, 0.63);
      }
    }
    out.turned(marble, [[6.42, 1.44], [6.42, 1.77], [5.93, 1.96], [5.66, 2.52], [5.55, 3.73],
      [5.78, 3.88], [5.78, 4.07], [5.22, 4.2], [4.91, 4.66], [0, 4.66]], 0, z, 32, i => i === 3 ? 0.82 : 0.97);
    out.turned(marble, [[5.59, 3.52], [5.72, 3.57], [5.72, 3.67], [5.55, 3.69]], 0, z, 32);
    for (let i = 0; i < 8; i++) {
      const a = (i + 0.5) * pi / 4;
      const q = face(0, z, Math.sin(a), Math.cos(a));
      roundel(out, q, marble, 0, 2.87, 5.57, 0.82, 0.69);
      for (let j = -4; j <= 4; j++) {
        const t = j * 0.33;
        const shell = (k: number, r: number) => q(r * Math.sin(k), 2.47 + r * Math.cos(k), 5.91 - 0.21 * r);
        out.tri(marble, shell(t + 0.19, 0.97), shell(t - 0.19, 0.97), shell(t, 0.11), j % 2 ? 0.81 : 1);
      }
    }
  } else {
    out.turned(marble, [[12.2, 0], [9.5, 1.44], [5.93, 1.44], [4.96, 4.66], [0, 4.66]], 0, z, 10);
    for (const s of sides) out.turned(marble, [[7.9, 0], [7.9, 1.65], [0, 1.65]], s * 13.5, z, 8);
  }
  block(out, p, marble, 0, 4.05, 4.66, 14.13, -2.025, 2.025);
  block(out, p, marble, 0, 5.02, 14.13, 14.75, -2.51, 2.51);
  block(out, p, marble, 0, 3.15, 14.75, 16.91, -1.575, 1.575);
  out.turned(gold, [[1.43, 16.91], [0.62, 17.58], [0.82, 18.07], [0.51, 18.44], [0, 18.49]], 0, z, full ? 16 : 6);
  if (!full) {
    for (const s of sides) {
      block(out, p, marble, 0, 3, 4.66, 9.41, s * 1.95, s * 3.88);
      const wing = [p(0, 20.75, 0), p(s * 1.69, 21.65, -1.03), p(s * 2.26, 23.91, -1.44), p(s * 0.53, 22, -0.26)];
      if (s < 0) wing.reverse();
      for (let j = 0; j < 4; j++) {
        const a = wing[j]!;
        const b = wing[(j + 1) % 4]!;
        out.tri(gold, a, b, p(s * 1.19, 22.1, -0.48));
        out.tri(gold, b, a, p(s * 1.19, 22.1, -1.02));
      }
      block(out, p, gold, s * 1.68, 1.13, 15.28, 17.68, -0.74, 0.74);
      for (const t of sides) block(out, p, marble, 15.8 * s, 4, 0, 2.21, 7.1 * t - 1.6, 7.1 * t + 1.6);
    }
    figure(out, gold, p(0, 18.31, 0), 4, 0, detail);
    return;
  }
  for (let i = 0; i < 4; i++) {
    const nx = Math.sin(i * pi / 2);
    const nz = Math.cos(i * pi / 2);
    const q = face(0, z, nx, nz);
    const front = i === 0;
    const axial = i % 2 === 0;
    block(out, q, marble, 0, 5.27, 14.55, 14.75, 2.44, 2.65);
    block(out, q, marble, 0, 4.61, 13.91, 14.08, 2.18, 2.39, 0.76);
    for (let j = -10; j <= 10; j++) block(out, q, marble, j * 0.21, 0.11, 13.79, 13.96, 2.19, 2.32);
    for (const [y, top, w, d] of [[4.66, 5.18, 5.16, 3.86], [5.18, 5.4, 4.89, 3.63],
      [5.4, 6.43, 4.21, 2.78], [6.43, 6.75, 4.38, 2.93], [12.73, 12.91, 4.28, 2.14],
      [13.79, 14.02, 4.49, 2.25], [14.02, 14.13, 4.76, 2.38], [14.75, 15.28, 3.97, 2.01]] as const) {
      block(out, q, marble, 0, w, y, top, 1.53, d, 0.97);
    }
    for (const s of sides) {
      block(out, q, marble, s * 1.69, 0.68, 6.75, 13.79, 1.94, 2.18);
      block(out, q, marble, s * 1.69, 0.84, 12.91, 13.79, 2.05, 2.31);
      for (let j = 0; j < 4; j++) roundel(out, q, marble, s * (0.19 + 0.32 * j), 13.34, 2.03, 0.16, 0.32, 8);
    }
    if (axial) {
      block(out, q, marble, 0, 3.31, 6.72, 10.06, 1.96, 2.49);
      for (let j = 0; j < 18; j++) {
        const a = j * pi / 18;
        const b = (j + 1) * pi / 18;
        const rim = (t: number) => q(1.52 * Math.cos(t), 10.05 + 1.52 * Math.sin(t), 2.28);
        out.stick(marble, rim(a), rim(b), 0.66, 0.32, [0, 0, 1]);
        out.tri(marble, q(0, 10.05, 2.2), rim(a), rim(b), 0.84);
      }
    } else {
      roundel(out, q, marble, 0, 11.61, 2.026, 0.78, 1.01);
      for (const s of sides) {
        out.tube(marble, q(0, 10.38, 2.1), q(0.69 * s, 10.72, 2.1), 0.12);
        out.tube(marble, q(0.21 * s, 12.43, 2.08), q(0.43 * s, 12.72, 2.1), 0.13);
      }
      block(out, q, marble, 0, 0.81, 12.55, 12.66, 2, 2.21);
    }
    const seat = face(nx * 2.91, z + nz * 2.91, nx, nz);
    statue(out, seat, marble, 5.16, front ? 5.42 : axial ? 4.86 : 4.45, axial, !axial);
    if (front) {
      out.turned(marble, [[0.43, 10.27], [0.55, 10.46], [0.49, 10.56], [0.39, 10.78],
        [0.12, 10.86], [0.11, 11.01], [0, 11.09]], 0, z + 2.98, 16);
      for (let j = 0; j < 10; j++) {
        const a = j * pi / 5;
        out.tube(marble, seat(0.49 * Math.sin(a), 10.48, 0.07 + 0.49 * Math.cos(a)),
          seat(0.13 * Math.sin(a), 10.89, 0.07 + 0.13 * Math.cos(a)), 0.085);
      }
      for (const s of sides) {
        block(out, seat, marble, s * 1.13, 0.65, 5.33, 7.89, -0.57, 1.01, 0.84);
        roundel(out, seat, marble, s * 1.13, 7.77, 1.02, 0.33, 0.33);
        for (let j = 0; j < 7; j++) {
          roundel(out, seat, marble, s * j * 0.108, 8.83 + j * j * 0.011, 0.59 - j * 0.019, 0.081, 0.092, 6);
        }
      }
      out.turned(marble, [[0, 8.22], [0.31, 8.49], [0.23, 8.71], [0.059, 8.82], [0, 9.04]], 1.28, z + 4.23, 10);
      out.stick(marble, seat(-1.48, 8.57, 1.11), seat(0.88, 7.63, 1.74), 0.098);
      roundel(out, seat, marble, -1.49, 8.58, 1.09, 0.14, 0.14);
    } else {
      for (const s of sides) figure(out, marble, q(s * 1.29, 5.17, 2.91), s > 0 ? 2.32 : 3.03, i * pi / 2 - s * 0.74, detail, "out");
    }
    if (!axial) statue(out, face(nx * 1.69, z + nz * 1.69, nx, nz), gold, 15.26, 2.85, true, false);
  }
  statue(out, p, gold, 18.31, 4, false, true);
  out.stick(gold, p(1.16, 20.03, 1.36), p(0.66, 22.62, 0.62), 0.057);
  for (let j = 0; j < 7; j++) {
    for (const s of sides) {
      const v = 21.13 + j * 0.18;
      const u = 1.16 - (v - 20.03) * 0.193;
      const d = 1.36 - (v - 20.03) * 0.286;
      out.tri(gold, p(u - 0.04, v, d), p(u + 0.04, v, d), p(u + s * (0.34 - j * 0.034), v + 0.49, d - 0.12));
    }
    out.tube(gold, p(-0.11, 22.12, 0.1), p(-0.69 - j * 0.04, 22.56 - 0.13 * j, -0.54), 0.028);
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  quadrangle(out, detail);
  eastRange(out, 0, 18.6, 56.82, detail);
  for (const s of sides) {
    eastRange(out, s * 24.55, 30.5, 55.9, detail);
    eastRange(out, s * 46.9, 14.2, 57.3, detail);
  }
  forecourt(out, full);
  approach(out, full);
  memorial(out, detail);
  return out.done();
}

export const buckinghamPalace: Landmark = {
  id: "buckingham-palace",
  name: { en: "Buckingham Palace", ja: "バッキンガム宮殿" },
  place: { en: "London, United Kingdom", ja: "イギリス・ロンドン" },
  year: 1913,
  height,
  heights: { architectural: height },
  heightSource: { en: "English Wikipedia", ja: "ウィキペディア英語版" },
  at: { lon: -0.14194444, lat: 51.50083333 },
  turn: 56,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Diliff (CC BY-SA 3.0), Dietmar Rabich (CC BY-SA 4.0), Fatih Renkligil (CC BY-SA 4.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのDiliff（CC BY-SA 3.0）、Dietmar Rabich（CC BY-SA 4.0）、Fatih Renkligil（CC BY-SA 4.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "The photographs guided the shapes of the east front’s three triangular gables, columns, balcony and gates, and the statues on the Victoria Memorial.",
      ja: "写真を見ながら、宮殿の東側にある三つの三角屋根と柱、バルコニー、門、ヴィクトリア女王記念碑の像の形をなぞりました。",
    },
  },
  tags: ["palace", "london", "united-kingdom", "monument"],
  status: "real",
  setting: { surroundings: "plaza", light: "flood", lamp: "#ffda9f" },
  build,
};
