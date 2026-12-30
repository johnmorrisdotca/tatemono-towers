// Ostankino Tower: ten sloping concrete legs under a flared cone pierced by round windows, a slender shaft with two screened lengths and stacked balconies,
// the glazed pod of the restaurant and observation decks, a second pod higher up, and a stepped steel mast with its platforms. Traced from photographs
// (NOTICE.md).
import { Builder, type Mesh } from "../mesh.ts";
import type { MaterialName } from "../materials.ts";
import type { Detail, Landmark } from "../types.ts";
import type { Vec3 } from "../vec.ts";

const TOP = 540.1;
/** How high the openings between the legs reach, how many legs there are, and the lobby behind them. */
const [APEX, LEGS, LOBBY] = [18, 10, 13];

/** One length of the tower: from a height and radius to a height and radius, in one material. */
type Length = readonly [y0: number, r0: number, y1: number, r1: number, material: MaterialName, shade?: number];

/** The concrete cone and shaft, and the two screened lengths, from the top of the openings to the first pod. */
const SHAFT: readonly Length[] = [
  [APEX, 25.6, 35, 22.3, "concreteWarm"],
  [35, 22.3, 58, 16.8, "concreteWarm"],
  [58, 16.8, 66, 15.4, "concreteWarm"],
  [66, 15.4, 79, 12.5, "concreteWarm"],
  [79, 12.5, 106, 11.8, "concreteWarm"],
  [113, 11.1, 164, 10.4, "louvre"],
  [164, 10.4, 184, 10, "concreteWarm"],
  [197, 9.2, 244, 8.8, "louvre"],
  [244, 8.4, 259, 8.2, "concreteWarm"],
  [259, 7.6, 292, 7.3, "concreteWarm", 0.85],
];

/** The pods and the lengths between them. */
const HEAD: readonly Length[] = [
  [292, 7.3, 299, 9.8, "concreteWarm", 0.8],
  [299, 9.8, 301, 11.6, "cladding"],
  [301, 11.6, 304.5, 11.6, "glassSmoke"],
  [304.5, 11.6, 306, 11.6, "cladding"],
  [306, 11.6, 310, 11.6, "glassSmoke"],
  [310, 11.6, 311.5, 11.6, "cladding"],
  [311.5, 11.6, 315, 11.4, "glassSmoke"],
  [315, 11.4, 316.6, 9, "cladding"],
  [316.6, 8.4, 330, 8.4, "louvre", 0.9],
  [330, 9, 335, 9, "glassSmoke"],
  [335, 6.6, 348, 6.4, "concreteWarm", 0.8],
  [352, 6.3, 367, 6.2, "louvre"],
  [367, 6.2, 377, 6.2, "concreteWarm", 0.8],
  [377, 6.2, 383, 10.4, "concreteWarm", 0.7],
  [383, 10.4, 391, 11.8, "glassSmoke"],
  [391, 11.8, 394, 12, "cladding"],
  [394, 12, 397, 11.8, "glassSmoke"],
  [397, 11.8, 400, 13, "cladding"],
  [400, 13, 405, 13, "louvre"],
  [405, 13, 407, 11.6, "cladding"],
  [407, 11.6, 420, 10.6, "blackMetal"],
  [420, 5.2, 435, 5, "cladding"],
  [435, 6, 438.5, 6, "antenna"],
];

/** The steel mast: each section's foot, head and radius, with a platform at its head. */
const MAST: readonly (readonly [number, number, number, number])[] = [
  [438.5, 461, 2.1, 4.3],
  [461, 486, 1.7, 3.9],
  [486, 503, 1.25, 3],
  [503, 519, 1, 2.5],
  [519, 529, 0.7, 1.4],
];

/** The balconies on the shaft: height and radius. */
const BALCONIES: readonly (readonly [number, number])[] = [[60, 19], [106, 13.4], [112, 13], [166, 14.5], [171.5, 14.5], [179.5, 14.5], [193, 14.6], [245, 10.6], [255, 10.6], [350, 8.4], [421, 6.4]];

/** Where the thin booms stick out. */
const BOOMS = [108, 160, 250, 292, 356, 436];

const around = (angle: number, r: number, y: number): Vec3 => [r * Math.sin(angle), y, r * Math.cos(angle)];

function lengths(out: Builder, list: readonly Length[], segs: number): void {
  for (const [y0, r0, y1, r1, material, shade] of list)
    out.turned(
      material,
      [
        [r0, y0],
        [r1, y1],
      ],
      0,
      0,
      segs,
      () => (shade ?? 1) * (material === "concreteWarm" ? 0.84 : 1),
    );
}

/** A round slab, seen from under and over. */
function slab(out: Builder, material: MaterialName, y: number, inner: number, outer: number, thick: number, segs: number): void {
  out.turned(
    material,
    [
      [inner, y],
      [outer, y],
      [outer, y + thick],
      [inner, y + thick],
    ],
    0,
    0,
    segs,
  );
}

/** A balcony with its rail. */
function balcony(out: Builder, y: number, r: number, detail: Detail): void {
  const full = detail === "full";
  slab(out, "concreteWarm", y, r - 6, r, full ? 0.7 : 1.4, full ? 40 : 10);
  if (!full) return;
  slab(out, "cladding", y + 2, r - 0.3, r - 0.1, 0.16, 40);
  for (let k = 0; k < 40; k++) {
    const a = (k / 40) * Math.PI * 2;
    out.stick("cladding", around(a, r - 0.2, y + 0.6), around(a, r - 0.2, y + 2.1), 0.14);
  }
}

/** A disc set into the cone: a round window facing out. */
function porthole(out: Builder, angle: number, y: number, r: number, size: number, rim: boolean): void {
  // the cone leans back by this much for every metre up
  const lean = 0.26;
  const side: Vec3 = [Math.cos(angle), 0, -Math.sin(angle)];
  const rise: Vec3 = [-Math.sin(angle) * lean, 1, -Math.cos(angle) * lean];
  const long = Math.hypot(1, lean);
  const at = (t: number, radius: number, proud: number): Vec3 => {
    const [c, s] = [Math.cos(t) * radius, (Math.sin(t) * radius) / long];
    const centre = around(angle, r + proud, y);
    return [centre[0] + side[0] * c + rise[0] * s, centre[1] + rise[1] * s, centre[2] + side[2] * c + rise[2] * s];
  };
  const SIDES = size > 1.5 ? 16 : 8;
  for (let k = 0; k < SIDES; k++) {
    const [a, b] = [(k / SIDES) * Math.PI * 2, ((k + 1) / SIDES) * Math.PI * 2];
    out.tri("glassSmoke", around(angle, r + 0.3, y), at(a, size, 0.3), at(b, size, 0.3));
    if (rim) out.quad("cladding", at(a, size, 0.45), at(a, size + 0.35, 0.45), at(b, size + 0.35, 0.45), at(b, size, 0.45));
  }
  if (rim) out.stick("cladding", at(Math.PI / 2, size, 0.45), at(-Math.PI / 2, size, 0.45), 0.18);
}

/** The ten legs, each widening until it meets its neighbours, and the glazed lobby behind them. */
function legs(out: Builder, detail: Detail): void {
  const full = detail === "full";
  const [steps, across] = full ? [6, 4] : [1, 1];
  const half = Math.PI / LEGS;
  const outer = (y: number): number => 30 - (4.4 * y) / APEX;
  const wide = (y: number): number => half * (0.42 + 0.58 * (y / APEX) ** 1.15);
  for (let leg = 0; leg < LEGS; leg++) {
    const middle = leg * half * 2;
    for (let i = 0; i < steps; i++) {
      const [y0, y1] = [(APEX * i) / steps, (APEX * (i + 1)) / steps];
      for (let j = 0; j < across; j++) {
        const at = (y: number, share: number, deep: number): Vec3 => around(middle + wide(y) * (share * 2 - 1), outer(y) - deep, y);
        out.quad("concreteWarm", at(y0, j / across, 0), at(y0, (j + 1) / across, 0), at(y1, (j + 1) / across, 0), at(y1, j / across, 0), 0.84);
        out.quad("concreteWarm", at(y0, (j + 1) / across, 2.4), at(y0, j / across, 2.4), at(y1, j / across, 2.4), at(y1, (j + 1) / across, 2.4), 0.55);
      }
      const edge = (y: number, way: number, deep: number): Vec3 => around(middle + wide(y) * way, outer(y) - deep, y);
      out.quad("concreteWarm", edge(y0, 1, 0), edge(y0, 1, 2.4), edge(y1, 1, 2.4), edge(y1, 1, 0), 0.7);
      out.quad("concreteWarm", edge(y0, -1, 2.4), edge(y0, -1, 0), edge(y1, -1, 0), edge(y1, -1, 2.4), 0.7);
    }
  }
  out.turned(
    "glassSmoke",
    [
      [LOBBY, 0],
      [LOBBY, APEX],
    ],
    0,
    0,
    full ? 40 : 10,
  );
  if (full)
    for (let k = 0; k < 40; k++) {
      const a = (k / 40) * Math.PI * 2;
      out.stick("cladding", around(a, LOBBY, 0.1), around(a, LOBBY, APEX), 0.25);
    }
  // the underside of the cone, over the lobby
  slab(out, "concreteWarm", APEX, LOBBY - 0.2, 25.5, 0.6, full ? 60 : 10);
}

/** The round windows of the cone, row by row. */
function windows(out: Builder): void {
  const radius = (y: number): number => {
    const [y0, r0, y1, r1] = SHAFT.find((s) => y >= s[0] && y <= s[2])!;
    return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
  };
  // height, how many round, size, turned by this share of a step, rimmed
  for (const [y, count, size, turn, rim] of [
    [26, 10, 2.5, 0, true],
    [35.5, 20, 0.95, 0.5, false],
    [42, 10, 0.85, 0, false],
    [48, 20, 0.7, 0.5, false],
    [69, 16, 0.55, 0, false],
  ] as const)
    for (let k = 0; k < count; k++) porthole(out, ((k + turn) / count) * Math.PI * 2, y, radius(y), size, rim);
}

/** The mast: tubes with ladders and braces, platforms with their aerials, and the pole at the top. */
function mast(out: Builder, detail: Detail): void {
  const full = detail === "full";
  for (const [foot, head, r, deck] of MAST) {
    out.turned(
      "antenna",
      [
        [r, foot],
        [r * 0.94, head],
      ],
      0,
      0,
      full ? 16 : 6,
    );
    slab(out, "antenna", head - 1.2, r * 0.8, deck, 1.2, full ? 20 : 6);
    if (!full) continue;
    slab(out, "cladding", head + 1.2, deck - 0.2, deck, 0.14, 20);
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      out.stick("cladding", around(a, deck - 0.1, head), around(a, deck - 0.1, head + 1.3), 0.12);
      if (k % 3 === 0) out.stick("red", around(a, deck + 0.3, head - 2), around(a, deck + 0.3, head + 1.6), 0.45);
    }
    // the aerial frames that stand off the tube
    const stand = r + 1.1;
    const rows = Math.max(2, Math.round((head - foot - 5) / 2.2));
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
      out.stick("cladding", around(a, stand, foot + 1), around(a, stand, head - 4), 0.16);
      for (let j = 0; j <= rows; j++) {
        const y = foot + 1 + ((head - foot - 5) * j) / rows;
        out.stick("cladding", around(a, r * 0.9, y), around(a, stand, y), 0.1);
        if (j < rows) out.stick("blackMetal", around(a, r + 0.06, y), around(a + 0.5, r + 0.06, y + (head - foot - 5) / rows), 0.14);
      }
    }
  }
  out.turned(
    "antenna",
    [
      [0.55, 529],
      [0.45, 534],
      [0.16, 535],
      [0.12, TOP],
      [0, TOP],
    ],
    0,
    0,
    full ? 10 : 4,
  );
  if (full) slab(out, "antenna", 533, 0.3, 1.2, 0.7, 12);
}

/** The dressing of the shaft and pods: hoops on the screens, mullions on the glass, the cage of the upper pod, booms. */
function fittings(out: Builder): void {
  for (const [y0, r0, y1, r1, material] of [...SHAFT, ...HEAD]) {
    const height = y1 - y0;
    if (material === "louvre" && height > 10)
      for (let y = y0 + 3.4; y < y1 - 1; y += 3.4) {
        const r = r0 + ((r1 - r0) * (y - y0)) / height;
        slab(out, "cladding", y, r - 0.05, r + 0.08, 0.14, 40);
      }
    if (material === "glassSmoke")
      for (let k = 0; k < 48; k++) {
        const a = (k / 48) * Math.PI * 2;
        out.stick("cladding", around(a, r0 + 0.05, y0), around(a, r1 + 0.05, y1), 0.18);
      }
    // the joints of the poured lifts
    if (material === "concreteWarm" && height > 20)
      for (let y = y0 + 6; y < y1 - 1; y += 6) {
        const r = r0 + ((r1 - r0) * (y - y0)) / height;
        slab(out, "concrete", y, r - 0.05, r + 0.04, 0.12, 40);
      }
  }
  // the open frame crowded round the upper pod
  for (const y of [409, 413, 417]) slab(out, "antenna", y, 12.2, 12.5, 0.25, 40);
  for (let k = 0; k < 32; k++) {
    const a = (k / 32) * Math.PI * 2;
    out.stick("antenna", around(a, 12.35, 407), around(a, 12.35, 420), 0.22);
    out.stick("antenna", around(a, 10.8, 420), around(a, 12.35, 417), 0.18);
    if (k % 4 === 1) out.stick("red", around(a, 12.8, 409), around(a, 12.8, 415), 0.5);
  }
  for (const y of BOOMS) {
    const r = [...SHAFT, ...HEAD].find((s) => y >= s[0] && y <= s[2])?.[1] ?? 9;
    for (const a of [Math.PI / 2, -Math.PI / 2]) {
      out.stick("blackMetal", around(a, r - 0.3, y), around(a, r + 11, y + 1.6), 0.3);
      out.stick("blackMetal", around(a, r - 0.3, y + 4), around(a, r + 7, y + 1.1), 0.12);
    }
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  lengths(out, SHAFT, full ? 60 : 10);
  lengths(out, HEAD, full ? 48 : 10);
  // the collars where one length ends and the next begins
  const all = [...SHAFT, ...HEAD];
  for (let i = 0; i + 1 < all.length; i++) {
    const [, , y, r] = all[i]!;
    const [next, wide] = all[i + 1]!;
    if (next > y + 0.01 || Math.abs(wide - r) > 0.01) {
      // a gap in height is bridged by a plain drum, a step in width by a flat ring
      if (next > y + 0.01)
        out.turned(
          "concreteWarm",
          [
            [r, y],
            [wide, next],
          ],
          0,
          0,
          full ? 48 : 10,
          () => 0.8,
        );
      else slab(out, "concreteWarm", y - 0.1, Math.min(r, wide) - 0.1, Math.max(r, wide), 0.2, full ? 48 : 10);
    }
  }
  for (const [y, r] of BALCONIES) balcony(out, y, r, detail);
  legs(out, detail);
  mast(out, detail);
  if (full) {
    windows(out);
    fittings(out);
  }
  return out.done();
}

/** The Ostankino Tower as it stands. */
export const ostankinoTower: Landmark = {
  id: "ostankino-tower",
  name: { en: "Ostankino Tower", ja: "オスタンキノ・タワー" },
  place: { en: "Moscow, Russia", ja: "ロシア・モスクワ" },
  year: 1967,
  height: TOP,
  heights: { architectural: TOP, floor: 337 },
  heightSource: { en: "CTBUH, the council that keeps tall-building records: 540 m; 540.1 m with the pole, observation deck about 337 m", ja: "高層ビル・都市居住協議会（CTBUH）：540m。ポールを含めて540.1m、展望台は約337m" },
  at: { lon: 37.6117, lat: 55.8197 },
  turn: 0,
  shape: {
    licence: { en: "Made for this package (MIT), traced from photographs", ja: "写真をなぞって、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Sergey Pesterev (CC BY-SA 4.0), Pantsyrev (CC BY 3.0) and Kemal Kozbaev (CC BY-SA 4.0), Wikimedia Commons; no image is included",
      ja: "Sergey Pesterev（CC BY-SA 4.0）、Pantsyrev（CC BY 3.0）、Kemal Kozbaev（CC BY-SA 4.0）の写真（ウィキメディア・コモンズ）をなぞって作成。画像は含まれません",
    },
    basedOn: {
      en: "The 60 m base and its ten legs as published; outline, windows, balconies, pods and mast from photographs, scaled to the published height",
      ja: "直径60mの基部と10本の脚は公表されている数字を使い、輪郭、窓、バルコニー、展望部、アンテナは写真から取り、公表されている高さに合わせています",
    },
  },
  tags: ["tower", "concrete", "europe"],
  status: "real",
  setting: { surroundings: "grass", light: "crown", lamp: "#ffd2b4", from: 0 },
  build,
};
