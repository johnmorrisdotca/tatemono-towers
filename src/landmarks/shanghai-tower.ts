// Shanghai Tower: a glass skin on the plan of a triangle with round corners and a V-shaped notch in one of them, turning 120 degrees and drawing in to
// 55.86 per cent as it rises, cut off by a rising parapet. The plan, the turn and the taper are the architect's published construction; the zone levels
// are traced from the published elevation and photographs (NOTICE.md).
import { Builder, type Mesh } from "../mesh.ts";
import type { MaterialName } from "../materials.ts";
import { striped } from "../parts/facade.ts";
import type { Detail, Landmark } from "../types.ts";
import { add, hash, scale, sub, unit, type Vec3 } from "../vec.ts";

/** The published plan: sides on circles of radius `side` whose middles stand `out` from the middle of the tower, towards the corner across from each. */
const PLAN = { side: 88.38, out: 47.565, tip: 50.75 };
/** The round of each corner, which joins the two sides either side of it without a break. */
const CORNER = (() => {
  const { side, out, tip } = PLAN;
  const middle = (out ** 2 - (side - tip) ** 2) / (2 * (side - tip) - out);
  return { middle, round: tip - middle };
})();
/** The notch, at the corner a third of a turn and more round from the first: half its mouth, in degrees, and how far out its root stands. */
const NOTCH = { at: 240, half: 7, root: 44.2 };
/** How the plan turns and draws in: all of 120 degrees and down to 55.86 per cent between the level it is set at and 605 m. */
const DRAW = { from: 45, to: 605, turn: 120, keep: 0.5586 };
/** Which way the first corner points, so that the notch crosses the front in the middle of the tower's height, as it does in the reference views. */
const FACING = 78;
/** The plant floors at the foot and head of each zone, from the published elevation. */
const BANDS = [
  [27.7, 38.5],
  [92, 105],
  [163, 174],
  [232.6, 245],
  [308, 320],
  [382, 394],
  [460, 472],
  [535.5, 548],
] as const;
const [ROOF, LOW, HIGH] = [582, 604, 632];
/** The climbing edge stops this far under the top, which the post at its high end makes up. */
const COPE = 1;
/** How far round from the notch the edge reaches its highest, as a share of the whole way. */
const CLIMB = 0.34;

const RAD = Math.PI / 180;

/** How far out the plan stands at `angle` degrees from the first corner. */
function reach(angle: number): number {
  const { side, out } = PLAN;
  const { middle, round } = CORNER;
  // the angle from the nearest corner, and whether it is on the round of it or the side beyond
  const off = ((((angle + 60) % 120) + 120) % 120) - 60;
  // where the round of the first corner meets the side beside it: on the line from that side's middle through the round's
  const [sx, sy] = [out * Math.cos(120 * RAD), out * Math.sin(120 * RAD)];
  const long = Math.hypot(middle - sx, sy);
  const end = Math.atan2(sy - (sy * side) / long, sx + ((middle - sx) * side) / long) / RAD;
  const a = off * RAD;
  if (Math.abs(off) <= Math.abs(end)) {
    const along = middle * Math.cos(a);
    return along + Math.sqrt(along ** 2 - middle ** 2 + round ** 2);
  }
  // the side lies on the circle whose middle is towards the corner across from it
  const across = (off > 0 ? -120 : 120) * RAD;
  const along = out * Math.cos(across - a);
  return along + Math.sqrt(along ** 2 - out ** 2 + side ** 2);
}

type Spoke = [angle: number, reach: number];

/** The outline at the level it is set at, going round anticlockwise from one lip of the notch to the other, and then into its root. */
function outline(sides: number): Spoke[] {
  const [from, to] = [NOTCH.at + NOTCH.half, NOTCH.at - NOTCH.half + 360];
  const fine = 720;
  const walk: [number, number, number][] = [];
  let long = 0;
  for (let i = 0; i <= fine; i++) {
    const angle = from + ((to - from) * i) / fine;
    const r = reach(angle);
    const last = walk[walk.length - 1];
    if (last) long += Math.hypot(r * Math.cos(angle * RAD) - last[1] * Math.cos(last[0] * RAD), r * Math.sin(angle * RAD) - last[1] * Math.sin(last[0] * RAD));
    walk.push([angle, r, long]);
  }
  const points: Spoke[] = [];
  let at = 0;
  for (let i = 0; i <= sides; i++) {
    const want = (long * i) / sides;
    while (at < walk.length - 1 && walk[at]![2] < want) at++;
    points.push([walk[at]![0], walk[at]![1]]);
  }
  points.push([NOTCH.at + 360, NOTCH.root]);
  return points;
}

/** A point of the skin at height `y`: the outline's point, drawn in and turned as far as that height has it, and `proud` metres further out. */
function skin([angle, r]: Spoke, y: number, proud = 0): Vec3 {
  const up = (y - DRAW.from) / (DRAW.to - DRAW.from);
  const a = (FACING + angle - DRAW.turn * up) * RAD;
  const far = r * DRAW.keep ** up + proud;
  return [far * Math.cos(a), y, -far * Math.sin(a)];
}

/** Where the floors lie between two levels, about `high` metres apart. */
const floors = (from: number, to: number, high: number): number[] => {
  const n = Math.max(1, Math.round((to - from) / high));
  return Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
};

/** A pane of the skin from one point of the outline to the next, between two levels. */
function pane(out: Builder, material: MaterialName, a: Spoke, b: Spoke, y0: number, y1: number, shade = 1, proud = 0): void {
  const p = skin(a, y0, proud);
  out.pane(material, p, sub(skin(b, y0, proud), p), sub(skin(a, y1, proud), p), shade);
}

const FAR = { glass: "farSage", line: "farSageLine", share: 0.35 } as const;

/** A ring round the whole skin at one height. */
function ringAt(out: Builder, material: MaterialName, points: Spoke[], y: number, high: number, proud: number): void {
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length]!;
    out.stick(material, skin(a, y, proud), skin(b, y, proud), proud * 2 + 0.2, high);
  });
}

/** An upright on the skin, facing out. */
function upright(out: Builder, material: MaterialName, at: Spoke, y0: number, y1: number, width: number, depth: number): void {
  out.rib(material, skin(at, y0), skin(at, y1), width, depth, unit(sub(skin(at, y0, 1), skin(at, y0))));
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  const sides = full ? 93 : 21;
  const points = outline(sides);
  const count = points.length;
  /** How high the parapet stands: it climbs fast from one lip of the notch, and comes down gently to the other. */
  const crest = (i: number): number => {
    const round = i / sides;
    const top = HIGH - COPE;
    return round < CLIMB ? LOW + (top - LOW) * Math.sin((round / CLIMB) * (Math.PI / 2)) : top - 13 * ((round - CLIMB) / (1 - CLIMB)) ** 1.4;
  };
  // the two walls of the notch are the last two sides, down in shadow
  const tone = (edge: number, f: number): number => (edge >= sides ? 0.78 : (0.97 + 0.05 * hash(470, 0, f)) * (0.99 + 0.02 * hash(472, edge, f)));

  // the lobby, tall, and the floors of the nine zones up to the roof of the top one
  const levels = [0, 14, ...BANDS.flat(), ROOF];
  const all: number[] = [0];
  for (let k = 1; k < levels.length; k++) all.push(...floors(levels[k - 1]!, levels[k]!, full ? (k === 1 ? 14 : 4.5) : 45).slice(1));
  for (let f = 0; f + 1 < all.length; f++) {
    const [y0, y1] = [all[f]!, all[f + 1]!];
    const plant = BANDS.some(([low, high]) => y0 >= low - 0.1 && y1 <= high + 0.1);
    for (let i = 0; i < count; i++) {
      const [a, b] = [points[i]!, points[(i + 1) % count]!];
      const shade = tone(i, f) * (plant ? 0.78 : 1);
      if (!full) {
        striped(out, [skin(a, y0), skin(b, y0), skin(b, y1), skin(a, y1)], FAR, Math.max(1, Math.round((y1 - y0) / 22)), 0, shade);
        continue;
      }
      pane(out, "glassPale", a, b, y0, y1, shade);
      // each floor's panes lap the ones below: a thin bright line at its foot
      if (f > 0) pane(out, "aluminium", a, b, y0, y0 + 0.55, 0.95, 0.09);
      if (i % 2 === 0) upright(out, "cladding", a, y0 || 0.1, y1, 0.14, 0.12);
    }
  }
  // the dark gap at the foot and head of each plant floor
  for (const [low, high] of BANDS) {
    for (const y of [low, high]) ringAt(out, full ? "blackMetal" : "louvre", points, y, full ? 0.6 : 2, full ? 0.2 : 0.4);
    if (full) ringAt(out, "stainless", points, (low + high) / 2, 0.7, 0.14);
  }
  if (full)
    for (let f = 0; f + 1 < all.length; f++) {
      const [y0, y1] = [all[f]!, all[f + 1]!];
      // the lips of the notch, a bright edge winding up the whole height
      for (const i of [0, sides]) if (f) out.stick("stainless", skin(points[i]!, y0, 0.3), skin(points[i]!, y1, 0.3), 0.7, 0.7);
      if (!f) continue;
      // and the steps of its root, floor by floor
      const root = points[sides + 1]!;
      out.stick("louvre", skin(points[sides]!, y0, 0.1), skin(root, y0, 0.1), 0.35, 0.5);
      out.stick("louvre", skin(root, y0, 0.1), skin(points[0]!, y0, 0.1), 0.35, 0.5);
    }

  // the crown: the skin carried on past the roof, open behind, under its climbing edge
  for (let i = 0; i < count; i++) {
    const [a, b] = [points[i]!, points[(i + 1) % count]!];
    const [ha, hb] = [i > sides ? LOW : crest(i), i >= sides ? LOW : crest(i + 1)];
    const rows = full ? 12 : 1;
    for (let k = 0; k < rows; k++) {
      const [ta, tb] = [k / rows, (k + 1) / rows];
      const corner = (p: Spoke, top: number, t: number, proud: number): Vec3 => skin(p, ROOF + (top - ROOF) * t, proud);
      const face = [corner(a, ha, ta, 0), corner(b, hb, ta, 0), corner(b, hb, tb, 0), corner(a, ha, tb, 0)] as const;
      out.quad(full ? "glassPale" : "farSage", face[0], face[1], face[2], face[3], tone(i, 200 + k));
      // and its back, seen over the edge from across
      const inner = [corner(a, ha, ta, -0.4), corner(b, hb, ta, -0.4), corner(b, hb, tb, -0.4), corner(a, ha, tb, -0.4)] as const;
      out.quad("frame", inner[1], inner[0], inner[3], inner[2]);
      if (full) out.stick("aluminium", face[0], face[1], 0.25, 0.3);
    }
    out.stick("stainless", skin(a, ha, -0.4), skin(b, hb, -0.4), full ? 0.8 : 1.4, full ? 0.9 : 1.6);
    if (full && i % 2 === 0) upright(out, "cladding", a, ROOF, ha, 0.16, 0.12);
  }
  // the roof inside it
  const middle: Vec3 = [0, ROOF - 1, 0];
  for (let i = 0; i < count; i++) out.tri("roof", middle, skin(points[i]!, ROOF - 1, -0.3), skin(points[(i + 1) % count]!, ROOF - 1, -0.3));
  // the edge ends at its highest point, the top of the tower
  const summit = points[Math.round(CLIMB * sides)]!;
  out.stick("stainless", add(skin(summit, HIGH, -0.4), [0, -4, 0]), skin(summit, HIGH, -0.4), 0.8);

  // the observation floor's long window and the rows of slots over it, on the face towards the front
  const faces = (at: Spoke, y: number): boolean => {
    const p = skin(at, y);
    return p[2] > 0 && Math.abs(p[0]) < p[2] * 0.62;
  };
  for (let i = 0; i < sides; i++) {
    const [a, b] = [points[i]!, points[i + 1]!];
    if (faces(a, 562)) {
      pane(out, "anodized", a, b, 558, 570, 1, 0.35);
      for (const y of [558, 570]) out.stick("stainless", skin(a, y, 0.5), skin(b, y, 0.5), 0.6, 0.8);
      if (full) upright(out, "cladding", [a[0], a[1] + 0.7], 558, 570, 0.25, 0.25);
    }
    if (full && faces(a, 590) && i % 2 === 0)
      for (let row = 0; row < 3; row++) {
        const p = skin(a, 583 + row * 6.2, 0.15);
        const q = skin(b, 583 + row * 6.2, 0.15);
        out.pane("anodized", p, scale(sub(q, p), 0.45), [0, 4, 0]);
      }
  }
  podium(out, detail);
  return out.done();
}

/** The low curved wing of shops at its foot, its roof rising and falling. */
function podium(out: Builder, detail: Detail): void {
  const parts = detail === "full" ? 28 : 7;
  const at = (t: number, r: number, y: number): Vec3 => {
    const a = (250 + 100 * t) * RAD;
    return [r * Math.cos(a), y, -r * Math.sin(a)];
  };
  const [near, far] = [50, 68];
  const high = (t: number): number => 15 + 11 * Math.sin(Math.PI * t) ** 1.5 + 3 * Math.sin(Math.PI * 2.4 * t);
  for (let i = 0; i < parts; i++) {
    const [t0, t1] = [i / parts, (i + 1) / parts];
    out.quad("glassBlue", at(t0, far - 2, 0), at(t1, far - 2, 0), at(t1, far, 8), at(t0, far, 8));
    out.quad("gilt", at(t0, far, 8), at(t1, far, 8), at(t1, far - 3, high(t1)), at(t0, far - 3, high(t0)), 0.78 + 0.05 * hash(471, i, 0));
    out.quad("white", at(t0, far - 3, high(t0)), at(t1, far - 3, high(t1)), at(t1, near, high(t1) - 2), at(t0, near, high(t0) - 2));
    out.quad("cladding", at(t1, near, 0), at(t0, near, 0), at(t0, near, high(t0) - 2), at(t1, near, high(t1) - 2));
    if (detail === "full") out.stick("gilt", at(t0, far + 0.1, 8), at(t0, far - 2.9, high(t0)), 0.3, 0.3, undefined, 0.6);
  }
  for (const [t, end] of [
    [0, 1],
    [1, -1],
  ] as const) {
    const ring = [at(t, near, 0), at(t, far - 2, 0), at(t, far, 8), at(t, far - 3, high(t)), at(t, near, high(t) - 2)] as const;
    for (let k = 1; k < 4; k++) {
      if (end > 0) out.tri("cladding", ring[0], ring[k]!, ring[k + 1]!);
      else out.tri("cladding", ring[0], ring[k + 1]!, ring[k]!);
    }
  }
}

export const shanghaiTower: Landmark = {
  id: "shanghai-tower",
  name: { en: "Shanghai Tower", ja: "上海タワー" },
  place: { en: "Shanghai, China", ja: "中国・上海" },
  year: 2015,
  height: 632,
  heights: { architectural: 632, floor: 583.4 },
  heightSource: { en: "CTBUH, the council that keeps tall-building records: 632 m to the tip, highest floor 583.4 m", ja: "高層ビル・都市居住協議会（CTBUH）：先端まで632m、最上階583.4m" },
  at: { lon: 121.5013, lat: 31.2356 },
  turn: 284,
  shape: {
    licence: { en: "Made for this package (MIT), traced from the architect's paper and photographs", ja: "設計者の論文と写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from Gensler's paper on the façade and photographs by Stefan Fussan (CC BY-SA 3.0), Ermell (CC0) and Supanut Arunoprayote (CC BY 4.0), Wikimedia Commons; no image is included",
      ja: "Genslerの外装に関する論文をもとに、Stefan Fussan（CC BY-SA 3.0）、Ermell（CC0）、Supanut Arunoprayote（CC BY 4.0）の写真（ウィキメディア・コモンズ）をなぞって作成。画像は含まれません",
    },
    basedOn: { en: "The published plan, turn and taper, with the zone levels from the published elevation, scaled to the published heights", ja: "公表されている平面形・ねじれ・先細りと、公表されている立面図の階の区切りを使い、公表されている高さに合わせています" },
  },
  tags: ["skyscraper", "glass", "twisted", "asia"],
  status: "real",
  setting: { surroundings: "waterfront", light: "crown", lamp: "#4b78ff", from: 583, rings: [314, 583] },
  build,
};
