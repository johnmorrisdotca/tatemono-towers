import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

const tau = 2 * Math.PI;
const concrete = "klTowerConcrete";
const flute = "klTowerFlute";
const shell = "klTowerShell";
const stone = "klTowerStone";
const rose = "klTowerRose";
const seam = "klTowerSeam";
const white = "klTowerEnamel";
const glass = "klTowerGlass";
const sky = "klTowerSky";
const frame = "klTowerFrame";
const alloy = "klTowerAlloy";
const steel = "klTowerSteel";
const red = "klTowerRed";
const beacon = "klTowerBeacon";

function at(a: number, r: number, y: number, x = 0): Vec3 {
  return [Math.sin(a) * r + Math.cos(a) * x, y, Math.cos(a) * r - Math.sin(a) * x];
}

function panel(out: Builder, m: MaterialName, a: number, r: number, y: number, w: number, h: number, d: number, shade = 1): void {
  out.block(m, at(a, r, y, -w / 2), at(a, 0, 0, w), [0, h, 0], at(a, d, 0), shade);
}

function lid(out: Builder, m: MaterialName, r: number, y: number, n: number): void {
  for (let i = 0; i < n; i++) out.tri(m, [0, y, 0], at(tau * i / n, r, y), at(tau * (i + 1) / n, r, y));
}

function rail(out: Builder, r: number, y: number, n: number, h = 1.08, start = 0, end = tau): void {
  const step = (end - start) / n;
  for (let i = 0; i < n; i++) {
    const a = start + step * i;
    const b = start + step * (i + 1);
    out.stick(steel, at(a, r, y - 0.04), at(a, r, y + h), 0.062);
    for (const t of [0.48, 1]) out.stick(alloy, at(a, r, y + t * h), at(b, r, y + t * h), 0.052);
  }
  if (end - start < tau) out.stick(steel, at(end, r, y - 0.04), at(end, r, y + h), 0.062);
}

// Two staggered rings of pointed folds over the entrance hall.
function hall(out: Builder, full: boolean): void {
  const n = full ? 96 : 18;
  for (let i = 0; i < n; i++) {
    out.tri(stone, [0, 0, 0], at(tau * (i + 1) / n, 30.3, 0), at(tau * i / n, 30.3, 0));
  }
  out.turned(stone, [[30.3, 0], [30.3, 0.62], [27.7, 0.62]], 0, 0, n);
  out.turned(glass, [[27.7, 0.62], [27.7, 6.2]], 0, 0, n);
  if (!full) {
    out.turned(shell, [[27.7, 6.2], [30.6, 6.2], [21, 10.7], [11.65, 12.8]], 0, 0, n);
    return;
  }
  out.turned(stone, [[27.7, 1.7], [28.75, 1.94], [28.75, 2.36], [27.7, 2.36]], 0, 0, n);
  out.turned(frame, [[27.7, 5.84], [29.7, 5.84], [29.7, 6.2], [11.6, 6.2]], 0, 0, n);
  out.turned(sky, [[20.6, 6.2], [20.6, 9.84], [11.6, 9.84]], 0, 0, n);
  const pitch = tau / 16;
  for (let i = 0; i < 16; i++) {
    const a = pitch * i;
    panel(out, shell, a, 27.4, 0.62, 0.65, 5.24, 0.86);
    panel(out, stone, a, 27.38, 0.62, 1, 0.78, 1.04);
    for (let j = 1; j < 8; j++) {
      const b = a + j * pitch / 8;
      panel(out, alloy, b, 27.62, 2.36, 0.09, 3.5, 0.19);
    }
    for (const upper of [false, true]) {
      const start = upper ? a + pitch / 2 : a;
      const r = upper ? 22.8 : 30.5;
      const y = upper ? 9.68 : 6.2;
      const inner = upper ? 11.55 : 20.5;
      const fold = (j: number, t: number, drop = 0): Vec3 => {
        const u = Math.abs(j / 4 - 1);
        const peak = (1 - u) * (1 + 0.5 * u);
        return at(start + pitch * j / 8, (r + peak * 0.75) * (1 - t) + inner * t,
          y + (1 - t) * peak * 2.28 + t * (upper ? 3.22 : 2.42) - drop);
      };
      for (let j = 0; j < 8; j++) {
        const l = fold(j, 0);
        const b = fold(j + 1, 0);
        const c = fold(j + 1, 1);
        const d = fold(j, 1);
        out.quad(shell, l, b, c, d, j < 4 ? 0.94 : 0.83);
        out.quad(stone, fold(j, 0, 0.37), fold(j, 1, 0.37), fold(j + 1, 1, 0.37), fold(j + 1, 0, 0.37), 0.72);
        out.quad(white, fold(j, 0, 0.37), fold(j + 1, 0, 0.37), b, l);
        out.stick(shell, l, b, 0.18, 0.21);
        if (j % 2 === 0) out.stick(shell, l, d, j % 4 === 0 ? 0.18 : 0.08);
        const angle = start + pitch * j / 8;
        const back = upper ? 20.64 : 27.72;
        const foot = upper ? 7.8 : 5.88;
        const head = (k: number) => at(start + pitch * k / 8, back, fold(k, 0.25)[1]);
        out.quad(glass, at(angle, back, foot), at(angle + pitch / 8, back, foot), head(j + 1), head(j));
        out.stick(alloy, at(angle, back, foot), head(j), 0.085);
      }
    }
  }
  const entry = -0.51;
  for (const s of [-1, 1]) {
    out.stick(shell, at(entry, 36, 0, 4.65 * s), at(entry, 36, 5.35, 4.65 * s), 0.53);
    out.stick(shell, at(entry, 28, 5.46, 5.64 * s), at(entry, 38, 5.46, 5.64 * s), 0.44);
    out.quad(shell, at(entry, 38, 5.5, Math.min(0, 5.7 * s)), at(entry, 38, 5.5, Math.max(0, 5.7 * s)),
      at(entry, 27, s > 0 ? 5.5 : 7.25, Math.max(0, 5.7 * s)), at(entry, 27, s > 0 ? 7.25 : 5.5, Math.min(0, 5.7 * s)));
  }
  panel(out, stone, entry, 27, 5.02, 11.45, 0.46, 11.1);
}

function shaft(out: Builder, full: boolean): void {
  const n = full ? 108 : 18;
  out.turned(concrete, [[11.65, 0], [11.65, 26.15]], 0, 0, n);
  out.turned(frame, [[11.65, 26.15], [12.05, 26.5], [12.05, 30.85], [11.64, 31.25]], 0, 0, n);
  if (full) {
    out.turned(alloy, [[11.65, 12.54], [11.95, 12.54], [11.95, 13.06], [11.65, 13.06]], 0, 0, n);
    out.turned(steel, [[12.05, 29.8], [12.43, 30.36], [12.43, 30.85], [11.64, 31.3]], 0, 0, n);
    rail(out, 11.85, 13.06, 54);
    for (let i = 0; i < 18; i++) {
      const a = tau * i / 18;
      const door = i % 6 === 5;
      const y = door ? 13.06 : 15.5;
      const w = door ? 1.62 : 0.66;
      panel(out, frame, a, 11.56, y, w + 0.19, 17.25 - y, 0.15);
      out.pane(glass, at(a, 11.72, y, -w / 2), at(a, 0, 0, w), [0, 17.09 - y, 0], 0.63);
      if (door) panel(out, alloy, a, 11.7, y, 0.09, 4.1, 0.11);
      panel(out, flute, a + tau / 36, 11.59, 13.04, 0.13, 13.15, 0.12);
      for (const s of [-1, 1]) {
        out.stick(steel, at(a, 12.11, 26.46), at(a + s * tau / 36, 12.33, 30.48), 0.25, 0.23);
      }
      panel(out, seam, a, 11.91, 26.15, 2.19, 1.44, 0.51);
      panel(out, rose, a, 12.38, 26.4, 1.83, 1.04, 0.08);
    }
    // Narrow recessed joints separate the long, slightly bowed concrete faces.
    const section = [[0, -0.15], [0.023, -0.15], [0.054, -0.025], [0.16, 0], [0.5, 0.025],
      [0.84, 0], [0.946, -0.025], [0.977, -0.15], [1, -0.15]] as const;
    for (let i = 0; i < 18; i++) {
      const row = (r: number, y: number) => section.map(([u, dr]) => at((i + u) * tau / 18, r + dr, y));
      out.skin(concrete, [row(11.71, 31.18), row(7.02, 260.95)], {
        closed: false, shade: (_, j) => j < 2 || j > 6 ? 0.67 : j === 2 || j === 6 ? 0.91 : 1,
      });
    }
  } else {
    out.turned(concrete, [[11.64, 31.25], [7, 260.95]], 0, 0, n, (_, i) => i % 2 ? 0.94 : 1);
  }
  out.turned(flute, [[6.8, 260.95], [7.48, 260.95], [7.48, 261.43], [7.03, 261.43]], 0, 0, n);
  out.turned(concrete, [[7.03, 261.43], [7.03, 263.52], [7.68, 263.52]], 0, 0, n);
}

function trumpet(out: Builder, full: boolean): void {
  if (!full) {
    out.turned(rose, [[7.68, 263.52], [8.59, 269], [11.4, 273], [15.45, 275.72]], 0, 0, 16);
    return;
  }
  const profile = [[7.68, 263.52], [7.78, 265.4], [8.1, 267.22], [8.67, 269], [9.62, 270.8],
    [10.9, 272.46], [12.48, 273.91], [14.16, 275.04], [15.45, 275.72]] as const;
  for (let i = 0; i < 24; i++) {
    const petals = profile.map(([r, y], k) => Array.from({ length: 11 }, (_, j) => {
      const bow = Math.sin(Math.PI * j / 10) * Math.sin(Math.PI * k / 8);
      return at(tau * (i + j / 10) / 24, r + 0.23 * bow, y - 0.19 * bow);
    }));
    out.skin(rose, petals, { closed: false, shade: (k, j) => (j === 0 || j === 10 ? 0.69 : 1) * (1 - 0.022 * k) });
    for (let k = 1; k < profile.length; k++) {
      out.stick(seam, petals[k - 1]![0]!, petals[k]![0]!, 0.087, 0.082);
    }
    const a = tau * i / 24;
    out.stick(alloy, at(a, 14.75, 275.63), at(a, 16.51, 275.63), 0.14);
    out.stick(steel, at(a, 15.49, 276.66), at(a, 16.48, 275.65), 0.09);
    panel(out, frame, a, 16.12, 275.14, 0.55, 0.47, 0.47);
    panel(out, white, a, 16.52, 275.19, 0.41, 0.27, 0.1);
  }
  out.turned(seam, [[7.65, 263.52], [7.8, 263.52], [7.8, 263.86], [7.68, 263.86]], 0, 0, 96);
}

// Each sloping window wall sits between a narrow sill and a deep projecting white fascia.
function pod(out: Builder, full: boolean): void {
  const n = full ? 96 : 16;
  out.turned(white, [[15.45, 275.72], [15.93, 275.88], [15.93, 277.42], [15.28, 277.8]], 0, 0, n);
  const tiers = [
    [15.28, 277.8, 17.46, 281.12, 283.22],
    [17.46, 283.22, 19.81, 286.46, 288.65],
    [19.81, 288.65, 22.08, 291.68, 293.92],
    [22.08, 293.92, 24.41, 297.18, 299.48],
  ] as const;
  for (const [r, y, top, eave, deck] of tiers) {
    if (!full) {
      out.turned(glass, [[r, y], [top, eave]], 0, 0, n);
      out.turned(white, [[top, eave], [top, deck]], 0, 0, n);
      continue;
    }
    const foot = r - 0.31;
    const head = top - 0.46;
    out.turned(frame, [[r, y], [foot, y], [foot, y + 0.21]], 0, 0, n);
    out.turned(frame, [[head, eave], [top, eave]], 0, 0, n, () => 0.57);
    out.turned(white, [[top, eave], [top, deck]], 0, 0, n);
    out.turned(alloy, [[top, eave], [top + 0.09, eave], [top + 0.09, eave + 0.14], [top, eave + 0.14]], 0, 0, n);
    out.turned(alloy, [[top, deck - 0.14], [top + 0.13, deck - 0.14], [top + 0.13, deck], [top, deck]], 0, 0, n);
    const window = (j: number, t: number, dr = 0) =>
      at(j * tau / n, foot + (head - foot) * t + dr, y + 0.21 + (eave - y - 0.21) * t);
    for (let i = 0; i < n; i++) {
      const a = i * tau / n;
      const w = 2 * foot * Math.sin(Math.PI / n);
      const tint = 0.89 + 0.09 * Math.cos(2.3 * i + y);
      out.quad(glass, window(i, 0), window(i + 1, 0), window(i + 1, 1), window(i, 1), tint);
      out.rib(frame, window(i, 0, -0.02), window(i, 1, -0.02), 0.087, 0.13, at(a, 1, 0));
      out.rib(steel, window(i, 0.62), window(i + 1, 0.62), 0.074, 0.08, at(a + Math.PI / n, 1, 0));
      out.rib(flute, at(a, top - 0.01, eave + 0.14), at(a, top - 0.01, deck - 0.14), 0.029, 0.023, at(a, 1, 0));
      if (i % 4 === 0) {
        for (const s of [-1, 1]) {
          out.stick(steel, window(i, 0, 0.19), window(i + 2 * s, 1, 0.26), 0.14, 0.17);
        }
        panel(out, alloy, a, foot, y, w * 0.3, 0.32, 0.28);
      }
    }
  }
  out.turned(white, [[24.41, 299.48], [18.84, 299.48]], 0, 0, n);
  out.turned(sky, [[18.84, 299.48], [18.84, 302.76]], 0, 0, n);
  out.turned(frame, [[18.84, 302.76], [22.25, 302.76], [22.25, 303.51], [18.68, 303.51]], 0, 0, n);
  out.turned(white, [[18.68, 303.51], [18.68, 308.54], [19.16, 308.54], [19.16, 309.74], [6.84, 309.74]], 0, 0, n);
  if (!full) return;
  const skyBoxes = [-0.41, 1.95] as const;
  const boxWidth = 3.33;
  const railRadius = 23.46;
  const gap = Math.asin((boxWidth / 2 + 0.04) / railRadius);
  rail(out, railRadius, 299.48, 34, 1.08, skyBoxes[0] + gap, skyBoxes[1] - gap);
  rail(out, railRadius, 299.48, 58, 1.08, skyBoxes[1] + gap, skyBoxes[0] + tau - gap);
  rail(out, 21.99, 303.51, 72);
  rail(out, 18.48, 309.74, 72, 0.92);
  for (let i = 0; i < n; i++) {
    const a = i * tau / n;
    panel(out, frame, a, 18.78, 299.48, 0.11, 3.28, 0.21);
    panel(out, flute, a, 18.64, 303.51, 0.046, 5.03, 0.09);
    panel(out, alloy, a, 18.65, 306.27, 0.96, 1.01, 0.13);
    out.pane(glass, at(a, 18.79, 306.38, -0.39), at(a, 0, 0, 0.78), [0, 0.78, 0], 0.82);
    if (i % 4 === 0) {
      panel(out, steel, a, 18.74, 299.48, 0.46, 3.28, 0.84);
      panel(out, alloy, a, 18.56, 303.51, 0.59, 1.51, 0.48);
    }
  }
  for (const a of skyBoxes) {
    panel(out, frame, a, 19.47, 299.74, 3.58, 0.26, 5.49);
    panel(out, sky, a, 20.62, 300, boxWidth, 2.56, 4.27);
    panel(out, alloy, a, 20.55, 302.56, 3.54, 0.18, 4.42);
    for (const x of [-1.66, 0, 1.66]) out.stick(frame, at(a, 24.9, 300, x), at(a, 24.9, 302.58, x), 0.085);
  }
}

function equipment(out: Builder, r: number, y: number, count: number): void {
  for (let i = 0; i < count; i++) {
    const a = tau * i / count;
    const h = 1.05 + 0.28 * (i % 3);
    panel(out, steel, a, r - 0.75, y, 0.85, 0.31, 0.95);
    out.tube(alloy, at(a, r - 0.27, y + 0.29), at(a, r - 0.27, y + h + 0.35), 0.16);
    if (i % 3 === 0) {
      const face = (j: number, d: number, radius: number) =>
        at(a, r + d, y + h + radius * Math.sin(tau * j / 16), radius * Math.cos(tau * j / 16));
      for (let j = 0; j < 16; j++) {
        out.quad(alloy, face(j, -0.34, 0.32), face(j + 1, -0.34, 0.32), face(j + 1, 0.26, 0.86), face(j, 0.26, 0.86));
        out.tri(white, at(a, r - 0.08, y + h), face(j, 0.26, 0.86), face(j + 1, 0.26, 0.86));
        out.tri(steel, at(a, r - 0.34, y + h), face(j + 1, -0.34, 0.32), face(j, -0.34, 0.32));
      }
      out.stick(steel, at(a, r - 0.1, y + h), at(a, r + 0.64, y + h), 0.074);
    } else {
      panel(out, i % 2 ? white : alloy, a, r - 0.23, y + 0.39, 0.48, h, 0.41);
    }
  }
}

// The maintenance jib projects past the west side of the roof.
function jib(out: Builder): void {
  const p = (x: number, y: number, z: number): Vec3 => [x, y, 4.6 + z];
  out.box(steel, p(-8.2, 309.74, -1.65), p(-5.1, 310.54, 1.65));
  for (const s of [-1, 1]) {
    const z = s * 0.89;
    for (const x of [-7.52, -5.8]) out.stick(alloy, p(x, 310.54, z), p(x, 318.56, z), 0.22);
    for (let j = 0; j < 5; j++) {
      const y = 310.54 + 1.56 * j;
      out.stick(red, p(-7.52, y, z), p(-5.8, y + 1.56, z), 0.109);
      out.stick(alloy, p(-5.8, y, z), p(-7.52, y + 1.56, z), 0.109);
    }
    out.stick(white, p(-4.85, 317.6, z), p(-21.92, 318.31, z), 0.19);
    out.stick(alloy, p(-5.72, 318.82, z), p(-21.92, 319.88, z), 0.16);
    for (let k = 0; k < 16; k++) {
      const x = -5.8 - k;
      const y = 317.64 + k * 0.043;
      out.stick(steel, p(x, y, z), p(x - 1, y + 1.25 + k * 0.022, z), 0.09);
    }
    out.stick(alloy, p(-6.5, 317.66, z), p(-8.7, 322.2, z), 0.31);
    out.stick(steel, p(-8.7, 322.2, z), p(-20.96, 319.76, z), 0.063);
    out.stick(frame, p(-21.69, 318.29, z), p(-22.71, 316.51, z), 0.09);
  }
  out.box(alloy, p(-8.32, 316.91, -1.11), p(-4.69, 317.78, 1.11));
  out.box(steel, p(-23.66, 316.22, -1.02), p(-20.34, 316.58, 1.02));
}

function crown(out: Builder, full: boolean): void {
  const n = full ? 64 : 12;
  out.turned(concrete, [[6.84, 309.74], [6.84, 319.16], [7.44, 319.16], [8.79, 320.85],
    [8.79, 321.22], [3.06, 321.22], [3.06, 324.17]], 0, 0, n);
  for (const y of [324.17, 329.21]) {
    out.turned(white, [[3.06, y], [8.74, y + 1.22], [8.74, y + 1.93], [3.06, y + 1.93]], 0, 0, n);
    out.turned(concrete, [[3.06, y + 1.93], [3.06, y + 5.04]], 0, 0, n);
    if (full) {
      rail(out, 8.52, y + 1.93, 36);
      out.turned(steel, [[8.74, y + 1.22], [8.8, y + 1.22], [8.8, y + 1.51], [8.74, y + 1.51]], 0, 0, n);
    }
  }
  out.turned(white, [[3.06, 334.25], [4.45, 336.12], [4.45, 336.5]], 0, 0, n);
  lid(out, steel, 4.45, 336.5, n);
  if (!full) return;
  out.turned(alloy, [[6.84, 312.93], [6.99, 312.93], [6.99, 313.18], [6.84, 313.18]], 0, 0, n);
  rail(out, 8.53, 321.22, 36);
  equipment(out, 15.63, 309.74, 36);
  equipment(out, 7.16, 321.22, 15);
  equipment(out, 7.42, 326.1, 18);
  for (let i = 0; i < 16; i++) {
    const a = tau * i / 16;
    panel(out, flute, a, 6.8, 313.14, 0.075, 6.02, 0.11);
    out.tube(alloy, at(a, 7.63, 331.14), at(a, 7.63, 333.1 + (i % 4) * 0.5), 0.088);
    if (i % 4 === 0) panel(out, beacon, a, 8.38, 332.18, 0.17, 0.22, 0.22);
  }
  jib(out);
}

function mast(out: Builder, full: boolean): void {
  const n = full ? 24 : 8;
  if (full) {
    out.turned(steel, [[0.67, 336.5], [0.49, 384.15], [0.49, 407.68]], 0, 0, n);
    out.turned(white, [[0.49, 407.68], [1.71, 407.68]], 0, 0, n);
    const stages = [
      [336.5, 341.48, 2.72, 2.65, 2],
      [341.48, 360.54, 2.65, 2.41, 7],
      [360.54, 384.15, 2.41, 1.9, 10],
      [384.15, 396.03, 1.9, 1.83, 6],
      [396.03, 407.68, 1.83, 1.54, 6],
    ] as const;
    for (const [start, end, radius, tip, bays] of stages) {
      const joint = (side: number, j: number) => at(0.58 + side * tau / 4,
        radius + (tip - radius) * j / bays, start + (end - start) * j / bays);
      for (let i = 0; i < 4; i++) {
        const m = start >= 384 && start < 396 ? red : steel;
        out.stick(m, joint(i, 0), joint(i, bays), 0.24, 0.24);
        for (let j = 0; j < bays; j++) {
          out.stick(m, joint(i, j), joint(i + 1, j), 0.121);
          out.stick(alloy, joint(i, j), joint(i + 1, j + 1), 0.104);
          out.stick(steel, joint(i + 1, j), joint(i, j + 1), 0.098);
        }
      }
    }
    for (const [y, r] of [[341.48, 4.02], [360.54, 3.46], [384.15, 2.86]] as const) {
      out.turned(steel, [[0.62, y - 0.23], [r, y - 0.23], [r, y], [0.63, y]], 0, 0, n);
      rail(out, r - 0.09, y, 16, 0.9);
      for (const a of [0.2, 2.6, 4.2]) out.tube(alloy, at(a, r - 0.32, y), at(a, r - 0.32, y + 4.24), 0.089);
    }
    for (const x of [-0.31, 0.31]) out.stick(alloy, [x, 336.5, 0.83], [x, 396.15, 0.83], 0.066);
    for (let i = 0; i < 168; i++) {
      const y = 336.64 + i * 0.354;
      out.stick(steel, [-0.34, y, 0.83], [0.34, y, 0.83], 0.046);
    }
    for (let j = 0; j < 14; j++) {
      const y = 384.64 + 1.66 * j;
      const paint = j < 7 ? red : white;
      for (let i = 0; i < 8; i++) {
        const a = tau * i / 8 + 0.18;
        const r = j < 7 ? 2.07 : 2.48;
        panel(out, alloy, a, 0.4, y + 0.41, 0.11, 0.12, r - 0.4);
        panel(out, paint, a, r - 0.16, y, 0.84, 1.03, 0.17);
        for (const s of [-1, 1]) {
          out.stick(paint, at(a, r, y + 0.53), at(a, r + 0.29, y + 0.53, s * 0.56), 0.11);
        }
      }
    }
  } else {
    out.turned(steel, [[2.31, 336.5], [1.65, 384.15]], 0, 0, n);
    out.turned(red, [[1.65, 384.15], [2.04, 395.94]], 0, 0, n);
    out.turned(alloy, [[2.04, 395.94], [2.59, 395.94], [2.59, 407.68], [1.71, 407.68]], 0, 0, n);
  }
  out.turned(white, [[1.71, 407.68], [1.71, 408.04], [0.48, 408.04]], 0, 0, n);
  out.turned(frame, [[0.48, 408.04], [0.41, 419.27], [0.86, 419.27], [0.86, 419.65], [0.35, 419.65]], 0, 0, n);
  out.turned(beacon, [[0.35, 419.65], [0.35, 420.74], [0.21, 421]], 0, 0, n);
  lid(out, beacon, 0.21, 421, n);
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  hall(out, full);
  shaft(out, full);
  trumpet(out, full);
  pod(out, full);
  crown(out, full);
  mast(out, full);
  return out.done();
}

export const klTower: Landmark = {
  id: "kl-tower",
  name: { en: "KL Tower", ja: "KLタワー" },
  place: { en: "Kuala Lumpur, Malaysia", ja: "マレーシア・クアラルンプール" },
  year: 1994,
  height: 421,
  heights: { architectural: 421, roof: 336.5, floor: 282 },
  heightSource: { en: "English Wikipedia: 421 m", ja: "ウィキペディア英語版：421m" },
  at: { lon: 101.70361, lat: 3.15278 },
  turn: 118,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by rajaraman sundaram (CC BY 3.0), Matthias Bethke (CC BY-SA 4.0), Admiralhirohito (CC0), DvTor8303 (CC0), NickLubushko (CC BY-SA 4.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのrajaraman sundaram（CC BY 3.0）、Matthias Bethke（CC BY-SA 4.0）、Admiralhirohito（CC0）、DvTor8303（CC0）、NickLubushko（CC BY-SA 4.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "The photographs show the grooves in the shaft, the pink flare under the observation deck, the bands of windows and the antenna frame.",
      ja: "写真を見ながら、柱の縦の溝、展望台の下で広がるピンク色の部分、帯のように並ぶ窓、アンテナの骨組みをなぞりました。",
    },
  },
  tags: ["tower", "telecommunications", "kuala-lumpur", "malaysia"],
  status: "real",
  setting: { surroundings: "city", light: "crown", from: 263.52, lamp: "#c1cfff" },
  build,
};
