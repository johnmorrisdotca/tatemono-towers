// Lotte World Tower: a tall pointed tower on a rounded square standing corner on, two opposite corners parted by a slot that widens as it climbs, glass
// ribbed with white uprights, louvred plant floors, and the open lattice crown that ends in two tips. Traced from photographs (NOTICE.md).
import { Builder, type Mesh } from "../mesh.ts";
import { striped } from "../parts/facade.ts";
import type { Point } from "../parts/plan.ts";
import type { Detail, Landmark } from "../types.ts";
import { hash, type Vec3 } from "../vec.ts";

/** Where the glass ends and the open crown begins, and where the two tips of the crown end. */
const [LANTERN, TOP] = [505, 554.5];
const [LOBBY, FLOOR] = [24, 4.35];
/** How much the faces swell between one corner and the next. */
const SWELL = 1.22;

/** Half the width going up, across to the two rounded corners and through to the two parted ones. */
const ACROSS: readonly Point[] = [[0, 46], [100, 45.8], [200, 43.2], [290, 37.6], [360, 32], [430, 25], [475, 20.7], [505, 18], [530, 16.2], [555, 14.6]];
const THROUGH: readonly Point[] = [[0, 46.5], [100, 46], [200, 43], [290, 37.5], [375, 29.5], [430, 23.5], [465, 18.8], [508, 14], [530, 11.3], [555, 8.5]];
/** The plant floors that show as patches of louvres. */
const PLANT = [104, 188, 266, 318, 360, 432];

function read(table: readonly Point[], y: number): number {
  let i = 0;
  while (i + 2 < table.length && y > table[i + 1]![0]) i++;
  const [[y0, a], [y1, b]] = [table[i]!, table[i + 1]!];
  return a + ((b - a) * (y - y0)) / (y1 - y0);
}

/** Half the width of the slot. */
const slot = (y: number): number => 0.5 + (4.5 * y) / TOP;

/** A place on one quarter of the plan: from the parted corner (u = 0) to the rounded one (u = 1). */
function quarter(y: number, u: number): Point {
  const v = Math.max(0, 1 - u);
  const r = (u ** SWELL + v ** SWELL) ** (-1 / SWELL);
  return [read(ACROSS, y) * u * r, read(THROUGH, y) * v * r];
}

/** Where the quarter leaves the slot. */
function edge(y: number): number {
  let u = slot(y) / read(ACROSS, y);
  for (let i = 0; i < 3; i++) u *= slot(y) / quarter(y, u)[0];
  return u;
}

/** One half of the tower at a height, from one side of the slot round to the other: `half` 1 is the right half, -1 the left. */
function outline(y: number, half: number, parts: number): Point[] {
  const from = edge(y);
  const points = Array.from({ length: parts + 1 }, (_, k) => quarter(y, from + ((1 - from) * k) / parts));
  const back = points.slice(0, -1).reverse().map(([x, z]): Point => [x, -z]);
  return [...points, ...back].map(([x, z]): Point => [half * x, half * z]);
}

/** Which way the wall faces between two neighbouring places. */
const facing = (a: Point, b: Point): Vec3 => {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(a[1] - b[1]) / long, 0, (b[0] - a[0]) / long];
};

const up = ([x, z]: Point, y: number): Vec3 => [x, y, z];

function levels(): number[] {
  const out = [0, 6, 12, 18, LOBBY];
  const floors = Math.round((LANTERN - LOBBY) / FLOOR);
  for (let f = 1; f <= floors; f++) out.push(LOBBY + ((LANTERN - LOBBY) * f) / floors);
  return out;
}

/** The glass with its floor lines and uprights. */
function skin(out: Builder): void {
  const PARTS = 30;
  const heights = levels();
  for (const half of [1, -1]) {
    const rows = heights.map((y) => outline(y, half, PARTS));
    for (let f = 0; f + 1 < heights.length; f++) {
      const [y0, y1] = [heights[f]!, heights[f + 1]!];
      const plant = PLANT.some((y) => y0 >= y - 2 && y0 < y + 6);
      for (let k = 0; k < PARTS * 2; k++) {
        const [a, b, c, d] = [rows[f]![k]!, rows[f]![k + 1]!, rows[f + 1]![k + 1]!, rows[f + 1]![k]!];
        // the plant shows in a patch on each side of the slot, not all the way round
        const from = k < PARTS ? k : PARTS * 2 - 1 - k;
        const louvred = plant && from >= 7 && from < 15;
        out.quad("glassPearl", up(a, y0), up(b, y0), up(c, y1), up(d, y1), (louvred ? 0.9 : 0.99) + 0.02 * hash(31 + half, k, f));
        // the line of the floor, a narrow band just proud of the glass
        const way = facing(a, b);
        const proud = ([x, z]: Point, y: number): Vec3 => [x + way[0] * 0.08, y, z + way[2] * 0.08];
        out.quad("white", proud(a, y0), proud(b, y0), proud(b, y0 + 0.16), proud(a, y0 + 0.16));
        // the louvres of a plant floor: thin slats in the wall's own colour
        if (louvred)
          for (let s = 1; s < 4; s++) {
            const sill = y0 + ((y1 - y0) * s) / 4;
            out.quad("cladding", proud(a, sill), proud(b, sill), proud(b, sill + 0.3), proud(a, sill + 0.3));
          }
      }
    }
    // the uprights, in lengths of five floors so that they follow the curve
    for (let k = 0; k <= PARTS * 2; k++)
      for (let f = 0; f + 1 < heights.length; f += 5) {
        const g = Math.min(heights.length - 1, f + 5);
        const way = facing(rows[f]![Math.max(0, k - 1)]!, rows[f]![Math.min(PARTS * 2, k + 1)]!);
        const bold = k === 0 || k === PARTS * 2 || k % 5 === 0;
        out.rib("white", up(rows[f]![k]!, heights[f]!), up(rows[g]![k]!, heights[g]!), bold ? 0.42 : 0.16, bold ? 0.6 : 0.3, way);
      }
    // the braces that show through below the crown
    for (let j = 0; j < 4; j++)
      for (const [from, to] of [
        [8, 22],
        [52, 38],
      ] as const) {
        const [y0, y1] = [420 + j * 14, 455 + j * 14];
        for (let i = 0; i < 4; i++) {
          const at = (t: number): Vec3 => {
            const y = y0 + (y1 - y0) * t;
            return up(outline(y, half, PARTS)[Math.round(from + (to - from) * t)]!, y);
          };
          const way = facing(rows[0]![from]!, rows[0]![from + 1]!);
          if (y0 + (y1 - y0) * ((i + 1) / 4) <= LANTERN) out.rib("white", at(i / 4), at((i + 1) / 4), 0.4, 0.45, way);
        }
      }
  }
}

/** The slot: its two walls and its floor up to the crown. Above, the two halves stand apart. */
function cleft(out: Builder, detail: Detail): void {
  const full = detail === "full";
  const glass = full ? "glassSmoke" : "farSlate";
  const step = full ? FLOOR * 2 : 101;
  for (const way of [1, -1]) {
    const at = (y: number, x: number, deep: number): Vec3 => {
      const [, z] = quarter(y, edge(y));
      return [way * x, y, way * (z - deep * Math.min(6.5, slot(y) * 1.4))];
    };
    for (let y = 0; y < LANTERN - 0.1; y += step) {
      const [a, b] = [y, Math.min(LANTERN, y + step)];
      // the floor of the slot, and its walls looking in at each other
      out.quad(glass, at(a, -slot(a), 1), at(a, slot(a), 1), at(b, slot(b), 1), at(b, -slot(b), 1));
      for (const side of [1, -1]) {
        const wall = [at(a, side * slot(a), 0), at(a, side * slot(a), 1), at(b, side * slot(b), 1), at(b, side * slot(b), 0)] as const;
        if (side < 0) out.quad(glass, ...wall);
        else out.quad(glass, wall[1], wall[0], wall[3], wall[2]);
      }
      if (!full) continue;
      if (a > 0) out.stick("aluminium", at(a, -slot(a), 1), at(a, slot(a), 1), 0.3);
      for (const side of [1, -1]) out.stick("white", at(a, side * slot(a), 0), at(b, side * slot(b), 0), 0.5);
    }
  }
}

/** The open crown: each half a cage of white steel, with posts, rings, braces and the louvres behind them. */
function crown(out: Builder, detail: Detail): void {
  const full = detail === "full";
  const PARTS = full ? 12 : 3;
  const rings = full ? 12 : 3;
  const heights = Array.from({ length: rings + 1 }, (_, i) => LANTERN + ((TOP - LANTERN) * i) / rings);
  for (const half of [1, -1]) {
    // the cage is closed along the slot as well
    const rows = heights.map((y) => {
      const open = outline(y, half, PARTS);
      return [...open, open[0]!];
    });
    const around = rows[0]!.length - 1;
    for (let k = 0; k < around; k++) {
      const way = facing(rows[0]![k]!, rows[0]![k + 1]!);
      for (let i = 0; i < rings; i++) {
        const [a, c, d] = [up(rows[i]![k]!, heights[i]!), up(rows[i + 1]![k + 1]!, heights[i + 1]!), up(rows[i + 1]![k]!, heights[i + 1]!)];
        if (!full) {
          out.rib("white", a, d, 0.9, 0.4, way);
          out.rib("white", d, c, 0.9, 0.4, way);
          continue;
        }
        out.stick("white", a, d, k % 3 === 0 ? 0.7 : 0.3);
        out.stick("white", d, c, i % 3 === 2 ? 0.8 : 0.35);
        if (i % 3 === 0 && k % 3 === 0 && k + 3 <= around) out.stick("white", a, up(rows[Math.min(rings, i + 3)]![k + 3]!, heights[Math.min(rings, i + 3)]!), 0.45);
        // thin blades across the lower part, which read as a grey veil
        if (i < 6) out.rib("aluminium", up(rows[i]![k]!, heights[i]! + 2), up(rows[i]![k + 1]!, heights[i]! + 2), 0.5, 0.2, way);
      }
    }
    // the lights on each tip
    for (const k of [0, around - 1]) out.stick("aluminium", up(rows[rings]![k]!, TOP), up(rows[rings]![k]!, TOP + 1.2), 0.5);
    // the deck the crown stands on
    const deck = outline(LANTERN, half, PARTS);
    const middle: Vec3 = [half * read(ACROSS, LANTERN) * 0.4, LANTERN, 0];
    for (const [k, p] of deck.entries()) out.tri("roof", middle, up(p, LANTERN), up(deck[(k + 1) % deck.length]!, LANTERN));
  }
}

/** The tall columns round the foot and the canopy over the way in. */
function foot(out: Builder): void {
  for (const half of [1, -1]) {
    const row = outline(0, half, 30);
    for (let k = 3; k < 60; k += 6) {
      const way = facing(row[k - 1]!, row[k + 1]!);
      const [x, z] = row[k]!;
      out.stick("white", [x + way[0] * 1.4, 0, z + way[2] * 1.4], [x + way[0] * 1.4, LOBBY, z + way[2] * 1.4], 1.4);
    }
    const top = outline(LOBBY, half, 30);
    for (let k = 0; k < 60; k++) out.stick("white", up(top[k]!, LOBBY), up(top[k + 1]!, LOBBY), 1.1, 1.8);
  }
  const front = quarter(12, edge(12))[1];
  out.box("glassPearl", [-16, 11.2, front - 6], [16, 12, front + 9]);
  for (const x of [-15, -5, 5, 15]) out.stick("white", [x, 0, front + 8], [x, 11.2, front + 8], 0.7);
}

/** The whole tower as flat stripes, for seeing from far off. */
function far(out: Builder): void {
  const stops = [0, 84, 168, 252, 320, 390, 450, LANTERN];
  for (const half of [1, -1])
    for (let i = 0; i + 1 < stops.length; i++) {
      const [y0, y1] = [stops[i]!, stops[i + 1]!];
      const [low, high] = [outline(y0, half, 4), outline(y1, half, 4)];
      for (let k = 0; k < 8; k++)
        striped(out, [up(low[k]!, y0), up(low[k + 1]!, y0), up(high[k + 1]!, y1), up(high[k]!, y1)], { glass: "farPearl", line: "farPearlLine", share: 0.2 }, Math.round((y1 - y0) / 21), 0);
      for (const k of [0, 4, 8]) out.rib("white", up(low[k]!, y0), up(high[k]!, y1), k === 4 ? 0.5 : 0.9, 0.5, facing(low[Math.max(0, k - 1)]!, low[Math.min(8, k + 1)]!));
    }
}

function build(detail: Detail): Mesh {
  const full = detail === "full";
  const out = new Builder();
  if (full) {
    skin(out);
    foot(out);
  } else far(out);
  cleft(out, detail);
  crown(out, detail);
  return out.done();
}

export const lotteWorldTower: Landmark = {
  id: "lotte-world-tower",
  name: { en: "Lotte World Tower", ja: "ロッテワールドタワー" },
  place: { en: "Seoul, South Korea", ja: "韓国・ソウル" },
  year: 2017,
  height: 555.7,
  heights: { architectural: 554.5, floor: 497.6 },
  heightSource: { en: "CTBUH, the council that keeps tall-building records: 555.7 m to the tip, architectural height 554.5 m, highest floor 497.6 m", ja: "高層ビル・都市居住協議会（CTBUH）：先端まで555.7m、建築上の高さ554.5m、最上階497.6m" },
  at: { lon: 127.1027, lat: 37.5125 },
  turn: 292,
  shape: {
    licence: { en: "Made for this package (MIT), traced from photographs", ja: "写真をなぞって、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by mauveine.kim (CC0) and kallerna (CC BY-SA 4.0), Wikimedia Commons; no image is included",
      ja: "mauveine.kim（CC0）とkallerna（CC BY-SA 4.0）の写真（ウィキメディア・コモンズ）をなぞって作成。画像は含まれません",
    },
    basedOn: {
      en: "The 70 m square plan and its parted corners as published, outline, plant floors and crown from photographs, scaled to the published heights",
      ja: "70m四方の平面と切り欠いた角は公表されている形を使い、輪郭、設備階、最上部は写真から取り、公表されている高さに合わせています",
    },
  },
  tags: ["skyscraper", "glass", "asia"],
  status: "real",
  setting: { surroundings: "waterfront", light: "crown", lamp: "#dfe8ff" },
  build,
};
