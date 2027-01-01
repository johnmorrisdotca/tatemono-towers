import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

const gold = "grandPalaceBangkokGold";
const leaf = "grandPalaceBangkokLeaf";
const bronze = "grandPalaceBangkokBronze";
const mirror = "grandPalaceBangkokMirror";
const blue = "grandPalaceBangkokCobalt";
const tile = "grandPalaceBangkokTile";
const green = "grandPalaceBangkokGlaze";
const china = "grandPalaceBangkokPorcelain";
const ivory = "grandPalaceBangkokIvory";
const red = "grandPalaceBangkokLacquer";
const dark = "grandPalaceBangkokDoor";
const stone = "grandPalaceBangkokMarble";
const grey = "grandPalaceBangkokGranite";
const jade = "grandPalaceBangkokJade";
const ochre = "grandPalaceBangkokOchre";
const brown = "grandPalaceBangkokRustication";
const shutters = "grandPalaceBangkokShutters";
const lawn = "grandPalaceBangkokLawn";
const foliage = "grandPalaceBangkokTopiary";
const paving = "grandPalaceBangkokPaving";
const height = 45;
const templeX = -116;
const terrace = 275.4;
const spire = templeX - 20.7;
const library = templeX + 1.8;
const bell = templeX + 24.3;
const chapel = terrace - 31.1;
const sides = [-1, 1];
const directions = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const;
const tau = 2 * Math.PI;
type Face = (x: number, y: number, z: number) => Vec3;
type Pair = readonly [number, number];

function face(x: number, z: number, nx: number, nz: number, d = 0): Face {
  return (u, y, v) => [x + nz * u + nx * (v + d), y, z - nx * u + nz * (v + d)];
}

function edge(a: Vec3, b: Vec3): Vec3 {
  return [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
}

function slab(b: Builder, p: Face, m: MaterialName, x: number, w: number, y: number, h: number, z: number, depth: number, shade = 1): void {
  const a = p(x - w / 2, y, z);
  b.block(m, a, edge(a, p(x + w / 2, y, z)), [0, h, 0], edge(a, p(x - w / 2, y, z + depth)), shade);
}

function panel(b: Builder, p: Face, m: MaterialName, x: number, w: number, y: number, h: number, z: number, shade = 1): void {
  const a = p(x - w / 2, y, z);
  b.pane(m, a, edge(a, p(x + w / 2, y, z)), [0, h, 0], shade);
}

function lozenge(b: Builder, p: Face, x: number, y: number, z: number, w: number, h: number, m: MaterialName): void {
  const l = p(x - w, y, z);
  const r = p(x + w, y, z);
  const top = p(x, y + h, z);
  const foot = p(x, y - h, z);
  const crown = p(x, y, z + w * 0.45);
  b.tri(m, foot, r, crown, 0.74);
  b.tri(m, r, top, crown, 0.94);
  b.tri(m, top, l, crown);
  b.tri(m, l, foot, crown, 0.82);
}

// Chofa rise from the ridge. The lower finials turn back over the tiles.
function horn(b: Builder, p: Face, x: number, y: number, z: number, h: number, side: number): void {
  const profile = side === 0
    ? [[0, 0, 0.075], [0.13, 0.04, 0.104], [0.28, 0.085, 0.053], [0.61, 0.15, 0.031],
      [0.7, 0.145, 0.05], [0.86, 0.105, 0.023], [1, 0.04, 0]]
    : [[0, 0, 0.12], [0.22, 0.15, 0.135], [0.4, 0.105, 0.071], [0.59, 0.16, 0.095],
      [0.76, 0.17, 0.057], [0.9, 0.12, 0.03], [1, 0.018, 0]];
  const facets = h > 1.5 ? 4 : 3;
  const point = (i: number, j: number) => {
    const [v, shift, r] = profile[i]!;
    const a = j * tau / facets;
    return p(x + h * (side * shift! + r! * Math.sin(a)), y + h * v!, z + h * (side ? 0 : shift!) + h * r! * Math.cos(a));
  };
  for (let i = 0; i < profile.length - 1; i++) {
    for (let j = 0; j < facets; j++) {
      if (i === profile.length - 2) b.tri(leaf, point(i, j), point(i, j + 1), point(i + 1, j));
      else b.quad(gold, point(i, j), point(i, j + 1), point(i + 1, j + 1), point(i + 1, j), j === 2 ? 0.82 : 1);
    }
  }
}

function steps(b: Builder, p: Face, w: number, foot: number, h: number, run: number, full: boolean): void {
  const n = full ? Math.ceil(h / 0.17) : 1;
  for (let i = 0; i < n; i++) {
    const y = foot + h * (n - i) / n;
    const z = run * (i + 1) / n;
    if (full) {
      const a = p(-w / 2, y, z);
      b.pane(stone, a, edge(a, p(w / 2, y, z)), edge(a, p(-w / 2, y, run * i / n)));
      panel(b, p, grey, 0, w, y - h / n, h / n, z);
    } else slab(b, p, stone, 0, w, foot, y - foot, run * i / n, run / n);
  }
  if (!full) return;
  for (const s of sides) {
    const x = s * (w / 2 + 0.18);
    const a = p(x, foot + h + 0.54, 0);
    const c = p(x, foot + 0.54, run);
    b.stick(stone, a, c, 0.47, 0.2);
    b.stick(gold, p(x, foot + h + 0.66, 0), p(x, foot + 0.66, run), 0.23, 0.1);
    for (const k of sides) {
      const u = x + k * 0.185;
      const z0 = k > 0 ? run : 0;
      const z1 = run - z0;
      b.quad(stone, p(u, foot, z0), p(u, foot, z1),
        p(u, foot + 0.54 + h * z0 / run, z1), p(u, foot + 0.54 + h * z1 / run, z0));
    }
    const end = p(x, foot, run);
    slab(b, p, stone, x, 0.59, foot, 0.86, run - 0.24, 0.48);
    b.turned(gold, [[0.21, foot + 0.85], [0.24, foot + 1.01], [0, foot + 1.5]], end[0], end[2], 8);
  }
}

function platform(b: Builder, full: boolean): void {
  const p = face(templeX, terrace, 0, 1);
  slab(b, p, stone, 0, 80, 0, 2.85, -13.2, 26.4);
  slab(b, p, full ? grey : stone, 0, 80.7, 2.85, 0.23, -13.55, 27.1);
  if (full) {
    for (const [y, h, lip, m] of [
      [0, 0.36, 0.47, grey], [0.36, 0.21, 0.3, stone], [0.57, 0.16, 0.2, grey],
      [0.73, 0.2, 0.24, stone], [2.26, 0.13, 0.12, grey], [2.39, 0.23, 0.24, stone],
      [2.62, 0.23, 0.41, stone], [3.08, 0.08, 0.35, stone],
    ] as const) slab(b, p, m, 0, 80 + 2 * lip, y, h, -13.2 - lip, 26.4 + 2 * lip);
  }
  for (const [nx, nz] of directions) {
    const q = face(templeX, terrace, nx, nz, nx ? 40 : 13.2);
    const span = nx ? 13.2 : 40;
    const entries = nx ? [0] : nz > 0 ? [spire - templeX, library - templeX, bell - templeX] : [templeX - library];
    let left = -span;
    for (const x of [...entries, span + 2.35]) {
      const right = x - 2.35;
      if (full) {
        const n = Math.ceil((right - left) / 2.6);
        const w = (right - left) / n;
        slab(b, q, stone, (left + right) / 2, right - left, 3.16, 0.19, -0.21, 0.46);
        slab(b, q, stone, (left + right) / 2, right - left, 3.87, 0.17, -0.22, 0.48);
        for (let i = 0; i < n; i++) {
          const u = left + i * w;
          slab(b, q, stone, u, 0.39, 0.85, 2.05, -0.1, 0.26);
          slab(b, q, stone, u, 0.35, 3.16, 0.98, -0.16, 0.38);
          panel(b, q, grey, u + w / 2, w - 0.59, 1.11, 0.96, 0.012);
          panel(b, q, stone, u + w / 2, w - 0.69, 1.16, 0.86, 0.023, 0.9);
          for (let k = 1; k < 7; k++) {
            const v = u + k * w / 7;
            panel(b, q, stone, v, 0.15, 3.35, 0.52, 0.095);
            b.pane(stone, q(v + 0.075, 3.35, -0.055), edge(q(0, 0, 0), q(-0.15, 0, 0)), [0, 0.52, 0]);
          }
        }
      }
      if (x < span) {
        const a = q(x, 0, 0);
        steps(b, face(a[0], a[2], nx, nz), 4, 0, full ? 3.16 : 3.08, 4.4, full);
      }
      left = x + 2.35;
    }
  }
}

// The gold bell narrows into a square throne and a stack of diminishing rings.
function chedi(b: Builder, full: boolean): void {
  if (!full) {
    b.turned(gold, [[9.3, 3.08], [9.3, 5], [8, 6], [7.2, 10], [5.5, 12], [4.7, 19.1],
      [3.7, 20.4], [2.8, 21], [3.05, 23.5], [1.45, 28], [0.47, 35], [0, 42]], bell, terrace, 12);
    return;
  }
  const outline: Pair[] = [
    [9.42, 3.16], [9.42, 3.54], [9.1, 3.73], [9.1, 4.1], [8.79, 4.31], [8.79, 4.58], [9, 4.7],
    [9, 4.91], [8.42, 5.2], [8.42, 5.58], [8, 5.85], [7.64, 6.65], [7.69, 7.24], [8.03, 7.54],
    [8.03, 7.81], [7.57, 8.09], [7.57, 8.28], [7.85, 8.49], [7.85, 8.72], [7.33, 8.96],
    [7.33, 9.22], [7.59, 9.36], [7.59, 9.61], [6.94, 9.87], [6.94, 10.08], [7.09, 10.23],
    [7.09, 10.53], [6.67, 10.72], [6.21, 10.95], [5.84, 11.36], [5.52, 12.1], [5.28, 13.2],
    [5.06, 15.4], [4.91, 17.36], [4.76, 18.59], [4.54, 19.42], [4.11, 20], [3.42, 20.45],
    [2.76, 20.69], [2.42, 20.85], [0, 20.85],
  ];
  const circles = outline.slice(26).map(([r, y]) => Array.from({ length: 40 }, (_, i): Vec3 =>
    [bell + r * Math.sin(tau * i / 40), y, terrace + r * Math.cos(tau * i / 40)]));
  b.turned(gold, outline.slice(0, 27), bell, terrace, 40, i => outline[i + 1]![0] > outline[i]![0] ? 0.71 : 1);
  b.skin(gold, circles, { shade: (i, j) => 0.978 + 0.022 * Math.cos(j * 2.7 + i * 0.6) });
  const p = face(bell, terrace, 0, 1);
  for (const [y, w, h, m] of [[20.64, 5.92, 0.36, gold], [21, 5.49, 0.92, bronze],
    [21.92, 5.91, 0.24, leaf], [22.16, 6.22, 0.31, gold]] as const) slab(b, p, m, 0, w, y, h, -w / 2, w);
  for (const [nx, nz] of directions) {
    const q = face(bell, terrace, nx, nz);
    for (let i = -5; i <= 5; i++) lozenge(b, q, i * 0.47, 21.46, 2.75, 0.21, 0.43, leaf);
    slab(b, q, gold, 0, 3.5, 3.16, 3.91, 7.42, 2.3);
    panel(b, q, bronze, 0, 2.35, 3.21, 3.51, 9.73, 0.65);
    panel(b, q, dark, 0, 1.7, 3.21, 3.15, 9.75);
    for (const s of sides) {
      slab(b, q, leaf, s * 1.22, 0.3, 3.16, 3.86, 9.61, 0.37);
      b.stick(leaf, q(s * 1.94, 6.93, 9.91), q(0, 9.54, 9.91), 0.21);
      horn(b, q, s * 1.91, 6.84, 9.91, 1.03, s);
    }
    b.tri(bronze, q(-1.96, 6.87, 9.81), q(1.96, 6.87, 9.81), q(0, 9.54, 9.81));
    for (const s of sides) {
      const a = q(s * 1.96, 6.87, 9.81);
      const c = q(s * 1.96, 6.87, 7.31);
      b.quad(gold, s > 0 ? a : c, s > 0 ? c : a, q(0, 9.54, s > 0 ? 7.31 : 9.81), q(0, 9.54, s > 0 ? 9.81 : 7.31));
    }
    lozenge(b, q, 0, 7.91, 9.83, 0.76, 1.05, leaf);
    horn(b, q, 0, 9.41, 9.9, 1.34, 0);
  }
  const rings: Pair[] = [[2.49, 22.46], [2.72, 22.89], [3.14, 23.32]];
  for (let i = 0; i < 23; i++) {
    const t = i / 23;
    const r = 0.41 + 2.73 * (1 - t) ** 2.05;
    const y = 23.32 + 11.73 * (1.31 * t - 0.31 * t * t);
    const lip = 0.05 + 0.061 * r;
    rings.push([r, y + 0.11], [r - lip, y + 0.21], [r - lip * 1.22, y + 0.29]);
  }
  rings.push([0.46, 35.05], [0.28, 36.52], [0.13, 41.3], [0.21, 41.51], [0, 42]);
  b.turned(gold, rings, bell, terrace, 24, i => i > 2 && i % 3 === 2 ? 0.6 : 1);
}

function inlay(b: Builder, p: Face, x: number, y: number, z: number, w: number, h: number, m: MaterialName): void {
  b.quad(m, p(x, y - h, z), p(x + w, y, z), p(x, y + h, z), p(x - w, y, z));
}

function column(b: Builder, x: number, z: number, base: number, top: number, w: number, full: boolean): void {
  const p = face(x, z, 0, 1);
  slab(b, p, gold, 0, w, base, top - base, -w / 2, w);
  if (!full) return;
  for (const [y, size, h, m] of [
    [base, 1.54, 0.23, bronze], [base + 0.23, 1.4, 0.23, leaf], [base + 0.46, 1.19, 0.41, gold],
    [base + 0.87, 1.26, 0.12, leaf], [top - 1.44, 1.14, 0.14, bronze], [top - 0.5, 1.34, 0.31, gold],
    [top - 0.19, 1.68, 0.19, leaf],
  ] as const) slab(b, p, m, 0, w * size, y, h, -w * size / 2, w * size);
  for (const [nx, nz] of directions) {
    const q = face(x, z, nx, nz, w / 2);
    panel(b, q, mirror, 0, w * 0.58, base + 0.99, top - base - 2.43, 0.012);
    for (const s of sides) panel(b, q, leaf, s * w * 0.35, w * 0.065, base + 0.99, top - base - 2.43, 0.018);
    for (let i = 0; i < 7; i++) {
      inlay(b, q, 0, base + 0.99 + (top - base - 2.43) * (i + 0.5) / 7, 0.018, w * 0.23, 0.32, i % 2 ? gold : bronze);
    }
    for (let k = -1; k <= 1; k++) {
      const u = k * w * 0.33;
      const foot = q(u, top - 1.43, 0);
      const bud = q(u * 1.55, top - 0.21, 0.29);
      const ridge = q(u * 1.19, top - 0.63, 0.22);
      for (const s of sides) {
        const tip = q(u * 1.23 + s * w * 0.21, top - 0.53, 0.12);
        b.tri(s > 0 ? gold : bronze, foot, s > 0 ? tip : ridge, s > 0 ? ridge : tip);
        b.tri(leaf, bud, s > 0 ? ridge : tip, s > 0 ? tip : ridge);
      }
    }
  }
}

function doorway(b: Builder, p: Face, x: number, base: number, h: number, w: number, full: boolean, window = false): void {
  panel(b, p, gold, x, w + 0.56, base, h + 0.26, 0.032);
  panel(b, p, dark, x, w, base, h, 0.051, 0.86);
  const y = base + h;
  b.tri(gold, p(x - w * 0.78, y + 0.22, 0.05), p(x + w * 0.78, y + 0.22, 0.05), p(x, y + w * 1.14, 0.05));
  if (!full) return;
  const normal = edge(p(0, 0, 0), p(0, 0, 1));
  b.rib(bronze, p(x - w / 2 - 0.42, base + 0.085, 0), p(x + w / 2 + 0.42, base + 0.085, 0), 0.17, 0.4, normal);
  b.rib(leaf, p(x - w / 2 - 0.47, y + 0.125, 0), p(x + w / 2 + 0.47, y + 0.125, 0), 0.25, 0.46, normal);
  panel(b, p, bronze, x, 0.066, base, h, 0.078);
  for (const s of sides) {
    const jamb = x + s * (w / 2 + 0.13);
    b.rib(gold, p(jamb, base, 0), p(jamb, y, 0), 0.26, 0.31, normal);
    panel(b, p, leaf, jamb, 0.096, base, h, 0.314);
    b.rib(leaf, p(x + s * w * 0.77, y + 0.21, 0.05), p(x, y + w * 1.14, 0.05), 0.14, 0.22, normal);
    if (!window) {
      for (let k = 0; k < 5; k++) lozenge(b, p, x + s * w * 0.25, base + h * (k + 0.5) / 5, 0.061, w * 0.19, h * 0.086, bronze);
    }
  }
  lozenge(b, p, x, y + 0.48 * w, 0.084, w * 0.28, w * 0.33, blue);
  lozenge(b, p, x, y + 0.48 * w, 0.21, w * 0.13, w * 0.22, leaf);
  horn(b, p, x, y + w * 1.12, 0.2, 0.85, 0);
}

function mondop(b: Builder, full: boolean): void {
  const p = face(library, terrace, 0, 1);
  slab(b, p, stone, 0, 16.5, 3.08, 1.39, -8.25, 16.5);
  slab(b, p, mirror, 0, 10.9, 4.47, 10.03, -5.45, 10.9);
  if (full) {
    for (const [y, w, h, m] of [[3.4, 16.94, 0.16, grey], [4.04, 16.8, 0.23, stone],
      [4.47, 15.52, 0.29, gold], [4.76, 11.44, 0.51, bronze], [13.61, 11.37, 0.42, gold],
      [14.03, 15.86, 0.47, red]] as const) slab(b, p, m, 0, w, y, h, -w / 2, w);
  }
  for (const [nx, nz] of directions) {
    const q = face(library, terrace, nx, nz, 5.45);
    doorway(b, q, 0, 4.76, 5, 2.19, full);
    for (let i = 0; i < 5; i++) {
      const a = q(2.8 * i - 7, 0, 1.55);
      column(b, a[0], a[2], 4.47, 14.27 + (full ? 0 : 0.23), 0.71, full);
    }
    if (!full) continue;
    steps(b, face(library, terrace, nx, nz, 8.25), 2.48, 3.16, 1.31, 1.83, true);
    for (let i = -9; i <= 9; i++) {
      for (let j = 0; j < 11; j++) {
        const x = (i + (j % 2) / 2) * 0.54;
        if (Math.abs(x) < 1.64) continue;
          inlay(b, q, x, 5.65 + 0.74 * j, 0.013, 0.235, 0.35, (i + j) % 3 ? gold : leaf);
      }
    }
    for (const s of sides) {
      slab(b, q, gold, s * 4.58, 5.72, 4.76, 0.54, 1.96, 0.22);
      slab(b, q, leaf, s * 4.58, 5.72, 5.63, 0.1, 1.91, 0.32);
      for (let j = 0; j < 12; j++) panel(b, q, bronze, s * (1.83 + j * 0.5), 0.13, 5.3, 0.33, 2.14);
    }
  }
  // Each tier returns in three steps around the corners of the library.
  const tiers: Pair[] = [[8.13, 14.5], [6.83, 17.15], [5.65, 19.54], [4.64, 21.78],
    [3.79, 23.82], [3.08, 25.7], [2.42, 27.41], [1.92, 29.02]];
  for (let k = 0; k < tiers.length - 1; k++) {
    const [r, y] = tiers[k]!;
    const [next, top] = tiers[k + 1]!;
    const rise = top - y;
    const neck = next - 0.53;
    const rim = full ? [[-0.84, 0.84], [-0.67, 0.84], [-0.67, 1],
      [0.67, 1], [0.67, 0.84], [0.84, 0.84]] as const
      : [[-1, 1], [1, 1]] as const;
    for (const [nx, nz] of directions) {
      const q = face(library, terrace, nx, nz);
      const at = (i: number, radius: number, dy: number) => q(rim[i]![0] * radius, y + dy, rim[i]![1] * radius);
      const band = (a: number, h: number, c: number, top: number, m: MaterialName, shade = 1) => {
        for (let i = 0; i < rim.length - 1; i++) {
          b.quad(m, at(i, a, h), at(i + 1, a, h), at(i + 1, c, top), at(i, c, top), shade);
        }
      };
      if (full) {
        band(r - 0.53, 0, r, 0.13, bronze, 0.62);
        band(r, 0.13, r, 0.34, gold);
        band(r, 0.34, r - 0.21, 0.43, leaf);
        band(r - 0.21, 0.43, r - 0.32, 0.61, bronze);
        band(r - 0.32, 0.61, neck + 0.18, rise - 0.36, k < 3 ? mirror : bronze, 0.79);
        band(neck + 0.18, rise - 0.36, neck, rise - 0.21, gold);
        band(neck, rise - 0.21, neck, rise, red, 0.72);
        for (const i of [0, 2, 3]) {
          b.stick(leaf, at(i, r - 0.15, 0.39), at(i, neck, rise), 0.16);
          const a = at(i, r - 0.07, 0.29);
          horn(b, face(a[0], a[2], nx, nz), 0, a[1], 0, 0.65 + r * 0.093, i === 3 ? 1 : -1);
        }
        const n = Math.ceil(2.6 * r);
        for (let i = 0; i < n; i++) {
          const x = 1.32 * r * ((i + 0.5) / n - 0.5);
          lozenge(b, q, x, y + 0.21, r + 0.014, 0.15, 0.23, leaf);
          const tip = q(x * (neck + 0.18) / r, top - 0.36, neck + 0.21);
          const mid = q(x * 0.94, y + 0.81, r - 0.19);
          b.tri(gold, q(x - 0.19, y + 0.37, r), mid, tip);
          b.tri(leaf, mid, q(x + 0.19, y + 0.37, r), tip);
        }
      } else {
        if (k === 0) band(5.45, 0, r, 0, bronze);
        band(r, 0, r, 0.48, gold);
        band(r, 0.48, next, rise, k < 3 ? mirror : bronze);
      }
    }
  }
  const needle: Pair[] = [[full ? 1.36 : 1.9, 29.02], [full ? 2 : 2.74, 29.09], [1.36, 29.38], [0.83, 30.84]];
  if (full) {
    for (let i = 0; i < 16; i++) {
      const y = 30.85 + i * 0.29;
      const r = 0.24 + 0.63 * (1 - i / 16) ** 1.55;
      needle.push([r, y], [r, y + 0.12], [r - 0.12, y + 0.22]);
    }
  }
  needle.push([0.245, 35.51], [0.15, 38.66], [0.24, 38.83], [0.11, 39.14], [0.078, 43.36], [0.21, 43.56], [0, 44.6]);
  b.turned(gold, needle, library, terrace, full ? 12 : 6);
}

// The prang has a lobed porcelain shaft above four recessed shrine fronts.
function prang(b: Builder, full: boolean): void {
  if (!full) {
    b.turned(china, [[4.6, 18], [4.6, 25], [2.74, 29.1], [1.58, 38.1], [1.22, 40.25], [0, 41.2]], spire, terrace, 8);
    b.turned(gold, [[1.08, 40.2], [0.35, 41.8], [0, height]], spire, terrace, 6);
    return;
  }
  const p = face(spire, terrace, 0, 1);
  slab(b, p, mirror, 0, 8.6, 18, 7.42, -4.3, 8.6);
  for (const [nx, nz] of directions) {
    const q = face(spire, terrace, nx, nz, 4.3);
    doorway(b, q, 0, 21.26, 2.31, 1.51, true);
    for (const s of sides) {
      for (let j = 0; j < 3; j++) {
        const x = s * (1.68 + j * 0.94);
        slab(b, q, j % 2 ? ivory : gold, x, 0.68, 20.38, 4.83, -0.21, 0.52);
        for (let i = 0; i < 5; i++) lozenge(b, q, x, 21.15 + 0.84 * i, 0.32, 0.28, 0.41, j % 2 ? green : leaf);
      }
    }
    slab(b, q, gold, 0, 8.91, 25.01, 0.42, -0.23, 0.49);
    for (let j = -7; j <= 7; j++) {
      const u = j * 0.57;
      lozenge(b, q, u, 25.24, 0.27, 0.27, 0.3, leaf);
      b.tri(gold, q(u - 0.28, 25.4, 0.21), q(u + 0.28, 25.4, 0.21), q(u, 26.54, 0.32));
    }
  }
  const at = (i: number, r: number, y: number): Vec3 => {
    const a = tau * i / 32;
    const radius = r * (1 + 0.047 * Math.cos(8 * a) + 0.019 * Math.cos(16 * a));
    return [spire + Math.sin(a) * radius, y, terrace + Math.cos(a) * radius];
  };
  const band = (r: number, y: number, next: number, top: number, m: MaterialName) => {
    for (let i = 0; i < 32; i++) {
      b.quad(m, at(i, r, y), at(i + 1, r, y), at(i + 1, next, top), at(i, next, top),
        next > r ? 0.73 : i % 4 === 1 ? 0.87 : 1);
    }
  };
  const profile: Pair[] = [[4.53, 25.41], [3.79, 26.66], [3.06, 27.91], [2.62, 29.25], [2.29, 30.71],
    [2.08, 32.34], [1.93, 33.93], [1.81, 35.56], [1.69, 37.12], [1.54, 38.46], [1.34, 39.53], [1.04, 40.34]];
  for (let k = 0; k < profile.length - 1; k++) {
    const [r, y] = profile[k]!;
    const [next, top] = profile[k + 1]!;
    band(r, y, r + 0.16, y + 0.1, bronze);
    band(r + 0.16, y + 0.1, r + 0.13, y + 0.27, leaf);
    band(r + 0.13, y + 0.27, r - 0.09, y + 0.44, ivory);
    band(r - 0.09, y + 0.44, next, top - 0.16, k % 3 ? china : green);
    band(next, top - 0.16, next, top, gold);
    for (let j = 0; j < 16; j++) {
      const i = j * 2;
      const a = at(i, r + 0.12, y + 0.25);
      const apex = at(i, next + 0.16, top + 0.08);
      const l = at(i - 0.91, r + 0.1, y + 0.28);
      const u = at(i + 0.91, r + 0.1, y + 0.28);
      const c = at(i, r + 0.29, y + 0.51);
      b.tri(bronze, a, u, c);
      b.tri(j % 2 ? ivory : leaf, c, u, apex);
      b.tri(j % 2 ? china : gold, l, c, apex);
      b.tri(gold, l, a, c);
      if (j % 2 === 0) b.stick(gold, a, apex, 0.093);
    }
  }
  b.turned(gold, [[1.24, 40.27], [1.11, 40.67], [0.52, 41.04], [0.56, 41.27], [0.21, 41.54],
    [0.18, 42.12], [0.41, 42.29], [0.13, 42.56], [0, height]], spire, terrace, 20);
  for (let j = 0; j < 8; j++) {
    const q = face(spire, terrace, Math.sin(tau * j / 8), Math.cos(tau * j / 8));
    b.stick(gold, q(0, 41.29, 0.28), q(0, 41.7, 0.82), 0.092);
    horn(b, q, 0, 41.61, 0.8, 0.87, 0);
  }
}

// Rows of overlapping tiles sit inside contrasting glazed borders.
function slope(b: Builder, at: (u: number, v: number) => Vec3, field: MaterialName, rows: number, full: boolean, end = 0): void {
  const patch = (m: MaterialName, l: number, r: number, low: number, high: number, shade = 1) =>
    b.quad(m, at(l, low), at(r, low), at(r, high), at(l, high), shade);
  if (!full) {
    patch(field, 0, 1, 0, 1);
    return;
  }
  const border = field === tile || field === ochre ? jade : tile;
  const left = end < 0 ? 0 : 0.072;
  const right = end > 0 ? 1 : 0.928;
  for (const [l, r] of [[0, left], [left, right], [right, 1]] as const) {
    if (l === r) continue;
    patch(ivory, l, r, 0, 0.048);
    patch(border, l, r, 0.048, 0.16);
    patch(border, l, r, 0.87, 0.962);
    patch(ivory, l, r, 0.962, 1);
    if (l !== left) patch(border, l, r, 0.16, 0.87);
    b.beam(red, at(l, 0), at(r, 0), 0.21);
  }
  for (let j = 0; j < rows; j++) {
    const v = 0.16 + j * 0.71 / rows;
    const t = v + 0.71 / rows;
    patch(field, left, right, v, v + 0.066 / rows, 0.48);
    patch(field, left, right, v + 0.066 / rows, t, 0.953 + 0.047 * Math.cos(j * 5.2));
  }
}

function pediment(b: Builder, p: Face, d: number, y: number, w: number, h: number, full: boolean, outer: boolean): void {
  const at = (u: number, v: number, z: number) => p(u * w, y + v * h, d + z);
  b.tri(full ? h > 6.4 ? bronze : blue : gold, at(-1, 0, 0), at(1, 0, 0), at(0, 1, 0));
  if (!full) {
    b.tri(leaf, at(-0.055, 0.97, 0.02), at(0.055, 0.97, 0.02), at(0, 1.22, 0.34));
    for (const s of sides) b.tri(leaf, at(s - 0.078, 0, 0.02), at(s + 0.078, 0, 0.02), at(s * 1.07, 0.2, 0.02));
    return;
  }
  slab(b, p, gold, 0, w * 2.02, y - 0.14, 0.27, d - 0.16, 0.48);
  slab(b, p, leaf, 0, w * 2.08, y + 0.13, 0.09, d - 0.15, 0.52);
  const rake: Pair[] = [[0, 1], [0.37, 0.627], [0.42, 0.535], [0.49, 0.504], [0.61, 0.33],
    [0.685, 0.32], [0.76, 0.18], [0.83, 0.15], [0.925, 0.049], [1.02, 0.041]];
  for (const s of sides) {
    b.stick(red, at(0, 0.98, 0.12), at(s, -0.02, 0.12), 0.43, 0.36);
    b.stick(leaf, at(0, 0.87, 0.09), at(s * 0.83, 0.03, 0.09), 0.19, 0.17);
    for (let i = 1; i < rake.length; i++) {
      const [x0, v0] = rake[i - 1]!;
      const [x1, v1] = rake[i]!;
      b.rib(gold, at(s * x0, v0, 0.16), at(s * x1, v1, 0.16), 0.34, 0.31, edge(at(0, 0, 0), at(0, 0, 1)));
      const n = Math.ceil((x1 - x0) * w * 3.5);
      const tooth = (j: number, dx: number, dv: number, z: number) =>
        at(s * (x0 + (x1 - x0) * j / n) + dx, v0 + (v1 - v0) * j / n + dv, z);
      for (let j = 0; j < n; j++) {
        const a = tooth(j + (s > 0 ? 0 : 0.9), 0, 0, 0.31);
        const c = tooth(j + (s > 0 ? 0.9 : 0), 0, 0, 0.31);
        const tip = tooth(j + 0.5, s * 0.13 / w, 0.55 / h, 0.34);
        const mid = tooth(j + 0.5, s * 0.08 / w, 0.24 / h, 0.51);
        b.tri(leaf, a, mid, tip);
        b.tri(gold, mid, c, tip);
        b.tri(bronze, c, a, tip);
      }
    }
    horn(b, p, s * w * 1.01, y + 0.025 * h, d + 0.27, h * 0.3, s);
  }
  horn(b, p, 0, y + h - 0.15, d + 0.2, h * 0.41, 0);
  if (!outer) return;
  for (let i = -12; i <= 12; i++) lozenge(b, p, i * w / 13, y + 0.016, d + 0.324, 0.13, 0.13, leaf);
  // The gold scrolls curl inward on either side of the central flame.
  for (const s of sides) {
    for (const [x, v, scale] of [[0.31, 0.212, 1], [0.53, 0.143, 0.72], [0.255, 0.405, 0.73],
      [0.438, 0.31, 0.51], [0.14, 0.539, 0.68], [0.072, 0.683, 0.44], [0.69, 0.09, 0.37]] as const) {
      const curl = (i: number, side: number) => {
        const t = i / 9;
        const a = 2.73 + t * 8.18;
        const r = 1 - 0.81 * t + side * 0.157;
        return at(s * (x + 0.147 * scale * r * Math.cos(a)), v + scale * (0.125 * r * Math.sin(a)
          + 0.136 * Math.max(0, 1 - 6 * t)), side === 0 ? 0.24 : 0.003);
      };
      for (let i = 0; i < 9; i++) {
        for (const k of [-1, 0]) {
          const a = s > 0 ? k : k + 1;
          const c = s > 0 ? k + 1 : k;
          b.quad(k ? gold : leaf, curl(i, a), curl(i, c), curl(i + 1, c), curl(i + 1, a));
        }
      }
    }
    const flame: Pair[] = [[0, 0.081], [0.124, 0.126], [0.189, 0.219], [0.162, 0.318],
      [0.095, 0.369], [0.11, 0.413], [0.046, 0.476], [0, 0.613]];
    for (let i = 1; i < flame.length; i++) {
      const [a, v] = flame[i - 1]!;
      const [c, t] = flame[i]!;
      const l = at(s * a, v, 0.27);
      const r = at(s * c, t, 0.27);
      b.tri(ivory, at(0, 0.26, 0.18), s > 0 ? l : r, s > 0 ? r : l);
      b.rib(gold, l, r, 0.17, 0.12, edge(at(0, 0, 0), at(0, 0, 1)));
    }
  }
  lozenge(b, p, 0, y + 0.213 * h, d + 0.22, w * 0.128, h * 0.075, bronze);
  lozenge(b, p, 0, y + 0.284 * h, d + 0.32, w * 0.063, h * 0.112, gold);
  const centre = at(0, 0.35, 0.36);
  b.turned(leaf, [[0.03, y + 0.34 * h], [0.17, y + 0.374 * h], [0.145, y + 0.405 * h],
    [0.085, y + 0.425 * h], [0, y + 0.49 * h]], centre[0], centre[2], 8);
  for (const s of sides) {
    b.stick(gold, at(s * 0.038, 0.33, 0.37), at(s * 0.084, 0.27, 0.47), 0.125);
    b.stick(leaf, at(s * 0.084, 0.27, 0.47), at(0, 0.31, 0.58), 0.116);
  }
}

// The long nave and the four arms of the pantheon have successively lower gables.
function roof(b: Builder, p: Face, length: number, temple: boolean, full: boolean): void {
  const w = temple ? 4.22 : 4.4;
  const base = temple ? 14.06 : 16.54;
  const tiers = temple ? 3 : 2;
  const step = temple ? 3.33 : 2.24;
  const drop = temple ? 1.39 : 1.55;
  const apron = temple ? 3.64 : 1.85;
  const end = length - apron;
  const field = temple ? tile : green;
  let start = 0;
  for (let k = tiers - 1; k >= 0; k--) {
    const width = temple ? w + k * 1.11 : w;
    const h = temple ? 6.47 + k * 0.94 : 7.82;
    const y = base + drop * k;
    const d = end - k * step;
    for (const s of sides) {
      const at = (u: number, v: number) => {
        const t = s > 0 ? 1 - u : u;
        const lift = full ? Math.max(0, (t - 0.928) / 0.072) * (0.29 + 0.24 * v) : 0;
        return p(s * width * (1 - v), y + h * v + lift, start + t * (d - start));
      };
      slope(b, at, field, 22, full, start ? 0 : s);
      if (k > 0) {
        const a = s > 0 ? d : start;
        const c = s > 0 ? start : d;
        const foot = base - (width - w) * 0.44;
        b.quad(full ? red : field, p(s * width, foot, a), p(s * width, foot, c),
          p(s * width, y + (full && c === d ? 0.29 : 0), c), p(s * width, y + (full && a === d ? 0.29 : 0), a), 0.76);
        if (full) {
          b.stick(leaf, p(s * width, y - 0.32, start), p(s * width, y - 0.32, d), 0.12);
          b.stick(leaf, p(s * width, foot + 0.18, start), p(s * width, foot + 0.18, d), 0.13);
        }
      }
      if (full) {
        const below = (u: number, v: number): Vec3 => {
          const [x, level, z] = at(u, v);
          return [x, level - 0.14, z];
        };
        b.quad(red, below(0, 1), below(1, 1), below(1, 0), below(0, 0), 0.59);
        b.stick(ivory, at(s > 0 ? 0 : 1, 0), at(s > 0 ? 0 : 1, 1), 0.19);
      }
    }
    if (full) {
      const joint = d - (d - start) * 0.072;
      b.stick(ivory, p(0, y + h, start), p(0, y + h, joint), 0.3, 0.19);
      b.stick(ivory, p(0, y + h, joint), p(0, y + h + 0.53, d), 0.3, 0.19);
    }
    if (k > 0 || full) {
      const foot = base - (width - w) * 0.44;
      panel(b, p, red, 0, 2 * width, foot, y - foot + (full ? 0.29 : 0), d, 0.7);
    }
    pediment(b, p, d, y + (full ? 0.29 : 0), width, h + (full ? 0.24 : 0), full, k === 0);
    start = d;
  }
  const n = temple ? 3 : 2;
  const spread = temple ? 7.6 : 2.83;
  const fall = temple ? 3.21 : 2.89;
  for (let i = 0; i < n; i++) {
    const r = w + spread * i / n;
    const next = r + spread / n;
    const y = base - fall * i / n;
    const d = end + apron * i / n;
    const low = y - fall / n;
    const at = (u: number, v: number) => p((2 * u - 1) * (next - v * spread / n), low + (y - low) * v, d + apron * (1 - v) / n);
    slope(b, at, temple ? jade : green, 7, full);
    for (const s of sides) {
      slope(b, (u, v) => p(s * (next - v * spread / n), low + (y - low) * v,
        (s > 0 ? 1 - u : u) * (d + apron * (1 - v) / n)), temple ? tile : green, 7, full, s);
      if (full) {
        b.stick(ivory, at(s > 0 ? 1 : 0, 0), at(s > 0 ? 1 : 0, 1), 0.19);
        horn(b, p, s * next, low - 0.08, d + apron / n, temple ? 1.71 : 1.18, s);
      }
    }
  }
  if (full) {
    slab(b, p, red, 0, 2 * (w + spread), base - fall - 0.32, 0.29, 0, length, 0.75);
    slab(b, p, gold, 0, 2 * (w + spread - 0.28), base - fall - 0.46, 0.14, 0, length - 0.29);
  }
}

function hall(b: Builder, full: boolean): void {
  const p = face(templeX - 2, chapel, -1, 0);
  slab(b, p, stone, 0, 24.8, 0, 1.54, -26.5, 53);
  slab(b, p, full ? bronze : gold, 0, 13.6, 1.54, 9.31, -18.8, 37.6);
  if (full) {
    for (const [y, w, d, h, m] of [[0, 25.5, 53.8, 0.27, grey], [0.37, 25.11, 53.32, 0.18, stone],
      [1.21, 25.25, 53.45, 0.19, grey], [1.54, 23.06, 51.7, 0.25, gold], [1.79, 22.85, 51.5, 0.24, red],
      [2.03, 22.63, 51.3, 0.16, leaf], [2.19, 14.22, 38.2, 0.41, mirror]] as const) {
      slab(b, p, m, 0, w, y, h, -d / 2, d);
    }
  }
  for (const [nx, nz] of directions) {
    const q = face(templeX - 2, chapel, nx, nz, nx ? 18.8 : 6.8);
    const count = nx ? 2 : 10;
    const pitch = nx ? 9.72 : 3.76;
    if (full && nx) {
      panel(b, q, gold, 0, 7.02, 2.58, 7.8, 0.013, 0.85);
      for (let j = 0; j < 16; j++) {
        for (let k = -6; k <= 6; k++) {
          const u = k * 0.51 + (j % 2 ? 0.127 : -0.127);
          const y = 2.84 + 0.47 * j;
          inlay(b, q, u, y, 0.019, 0.236, 0.233, bronze);
          lozenge(b, q, u, y, 0.104, 0.114, 0.149, leaf);
        }
      }
      for (const s of sides) {
        slab(b, q, leaf, s * 3.49, 0.18, 2.58, 7.8, 0, 0.17);
        slab(b, q, red, s * 3.65, 0.11, 2.58, 7.8, 0, 0.15);
      }
    }
    for (let i = 0; i < count; i++) {
      const x = (i - (count - 1) / 2) * pitch;
      if (full && !nx) {
        for (let j = 0; j < 16; j++) {
          for (let k = -3; k <= 3; k++) {
            if (Math.abs(k) <= 1 && j < 11) continue;
            inlay(b, q, x + (k + 0.25 * (-1) ** j) * pitch / 7, 2.84 + j * 0.47, 0.012, 0.247, 0.229, j % 2 ? gold : leaf);
          }
        }
      }
      doorway(b, q, x, nx ? 2.19 : 3.42, nx ? 4.57 : 3.53, nx ? 1.83 : 1.51, full, nx === 0);
    }
    const n = nx ? 4 : 14;
    for (let j = 0; j < n; j++) {
      const u = nx ? [-7.52, -3.31, 3.31, 7.52][j]! : (j - 6.5) * 3.72;
      const a = q(u, 0, nx ? 5.38 : 3.3);
      column(b, a[0], a[2], full ? 2.19 : 1.54, full ? 10.44 : 10.85, 0.77, full);
      if (full) {
        for (const s of sides) {
          b.stick(gold, q(u + s * 0.29, 9.41, nx ? 5.38 : 3.3),
            q(u + s * 1.08, 10.43, nx ? 5.38 : 3.3), 0.17, 0.19);
        }
      }
    }
    if (nx) {
      roof(b, face(templeX - 2, chapel, nx, nz), 25.67, true, full);
      if (full) {
        const lamp = q(0, 0, 10.62);
        b.turned(dark, [[0.89, 0], [0.89, 0.41], [0.61, 0.59], [0.61, 1.33], [0.73, 1.4],
          [0.73, 1.62], [0.41, 1.71], [0.38, 4.22], [0.49, 4.3], [0.49, 4.53], [0.25, 4.6]],
        lamp[0], lamp[2], 12);
        b.turned(bronze, [[0.38, 4.54], [0.71, 4.77], [0.77, 5.12], [0.51, 5.46], [0.22, 5.51],
          [0.24, 5.64], [0, 6.18]], lamp[0], lamp[2], 16);
        for (let i = 0; i < 16; i++) {
          const angle = tau * i / 16;
          const petal = face(lamp[0], lamp[2], Math.sin(angle), Math.cos(angle));
          lozenge(b, petal, 0, 5.04, 0.69, 0.16, 0.46, mirror);
        }
      }
      for (const s of sides) {
        const a = q(s * 5.34, 0, 7.7);
        steps(b, face(a[0], a[2], nx, nz), 2.61, 0, 1.54, 2.27, full);
        if (full) steps(b, face(a[0] - nx * 0.85, a[2], nx, nz), 2.61, 1.54, 0.65, 0.85, true);
      }
    } else if (full) {
      for (let i = -6; i <= 6; i++) {
        const x = i * 3.72;
        slab(b, q, red, x, 3.72, 2.21, 0.55, 3.81, 0.26);
        slab(b, q, gold, x, 3.72, 2.76, 0.13, 3.75, 0.38);
        for (let j = -4; j <= 4; j++) lozenge(b, q, x + 0.4 * j, 2.47, 4.08, 0.165, 0.23, gold);
      }
    }
  }
}

function pantheon(b: Builder, full: boolean): void {
  const p = face(spire, terrace, 0, 1);
  slab(b, p, stone, 0, 28, 3.08, 1.24, -7.35, 14.7);
  slab(b, p, stone, 0, 14.65, 3.08, 1.25, -10.98, 21.96);
  slab(b, p, mirror, -1.41, 21.12, 4.32, 9.35, -4.65, 9.3);
  slab(b, p, mirror, 0, 9.3, 4.33, 9.35, -8.52, 17.04);
  for (const [nx, nz] of directions) {
    const length = nx < 0 ? 14.42 : nx > 0 ? 10.93 : 10.48;
    const depth = nx < 0 ? 11.97 : nx > 0 ? 9.15 : 8.52;
    const q = face(spire, terrace, nx, nz, depth);
    const axis = face(spire, terrace, nx, nz);
    roof(b, axis, length, false, full);
    doorway(b, q, 0, 4.57, 5.04, 2.21, full);
    for (const s of sides) {
      doorway(b, q, s * 3.11, 5.73, 3.78, 1.28, full, true);
      if (full) {
        const a = axis(s * 4.65, 0, (depth + 4.65) / 2);
        const wall = face(a[0], a[2], s * nz, -s * nx);
        const bays = nx < 0 ? 3 : 2;
        for (let i = 0; i < bays; i++) {
          doorway(b, wall, (i - (bays - 1) / 2) * (depth - 4.65) / bays, 5.76, 3.72, 1.15, true, true);
        }
        for (let i = 0; i < 12; i++) {
          for (let j = 0; j < 3; j++) lozenge(b, q, s * (1.68 + j * 0.21), 5.1 + i * 0.65, 0.016, 0.1, 0.29, gold);
        }
      }
    }
    for (let i = 0; i < 4; i++) {
      const a = axis((i - 1.5) * 3.75, 0, length - 1.01);
      column(b, a[0], a[2], 4.32, full ? 13.27 : 13.65, 0.65, full);
    }
    if (full) {
      slab(b, axis, gold, 0, 13.86, 4.32, 0.24, 0, length - 0.31);
      slab(b, axis, bronze, 0, 9.88, 4.56, 0.47, 0, depth + 0.28);
      slab(b, axis, gold, 0, 10.08, 5.03, 0.19, 0, depth + 0.39);
      steps(b, face(spire, terrace, nx, nz, nx ? 14 : 10.98), 3.25, 3.16, 1.17, 1.69, true);
    }
  }
  prang(b, full);
}

function goldenPair(b: Builder, full: boolean): void {
  for (const s of sides) {
    const x = templeX - 37;
    const z = terrace + s * 8.55;
    const p = face(x, z, 0, 1);
    slab(b, p, stone, 0, 5.62, 3.08, 0.77, -2.81, 5.62);
    slab(b, p, bronze, 0, 4.28, 3.85, 2.24, -2.14, 4.28);
    if (full) {
      for (const [nx, nz] of directions) {
        const q = face(x, z, nx, nz, 2.14);
        for (let i = -2; i <= 2; i++) {
          const u = i * 0.85;
          const m = (i + nx) % 2 ? green : red;
          slab(b, q, gold, u, 0.52, 4.15, 0.88, 0, 0.35);
          lozenge(b, q, u, 4.62, 0.36, 0.26, 0.41, m);
          slab(b, q, m, u, 0.32, 5.03, 0.36, 0.01, 0.33);
          for (const t of sides) {
            b.stick(gold, q(u + t * 0.16, 4.93, 0.27), q(u + t * 0.39, 5.56, 0.37), 0.135);
          }
        }
      }
      for (const [y, w, h, m] of [[3.85, 5.1, 0.31, gold], [5.54, 5.33, 0.22, leaf],
        [5.76, 5.51, 0.33, gold], [6.09, 4.9, 0.32, bronze], [6.41, 4.38, 0.32, gold]] as const) {
        slab(b, p, m, 0, w, y, h, -w / 2, w);
      }
    }
    const profile: Pair[] = [[2.15, 6.09], [2.22, 6.83], [1.53, 8.16], [1.34, 10], [0.91, 10.61]];
    if (full) {
      for (let j = 0; j < 12; j++) {
        const r = 1.06 - j * 0.074;
        const y = 10.72 + 0.33 * j;
        profile.push([r, y], [r, y + 0.09], [r - 0.12, y + 0.18]);
      }
    }
    profile.push([0.14, 14.7], [0, 18.14]);
    b.turned(gold, profile, x, z, full ? 10 : 6);
  }
}

// The north ranges frame the three spires above the white enclosure.
function northRange(b: Builder, full: boolean): void {
  for (const [offset, half, ridge, field] of [[-34.1, 16.42, 21.28, ochre], [35.4, 12.18, 18.87, tile]] as const) {
    const x = templeX + offset;
    const z = 303.3;
    const p = face(x, z, 0, 1);
    const eave = ridge - 8.72;
    slab(b, p, stone, 0, 2 * half, 0, 1.18, -8.37, 16.74);
    slab(b, p, ivory, 0, 2 * half - 4.8, 1.18, eave - 1.18, -5.47, 10.94);
    slab(b, p, red, 0, 2 * half - 0.16, eave - 0.51, 0.51, -7.88, 15.76);
    if (full) {
      slab(b, p, grey, 0, 2 * half + 0.32, 0.42, 0.23, -8.52, 17.04);
      slab(b, p, gold, 0, 2 * half - 0.36, eave - 0.67, 0.16, -7.78, 15.56);
      slab(b, p, bronze, 0, 2 * half - 3.7, 1.18, 0.52, -5.71, 11.42);
    }
    for (const s of sides) {
      const side = face(x, z, 0, s);
      const end = face(x, z, s, 0);
      const high = half - 3.13;
      const base = ridge - 6.57;
      const run = high - 0.83;
      const upper = (u: number, v: number) => {
        const t = 2 * u - 1;
        const lift = full ? Math.max(0, (Math.abs(t) - 0.856) / 0.144) : 0;
        return side(t * run, base + 6.57 * v + lift * (0.28 + v * 0.45), 5.33 * (1 - v));
      };
      slope(b, upper, field, 23, full);
      const wing = (u: number, v: number) => side((2 * u - 1) * (half - 2.03 * v), eave + 2.15 * v, 8.06 - 2.73 * v);
      slope(b, wing, field, 9, full);
      slope(b, (u, v) => end((2 * u - 1) * (8.06 - 2.73 * v), eave + 2.15 * v, half - 2.03 * v), green, 8, full);
      panel(b, end, red, 0, 10.66, eave, 2.15, half - 2.03);
      if (full) {
        const start = end(0, 0, half);
        steps(b, face(start[0], start[2], s, 0), 2.5, 0, 1.18, 1.73, true);
        b.stick(ivory, end(0, ridge - 1.39, half - 2.03), end(0, ridge + 0.73, run), 0.27);
      }
      for (const k of sides) {
        const u = k > 0 ? 1 : 0;
        const a = end(k * 5.33, base, half - 2.03);
        const c = end(k * 5.33, base + (full ? 0.28 : 0), run);
        const tip = end(0, ridge + (full ? 0.73 : 0), run);
        const peak = end(0, ridge - 1.39, half - 2.03);
        if (k > 0) b.quad(field, a, c, tip, peak);
        else b.quad(field, c, a, peak, tip);
        if (full) {
          b.stick(ivory, tip, c, 0.26);
          b.stick(ivory, peak, a, 0.21);
          b.stick(ivory, wing(u, 0), wing(u, 1), 0.21);
          if (k > 0) b.stick(ivory, end(0, ridge, run - 2.1), tip, 0.23);
          horn(b, side, k * half, eave - 0.06, 8.06, 1.73, k);
          horn(b, end, k * 5.33, base - 0.06, half - 2.03, 2.26, k);
        }
      }
      b.tri(gold, end(-5.33, base, half - 2.03), end(5.33, base, half - 2.03), end(0, ridge - 1.39, half - 2.03));
      if (full) {
        horn(b, end, 0, ridge + 0.51, run, 2.72, 0);
        horn(b, end, 0, ridge - 1.48, half - 2.03, 2.44, 0);
        for (let j = -4; j <= 4; j++) {
          for (let k = 0; k < 5 - Math.abs(j); k++) {
            lozenge(b, end, j * 0.94, base + 0.48 + k * 0.88, half - 2.02, 0.43, 0.46, k % 2 ? bronze : leaf);
          }
        }
      }
      for (const [q, count, span, depth] of [[side, offset < 0 ? 8 : 6, half - 2.4, 5.47], [end, 3, 5.47, half - 2.4]] as const) {
        for (let i = 0; i < count; i++) {
          const u = ((i + 0.5) / count * 2 - 1) * span;
          const door = count === 3 && i === 1;
          const y = door ? 1.18 : 3.16;
          panel(b, q, gold, u, 2.04, y, 7.48 - y, depth + 0.026);
          panel(b, q, dark, u, 1.53, y, 7.17 - y, depth + 0.045);
          if (!full) continue;
          const a = q(u - span / count, 1.18, depth + 1.39);
          const c = q(u - span / count, eave - 0.51, depth + 1.39);
          b.stick(ivory, a, c, 0.53);
          slab(b, q, gold, u - span / count, 0.81, eave - 1.16, 0.54, depth + 0.99, 0.8);
          slab(b, q, bronze, u, 2.31, 7.43, 0.17, depth - 0.08, 0.49);
          panel(b, q, red, u, 0.09, y, 7.17 - y, depth + 0.062);
          b.tri(gold, q(u - 1.1, 7.59, depth + 0.04), q(u + 1.1, 7.59, depth + 0.04), q(u, 9.22, depth + 0.04));
          lozenge(b, q, u, 8.08, depth + 0.06, 0.53, 0.48, mirror);
        }
      }
    }
  }
}

// The crown narrows from square, overhanging gold courses to a fluted neck and a ringed needle.
function crown(b: Builder, x: number, z: number, base: number, tip: number, r: number, full: boolean): void {
  const h = tip - base;
  const levels = full ? 6 : 3;
  const neck = r * 0.23;
  const throat = r * 0.112;
  const shoulder = base + h * 0.425;
  const rim = base + h * 0.55;
  const radius = throat * Math.SQRT2;
  const width = (u: number) => neck + (r - neck) * (1 - u) ** 1.45;
  for (const [nx, nz] of directions) {
    const p = face(x, z, nx, nz);
    const strip = (m: MaterialName, y: number, w: number, t: number, a: number, shade = 1) =>
      b.quad(m, p(-w, y, w), p(w, y, w), p(a, t, a), p(-a, t, a), shade);
    for (let j = 0; j < levels; j++) {
      const f = j / levels;
      const y = base + h * 0.425 * f;
      const step = h * 0.425 / levels;
      const top = base + h * 0.425 * ((j + 1) / levels);
      const a = width(f);
      const c = width((j + 1) / levels);
      if (full) {
        strip(bronze, y, a * 0.83, y + step * 0.14, a, 0.64);
        strip(leaf, y + step * 0.14, a, y + step * 0.33, a);
        strip(gold, y + step * 0.33, a, y + step * 0.51, a * 0.86);
        strip(shutters, y + step * 0.51, a * 0.86, top, j + 1 === levels ? neck : c * 0.83);
        for (let k = -2; k <= 2; k++) {
          const u = k * a * 0.45;
          b.tri(gold, p(u - 0.09 * a, y + 0.23 * step, a), p(u + 0.09 * a, y + 0.23 * step, a),
            p(u * 1.08, y + (Math.abs(k) === 2 ? 1.08 : 0.63) * step, a * 1.08));
        }
      } else strip(gold, y, a, top, c, j % 2 ? 0.7 : 1);
    }
    strip(full ? jade : gold, shoulder, neck, rim, throat);
    // The octagonal collar shares four corners with the square neck.
    b.tri(gold, p(-throat, rim, throat), p(throat, rim, throat), p(0, rim, radius), 0.68);
    if (full) {
      for (const s of sides) b.stick(leaf, p(s * r * 0.213, shoulder, neck),
        p(s * r * 0.09, rim, throat), 0.11);
    }
  }
  const needle: Pair[] = [[radius, rim]];
  if (full) {
    for (let j = 0; j < 11; j++) {
      const a = r * (0.029 + 0.124 * (1 - j / 11) ** 1.7);
      const y = base + h * (0.552 + j * 0.018);
      needle.push([a, y], [a * 0.8, y + h * 0.011]);
    }
    needle.push([r * 0.019, tip - h * 0.173], [r * 0.038, tip - h * 0.16], [r * 0.015, tip - h * 0.15]);
  } else needle.push([r * 0.045, tip - h * 0.24]);
  needle.push([r * 0.015, tip - h * 0.027], [r * 0.032, tip - h * 0.019], [0, tip]);
  b.turned(gold, needle, x, z, 8);
}

function royalRoof(b: Builder, p: Face, length: number, w: number, y: number, rise: number, full: boolean, carved: boolean): void {
  const tiers = full ? 3 : 2;
  const half = w * 0.66;
  const d = length - w * 0.18;
  const sill = y + rise * 0.19;
  for (const s of sides) {
    const at = (u: number, v: number) => p(s * (w - v * (w - half)), y + (sill - y) * v,
      (s > 0 ? 1 - u : u) * (length + v * (d - length)));
    b.quad(green, at(0, 0), at(1, 0), at(1, 1), at(0, 1));
    if (full) {
      b.stick(leaf, at(0, 0), at(1, 0), 0.19);
      b.stick(ivory, at(0, 1), at(1, 1), 0.16);
      horn(b, p, s * w, y - 0.08, length, 1.52, s);
    }
  }
  b.quad(green, p(-w, y, length), p(w, y, length), p(half, sill, d), p(-half, sill, d));
  slab(b, p, full ? red : green, 0, w * 2, y - 0.36, 0.36, 0, length);
  if (full) slab(b, p, gold, 0, w * 2.02, y - 0.17, 0.12, 0, length + 0.06);
  let start = 0;
  for (let k = tiers - 1; k >= 0; k--) {
    const end = d - w * 0.26 * k;
    const a = half + w * 0.064 * k;
    const low = sill + k * rise * 0.115;
    const high = low + rise * 0.81;
    for (const s of sides) {
      const point = (u: number, v: number) => p(s * a * (1 - v), low + (high - low) * v,
        start + (end - start) * (s > 0 ? 1 - u : u));
      const field = (m: MaterialName, l: number, r: number, bottom: number, top: number) =>
        b.quad(m, point(l, bottom), point(r, bottom), point(r, top), point(l, top));
      if (full) {
        field(tile, 0, 1, 0, 0.095);
        field(jade, 0, 1, 0.095, 0.88);
        field(tile, 0, 1, 0.88, 1);
        b.stick(ivory, point(0, 0), point(1, 0), 0.19);
        if (k || !carved) {
          b.stick(gold, p(s * a, low, end), p(0, high, end), 0.27);
          horn(b, p, s * a, low, end, 1.19, s);
        }
      } else field(green, 0, 1, 0, 1);
      if (k) {
        const l = s > 0 ? end : start;
        const r = s > 0 ? start : end;
        b.quad(red, p(s * a, y, l), p(s * a, y, r), p(s * a, low, r), p(s * a, low, l));
      }
    }
    if (k) panel(b, p, red, 0, 2 * a, y, low - y, end);
    if (full && !k && carved) pediment(b, p, end, low, a, high - low, true, true);
    else {
      b.tri(gold, p(-a, low, end), p(a, low, end), p(0, high, end));
      if (full) {
        b.tri(bronze, p(-a * 0.81, low + 0.17, end + 0.01), p(a * 0.81, low + 0.17, end + 0.01),
          p(0, high - 0.55, end + 0.01));
        horn(b, p, 0, high - 0.08, end, 1.95, 0);
        for (let j = -3; j <= 3; j++) lozenge(b, p, a * j * 0.17, low + rise * 0.14, end + 0.04,
          a * 0.078, rise * 0.115, leaf);
      }
    }
    start = end;
  }
}

// The upper arcade has round heads over pairs of dark shutters.
function arch(b: Builder, p: Face, x: number, foot: number, spring: number, r: number, m: MaterialName, full: boolean): void {
  panel(b, p, m, x, 2 * r, foot, spring - foot, 0.057);
  const n = full ? 8 : 3;
  const at = (i: number, a: number, z: number) => p(x + a * Math.cos(Math.PI * i / n), spring + a * Math.sin(Math.PI * i / n), z);
  for (let i = 0; i < n; i++) {
    b.tri(m, p(x, spring, 0.057), at(i, r, 0.057), at(i + 1, r, 0.057), 0.78);
    if (full) b.quad(stone, at(i, r, 0.15), at(i, r + 0.2, 0.15), at(i + 1, r + 0.2, 0.15), at(i + 1, r, 0.15), i % 2 ? 0.94 : 1);
  }
  if (full) {
    panel(b, p, dark, x, 0.07, foot, spring - foot, 0.08);
    panel(b, p, dark, x, r * 2, spring - 0.09, 0.1, 0.08);
    for (const s of sides) panel(b, p, stone, x + s * (r + 0.1), 0.2, foot, spring - foot, 0.15);
  }
}

function chakri(b: Builder, full: boolean): void {
  const x = 8;
  const z = 57;
  const p = face(x, z, 0, 1);
  for (const c of [-35, 0, 35]) {
    const mid = !c;
    const w = mid ? 15 : 12;
    const depth = mid ? 13 : 10;
    const eave = mid ? 21 : 19;
    slab(b, p, brown, c, w, 0, 4.9, -10, 10 + depth);
    slab(b, p, stone, c, w, 4.9, eave - 5.2, -10, 10 + depth);
    for (const s of sides) {
      const end = face(x + c, z, 0, s);
      const q = face(x + c, z, 0, s, s > 0 ? depth : 10);
      royalRoof(b, end, (s > 0 ? depth : 10) + 1.2, w / 2 + 0.85, eave, mid ? 8.1 : 7.1, full, s > 0);
      for (const y of full ? [4.5, 11.48, eave - 1.1] : [4.5]) slab(b, q, stone, 0, w + 0.48, y, 0.46, -0.07, 0.56);
      for (let i = -1; i <= 1; i++) {
        const u = i * (mid ? 4.35 : 3.12);
        const r = mid && !i ? 1.63 : 0.96;
        if (full || mid) arch(b, q, u, 0.08, 2.42, r * 0.85, dark, full && s > 0);
        arch(b, q, u, mid ? 5 : 6, mid ? 9.1 : 8.68, r, mid ? jade : shutters, full);
        if (!mid || s < 0) arch(b, q, u, 12.75, 15.17, 0.97, shutters, full && s > 0);
        if (!full) continue;
        if (mid && s > 0) {
          for (const k of sides) {
            for (let j = 0; j < 5; j++) {
              const t = (j + 1) / 6;
              lozenge(b, q, u + k * r * t, 9.09 + r * (0.48 - t), 0.104, 0.11, 0.25, gold);
              inlay(b, q, u + k * r * t, 5.53 + 0.29 * Math.sin(t * tau), 0.101, 0.12, 0.19, leaf);
            }
          }
          lozenge(b, q, u, 9.44, 0.135, 0.32, 0.62, gold);
        }
      }
      if (full) {
        for (const k of sides) {
          for (const u of [w / 2 - 0.52, mid ? 2.48 : 1.57]) {
            slab(b, q, stone, k * u, 0.64, 4.96, 6.52, 0, 0.51);
            slab(b, q, ivory, k * u, 0.92, 11.03, 0.45, 0, 0.71);
            slab(b, q, stone, k * u, 0.82, 5, 0.68, 0, 0.67);
          }
        }
        for (let i = 1; i < 9; i++) {
          for (const k of sides) panel(b, q, brown, k * (w / 2 - 0.69), 1.36, 0.5 * i, 0.09, 0.07, 0.54);
        }
      }
      if (mid && s > 0) {
        slab(b, q, stone, 0, 15.6, 11.9, 1.14, -0.3, 1.22);
        slab(b, q, ivory, 0, 7.4, 12.93, 0.41, -0.12, 1.28);
        for (const k of sides) {
          slab(b, q, gold, k * 2.38, 0.45, 15.42, 5.38, 0.16, 0.56);
          slab(b, q, stone, k * 2.38, 1.12, 13.04, 2.49, -0.2, 1.21);
          if (full) {
            for (const t of sides) {
              const a = k * 2.55 + t * 0.34;
              b.tube(stone, q(a, 5.3, 0.68), q(a, 11.22, 0.68), 0.54);
            }
            b.stick(leaf, q(k * 2.37, 18.3, 0.53), q(k * 4.47, 20.76, 0.53), 0.23);
          }
        }
        const n = full ? 10 : 3;
        const curve = (i: number, h: number, d: number) => q(3.68 * i / n, 13.32 + h + 1.47 * (1 - (i / n) ** 2), d);
        for (let i = -n; i < n; i++) {
          b.tri(stone, q(0, 13.3, 1.04), curve(i + 1, 0, 1.04), curve(i, 0, 1.04));
          b.quad(grey, curve(i, 0, 1.06), curve(i + 1, 0, 1.06), curve(i + 1, 0.18, 1.06), curve(i, 0.18, 1.06));
        }
        if (full) {
          for (let i = -21; i <= 21; i++) panel(b, q, stone, i * 0.33, 0.16, 13.03, 1.29, 0.95);
          slab(b, q, stone, 0, 15, 14.3, 0.17, 0, 1);
          lozenge(b, q, 0, 14.04, 1.08, 0.47, 0.61, bronze);
        }
      }
    }
    for (const k of sides) {
      const side = face(x + c + k * w / 2, z, k, 0);
      for (let i = -2; i <= 2 && full; i++) {
        arch(b, side, i * 3.54, 12.5, 15.08, 1.04, shutters, false);
        panel(b, side, shutters, i * 3.54, 1.5, 6.45, 2.8, 0.04);
      }
    }
    crown(b, x + c, z, mid ? 24.4 : 22.5, mid ? 44 : 37.4, mid ? 6.1 : 5.2, full);
  }
  for (const s of sides) {
    const c = s * 18.25;
    slab(b, p, brown, c, 21.5, 0, 4.91, -7.8, 15.6);
    slab(b, p, ivory, c, 21.5, 4.91, 12.5, -7.8, 15.6);
    for (const k of sides) {
      const q = face(x + c, z, 0, k, 7.8);
      const at = (u: number, v: number) => q((u - 0.5) * 21.5, 17.4 + 4.25 * v, 1.12 - 8.92 * v);
      slope(b, at, tile, 12, full);
      for (const y of full ? [4.61, 11.39, 16.97] : [11.39]) slab(b, q, stone, 0, 21.5, y, 0.44, -0.24, 0.91);
      for (let j = -3; j <= 3; j++) {
        const u = j * 21.5 / 7;
        arch(b, q, u, 12.64, 15.29, 1.34, shutters, full && k > 0);
        panel(b, q, shutters, u, 1.43, 6.18, 3.07, 0.05);
        panel(b, q, dark, u, 0.82, 1.94, 1.13, 0.05);
        if (full) {
          for (const t of sides) panel(b, q, stone, u + t * 0.87, 0.19, 6.03, 3.36, 0.12);
          slab(b, q, stone, u, 2.26, 9.24, 0.25, 0, 0.49);
          b.tri(stone, q(u - 1.1, 9.49, 0.27), q(u + 1.1, 9.49, 0.27), q(u, 10.37, 0.27));
          for (let i = -3; i <= 3; i++) {
            panel(b, q, stone, u + i * 0.39, 0.15, 11.83, 0.82, 0.33);
            panel(b, q, stone, u + i * 0.39, 0.15, 5.05, 1.17, 0.33);
          }
        }
      }
      if (full) {
        for (const y of [6.1, 12.61]) slab(b, q, stone, 0, 21.5, y, 0.13, 0, 0.44);
      }
    }
    steps(b, face(x + s * 7.5, z + 10.2, s, 0), 3.47, 0, 4.91, 10.86, full);
  }
}

function dusit(b: Builder, full: boolean): void {
  const x = 98;
  const z = 42;
  const p = face(x, z, 0, 1);
  slab(b, p, stone, 0, 61, 0, 1.87, -29, 64);
  for (const [nx, nz] of directions) {
    const length = nz < 0 ? 26 : 22;
    const axis = face(x, z, nx, nz);
    const q = face(x, z, nx, nz, length);
    slab(b, axis, stone, 0, 18.4, 1.87, 0.94, 0, length + 1.54);
    slab(b, axis, stone, 0, 14.2, 2.81, 14.46, 0, length);
    royalRoof(b, axis, length + 1.92, 10.54, 17.6, 9.3, full, nz > 0 || nx > 0);
    for (const s of sides) {
      const u = s * 4.55;
      doorway(b, q, u, 2.81, 4.21, 1.78, full);
      steps(b, face(x + nz * u, z - nx * u, nx, nz, length + 1.54), 2.27, 1.87, 0.94, 1.36, full);
      const a = axis(s * 7.1, 0, 0);
      const side = face(a[0], a[2], s * nz, -s * nx);
      for (let j = 0; j < 4; j++) {
        const v = -s * (8.98 + (length - 9.4) * j / 4);
        doorway(b, side, v, 4.1, 3.36, 1.48, false, true);
        if (full) {
          slab(b, side, gold, v, 2.31, 7.43, 0.24, 0, 0.38);
          b.stick(bronze, side(v, 14.92, 0), side(v, 17.31, 2.69), 0.26);
          inlay(b, side, v, 8.05, 0.09, 0.38, 0.53, blue);
        }
      }
    }
    if (full) {
      slab(b, q, gold, 0, 14.44, 16.13, 1.18, -0.14, 0.42);
      for (let i = -16; i <= 16; i++) lozenge(b, q, i * 0.423, 16.71, 0.29, 0.19, 0.54, i % 2 ? bronze : leaf);
    }
  }
  crown(b, x, z, 23.43, 43.7, 6.85, full);
  const porch = face(x, z + 29, 0, 1);
  slab(b, porch, gold, 0, 12.4, 1.87, 0.64, -4.7, 9.4);
  for (const s of sides) {
    royalRoof(b, face(x, z + 29, 0, s), 5.42, 6.86, 8.7, 4.26, full, false);
    for (const t of sides) {
      for (const u of [2.61, 5.03]) {
        slab(b, porch, gold, t * u, 0.41, 2.51, 5.88, s * 3.71 - 0.21, 0.42);
        if (full) panel(b, porch, jade, t * u, 0.19, 3.12, 4.37, s * 3.71 + 0.22);
      }
      slab(b, porch, gold, t * 4.29, 3.71, 2.51, 0.82, s * 3.71 - 0.19, 0.38);
    }
  }
  crown(b, x, z + 29, 11.1, 20.8, 3.41, full);
  steps(b, face(x, z + 35, 0, 1), 4.28, 0, 1.87, 3.2, full);
}

function gate(b: Builder, p: Face, full: boolean): void {
  for (const s of sides) {
    slab(b, p, stone, s * 3.72, 2.24, 0, 6.7, -2, 4);
    if (full) {
      slab(b, p, ivory, s * 3.72, 2.66, 0, 0.61, -2.19, 4.38);
      slab(b, p, stone, s * 3.72, 2.53, 5.58, 0.36, -2.16, 4.32);
    }
  }
  slab(b, p, stone, 0, 9.68, 6.7, 1.09, -2, 4);
  const [x, , z] = p(0, 0, 0);
  if (full) {
    for (let i = 0; i < 4; i++) {
      const a = 4.45 - 0.85 * i;
      const y = 7.79 + 0.91 * i;
      slab(b, p, stone, 0, 2 * a, y, 0.91, -a * 0.62, a * 1.24);
      slab(b, p, ivory, 0, 2 * a + 0.69, y, 0.24, -a * 0.62 - 0.28, a * 1.24 + 0.56);
    }
    b.turned(stone, [[1.3, 11.43], [0.63, 12.88], [0.46, 13.15], [0, 16.1]], x, z, 6);
  } else b.turned(stone, [[3.8, 7.79], [0, 16.1]], x, z, 4);
}

// The four wall lengths fix the southwest corner once the northeast angle is taken as square.
function enclosure(b: Builder, full: boolean): void {
  const diagonal = Math.hypot(410, 510);
  const along = (diagonal ** 2 + 360 ** 2 - 630 ** 2) / (2 * diagonal);
  const across = Math.sqrt(360 ** 2 - along ** 2);
  const west = -205 + (410 * along + 510 * across) / diagonal;
  const north = (510 + (410 * across - 510 * along) / diagonal) / 2;
  const plan: Pair[] = [[-205, north], [205, north], [west, -north], [-205, north - 510]];
  b.prism(paving, plan, 0, 0.035);
  for (let i = 0; i < 4; i++) {
    const [x, z] = plan[i]!;
    const [a, c] = plan[(i + 1) % 4]!;
    const span = Math.hypot(a - x, c - z);
    const nx = (z - c) / span;
    const nz = (a - x) / span;
    const wall = face(x, z, nx, nz);
    const entries = i === 0 ? [89, 213, 347] : [span * 0.19, span * 0.49, span * 0.81];
    let left = 0;
    for (const u of [...entries, span + 4.83]) {
      const width = u - 4.83 - left;
      const mid = left + width / 2;
      slab(b, wall, stone, mid, width, 0, 5.04, -0.58, 1.16);
      if (full) {
        slab(b, wall, grey, mid, width, 0, 0.54, -0.77, 1.54);
        slab(b, wall, ivory, mid, width, 4.72, 0.41, -0.79, 1.58);
        const count = Math.ceil(width / (i === 0 ? 1.72 : 2.58));
        const r = width / count * 0.39;
        for (let j = 0; j < count; j++) {
          const centre = left + (j + 0.5) * width / count;
          for (const s of sides) {
            const l = centre - s * r;
            const right = centre + s * r;
            const d = s * 0.42;
            const shoulder = i === 0 ? 5.73 : 5.13;
            if (i === 0) {
              b.quad(stone, wall(l, 5.13, d), wall(right, 5.13, d), wall(right, shoulder, d), wall(l, shoulder, d));
              b.quad(stone, wall(right, 5.13, d), wall(right, 5.13, -d), wall(right, shoulder, -d), wall(right, shoulder, d));
            }
            b.tri(stone, wall(l, shoulder, d), wall(right, shoulder, d), wall(centre, 6.52, d));
            b.quad(ivory, wall(right, shoulder, d), wall(right, shoulder, -d), wall(centre, 6.52, -d), wall(centre, 6.52, d));
          }
          if (i === 0) inlay(b, wall, centre, 5.71, 0.431, 0.29, 0.43, grey);
        }
      }
      if (u < span) {
        const at = wall(u, 0, 0);
        gate(b, face(at[0], at[2], nx, nz), full);
      }
      left = u + 4.83;
    }
    b.turned(stone, full ? [[5.1, 0], [4.4, 6.8], [4.8, 7.15], [4.8, 8.4], [0, 8.4]]
      : [[5, 0], [4.6, 8.4], [0, 8.4]], x, z, full ? 8 : 5);
  }
}

function range(b: Builder, x: number, z: number, length: number, width: number, y: number, cross: boolean, m: MaterialName, full: boolean): void {
  const l = length / 2;
  const w = width / 2;
  const axis = face(x, z, cross ? 1 : 0, cross ? 0 : 1);
  slab(b, axis, stone, 0, length - 1.8, 0, y, -w + 0.98, width - 1.96);
  const ridge = y + w * 0.79;
  const end = l - w * 0.73;
  for (const s of sides) {
    const p = face(x, z, cross ? s : 0, cross ? 0 : s);
    const q = face(x, z, cross ? 0 : s, cross ? -s : 0);
    b.quad(m, p(-l, y, w), p(l, y, w), p(end, ridge, 0), p(-end, ridge, 0));
    b.tri(m, q(-w, y, l), q(w, y, l), q(0, ridge, end), 0.89);
    if (!full) continue;
    const count = Math.max(3, Math.round(length / 4.1));
    for (let j = 0; j < count; j++) {
      const u = (j - (count - 1) / 2) * (length - 2.8) / count;
      panel(b, p, shutters, u, 1.53, y * 0.24, y * 0.52, w - 0.96);
    }
    panel(b, q, dark, 0, 2.39, 0.11, y * 0.73, l - 0.88);
    b.rib(ivory, p(-l, y, w), p(l, y, w), 0.29, 0.14, edge(p(0, 0, 0), p(0, 0, 1)));
    b.rib(ivory, q(-w, y, l), q(w, y, l), 0.29, 0.14, edge(q(0, 0, 0), q(0, 0, 1)));
  }
}

function grounds(b: Builder, full: boolean): void {
  enclosure(b, full);
  // Galleries surround the temple. Eight porcelain prangs line its east side.
  for (const x of [-174, -57]) range(b, x, 241, 130, 9, 4.7, true, tile, full);
  range(b, templeX, 171, 126, 10, 4.7, false, tile, full);
  for (let j = 0; j < 8; j++) {
    const z = 186 + j * 15.2;
    const m = j % 3 === 1 ? china : stone;
    const profile: Pair[] = full ? [[4.32, 0], [4.32, 1.5], [3.74, 1.8], [3.1, 4.45], [2.45, 5.17],
      [2.45, 11.5], [2.78, 12.12], [2.01, 15.55], [1.66, 20.05], [1.23, 22.24], [0, 23.53]]
      : [[4, 0], [2.43, 6], [1.79, 20], [0, 25.71]];
    b.turned(m, profile, -187, z, full ? 7 : 5, i => i % 3 === 2 ? 0.78 : 1);
    if (full) b.turned(gold, [[0.88, 22.8], [0.39, 23.75], [0, 25.71]], -187, z, 6);
  }
  for (const s of sides) {
    range(b, templeX + s * 38, 244, 36, 8, 5.2, true, green, full);
    range(b, templeX + s * 30, 200, 43, 16, 9.4, false, tile, full);
    range(b, 8 + s * 36, 111, 68, 13, 8.2, true, shutters, full);
    range(b, 98 + s * 40, 49, 76, 11, 7.5, true, tile, full);
  }
  for (const [x, z, length, width, y, cross, m] of [
    [70, 284, 85, 19, 10, false, tile], [157, 274, 57, 21, 9, false, green],
    [162, 202, 85, 20, 10, true, tile], [99, 183, 86, 17, 9, false, tile],
    [64, 227, 69, 14, 7, true, tile], [130, 224, 61, 15, 8, true, tile],
    [-15, 245, 101, 17, 9, true, tile], [-14, 162, 47, 13, 9, false, green],
    [-128, 123, 114, 19, 10, false, green], [-176, 47, 108, 17, 9, true, tile],
    [-64, 49, 103, 14, 8, true, tile], [-116, 64, 66, 23, 12, false, tile],
    [-119, 30, 73, 18, 10, false, green], [-102, 92, 38, 13, 8, false, green],
    [107, 129, 74, 18, 9, false, tile], [8, 12, 66, 21, 11, false, tile],
    [8, -16, 76, 19, 10, false, tile], [8, 32, 32, 17, 11, true, green],
    [98, -9, 61, 17, 8, false, tile], [-123, -15, 106, 18, 8, false, tile],
  ] as const) range(b, x, z, length, width, y, cross, m, full);
  for (let j = 0; j < 4; j++) {
    const x = -149 + j * 81;
    for (let i = 0; i < 3; i++) {
      const z = -55 - 52 * i - 13 * j;
      range(b, x, z, 56 + (i % 2) * 12, 17, 7 + (j + i) % 4, false, i === 1 ? green : tile, full);
      if (full) range(b, x + (i % 2 ? 22 : -20), z - 23, 28, 11, 6.2, true, tile, true);
    }
  }
  for (const [x, z, w, d] of [[8, 225, 24, 135], [99, 227, 46, 55], [-115, 5, 92, 17],
    [8, 112, 48, 49], [98, 97, 56, 29], [-111, -184, 113, 19], [62, -238, 120, 31]] as const) {
    b.pane(lawn, [x - w / 2, 0.065, z + d / 2], [w, 0, 0], [0, 0, -d]);
    if (!full) continue;
    for (const s of sides) {
      for (let j = 0; j < 4; j++) {
        const u = x + s * (w / 2 - 3);
        const v = z + d * (j - 1.5) / 4;
        const h = z === 112 || z === 97 ? 3.1 : 6.4 + Math.sin(v);
        b.beam(brown, [u, 0, v], [u, h * 0.64, v], 0.38);
        b.turned(foliage, [[0, h * 0.42], [h * 0.36, h * 0.52], [h * 0.38, h * 0.81], [0, h]], u, v, 5);
      }
    }
  }
}

function build(detail: Detail): Mesh {
  const b = new Builder();
  const full = detail === "full";
  grounds(b, full);
  chakri(b, full);
  dusit(b, full);
  platform(b, full);
  chedi(b, full);
  mondop(b, full);
  pantheon(b, full);
  goldenPair(b, full);
  hall(b, full);
  northRange(b, full);
  return b.done();
}

export const grandPalaceBangkok: Landmark = {
  id: "grand-palace-bangkok",
  name: { en: "Grand Palace", ja: "王宮" },
  place: { en: "Bangkok, Thailand", ja: "タイ・バンコク" },
  year: 1925,
  height,
  heights: { architectural: height },
  heightSource: { en: "estimated from photographs", ja: "写真からの推定" },
  at: { lon: 100.492, lat: 13.7501 },
  turn: 354,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by This Photo was taken by Supanut Arunoprayote. Feel free to u (CC BY 4.0), Diego Delso (CC BY-SA 3.0), Preecha.MJ (CC BY-SA 4.0), Don Ramey Logan (CC BY-SA 3.0), Chainwit. (CC BY 4.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのThis Photo was taken by Supanut Arunoprayote. Feel free to u（CC BY 4.0）、Diego Delso（CC BY-SA 3.0）、Preecha.MJ（CC BY-SA 4.0）、Don Ramey Logan（CC BY-SA 3.0）、Chainwit.（CC BY 4.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "Traced from photographs of the upper terrace with its golden chedi, library and Royal Pantheon, the Emerald Buddha chapel and the Chakri and Dusit throne halls, with wall lengths from English Wikipedia and building sizes and positions estimated.",
      ja: "高台に並ぶ金色の仏塔、経堂、歴代の王をまつる建物と、エメラルド仏のお堂、チャクリー・マハー・プラサート殿、ドゥシット・マハー・プラサート殿を写真からなぞり、外壁の長さはウィキペディア英語版から取り、建物の大きさと位置は推定しました。",
    },
  },
  tags: ["monument", "palace", "temple", "bangkok"],
  status: "real",
  setting: { surroundings: "plaza", light: "flood", lamp: "#ffce78", show: false },
  build,
};
