// The houses of the Sunken Village (沈んだ村): six whole houses with sheet-metal roofs and terraces, made of repeated boxes and a few gable triangles.
// Metres, y up, the foot of the foundation at 0, centred on x and z, the door and steps towards +z. Pure: no three.js, no randomness.
import type { MaterialName } from "../materials.ts";
import { boundsOf, Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Words } from "../types.ts";

/**
 * The name of the village, in English and Japanese.
 *
 * @example
 * ```ts
 * import { VILLAGE_NAME } from "@johnmorrisdotca/tatemono-towers/places/village";
 *
 * console.log(VILLAGE_NAME.en, VILLAGE_NAME.ja); // Sunken Village 沈んだ村
 * ```
 */
export const VILLAGE_NAME: Words = { en: "Sunken Village", ja: "沈んだ村" };

/** The top of the ground floor above the foot of the foundation. */
const FLOOR = 0.48;
/** The thickness of a wall. */
const THICK = 0.14;

const TRIM: MaterialName = "baaLinen";
const WOOD: MaterialName = "arenaBoards";
const DARK_WOOD: MaterialName = "door";
const STONE: MaterialName = "graniteRough";
const GLASS: MaterialName = "glassLit";
const GLOW: MaterialName = "emeraldCityLampGlass";
const METAL: MaterialName = "gilt";
const CLAY: MaterialName = "hshClay";
const LEAF: MaterialName = "leaf";

/** A point of a roof's cross-section: across the ridge, and above the top of the walls. */
type Point = readonly [u: number, h: number];
/** The way the ridge runs: `z` shows a gable to the front, `x` shows one to each side. */
type Axis = "x" | "z";
type Span = readonly [from: number, to: number];

/** One pitch of sheet metal from its wall line up to its ridge, hanging `over` metres past the low end. */
interface Slope {
  low: Point;
  high: Point;
  over: number;
}

interface Plan {
  width: number;
  /** z of the outer faces of the back and front walls, and of the edge of the terrace, before centring. */
  back: number;
  front: number;
  terrace: number;
  /** Floor to the top of the walls. */
  height: number;
  /** x of the front door and of the front windows. */
  door: number;
  windows: readonly number[];
  wall: MaterialName;
  roof: MaterialName;
  accent: MaterialName;
  axis: Axis;
  slopes: readonly Slope[];
  peaks: readonly Point[];
  /** Convex outlines of the wall under the roof, counter-clockwise in (u, h). */
  gables: readonly (readonly Point[])[];
  vents: readonly Point[];
  chimney?: { x: number; z: number; from: number; to: number };
  /** Two storeys, with a balcony for a porch roof. */
  upper?: boolean;
  /** How far the front wall stands above the others. */
  rise?: number;
  /** A raised middle roof on two walls of small windows. */
  clerestory?: { half: number; from: number; to: number };
  /** Two gables side by side, with a gutter between. */
  valley?: boolean;
}

const PLANS: readonly Plan[] = [
  // 0: marigold cottage, one front gable
  {
    width: 3.8, back: -1.9, front: 0.8, terrace: 2.2, height: 2.6, door: -0.8, windows: [0.8],
    wall: "emeraldCityBrick", roof: "hshRed", accent: "hshJade", axis: "z",
    slopes: [{ low: [-1.9, 0], high: [0, 1.25], over: 0.3 }, { low: [1.9, 0], high: [0, 1.25], over: 0.3 }],
    peaks: [[0, 1.25]],
    gables: [[[-1.9, 0], [1.9, 0], [0, 1.25]]],
    vents: [[0, 0.3]],
  },
  // 1: lagoon long house, side gables and a stove pipe
  {
    width: 4.8, back: -1.8, front: 0.7, terrace: 2.3, height: 2.6, door: 0, windows: [-1.5, 1.5],
    wall: "hshAqua", roof: "hshCobalt", accent: "hshGlaze", axis: "x",
    slopes: [{ low: [-1.8, 0], high: [-0.55, 1], over: 0.3 }, { low: [0.7, 0], high: [-0.55, 1], over: 0.3 }],
    peaks: [[-0.55, 1]],
    gables: [[[-1.8, 0], [0.7, 0], [-0.55, 1]]],
    vents: [[-0.55, 0.25]],
    chimney: { x: 1.4, z: -1.3, from: 0.3, to: 1.3 },
  },
  // 2: tall coral house, two storeys, a balcony and a steep gable
  {
    width: 3.2, back: -1.8, front: 0.5, terrace: 2.1, height: 4.9, door: -0.7, windows: [0.7],
    wall: "cgyCrimson", roof: "hshJade", accent: "emeraldCityBrick", axis: "z",
    slopes: [{ low: [-1.6, 0], high: [0, 1.5], over: 0.3 }, { low: [1.6, 0], high: [0, 1.5], over: 0.3 }],
    peaks: [[0, 1.5]],
    gables: [[[-1.6, 0], [1.6, 0], [0, 1.5]]],
    vents: [[0, 0.45]],
    upper: true,
  },
  // 3: lime saltbox, a high front and a long back roof
  {
    width: 4.2, back: -2.1, front: 0.7, terrace: 2.2, height: 2.6, door: 0.9, windows: [-0.9],
    wall: "theStratGreen", roof: "hshOchre", accent: "emeraldCityEnamel", axis: "x",
    slopes: [{ low: [-2.1, 0], high: [-0.2, 1.45], over: 0.25 }, { low: [0.7, 0.7], high: [-0.2, 1.45], over: 0.3 }],
    peaks: [[-0.2, 1.45]],
    // stops inside the front wall, which already stands above the sides
    gables: [[[-2.1, 0], [0.56, 0], [0.56, 0.817], [-0.2, 1.45]]],
    vents: [[-0.5, 0.4]],
    chimney: { x: -1.2, z: -1.2, from: 0.55, to: 1.7 },
    rise: 0.7,
  },
  // 4: tangerine lantern house, a raised clerestory roof
  {
    width: 4.5, back: -2, front: 0.6, terrace: 2.2, height: 2.6, door: 0, windows: [-1.42, 1.42],
    wall: "hshGlaze", roof: "twbEdge", accent: "cgyCrimson", axis: "z",
    slopes: [
      { low: [-2.25, 0], high: [-1, 0.55], over: 0.3 },
      { low: [2.25, 0], high: [1, 0.55], over: 0.3 },
      { low: [-1, 1.1], high: [0, 1.6], over: 0.25 },
      { low: [1, 1.1], high: [0, 1.6], over: 0.25 },
    ],
    peaks: [[0, 1.6]],
    gables: [
      [[-2.25, 0], [2.25, 0], [1, 0.55], [-1, 0.55]],
      [[-1, 0.55], [1, 0.55], [1, 1.1], [0, 1.6], [-1, 1.1]],
    ],
    vents: [[0, 0.75]],
    clerestory: { half: 1, from: 0.55, to: 1.1 },
  },
  // 5: blossom twins, two front gables
  {
    width: 4.6, back: -1.8, front: 0.6, terrace: 2.2, height: 2.6, door: -1.15, windows: [1.15],
    wall: "petraPale", roof: "emeraldCityJade", accent: "hshCobalt", axis: "z",
    slopes: [
      { low: [-2.3, 0], high: [-1.15, 0.95], over: 0.28 },
      { low: [0, 0], high: [-1.15, 0.95], over: 0 },
      { low: [0, 0], high: [1.15, 0.95], over: 0 },
      { low: [2.3, 0], high: [1.15, 0.95], over: 0.28 },
    ],
    peaks: [[-1.15, 0.95], [1.15, 0.95]],
    gables: [[[-2.3, 0], [0, 0], [-1.15, 0.95]], [[0, 0], [2.3, 0], [1.15, 0.95]]],
    vents: [[-1.15, 0.2], [1.15, 0.2]],
    valley: true,
  },
];

interface Kit {
  b: Builder;
  full: boolean;
  plan: Plan;
}

/** A wall seen from outside: its lower left corner, the way it runs and the way it faces. */
interface Face {
  start: Vec3;
  along: Vec3;
  out: Vec3;
  length: number;
  height: number;
}

/** A door or window: the middle of it along its wall, its width, and its foot and head above the foot of the wall. */
interface Opening {
  at: number;
  width: number;
  y0: number;
  y1: number;
  door?: boolean;
  shutters?: boolean;
  planter?: boolean;
}

/** A point given across the ridge, up and along the ridge. */
const turn = (axis: Axis, u: number, y: number, v: number): Vec3 => (axis === "z" ? [u, y, v] : [v, y, u]);

function solid(b: Builder, material: MaterialName, min: Vec3, max: Vec3, shade = 1): void {
  b.block(material, min, [max[0] - min[0], 0, 0], [0, max[1] - min[1], 0], [0, 0, max[2] - min[2]], shade);
}

/** A square upright: a leg, a post, a pot. */
function upright(b: Builder, material: MaterialName, x: number, z: number, half: number, y0: number, y1: number): void {
  solid(b, material, [x - half, y0, z - half], [x + half, y1, z + half]);
}

const onWall = (f: Face, s: number, y: number, d: number): Vec3 => [f.start[0] + f.along[0] * s + f.out[0] * d, f.start[1] + y, f.start[2] + f.along[2] * s + f.out[2] * d];

/** A box on a wall: along it, up it, and out from its outer face (inwards is negative). */
function onFace(b: Builder, f: Face, material: MaterialName, s: Span, y: Span, d: Span, shade = 1): void {
  const wide = s[1] - s[0];
  const deep = d[1] - d[0];
  b.block(material, onWall(f, s[0], y[0], d[0]), [f.along[0] * wide, 0, f.along[2] * wide], [0, y[1] - y[0], 0], [f.out[0] * deep, 0, f.out[2] * deep], shade);
}

/** The front, back, right and left walls of one storey. */
function facesOf({ width, back, front }: Plan, base: number, height: number): [Face, Face, Face, Face] {
  const half = width / 2;
  const side = front - back - THICK * 2;
  return [
    { start: [-half, base, front], along: [1, 0, 0], out: [0, 0, 1], length: width, height },
    { start: [half, base, back], along: [-1, 0, 0], out: [0, 0, -1], length: width, height },
    { start: [half, base, front - THICK], along: [0, 0, -1], out: [1, 0, 0], length: side, height },
    { start: [-half, base, back + THICK], along: [0, 0, 1], out: [-1, 0, 0], length: side, height },
  ];
}

/** Glass set back in the wall, with its trim, shutters and window box. */
function glazing({ b, full, plan }: Kit, f: Face, o: Opening): void {
  const a = o.at - o.width / 2;
  const e = o.at + o.width / 2;
  const { y0, y1 } = o;
  const put = (material: MaterialName, s: Span, y: Span, d: Span, shade = 1): void => onFace(b, f, material, s, y, d, shade);
  put(GLASS, [a, e], [y0, y1], [-0.11, -0.09]);
  put(TRIM, [a - 0.06, e + 0.06], [y1, y1 + 0.07], [0, 0.04]);
  put(TRIM, [a - 0.08, e + 0.08], [y0 - 0.05, y0 + 0.012], [-0.09, 0.08]);
  // in the light form the shutters stand for the side trim
  if (full || !o.shutters) for (const s of [a - 0.06, e]) put(TRIM, [s, s + 0.06], [y0, y1], [0, 0.04]);
  if (full) {
    const middle = (y0 + y1) / 2;
    put(TRIM, [o.at - 0.015, o.at + 0.015], [y0, y1], [-0.09, -0.075]);
    put(TRIM, [a, e], [middle - 0.015, middle + 0.015], [-0.09, -0.075]);
  }
  if (o.shutters) {
    const leaf = o.width / 2;
    for (const [s, hinge] of [[a - 0.06 - leaf, a - 0.06], [e + 0.06, e + 0.06]] as const) {
      put(plan.accent, [s, s + leaf], [y0, y1], [0.005, 0.045]);
      if (!full) continue;
      for (const t of [0.25, 0.5, 0.75]) {
        const y = y0 + (y1 - y0) * t;
        put(plan.accent, [s + 0.04, s + leaf - 0.04], [y - 0.025, y + 0.025], [0.045, 0.06], 0.78);
      }
      for (const y of [y0 + 0.1, y1 - 0.15]) put(METAL, [hinge - 0.04, hinge + 0.04], [y, y + 0.05], [0.045, 0.06]);
    }
  }
  if (full && o.planter) {
    put(DARK_WOOD, [a, e], [y0 - 0.22, y0 - 0.06], [0.02, 0.18]);
    put(LEAF, [a + 0.04, e - 0.04], [y0 - 0.07, y0], [0.09, 0.17]);
    for (let i = 0; i < 4; i++) {
      const s = a + 0.1 + ((o.width - 0.2) * i) / 3;
      put(plan.roof, [s - 0.035, s + 0.035], [y0 - 0.01, y0 + 0.06], [0.1, 0.16]);
    }
  }
}

/** A door frame and a door standing ajar, swung inwards. */
function doorway({ b, full, plan }: Kit, f: Face, o: Opening): void {
  const a = o.at - o.width / 2;
  const e = o.at + o.width / 2;
  for (const s of [a - 0.08, e]) onFace(b, f, TRIM, [s, s + 0.08], [o.y0, o.y1 + 0.08], [0, 0.05]);
  onFace(b, f, TRIM, [a, e], [o.y1, o.y1 + 0.08], [0, 0.05]);
  const cos = Math.cos(0.7);
  const sin = Math.sin(0.7);
  // the leaf's own wall: from its hinge, turned into the room
  const leaf: Face = {
    start: onWall(f, a + 0.01, o.y0 + 0.02, -0.1),
    along: [f.along[0] * cos - f.out[0] * sin, 0, f.along[2] * cos - f.out[2] * sin],
    out: [f.out[0] * cos + f.along[0] * sin, 0, f.out[2] * cos + f.along[2] * sin],
    length: o.width - 0.02,
    height: o.y1 - o.y0 - 0.04,
  };
  const { length: wide, height: tall } = leaf;
  const put = (material: MaterialName, s: Span, y: Span, d: Span, shade = 1): void => onFace(b, leaf, material, s, y, d, shade);
  put(plan.accent, [0, wide], [0, tall], [-0.025, 0.025]);
  put(METAL, [wide - 0.14, wide - 0.07], [0.92, 1], [0.025, 0.08]);
  if (!full) return;
  put(plan.accent, [0.1, wide - 0.1], [0.15, 0.75], [0.025, 0.04], 0.8);
  put(plan.accent, [0.1, wide - 0.1], [1.1, tall - 0.15], [0.025, 0.04], 0.8);
  for (const y of [0.25, tall - 0.3]) put(METAL, [0, 0.18], [y, y + 0.04], [0.025, 0.04]);
  put(METAL, [wide - 0.14, wide - 0.07], [0.92, 1], [-0.08, -0.025]);
}

/** A wall built round its openings, which therefore go right through it. No two openings may share any of its length. */
function wall(kit: Kit, f: Face, openings: readonly Opening[]): void {
  const run = (s: Span, y: Span): void => onFace(kit.b, f, kit.plan.wall, s, y, [-THICK, 0]);
  let from = 0;
  for (const o of [...openings].sort((p, q) => p.at - q.at)) {
    const a = o.at - o.width / 2;
    const e = o.at + o.width / 2;
    run([from, a], [0, f.height]);
    if (o.y0 > 0) run([a, e], [0, o.y0]);
    if (f.height > o.y1) run([a, e], [o.y1, f.height]);
    if (o.door) doorway(kit, f, o);
    else glazing(kit, f, o);
    from = e;
  }
  run([from, f.length], [0, f.height]);
}

function walls(kit: Kit): void {
  const { b, plan } = kit;
  const { width, back, front, height, upper, rise = 0 } = plan;
  const half = width / 2;
  const pane = (at: number, y0 = 0.9, y1 = 1.95): Opening => ({ at, width: 0.7, y0, y1, shutters: true });
  const lower = upper ? 2.65 : height;
  const [south, north, east, west] = facesOf(plan, FLOOR, lower);
  wall(kit, south, [
    { at: half + plan.door, width: 0.9, y0: 0, y1: 2.05, door: true },
    ...plan.windows.map((x) => ({ ...pane(half + x), planter: true })),
  ]);
  wall(kit, north, [pane(width / 4), pane((width * 3) / 4)]);
  wall(kit, east, [pane(east.length / 2)]);
  wall(kit, west, [pane(west.length / 2)]);

  if (upper) {
    const [s, n, r, l] = facesOf(plan, FLOOR + lower, height - lower);
    wall(kit, s, [pane(half - 0.7, 0.65, 1.65), { at: half + 0.6, width: 0.8, y0: 0, y1: 1.85, door: true }]);
    wall(kit, n, [pane(width / 4, 0.65, 1.65), pane((width * 3) / 4, 0.65, 1.65)]);
    wall(kit, r, [pane(r.length / 2, 0.65, 1.65)]);
    wall(kit, l, [pane(l.length / 2, 0.65, 1.65)]);
    // the band between the storeys; the balcony covers the front
    solid(b, TRIM, [-half - 0.02, FLOOR + 2.55, back - 0.03], [half + 0.02, FLOOR + 2.65, back]);
    for (const side of [-1, 1]) solid(b, TRIM, [side * half, FLOOR + 2.55, back], [side * (half + 0.03), FLOOR + 2.65, front]);
  }
  if (rise) {
    const [loft] = facesOf(plan, FLOOR + height, rise);
    wall(kit, loft, [{ at: half, width: 0.5, y0: 0.18, y1: 0.5 }]);
  }

  for (const side of [-1, 1]) {
    solid(b, TRIM, [side * (half - 0.1), FLOOR, front - 0.1], [side * (half + 0.02), FLOOR + height + rise, front + 0.02]);
    solid(b, TRIM, [side * (half - 0.1), FLOOR, back - 0.02], [side * (half + 0.02), FLOOR + height, back + 0.1]);
    solid(b, TRIM, [side * half, FLOOR - 0.1, back], [side * (half + 0.03), FLOOR, front]);
  }
  solid(b, TRIM, [-half, FLOOR - 0.1, back - 0.03], [half, FLOOR, back]);
}

/** Stone piers, joists and the floor that runs from the back wall out over the terrace. */
function foundation({ b, full, plan }: Kit): void {
  const { width, back, front, terrace } = plan;
  const half = width / 2;
  const rows = full ? [back + 0.18, (back + front) / 2, front - 0.1, terrace - 0.18] : [back + 0.18, front - 0.1, terrace - 0.18];
  for (const x of [-half + 0.18, 0, half - 0.18]) for (const z of rows) upright(b, STONE, x, z, 0.14, 0, 0.3);
  const joists = full ? 5 : 3;
  for (let i = 0; i < joists; i++) {
    const x = -half + 0.18 + ((width - 0.36) * i) / (joists - 1);
    solid(b, DARK_WOOD, [x - 0.06, 0.3, back + 0.04], [x + 0.06, FLOOR - 0.08, terrace - 0.04]);
  }
  if (!full) {
    solid(b, WOOD, [-half, FLOOR - 0.08, back], [half, FLOOR, front]);
    solid(b, WOOD, [-half, FLOOR - 0.08, front], [half, FLOOR, terrace]);
    return;
  }
  for (const z of [back + 0.1, terrace - 0.1]) solid(b, DARK_WOOD, [-half + 0.04, 0.3, z - 0.05], [half - 0.04, FLOOR - 0.08, z + 0.05]);
  const boards = Math.round((terrace - back) / 0.2);
  const step = (terrace - back) / boards;
  for (let i = 0; i < boards; i++) solid(b, WOOD, [-half, FLOOR - 0.08, back + i * step + 0.006], [half, FLOOR, back + (i + 1) * step - 0.006], i % 2 ? 0.88 : 1);
}

/** A rail from one end to a greater x or z, at the floor height `y`. */
function rail({ b, full }: Kit, y: number, [ax, az]: Span, [bx, bz]: Span): void {
  solid(b, TRIM, [ax - 0.035, y + 0.9, az - 0.035], [bx + 0.035, y + 0.97, bz + 0.035]);
  solid(b, DARK_WOOD, [ax - 0.02, y + 0.12, az - 0.02], [bx + 0.02, y + 0.17, bz + 0.02]);
  if (!full) return;
  const count = Math.round(Math.hypot(bx - ax, bz - az) / 0.17);
  for (let i = 1; i < count; i++) upright(b, TRIM, ax + ((bx - ax) * i) / count, az + ((bz - az) * i) / count, 0.017, y, y + 0.9);
}

/** Steps with rails, posts that carry the porch roof, and rails round the terrace. */
function terraceWorks(kit: Kit): void {
  const { b, full, plan } = kit;
  const { width, front, terrace, door } = plan;
  const edge = width / 2 - 0.07;
  const line = terrace - 0.1;
  const head = plan.upper ? 2.55 : 2.08;

  solid(b, WOOD, [door - 0.5, 0, terrace], [door + 0.5, 0.32, terrace + 0.28]);
  solid(b, WOOD, [door - 0.5, 0, terrace + 0.28], [door + 0.5, 0.16, terrace + 0.56]);
  if (full) {
    solid(b, DARK_WOOD, [door - 0.5, 0.32, terrace + 0.22], [door + 0.5, 0.332, terrace + 0.28]);
    solid(b, DARK_WOOD, [door - 0.5, 0.16, terrace + 0.5], [door + 0.5, 0.172, terrace + 0.56]);
  }
  for (const side of [-1, 1]) {
    const x = door + side * 0.54;
    upright(b, TRIM, x, terrace + 0.48, 0.04, 0, 1.1);
    b.block(DARK_WOOD, [x - 0.035, FLOOR + 0.9, line], [0.07, 0, 0], [0, 1.03 - FLOOR - 0.9, 0.58], [0, 0.07, 0]);
    if (full) upright(b, TRIM, x, terrace + 0.14, 0.02, 0.32, 1.24);
  }

  for (const x of [-edge, door - 0.54, door + 0.54, edge]) {
    upright(b, TRIM, x, line, 0.05, FLOOR, FLOOR + head);
    if (full) {
      upright(b, DARK_WOOD, x, line, 0.065, FLOOR, FLOOR + 0.08);
      upright(b, DARK_WOOD, x, line, 0.065, FLOOR + head - 0.14, FLOOR + head - 0.08);
    }
  }
  solid(b, DARK_WOOD, [-edge - 0.05, FLOOR + head - 0.08, line - 0.05], [edge + 0.05, FLOOR + head, line + 0.05]);
  if (full) for (const side of [-1, 1]) b.block(DARK_WOOD, [side * edge, FLOOR + head - 0.45, line - 0.02], [-side * 0.35, 0.37, 0], [0, 0.07, 0], [0, 0, 0.04]);

  for (const x of [-edge, edge]) {
    upright(b, TRIM, x, front + 0.07, 0.045, FLOOR, FLOOR + 0.95);
    rail(kit, FLOOR, [x, front + 0.07], [x, line]);
  }
  rail(kit, FLOOR, [-edge, line], [door - 0.54, line]);
  rail(kit, FLOOR, [door + 0.54, line], [edge, line]);
}

/** The frame of one pitch of roof, and a way to lay strips of metal or timber up it. */
function pitch(b: Builder, axis: Axis, base: number, { low, high, over }: Slope) {
  const du = high[0] - low[0];
  const dh = high[1] - low[1];
  const length = Math.hypot(du, dh);
  const u = low[0] - (du / length) * over;
  const y = base + low[1] - (dh / length) * over;
  // square to the slope, upwards
  const nu = du > 0 ? -dh / length : dh / length;
  const ny = Math.abs(du / length);
  const up = turn(axis, high[0] - u, base + high[1] - y, 0);
  /** From v0 to v1 along the ridge and from n0 to n1 off the face of the slope. */
  const strip = (material: MaterialName, [v0, v1]: Span, [n0, n1]: Span, shade = 1): void =>
    b.block(material, turn(axis, u + nu * n0, y + ny * n0, v0), turn(axis, 0, 0, v1 - v0), up, turn(axis, nu * (n1 - n0), ny * (n1 - n0), 0), shade);
  return { u, y, strip };
}

/** The main roof: sheets, ribs, edge boards, gutters, ridges and what holds them up, with the gables under them. */
function roof(kit: Kit, tie: number): void {
  const { b, full, plan } = kit;
  const { axis, width, back, front } = plan;
  const top = FLOOR + plan.height;
  const [lo, hi]: Span = axis === "z" ? [back, front] : [-width / 2, width / 2];
  const [first, last]: Span = axis === "z" ? [-width / 2, width / 2] : [back, front];
  const v0 = lo - 0.28;
  const v1 = hi + 0.28;
  const beam = (material: MaterialName, u: Span, y: Span, v: Span): void =>
    b.block(material, turn(axis, u[0], y[0], v[0]), turn(axis, u[1] - u[0], 0, 0), turn(axis, 0, y[1] - y[0], 0), turn(axis, 0, 0, v[1] - v[0]));

  for (const slope of plan.slopes) {
    const p = pitch(b, axis, top, slope);
    p.strip(plan.roof, [v0, v1], [0, 0.06]);
    const ribs = Math.round((v1 - v0) / (full ? 0.26 : 0.65));
    for (let i = 0; i <= ribs; i++) {
      const v = v0 + 0.08 + ((v1 - v0 - 0.2) * i) / ribs;
      p.strip(plan.roof, [v, v + 0.04], [0.06, 0.09], 0.8);
    }
    for (const v of [v0 - 0.02, v1 - 0.04]) p.strip(TRIM, [v, v + 0.06], [-0.03, 0.1]);
    if (slope.over > 0) beam(TRIM, [p.u - 0.035, p.u + 0.035], [p.y - 0.04, p.y + 0.03], [v0, v1]);
    if (full)
      for (let i = 0; i < 5; i++) {
        const v = v0 + 0.12 + ((v1 - v0 - 0.4) * i) / 4;
        p.strip(DARK_WOOD, [v, v + 0.08], [-0.09, 0]);
      }
  }

  beam(DARK_WOOD, [first + THICK, last - THICK], [top - 0.1, top], [tie - 0.05, tie + 0.05]);
  for (const [u, h] of plan.peaks) {
    beam(TRIM, [u - 0.1, u + 0.1], [top + h + 0.03, top + h + 0.12], [v0, v1]);
    beam(DARK_WOOD, [u - 0.05, u + 0.05], [top, top + h - 0.1], [tie - 0.05, tie + 0.05]);
    if (full) beam(DARK_WOOD, [u - 0.05, u + 0.05], [top + h - 0.16, top + h - 0.04], [lo + THICK, hi - THICK]);
  }
  if (plan.valley) {
    beam(TRIM, [-0.07, 0.07], [top + 0.03, top + 0.08], [v0, v1]);
    beam(DARK_WOOD, [-0.06, 0.06], [top - 0.16, top - 0.04], [lo + THICK, hi - THICK]);
  }

  // both faces of each gable, so that it is there from inside as well
  for (const outline of plan.gables)
    for (const [end, inwards, flip] of [[lo, THICK, axis === "z"], [hi, -THICK, axis === "x"]] as const)
      for (const [v, reverse] of [[end, flip], [end + inwards, !flip]] as const) {
        const points = outline.map(([u, h]) => turn(axis, u, top + h, v));
        for (let i = 1; i + 1 < points.length; i++) {
          const [p, q] = [points[i]!, points[i + 1]!];
          b.tri(plan.wall, points[0]!, reverse ? q : p, reverse ? p : q);
        }
      }

  for (const [u, h] of plan.vents)
    for (const [end, out] of [[lo, -1], [hi, 1]] as const) {
      beam(TRIM, [u - 0.16, u + 0.16], [top + h, top + h + 0.32], [end, end + out * 0.03]);
      beam(GLASS, [u - 0.11, u + 0.11], [top + h + 0.05, top + h + 0.27], [end, end + out * 0.045]);
    }

  if (plan.clerestory) {
    const { half, from, to } = plan.clerestory;
    for (const side of [-1, 1]) {
      const x = side * half;
      solid(b, plan.wall, [x - side * 0.1, top + from, back + 0.02], [x, top + to, front - 0.02]);
      for (let i = 0; i < 3; i++) {
        const z = back + ((front - back) * (i + 0.5)) / 3;
        solid(b, GLASS, [x, top + from + 0.14, z - 0.25], [x + side * 0.02, top + to - 0.1, z + 0.25]);
        solid(b, TRIM, [x, top + to - 0.1, z - 0.29], [x + side * 0.04, top + to - 0.06, z + 0.29]);
        solid(b, TRIM, [x, top + from + 0.1, z - 0.29], [x + side * 0.06, top + from + 0.14, z + 0.29]);
      }
    }
  }

  if (plan.chimney) {
    const { x, z, from, to } = plan.chimney;
    upright(b, STONE, x, z, 0.12, top + from, top + to);
    upright(b, DARK_WOOD, x, z, 0.16, top + to, top + to + 0.08);
  }
}

/** A striped sheet-metal lean-to against the front wall. */
function awning({ b, full, plan }: Kit, x: Span, slope: Slope, panels: number): void {
  const p = pitch(b, "x", FLOOR, slope);
  const wide = (x[1] - x[0]) / panels;
  for (let i = 0; i < panels; i++) p.strip(i % 2 ? TRIM : plan.roof, [x[0] + i * wide, x[0] + (i + 1) * wide], [0, 0.05]);
  if (full) for (let i = 0; i <= panels; i++) p.strip(METAL, [x[0] + i * wide - 0.012, x[0] + i * wide + 0.012], [0.05, 0.065]);
}

/** The porch awning; or, on the tall house, a balcony with a small awning over its door. */
function porchRoof(kit: Kit): void {
  const { b, full, plan } = kit;
  const { width, front, terrace } = plan;
  const half = width / 2;
  if (!plan.upper) {
    awning(kit, [-half - 0.08, half + 0.08], { low: [terrace - 0.1, 2.08], high: [front, 2.32], over: 0.2 }, 8);
    return;
  }
  const deck = FLOOR + 2.65;
  if (full) {
    const boards = Math.round((terrace - front) / 0.2);
    const step = (terrace - front) / boards;
    for (let i = 0; i < boards; i++) solid(b, WOOD, [-half, deck - 0.1, front + i * step + 0.006], [half, deck, front + (i + 1) * step - 0.006], i % 2 ? 0.88 : 1);
    for (let i = 0; i < 4; i++) {
      const x = -half + 0.08 + ((width - 0.16) * i) / 3;
      solid(b, DARK_WOOD, [x - 0.04, deck - 0.18, front], [x + 0.04, deck - 0.1, terrace]);
    }
  } else solid(b, WOOD, [-half, deck - 0.1, front], [half, deck, terrace]);

  const edge = half - 0.05;
  const line = terrace - 0.05;
  for (const [x, z] of [[-edge, front + 0.06], [edge, front + 0.06], [-edge, line], [0, line], [edge, line]] as const) upright(b, TRIM, x, z, 0.045, deck, deck + 0.95);
  rail(kit, deck, [-edge, front + 0.06], [-edge, line]);
  rail(kit, deck, [edge, front + 0.06], [edge, line]);
  rail(kit, deck, [-edge, line], [edge, line]);
  awning(kit, [-0.05, 1.25], { low: [front + 0.5, 4.62], high: [front, 4.8], over: 0.1 }, 4);
}

function pot({ b, full, plan }: Kit, x: number, y: number, z: number): void {
  upright(b, CLAY, x, z, 0.12, y, y + 0.24);
  upright(b, LEAF, x, z, 0.16, y + 0.24, y + 0.42);
  upright(b, plan.roof, x, z, 0.06, y + 0.42, y + 0.5);
  if (!full) return;
  upright(b, CLAY, x, z, 0.14, y + 0.21, y + 0.255);
  upright(b, LEAF, x - 0.07, z + 0.04, 0.08, y + 0.42, y + 0.56);
  upright(b, plan.roof, x - 0.07, z + 0.04, 0.04, y + 0.56, y + 0.62);
  upright(b, plan.roof, x + 0.11, z + 0.1, 0.04, y + 0.4, y + 0.47);
}

/** The bench, pots and lantern outside. */
function porchThings(kit: Kit): void {
  const { b, full, plan } = kit;
  const { width, front, terrace, door } = plan;
  /** The side of the door with more room. */
  const side = door > 0 ? -1 : 1;

  const x = side * (width / 2 - 0.36);
  solid(b, WOOD, [x - 0.2, FLOOR + 0.42, front + 0.4], [x + 0.2, FLOOR + 0.48, front + 1.15]);
  solid(b, plan.accent, [x + side * 0.17, FLOOR + 0.48, front + 0.4], [x + side * 0.22, FLOOR + 0.92, front + 1.15]);
  for (const z of [front + 0.46, front + 1.09]) solid(b, DARK_WOOD, [x - 0.18, FLOOR, z - 0.03], [x + 0.18, FLOOR + 0.42, z + 0.03]);
  if (full) solid(b, plan.roof, [x - 0.17, FLOOR + 0.48, front + 0.45], [x + 0.17, FLOOR + 0.54, front + 0.85]);

  for (const s of [-1, 1]) pot(kit, door + s * 0.7, FLOOR, front + 0.18);
  if (full) {
    for (const s of [-1, 1]) pot(kit, door + s * 0.8, 0, terrace + 0.3);
    pot(kit, -side * (width / 2 - 0.3), FLOOR, terrace - 0.35);
  }

  const [south] = facesOf(plan, FLOOR, plan.height);
  const s = width / 2 + door + side * 0.6;
  onFace(b, south, METAL, [s - 0.015, s + 0.015], [1.85, 1.88], [0, 0.14]);
  onFace(b, south, GLOW, [s - 0.05, s + 0.05], [1.65, 1.82], [0.08, 0.18]);
  onFace(b, south, METAL, [s - 0.06, s + 0.06], [1.82, 1.85], [0.07, 0.19]);
}

/** A table, two chairs, a cabinet and a hanging lamp; upstairs a ladder, a floor and a bed. */
function furnishings({ b, full, plan }: Kit, tx: number, tz: number): void {
  const { width, back, front } = plan;
  const half = width / 2;
  const rear = back + THICK;

  if (full) solid(b, plan.roof, [tx - 0.75, FLOOR, tz - 0.55], [tx + 0.75, FLOOR + 0.012, tz + 0.55]);
  solid(b, WOOD, [tx - 0.4, FLOOR + 0.72, tz - 0.32], [tx + 0.4, FLOOR + 0.78, tz + 0.32]);
  for (const dx of [-0.33, 0.33]) for (const dz of [-0.25, 0.25]) upright(b, DARK_WOOD, tx + dx, tz + dz, 0.03, FLOOR, FLOOR + 0.72);
  for (const side of [-1, 1]) {
    const x = tx + side * 0.58;
    upright(b, plan.accent, x, tz, 0.19, FLOOR + 0.42, FLOOR + 0.48);
    solid(b, plan.accent, [x + side * 0.14, FLOOR + 0.48, tz - 0.19], [x + side * 0.19, FLOOR + 0.95, tz + 0.19]);
    if (full) for (const dx of [-0.15, 0.15]) for (const dz of [-0.15, 0.15]) upright(b, DARK_WOOD, x + dx, tz + dz, 0.025, FLOOR, FLOOR + 0.42);
    else upright(b, DARK_WOOD, x, tz, 0.12, FLOOR, FLOOR + 0.42);
  }
  if (full) {
    upright(b, CLAY, tx, tz, 0.05, FLOOR + 0.78, FLOOR + 0.92);
    upright(b, plan.roof, tx, tz, 0.07, FLOOR + 0.92, FLOOR + 0.99);
    for (const side of [-1, 1]) upright(b, TRIM, tx + side * 0.24, tz + 0.1, 0.04, FLOOR + 0.78, FLOOR + 0.87);
  }

  solid(b, WOOD, [-0.45, FLOOR, rear], [0.45, FLOOR + 0.86, rear + 0.4]);
  solid(b, DARK_WOOD, [-0.48, FLOOR + 0.86, rear], [0.48, FLOOR + 0.9, rear + 0.42]);
  for (const side of [-1, 1]) {
    solid(b, plan.accent, [side * 0.01, FLOOR + 0.08, rear + 0.4], [side * 0.41, FLOOR + 0.8, rear + 0.42]);
    if (full) upright(b, METAL, side * 0.07, rear + 0.435, 0.018, FLOOR + 0.46, FLOOR + 0.5);
  }
  if (full) {
    solid(b, DARK_WOOD, [-0.4, FLOOR + 1.45, rear], [0.4, FLOOR + 1.49, rear + 0.22]);
    for (const x of [-0.25, 0, 0.25]) {
      upright(b, x ? TRIM : plan.roof, x, rear + 0.11, 0.07, FLOOR + 1.49, FLOOR + 1.67);
      upright(b, x ? plan.accent : TRIM, x, rear + 0.2, 0.06, FLOOR + 0.9, FLOOR + 1.02);
    }
  }

  // the cord hangs from the tie beam, or from the floor above
  const ceiling = plan.upper ? 2.55 : plan.height - 0.1;
  upright(b, DARK_WOOD, tx, tz, 0.012, FLOOR + 1.86, FLOOR + ceiling);
  upright(b, plan.accent, tx, tz, 0.18, FLOOR + 1.74, FLOOR + 1.86);
  upright(b, GLOW, tx, tz, 0.08, FLOOR + 1.66, FLOOR + 1.74);

  if (!plan.upper) return;
  const up = FLOOR + 2.65;
  const well = -half + THICK + 0.65;
  solid(b, WOOD, [well, up - 0.1, rear], [half - THICK, up, front - THICK]);
  solid(b, WOOD, [-half + THICK, up - 0.1, rear + 1], [well, up, front - THICK]);
  const foot = -half + THICK + 0.08;
  for (const x of [foot, foot + 0.39]) b.block(DARK_WOOD, [x, FLOOR, rear + 0.85], [0.06, 0, 0], [0, 2.65, -0.7], [0, 0, 0.08]);
  const rungs = full ? 9 : 5;
  for (let i = 1; i <= rungs; i++) {
    const t = i / (rungs + 1);
    const z = rear + 0.85 - 0.7 * t;
    solid(b, DARK_WOOD, [foot + 0.06, FLOOR + 2.65 * t - 0.02, z], [foot + 0.39, FLOOR + 2.65 * t + 0.02, z + 0.08]);
  }
  solid(b, DARK_WOOD, [0.3, up, rear + 0.05], [half - THICK - 0.05, up + 0.24, rear + 0.8]);
  solid(b, plan.accent, [0.33, up + 0.24, rear + 0.08], [half - THICK - 0.08, up + 0.4, rear + 0.77]);
  if (full) solid(b, TRIM, [half - THICK - 0.42, up + 0.4, rear + 0.18], [half - THICK - 0.13, up + 0.48, rear + 0.68]);
}

/** Move a mesh so that the middle of its plan is at x = 0, z = 0. */
function centred(mesh: Mesh): Mesh {
  const { min, max } = boundsOf(mesh);
  const shift = [-(min[0] + max[0]) / 2, 0, -(min[2] + max[2]) / 2] as const;
  for (const group of mesh.groups) {
    // a repeated part is moved by where its copies go, not by its own corners
    const { copies, positions } = group;
    if (copies) for (let i = 0; i < copies.length; i++) copies[i] = copies[i]! + (i % 13 >= 9 && i % 13 < 12 ? shift[(i % 13) - 9]! : 0);
    else for (let i = 0; i < positions.length; i++) positions[i] = positions[i]! + shift[i % 3]!;
  }
  return mesh;
}

/**
 * One whole house of the Sunken Village, walls, rooms, roof and underside, with its terrace and steps.
 * In metres, y up, the foot of the foundation at 0, centred on x and z, the door and steps towards +z.
 * The same pure mesh serves the 3D view and the drawings: equal arguments give equal meshes.
 *
 * | style | house | width × depth × height (m) |
 * | --- | --- | --- |
 * | 0 | marigold cottage, one front gable | 4.41 × 4.96 × 4.45 |
 * | 1 | lagoon long house, side gables and a stove pipe | 5.40 × 4.96 × 4.46 |
 * | 2 | tall coral house, two storeys and a balcony | 3.77 × 4.76 × 7.00 |
 * | 3 | lime saltbox, high front and long back roof | 4.80 × 5.12 × 4.86 |
 * | 4 | tangerine lantern house, clerestory roof | 5.13 × 5.06 × 4.80 |
 * | 5 | blossom twins, two front gables | 5.16 × 4.86 × 4.15 |
 *
 * Width and depth take in roofs and stairs. Parts are repeated boxes, one group for each material; `flatten` the mesh for a program that does not repeat parts.
 *
 * @param style - Which house: a whole number from 0 to 5.
 * @param detail - `full` for a close look; `light`, under 3,000 triangles when flattened, for a line-up.
 * @returns A new mesh.
 * @throws RangeError if there is no house of that style.
 * @example
 * ```ts
 * import { boundsOf, flatten, triangleCount } from "@johnmorrisdotca/tatemono-towers";
 * import { villageHouse } from "@johnmorrisdotca/tatemono-towers/places/village";
 *
 * const street = [0, 1, 2, 3, 4, 5].map((style) => villageHouse(style, "light"));
 * console.log(triangleCount(flatten(street[0]!)));
 * console.log(boundsOf(villageHouse(2)));
 * ```
 */
export function villageHouse(style: number, detail: Detail = "full"): Mesh {
  const plan = PLANS[style];
  if (!plan) throw new RangeError(`villageHouse: style must be a whole number from 0 to ${PLANS.length - 1}, not ${style}`);
  const kit: Kit = { b: new Builder(), full: detail === "full", plan };
  const tableX = plan.door > 0 ? -0.55 : 0.55;
  const tableZ = plan.back + THICK + 1;

  foundation(kit);
  walls(kit);
  terraceWorks(kit);
  porchRoof(kit);
  porchThings(kit);
  furnishings(kit, tableX, tableZ);
  roof(kit, plan.axis === "z" ? tableZ : tableX);
  return centred(kit.b.done());
}

export { villageBoat } from "./boat.ts";
