// One World Trade Center: a windowless square base, then eight tall triangles of glass that turn the square into an octagon and, at the top, into a
// square set corner to edge, with a steel ring and a mast above. The form is from the published description; the base's fins, the slots near the top,
// the ring and the mast are traced from photographs (NOTICE.md).
import { Builder, type Mesh } from "../mesh.ts";
import { striped } from "../parts/facade.ts";
import { rect } from "../parts/plan.ts";
import type { Detail, Landmark } from "../types.ts";
import { add, cross, dot, hash, mix, scale, sub, unit, type Vec3 } from "../vec.ts";

/** Half the side of the square base (200 feet), where the glass begins and ends, and the size of a pane. */
const HALF = 30.5;
const FOOT = 57;
const TOP = 417;
const PANE = 1.524;
const FLOOR = 4.06;

/** A flat face of glass between two heights: its two corners at the foot and two at the head (a triangle has one pair together), and the way it looks. */
interface Face {
  bl: Vec3;
  br: Vec3;
  tl: Vec3;
  tr: Vec3;
  out: Vec3;
}

const way = (turn: number, r: number, y: number): Vec3 => [r * Math.sin(turn), y, r * Math.cos(turn)];
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** The eight faces, round from the front: an upright triangle on each side of the base, a hanging one over each corner. */
function faces(): Face[] {
  const list: Face[] = [];
  for (let i = 0; i < 4; i++) {
    const turn = (i / 4) * Math.PI * 2;
    const corner = (k: number): Vec3 => way(turn + Math.PI / 4 + (k * Math.PI) / 2, HALF * Math.SQRT2, FOOT);
    const apex = (k: number): Vec3 => way(turn + (k * Math.PI) / 2, HALF, TOP);
    list.push({ bl: corner(-1), br: corner(0), tl: apex(0), tr: apex(0), out: way(turn, 1, 0) });
    list.push({ bl: corner(0), br: corner(0), tl: apex(0), tr: apex(1), out: way(turn + Math.PI / 4, 1, 0) });
  }
  return list;
}

/** The glass of one face: panes of one width on true floor lines, cut where they meet the sloping edges. */
function glaze(out: Builder, face: Face, seed: number, full: boolean): void {
  const h = unit(cross([0, 1, 0], face.out));
  // across the face at half height, and up it: one of a triangle's ends is a point
  const normal = unit(cross(sub(mix(face.br, face.tr, 0.5), mix(face.bl, face.tl, 0.5)), sub(mix(face.tl, face.tr, 0.5), mix(face.bl, face.br, 0.5))));
  const facing = unit(dot(normal, face.out) < 0 ? scale(normal, -1) : normal);
  const at = (t: number): { left: Vec3; l: number; r: number } => {
    const left = mix(face.bl, face.tl, t);
    return { left, l: dot(left, h), r: dot(mix(face.br, face.tr, t), h) };
  };
  const point = (t: number, s: number): Vec3 => {
    const row = at(t);
    return add(row.left, scale(h, s - row.l));
  };
  const clamp = (s: number, t: number): number => Math.min(at(t).r, Math.max(at(t).l, s));
  if (!full) {
    // far off, the floors as broad stripes; the faces turned to one side are evened out, as the sky does on the glass
    const side = face.out[0] > 0.1 ? 1.35 : face.out[0] < -0.1 ? 0.84 : 1;
    striped(out, [face.bl, face.br, face.tr, face.tl], { glass: "farSky", line: "farSkyLine", share: 0.35 }, 40, 0, side);
    return;
  }
  const floors = Math.round((TOP - FOOT) / FLOOR);
  for (let f = 0; f < floors; f++) {
    const [t0, t1] = [f / floors, (f + 1) / floors];
    const [low, high] = [at(t0), at(t1)];
    for (let k = Math.floor(Math.min(low.l, high.l) / PANE); k * PANE < Math.max(low.r, high.r); k++) {
      const [s0, s1] = [k * PANE, (k + 1) * PANE];
      const tone = 0.97 + 0.06 * hash(seed, k, f);
      if (s0 >= Math.max(low.l, high.l) && s1 <= Math.min(low.r, high.r)) {
        const p = point(t0, s0);
        out.pane("glassBlue", p, sub(point(t0, s1), p), sub(point(t1, s0), p), tone);
        continue;
      }
      const [a, b, c, d] = [clamp(s0, t0), clamp(s1, t0), clamp(s1, t1), clamp(s0, t1)];
      if (b - a > 0.02 || c - d > 0.02) out.quad("glassBlue", point(t0, a), point(t0, b), point(t1, c), point(t1, d), tone);
    }
  }
  const proud = (p: Vec3, by: number): Vec3 => add(p, scale(facing, by));
  for (let f = 0; f <= floors; f++) {
    const t = f / floors;
    const row = at(t);
    if (row.r - row.l < 0.5) continue;
    out.pane("aluminium", proud(row.left, 0.03), sub(point(t, row.r), row.left), scale(sub(face.tl, face.bl), 0.22 / (TOP - FOOT)), 0.9);
  }
  // each upright mullion runs as far as the face does
  const [low, high] = [at(0), at(1)];
  for (let k = Math.ceil(Math.min(low.l, high.l) / PANE); k * PANE < Math.max(low.r, high.r); k++) {
    const s = k * PANE;
    let [from, to] = [0, 1];
    for (const [a, b] of [
      [s - low.l, s - high.l],
      [low.r - s, high.r - s],
    ] as const) {
      if (a < 0 && b < 0) to = -1;
      else if (a < 0) from = Math.max(from, a / (a - b));
      else if (b < 0) to = Math.min(to, a / (a - b));
    }
    if (to - from > 0.01) out.rib("aluminium", point(from, s), point(to, s), 0.07, 0.09, facing);
  }
  // the tall dark slots of the plant floors near the top
  const [t0, t1] = [(389 - FOOT) / (TOP - FOOT), (399 - FOOT) / (TOP - FOOT)];
  const [a, b] = [at(t0), at(t1)];
  for (let k = Math.ceil(Math.max(a.l, b.l) / PANE) + 1; (k + 2) * PANE < Math.min(a.r, b.r); k++) {
    if (((k % 9) + 9) % 9 > 6) continue;
    const p = proud(point(t0, k * PANE + 0.45), 0.3);
    out.pane("anodized", p, scale(h, 0.6), sub(point(t1, k * PANE), point(t0, k * PANE)), 1);
  }
}

/** The base: stainless steel walls hung with rows of angled glass fins, and a tall way in on every side. */
function base(out: Builder, full: boolean): void {
  out.prism("cladding", rect(HALF * 2, HALF * 2), 0, FOOT, { top: "roof" });
  for (let i = 0; i < 4; i++) {
    const turn = (i / 4) * Math.PI * 2;
    const [n, h] = [way(turn, 1, 0), way(turn + Math.PI / 2, 1, 0)];
    const on = (s: number, y: number, proud: number): Vec3 => add(add(scale(h, s), scale(n, HALF + proud)), [0, y, 0]);
    out.sheet("glassBlue", on(-9, 0, 0.06), scale(h, 18), [0, 15, 0]);
    out.stick("steel", on(-10, 15.4, 1.6), on(10, 15.4, 1.6), 3.2, 0.5, n);
    if (!full) {
      striped(out, [on(-HALF, 17, 0.08), on(HALF, 17, 0.08), on(HALF, FOOT, 0.08), on(-HALF, FOOT, 0.08)], { glass: "cladding", line: "farSilverLine", share: 0.45 }, 7);
      continue;
    }
    for (let s = -9; s <= 9; s += 3) out.stick("aluminium", on(s, 0, 0.15), on(s, 15, 0.15), 0.18, 0.3, n);
    const cols = 72;
    for (let c = 0; c < cols; c++) {
      const s = -HALF + 0.3 + (c * (HALF * 2 - 0.6)) / cols;
      for (let row = 0; row < 13; row++) {
        const y = 1.2 + row * 4.25;
        if (Math.abs(s) < 10.5 && y < 16) continue;
        // fine glass fins, all but alike: each is turned a hair from the next, so the wall shimmers
        const lean = (hash(i * 11 + 3, c, row) - 0.5) * 0.08;
        out.pane("glassSilver", on(s, y, 0.4 - lean / 2), add(scale(h, 0.6), scale(n, 0.14 + lean)), [0, 4.05, 0], 0.92 + 0.12 * hash(i + 71, c, row));
      }
    }
    for (let row = 0; row <= 13; row++) out.stick("aluminium", on(-HALF, 1 + row * 4.25, 0.12), on(HALF, 1 + row * 4.25, 0.12), 0.12, 0.12);
  }
}

/** The steel ring that sits on the roof, and the guyed mast with its platforms rising through it. */
function crown(out: Builder, full: boolean): void {
  const segs = full ? 56 : 10;
  const circle = (i: number, r: number, y: number): Vec3 => way((i / segs) * Math.PI * 2, r, y);
  for (const [r, y, thick] of [
    [20, 419.5, 1.1],
    [20.5, 424, 1.6],
    [14, 424, 0.6],
  ] as const) {
    for (let i = 0; i < segs; i++) out.stick("frame", circle(i, r, y), circle(i + 1, r, y), full ? 0.7 : thick, thick);
    if (!full) break;
  }
  if (full)
    for (let i = 0; i < segs; i++) {
      out.stick("frame", circle(i, 20, 419.5), circle(i, 20.5, 424), 0.3);
      out.stick("frame", circle(i, 14, 424), circle(i, 20.5, 424), 0.25);
      if (i % 4 === 0) out.stick("frame", circle(i, 2, 420), circle(i, 14, 424), 0.4);
    }
  const radius = (y: number): number => lerp(2.3, 0.75, (y - TOP) / (528 - TOP));
  const leg = (i: number, y: number): Vec3 => way((i / 4) * Math.PI * 2 + Math.PI / 4, radius(y), y);
  if (full) {
    for (let i = 0; i < 4; i++) {
      out.stick("louvre", leg(i, 405), leg(i, 528), 0.4);
      for (let y = 405; y < 527; y += 3) {
        out.stick("louvre", leg(i, y), leg(i + 1, y + 3), 0.16);
        out.stick("louvre", leg(i, y), leg(i + 1, y), 0.16);
      }
    }
    out.turned("frame", [[0.9, 405], [0.45, 528]], 0, 0, 8);
  } else out.turned("frame", [[1.9, 405], [0.8, 528]], 0, 0, 5);
  for (const [y, r] of [
    [442, 4.2],
    [457, 3],
    [471, 2.9],
    [486, 2.7],
    [501, 2.5],
    [515, 2.3],
    [528, 2],
  ] as const) {
    out.turned("frame", [[0.6, y - 0.5], [r, y], [r, y + 0.45], [0.6, y + 0.45]], 0, 0, full ? 16 : 6);
    if (!full) continue;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      out.stick("louvre", way(a, r, y + 0.4), way(a, r, y + 1.7), 0.1);
      out.stick("louvre", way(a, r, y + 1.7), way(a + Math.PI / 6, r, y + 1.7), 0.1);
    }
  }
  out.turned("aluminium", [[0.75, 528], [1, 532], [0.55, 541.3], [0.12, 546.2]], 0, 0, full ? 10 : 5);
  if (full)
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      out.stick("louvre", way(a, 14, 424.3), way(a, 2.2, 442), 0.18);
    }
}

function build(detail: Detail): Mesh {
  const full = detail === "full";
  const out = new Builder();
  base(out, full);
  const all = faces();
  all.forEach((face, i) => {
    glaze(out, face, 200 + i, full);
    // the bright steel of the sloping edges
    for (const [a, b] of [
      [face.bl, face.tl],
      [face.br, face.tr],
    ] as const)
      if (i % 2 === 0) out.stick("steel", a, b, full ? 0.9 : 1.6, 0.6, face.out);
    if (i % 2 === 1) out.stick("aluminium", face.tl, face.tr, 0.6, 0.6);
    else out.stick("aluminium", face.bl, face.br, 0.8, 0.8);
  });
  for (let i = 0; i < 4; i++) out.stick("aluminium", way((i / 4) * Math.PI * 2, HALF, TOP), way(((i + 1) / 4) * Math.PI * 2, HALF, TOP), 0.7, 0.9);
  out.prism("roof", [0, 1, 2, 3].map((i) => [HALF * 0.98 * Math.sin((i * Math.PI) / 2), HALF * 0.98 * Math.cos((i * Math.PI) / 2)] as const).reverse(), 404, 405);
  crown(out, full);
  return out.done();
}

export const oneWorldTradeCenter: Landmark = {
  id: "one-world-trade-center",
  name: { en: "One World Trade Center", ja: "ワン・ワールドトレードセンター" },
  place: { en: "New York, United States", ja: "アメリカ・ニューヨーク" },
  year: 2014,
  height: 546.2,
  heights: { architectural: 541.3, roof: 417, floor: 386.5 },
  heightSource: { en: "CTBUH, the council that keeps tall-building records: 541.3 m architectural, 546.2 m to the tip, highest floor 386.5 m; Wikipedia: the roof at 417 m", ja: "高層ビル・都市居住協議会（CTBUH）：建築上の高さ541.3m、先端まで546.2m、最上階386.5m。屋根417mはウィキペディア英語版の記事「One World Trade Center」" },
  at: { lon: -74.0132, lat: 40.7130 },
  turn: 297,
  shape: {
    licence: { en: "Made for this package (MIT), traced from photographs", ja: "写真をなぞって、このパッケージ用に作成（MITライセンス）" },
    credit: { en: "Photographs by Pedro Szekely (CC BY-SA 2.0), Ron Cogswell (CC BY 2.0) and Christian David (CC BY-SA 4.0), Wikimedia Commons", ja: "写真（ウィキメディア・コモンズ）：Pedro Szekely（CC BY-SA 2.0）、Ron Cogswell（CC BY 2.0）、Christian David（CC BY-SA 4.0）" },
    basedOn: { en: "The form from the published description; base, slots, ring and mast from photographs", ja: "全体の形は公開されている説明、足元・細長い開口・輪・マストは写真" },
  },
  tags: ["skyscraper", "glass", "new-york"],
  status: "real",
  setting: { surroundings: "waterfront", light: "crown", lamp: "#c9d8ff", from: 399, tip: "white" },
  build,
};
