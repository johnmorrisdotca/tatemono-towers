import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

const concrete = "euromastConcrete";
const white = "euromastIvory";
const shell = "euromastShell";
const silver = "euromastSilver";
const steel = "euromastSteel";
const frame = "euromastFrame";
const black = "euromastSoffit";
const deck = "euromastDeck";
const glass = "euromastGlass";
const sky = "euromastSky";
const cabin = "euromastCabin";
const lobby = "euromastLobby";
const lamp = "euromastLamp";
const height = 186;
const tau = Math.PI * 2;
const bow = -25 * tau / 360;
const sides = [-1, 1];
type Pair = readonly [number, number];
type Path = (i: number) => Vec3;

function point(x: number, y: number, z: number, angle = bow): Vec3 {
  const s = Math.sin(angle);
  const c = Math.cos(angle);
  return [x * c + z * s, y, z * c - x * s];
}

function radial(a: number, r: number, y: number, x = 0, z = 0): Vec3 {
  return [x + r * Math.sin(a), y, z + r * Math.cos(a)];
}

function rise(p: Vec3, h: number): Vec3 {
  return [p[0], p[1] + h, p[2]];
}

function edge(a: Vec3, b: Vec3): Vec3 {
  return [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
}

function wall(out: Builder, m: MaterialName, a: Vec3, b: Vec3, h: number, shade = 1): void {
  out.pane(m, a, edge(a, b), [0, h, 0], shade);
}

function strip(out: Builder, m: MaterialName, count: number, lower: Path, upper: Path, shade = 1): void {
  for (let i = 0; i < count; i++)
    out.quad(m, lower(i), lower(i + 1), upper(i + 1), upper(i), shade);
}

function cap(out: Builder, m: MaterialName, n: number, path: Path, centre: Vec3, down = false): void {
  for (let i = 0; i < n; i++)
    out.tri(m, centre, path(down ? i + 1 : i), path(down ? i : i + 1));
}

function disc(out: Builder, m: MaterialName, n: number, r: number, y: number, x = 0, z = 0): void {
  cap(out, m, n, i => radial(tau * i / n, r, y, x, z), [x, y, z]);
}

function rail(out: Builder, path: Path, count: number, h: number, m: MaterialName, step = 1): void {
  for (let i = 0; i < count; i++) {
    const a = path(i);
    const b = path(i + 1);
    if (i % step === 0) out.stick(m, a, rise(a, h), 0.05);
    for (const t of [0.36, 0.68, 1])
      out.tube(m, rise(a, h * t), rise(b, h * t), t === 1 ? 0.062 : 0.032);
  }
}

function foot(out: Builder, full: boolean): void {
  const n = full ? 48 : 12;
  const rim = (y: number, inset = 0): Path => i => {
    const a = tau * i / n;
    return point((11.35 - inset) * Math.sin(a), y, 2.1 + (12.6 - inset) * Math.cos(a));
  };
  strip(out, "euromastBrick", n, rim(0, 1.08), rim(1.16, 1.08));
  strip(out, black, n, rim(1.16, 1.08), rim(1.16));
  strip(out, white, n, rim(1.16), rim(1.65));
  strip(out, white, n, rim(4.92), rim(5.55));
  cap(out, deck, n, rim(5.55), point(0, 5.55, 2.1));
  if (!full) {
    strip(out, lobby, n, rim(1.65), rim(4.92));
    return;
  }
  strip(out, white, n, rim(1.65), rim(1.65, 0.21));
  strip(out, frame, n, rim(4.92, 0.21), rim(4.92));
  strip(out, white, n, rim(5.55), rim(5.79));
  strip(out, silver, n, rim(5.79), rim(5.79, 0.16));
  strip(out, shell, n, rim(5.79, 0.16), rim(5.55, 0.16));
  for (let i = 0; i < n; i++) {
    const bay = (y: number, j: number, d = 0.2) => rim(y, d)(i + j);
    const door = i === 0 || i === n - 1;
    wall(out, lobby, bay(1.65, 0), bay(1.65, 1), 3.27, 0.86 + 0.12 * Math.cos(i * 2.7));
    out.stick(frame, bay(1.65, 0, 0.16), bay(4.92, 0, 0.16), 0.096, 0.14);
    for (const y of [1.7, 3.83, 4.27, 4.88])
      out.stick(frame, bay(y, 0, 0.16), bay(y, 1, 0.16), 0.105, 0.056);
    if (door) {
      const a = bay(2.45, i === 0 ? 0.11 : 0.89, 0.09);
      out.stick(silver, a, rise(a, 0.6), 0.055);
    } else {
      wall(out, frame, bay(1.65, 0, 0.17), bay(1.65, 1, 0.17), 0.31);
      const drop = 0.36 + 1.8 * Math.pow(Math.cos(i * 0.56), 4);
      wall(out, shell, bay(4.9 - drop, 0, 0.18), bay(4.9 - drop, 1, 0.18), drop, 0.87);
    }
    for (let j = 1; j < 13; j++) {
      const y = j * 0.09;
      wall(out, concrete, bay(y, 0, 1.07), bay(y, 1, 1.07), 0.009, 0.77);
    }
    if (i % 6 === 0) {
      const a = bay(5.76, 0, 0.09);
      out.stick(steel, a, rise(a, 0.34), 0.069);
      out.stick(frame, rise(a, 0.34), bay(6.1, 0, -0.29), 0.25, 0.18);
    }
  }
  for (let i = 0; i < 10; i++) {
    const z = 17.68 - 0.32 * i;
    out.block(concrete, point(-2.48, 0, 13.44), point(4.96, 0, 0), [0, (i + 1) * 0.165, 0], point(0, 0, z - 13.44), 0.92);
  }
  for (const s of sides) {
    const walk = (i: number) => point(2.32 * s, 0.15 + 0.165 * i, 17.54 - i * 0.32);
    rail(out, walk, 9, 0.9, steel, 3);
    out.stick(steel, walk(9), rise(walk(9), 0.9), 0.05);
  }
}

function shaft(out: Builder, full: boolean): void {
  if (!full) {
    out.turned(concrete, [[4.8, 0], [4.8, 104]], 0, 0, 16);
    return;
  }
  const n = 96;
  const levels = [0, 5.55, 6.4, 14, 23.7, 26.5, 28, 33.1, 36, 45, 54, 63, 72, 79, 82, 84.6, 96, 99, 103.9, 104];
  const rows = levels.map(y => Array.from({ length: n }, (_, i) => radial(tau * i / n, 4.8, y)));
  out.skin(concrete, rows, {
    shade: (j, i) => {
      const y = levels[j]!;
      const under = y === 84.6 || y === 104 ? 0.62 : y === 5.55 || y === 96 ? 0.79 : 1;
      const bridge = y === 26.5 && Math.cos(tau * i / n - bow) > 0 ? 0.67 : 1;
      return under * bridge * (0.963 + 0.019 * Math.sin(23 * i) + 0.017 * Math.cos(5 * i + j * 2.6));
    },
  });
  for (const y of [6.02, 25.83, 35.67, 81.36, 84.28, 100.36])
    out.turned(steel, [[4.8, y - 0.02], [4.82, y], [4.82, y + 0.046], [4.8, y + 0.066]], 0, 0, n, () => 0.69);
  for (let i = 0; i < 16; i++) {
    const a = tau * i / 16;
    const p = (x: number, y: number, z: number) => point(x, y, z, a);
    wall(out, frame, p(-0.18, 101.49, 4.81), p(0.18, 101.49, 4.81), 0.47);
    wall(out, sky, p(-0.13, 101.54, 4.82), p(0.13, 101.54, 4.82), 0.36, 0.77);
    if (i % 4 === 0)
      wall(out, black, p(-0.44, 83.24, 4.81), p(0.44, 83.24, 4.81), 1.38);
  }
}

// The ship's bridge projects from one side of the shaft. Its wings reach past the wheelhouse.
function bridge(out: Builder, full: boolean): void {
  const front = (x: number, y: number, d = 0) => point(x, y, 10.72 - 0.019 * x * x + d);
  const hull: Pair[] = [
    [-5.47, 0.76], [-5.96, 4.94], [-9.12, 6.32], [-9.58, 6.92], [-9.58, 8.38], [-9.36, 8.82],
  ];
  for (let i = -5; i <= 5; i++) {
    const x = i * 1.76;
    hull.push([x, 10.72 - 0.019 * x * x]);
  }
  for (const [x, z] of hull.slice(0, 6).reverse()) hull.push([-x, z]);
  const line = (y: number): Path => i => {
    const [x, z] = hull[i % hull.length]!;
    return point(x, y, z);
  };
  cap(out, black, hull.length, line(26.45), point(0, 26.45, 6.3), true);
  strip(out, white, hull.length, line(26.45), line(28.94));
  cap(out, deck, hull.length, line(28.94), point(0, 28.94, 6.3));
  const n = full ? 22 : 6;
  const face = (y: number, offset = 0): Path => i => front(13.53 * (i / n - 0.5), y, offset);
  const rear = (y: number): Path => i => point(10.8 * (i / n - 0.5), y, 2.05);
  const side = (y: number): Path => i => {
    if (i <= n) return face(y)(i);
    if (i === n + 1) return rear(y)(n);
    return i === n + 2 ? rear(y)(0) : face(y)(0);
  };
  strip(out, white, n + 3, side(28.94), side(32.16));
  cap(out, shell, n + 3, side(32.16), point(0, 32.16, 6.4));
  if (!full) {
    strip(out, glass, n, face(29.25, 0.04), face(29.99, 0.04));
    return;
  }
  strip(out, silver, n + 3, side(32.16), side(32.26));
  cap(out, deck, n + 3, side(32.26), point(0, 32.26, 6.4));
  for (const y of [27.97, 28.88]) {
    for (let i = 0; i < hull.length; i++)
      out.stick(shell, line(y)(i), line(y)(i + 1), 0.072, 0.056);
  }
  for (let i = -5; i <= 5; i++) {
    const x = 1.204 * i;
    const lite = (u: number, v: number, d: number) => point(x + u, 29.65 + v, 10.72 - 0.019 * x * (x + 2 * u) + d);
    const rim = (w: number, h: number, d: number): Path => j => {
      const a = (j % 16) * tau / 16 + tau / 32;
      const c = Math.cos(a);
      const s = Math.sin(a);
      return lite((w - 0.084) * Math.sign(c) + 0.084 * c, (h - 0.084) * Math.sign(s) + 0.084 * s, d);
    };
    strip(out, silver, 16, rim(0.47, 0.374, 0.01), rim(0.439, 0.345, 0.066));
    strip(out, frame, 16, rim(0.439, 0.345, 0.066), rim(0.408, 0.312, 0.035));
    cap(out, sky, 16, rim(0.408, 0.312, 0.035), lite(0, 0, 0.035));
    if (Math.abs(i) === 3) {
      const port = (r: number, d: number): Path => j => lite(r * Math.cos(tau * j / 20), r * Math.sin(tau * j / 20), d);
      strip(out, frame, 20, port(0.245, 0.036), port(0.184, 0.105));
      strip(out, silver, 20, port(0.184, 0.105), port(0.16, 0.107));
      cap(out, cabin, 20, port(0.16, 0.107), lite(0, 0, 0.107));
    }
  }
  for (const s of sides) {
    const pole = front(s * 5.98, 32.24, -0.43);
    out.tube(white, pole, rise(pole, 4.36), 0.093);
    out.tube(silver, pole, rise(pole, 0.43), 0.18);
    const a = point(s * 5.4, 29.18, 2.05);
    const b = front(s * 6.765, 29.18);
    for (const y of [0, 0.91]) out.stick(steel, rise(a, y), rise(b, y), 0.072, 0.087);
    const wing = (j: number) => front(s * (6.77 + 0.58 * j), 28.94, -0.13);
    for (let j = 0; j < 4; j++) {
      out.stick(steel, wing(j), rise(wing(j), 0.4), 0.058);
      out.stick(white, rise(wing(j), 0.4), rise(wing(j + 1), 0.4), 0.25, 0.11);
    }
    out.stick(white, point(s * 9.56, 28.47, 6.92), point(s * 9.56, 28.47, 8.38), 0.29, 0.32);
  }
}

// Half the rim, from the middle of the broad bow around to the narrower stern.
const nest: readonly Pair[] = [
  [0, 17.42], [1.58, 17.38], [3.16, 17.25], [4.73, 17.04], [6.27, 16.73],
  [7.78, 16.3], [9.21, 15.64], [10.39, 14.61], [11.27, 13.3], [11.94, 11.86],
  [12.48, 10.38], [12.89, 8.85], [13.19, 7.3], [13.39, 5.73], [13.49, 4.15],
  [13.48, 2.57], [13.36, 1], [13.11, -0.56], [12.73, -2.09], [12.2, -3.58],
  [11.54, -5.02], [10.76, -6.39], [9.86, -7.69], [8.84, -8.89], [7.69, -9.97],
  [6.41, -10.9], [5.01, -11.64], [3.51, -12.17], [2.35, -12.43], [1.18, -12.59], [0, -12.64],
];

function crow(out: Builder, full: boolean): void {
  const n = full ? 60 : 20;
  const rim = (y: number, scale: number): Path => i => {
    const j = (i % n) * (60 / n);
    const [x, z] = nest[j > 30 ? 60 - j : j]!;
    return point((j > 30 ? -x : x) * scale, y, 2.4 + (z - 2.4) * scale);
  };
  const keel: Path = i => {
    const p = rim(0, 0.839)(i);
    const z = p[0] * Math.sin(bow) + p[2] * Math.cos(bow);
    return rise(p, 86.03 + Math.max(0, Math.min(1.77, (z + 4.5) * 0.154)));
  };
  cap(out, black, n, keel, [0, 84.12, 0], true);
  strip(out, shell, n, keel, rim(88.15, 0.865), 0.84);
  strip(out, shell, n, rim(88.15, 0.865), rim(90.94, 0.904));
  strip(out, white, n, rim(95.04, 0.991), rim(95.04, 1.009), 0.8);
  strip(out, shell, n, rim(95.04, 1.009), rim(96, 1.009));
  cap(out, deck, n, rim(96, 1.009), [0, 96, 2.4]);
  if (!full) {
    strip(out, glass, n, rim(90.94, 0.904), rim(95.04, 0.991));
    strip(out, white, n, rim(96, 0.988), rim(96.99, 0.988));
    strip(out, shell, n, rim(96.99, 0.988), rim(96, 0.966));
    return;
  }
  out.turned(black, [[4.8, 84.37], [5.06, 84.37], [6.72, 84.97], [6.72, 85.93]], 0, 0, 80);
  const sill = rim(90.94, 0.904);
  const bar = rim(92.99, 0.9475);
  const head = rim(95.04, 0.991);
  for (let i = 0; i < n; i++) {
    const rear = i >= 19 && i < 41;
    const tone = 0.87 + 0.1 * Math.sin(i * 1.75);
    const reflection = Math.cos((i - 9) * tau / 15) > 0.69;
    const pane = (lo: Path, hi: Path, m: MaterialName, shade: number) =>
      out.quad(m, lo(i), lo(i + 1), hi(i + 1), hi(i), shade);
    pane(bar, head, reflection ? sky : glass, tone);
    pane(sill, bar, rear ? shell : glass, rear ? 0.96 : tone * 0.81);
    out.stick(white, sill(i), head(i), 0.124, 0.136);
    out.stick(silver, bar(i), bar(i + 1), 0.102, 0.068);
    out.stick(shell, head(i), head(i + 1), 0.13, 0.11);
    out.stick(white, sill(i), sill(i + 1), 0.121, 0.1);
    if (rear) {
      const low = rim(89.06, 0.882);
      const high = rim(90.64, 0.905);
      pane(low, high, reflection ? sky : glass, tone * 0.83);
      out.stick(shell, low(i), high(i), 0.105);
      out.stick(silver, low(i), low(i + 1), 0.093);
      out.stick(white, high(i), high(i + 1), 0.104);
    }
    const joint = rim(88.15, 0.865)(i);
    out.stick(silver, keel(i), joint, 0.032);
    out.stick(silver, joint, sill(i), 0.033);
    const runner = rim(88.15, 0.881);
    out.stick(steel, joint, runner(i), 0.063);
    out.tube(silver, runner(i), runner(i + 1), 0.093);
    if (i % 3 === 0) {
      const a = rim(96.32, 0.981)(i);
      out.stick(frame, a, rise(a, 0.77), 0.055);
      out.stick(steel, rise(a, 0.77), rise(rim(96.32, 1.011)(i), 0.77), 0.16, 0.127);
    }
  }
  strip(out, steel, n, rim(95.84, 1.01), rim(95.94, 1.01));
  strip(out, white, n, rim(96, 0.988), rim(96.86, 0.988));
  strip(out, white, n, rim(96.86, 0.988), rim(96.86, 0.968));
  strip(out, shell, n, rim(96.86, 0.968), rim(96, 0.968));
  rail(out, rim(96.85, 0.979), n, 0.35, frame, 2);

  const cradle = (i: number, t: number) => rim(86.1 + 11.3 * t, 0.867 + 0.19 * t)(i);
  for (const i of [19, 20]) {
    out.stick(steel, cradle(i, 0), cradle(i, 1), 0.117);
    out.stick(steel, keel(i), cradle(i, 0), 0.17);
    out.stick(steel, cradle(i, 1), rim(96.8, 0.968)(i), 0.13);
  }
  for (let j = 0; j <= 32; j++)
    out.stick(silver, cradle(19, j / 32), cradle(20, j / 32), 0.072, 0.059);
}

function upperDeck(out: Builder, full: boolean): void {
  const n = full ? 48 : 12;
  const [x, , z] = point(0, 0, 7.38, -34 * tau / 360);
  const centre = point(0, 0, 1.45);
  const band = (r: number, y: number): Path => i => radial(tau * i / n, r, y, centre[0], centre[2]);
  strip(out, glass, n, band(9.16, 96), band(9.16, 98.53));
  strip(out, shell, n, band(9.16, 98.53), band(9.49, 98.86));
  strip(out, white, n, band(9.49, 98.86), band(9.49, 99.16));
  cap(out, deck, n, band(9.49, 99.16), rise(centre, 99.16));
  out.turned(silver, [[1.53, 99.16], [1.53, 109.76]], x, z, n);
  disc(out, steel, n, 1.53, 109.76, x, z);
  out.turned(frame, [[4.8, 102.86], [4.86, 104], [6.92, 104.81], [6.92, 105.29], [5.81, 107.87], [5.81, 108.14]], 0, 0, n);
  disc(out, black, n, 5.81, 108.14);
  if (!full) return;
  for (let i = 0; i < n; i++) {
    out.stick(steel, band(9.17, 96)(i), band(9.17, 98.56)(i), 0.11);
    out.stick(silver, band(9.17, 98.04)(i), band(9.17, 98.04)(i + 1), 0.08, 0.057);
  }
  rail(out, band(9.32, 99.16), n, 1.08, silver, 2);
  for (let i = 0; i < 4; i++) {
    const y = 99.31 + i * 3.38;
    out.turned(steel, [[1.53, y], [1.56, y], [1.56, y + 0.048], [1.53, y + 0.048]], x, z, n);
  }
  const stair = (i: number, r: number, h = 0) =>
    radial(bow + 2.21 - i * tau / 40, r, 99.16 + i * 0.17 + h, x, z);
  for (let i = 0; i < 36; i++) {
    const a = stair(i, 1.51);
    const b = stair(i, 2.8);
    out.block(silver, a, edge(a, b), [0, 0.075, 0], edge(b, stair(i + 1, 2.8, -0.17)), 0.86);
    out.stick(frame, stair(i, 2.79), stair(i + 1, 2.79), 0.12, 0.21);
  }
  rail(out, i => stair(i, 2.77), 36, 1.04, steel, 3);
  out.stick(steel, stair(36, 2.77), stair(36, 2.77, 1.04), 0.05);
  for (const y of [103.02, 104.02, 105.25, 107.9])
    out.turned(black, [[4.79, y], [4.94, y], [4.94, y + 0.115], [4.79, y + 0.115]], 0, 0, n);
  for (let i = 0; i < 24; i++) {
    const a = tau * i / 24;
    const m = i % 3 === 0 ? white : steel;
    out.stick(m, radial(a, 6.89, 105.25), radial(a, 5.83, 107.94), 0.128, 0.154);
    out.stick(m, radial(a, 5.83, 107.94), radial(a + tau / 24, 5.83, 107.94), 0.11);
    out.stick(steel, radial(a, 4.85, 104.02), radial(a, 6.91, 104.85), 0.09, 0.14);
    if (i % 3 === 0) {
      out.stick(frame, radial(a, 6.85, 105), radial(a, 7.32, 104.72), 0.26, 0.29);
      out.stick(lamp, radial(a, 7.32, 104.72), radial(a, 7.38, 104.68), 0.22, 0.23);
    }
  }
  rail(out, i => radial(i * tau / n, 5.71, 108.14), n, 0.98, silver, 3);
  out.turned(steel, [[2.75, 108.14], [2.75, 108.39], [1.84, 108.39], [1.84, 108.69], [1.42, 108.69]], 0, 0, n);
}

function lift(out: Builder, full: boolean): void {
  const n = full ? 32 : 10;
  out.turned(black, [[1.43, 142.47], [2.94, 142.47], [3.28, 142.81], [3.28, 143.34]], 0, 0, n);
  out.turned(cabin, [[3.28, 143.34], [3.38, 145.87]], 0, 0, n);
  out.turned(frame, [[3.38, 145.87], [3.55, 146.22], [3.55, 146.53], [3.08, 146.78], [1.43, 146.78]], 0, 0, n);
  if (!full) return;
  for (let i = 0; i < n; i++) {
    const a = tau * i / n;
    const b = tau * (i + 1) / n;
    const shade = 0.59 + 0.38 * Math.pow(Math.cos(a * 3 - 0.7), 6);
    out.quad(glass, radial(a, 3.303, 143.53), radial(b, 3.303, 143.53),
      radial(b, 3.389, 145.69), radial(a, 3.389, 145.69), shade);
    out.stick(frame, radial(a, 3.28, 143.3), radial(a, 3.39, 145.9), 0.078);
    out.stick(steel, radial(a, 3.353, 144.65), radial(b, 3.353, 144.65), 0.049, 0.034);
    if (i % 2 === 0) {
      out.stick(frame, radial(a, 1.48, 142.28), radial(a, 2.93, 142.47), 0.102, 0.154);
      out.stick(steel, radial(a, 1.5, 146.98), radial(a, 2.94, 146.78), 0.088);
    }
  }
  for (const [r, y] of [[3.28, 143.28], [3.38, 145.81], [3.55, 146.42]] as const)
    out.turned(steel, [[r, y], [r + 0.048, y], [r + 0.048, y + 0.077], [r, y + 0.077]], 0, 0, n);
}

function spaceTower(out: Builder, full: boolean): void {
  const n = full ? 36 : 10;
  out.turned(white, [[1.46, 108.14], [1.46, 174.68]], 0, 0, n);
  lift(out, full);
  out.turned(silver, [[1.46, 174.68], [1.92, 175.18], [1.92, 178.24], [1.62, 178.52]], 0, 0, n);
  disc(out, frame, n, 1.62, 178.52);
  for (let i = 0; i < 3; i++) {
    const angle = bow + i * tau / 3;
    const at = (u: number, y: number, r: number) => point(u, y, r, angle);
    for (const s of sides) {
      out.stick(steel, at(s * 0.88, 175.45, 1.19), at(s * 1.08, 174.1, 3.13), 0.156);
      out.stick(steel, at(s * 0.88, 177.68, 1.24), at(s * 1.08, 177.86, 3.48), 0.156);
    }
    const panel = (u: number, v: number, d: number) => at(u, 176.16 + v, 3.38 + v * 0.092 + d);
    const shape: readonly Pair[] = [
      [-1.66, -1.77], [-1.21, -2.29], [1.21, -2.29], [1.66, -1.77],
      [1.66, 1.84], [1.25, 2.28], [-1.25, 2.28], [-1.66, 1.84],
    ];
    const face = (d: number): Path => j => {
      const [u, v] = shape[j % shape.length]!;
      return panel(u, v, d);
    };
    strip(out, frame, 8, face(-0.39), face(0.07));
    cap(out, steel, 8, face(0.07), panel(0, 0, 0.07));
    cap(out, frame, 8, face(-0.39), panel(0, 0, -0.39), true);
    if (full) {
      for (let j = 0; j < 8; j++) out.stick(silver, face(0.07)(j), face(0.07)(j + 1), 0.058);
      for (const s of sides) {
        out.stick(frame, at(s, 174.15, 2.79), at(-s, 177.86, 3.12), 0.073);
        out.stick(steel, at(s, 177.73, 3.03), at(s, 179.38, 3.03), 0.072);
      }
    }
  }
  if (!full) {
    out.turned(silver, [[0.19, 178.52], [0.105, height]], 0, 0, 6);
    disc(out, lamp, 6, 0.105, height);
    return;
  }
  for (let i = 0; i < 12; i++) {
    const a = i * tau / 12;
    out.rib(i % 3 === 0 ? steel : shell, radial(a, 1.45, 108.65), radial(a, 1.45, 174.7),
      i % 3 === 0 ? 0.102 : 0.059, 0.081, radial(a, 1, 0));
  }
  for (let i = 1; i <= 8; i++) {
    const y = 108.14 + i * 7.37;
    out.turned(shell, [[1.46, y], [1.507, y], [1.507, y + 0.1], [1.46, y + 0.1]], 0, 0, n);
  }
  for (const a of [0.76, 0.76 + Math.PI]) {
    for (const s of sides)
      out.stick(silver, point(s * 0.37, 108.38, 1.465, a), point(s * 0.37, 175.07, 1.465, a), 0.083);
    for (let i = 0; i <= 32; i++) {
      const y = 137.3 + i * 0.69;
      out.stick(steel, point(-0.38, y, 1.492, a), point(0.38, y, 1.492, a), 0.052, 0.062);
    }
  }
  rail(out, i => radial(i * tau / 18, 1.55, 178.52), 18, 0.96, silver, 3);
  out.turned(silver, [[0.43, 178.52], [0.43, 179.06], [0.185, 179.06], [0.185, 181.6],
    [0.092, 181.6], [0.092, height - 0.32]], 0, 0, 12);
  for (let i = 0; i < 4; i++) {
    const a = tau * i / 4;
    out.stick(steel, radial(a, 1.28, 178.52), radial(a, 0.14, 180.54), 0.062);
  }
  out.turned(lamp, [[0.092, height - 0.32], [0.148, height - 0.3], [0.148, height - 0.1], [0.081, height]], 0, 0, 12);
  disc(out, lamp, 12, 0.081, height);
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  foot(out, full);
  shaft(out, full);
  bridge(out, full);
  crow(out, full);
  upperDeck(out, full);
  spaceTower(out, full);
  return out.done();
}

export const euromast: Landmark = {
  id: "euromast",
  name: { en: "Euromast", ja: "ユーロマスト" },
  place: { en: "Rotterdam, Netherlands", ja: "オランダ・ロッテルダム" },
  year: 1960,
  height,
  heights: { architectural: height, roof: 104 },
  heightSource: {
    en: "English Wikipedia: 186 m (original 101 m plus 85 m added in 1970)",
    ja: "ウィキペディア英語版：186m（もとの101mに1970年に加わった85mを足した高さ）",
  },
  at: { lon: 4.465833, lat: 51.906111 },
  turn: 165,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by F.Eveleens (CC BY-SA 3.0), Hanno Lans (CC BY 2.0), Guilhem Vellut from Annecy, France (CC BY 2.0), Mascdman (CC BY-SA 2.5), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのF.Eveleens（CC BY-SA 3.0）、Hanno Lans（CC BY 2.0）、Guilhem Vellut from Annecy, France（CC BY 2.0）、Mascdman（CC BY-SA 2.5）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "The photographs show the curve of the café windows, the ship’s bridge, the outward slope of the crow’s nest windows and the round lift on the mast.",
      ja: "写真を見ながら、カフェの窓のカーブ、船の操舵室、上に向かって広がる展望台の窓、マストを上り下りする丸いエレベーターの形をなぞりました。",
    },
  },
  tags: ["tower", "observation", "rotterdam", "netherlands"],
  status: "real",
  setting: { surroundings: "waterfront", light: "crown", lamp: "#fff3ac", from: 96, tip: "white" },
  build,
};
