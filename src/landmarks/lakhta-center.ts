// Lakhta Center: a needle of dark green-blue glass on five square petals about a round core. Each petal turns on its own axis, a quarter turn over the
// height, while the corners of the plan go only about a tenth of the way round the tower; the steel lines follow the corners. Over the last floor, a spire
// of the same glass barred with thin steel rungs. The plan is traced from the engineers' paper and photographs (NOTICE.md).
import { Builder, type Mesh } from "../mesh.ts";
import type { MaterialName } from "../materials.ts";
import type { Detail, Landmark } from "../types.ts";
import { hash, type Vec3 } from "../vec.ts";

const TOP = 462;
/** Where the floors end, one floor, and how far the corners of the plan have gone round the tower by the top, in radians. */
const [GLASS, FLOOR, TURN] = [390, 4.2, (35 * Math.PI) / 180];

/** How far the outermost corners stand from the middle, going up. */
const REACH: readonly (readonly [number, number])[] = [
  [0, 32.2],
  [64, 34],
  [130, 33.4],
  [166, 32.3],
  [203, 30.3],
  [239, 27.7],
  [276, 25.3],
  [313, 22.5],
  [349, 18.5],
  [375, 16.4],
  [401, 12.5],
  [422, 8.7],
  [437, 5.9],
  [452, 2.8],
  [TOP, 0.4],
];

const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));

/** One fifth of the plan at a height: the inner corner of a slot, the petal's two outer corners, and the next slot's inner corner, each as a bearing from the
 * first petal corner in degrees and a share of the reach. Read off the combined plans of floors 19, 39 and 59 and carried on to the foot and the top: as
 * the petal turns, one of its corners draws in and the other stands out. */
function fifth(y: number): readonly (readonly [number, number])[] {
  const floor = y / FLOOR;
  const lead = clamp(0.816 + 0.0055 * (floor - 19), 0.79, 1.18);
  // the farther of the two corners stands at the full reach, the change from one to the other rounded off
  const tip = 2 / (1 + lead + Math.hypot(lead - 1, 0.12));
  const side = lead * tip;
  const inner = Math.min(0.75, side - 0.04);
  const step = -36 - clamp(0.6 + 0.19 * (floor - 19), 0.6, 8);
  return [
    [step, inner],
    [-36, side],
    [0, tip],
    [72 + step, inner],
  ];
}

function reach(y: number): number {
  let i = 0;
  while (i + 2 < REACH.length && y > REACH[i + 1]![0]) i++;
  const [[y0, a], [y1, b]] = [REACH[i]!, REACH[i + 1]!];
  return a + ((b - a) * (y - y0)) / (y1 - y0);
}

/** A place on fifth `wing`, `u` of the way along its outline (0 to 3), at a height, pushed out by `proud`. */
function place(wing: number, u: number, y: number, proud = 0): Vec3 {
  const outline = fifth(y);
  const i = Math.min(outline.length - 2, Math.floor(u));
  const t = u - i;
  const point = ([bearing, share]: readonly [number, number]): [number, number] => {
    const a = ((bearing + 72 * wing - 24) * Math.PI) / 180 + (TURN * y) / TOP;
    const r = reach(y) * share;
    return [r * Math.sin(a), r * Math.cos(a)];
  };
  const [[x0, z0], [x1, z1]] = [point(outline[i]!), point(outline[i + 1]!)];
  const [x, z] = [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t];
  const long = Math.hypot(x, z) || 1;
  return [x + (x / long) * proud, y, z + (z / long) * proud];
}

/** Which way the wall faces at a place. */
const outward = (wing: number, u: number, y: number): Vec3 => {
  const [x, , z] = place(wing, u, y);
  const long = Math.hypot(x, z) || 1;
  return [x / long, 0, z / long];
};

function levels(from: number, to: number, step: number): number[] {
  const count = Math.max(1, Math.round((to - from) / step));
  return Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);
}

function pane(out: Builder, material: MaterialName, wing: number, u0: number, u1: number, y0: number, y1: number, shade = 1, proud = 0): void {
  out.quad(material, place(wing, u0, y0, proud), place(wing, u1, y0, proud), place(wing, u1, y1, proud), place(wing, u0, y1, proud), shade);
}

/** A steel line along one edge of the plan, in lengths short enough to follow the turn. */
function edge(out: Builder, wing: number, u: number, from: number, to: number, width: number, depth: number, step: number): void {
  const heights = levels(from, to, step);
  for (let i = 0; i + 1 < heights.length; i++) {
    const [y0, y1] = [heights[i]!, heights[i + 1]!];
    out.rib("stainless", place(wing, u, y0), place(wing, u, y1), width, depth, outward(wing, u, (y0 + y1) / 2));
  }
}

/** Each fifth ends its floors at its own height, a little apart from the next. */
const glassTop = (wing: number): number => GLASS - 9 + [9, 1, 14, 4, 11][wing]!;

function glazing(out: Builder, wing: number): void {
  const top = glassTop(wing);
  const floors = levels(0.15, top, FLOOR);
  const sheets = [...floors, ...levels(top, 452, 7).slice(1)];
  // the step of the slot and the two long faces, each one smooth skin as the bent panes are
  for (const [from, parts, tone] of [
    [0, 1, 1.2],
    [1, 4, 1],
    [2, 4, 1],
  ] as const) {
    const across = Array.from({ length: parts + 1 }, (_, i) => from + i / parts);
    out.skin(
      "glassTeal",
      sheets.map((y) => across.map((u) => place(wing, u, y))),
      { closed: false, shade: (row, col) => tone * (0.97 + 0.06 * hash(61 + wing, col + from * 9, row)) },
    );
  }
  // the lines of the floors
  for (const y of floors.slice(0, -1)) for (const u of [1, 1.5, 2, 2.5]) pane(out, "frame", wing, u, u + 0.5, y, y + 0.2, 1, 0.06);
  // the glazing bars that run aslant across the glass
  const rise = 46;
  const apart = rise / 2.6;
  for (let from = -2 * apart; from < top; from += apart)
    for (let y = Math.max(0.15, from); y < Math.min(top, from + rise) - 0.01; y += FLOOR * 2) {
      const next = Math.min(top, from + rise, y + FLOOR * 2);
      for (let face = 1; face < 3; face++) {
        const u = (v: number): number => face + (v - from) / rise;
        out.rib("cladding", place(wing, u(y), y, 0.05), place(wing, u(next), next, 0.05), 0.12, 0.1, outward(wing, u(y), y));
      }
    }
}

/** The spire over the last floor: thin brown-grey rungs across the same glass. */
function rungs(out: Builder, wing: number, detail: Detail): void {
  const full = detail === "full";
  const hoops = levels(glassTop(wing), 446, full ? 3.2 : 11);
  for (const y of hoops)
    for (const [u, to] of [
      [0, 1],
      [1, 1.5],
      [1.5, 2],
      [2, 2.5],
      [2.5, 3],
    ] as const)
      pane(out, "steelShade", wing, u, to, y, y + (full ? 0.75 : 1.6), u === 0 ? 0.6 : 0.72, 0.08);
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  for (let wing = 0; wing < 5; wing++) {
    if (full) glazing(out, wing);
    else {
      const floors = levels(0, 452, 41);
      for (let f = 0; f + 1 < floors.length; f++) {
        const [y0, y1] = [floors[f]!, floors[f + 1]!];
        const line = y0 + (y1 - y0) * 0.1;
        for (const u of [1, 2]) {
          pane(out, "farSkyLine", wing, u, u + 1, y0, line);
          pane(out, "farPetrol", wing, u, u + 1, line, y1);
        }
        pane(out, "farPetrol", wing, 0, 1, y0, y1, 0.9);
      }
    }
    rungs(out, wing, detail);
    // the steel on the petal's two corners and, finer, in the slot, on up to the point of the spire
    for (const [u, width] of [
      [2, 0.7],
      [1, 0.6],
      [0, 0.35],
    ] as const)
      edge(out, wing, u, 0.15, 452, full ? width : width * 1.2, full ? 0.7 : 0.5, full ? 9 : 40);
  }
  // the point
  out.turned(
    "steelShade",
    [
      [reach(448), 448],
      [reach(455), 455],
      [0, TOP],
    ],
    0,
    0,
    full ? 10 : 5,
  );
  return out.done();
}

/** The Lakhta Center tower as it stands. */
export const lakhtaCenter: Landmark = {
  id: "lakhta-center",
  name: { en: "Lakhta Center", ja: "ラフタ・センター" },
  place: { en: "Saint Petersburg, Russia", ja: "ロシア・サンクトペテルブルク" },
  year: 2019,
  height: TOP,
  heights: { architectural: TOP, floor: 357 },
  heightSource: { en: "CTBUH, the council that keeps tall-building records: 462 m to the tip, observation deck and highest floor 357 m", ja: "高層ビル・都市居住協議会（CTBUH）：先端まで462m、展望台と最上階は357m" },
  at: { lon: 30.1781, lat: 59.9870 },
  turn: 183,
  shape: {
    licence: { en: "Made for this package (MIT), traced from the engineers' paper and photographs", ja: "技術者の論文と写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Florstein (Telegram: WikiPhoto.Space) and Ad Meskens (CC BY-SA 4.0), Wikimedia Commons; no image is included",
      ja: "Florstein（Telegram: WikiPhoto.Space）とAd Meskens（CC BY-SA 4.0）の写真（ウィキメディア・コモンズ）をなぞって作成。画像は含まれません",
    },
    basedOn: {
      en: "The five petals and their turn from the engineers' published paper; outline, steel lines and spire from photographs, scaled to the published height",
      ja: "花びら形の5つの部分とそのねじれは技術者が公表した論文をもとにし、輪郭、鋼の稜線、尖塔は写真から取り、公表されている高さに合わせています",
    },
  },
  tags: ["skyscraper", "glass", "twisted", "europe"],
  status: "real",
  setting: { surroundings: "waterfront", light: "crown", lamp: "#dfe8ff" },
  build,
};
