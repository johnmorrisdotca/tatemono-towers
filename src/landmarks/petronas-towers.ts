// Petronas Towers: two towers on the plan of an eight-pointed star with a round bay in each notch, stepping in as they rise to a stainless pinnacle
// with its ball and mast, a sunshade round every floor, and the two-storey bridge on its two slanting legs between them. The lower round tower behind
// each, on the side away from the park, is included. The outline and levels are traced from a photograph, scaled to the published heights (NOTICE.md).
import { Builder, type Mesh } from "../mesh.ts";
import { curtainWall, deck } from "../parts/facade.ts";
import { outward, type Plan, type Point, ring } from "../parts/plan.ts";
import type { Detail, Landmark } from "../types.ts";
import { add, cross, scale, sub, unit, type Vec3 } from "../vec.ts";

/** How far each tower's middle stands from the middle between them. */
const APART = 50.5;
const FLOOR = 4.05;
/** Foot, head and reach of each stretch of a tower, from the ground to the last of the small tiers. */
const TIERS = [
  [0, 253, 28.5],
  [253, 307, 26.5],
  [307, 343, 23],
  [343, 365, 19],
  [365, 380, 14.5],
  [380, 390, 11],
  [390, 397, 8],
  [397, 402.5, 5.8],
  [402.5, 408, 4],
] as const;
const BRIDGE = { foot: 170, head: 178.6, legs: 121 };

/**
 * Two squares turned an eighth on each other make eight points; a round bay fills each notch between them. In the light form the bays are only the
 * notch brought forward.
 */
function star(reach: number, x: number, full: boolean): Plan {
  const points: Point[] = [];
  const polar = (a: number, r: number): Point => [x + r * Math.sin(a), r * Math.cos(a)];
  const part = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const notch = reach * 0.765;
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    const middle = a + Math.PI / 8;
    const [here, next, inner] = [polar(a, reach), polar(a + Math.PI / 4, reach), polar(middle, notch)];
    points.push(here);
    if (!full) {
      points.push(polar(middle, reach * 0.91));
      continue;
    }
    points.push(part(here, inner, 0.5));
    const [cx, cz] = inner;
    for (let i = -2; i <= 2; i++) {
      const b = middle + (i / 2) * 1.15;
      points.push([cx + reach * 0.175 * Math.sin(b), cz + reach * 0.175 * Math.cos(b)]);
    }
    points.push(part(next, inner, 0.5));
  }
  return outward(points);
}

/** Far off, the sunshades and the glass between them are all that show. */
const FAR = { glass: "farSilver", line: "farSilverLine", rows: FLOOR * 3, share: 0.38 } as const;

/** The blade that shades each floor, all round a stretch of wall: the bright lines the towers are known by. */
function shades(out: Builder, plan: Plan, from: number, to: number, floor: number): void {
  const floors = Math.max(1, Math.round((to - from) / floor));
  for (let i = 0; i < plan.length; i++) {
    const [a, b] = [plan[i]!, plan[(i + 1) % plan.length]!];
    const along: Vec3 = [b[0] - a[0], 0, b[1] - a[1]];
    const n = unit(cross(along, [0, 1, 0]));
    for (let f = 1; f <= floors; f++) {
      const y = from + ((to - from) * f) / floors - 0.5;
      out.rib("stainless", [a[0], y, a[1]], [b[0], y, b[1]], 0.95, 0.75, n);
    }
  }
}

function tower(out: Builder, x: number, detail: Detail): void {
  const full = detail === "full";
  for (const [i, [from, to, reach]] of TIERS.entries()) {
    const plan = star(reach, x, full && reach > 7);
    if (!full && reach < 14) {
      out.turned("steel", [[reach * 0.92, from], [reach * 0.86, to], [reach * 0.5, to]], x, 0, 8);
      continue;
    }
    const lobby = from === 0 ? 12 : from;
    curtainWall(out, {
      plan,
      from: lobby,
      to,
      floor: FLOOR,
      bay: 2.6,
      glass: "glassSilver",
      ...(full ? { mullion: { material: "aluminium" as const, width: 0.14, depth: 0.2 } } : { band: { material: "steel" as const, height: 1.2, depth: 0.1 } }),
      vary: 0.22,
      seed: 300 + i * 7 + (x > 0 ? 1 : 0),
      far: FAR,
      tint: () => 0.86,
      detail,
    });
    deck(out, "steel", plan, to, 0.6);
    if (!full) continue;
    shades(out, plan, lobby, to, FLOOR);
    // where a tower steps in, a row of small uprights crowns the stretch below
    const crest = star(reach * 0.97, x, false);
    for (const [px, pz] of crest) out.stick("steel", [px, to, pz], [px, to + Math.min(3.4, reach * 0.2), pz], 0.5);
    // the steel columns up the eight points
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      const [sx, sz] = [Math.sin(a), Math.cos(a)];
      out.rib("aluminium", [x + reach * sx, lobby, reach * sz], [x + reach * sx, to, reach * sz], 0.7, 0.45, [sx, 0, sz]);
    }
  }
  // the lobby: tall glass, a column under each point and a canopy round it
  const [, , reach] = TIERS[0];
  curtainWall(out, { plan: star(reach - 1.2, x, false), from: 0, to: 12, floor: 12, bay: 2.4, glass: "glassBlue", mullion: { material: "aluminium", width: 0.14, depth: 0.2 }, seed: 290, detail });
  deck(out, "steel", star(reach + 1.4, x, false), 12.6, 0.8);
  if (full)
    for (let k = 0; k < 16; k++) {
      const a = (k * Math.PI) / 8;
      const r = k % 2 ? reach * 0.91 : reach;
      out.tube("steel", [x + r * Math.sin(a), 0, r * Math.cos(a)], [x + r * Math.sin(a), 12, r * Math.cos(a)], 1.1);
    }
  // the pinnacle: a ringed stem, the ball, and the mast
  const sides = full ? 24 : 6;
  out.turned("steel", [[3, 408], [2, 411], [1.5, 412.5], [1.5, 415]], x, 0, sides);
  if (full) for (const y of [409.2, 410.6, 412, 413.4]) out.turned("aluminium", [[2.1, y], [2.7, y + 0.2], [2.1, y + 0.4]], x, 0, sides);
  out.turned("steel", [[1.3, 415], [2.5, 416], [2.9, 417.8], [2.5, 419.6], [1.3, 420.6]], x, 0, full ? 24 : 8);
  out.turned("steel", [[1.25, 420.6], [0.95, 428], [0.65, 436], [0.3, 444], [0.16, 451.9]], x, 0, full ? 12 : 5);
  if (full) out.turned("aluminium", [[0.3, 449.6], [0.75, 450.4], [0.3, 451.2]], x, 0, 12);
  annex(out, x, detail);
}

/**
 * The round tower of forty-four floors behind each tower, on the side away from the park, and the block that joins the two. It stands a little towards
 * the other tower's side, its head ringed by a lip and a louvred drum.
 */
function annex(out: Builder, x: number, detail: Detail): void {
  const full = detail === "full";
  const side = Math.sign(x);
  const [bx, bz] = [x - side * 5, -43];
  const around = full ? 24 : 8;
  curtainWall(out, {
    plan: ring(around, 11.5, 0, bx, bz),
    from: 0,
    to: 174,
    floor: FLOOR,
    bay: 3,
    glass: "glassSilver",
    band: { material: "stainless", height: 1.4, depth: 0.4 },
    vary: 0.2,
    seed: side > 0 ? 331 : 330,
    far: FAR,
    tint: () => 0.86,
    detail,
  });
  out.turned("stainless", [[11.3, 173], [12.5, 174.5], [12.5, 177], [11.3, 177.6]], bx, bz, around);
  out.turned("louvre", [[10.2, 177], [10.2, 183.6]], bx, bz, around);
  if (full) for (let y = 178.4; y < 183; y += 1.3) out.turned("stainless", [[10.2, y], [10.6, y + 0.2], [10.2, y + 0.4]], bx, bz, around);
  out.turned("stainless", [[10.2, 183.6], [11, 184], [11, 185], [9.8, 185]], bx, bz, around);
  deck(out, "roof", ring(around, 10, 0, bx, bz), 184.6, 0.6);
  const link = outward([
    [x - side * 9, -36],
    [x + side * 4, -36],
    [x + side * 4, -20],
    [x - side * 9, -20],
  ]);
  curtainWall(out, { plan: link, from: 0, to: 170, floor: FLOOR, bay: 2.6, glass: "glassSilver", band: { material: "stainless", height: 1.1, depth: 0.2 }, vary: 0.2, seed: 334, tint: () => 0.8, far: FAR, detail });
  deck(out, "steel", link, 170.6, 0.8);
}

/** The bridge at the forty-first and forty-second floors, and the two legs that carry its middle down to the towers. */
function bridge(out: Builder, detail: Detail): void {
  const full = detail === "full";
  const { foot, head, legs } = BRIDGE;
  const end = APART - 26.5;
  const half = 3.2;
  for (const z of [-half, half]) {
    const n: Vec3 = [0, 0, Math.sign(z)];
    const [left, right] = z > 0 ? [-end, end] : [end, -end];
    const bays = full ? 28 : 1;
    for (let i = 0; i < bays; i++) {
      const [x0, x1] = [left + ((right - left) * i) / bays, left + ((right - left) * (i + 1)) / bays];
      for (const [y0, y1] of [
        [foot + 1.1, foot + 3.6],
        [foot + 5, foot + 7.6],
      ] as const)
        out.pane("glassBlue", [x0, y0, z], [x1 - x0, 0, 0], [0, y1 - y0, 0]);
      if (full) out.rib("steel", [x0, foot, z], [x0, head, z], 0.22, 0.2, n);
    }
    for (const [y, tall] of [
      [foot + 0.55, 1.1],
      [foot + 4.3, 1.4],
      [foot + 8.1, 1],
    ] as const)
      out.stick("steel", [-end, y, z - n[2] * 0.15], [end, y, z - n[2] * 0.15], 0.3, tall);
  }
  out.box("steel", [-end, head - 0.3, -half], [end, head, half]);
  out.box("steel", [-end, foot, -half], [end, foot + 0.3, half]);
  out.box("aluminium", [-1.4, foot - 0.6, -half - 0.2], [1.4, head + 0.7, half + 0.2]);
  for (const side of [-1, 1]) {
    const top: Vec3 = [side * 0.8, foot - 0.5, 0];
    const low: Vec3 = [side * (APART - 27), legs, 0];
    out.tube("steel", low, top, 1.7);
    if (!full) continue;
    // the pinned joint at the foot of each leg
    const toward = unit(sub(top, low));
    out.tube("aluminium", sub(low, scale(toward, 1.2)), add(low, scale(toward, 1.4)), 2.5);
    out.stick("aluminium", [low[0], legs, 0], [side * (APART - 24), legs, 0], 2.2, 2.6);
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  tower(out, -APART, detail);
  tower(out, APART, detail);
  bridge(out, detail);
  return out.done();
}

export const petronasTowers: Landmark = {
  id: "petronas-towers",
  name: { en: "Petronas Towers", ja: "ペトロナスツインタワー" },
  place: { en: "Kuala Lumpur, Malaysia", ja: "マレーシア・クアラルンプール" },
  year: 1998,
  height: 451.9,
  heights: { architectural: 451.9, floor: 375 },
  heightSource: { en: "CTBUH, the council that keeps tall-building records: 451.9 m to the tip, highest floor 375 m", ja: "高層ビル・都市居住協議会（CTBUH）：先端まで451.9m、最上階375m" },
  at: { lon: 101.7118, lat: 3.1579 },
  turn: 319,
  shape: {
    licence: { en: "Made for this package (MIT), traced from photographs", ja: "写真をなぞって、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by James Kerwin (CC BY 2.0) and Alexander Vonbun (CC BY-SA 2.5), Wikimedia Commons; where the round towers stand checked against OpenStreetMap; no image or map data is included",
      ja: "James Kerwin（CC BY 2.0）とAlexander Vonbun（CC BY-SA 2.5）の写真（ウィキメディア・コモンズ）をなぞって作成。円形の塔の位置はOpenStreetMapで確認。画像や地図データは含まれません",
    },
    basedOn: { en: "The outline and levels from the photographs, the star plan as it is published, scaled to the published heights", ja: "輪郭と階の高さは写真から取り、星形の平面は公表されている形を使って、公表されている高さに合わせています" },
  },
  tags: ["skyscraper", "steel", "glass", "twin", "asia"],
  status: "real",
  setting: { surroundings: "garden", light: "flood", lamp: "#e7f6ff" },
  build,
};
