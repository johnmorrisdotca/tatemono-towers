// Tokyo Skytree: a lattice of bluish white steel tube round a grey core, three-cornered at the foot and round higher up, the two observation decks, and the
// gain tower that carries the antennas. The outline, the decks and the antennas are traced from photographs (NOTICE.md).
import { Builder, type Mesh } from "../mesh.ts";
import { curtainWall, mast } from "../parts/facade.ts";
import { ring } from "../parts/plan.ts";
import type { Detail, Landmark } from "../types.ts";
import type { Vec3 } from "../vec.ts";

/** Going up: [height, the reach of the three corners, how far the plan has turned round: 0 a triangle, 1 a circle]. */
const SHAPE: readonly (readonly [number, number, number])[] = [
  [0, 39.5, 0],
  [49, 33.6, 0.12],
  [109, 29.4, 0.32],
  [168, 24.6, 0.54],
  [228, 21.8, 0.74],
  [288, 19.2, 0.92],
  [323, 18.4, 1],
  [334, 18.4, 1],
];

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** The point of the lattice at a height, `turn` of the way round from the front. */
function point(y: number, turn: number): Vec3 {
  let i = 0;
  while (i + 2 < SHAPE.length && y > SHAPE[i + 1]![0]) i++;
  const [[y0, r0, c0], [y1, r1, c1]] = [SHAPE[i]!, SHAPE[i + 1]!];
  const t = (y - y0) / (y1 - y0);
  const [reach, circle] = [lerp(r0, r1, t), lerp(c0, c1, t)];
  const a = turn * Math.PI * 2;
  // how far out an equilateral triangle with a corner to the front reaches, this way round
  const third = (((a % ((Math.PI * 2) / 3)) + (Math.PI * 2) / 3) % ((Math.PI * 2) / 3)) - Math.PI / 3;
  const r = reach * lerp(0.5 / Math.cos(third), 1, circle) * lerp(1, 0.96, circle);
  return [r * Math.sin(a), y, r * Math.cos(a)];
}

const way = (a: number, r: number, y: number): Vec3 => [r * Math.sin(a), y, r * Math.cos(a)];

interface Lattice {
  at: (y: number, turn: number) => Vec3;
  /** The heights of its rings. */
  levels: readonly number[];
  posts: number;
  /** The width of a post, going up. */
  width: (y: number) => number;
}

/** Posts from ring to ring, the rings, and a tube leaning across each cell, turn and turn about. */
function lattice(out: Builder, { at, levels, posts, width }: Lattice, full: boolean): void {
  // far off a member is a flat bar of three faces, facing out
  const member = (a: Vec3, b: Vec3, thick: number): void => {
    if (full) out.tube("blueWhite", a, b, thick);
    else out.rib("blueWhite", a, b, thick, thick, [a[0] + b[0], 0, a[2] + b[2]]);
  };
  for (let k = 0; k + 1 < levels.length; k++) {
    const [y0, y1] = [levels[k]!, levels[k + 1]!];
    for (let i = 0; i < posts; i++) {
      const [here, next] = [i / posts, (i + 1) / posts];
      const thick = width(y0);
      member(at(y0, here), at(y1, here), thick);
      member(at(y1, here), at(y1, next), thick * 0.55);
      const lean = (i + k) % 2 === 0;
      member(at(y0, lean ? here : next), at(y1, lean ? next : here), thick * 0.65);
      // the lower bays are braced both ways
      // far off every cell is crossed, so that the mesh stays fine
      if (!full) member(at(y0, lean ? next : here), at(y1, lean ? here : next), thick * 0.65);
      else if (y0 < 200 && i % 2 === 0) out.tube("blueWhite", at(y0, lean ? next : here), at(y1, lean ? here : next), thick * 0.4);
    }
  }
}

/** Heights from `from` to `to`, a bay apart, the bay shrinking as it goes. */
function bays(from: number, to: number, first: number, last: number): number[] {
  const out = [from];
  let y = from;
  while (y < to - first) {
    y += lerp(first, last, (y - from) / (to - from));
    out.push(y);
  }
  out.push(to);
  return out;
}

/** How high the concrete footing stands. */
const FOOTING = 0.7;

function build(detail: Detail): Mesh {
  const full = detail === "full";
  const out = new Builder();
  const sides = full ? 72 : 12;
  type Skin = "blueWhite" | "aluminium" | "steel" | "louvre" | "cladding" | "blackMetal";
  const round = (material: Skin, profile: readonly (readonly [number, number])[], segs = sides): void => out.turned(material, profile, 0, 0, segs);

  // the footing the steel stands on, following the triangle of the foot
  out.prism("concrete", Array.from({ length: full ? 36 : 9 }, (_, i) => {
    const [px, , pz] = point(0, i / (full ? 36 : 9));
    return [px * 1.04, pz * 1.04] as const;
  }), 0, FOOTING + 0.1);
  // the lattice to the lower deck, and the three great legs at its corners
  lattice(out, { at: point, levels: full ? bays(FOOTING, 334, 12.5, 7.4) : bays(FOOTING, 334, 42, 28), posts: full ? 24 : 12, width: (y) => (full ? lerp(1.9, 1.1, y / 334) : lerp(1.5, 1, y / 334)) }, full);
  const legs = full ? bays(FOOTING, 334, 26, 22) : [FOOTING, 168, 334];
  for (let c = 0; c < 3; c++)
    for (let k = 0; k + 1 < legs.length; k++) {
      if (full) out.tube("blueWhite", point(legs[k]!, c / 3), point(legs[k + 1]!, c / 3), lerp(3.2, 1.7, legs[k]! / 334));
      else out.stick("blueWhite", point(legs[k]!, c / 3), point(legs[k + 1]!, c / 3), 3.4);
    }
  // the core inside: the lift and stair shafts in their grey cladding, and its floors
  out.turned("shaft", [[12, 0], [9, 120], [9, 334]], 0, 0, full ? 36 : 6);
  if (full)
    for (let y = 12; y < 334; y += 4) {
      const r = (y < 120 ? 12 - (3 * y) / 120 : 9) + 0.25;
      round("louvre", [[r, y], [r, y + 0.35]], 36);
    }
  // the props that carry the lower deck out from the lattice
  for (let i = 0; full && i < 24; i++) out.tube("blueWhite", point(318, i / 24), way((i / 24) * Math.PI * 2, 20.8, 334), 1);

  // the lower deck: a cone opening upward, pale panels with fine dark fins, and three rows of windows
  const flare = (y: number): number => (y < 351 ? lerp(20.6, 27.2, (y - 334) / 17) : lerp(27.2, 29, (y - 351) / 14));
  round("steel", [[18, 333.4], [flare(334), 334]]);
  const rows: readonly (readonly [number, number, "cladding" | "glassBronze"])[] = [
    [334, 336.8, "cladding"],
    [336.8, 339.4, "glassBronze"],
    [339.4, 342.2, "cladding"],
    [342.2, 344.8, "glassBronze"],
    [344.8, 347.8, "cladding"],
    [347.8, 352.6, "glassBronze"],
    [352.6, 357, "cladding"],
    [357, 361, "cladding"],
    [361, 365, "cladding"],
  ];
  rows.forEach(([from, to, material], i) => {
    if (material === "glassBronze") curtainWall(out, { plan: ring(sides, flare(from)), top: ring(sides, flare(to)), from, to, floor: (to - from) / (to - from > 4 ? 2 : 1), bay: 2.4, glass: "glassDeck", mullion: { material: "cladding", width: 0.12, depth: 0.1 }, seed: 3 + i, detail });
    else round("cladding", [[flare(from), from], [flare(to), to]]);
  });
  if (full) {
    for (let i = 0; i < 144; i++) {
      const a = (i / 144) * Math.PI * 2;
      for (const [from, to] of [
        [334, 351],
        [351, 365],
      ] as const)
        out.rib("louvre", way(a, flare(from), from), way(a, flare(to), to), 0.12, 0.16, way(a, 1, 0));
      out.rib("louvre", way(a, 29.05, 366.4), way(a, 29.05, 368.9), 0.09, 0.1, way(a, 1, 0));
    }
    // the joints between the panels
    for (const y of [355, 359, 363])
      round("louvre", [[flare(y) + 0.03, y], [flare(y + 0.12) + 0.03, y + 0.12]]);
  }
  round("louvre", [[29, 365], [28.6, 365.2], [28.6, 366.2], [29, 366.4]]);
  if (full) for (let i = 0; i < 72; i++) out.rib("aluminium", way((i / 72) * Math.PI * 2, 28.9, 365), way((i / 72) * Math.PI * 2, 28.9, 366.4), 0.3, 0.2, way((i / 72) * Math.PI * 2, 1, 0));
  round("cladding", [[29, 366.4], [29, 369], [28.4, 369.4], [22, 370.4], [13.5, 373]]);
  round("cladding", [[13.5, 373], [13.5, 378], [9, 380]]);

  // above it: a narrower lattice hung with antennas on their platforms
  const middle = (r: number) => (y: number, turn: number) => way(turn * Math.PI * 2, r, y);
  lattice(out, { at: middle(12.6), levels: full ? bays(373, 438, 9, 9) : [373, 395, 416, 438], posts: full ? 16 : 9, width: () => (full ? 1 : 1) }, full);
  round("louvre", [[8, 373], [8, 440]], full ? 36 : 8);
  if (full)
    for (const a of [0.5, 1.25, 1.95, 4.35, 5.05, 5.8])
      for (let y = 392; y <= 426; y += 8.5) {
        out.box("louvre", [Math.sin(a) * 14.6 - 1.6, y - 0.3, Math.cos(a) * 14.6 - 1.6], [Math.sin(a) * 14.6 + 1.6, y, Math.cos(a) * 14.6 + 1.6]);
        out.turned("blueWhite", [[0.2, y], [1.2, y + 0.3], [1.2, y + 3], [0.3, y + 3.5]], Math.sin(a) * 15.2, Math.cos(a) * 15.2, 10);
        out.tube("blueWhite", way(a, 12.6, y - 0.2), way(a, 15.6, y - 0.2), 0.35);
      }
  // the dishes just over the lower deck
  if (full)
    for (const a of [-0.35, 0.35, 0.8]) out.turned("blueWhite", [[0.1, 381], [2, 382], [2, 383], [0.1, 384]], Math.sin(a) * 13.6, Math.cos(a) * 13.6, 14);

  // the upper deck: a brimmed drum with its glazed ramp
  round("steel", [[10.5, 436], [12, 440], [19.6, 443.5]]);
  round("aluminium", [[19.6, 443.5], [19.8, 445.2], [18.2, 445.6]]);
  curtainWall(out, { plan: ring(sides, 18.2), top: ring(sides, 19), from: 445.6, to: 450.6, floor: 5, bay: 1.7, glass: "glassSilver", mullion: { material: "blueWhite", width: 0.14, depth: 0.2 }, band: { material: "aluminium", height: 0.5, depth: 0.3 }, seed: 17, detail });
  round("aluminium", [[19, 450.6], [19.4, 452], [17, 452.6]]);
  curtainWall(out, { plan: ring(sides, 17), from: 452.6, to: 455.4, floor: 2.8, bay: 1.7, glass: "glassDeck", mullion: { material: "aluminium", width: 0.14, depth: 0.15 }, seed: 19, detail });
  round("aluminium", [[17, 455.4], [17.4, 456.4], [17.4, 458], [13, 460], [12.4, 463]]);

  // the last of the white lattice, the disc over it and the slender mast
  lattice(out, { at: middle(10.6), levels: full ? bays(461, 495, 7, 7) : [461, 495], posts: full ? 12 : 6, width: () => (full ? 0.9 : 1.7) }, full);
  round("louvre", [[5, 461], [5, 495]], full ? 24 : 6);
  round("blueWhite", [[11, 495], [11.6, 495.6], [11.6, 497], [10.6, 497.4], [3.4, 498]]);
  lattice(out, { at: middle(3.4), levels: full ? bays(498, 523, 4, 4) : [498, 523], posts: full ? 6 : 4, width: () => (full ? 0.55 : 1.2) }, full);

  // the gain tower: the grey antenna cages, then white drums ringed in black, and the crown at the tip
  round("aluminium", [[3, 523], [5.4, 524], [5.4, 531], [3.4, 531.5], [3.4, 534], [5.8, 534.5], [5.8, 552], [3.4, 552.6], [3.4, 557]]);
  if (full)
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      out.rib("blackMetal", way(a, 5.8, 534.5), way(a, 5.8, 552), 0.18, 0.2, way(a, 1, 0));
      if (i % 2 === 0) out.tube("blueWhite", way(a, 3.2, 557), way(a, 3.2, 573), 0.4);
    }
  round("louvre", [[2.4, 557], [2.4, 573]], full ? 24 : 6);
  mast(out, "blueWhite", [[4.6, 573], [4.6, 617]], 0, 0, detail, full ? 32 : 6);
  for (const y of [557, 573, 584, 594, 604, 614]) round("blackMetal", [[5, y], [5, y + 1.6]], full ? 32 : 6);
  round("blackMetal", [[4.7, 616], [5.6, 618]], full ? 32 : 6);
  round("blueWhite", [[5.6, 618], [7.6, 631]], full ? 32 : 6);
  round("aluminium", [[7.6, 631], [7.4, 633], [3, 634]], full ? 32 : 6);
  return out.done();
}

export const tokyoSkytree: Landmark = {
  id: "tokyo-skytree",
  name: { en: "Tokyo Skytree", ja: "東京スカイツリー" },
  place: { en: "Sumida, Tokyo, Japan", ja: "日本・東京都墨田区" },
  year: 2012,
  height: 634,
  heights: { architectural: 634, roof: 495 },
  heightSource: { en: "Tokyo Skytree's official site: 634 m in all; Wikipedia: the roof at 495.2 m", ja: "東京スカイツリー公式サイト：全高634m。屋根495.2mはウィキペディア英語版の記事「Tokyo Skytree」" },
  at: { lon: 139.8107, lat: 35.7101 },
  turn: 355,
  shape: {
    licence: { en: "Made for this package (MIT), traced from photographs", ja: "写真をなぞって、このパッケージ用に作成（MITライセンス）" },
    credit: { en: "Photographs by Kakidai and Alexey laa (CC BY-SA 3.0), Wikimedia Commons", ja: "写真（ウィキメディア・コモンズ）：Kakidai、Alexey laa（CC BY-SA 3.0）" },
    basedOn: { en: "The outline, lattice, decks and antennas from photographs", ja: "輪郭、骨組み、展望台、アンテナは写真" },
  },
  tags: ["tower", "lattice", "tokyo"],
  status: "real",
  setting: { surroundings: "city", light: "lattice", lamp: "#806bff" },
  build,
};
