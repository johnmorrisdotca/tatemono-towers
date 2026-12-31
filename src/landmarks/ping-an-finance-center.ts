// Ping An Finance Center: a square tower that flares at the foot and draws in to an eight-sided crown. On each face a broad glass bay with steel uprights
// stands between two stainless super columns; behind them the corner zones are set back and crossed by thin diagonals. Traced from photographs
// (NOTICE.md).
import { Builder, type Mesh } from "../mesh.ts";
import { striped } from "../parts/facade.ts";
import type { MaterialName } from "../materials.ts";
import type { Detail, Landmark } from "../types.ts";
import { hash, type Vec3 } from "../vec.ts";

const TOP = 599.1;
/** Where the set-back corners end, the top of the entrance hall, and one floor. */
const [SHOULDER, LOBBY, FLOOR] = [575, 24, 4.9];
/** How far the corner zones are set back, how far the columns stand proud, and how wide the corner strip looks from the front. */
const [SET, PROUD, STRIP] = [1.8, 0.7, 5.2];

/** Going up: the height, half the width, and the half widths to the outer and inner edges of the super columns. */
const PROFILE: readonly (readonly [number, number, number, number])[] = [
  [0, 42, 22.1, 15.8],
  [60, 39.5, 21.9, 15.6],
  [130, 37.7, 21.8, 15.6],
  [200, 35.6, 21.7, 15.5],
  [300, 35, 21.6, 15.4],
  [420, 34.5, 21.5, 15.2],
  [490, 32.5, 20.3, 14.2],
  [520, 29.5, 19.5, 13.6],
  [545, 27, 18.8, 13],
  [SHOULDER, 23, 16.8, 11.5],
  [585, 19.5, 14.8, 10.5],
  [592, 16.5, 13.4, 9.5],
  [TOP, 13, 7.9, 5.5],
];

/** The louvred plant floors, from and to. */
const PLANT: readonly (readonly [number, number])[] = [[58, 70], [128, 140], [178, 191], [251, 265], [335, 349], [417, 431], [494, 508], [565, 576]];
/** The diagonals of a corner zone: the height, and how far from the column (0) to the corner strip (1). */
const BRACE: readonly (readonly [number, number])[] = [
  [0, 0],
  [45, 1],
  [60, 1],
  [120, 0],
  [150, 0],
  [237, 1],
  [252, 1],
  [328, 0],
  [369, 0],
  [435, 1],
  [490, 0],
  [545, 1],
];

function at(y: number): { wide: number; outer: number; inner: number } {
  let i = 0;
  while (i + 2 < PROFILE.length && y > PROFILE[i + 1]![0]) i++;
  const [a, b] = [PROFILE[i]!, PROFILE[i + 1]!];
  const t = (y - a[0]) / (b[0] - a[0]);
  return { wide: a[1] + (b[1] - a[1]) * t, outer: a[2] + (b[2] - a[2]) * t, inner: a[3] + (b[3] - a[3]) * t };
}

/** A place on one of the four faces: across (to the viewer's right), up, and out from the middle of the tower. */
const place = (face: number, u: number, y: number, w: number): Vec3 =>
  face === 0 ? [u, y, w] : face === 1 ? [w, y, -u] : face === 2 ? [-u, y, -w] : [-w, y, u];
const outOf = (face: number): Vec3 => place(face, 0, 0, 1);

type Edge = (y: number) => [number, number];

/** A strip of wall between two edges, each given as across and out at a height, from one height to another. */
function wall(out: Builder, face: number, material: MaterialName, left: Edge, right: Edge, y0: number, y1: number, shade = 1): void {
  const [[a, aw], [b, bw], [c, cw], [d, dw]] = [left(y0), right(y0), right(y1), left(y1)];
  out.quad(material, place(face, a, y0, aw), place(face, b, y0, bw), place(face, c, y1, cw), place(face, d, y1, dw), shade);
}

function stops(from: number, to: number, step: number): number[] {
  const count = Math.max(1, Math.round((to - from) / step));
  return Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);
}

/** The glass of one face: the broad bay with its uprights and floor lines, and the plant floors. */
function bay(out: Builder, face: number): void {
  const BAYS = 9;
  const edge =
    (k: number): Edge =>
    (y) => {
      const { wide, inner } = at(y);
      return [-inner + (2 * inner * k) / BAYS, wide];
    };
  const floors = stops(LOBBY, SHOULDER, FLOOR);
  for (let f = 0; f + 1 < floors.length; f++) {
    const [y0, y1] = [floors[f]!, floors[f + 1]!];
    const plant = PLANT.some(([a, b]) => (y0 + y1) / 2 >= a && (y0 + y1) / 2 <= b);
    for (let k = 0; k < BAYS; k++) wall(out, face, plant ? "louvre" : "glassSilver", edge(k), edge(k + 1), y0, y1, 0.99 + 0.02 * hash(41 + face, k, f));
    const line: Edge = (y) => [-at(y).inner, at(y).wide + 0.07];
    const end: Edge = (y) => [at(y).inner, at(y).wide + 0.07];
    wall(out, face, "frame", line, end, y0, y0 + 0.22);
  }
  const lengths = stops(LOBBY, SHOULDER, 30);
  for (let k = 1; k < BAYS; k++)
    for (let i = 0; i + 1 < lengths.length; i++) {
      const [y0, y1] = [lengths[i]!, lengths[i + 1]!];
      out.rib("steelWarm", place(face, edge(k)(y0)[0], y0, edge(k)(y0)[1]), place(face, edge(k)(y1)[0], y1, edge(k)(y1)[1]), 1, 0.55, outOf(face));
    }
}

/** The two super columns of one face, stainless, with their grooves and joints. */
function columns(out: Builder, face: number): void {
  const heights = stops(0, SHOULDER, 25);
  for (const side of [1, -1]) {
    const inner: Edge = (y) => [side * at(y).inner, at(y).wide + PROUD];
    const outer: Edge = (y) => [side * at(y).outer, at(y).wide + PROUD];
    const root: Edge = (y) => [side * at(y).inner, at(y).wide];
    const back: Edge = (y) => [side * at(y).outer, at(y).wide - SET];
    const [left, right] = side > 0 ? [inner, outer] : [outer, inner];
    for (let i = 0; i + 1 < heights.length; i++) {
      const [y0, y1] = [heights[i]!, heights[i + 1]!];
      wall(out, face, "steelWarm", left, right, y0, y1);
      if (side > 0) {
        wall(out, face, "steelWarm", outer, back, y0, y1, 0.8);
        wall(out, face, "steelWarm", root, inner, y0, y1, 0.8);
      } else {
        wall(out, face, "steelWarm", back, outer, y0, y1, 0.8);
        wall(out, face, "steelWarm", inner, root, y0, y1, 0.8);
      }
      for (const share of [0.3, 0.55, 0.8]) {
        const groove = (y: number): Vec3 => place(face, side * (at(y).inner + (at(y).outer - at(y).inner) * share), y, at(y).wide + PROUD);
        out.rib("steelShade", groove(y0), groove(y1), 0.22, 0.12, outOf(face));
      }
    }
    for (let y = 36; y < SHOULDER; y += 39.2) wall(out, face, "frame", (v) => [left(v)[0], left(v)[1] + 0.06], (v) => [right(v)[0], right(v)[1] + 0.06], y, y + 0.35);
  }
}

/** The set-back corner zones of one face with their diagonals, and the striped strip that turns the corner to the right. */
function corners(out: Builder, face: number): void {
  const floors = stops(0, SHOULDER, FLOOR);
  const zone = (side: number, share: number): Edge => {
    return (y) => {
      const { wide, outer } = at(y);
      return [side * (outer + (wide - STRIP - outer) * share), wide - SET];
    };
  };
  for (const side of [1, -1]) {
    for (let f = 0; f + 1 < floors.length; f++) {
      const [y0, y1] = [floors[f]!, floors[f + 1]!];
      // the glass nearest the column turns darker high up, where it folds back
      const dark = y0 > 440 ? 0.66 : 0.92;
      for (const [from, to, shade] of [
        [0, 0.45, dark],
        [0.45, 1, 0.92],
      ] as const) {
        const [left, right] = side > 0 ? [zone(side, from), zone(side, to)] : [zone(side, to), zone(side, from)];
        wall(out, face, "glassSilver", left, right, y0, y1, shade + 0.02 * hash(43 + face, side + f, f));
      }
      const [left, right] = side > 0 ? [zone(side, 0), zone(side, 1)] : [zone(side, 1), zone(side, 0)];
      wall(out, face, "frame", (y) => [left(y)[0], left(y)[1] + 0.06], (y) => [right(y)[0], right(y)[1] + 0.06], y0, y0 + 0.3);
    }
    for (const share of [0.25, 0.5, 0.75])
      for (let i = 0; i + 1 < PROFILE.length && PROFILE[i]![0] < SHOULDER; i++) {
        const [y0, y1] = [PROFILE[i]![0], PROFILE[i + 1]![0]];
        const post = (y: number): Vec3 => place(face, zone(side, share)(y)[0], y, zone(side, share)(y)[1]);
        out.rib("steelShade", post(y0), post(y1), 0.16, 0.2, outOf(face));
      }
    for (let j = 0; j + 1 < BRACE.length; j++) {
      const [[y0, s0], [y1, s1]] = [BRACE[j]!, BRACE[j + 1]!];
      const point = (t: number): Vec3 => {
        const y = y0 + (y1 - y0) * t;
        const [u, w] = zone(side, 0.04 + 0.92 * (s0 + (s1 - s0) * t))(y);
        return place(face, u, Math.max(0.8, y), w);
      };
      for (let i = 0; i < 4; i++) out.rib("steelWarm", point(i / 4), point((i + 1) / 4), 1.1, 0.55, outOf(face));
    }
  }
  // the corner strip: from this face's zone round to the next one's
  const near: Edge = (y) => [at(y).wide - STRIP, at(y).wide - SET];
  const beyond: Edge = (y) => [at(y).wide - SET, at(y).wide - STRIP];
  const heights = stops(0, SHOULDER, 25);
  const way = outOf(face);
  const next = outOf((face + 1) % 4);
  const slant: Vec3 = [(way[0] + next[0]) * Math.SQRT1_2, 0, (way[2] + next[2]) * Math.SQRT1_2];
  for (let i = 0; i + 1 < heights.length; i++) {
    const [y0, y1] = [heights[i]!, heights[i + 1]!];
    wall(out, face, "steelWarm", near, beyond, y0, y1, 0.92);
    for (const t of [0.2, 0.4, 0.6, 0.8]) {
      const groove = (y: number): Vec3 => {
        const [[a, aw], [b, bw]] = [near(y), beyond(y)];
        return place(face, a + (b - a) * t, y, aw + (bw - aw) * t);
      };
      out.rib("steelShade", groove(y0), groove(y1), 0.2, 0.1, slant);
    }
  }
}

/** The crown: the eight sides drawing in, the open rim with its folded fins, and the roof inside. */
function crown(out: Builder): void {
  const rows = [SHOULDER, 579.5, 584, 588, 592, 595.5, TOP];
  const left: Edge = (y) => [-at(y).outer, at(y).wide];
  const right: Edge = (y) => [at(y).outer, at(y).wide];
  for (let face = 0; face < 4; face++) {
    for (let i = 0; i + 1 < rows.length; i++) {
      const [y0, y1] = [rows[i]!, rows[i + 1]!];
      const open = y0 >= 592;
      const column = (side: number): [Edge, Edge] => {
        const a: Edge = (y) => [side * at(y).inner, at(y).wide + (open ? 0 : PROUD)];
        const b: Edge = (y) => [side * at(y).outer, at(y).wide + (open ? 0 : PROUD)];
        return side > 0 ? [a, b] : [b, a];
      };
      for (const side of [1, -1]) wall(out, face, "steelWarm", ...column(side), y0, y1);
      const bayLeft: Edge = (y) => [-at(y).inner, at(y).wide];
      const bayRight: Edge = (y) => [at(y).inner, at(y).wide];
      // the bay carries on up to the rim, with one more louvred floor
      if (!open) {
        wall(out, face, y0 === 579.5 ? "louvre" : "glassSilver", bayLeft, bayRight, y0, y1);
        wall(out, face, "frame", (y) => [bayLeft(y)[0], bayLeft(y)[1] + 0.07], (y) => [bayRight(y)[0], bayRight(y)[1] + 0.07], y0, y0 + 0.22);
        for (let k = 1; k < 9; k++) {
          const post = (y: number): Vec3 => place(face, at(y).inner * ((2 * k) / 9 - 1), y, at(y).wide);
          out.rib("steelWarm", post(y0), post(y1), 1, 0.55, outOf(face));
        }
      }
      // the sloping shoulder round to the next face
      const corner: Edge = (y) => [at(y).wide, at(y).outer];
      wall(out, face, open ? "steelWarm" : "glassSilver", right, corner, y0, y1, 0.85);
      // the inside of the rim, seen over the far wall
      if (open) wall(out, face, "steelShade", (y) => [right(y)[0], right(y)[1] - 0.6], (y) => [left(y)[0], left(y)[1] - 0.6], y0, y1, 0.6);
    }
    // the folded fins across the open rim
    const FINS = 9;
    for (let k = 0; k < FINS; k++) {
      const u = (at(594).inner * 2 * (k + 0.5)) / FINS - at(594).inner;
      out.stick("steelWarm", place(face, u, 591.5, at(592).wide - 0.3), place(face, u, 596.5, at(596.5).wide - 0.9), 0.7);
    }
    out.rib("steelWarm", place(face, -at(592).outer, 592, at(592).wide), place(face, at(592).outer, 592, at(592).wide), 0.8, 0.4, outOf(face));
    // the rim's top edge, kept just inside the height
    out.rib("steelWarm", place(face, -at(598.6).outer, 598.6, at(598.6).wide), place(face, at(598.6).outer, 598.6, at(598.6).wide), 0.7, 0.3, outOf(face));
  }
  // the roof inside, and the ledge where the set-back corners end
  for (const y of [SHOULDER, 591]) {
    const { wide, outer } = at(y);
    const ring = [0, 1, 2, 3].flatMap((face) => [place(face, -outer, y, wide - 0.5), place(face, outer, y, wide - 0.5)]);
    for (let k = 0; k < ring.length; k++) out.tri("roof", [0, y, 0], ring[k]!, ring[(k + 1) % ring.length]!);
  }
  for (let face = 0; face < 4; face++) {
    const { wide, outer } = at(SHOULDER);
    const points = [place(face, outer, SHOULDER, wide - SET), place(face, wide - STRIP, SHOULDER, wide - SET), place(face, wide - SET, SHOULDER, wide - STRIP), place((face + 1) % 4, -outer, SHOULDER, wide - SET)];
    const hub = place(face, outer, SHOULDER, outer);
    for (let k = 0; k + 1 < points.length; k++) out.tri("roof", hub, points[k]!, points[k + 1]!);
  }
}

/** The tall entrance hall behind its uprights, and the canopy over each way in. */
function foot(out: Builder, face: number): void {
  const left: Edge = (y) => [-at(y).inner, at(y).wide - 0.8];
  const right: Edge = (y) => [at(y).inner, at(y).wide - 0.8];
  wall(out, face, "glassSmoke", left, right, 0, LOBBY);
  for (let k = 0; k <= 9; k++) {
    const u = (y: number): number => (at(y).inner * (2 * k - 9)) / 9;
    out.stick("steelWarm", place(face, u(0), 0.03, at(0).wide), place(face, u(LOBBY), LOBBY, at(LOBBY).wide), 0.7);
  }
  out.rib("steelWarm", place(face, left(LOBBY)[0], LOBBY, at(LOBBY).wide), place(face, right(LOBBY)[0], LOBBY, at(LOBBY).wide), 1.6, 1.2, outOf(face));
  const w = at(15).wide;
  const [a, b] = [place(face, -13, 14.6, w - 1.5), place(face, 13, 15.6, w + 6)];
  out.box("steelWarm", [Math.min(a[0], b[0]), a[1], Math.min(a[2], b[2])], [Math.max(a[0], b[0]), b[1], Math.max(a[2], b[2])]);
}

/** The whole tower as flat stripes, for seeing from far off. */
function far(out: Builder): void {
  const heights = [0, 130, 200, 300, 420, 490, 545, SHOULDER];
  for (let face = 0; face < 4; face++) {
    for (let i = 0; i + 1 < heights.length; i++) {
      const [y0, y1] = [heights[i]!, heights[i + 1]!];
      const [low, high] = [at(y0), at(y1)];
      const sheet = (a: number, b: number, c: number, d: number, set: number, columns: number, shade: number): void =>
        striped(
          out,
          [place(face, a, y0, low.wide - set), place(face, b, y0, low.wide - set), place(face, c, y1, high.wide - set), place(face, d, y1, high.wide - set)],
          { glass: "farSilver", line: "steelWarm", share: 0.3 },
          columns ? 0 : Math.round((y1 - y0) / 35),
          columns,
          shade,
        );
      sheet(-low.inner, low.inner, high.inner, -high.inner, 0, 8, 1);
      for (const side of [1, -1]) {
        const flip = (p: number, q: number): [number, number] => (side > 0 ? [p, q] : [q, p]);
        const [a, b] = flip(side * low.outer, side * (low.wide - STRIP));
        const [d, c] = flip(side * high.outer, side * (high.wide - STRIP));
        sheet(a, b, c, d, SET, 0, 0.86);
        const [e, f] = flip(side * low.inner, side * low.outer);
        const [h, g] = flip(side * high.inner, side * high.outer);
        out.quad("steelWarm", place(face, e, y0, low.wide + PROUD), place(face, f, y0, low.wide + PROUD), place(face, g, y1, high.wide + PROUD), place(face, h, y1, high.wide + PROUD));
      }
      out.quad("steelWarm", place(face, low.wide - STRIP, y0, low.wide - SET), place(face, low.wide - SET, y0, low.wide - STRIP), place(face, high.wide - SET, y1, high.wide - STRIP), place(face, high.wide - STRIP, y1, high.wide - SET), 0.92);
    }
    for (const [from, to] of PLANT.slice(1, -1))
      wall(out, face, "louvre", (y) => [-at(y).inner, at(y).wide + 0.3], (y) => [at(y).inner, at(y).wide + 0.3], from, to);
    for (const side of [1, -1])
      for (let j = 0; j + 1 < BRACE.length; j += 2) {
        const end = ([y, share]: readonly [number, number]): Vec3 => {
          const { wide, outer } = at(y);
          return place(face, side * (outer + (wide - STRIP - outer) * share), Math.max(0.8, y), wide - SET);
        };
        out.rib("steelWarm", end(BRACE[j + 1]!), end(BRACE[Math.min(BRACE.length - 1, j + 2)]!), 1.2, 0.5, outOf(face));
      }
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  if (detail === "full") {
    for (let face = 0; face < 4; face++) {
      bay(out, face);
      columns(out, face);
      corners(out, face);
      foot(out, face);
    }
  } else far(out);
  crown(out);
  return out.done();
}

/** The Ping An Finance Center as it stands. */
export const pingAnFinanceCenter: Landmark = {
  id: "ping-an-finance-center",
  name: { en: "Ping An Finance Center", ja: "平安国際金融センター" },
  place: { en: "Shenzhen, China", ja: "中国・深圳" },
  year: 2017,
  height: TOP,
  heights: { architectural: TOP, floor: 555.6 },
  heightSource: { en: "CTBUH, the council that keeps tall-building records: 599.1 m to the top, highest floor 555.6 m", ja: "高層ビル・都市居住協議会（CTBUH）：最上部まで599.1m、最上階555.6m" },
  at: { lon: 114.0503, lat: 22.5367 },
  turn: 180,
  shape: {
    licence: { en: "Made for this package (MIT), traced from photographs", ja: "写真をなぞって、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Dinkun Chen (CC BY-SA 4.0), Wikimedia Commons; no image is included",
      ja: "Dinkun Chen（CC BY-SA 4.0）の写真（ウィキメディア・コモンズ）をなぞって作成。画像は含まれません",
    },
    basedOn: {
      en: "Outline, super columns, braces, plant floors and crown from photographs, corrected for the camera's tilt and scaled to the published heights",
      ja: "輪郭、太い柱、筋交い、設備階、最上部は写真から取り、カメラの傾きを直して公表されている高さに合わせています",
    },
  },
  tags: ["skyscraper", "steel", "glass", "asia"],
  status: "real",
  setting: { surroundings: "city", light: "crown", lamp: "#ffbb55" },
  build,
};
