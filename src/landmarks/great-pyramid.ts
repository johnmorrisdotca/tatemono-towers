// The Great Pyramid of Giza as it stands: its 203 remaining courses of stone, each at its measured thickness (Goyon's figures as tabulated at cheops-pyramide.ch),
// the original entrance under its gabled stones, the forced entrance below it, the notch in the north-east corner and the last casing stones at the foot, traced from
// photographs on Wikimedia Commons (Nina, "Kheops-Pyramid"; Hajotthu, "Cheops-Pyramid@Eingaenge"; Gary Todd, "Old and New Entrances"; Daniel Csörföly).
// The north face, with both entrances, is towards +z.
import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";
import { hash, type Vec3 } from "../vec.ts";
import { turned } from "./masonry.ts";

const HEIGHT = 138.5;
/** Half of the base, and the height the pyramid had before it lost its top: together they give the slope. */
const [BASE, APEX] = [115.165, 146.6];

/** The thickness of each course in centimetres, from the ground up. */
const COURSES = `148.8 124.7 122.4 111.8 102.1 96.5 99.6 96 92.5 91.4 85.6 75.4 75.7 74.7 74.4 73.4 71.1 79 96.8 59.7 60.5 87.6 83.8 82.3 82 78.2 75.4 74.2 71.4 71.6
70.6 66.8 66.8 66.5 126.5 104.4 97 92.2 86.1 81 78.5 71.1 84.6 104.4 96.3 69.3 90.4 90.2 79.2 71.1 67.6 66.8 65 65.3 64.3 63 57.2 72.6 72.9 71.4 66.5 62 66 65 66.5 60.2
88.9 77.7 82.3 70.6 73.2 65.5 64.3 77.2 73.7 59.9 64.8 60.2 58.7 61.2 58.9 59.2 57.4 70.6 58.2 66.8 55.6 58.7 57.7 97.8 87.1 84.1 74.7 66.3 65 58.4 66 95.3 97.3 90.4
85.1 69.6 74.4 66.8 67.1 63.5 63 74.4 67.6 58.9 58.2 61.2 58.9 58.4 56.1 68.8 56.9 90.4 80.8 75.7 73.9 66 67.1 61.7 63 58.4 57.4 57.9 56.1 67.6 63.2 58.9 54.6 57.9 53.8
60.2 56.6 65.3 64.8 55.1 53.3 58.7 53.1 79 61.5 60.7 56.1 55.6 55.1 67.6 62 58.4 56.4 55.4 52.1 54.1 53.8 54.9 52.3 54.6 52.6 60.5 56.1 65.5 54.4 65.5 52.3 50.8 52.1
52.8 50 53.8 52.8 50 51.6 52.1 51.6 51.1 52.3 67.3 62.7 59.2 57.2 56.4 52.6 53.6 50 53.1 52.1 51.8 53.8 51.1 52.3 52.6 50.3 60.7 59.7 56.1 54.9 57.9 56.4 57.2 54.4`
  .split(/\s+/)
  .map(Number);

/** The height of the top of each course, fitted to the pyramid's height today; the first entry is the ground. */
const TOPS: readonly number[] = (() => {
  const all = COURSES.reduce((sum, cm) => sum + cm, 0);
  const tops = [0];
  let below = 0;
  for (const cm of COURSES) {
    below += cm;
    tops.push((below * HEIGHT) / all);
  }
  return tops;
})();

/** Half the width of the core at a height. */
const half = (y: number): number => BASE * (1 - y / APEX);

/** The original entrance: its middle, east of the centre line, and its floor at the top of the eighteenth course. */
const DOOR = { u: -7.9, y: TOPS[18]! };
/** The forced entrance, west of the centre line, whose floor is the top of the sixth course. */
const FORCED = { u: 1.8, y: TOPS[6]!, wide: 1.3, high: 2.2 };
/** The notch in the north-east corner. */
const NOTCH = { y: 83, high: 4.5, deep: 4 };

interface Draw {
  out: Builder;
  full: boolean;
}

type Span = readonly [number, number];

/** Half the width of the hole in the north face round the original entrance, at a height above its floor. */
const niche = (above: number): number => (above < 0 || above > 8.4 ? 0 : above < 4.4 ? 4.7 - above * 0.1 : 4.26 - (above - 4.4) * 0.66);

/** The hole round the original entrance, course by course: broken stone, so no two edges are alike. */
function hole(y0: number, y1: number): Span | undefined {
  const mid = (y0 + y1) / 2;
  const w = niche(mid - DOOR.y);
  return w > 0 ? [DOOR.u - w * (0.76 + 0.46 * hash(mid, 3, 1)), DOOR.u + w * (0.82 + 0.5 * hash(mid, 5, 2))] : undefined;
}

/** The mouth of the forced entrance, course by course. */
function mouth(y0: number, y1: number): Span | undefined {
  const up = ((y0 + y1) / 2 - FORCED.y) / FORCED.high;
  if (up < 0 || up > 1) return undefined;
  const taper = FORCED.wide * (1 - 0.7 * up * up) * (0.8 + 0.4 * hash(up, 7, 1));
  return [FORCED.u - taper, FORCED.u + taper];
}

/** Whether a course is cut by the notch, and how far from the corner. */
const cutBack = (y0: number, y1: number): number => {
  const off = Math.abs((y0 + y1) / 2 - NOTCH.y);
  return off < NOTCH.high / 2 ? NOTCH.deep * (1 - off / NOTCH.high) : 0;
};

/** What is missing from a course on one side: spans of u. */
function gaps(side: number, y0: number, y1: number): Span[] {
  const out: Span[] = [];
  if (side === 0) for (const span of [hole(y0, y1), mouth(y0, y1)]) if (span) out.push(span);
  const wide = cutBack(y0, y1);
  if (wide && side === 0) out.push([-half(y0) - 1, -half(y0) + wide]);
  if (wide && side === 3) out.push([half(y0) - wide, half(y0) + 1]);
  return out;
}

/** The parts of a span that are left when the gaps are taken out. */
const without = (span: Span, holes: readonly Span[]): Span[] =>
  holes.reduce<Span[]>(
    (left, [a, b]) =>
      left.flatMap(([p, q]): Span[] => (b <= p || a >= q ? [[p, q]] : [...(a - p > 0.3 ? [[p, a] as Span] : []), ...(q - b > 0.3 ? [[b, q] as Span] : [])])),
    [span],
  );

/** A face of a stone on one of the four sides, from its corners on the front: u along the side, then height and depth; `skew` moves its corners. */
function face(d: Draw, side: number, material: MaterialName, u0: number, u1: number, y0: number, y1: number, z0: number, z1: number, shade: number, skew: readonly [rise: number, out: number, lean: number] = [0, 0, 0]): void {
  const o = turned([u0, y0, z0], side);
  const x = turned([u1 - u0, skew[0], skew[1]], side);
  const up = turned([skew[2], y1 - y0, z1 - z0], side);
  d.out.pane(material, o, x, up, shade);
}

/** How pale or dark one stone is: its neighbours are nearly the same, and the patches and streaks over many of them are in the surface itself. */
function stone(side: number, u: number, y: number, k: number): [MaterialName, number] {
  const patch = hash(Math.floor((u + 11 * Math.sin(y / 9)) / 26), Math.floor((y + 4 * Math.sin(u / 13)) / 17), side);
  return [patch > 0.74 ? "pyramidDark" : "pyramid", 0.95 + 0.1 * hash(k, side, Math.round(y * 7))];
}

/** Small, each step leans all the way back to the next, so that the whole reads as one slope and not as a stair. */
function sloped(d: Draw, side: number, material: MaterialName, [u0, u1]: Span, [y0, y1]: Span, shade: number): void {
  const [foot, head] = [half(y0) - 0.1, half(y1) - 0.1];
  // the stones at the two ends follow the corner up
  const up = (u: number): number => (Math.abs(u) > foot - 0.5 ? Math.sign(u) * head : u);
  d.out.quad(material, turned([u0, y0, foot], side), turned([u1, y0, foot], side), turned([up(u1), y1, head], side), turned([up(u0), y1, head], side), shade);
}

/** One course of one side, stone by stone. */
function course(d: Draw, side: number, row: number, y0: number, y1: number): void {
  const h0 = half(y0);
  const h = d.full ? half((y0 + y1) / 2) : h0;
  // small, every other step is a little darker, which is all that is seen of the courses
  const band = d.full ? 0.94 + 0.12 * hash(row, 41, 3) : row % 10 === 0 ? 1 : 0.93;
  const back = half(y1) - 0.45;
  const holes = gaps(side, y0, y1);
  // the dark behind the joints and the ledge the course leaves: neither shows when small
  for (const [a, b] of d.full ? without([-h + 0.5, h - 0.5], holes) : []) {
    face(d, side, "pyramidJoint", a, b, y0, y1, h - 0.5, h - 0.5, 1);
    face(d, side, "pyramidDust", a, b, y1, y1, h - 0.15, back, 0.98);
  }
  const usual = d.full ? 1.2 + 1.3 * Math.max(0, 1 - row / 60) : 9;
  let u = -h;
  for (let k = 0; u < h - 0.05; k++) {
    let wide = usual * (0.55 + 0.9 * hash(row, k, side));
    if (h - u - wide < usual * 0.6) wide = h - u;
    const end = u + wide;
    const corner = u <= -h + 0.01 || end >= h - 0.01;
    // the corners have weathered furthest, and here and there a stone has gone
    const worn = hash(row + 17, k, side);
    const set = corner ? 0.1 + (row < 40 ? 1.5 : 0.9) * worn * worn : 0.5 * worn * worn * worn;
    // a few stones are gone altogether, more of them higher up
    const gone = d.full && !corner && row > 3 && hash(row + 29, k, side) < 0.004 + 0.022 * (row / COURSES.length);
    // weathered stones lean back to the sky at different angles
    const lean = 0.04 + 0.45 * hash(row, k + 31, side) ** 2;
    const short = d.full ? (hash(row + 5, k, side + 9) > 0.55 ? 0.24 * (y1 - y0) * hash(k, row, side) : 0.02) : 0;
    const moved = (n: number): number => hash(row + 61, k + n, side) - 0.5;
    // the first course sits on the ground and the last is the top: their edges stay level
    const skew = [row === 0 || row === COURSES.length - 1 ? 0 : moved(1) * 0.08, moved(2) * 0.16, moved(3) * 0.2] as const;
    const [material, shade] = stone(side, u, y0, k);
    for (const [a, b] of gone ? [] : without([u + (d.full ? 0.02 + 0.07 * hash(row, k, 88) : 0), end - (d.full ? 0.02 + 0.07 * hash(row, k, 89) : 0)], holes)) {
      if (d.full) face(d, side, material, a, b, y0, y1 - short, Math.min(h, h0) - set, Math.min(h, h0) - set - lean, shade * band, skew);
      else sloped(d, side, material === "pyramid" ? "pyramidSlope" : "pyramidSlopeDark", [a, b], [y0, y1], shade * band);
    }
    u = end;
  }
}

/** The floor, ceiling and sides of a hole cut through the courses, its walls meeting the stones course by course. */
function lining(d: Draw, rows: readonly (readonly [y0: number, y1: number, span: Span])[], back: (y: number) => number, shade: number): void {
  const front = (y: number): number => half(y) - 0.2;
  const level = (y: number, [a, b]: Span, up: boolean): void => {
    const [from, to] = up ? [front(y), back(y)] : [back(y), front(y)];
    d.out.quad("pyramid", [a, y, from], [b, y, from], [b, y, to], [a, y, to], shade);
  };
  level(rows[0]![0], rows[0]![2], true);
  level(rows[rows.length - 1]![1], rows[rows.length - 1]![2], false);
  rows.forEach(([y0, y1, [a, b]], i) => {
    d.out.quad("pyramid", [a, y0, back(y0)], [a, y1, back(y1)], [a, y1, front(y0)], [a, y0, front(y0)], shade * 0.95);
    d.out.quad("pyramid", [b, y0, front(y0)], [b, y1, front(y0)], [b, y1, back(y1)], [b, y0, back(y0)], shade * 0.8);
    // where the hole narrows or widens from one course to the next, the ledge between shows
    const next = rows[i + 1];
    if (!next) return;
    const [c, e] = next[2];
    for (const [p, q, up] of [[a, c, true], [e, b, true], [c, a, false], [b, e, false]] as const) if (q - p > 0.05) level(y1, [p, q], up);
  });
}

/** The courses a hole passes through. */
function through(span: (y0: number, y1: number) => Span | undefined, run: number): [number, number, Span][] {
  const rows: [number, number, Span][] = [];
  for (let row = 0; row < COURSES.length; row += run) {
    const [y0, y1] = [TOPS[row]!, TOPS[Math.min(COURSES.length, row + run)]!];
    const cut = span(y0, y1);
    if (cut) rows.push([y0, y1, cut]);
  }
  return rows;
}

/** A flat slab cut to a shape, standing out from a leaning wall: the gabled stones over the entrance. */
function slab(d: Draw, corners: readonly Span[], at: (y: number) => number, shade: number): void {
  const front = corners.map(([u, y]): Vec3 => [DOOR.u + u, DOOR.y + y, at(y) + 0.55]);
  const rear = corners.map(([u, y]): Vec3 => [DOOR.u + u, DOOR.y + y, at(y)]);
  d.out.quad("pyramidPale", front[0]!, front[1]!, front[2]!, front[3]!, shade);
  if (!d.full) return;
  for (let i = 0; i < 4; i++) d.out.quad("pyramidPale", rear[i]!, rear[(i + 1) % 4]!, front[(i + 1) % 4]!, front[i]!, shade * 0.8);
}

/** A broken lump of stone, no two of its corners square. */
function rock(d: Draw, at: Vec3, wide: number, high: number, deep: number, seed: number): void {
  const corner = (i: number): Vec3 => [
    at[0] + ((i & 1 ? 0.5 : -0.5) + 0.12 * (hash(seed, i, 1) - 0.5)) * wide,
    at[1] + ((i & 2 ? 0.5 : -0.5) + 0.12 * (hash(seed, i, 2) - 0.5)) * high,
    at[2] + ((i & 4 ? 0.5 : -0.5) + 0.12 * (hash(seed, i, 3) - 0.5)) * deep,
  ];
  const c = [0, 1, 2, 3, 4, 5, 6, 7].map(corner);
  const shade = 0.93 + 0.14 * hash(seed, 9, 9);
  // front, top and the two sides: the rest is against the wall
  for (const [i, j, k, l] of [[4, 5, 7, 6], [6, 7, 3, 2], [0, 4, 6, 2], [5, 1, 3, 7]] as const) d.out.quad("pyramid", c[i]!, c[j]!, c[k]!, c[l]!, shade);
}

/** The torn edges of the hole, heaped with what is left of the courses that were cut through. */
function rubble(d: Draw, rows: readonly (readonly [y0: number, y1: number, span: Span])[]): void {
  rows.forEach(([y0, y1, [a, b]], row) => {
    for (let n = 0; n < 4; n++) {
      const [r, s, t] = [hash(row, n, 71), hash(row, n, 72), hash(row, n, 73)];
      const u = (n % 2 ? b : a) + (n % 2 ? -1 : 1) * (r - 0.6) * 0.9;
      const y = y0 + s * (y1 - y0);
      rock(d, [u, y, half(y) - 1 - t], 0.8 + 1.3 * s, 0.6 + 0.7 * t, 1.4 + r, row * 13 + n);
    }
  });
  // and over its head
  const [, top, [a, b]] = rows[rows.length - 1]!;
  for (let n = 0; n < 12; n++) {
    const [r, s] = [hash(n, 5, 81), hash(n, 5, 82)];
    const y = top + 1.4 * s;
    rock(d, [a - 1 + (b - a + 2) * ((n + r) / 12), y, half(y) - 0.4 - 0.4 * r], 0.9 + r, 0.5 + 0.4 * s, 0.9, 500 + n);
  }
}

/** The original entrance: the hole in the face, the gabled stones and the dark way in beneath them. */
function door(d: Draw, run: number): void {
  const rows = through(hole, run);
  if (!rows.length) return;
  // the wall at the back of the hole leans less than the face, so the hole is shallow at its head
  const floor = rows[0]![0];
  const wall = (y: number): number => half(floor) - 2.6 - (y - floor) * 0.55;
  lining(d, rows, wall, 1.05);
  for (const [y0, y1, [a, b]] of rows) {
    // broken core stones at the back
    for (let u = a, k = 0; u < b - 0.05; k++) {
      let wide = d.full ? 0.9 + 1.5 * hash(y0, k, 7) : b - a;
      if (b - u - wide < 0.6) wide = b - u;
      const out = d.full ? 0.7 * hash(k, y0, 11) : 0;
      d.out.quad("pyramid", [u, y0, wall(y0) + out], [u + wide, y0, wall(y0) + out], [u + wide, y1, wall(y1) + out], [u, y1, wall(y1) + out], 0.94 + 0.22 * hash(y0, k, 13));
      u += wide;
    }
  }
  if (d.full) rubble(d, rows);
  const at = (y: number): number => wall(DOOR.y + y) + 0.75;
  slab(d, [[-1.3, 0], [0, 1.3], [0, 3.6], [-2.4, 1.9]], at, 0.86);
  slab(d, [[0, 1.3], [1.4, 0], [2.7, 1.75], [0, 3.6]], at, 0.8);
  slab(d, [[-2.45, 1.95], [-0.03, 3.68], [-0.03, 6.1], [-2.9, 3.4]], at, 0.82);
  slab(d, [[0.03, 3.68], [2.75, 1.82], [3.6, 3], [0.03, 6.1]], at, 0.88);
  d.out.tri("opening", [DOOR.u - 1.25, DOOR.y + 0.02, at(0) + 0.1], [DOOR.u + 1.35, DOOR.y + 0.02, at(0) + 0.1], [DOOR.u, DOOR.y + 1.25, at(1.25) + 0.1]);
}

/** The forced entrance: a rough dark hole through the lower courses. */
function forced(d: Draw, run: number): void {
  const rows = through(mouth, run);
  if (!rows.length) return;
  const deep = half(rows[rows.length - 1]![1]) - 2.6;
  lining(d, rows, () => deep, 0.7);
  for (const [y0, y1, [a, b]] of rows) d.out.quad("opening", [a, y0, deep], [b, y0, deep], [b, y1, deep], [a, y1, deep]);
}

/** The notch in the north-east corner: a shelf, a roof and the two rough walls at its back. */
function notch(d: Draw, run: number): void {
  const rows = through((y0, y1) => (cutBack(y0, y1) ? [cutBack(y0, y1), 0] : undefined), run);
  if (!rows.length) return;
  const [y0, y1] = [rows[0]![0], rows[rows.length - 1]![1]];
  // the corner itself leans in as it rises, and nothing of the notch may stand out past it
  const [low, high, inner] = [half(y0) - 0.1, half(y1) - 0.1, half(y1) - NOTCH.deep - 0.5];
  d.out.quad("pyramidDark", [-low, y0, low], [-inner, y0, low], [-inner, y0, inner], [-low, y0, inner], 0.9);
  d.out.quad("pyramidDark", [-high, y1, inner], [-inner, y1, inner], [-inner, y1, high], [-high, y1, high], 0.6);
  d.out.quad("pyramidDark", [-inner, y0, inner], [-inner, y0, low], [-inner, y1, high], [-inner, y1, inner], 0.85);
  d.out.quad("pyramid", [-low, y0, inner], [-inner, y0, inner], [-inner, y1, inner], [-high, y1, inner], 0.75);
}

/** A dark inside, deeper than any of the openings, so that a chink between two stones never shows the sky through the pyramid. */
function inside(d: Draw): void {
  const [y, low, high] = [130, BASE - 5, half(130) - 5];
  for (let side = 0; side < 4; side++) {
    const p = (u: number, v: number, z: number): Vec3 => turned([u, v, z], side);
    d.out.quad("pyramidShadow", p(-low, 0, low), p(low, 0, low), p(high, y, high), p(-high, y, high));
  }
}

/** What is left of the smooth white casing: a few stones at the foot, their faces at the old slope. */
function casing(d: Draw): void {
  const high = TOPS[1]!;
  const stones: readonly (readonly [side: number, from: number, to: number])[] = [
    [0, 7, 9.6], [0, 9.7, 12.2], [0, 12.3, 15.4], [0, 15.5, 17.4], [0, -38, -35], [1, -6, -3], [2, 20, 23.5], [2, 23.6, 25.6], [3, -51, -47.5],
  ];
  for (const [side, from, to] of stones) {
    const p = (u: number, y: number, z: number): Vec3 => turned([u, y, z], side);
    const [foot, head] = [BASE + 0.55, BASE + 0.55 - high * (BASE / APEX)];
    d.out.quad("casing", p(from, 0, foot), p(to, 0, foot), p(to, high, head), p(from, high, head), 0.98 + 0.05 * hash(from, to, side));
    d.out.quad("casing", p(from, high, head), p(to, high, head), p(to, high, BASE - 1.4), p(from, high, BASE - 1.4), 1.04);
    d.out.quad("casing", p(from, 0, BASE - 1.4), p(from, 0, foot), p(from, high, head), p(from, high, BASE - 1.4), 0.9);
    d.out.quad("casing", p(to, 0, foot), p(to, 0, BASE - 1.4), p(to, high, BASE - 1.4), p(to, high, head), 0.85);
  }
}

/** The paler, squarer stone set in below the entrance. */
function patches(d: Draw): void {
  const rows: readonly (readonly [row: number, from: number, to: number])[] = [
    [17, -10.5, -3.2], [16, -10, -6.4], [15, -14.5, -11], [15, -9.6, -2.8], [14, -16.5, -5.5], [13, -16, -13], [13, -9.5, -4.6], [11, -11, -8], [10, -12.5, -7.6], [9, -12, -9],
  ];
  for (const [row, from, to] of rows) {
    const [y0, y1] = [TOPS[row - 1]!, TOPS[row]!];
    const z = half((y0 + y1) / 2) + 0.06;
    for (let u = from; u < to - 0.6; ) {
      const wide = Math.min(to - u, 1.4 + 1.6 * hash(row, u, 1));
      d.out.quad("pyramidPale", [u, y0, z], [u + wide - 0.07, y0, z], [u + wide - 0.07, y1, z - 0.1], [u, y1, z - 0.1], 0.93 + 0.1 * hash(u, row, 2));
      u += wide;
    }
  }
}

function build(detail: Detail): Mesh {
  const d: Draw = { out: new Builder(), full: detail === "full" };
  // small, five courses read as one step
  const run = d.full ? 1 : 5;
  for (let row = 0; row < COURSES.length; row += run) {
    const [y0, y1] = [TOPS[row]!, TOPS[Math.min(COURSES.length, row + run)]!];
    for (let side = 0; side < 4; side++) course(d, side, row, y0, y1);
  }
  const top = half(HEIGHT) - 0.3;
  d.out.quad("pyramid", [-top, HEIGHT, top], [top, HEIGHT, top], [top, HEIGHT, -top], [-top, HEIGHT, -top], 1.02);
  if (d.full) inside(d);
  door(d, run);
  forced(d, run);
  notch(d, run);
  casing(d);
  if (d.full) patches(d);
  return d.out.done();
}

export const greatPyramid: Landmark = {
  id: "great-pyramid",
  name: { en: "Great Pyramid of Giza", ja: "ギザの大ピラミッド" },
  place: { en: "Giza, Egypt", ja: "エジプト・ギザ" },
  year: -2560,
  height: HEIGHT,
  heightSource: { en: "English Wikipedia: 138.5 m as it stands (146.6 m when built)", ja: "ウィキペディア英語版：現在の高さ138.5m（建設当時は146.6m）" },
  at: { lon: 31.1342, lat: 29.9792 },
  turn: 0,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Nina (CC BY 2.5), Hajotthu (CC BY 3.0), Gary Todd (CC0) and Daniel Csörföly (public domain), Wikimedia Commons; course thicknesses from cheops-pyramide.ch",
      ja: "Nina（CC BY 2.5）、Hajotthu（CC BY 3.0）、Gary Todd（CC0）、Daniel Csörföly（パブリックドメイン）の写真（ウィキメディア・コモンズ）をなぞって作成。石の段の厚さはcheops-pyramide.chによります",
    },
    basedOn: {
      en: "The pyramid as it stands: 203 courses on a 230.3 m base, both entrances on the north face and the last casing stones at the foot",
      ja: "現在の姿。1辺230.3mの底面に203段の石を積み、北面の2つの入口と、足元に残る化粧石を再現しています",
    },
  },
  tags: ["monument", "pyramid", "egypt"],
  status: "real",
  setting: { surroundings: "desert", light: "flood", lamp: "#e8bd7c" },
  build,
};
