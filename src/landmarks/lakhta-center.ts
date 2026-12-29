// Lakhta Center: a needle of dark green-blue glass on a five-pointed plan that turns a quarter as it climbs, its five wings parted by shallow narrow slots,
// their edges drawn in steel, and above the last floor a spire of the same glass barred with thin steel rungs. Traced from photographs (NOTICE.md).
import { Builder, type Mesh } from "../mesh.ts";
import type { MaterialName } from "../materials.ts";
import type { Detail, Landmark } from "../types.ts";
import { hash, type Vec3 } from "../vec.ts";

const TOP = 462;
/** Where the floors end, one floor, and how far the plan has turned by the top, in radians. */
const [GLASS, FLOOR, TURN] = [390, 4.2, Math.PI / 2];

/** How far the tip of each wing stands from the middle, going up. */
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

/** One fifth of the plan: each place as a bearing from the wing's tip, in degrees, and a share of its reach. */
const WING: readonly (readonly [number, number])[] = [
  [-36, 0.89],
  [-33.5, 0.945],
  [-16, 0.96],
  [0, 1],
  [16, 0.96],
  [33.5, 0.945],
  [36, 0.89],
];

function reach(y: number): number {
  let i = 0;
  while (i + 2 < REACH.length && y > REACH[i + 1]![0]) i++;
  const [[y0, a], [y1, b]] = [REACH[i]!, REACH[i + 1]!];
  return a + ((b - a) * (y - y0)) / (y1 - y0);
}

/** A place on wing `wing`, `u` of the way along its outline (0 to 6), at a height, pushed out by `proud`. */
function place(wing: number, u: number, y: number, proud = 0): Vec3 {
  const i = Math.min(WING.length - 2, Math.floor(u));
  const t = u - i;
  const point = ([bearing, share]: readonly [number, number]): [number, number] => {
    const a = ((bearing + 72 * wing - 8) * Math.PI) / 180 + (TURN * y) / TOP;
    const r = reach(y) * share;
    return [r * Math.sin(a), r * Math.cos(a)];
  };
  const [[x0, z0], [x1, z1]] = [point(WING[i]!), point(WING[i + 1]!)];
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

/** Each wing ends its floors at its own height, a little apart from the next. */
const glassTop = (wing: number): number => GLASS - 9 + [9, 1, 14, 4, 11][wing]!;

function glazing(out: Builder, wing: number): void {
  const top = glassTop(wing);
  const floors = levels(0.15, top, FLOOR);
  const sheets = [...floors, ...levels(top, 452, 7).slice(1)];
  // the two faces of the wing and the two walls of its slots, each one smooth skin as the bent panes are
  for (const [from, to, tone] of [
    [1, 3, 1],
    [3, 5, 1],
    [0, 1, 1.3],
    [5, 6, 1.3],
  ] as const) {
    const across = Array.from({ length: (to - from) * 2 + 1 }, (_, i) => from + i / 2);
    out.skin(
      "glassTeal",
      sheets.map((y) => across.map((u) => place(wing, u, y))),
      { closed: false, shade: (row, col) => tone * (0.97 + 0.06 * hash(61 + wing, col + from * 9, row)) },
    );
  }
  // the lines of the floors
  for (const y of floors.slice(0, -1)) for (let k = 1; k < 5; k++) pane(out, "frame", wing, k, k + 1, y, y + 0.2, 1, 0.06);
  // the glazing bars that run aslant across the glass
  const rise = 46;
  const apart = rise / 2.6;
  for (let from = -2 * apart; from < top; from += apart)
    for (let y = Math.max(0.15, from); y < Math.min(top, from + rise) - 0.01; y += FLOOR * 2) {
      const next = Math.min(top, from + rise, y + FLOOR * 2);
      for (let face = 0; face < 2; face++) {
        const u = (v: number): number => 1 + face * 2 + (2 * (v - from)) / rise;
        out.rib("cladding", place(wing, u(y), y, 0.05), place(wing, u(next), next, 0.05), 0.12, 0.1, outward(wing, u(y), y));
      }
    }
}

/** The spire over the last floor: thin brown-grey rungs across the same glass. */
function rungs(out: Builder, wing: number, detail: Detail): void {
  const full = detail === "full";
  const hoops = levels(glassTop(wing), 446, full ? 3.2 : 11);
  for (const y of hoops)
    for (let k = 0; k < 6; k += full ? 1 : 2) pane(out, "steelShade", wing, k, k + (full ? 1 : 2), y, y + (full ? 0.75 : 1.6), k === 0 || k === 5 ? 0.6 : 0.72, 0.08);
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
        for (const [a, b] of [
          [1, 3],
          [3, 5],
        ] as const) {
          pane(out, "farSkyLine", wing, a, b, y0, line);
          pane(out, "farPetrol", wing, a, b, line, y1);
        }
        for (const u of [0, 5]) pane(out, "farPetrol", wing, u, u + 1, y0, y1, 0.9);
      }
    }
    rungs(out, wing, detail);
    // the edges of the wing: its tip and the two lips of its slots, on up to the point of the spire
    for (const [u, width] of [
      [3, 0.7],
      [1, 0.45],
      [5, 0.45],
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
  shape: {
    licence: { en: "Made for this package (MIT), traced from photographs", ja: "写真をなぞって、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Florstein (Telegram: WikiPhoto.Space) and Ad Meskens (CC BY-SA 4.0), Wikimedia Commons; no image is included",
      ja: "Florstein（Telegram: WikiPhoto.Space）とAd Meskens（CC BY-SA 4.0）の写真（ウィキメディア・コモンズ）をなぞって作成。画像は含まれません",
    },
    basedOn: {
      en: "The five wings and the quarter turn as published; outline, edges and spire from photographs, scaled to the published height",
      ja: "公表されている5つの翼と90度のねじれを使い、輪郭、稜線、尖塔は写真から取り、公表されている高さに合わせています",
    },
  },
  tags: ["skyscraper", "glass", "twisted", "europe"],
  build,
};
