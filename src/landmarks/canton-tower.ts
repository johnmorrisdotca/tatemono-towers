// Canton Tower: twenty-four straight leaning columns between two ovals turned against each other, sloping rings and one brace to a cell, a concrete core with
// stacks of floors hung inside the steel, the cabins round the roof and the mast. The geometry is traced from the engineers' paper, the rest from
// photographs (NOTICE.md).
import { Builder, type Mesh } from "../mesh.ts";
import { curtainWall, roundLattice } from "../parts/facade.ts";
import type { Plan, Point } from "../parts/plan.ts";
import type { Detail, Landmark } from "../types.ts";
import { add, scale, sub, unit, type Vec3 } from "../vec.ts";

const [COLUMNS, FOOT, TOP] = [24, -10, 454];
/** The twist of a column from foot to head, and how far the upper oval is turned against the lower, in radians. */
const [SWEEP, TURN] = [(130 * Math.PI) / 180, (-45 * Math.PI) / 180];
/** The rings slope fifteen and a half degrees, rising towards one side. */
const SLOPE = Math.tan((15.5 * Math.PI) / 180);
const RINGS = 46;
/** Where the floors of the mast, the core and the roof deck stand. */
const [DECK, CORE_Z] = [449, -4];

/** Which side of the ovals stands to the front: the one that shows the waist as the photographs do. */
const FACING = Math.PI / 4;
const faced = (x: number, y: number, z: number): Vec3 => [x * Math.cos(FACING) + z * Math.sin(FACING), y, z * Math.cos(FACING) - x * Math.sin(FACING)];

/** The ends of a column: on the oval 80 by 60 m under the ground, and on the oval 54 by 40.5 m at the head. */
function ends(i: number): [Vec3, Vec3] {
  const a = (i / COLUMNS) * Math.PI * 2;
  const b = a + SWEEP - TURN;
  const [u, v] = [27 * Math.cos(b), 20.25 * Math.sin(b)];
  return [faced(40 * Math.cos(a), FOOT, 30 * Math.sin(a)), faced(u * Math.cos(TURN) - v * Math.sin(TURN), TOP, u * Math.sin(TURN) + v * Math.cos(TURN))];
}

/** The point of column `i` at a height; `i` need not be a whole number, and then it lies on the oval between two columns. */
function column(i: number, y: number): Vec3 {
  const [low, high] = ends(i);
  const t = (y - FOOT) / (TOP - FOOT);
  return [low[0] + (high[0] - low[0]) * t, y, low[2] + (high[2] - low[2]) * t];
}

/** The height of the middle of ring `k`, the bays closing up as they go. */
const ringHeight = (k: number): number => -8 + 463 * (1.14 * (k / (RINGS - 1)) - 0.14 * (k / (RINGS - 1)) ** 2);

/** Where ring `k` crosses column `i`. */
function joint(i: number, k: number): Vec3 {
  const [low, high] = ends(i);
  const t = (ringHeight(k) - FOOT + SLOPE * low[0]) / (TOP - FOOT - SLOPE * (high[0] - low[0]));
  return [low[0] + (high[0] - low[0]) * t, FOOT + (TOP - FOOT) * t, low[2] + (high[2] - low[2]) * t];
}

/** The part of a member above the foot: it starts a metre up, inside the ring of concrete. */
function clipped(a: Vec3, b: Vec3): [Vec3, Vec3] | undefined {
  if (a[1] < 1 && b[1] < 1) return undefined;
  const cut = (low: Vec3, high: Vec3): Vec3 => add(low, scale(sub(high, low), (1 - low[1]) / (high[1] - low[1])));
  return [a[1] < 1 ? cut(a, b) : a, b[1] < 1 ? cut(b, a) : b];
}

const oval = (y: number, share: number, sides: number): Plan =>
  Array.from({ length: sides }, (_, j): Point => {
    const [x, , z] = column((j / sides) * COLUMNS, y);
    return [x * share, z * share];
  });

/** A stack of floors: a drum of glass following the steel, with a roof and a dark underside. */
function floors(out: Builder, from: number, to: number, detail: Detail): void {
  const full = detail === "full";
  const sides = full ? 36 : 12;
  const [low, high] = [oval(from, 0.78, sides), oval(to, 0.78, sides)];
  curtainWall(out, {
    plan: low,
    top: high,
    from,
    to,
    floor: 5,
    bay: 3,
    glass: "glassPale",
    mullion: { material: "cladding", width: 0.16, depth: 0.18 },
    band: { material: "cladding", height: 1.5, depth: 0.45 },
    far: { glass: "farSage", line: "farSageLine", rows: 10, share: 0.35 },
    seed: Math.round(from),
    detail,
  });
  const lid = (plan: Plan, y: number, up: boolean, material: "cladding" | "louvre"): void => {
    plan.forEach(([x, z], j) => {
      const [nx, nz] = plan[(j + 1) % plan.length]!;
      const [a, b, c]: [Vec3, Vec3, Vec3] = [[x, y, z], [nx, y, nz], [0, y, CORE_Z]];
      // the oval goes round from x towards z, which seen from above is clockwise
      if (up) out.tri(material, a, c, b);
      else out.tri(material, a, b, c);
    });
  };
  lid(high, to, true, "cladding");
  lid(low, from, false, "louvre");
}

function frame(out: Builder, detail: Detail): void {
  const full = detail === "full";
  const step = full ? 1 : 3;
  const member = (a: Vec3, b: Vec3, width: number): void => {
    const piece = clipped(a, b);
    if (!piece) return;
    if (full) out.tube("white", piece[0], piece[1], width);
    // far off a member is a flat bar of three faces, facing out
    else out.rib("white", piece[0], piece[1], width, width, [a[0] + b[0], 0, a[2] + b[2]]);
  };
  const last = RINGS - 1;
  const rings = Array.from({ length: Math.floor(last / step) + 1 }, (_, n) => n * step);
  for (let i = 0; i < COLUMNS; i++) {
    // each column in lengths, thinner as it goes up, its head on the top ring
    const head = joint(i, last);
    const parts = full ? 10 : 4;
    for (let p = 0; p < parts; p++) {
      const at = (q: number): Vec3 => column(i, (head[1] * q) / parts);
      member(at(p), at(p + 1), 2 - (0.9 * (p + 0.5)) / parts + (full ? 0 : 0.2));
    }
    rings.forEach((k, n) => {
      const here = joint(i, k);
      member(here, joint(i + 1, k), full ? 0.65 : 0.9);
      // the brace leans against the columns
      if (n + 1 < rings.length) member(here, joint(i - 1 + COLUMNS, rings[n + 1]!), full ? 0.65 : 0.9);
      if (full && here[1] > 2) {
        const [low, high] = ends(i);
        const along = unit(sub(high, low));
        out.tube("cladding", sub(here, scale(along, 0.6)), add(here, scale(along, 0.6)), 2.3 - (0.9 * here[1]) / TOP);
      }
    });
  }
}

function core(out: Builder, detail: Detail): void {
  const full = detail === "full";
  const sides = full ? 40 : 10;
  const at = (j: number, y: number, grow = 0): Vec3 => {
    const a = (j / sides) * Math.PI * 2;
    return [(7 + grow) * Math.cos(a), y, CORE_Z + (8.5 + grow) * Math.sin(a)];
  };
  for (let j = 0; j < sides; j++) out.quad("shaft", at(j + 1, 0), at(j, 0), at(j, DECK), at(j + 1, DECK));
  if (!full) return;
  // the small windows of the stairs and lifts, one above another
  for (const j of [3, 7, 13, 17, 23, 33])
    for (let y = 6; y < DECK - 4; y += 5.2) out.quad("glassDeck", at(j + 0.7, y, 0.05), at(j + 0.3, y, 0.05), at(j + 0.3, y + 1.6, 0.05), at(j + 0.7, y + 1.6, 0.05));
  // the four levels where girders tie the core to the steel, with no floor
  for (const y of [204, 230, 272, 303])
    for (let i = 0; i < COLUMNS; i += 2) {
      const foot = at((i / COLUMNS) * sides, y);
      const far = column(i, y);
      out.stick("cladding", foot, far, 0.7, 1.4);
      out.stick("cladding", far, column(i + 2, y), 0.6);
    }
}

/** The roof deck inside the top ring, the track round it and its sixteen cabins. */
function roof(out: Builder, detail: Detail): void {
  const full = detail === "full";
  const last = RINGS - 1;
  const rim = (i: number): Vec3 => add(joint(i % COLUMNS, last), [0, 1, 0]);
  for (let i = 0; i < COLUMNS; i++) {
    const [a, b] = [rim(i), rim(i + 1)];
    out.stick(full ? "cladding" : "white", a, b, full ? 1.4 : 1.8);
  }
  const cabins = 16;
  for (let n = 0; n < cabins; n++) {
    const u = (n / cabins) * COLUMNS;
    const [a, b] = [rim(Math.floor(u)), rim(Math.floor(u) + 1)];
    const [x, y, z] = add(a, scale(sub(b, a), u - Math.floor(u)));
    out.turned("roof", [[0.5, y + 0.5], [1.6, y + 1.2], [1.7, y + 2.6], [1.1, y + 3.6], [0.1, y + 4]], x, z, full ? 12 : 4);
    if (full) out.turned("glassDeck", [[1.72, y + 1.5], [1.76, y + 2.5]], x, z, 12);
  }
}

/** The mast: a tapering stem, the highest deck, a lattice, and the red and white pole. */
function mast(out: Builder, detail: Detail): void {
  const full = detail === "full";
  const [sides, x, z] = [full ? 32 : 8, 0, CORE_Z];
  const round = (material: "white" | "cladding" | "louvre" | "red" | "roof" | "shaft", profile: readonly (readonly [number, number])[], segs = sides): void => out.turned(material, profile, x, z, segs);
  round("louvre", [[6, DECK], [4.6, 481]]);
  if (full)
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      out.tube("cladding", [x + 7 * Math.sin(a), DECK, z + 7 * Math.cos(a)], [x + 4.9 * Math.sin(a), 481, z + 4.9 * Math.cos(a)], 0.7);
    }
  // the deck at 488 m
  round("cladding", [[4.6, 480], [10.5, 484], [11, 485]]);
  round(full ? "roof" : "louvre", [[11, 485], [11, 488]]);
  round("cladding", [[11, 488], [11.2, 489.2], [9, 489.8], [5.5, 490.5]]);
  if (full) {
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const at = (r: number, y: number): Vec3 => [x + r * Math.sin(a), y, z + r * Math.cos(a)];
      out.rib("cladding", at(11.02, 485), at(11.02, 488), 0.18, 0.18, at(1, 0));
      out.stick("cladding", at(10.8, 489.2), at(10.8, 490.6), 0.1);
    }
  }
  const radius = (y: number): number => (y < 531 ? 6.4 - ((y - 490) / 41) * 1.6 : 2.6);
  const levels = full ? [490, 495, 500, 505, 510, 515, 520, 525, 531] : [490, 510, 531];
  roundLattice(out, "cladding", { radius, levels, posts: full ? 8 : 4, thick: () => (full ? 0.55 : 1.4), x, z, diagonals: full, rings: true });
  round("louvre", [[2.6, 490], [2.2, 531]], full ? 12 : 4);
  if (full)
    for (const y of [501, 516, 531]) {
      round("cladding", [[radius(y - 0.1) - 0.5, y], [radius(y - 0.1) + 1, y + 0.2], [radius(y - 0.1) + 1, y + 0.6], [1, y + 0.8]]);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const r = radius(y - 0.1);
        out.stick("white", [x + r * Math.sin(a), y + 1, z + r * Math.cos(a)], [x + (r + 2) * Math.sin(a), y + 1, z + (r + 2) * Math.cos(a)], 0.18);
      }
    }
  round("cladding", [[3, 531], [2.6, 532], [2.6, 537], [1.9, 538]]);
  // the striped pole
  for (let n = 0; n < 11; n++) {
    const y = 538 + n * 6;
    const r = 1.9 - n * 0.13;
    round(n % 2 ? "white" : "red", [[r, y], [n === 10 ? 0.05 : r - 0.13, y + 6]], full ? 16 : 6);
  }
  for (const [y, r] of [
    [568, 2.6],
    [585, 2.2],
    [596, 1.8],
  ] as const) {
    round("roof", [[0.6, y - 0.6], [r, y], [r, y + 0.8], [0.5, y + 1.2]], full ? 16 : 6);
    for (let i = 0; full && i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      out.stick("white", [x, y + 0.4, z], [x + (r + 1.6) * Math.sin(a), y + 0.4, z + (r + 1.6) * Math.cos(a)], 0.14);
    }
  }
}

function build(detail: Detail): Mesh {
  const full = detail === "full";
  const out = new Builder();
  // the foot: a low ring of concrete the columns come out of, and the entrance floors behind them
  const [outer, inner] = [oval(0, 1.06, full ? 48 : 12), oval(0, 0.94, full ? 48 : 12)];
  outer.forEach(([x, z], j) => {
    const k = (j + 1) % outer.length;
    const [ox, oz] = outer[k]!;
    const [ix, iz] = inner[j]!;
    const [nx, nz] = inner[k]!;
    out.quad("concrete", [ox, 0, oz], [x, 0, z], [x, 2, z], [ox, 2, oz]);
    out.quad("concrete", [ox, 2, oz], [x, 2, z], [ix, 2, iz], [nx, 2, nz]);
  });
  frame(out, detail);
  core(out, detail);
  for (const [from, to] of [
    [0, 32],
    [84, 118],
    [147, 169],
    [334, 355],
    [376, DECK],
  ] as const)
    floors(out, from, to, detail);
  // the walk in the open at 170 m
  if (full) {
    const walk = oval(170, 0.86, 48);
    walk.forEach(([x, z], j) => {
      const [nx, nz] = walk[(j + 1) % walk.length]!;
      out.stick("cladding", [x, 170, z], [nx, 170, nz], 1.6, 0.4);
      out.stick("cladding", [x, 171.3, z], [nx, 171.3, nz], 0.1);
      out.stick("cladding", [x, 170, z], [x, 171.3, z], 0.1);
    });
  }
  roof(out, detail);
  mast(out, detail);
  return out.done();
}

export const cantonTower: Landmark = {
  id: "canton-tower",
  name: { en: "Canton Tower", ja: "広州塔" },
  place: { en: "Guangzhou, China", ja: "中国・広州" },
  year: 2010,
  height: 604,
  heights: { architectural: 604, floor: 448.8 },
  heightSource: { en: "CTBUH: 604 m to the tip, highest floor 448.8 m", ja: "高層ビル・都市居住協議会（CTBUH）：先端まで604m、最上階448.8m" },
  at: { lon: 113.3192, lat: 23.1090 },
  turn: 270,
  shape: {
    licence: { en: "Made for this package (MIT), traced from the engineers' paper and photographs", ja: "技術者の論文と写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: { en: "Traced from the structural paper by Xia and others and photographs by Nissangeniss (CC BY-SA 4.0), S5A-0043 (CC BY 4.0) and xiquinhosilva (CC BY 2.0), Wikimedia Commons; no image is included", ja: "Xiaらの構造に関する論文をもとに、Nissangeniss（CC BY-SA 4.0）、S5A-0043（CC BY 4.0）、xiquinhosilva（CC BY 2.0）の写真（ウィキメディア・コモンズ）をなぞって作成。画像は含まれません" },
    basedOn: { en: "The published ovals, twist, columns, sloping rings and core; floor stacks, roof and mast from photographs, scaled to the published heights", ja: "楕円、ねじれ、柱、傾いた輪、中央の塔は公表されている形を使い、階の重なり、屋上、アンテナは写真から取って、公表されている高さに合わせています" },
  },
  tags: ["tower", "lattice", "asia"],
  status: "real",
  setting: { surroundings: "waterfront", light: "lattice", lamp: "#ff59b4" },
  build,
};
