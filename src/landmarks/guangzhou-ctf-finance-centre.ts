// Guangzhou CTF Finance Centre: a squared tower of broad white glazed terracotta uprights over pale glass, reading almost white from far off, stepping back three times near the top under slanted
// parapets, with rounded corners on the west and a thin slab that carries on to the tip. Traced from photographs (NOTICE.md).
import { Builder, type Mesh } from "../mesh.ts";
import { striped } from "../parts/facade.ts";
import type { Point } from "../parts/plan.ts";
import type { Detail, Landmark } from "../types.ts";
import { hash, type Vec3 } from "../vec.ts";

const [TOP, ROOF, HIGHEST] = [530, 518, 495.5];
const [LOBBY, FLOOR] = [18, 511 / 111];
/** The louvred plant floors that show as pale patches: the foot of each and its height. */
const PLANT: readonly Point[] = [[111, 4.5], [198, 9], [228, 4.5], [284, 4.5], [337, 9], [392, 4.5], [442, 4.5]];

/** How high a part of the tower stands at a place. */
type Head = (x: number, z: number) => number;
const WEST_STEP: Head = (x) => 348 + (x + 36) * 0.7;
const EAST_STEP: Head = (x) => 467 + (36 - x) * 0.4;
const FRONT: Head = (x) => 515 + (x + 24.5) * 0.08;
const SLAB: Head = (x) => TOP - (x + 36) * 0.16;

/** A rounded corner: from one bearing to another about a centre. */
function arc(x: number, z: number, r: number, from: number, to: number): Point[] {
  return Array.from({ length: 9 }, (_, i): Point => {
    const a = ((from + ((to - from) * i) / 8) * Math.PI) / 180;
    return [x + r * Math.sin(a), z + r * Math.cos(a)];
  });
}

interface Run {
	/** The wall in plan, going east along the front and round. */
	path: readonly Point[];
	from: number;
	head: Head;
}

const RUNS: readonly Run[] = [
  // the middle of the tower: the front, the rounded corner that shows above the western step, and the side that shows above the eastern one
  { path: [[-24.5, 33], [26, 33]], from: 0, head: () => 350 },
  { path: [[-24.5, -8], ...arc(-12.5, 21, 12, -90, 0), [26, 33]], from: 350, head: FRONT },
  { path: [[26, 33], [26, -8]], from: 465, head: FRONT },
  // the eastern part
  { path: [[26, 33], [34.5, 33], [36, 31.5], [36, -31.5], [34.5, -33], [26, -33]], from: 0, head: EAST_STEP },
  // the western part, round its corner
  { path: [[-36, -8], ...arc(-24.5, 21.5, 11.5, -90, 0)], from: 0, head: WEST_STEP },
  // the slab behind, which goes highest
  { path: [[-36, -8], [26, -8]], from: 346, head: SLAB },
  { path: [[26, -8], [26, -33]], from: 465, head: SLAB },
  { path: [[26, -33], ...arc(-16, -13, 20, -180, -90), [-36, -8]], from: 0, head: SLAB },
];

/** The flat tops behind the parapets. */
const ROOFS: readonly { plan: readonly Point[]; head: Head }[] = [
  { plan: [[-24.5, -8], ...arc(-12.5, 21, 12, -90, 0), [26, 33], [26, -8]], head: FRONT },
  { plan: [[26, 33], [34.5, 33], [36, 31.5], [36, -31.5], [34.5, -33], [26, -33]], head: EAST_STEP },
  { plan: [[-24.5, -8], [-36, -8], ...arc(-24.5, 21.5, 11.5, -90, 0)], head: WEST_STEP },
  { plan: [[26, -8], [26, -33], ...arc(-16, -13, 20, -180, -90), [-36, -8]], head: SLAB },
];

/** Places at even steps along a wall. */
function paced(path: readonly Point[], step: number): Point[] {
  const lengths = path.slice(1).map((p, i) => Math.hypot(p[0] - path[i]![0], p[1] - path[i]![1]));
  const total = lengths.reduce((a, b) => a + b, 0);
  const count = Math.max(1, Math.round(total / step));
  return Array.from({ length: count + 1 }, (_, k): Point => {
    let d = (total * k) / count;
    let i = 0;
    while (i < lengths.length - 1 && d > lengths[i]!) d -= lengths[i++]!;
    const t = lengths[i] ? d / lengths[i]! : 0;
    const [a, b] = [path[i]!, path[i + 1]!];
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  });
}

const facing = (a: Point, b: Point): Vec3 => {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(a[1] - b[1]) / long, 0, (b[0] - a[0]) / long];
};

/** A panel of a wall between two places and two heights, cut to the slant of its head. */
function panel(out: Builder, material: Parameters<Builder["quad"]>[0], a: Point, b: Point, head: Head, y0: number, y1: number, off = 0, shade = 1): void {
  const way = facing(a, b);
  const at = (p: Point, y: number): Vec3 => [p[0] + way[0] * off, Math.min(y, head(p[0], p[1])), p[1] + way[2] * off];
  if (y0 >= Math.max(head(a[0], a[1]), head(b[0], b[1]))) return;
  out.quad(material, at(a, y0), at(b, y0), at(b, y1), at(a, y1), shade);
}

const post = (out: Builder, material: Parameters<Builder["rib"]>[0], p: Point, y0: number, y1: number, width: number, depth: number, way: Vec3): void => {
  if (y1 - y0 > 0.5) out.rib(material, [p[0], y0, p[1]], [p[0], y1, p[1]], width, depth, way);
};

/** The glass, floor by floor, with the white uprights. */
function skin(out: Builder): void {
  for (const [r, run] of RUNS.entries()) {
    const places = paced(run.path, 2.25);
    for (let k = 0; k + 1 < places.length; k++) {
      const [a, b] = [places[k]!, places[k + 1]!];
      const high = Math.max(run.head(a[0], a[1]), run.head(b[0], b[1]));
      if (run.from === 0) panel(out, "glassPearl", a, b, run.head, 0, LOBBY, 0, 0.75 + 0.1 * hash(41 + r, k, 0));
      for (let f = run.from === 0 ? 0 : Math.floor(run.from / FLOOR); f * FLOOR < high; f++) {
        const [y0, y1] = [Math.max(run.from, run.from === 0 ? LOBBY : 0, f * FLOOR), (f + 1) * FLOOR];
        if (y1 - y0 < 0.3) continue;
        const sill = Math.min(y1, y0 + 1.1);
        panel(out, "blueWhite", a, b, run.head, y0, sill, 0, 1.04);
        panel(out, "glassPearl", a, b, run.head, sill, y1, 0, 1.12 + 0.08 * hash(47 + r, k, f));
        panel(out, "steelShade", a, b, run.head, y0, y0 + 0.2, 0.05);
      }
    }
    // the uprights of glazed terracotta, each with the dark vent beside it
    for (const [k, p] of places.entries()) {
      const way = facing(places[Math.max(0, k - 1)]!, places[Math.min(places.length - 1, k + 1)]!);
      const y0 = Math.max(run.from, run.from === 0 ? LOBBY : 0);
      post(out, "blueWhite", p, y0, run.head(p[0], p[1]), 0.85, 0.65, way);
      // round a corner they stand twice as close, which is what turns it cream
      const next = places[k + 1];
      if (next && k > 0 && Math.abs(facing(places[k - 1]!, p)[0] - facing(p, next)[0]) + Math.abs(facing(places[k - 1]!, p)[2] - facing(p, next)[2]) > 0.05) {
        const half: Point = [(p[0] + next[0]) / 2, (p[1] + next[1]) / 2];
        post(out, "blueWhite", half, y0, run.head(half[0], half[1]), 0.6, 0.5, facing(p, next));
      }
      if (run.from === 0 && k % 4 === 0) post(out, "white", p, 0, LOBBY, 1.2, 0.9, way);
    }
  }
}

/** The slanted parapets, and the terraces behind them. */
function tops(out: Builder, step: number): void {
  for (const run of RUNS) {
    const places = paced(run.path, step);
    for (let k = 0; k + 1 < places.length; k++) {
      const [a, b] = [places[k]!, places[k + 1]!];
      const way = facing(a, b);
      const [ha, hb] = [run.head(a[0], a[1]), run.head(b[0], b[1])];
      // the front below the western step has no parapet of its own
      if (ha < 351 && hb < 351 && run.head === RUNS[0]!.head) continue;
      const at = (p: Point, y: number, off: number): Vec3 => [p[0] + way[0] * off, y, p[1] + way[2] * off];
      out.quad("cladding", at(a, ha - 2.2, 0.3), at(b, hb - 2.2, 0.3), at(b, hb, 0.3), at(a, ha, 0.3));
      out.quad("white", at(a, ha, 0.3), at(b, hb, 0.3), at(b, hb, -0.5), at(a, ha, -0.5));
      out.quad("cladding", at(b, hb - 2.2, -0.5), at(a, ha - 2.2, -0.5), at(a, ha, -0.5), at(b, hb, -0.5));
    }
  }
  for (const { plan, head } of ROOFS) {
    const up = (p: Point): Vec3 => [p[0], head(p[0], p[1]) - 2.2, p[1]];
    const middle: Point = [plan.reduce((a, p) => a + p[0], 0) / plan.length, plan.reduce((a, p) => a + p[1], 0) / plan.length];
    for (const [k, p] of plan.entries()) out.tri("roof", up(middle), up(p), up(plan[(k + 1) % plan.length]!));
  }
  // the plant on the highest roof
  out.box("cladding", [-10, 512.8, -6], [16, 516, 14]);
  out.box("louvre", [-12, 514, -28], [8, 521, -16]);
}

/** The pale louvres of the plant floors, on the front and the back, and the canopy over the way in. */
function patches(out: Builder, detail: Detail): void {
  for (const [y, tall] of PLANT)
    for (const [a, b] of [
      [[-13, 33], [14, 33]],
      [[14, -33], [-13, -33]],
    ] as const) {
      const head: Head = () => TOP;
      panel(out, "white", a, b, head, y, y + tall, 0.2, 1.1);
      if (detail === "full") for (let s = 1; s < tall; s += 1.1) panel(out, "cladding", a, b, head, y + s, y + s + 0.2, 0.26);
    }
  out.box("white", [-20, LOBBY - 0.8, 32], [20, LOBBY + 0.4, 39]);
  for (const x of [-18, -6, 6, 18]) out.stick("stainless", [x, 0, 38], [x, LOBBY - 0.8, 38], 0.8);
}

/** The whole tower as flat stripes, for seeing from far off. */
function far(out: Builder): void {
  for (const run of RUNS) {
    const places = paced(run.path, 12);
    for (let k = 0; k + 1 < places.length; k++) {
      const [a, b] = [places[k]!, places[k + 1]!];
      const [ha, hb] = [run.head(a[0], a[1]), run.head(b[0], b[1])];
      for (let y0 = run.from; y0 < Math.min(ha, hb) - 0.1; y0 += 90) {
        const last = y0 + 90 >= Math.min(ha, hb) - 0.1;
        const at = (p: Point, y: number): Vec3 => [p[0], y, p[1]];
        striped(out, [at(a, y0), at(b, y0), at(b, last ? hb : y0 + 90), at(a, last ? ha : y0 + 90)], { glass: "farPearl", line: "farPearlLine", share: 0.3 }, Math.max(1, Math.round(((last ? ha : y0 + 90) - y0) / 18)), 0, 1.04);
      }
      // one rib in the middle of each length, so that from far off it reads as white as the whole run of them
      post(out, "blueWhite", [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], run.from, (ha + hb) / 2, 1.8, 0.5, facing(a, b));
      post(out, "blueWhite", a, run.from, ha, 1.8, 0.5, facing(a, b));
      if (k === places.length - 2) post(out, "blueWhite", b, run.from, hb, 1.8, 0.5, facing(a, b));
    }
  }
}

function build(detail: Detail): Mesh {
  const full = detail === "full";
  const out = new Builder();
  if (full) skin(out);
  else far(out);
  tops(out, full ? 4.5 : 14);
  patches(out, detail);
  return out.done();
}

export const guangzhouCtfFinanceCentre: Landmark = {
  id: "guangzhou-ctf-finance-centre",
  name: { en: "Guangzhou CTF Finance Centre", ja: "広州周大福金融中心" },
  place: { en: "Guangzhou, China", ja: "中国・広州" },
  year: 2016,
  height: TOP,
  heights: { architectural: TOP, roof: ROOF, floor: HIGHEST },
  heightSource: {
    en: "CTBUH, the council that keeps tall-building records: architectural height 530 m, the same to the tip, highest floor 495.5 m; the 518 m roof is from Wikipedia",
    ja: "高層ビル・都市居住協議会（CTBUH）：建築上の高さ530m（先端まで同じ）、最上階495.5m。屋根の518mはウィキペディア英語版の数字です",
  },
  at: { lon: 113.3209, lat: 23.1206 },
  turn: 270,
  shape: {
    licence: { en: "Made for this package (MIT), traced from photographs", ja: "写真をなぞって、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by xiquinhosilva (CC BY 4.0), Shujianyang (CC0), PQ77wd and 中少 (CC BY-SA 4.0), Wikimedia Commons; no image is included",
      ja: "xiquinhosilva（CC BY 4.0）、Shujianyang（CC0）、PQ77wd、中少（CC BY-SA 4.0）の写真（ウィキメディア・コモンズ）をなぞって作成。画像は含まれません",
    },
    basedOn: {
      en: "Setbacks, slanted parapets, uprights and plant floors from photographs, scaled to the published height; the plan's widths are estimates",
      ja: "段状のセットバック、斜めの屋上の縁、縦の部材、設備階は写真から取り、公表されている高さに合わせています。平面の幅は推定です",
    },
  },
  tags: ["skyscraper", "glass", "asia"],
  status: "real",
  setting: { surroundings: "city", light: "crown", lamp: "#dfe8ff" },
  build,
};
