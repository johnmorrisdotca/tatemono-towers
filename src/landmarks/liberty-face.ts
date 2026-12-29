// The statue's face: a surface lofted through curves traced from photographs of the real face. The brow's edge, the lid lines, the lip lines, the jaw and the outline were read
// off a straight front photograph, the profile off a true side one (both HAER NY-138, public domain; NOTICE.md names them). The mesh's rows run along those curves, so a lid or
// a lip has a clean edge. `u` is the distance from the middle of the face, heights are the sheet's and z is towards the front.
import type { Builder } from "../mesh.ts";
import type { Vec3 } from "../vec.ts";
import { at, patina } from "./liberty-drapery.ts";

/** The middle of the face, a little to the viewer's right of the pedestal's middle. */
export const FACE_X = 0.41;

/** [where, value], in rising order. */
type Table = readonly (readonly [number, number])[];

/** A smooth curve through a table that never overshoots its points; flat beyond its ends. */
function through(table: Table, x: number): number {
  const last = table.length - 1;
  if (x <= table[0]![0]) return table[0]![1];
  if (x >= table[last]![0]) return table[last]![1];
  let i = 0;
  while (table[i + 1]![0] < x) i++;
  const rise = (k: number): number => (table[k + 1]![1] - table[k]![1]) / (table[k + 1]![0] - table[k]![0]);
  const slope = (k: number): number => {
    if (k === 0 || k === last) return rise(Math.min(k, last - 1));
    const [a, b] = [rise(k - 1), rise(k)];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  };
  const [x0, y0] = table[i]!;
  const [x1, y1] = table[i + 1]!;
  const wide = x1 - x0;
  const t = (x - x0) / wide;
  const [t2, t3] = [t * t, t * t * t];
  return y0 * (2 * t3 - 3 * t2 + 1) + slope(i) * wide * (t3 - 2 * t2 + t) + y1 * (3 * t2 - 2 * t3) + slope(i + 1) * wide * (t3 - t2);
}

/** A table of one half, with the other half beside it, so that its curve is level at the middle. */
const mirrored = (half: Table): Table => [...half.slice(1).map(([u, v]) => [-u, v] as const).reverse(), ...half];

const clamp = (v: number): number => Math.max(0, Math.min(1, v));
const smooth = (from: number, to: number, v: number): number => {
  const t = clamp((v - from) / (to - from));
  return t * t * (3 - 2 * t);
};
const bell = (v: number): number => Math.max(0, 1 - v) ** 2;

// The traced lines, as heights at a distance from the middle: the front photograph, 354 px to the metre.
const BROW_EDGE = mirrored([[0, 74.97], [0.18, 74.955], [0.4, 75.0], [0.65, 75.025], [0.85, 74.995], [1, 74.93], [1.15, 74.83], [1.3, 74.77]]);
const UPPER_LID: Table = [[0.3, 74.742], [0.354, 74.748], [0.44, 74.832], [0.53, 74.874], [0.64, 74.896], [0.75, 74.886], [0.84, 74.836], [0.92, 74.77], [0.98, 74.71]];
const UPPER_FOLD: Table = [[0.3, 74.785], [0.354, 74.797], [0.44, 74.89], [0.545, 74.938], [0.667, 74.95], [0.81, 74.928], [0.93, 74.862], [1.02, 74.755]];
const LOWER_LID: Table = [[0.3, 74.73], [0.354, 74.724], [0.46, 74.674], [0.6, 74.65], [0.72, 74.65], [0.85, 74.672], [0.96, 74.694], [0.98, 74.695]];
const LOWER_FOLD: Table = [[0.3, 74.675], [0.354, 74.665], [0.42, 74.62], [0.545, 74.57], [0.667, 74.558], [0.83, 74.588], [0.95, 74.655], [1.02, 74.68]];
const LIP_TOP: Table = [[0, 73.47], [0.12, 73.518], [0.3, 73.488], [0.42, 73.445], [0.5, 73.428]];
const LIP_LINE: Table = [[0, 73.388], [0.12, 73.416], [0.3, 73.407], [0.5, 73.414]];
const LIP_FOOT: Table = [[0, 73.198], [0.2, 73.215], [0.36, 73.295], [0.5, 73.4]];
/** The jaw and chin seen from the front. */
const JAW = mirrored([[0, 72.66], [0.35, 72.7], [0.55, 72.79], [0.75, 72.94], [0.92, 73.14], [1.02, 73.38], [1.1, 73.62], [1.16, 73.9]]);
/** Half the face's width at a height, a tenth wider than the photograph shows it, for the depth of its sides. */
const OUTLINE: Table = [[72.66, 0.45], [73.12, 0.93], [73.56, 1.08], [74.15, 1.18], [74.7, 1.21], [75.05, 1.27], [75.4, 1.22], [75.9, 1.05]];
/** The profile down the middle, from the side photograph, 382 px to the metre: [height, z]. */
const PROFILE: Table = [
  [72.66, 3.03], [72.74, 3.11], [72.85, 3.165], [72.96, 3.19], [73.07, 3.16], [73.15, 3.125], [73.21, 3.22], [73.27, 3.3], [73.33, 3.31], [73.375, 3.27], [73.395, 3.252],
  [73.43, 3.315], [73.465, 3.355], [73.51, 3.358], [73.58, 3.32], [73.66, 3.315], [73.7, 3.37], [73.735, 3.47], [73.775, 3.6], [73.85, 3.665], [73.93, 3.65], [74.07, 3.61],
  [74.21, 3.58], [74.4, 3.535], [74.59, 3.48], [74.7, 3.455], [74.82, 3.45], [74.96, 3.48], [75.09, 3.47], [75.35, 3.37], [75.6, 3.18], [75.95, 2.7],
];

/** The face's planes without nose, lips or eyes: z at these distances from the middle, row by row up the face. */
const ACROSS = [0, 0.3, 0.6, 0.85, 1.05, 1.28];
const PLANES: readonly (readonly [number, readonly number[]])[] = [
  [72.62, [2.97, 2.86, 2.62, 2.3, 1.95, 1.6]],
  [72.85, [3.165, 3.08, 2.86, 2.52, 2.1, 1.7]],
  [73.1, [3.13, 3.09, 2.93, 2.66, 2.24, 1.78]],
  [73.4, [3.23, 3.17, 3.0, 2.74, 2.34, 1.86]],
  [73.75, [3.3, 3.24, 3.07, 2.81, 2.43, 1.96]],
  [74.1, [3.32, 3.26, 3.11, 2.88, 2.52, 2.06]],
  [74.45, [3.3, 3.22, 3.1, 2.9, 2.57, 2.12]],
  [74.75, [3.31, 3.23, 3.08, 2.92, 2.6, 2.16]],
  [74.97, [3.48, 3.44, 3.34, 3.1, 2.7, 2.2]],
  [75.15, [3.46, 3.43, 3.3, 3.04, 2.64, 2.16]],
  [75.35, [3.37, 3.34, 3.2, 2.93, 2.55, 2.1]],
  [75.6, [3.18, 3.15, 3.0, 2.72, 2.34, 1.9]],
  [75.95, [2.7, 2.66, 2.5, 2.22, 1.85, 1.45]],
];
const PLANE_COLUMNS: readonly Table[] = ACROSS.map((_, k) => PLANES.map(([h, z]) => [h, z[k]!] as const));

function planes(u: number, h: number): number {
  const values = PLANE_COLUMNS.map((column) => through(column, h));
  return through(mirrored(ACROSS.map((a, k) => [a, values[k]!] as const)), u);
}

/** The crease round the top and outside of a nostril's wing: 1 on it, nothing away from it. */
const crease = (u: number, h: number, width: number): number =>
  bell(Math.abs(Math.hypot((u - 0.24) / 0.18, (h - 73.83) / 0.18) - 1) / width) * smooth(0.2, 0.32, u) * smooth(73.7, 73.8, h);

/** The nose: the profile down the middle, a flat bridge, and sides that slope into the cheeks. */
const BRIDGE: Table = [[73.7, 0.15], [73.9, 0.17], [74.15, 0.125], [74.5, 0.105], [74.85, 0.1]];
const FOOT: Table = [[73.66, 0.34], [73.9, 0.37], [74.1, 0.32], [74.45, 0.29], [74.85, 0.26]];
function nose(u: number, h: number, z: number): number {
  if (h < 73.58 || h > 74.97 || u > 0.48) return z;
  const ridge = through(PROFILE, h) - planes(0, h);
  const [flat, wide] = [through(BRIDGE, h), through(FOOT, h)];
  const side = u <= flat ? 1 - 0.1 * (u / flat) ** 2 : 0.9 * clamp(1 - (u - flat) / Math.max(0.01, wide - flat)) ** 1.25;
  // the two wings, and the hollow of each nostril under them
  const wing = 0.1 * bell((((u - 0.27) / 0.17) ** 2 + ((h - 73.86) / 0.17) ** 2) * 0.8);
  return z + ridge * side + wing - 0.04 * crease(u, h, 0.5) - 0.07 * bell(((u - 0.19) / 0.14) ** 2 + ((h - 73.74) / 0.075) ** 2);
}

/** The lips follow their own lines out to the corners, and go into the skin with no rim. */
function lips(u: number, h: number, z: number): number {
  if (h < 73.08 || h > 73.62 || u >= 0.56) return z;
  const dimple = 0.04 * bell(Math.hypot((u - 0.5) / 0.1, (h - 73.414) / 0.09));
  if (u >= 0.5) return z - dimple;
  // the height on the middle line that answers to this one out here
  const here = [73.08, through(LIP_FOOT, u), through(LIP_LINE, u), through(LIP_TOP, u), 73.62];
  const middle = [73.08, through(LIP_FOOT, 0), through(LIP_LINE, 0), through(LIP_TOP, 0), 73.62];
  let i = 0;
  while (i < 3 && here[i + 1]! < h) i++;
  const same = middle[i]! + ((middle[i + 1]! - middle[i]!) * (h - here[i]!)) / Math.max(0.001, here[i + 1]! - here[i]!);
  return z + (through(PROFILE, same) - planes(0, same)) * (1 - smooth(0.18, 0.5, u)) - dimple;
}

/** The front of the eyeball, set back under the brow; towards the outer corner it falls away with the turn of the face. */
const ball = (u: number, h: number): number => 2.58 + Math.sqrt(Math.max(0.04, 0.27 - (u - 0.66) ** 2 - (h - 74.76) ** 2)) - Math.max(0, u - 0.7);

/** The eye: a socket under the brow's edge, and two thin lids lying on the ball. */
function eye(u: number, h: number, z: number): number {
  if (u <= 0.22 || u >= 1.14) return z;
  const [edge, upper, fold, lower, under] = [BROW_EDGE, UPPER_LID, UPPER_FOLD, LOWER_LID, LOWER_FOLD].map((line) => through(line, u)) as [number, number, number, number, number];
  if (h <= under - 0.1 || h >= edge) return z;
  const skin = (v: number): number => planes(u, v);
  const lip = Math.min(0.012, (upper - lower) * 0.3);
  // where the lids meet they have no thickness left
  const open = smooth(0.015, 0.1, upper - lower);
  const deep = h > lower + lip && h < upper - lip;
  const cuts: Table = [
    [under - 0.1, skin(under - 0.1)],
    [under, Math.min(skin(under), ball(u, under) + 0.05) - 0.03],
    [under + 0.03, ball(u, under + 0.03) + 0.05],
    [lower, ball(u, lower) + 0.062 * open],
    [lower + lip, ball(u, lower + lip)],
    [upper - lip, ball(u, upper - lip)],
    [upper, ball(u, upper) + 0.085 * open],
    [fold, ball(u, fold) + 0.095],
    [fold + 0.028, ball(u, fold) + 0.035],
    [Math.max(edge - 0.03, fold + 0.04), skin(edge) - 0.1],
    [edge + 0.012, skin(edge + 0.012)],
  ];
  let i = 0;
  while (i < cuts.length - 2 && cuts[i + 1]![0] < h) i++;
  const [[h0, z0], [h1, z1]] = [cuts[i]!, cuts[i + 1]!];
  const shaped = deep ? ball(u, h) : z0 + (z1 - z0) * clamp((h - h0) / Math.max(0.001, h1 - h0));
  return z + (shaped - z) * smooth(0.27, 0.42, u) * (1 - smooth(0.88, 1.06, u));
}

const depth = (u: number, h: number): number => eye(u, h, lips(u, h, nose(u, h, planes(u, h))));

/** The hollows are a little darker: under a lid, in the fold above it, between the lips, under the lower one and in the nostrils. */
function shade(u: number, h: number): number {
  let tone = 1;
  if (u > 0.33 && u < 0.99) {
    const [upper, fold, lower, under] = [UPPER_LID, UPPER_FOLD, LOWER_LID, LOWER_FOLD].map((line) => through(line, u)) as [number, number, number, number];
    if (h < upper && h > lower) tone *= 1 - (0.24 * bell((upper - 0.012 - h) / 0.09) + 0.08 * bell((h - lower - 0.012) / 0.05)) * smooth(0.015, 0.1, upper - lower);
    tone *= 1 - 0.2 * bell(Math.abs(h - fold - 0.03) / 0.05) - 0.1 * bell(Math.abs(h - under) / 0.04);
  }
  if (u < 0.5) {
    tone *= 1 - 0.36 * bell(Math.abs(h - through(LIP_LINE, u)) / 0.035) * (1 - smooth(0.44, 0.5, u));
    tone *= 1 - 0.16 * bell(Math.abs(h - through(LIP_FOOT, u) + 0.035) / 0.07);
    if (h < through(LIP_TOP, u) && h > through(LIP_FOOT, u)) tone *= 0.97;
  }
  return tone * (1 - 0.2 * crease(u, h, 0.4)) * (1 - 0.5 * bell(Math.hypot((u - 0.19) / 0.12, (h - 73.74) / 0.06)));
}

/** A row of the mesh: its height at a distance from the middle, and how far out it runs. */
interface Row {
  height: (u: number) => number;
  wide: number;
}

const along =
  (line: Table, offset = 0): ((u: number) => number) =>
  (u) =>
    through(line, u) + offset;
const level =
  (h: number): ((u: number) => number) =>
  () =>
    h;
const between =
  (a: Table, b: Table, share: number): ((u: number) => number) =>
  (u) =>
    through(a, u) + (through(b, u) - through(a, u)) * share;

/** Between `first` and `last` the rows follow their lines only where `near` says so; elsewhere they share the room evenly, so none crowd. */
function spread(lines: ((u: number) => number)[], first: number, last: number, near: (u: number) => number): ((u: number) => number)[] {
  const [top, foot, room] = [lines[first - 1]!, lines[last + 1]!, last - first + 2];
  return lines.map((line, i) => {
    if (i < first || i > last) return line;
    return (u) => {
      const even = top(u) + ((foot(u) - top(u)) * (i - first + 1)) / room;
      return even + (line(u) - even) * near(u);
    };
  });
}

/** Under the nose the rows bend to lie along the jaw, so that the last one is the face's lower outline. */
function toJaw(height: (u: number) => number): Row {
  const middle = height(0);
  const share = (74 - middle) / (74 - through(JAW, 0));
  return { height: (u) => height(u) + (74 - share * (74 - through(JAW, u)) - height(u)) * smooth(0.52, 0.92, u), wide: 1.16 };
}

function rows(): Row[] {
  const upper: ((u: number) => number)[] = [
    (u) => 75.93 - 0.3 * u * u,
    (u) => 75.62 - 0.14 * u * u,
    level(75.4),
    level(75.24),
    along(BROW_EDGE, 0.1),
    along(BROW_EDGE, 0.04),
    along(BROW_EDGE, 0.012),
    along(BROW_EDGE, -0.012),
    (u) => Math.max(through(BROW_EDGE, u) - 0.035, through(UPPER_FOLD, u) + 0.042),
    along(UPPER_FOLD, 0.028),
    along(UPPER_FOLD, 0.012),
    along(UPPER_FOLD),
    between(UPPER_FOLD, UPPER_LID, 0.5),
    along(UPPER_LID),
    along(UPPER_LID, -0.012),
    between(UPPER_LID, LOWER_LID, 0.16),
    between(UPPER_LID, LOWER_LID, 0.34),
    between(UPPER_LID, LOWER_LID, 0.52),
    between(UPPER_LID, LOWER_LID, 0.7),
    between(UPPER_LID, LOWER_LID, 0.86),
    along(LOWER_LID, 0.012),
    along(LOWER_LID),
    between(LOWER_LID, LOWER_FOLD, 0.5),
    along(LOWER_FOLD, 0.02),
    along(LOWER_FOLD),
    along(LOWER_FOLD, -0.04),
    along(LOWER_FOLD, -0.1),
    level(74.36),
    level(74.25),
    level(74.14),
    level(74.05),
  ];
  const lower: ((u: number) => number)[] = [
    level(73.975),
    level(73.915),
    level(73.865),
    level(73.825),
    level(73.79),
    level(73.765),
    level(73.74),
    level(73.715),
    level(73.69),
    level(73.66),
    level(73.61),
    level(73.565),
    along(LIP_TOP, 0.025),
    along(LIP_TOP, 0.006),
    along(LIP_TOP, -0.012),
    between(LIP_TOP, LIP_LINE, 0.55),
    along(LIP_LINE, 0.024),
    along(LIP_LINE, 0.008),
    along(LIP_LINE),
    along(LIP_LINE, -0.01),
    along(LIP_LINE, -0.028),
    between(LIP_LINE, LIP_FOOT, 0.35),
    between(LIP_LINE, LIP_FOOT, 0.6),
    between(LIP_LINE, LIP_FOOT, 0.83),
    along(LIP_FOOT, 0.008),
    along(LIP_FOOT, -0.016),
    along(LIP_FOOT, -0.05),
    level(73.07),
    level(73.0),
    level(72.92),
    level(72.84),
    level(72.77),
    level(72.71),
    level(72.66),
  ];
  const eyes = spread(upper, 8, 26, (u) => smooth(0.12, 0.33, u) * (1 - smooth(1.04, 1.2, u)));
  const mouth = spread(lower, 12, 26, (u) => 1 - smooth(0.46, 0.62, u));
  return [...eyes.map((height) => ({ height, wide: Math.min(1.27, through(OUTLINE, height(1.1))) })), ...mouth.map(toJaw)];
}

/** How far the face reaches to each side at a height, for the head behind it to stay inside. */
export const faceWidth = (h: number): number => through(OUTLINE, h);

/** The face's plane at a distance from the middle and a height, without its features. */
export const facePlanes = planes;

export function face(out: Builder): void {
  const STEPS = 44;
  const floor: number[] = Array.from({ length: STEPS * 2 + 1 }, () => 99);
  const grid = rows().map(({ height, wide }) => {
    const row = Array.from({ length: STEPS * 2 + 1 }, (_, i) => {
      // closer together towards the middle, where the nose and lips are
      const v = (i - STEPS) / STEPS;
      const u = Math.abs(v) * (0.75 + 0.25 * v * v) * wide;
      // where two lines meet at a corner, their rows stay in order
      const h = Math.min(height(u), floor[i]! - 0.004);
      floor[i] = h;
      return { x: FACE_X + Math.sign(v) * u, h, z: depth(u, h), tone: shade(u, h) };
    });
    // each side turns back into the hair
    const turn = (p: (typeof row)[number], narrow: number, back: number) => ({ ...p, x: FACE_X + (p.x - FACE_X) * narrow, z: p.z - back });
    const [first, last] = [row[0]!, row[row.length - 1]!];
    return [turn(first, 0.86, 0.85), turn(first, 0.97, 0.3), ...row, turn(last, 0.97, 0.3), turn(last, 0.86, 0.85)];
  });
  // the chin rounds under, and its edge goes back into the neck
  const jaw = grid[grid.length - 1]!;
  for (const [narrow, lift, back] of [[0.98, -0.035, 0.09], [0.94, -0.04, 0.27], [0.82, 0.06, 0.75]] as const)
    grid.push(jaw.map((p) => ({ x: FACE_X + (p.x - FACE_X) * narrow, h: p.h + lift, z: p.z - back, tone: 0.92 })));
  const points: Vec3[][] = grid.map((row) => row.map((p) => at(p.x, p.h, p.z)));
  const shades = grid.map((row) => row.map((p) => p.tone * patina(p.x, p.h, p.z)));
  out.skin("copper", points, { closed: false, flip: true, shade: (r, c) => shades[r]![c]! });
}
