// Shanghai World Financial Center: a square prism standing corner on, two of its corners cut away by long sweeping curves until the top is a blade, the
// four-sided opening near the top with the floor that bridges it, the double slits of the plant floors and the stone foot. Traced from photographs
// (NOTICE.md).
import { Builder, type Mesh } from "../mesh.ts";
import { striped } from "../parts/facade.ts";
import type { Point } from "../parts/plan.ts";
import type { Detail, Landmark } from "../types.ts";
import { add, hash, scale, type Vec3 } from "../vec.ts";
import type { MaterialName } from "../materials.ts";

/** How far the sharp corners stand from the middle, a square 58 m a side, and where their tips are trimmed off. */
const [CORNER, TRIMMED] = [41, 39.5];
const [ROOF, FLOOR, BAY] = [492, 4.2, 1.6];
/** The opening: its sill, its head under the bridge of the hundredth floor, and half its width at each. */
const [SILL, HEAD, NARROW, WIDE] = [439, 470.5, 23.5, 28];

/** Half the width of a cut face, going up: nothing at the ground, nearly the whole tower at the top. */
const CUT: readonly Point[] = [
  [0, 0.1],
  [60, 1.2],
  [120, 3.8],
  [192, 8],
  [229, 10.8],
  [279, 15],
  [334, 19.5],
  [395, 25.3],
  [440, 30.4],
  [ROOF, 36],
];

function cut(y: number): number {
  let i = 0;
  while (i + 2 < CUT.length && y > CUT[i + 1]![0]) i++;
  const [[y0, a], [y1, b]] = [CUT[i]!, CUT[i + 1]!];
  return a + ((b - a) * (y - y0)) / (y1 - y0);
}

const opening = (y: number): number => NARROW + ((WIDE - NARROW) * (y - SILL)) / (HEAD - SILL);
const open = (y: number): boolean => y >= SILL - 0.01 && y <= HEAD + 0.01;

/** One face of the tower: where a place along it at a height lands, and which stretches of it are there at that height. */
interface Face {
  at: (s: number, y: number) => Vec3;
  spans: (y: number, opened: boolean) => readonly (readonly [number, number])[];
  /** Which way it looks. */
  out: Vec3;
  /** Its places run to the left as seen from outside. */
  flip: boolean;
  glass: MaterialName;
  /** The shares of a face the dark slits of the plant floors cover, and no slits where left out. */
  slit?: readonly [number, number];
  cutFace?: boolean;
}

const HALF = Math.SQRT1_2;
const FACES: readonly Face[] = [
  // the four faces of the square, each from a sharp corner to the cut
  ...[
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ].map(
    ([sx, sz]): Face => ({
      at: (s, y) => [sx! * (TRIMMED - s * HALF), y, sz! * (CORNER - TRIMMED + s * HALF)],
      spans: (y) => [[0, (TRIMMED - cut(y)) / HALF]],
      out: [sx! * HALF, 0, sz! * HALF],
      flip: sx! * sz! > 0,
      glass: "glassSlate",
      slit: [0.16, 0.84],
    }),
  ),
  // the two cut faces, which the opening pierces
  ...[1, -1].map(
    (sz): Face => ({
      at: (s, y) => [s, y, sz * (CORNER - cut(y))],
      spans: (y, opened) =>
        opened
          ? [
              [-cut(y), -opening(y)],
              [opening(y), cut(y)],
            ]
          : [[-cut(y), cut(y)]],
      out: [0, 0, sz],
      flip: sz < 0,
      glass: "glassSlate",
      slit: [0.16, 0.84],
      cutFace: true,
    }),
  ),
  // the trimmed tips of the sharp corners
  ...[1, -1].map(
    (sx): Face => ({
      at: (s, y) => [sx * TRIMMED, y, s],
      spans: () => [[-(CORNER - TRIMMED), CORNER - TRIMMED]],
      out: [sx, 0, 0],
      flip: sx > 0,
      glass: "glassSmoke",
    }),
  ),
];

/** A flat piece of a face between two heights, given as its ends at the foot and at the head, seen from outside. */
function piece(out: Builder, face: Face, material: MaterialName, y0: number, y1: number, a: number, b: number, c: number, d: number, shade = 1, proud = 0): void {
  const lift = scale(face.out, proud);
  const [p, q, r, s] = [add(face.at(a, y0), lift), add(face.at(b, y0), lift), add(face.at(c, y1), lift), add(face.at(d, y1), lift)];
  if (face.flip) out.quad(material, q, p, s, r, shade);
  else out.quad(material, p, q, r, s, shade);
}

/** The heights of the floors from the ground to the roof, with the sill and head of the opening among them. */
function levels(): number[] {
  const out = [0];
  for (const [to, apart] of [
    [SILL, FLOOR],
    [HEAD, FLOOR],
    [ROOF, FLOOR],
  ] as const) {
    const from = out.at(-1)!;
    const n = Math.round((to - from) / apart);
    for (let i = 1; i <= n; i++) out.push(from + ((to - from) * i) / n);
  }
  return out;
}

/** Panes, floor lines and mullions over a face, the mullions upright and cut off where the face ends. */
function glaze(out: Builder, face: Face, index: number): void {
  const heights = levels();
  for (let f = 0; f + 1 < heights.length; f++) {
    const [y0, y1] = [heights[f]!, heights[f + 1]!];
    const opened = open((y0 + y1) / 2);
    const [low, high] = [face.spans(y0, opened), face.spans(y1, opened)];
    low.forEach(([a0, b0], n) => {
      const [a1, b1] = high[n]!;
      for (let k = Math.floor(Math.min(a0, a1) / BAY); k * BAY < Math.max(b0, b1); k++) {
        const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
        const [p, q, r, s] = [clamp(k * BAY, a0, b0), clamp((k + 1) * BAY, a0, b0), clamp((k + 1) * BAY, a1, b1), clamp(k * BAY, a1, b1)];
        if (q - p < 0.02 && r - s < 0.02) continue;
        const tone = 0.99 + 0.02 * hash(index * 41, k, f);
        if (q - p > BAY - 0.001 && r - s > BAY - 0.001) {
          const o = face.at(face.flip ? q : p, y0);
          out.pane(face.glass, o, add(face.at(face.flip ? p : q, y0), scale(o, -1)), add(face.at(face.flip ? q : p, y1), scale(o, -1)), tone);
        } else piece(out, face, face.glass, y0, y1, p, q, r, s, tone);
      }
      const line = (y: number, a: number, b: number): void => piece(out, face, "aluminium", y, y + 0.14, a, b, b, a, 1, 0.05);
      if (b0 - a0 > 0.1) line(y0, a0, b0);
    });
  }
  // the uprights, in lengths of six floors so that they follow the curve
  for (let k = Math.ceil(-45 / BAY); k * BAY < 80; k++) {
    const s = k * BAY;
    const inside = (y: number, opened: boolean): boolean => face.spans(y, opened).some(([a, b]) => s > a + 0.05 && s < b - 0.05);
    for (let f = 0; f + 1 < heights.length; ) {
      const opened = open((heights[f]! + heights[f + 1]!) / 2);
      let g = f;
      while (g - f < 6 && g + 1 < heights.length && open((heights[g]! + heights[g + 1]!) / 2) === opened && inside(heights[g]!, opened) && inside(heights[g + 1]!, opened)) g++;
      if (g > f) out.rib("aluminium", face.at(s, heights[f]!), face.at(s, heights[g]!), 0.07, 0.07, face.out);
      f = Math.max(g, f + 1);
    }
  }
}

/** The face as flat stripes, for seeing from far off. */
function far(out: Builder, face: Face): void {
  const stops = [0, 80, 160, 240, 320, 390, SILL, HEAD, ROOF];
  for (let n = 0; n + 1 < stops.length; n++) {
    const [y0, y1] = [stops[n]!, stops[n + 1]!];
    const opened = open((y0 + y1) / 2);
    const high = face.spans(y1, opened);
    face.spans(y0, opened).forEach(([a, b], i) => {
      const [c, d] = high[i]!;
      if (Math.max(b - a, d - c) < 4) return;
      const corners: [Vec3, Vec3, Vec3, Vec3] = face.flip ? [face.at(b, y0), face.at(a, y0), face.at(c, y1), face.at(d, y1)] : [face.at(a, y0), face.at(b, y0), face.at(d, y1), face.at(c, y1)];
      striped(out, corners, { glass: "farSlate", line: "farSlateLine", share: 0.3 }, Math.max(1, Math.round((y1 - y0) / 16)), 0, face.cutFace ? 1 : 0.86);
    });
  }
}

/** The dark double slits of the plant floors, and the rows of windows of the two lower sky decks. */
function slits(out: Builder, face: Face, detail: Detail): void {
  if (!face.slit) return;
  const [from, to] = face.slit;
  const band = (y: number, high: number, material: MaterialName): void => {
    const [[a, b]] = face.spans(y, false) as [readonly [number, number]];
    if (b - a < 6) return;
    const [p, q] = [a + (b - a) * from, a + (b - a) * to];
    // far off the slits stand well clear of the stripes, so that a flat drawing lays them on top
    piece(out, face, material, y, y + high, p, q, q, p, 1, detail === "full" ? 0.14 : 1.5);
  };
  for (const y of [57, 114, 170, 227, 281, 334, 394]) {
    band(y, detail === "full" ? 0.7 : 1.6, "anodized");
    if (detail === "full") band(y + 2.6, 0.7, "anodized");
  }
  if (face.cutFace) band(423, 2.6, detail === "full" ? "glassSmoke" : "farSilver");
}

/** The inside of the opening: its leaning sides, the deck at its foot and the underside of the bridge at its head. */
function aperture(out: Builder, detail: Detail): void {
  const full = detail === "full";
  const depth = (y: number): number => CORNER - cut(y);
  for (const side of [1, -1]) {
    const at = (y: number, z: number): Vec3 => [side * opening(y), y, z];
    const steps = full ? 8 : 1;
    for (let i = 0; i < steps; i++) {
      const [y0, y1] = [SILL + ((HEAD - SILL) * i) / steps, SILL + ((HEAD - SILL) * (i + 1)) / steps];
      const [a, b, c, d] = [at(y0, -depth(y0)), at(y0, depth(y0)), at(y1, depth(y1)), at(y1, -depth(y1))];
      // the side looks into the opening
      if (side > 0) out.quad(full ? "glassSmoke" : "farSilver", a, b, c, d);
      else out.quad(full ? "glassSmoke" : "farSilver", b, a, d, c);
      if (full) out.stick("aluminium", at(y0, -depth(y0)), at(y0, depth(y0)), 0.18);
    }
  }
  const [w0, w1] = [depth(SILL), depth(HEAD)];
  out.quad("cladding", [-NARROW, SILL, w0], [NARROW, SILL, w0], [NARROW, SILL, -w0], [-NARROW, SILL, -w0]);
  out.quad("louvre", [-WIDE, HEAD, -w1], [WIDE, HEAD, -w1], [WIDE, HEAD, w1], [-WIDE, HEAD, w1]);
  // the windows of the bridge of the hundredth floor, and the rails of the deck below
  for (const side of [1, -1]) {
    const at = (x: number, y: number): Vec3 => [x, y, side * (depth(y) + 0.2)];
    const band: [Vec3, Vec3, Vec3, Vec3] = [at(-side * 27, 472), at(side * 27, 472), at(side * 27, 476), at(-side * 27, 476)];
    out.quad(full ? "glassSmoke" : "farSilver", ...band);
    if (!full) continue;
    for (let x = -27; x <= 27; x += 2.25) out.stick("aluminium", at(x, 472), at(x, 476), 0.18);
    for (const y of [471.6, 476.4]) out.stick("aluminium", at(-27, y), at(27, y), 0.5);
    for (let x = -22; x <= 22; x += 1.6) out.stick("aluminium", at(x, SILL), at(x, SILL + 1.5), 0.08);
    out.stick("aluminium", at(-23, SILL + 1.5), at(23, SILL + 1.5), 0.18);
  }
}

/** The curving seams where the cut faces meet the square ones, and the edges of the sharp corners. */
function edges(out: Builder, detail: Detail): void {
  const full = detail === "full";
  const step = full ? 12 : 82;
  for (const [sx, sz] of [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ] as const) {
    const seam = (y: number): Vec3 => [sx * cut(y), y, sz * (CORNER - cut(y))];
    for (let y = 0; y < ROOF - 0.1; y += step) {
      // the first length starts a little up, inside the stone foot
      const [a, b] = [seam(Math.max(1, y)), seam(Math.min(ROOF, y + step))];
      if (full) out.stick("aluminium", a, b, 0.55);
      else out.rib("cladding", a, b, 0.9, 0.3, [sx, 0, sz]);
    }
    const tip: Vec3 = [sx * TRIMMED, 0, sz * (CORNER - TRIMMED)];
    if (full) out.stick("aluminium", tip, add(tip, [0, ROOF, 0]), 0.4);
    else out.rib("cladding", tip, add(tip, [0, ROOF, 0]), 0.7, 0.3, [sx, 0, sz]);
  }
}

/** The stone foot: piers round the tower, the lintel over them and the low wing that curves along one side. */
function foot(out: Builder, detail: Detail): void {
  const full = detail === "full";
  const corners: readonly Point[] = [
    [42, 0],
    [0, 42],
    [-42, 0],
    [0, -42],
  ];
  corners.forEach(([ax, az], i) => {
    const [bx, bz] = corners[(i + 1) % 4]!;
    const at = (t: number, y: number): Vec3 => [ax + (bx - ax) * t, y, az + (bz - az) * t];
    const outward: Vec3 = [Math.sign(ax + bx) * HALF, 0, Math.sign(az + bz) * HALF];
    out.stick("limestone", at(0, 19), at(1, 19), 3, 2.2);
    const piers = full ? 9 : 4;
    for (let p = 0; p <= piers; p++) out.stick("limestone", at(p / piers, 0), at(p / piers, 18), 1.8, 1.8, outward);
  });
  // the wing: a curved block of five floors against the side of the tower
  const [floors, bays] = [5, full ? 36 : 8];
  const way = (r: number, i: number, y: number): Vec3 => {
    const a = -0.5 + (i / bays) * 2.2;
    return [6 + r * Math.cos(a), y, -6 + r * Math.sin(a)];
  };
  for (let i = 0; i < bays; i++) {
    for (let f = 0; f < floors; f++) {
      const [y0, y1] = [f * 4.4, (f + 1) * 4.4];
      out.quad(f ? (full ? "glassSmoke" : "farSlate") : "limestone", way(62, i + 1, y0), way(62, i, y0), way(62, i, y1), way(62, i + 1, y1));
      if (full) out.stick("limestone", way(62.3, i, y1), way(62.3, i + 1, y1), 0.8, 1);
    }
    if (full) out.stick("limestone", way(62.3, i, 0), way(62.3, i, floors * 4.4), 0.5);
    out.quad("roof", way(46, i, 22), way(46, i + 1, 22), way(62, i + 1, 22), way(62, i, 22));
    out.quad("limestone", way(46, i, 0), way(46, i + 1, 0), way(46, i + 1, 22), way(46, i, 22));
  }
  for (const i of [0, bays]) {
    const [a, b] = [way(46, i, 0), way(62, i, 0)];
    const [c, d] = [way(62, i, 22), way(46, i, 22)];
    if (i) out.quad("limestone", b, a, d, c);
    else out.quad("limestone", a, b, c, d);
  }
}

function build(detail: Detail): Mesh {
  const full = detail === "full";
  const out = new Builder();
  FACES.forEach((face, i) => {
    if (full) glaze(out, face, i);
    else far(out, face);
    slits(out, face, detail);
  });
  edges(out, detail);
  aperture(out, detail);
  foot(out, detail);
  // the roof: a long flat blade, its parapet and the cradle that cleans the glass
  const [half, depth] = [cut(ROOF), CORNER - cut(ROOF)];
  const roof: Vec3[] = [
    [TRIMMED, ROOF, CORNER - TRIMMED],
    [TRIMMED, ROOF, -(CORNER - TRIMMED)],
    [half, ROOF, -depth],
    [-half, ROOF, -depth],
    [-TRIMMED, ROOF, -(CORNER - TRIMMED)],
    [-TRIMMED, ROOF, CORNER - TRIMMED],
    [-half, ROOF, depth],
    [half, ROOF, depth],
  ];
  for (let i = 1; i + 1 < roof.length; i++) out.tri("cladding", roof[0]!, roof[i]!, roof[i + 1]!);
  roof.forEach((p, i) => {
    out.stick("aluminium", p, roof[(i + 1) % roof.length]!, 0.6, 1.2);
  });
  for (const x of [-24, 20]) {
    out.box("cladding", [x - 2.5, ROOF, -1.6], [x + 2.5, ROOF + 1.8, 1.6]);
    out.stick("cladding", [x, ROOF + 1.8, 0], [x + 6, ROOF + 2.05, 0], 0.5);
  }
  return out.done();
}

export const shanghaiWorldFinancialCenter: Landmark = {
  id: "shanghai-world-financial-center",
  name: { en: "Shanghai World Financial Center", ja: "上海環球金融中心" },
  place: { en: "Shanghai, China", ja: "中国・上海" },
  year: 2008,
  height: 494.3,
  heights: { architectural: 492, floor: 474 },
  heightSource: { en: "CTBUH: 494.3 m to the tip, architectural height 492 m, highest floor 474 m", ja: "高層ビル・都市居住協議会（CTBUH）：先端まで494.3m、建築上の高さ492m、最上階474m" },
  at: { lon: 121.5030, lat: 31.2366 },
  turn: 310,
  shape: {
    licence: { en: "Made for this package (MIT), traced from photographs", ja: "写真をなぞって、このパッケージ用に作成（MITライセンス）" },
    credit: { en: "Traced from photographs by Jakub Hałun and Bechology (CC BY 4.0) and Balon Greyjoy (CC0), Wikimedia Commons; no image is included", ja: "Jakub HałunとBechology（CC BY 4.0）、Balon Greyjoy（CC0）の写真（ウィキメディア・コモンズ）をなぞって作成。画像は含まれません" },
    basedOn: { en: "The cut faces, opening, slits, roof and foot from photographs, scaled to the published heights", ja: "削られた曲面、開口部、細いすき間、屋上、足元は写真から取り、公表されている高さに合わせています" },
  },
  tags: ["skyscraper", "glass", "asia"],
  status: "real",
  setting: { surroundings: "waterfront", light: "crown", lamp: "#dfe8ff" },
  build,
};
