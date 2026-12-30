// Willis Tower: nine square tubes in three rows of three that stop at four heights, faced in black aluminium and bronze glass, with two tall antennas.
// The arrangement is from the published description, and the bands, columns, roof and antennas are traced from photographs (NOTICE.md).
// Looking at the front (the west face), north is to the left.
import { Builder, type Mesh } from "../mesh.ts";
import { curtainWall, mast } from "../parts/facade.ts";
import { type Plan, rect } from "../parts/plan.ts";
import type { Detail, Landmark } from "../types.ts";
import { sub, type Vec3 } from "../vec.ts";

/** The side of one tube (75 feet), and how far apart its five columns' bays are (15 feet). */
const SIDE = 22.86;
const BAY = SIDE / 5;
/** The roofs at the 50th, 66th, 90th and top floors. */
const AT = { 50: 201, 66: 263, 90: 357, 108: 442.1 };
/** The nine tubes: column (north to south), row (east to west) and how high each goes. */
const TUBES: readonly (readonly [number, number, number])[] = [
  [-1, 1, AT[50]], [0, 1, AT[108]], [1, 1, AT[66]],
  [-1, 0, AT[90]], [0, 0, AT[108]], [1, 0, AT[90]],
  [-1, -1, AT[66]], [0, -1, AT[90]], [1, -1, AT[50]],
];
/** The black louvred floors where the plant is, as heights. */
const PLANT: readonly (readonly [number, number])[] = [[113, 129], [255, 263], [349, 357], [428, 438]];
const SIDES: readonly (readonly [number, number])[] = [[0, 1], [0, -1], [1, 0], [-1, 0]];
const FLOOR = 3.93;
const LOBBY = 14;

const height = (gx: number, gz: number): number => TUBES.find(([x, z]) => x === gx && z === gz)?.[2] ?? 0;

/** One side of one tube, between two heights: the glass and black floor lines, the plant floors, and the columns over them. */
function face(out: Builder, plan: Plan, dx: number, dz: number, from: number, to: number, seed: number, detail: Detail): void {
  const full = detail === "full";
  const middle = (e: number): number => {
    const [[x0, z0], [x1, z1]] = [plan[e]!, plan[(e + 1) % 4]!];
    return (x0 + x1) * dx + (z0 + z1) * dz;
  };
  const edge = [0, 1, 2, 3].reduce((best, e) => (middle(e) > middle(best) ? e : best), 0);
  const [a, b] = [plan[edge]!, plan[(edge + 1) % 4]!];
  const facing: Vec3 = [dx, 0, dz];
  const along = (u: number, y: number, proud = 0): Vec3 => [a[0] + (b[0] - a[0]) * u + dx * proud, y, a[1] + (b[1] - a[1]) * u + dz * proud];
  const storeys = (low: number, high: number): void => {
    if (high - low < 1) return;
    curtainWall(out, {
      plan,
      from: low,
      to: high,
      floor: FLOOR,
      bay: BAY / 3,
      glass: "glassAmber",
      mullion: { material: "anodized", width: 0.09, depth: 0.14 },
      band: { material: "anodized", height: 1.3, depth: 0.06 },
      vary: 0.12,
      seed,
      skip: (e) => e !== edge,
      far: { glass: "farBronze", line: "farBronzeLine", rows: FLOOR * 2, share: 0.34 },
      detail,
    });
  };
  const plant = (low: number, high: number): void => {
    out.pane("anodized", along(0, low, 0.02), sub(along(1, low), along(0, low)), [0, high - low, 0]);
    if (!full) return;
    for (let y = low + 0.4; y < high; y += 0.8) out.rib("anodized", along(0, y, 0.05), along(1, y, 0.05), 0.22, 0.16, facing);
    for (const y of [low, high]) out.rib("anodized", along(0, y, 0.1), along(1, y, 0.1), 0.5, 0.25, facing);
  };
  let base = from;
  if (base === 0) {
    // the lobby: two tall floors of clear glass
    curtainWall(out, { plan, from: 0, to: LOBBY, floor: LOBBY / 2, bay: BAY / 2, glass: "glassBlue", mullion: { material: "aluminium", width: 0.18, depth: 0.25 }, band: { material: "aluminium", height: 0.5, depth: 0.3 }, seed, skip: (e) => e !== edge, detail });
    base = LOBBY;
  }
  for (const [low, high] of PLANT) {
    if (high <= base || low >= to) continue;
    storeys(base, Math.min(to, Math.max(base, low)));
    plant(Math.max(base, low), Math.min(to, high));
    base = Math.min(to, high);
  }
  storeys(base, to);
  const column = (u: number, width: number): void => out.rib("anodized", along(u, from), along(u, to), width, 0.34, facing);
  if (full) {
    column(0, 0.8);
    column(1, 0.8);
    for (let k = 1; k < 5; k++) column(k / 5, 0.36);
    return;
  }
  // far off, a flat dark strip at each corner of the tube
  for (const u of [0, 1 - 1 / SIDE]) out.quad("anodized", along(u, from, 0.3), along(u + 1 / SIDE, from, 0.3), along(u + 1 / SIDE, to, 0.3), along(u, to, 0.3));
}

/** The roof of a tube: its deck, the parapet round it, and the plant standing on it. */
function roof(out: Builder, plan: Plan, y: number, detail: Detail): void {
  out.prism("roof", plan, y - 0.8, y - 0.2);
  for (let i = 0; i < 4; i++) {
    const [p, q] = [plan[i]!, plan[(i + 1) % 4]!];
    out.stick("anodized", [p[0], y + 0.3, p[1]], [q[0], y + 0.3, q[1]], 0.6, 1);
  }
  if (detail !== "full") return;
  const cx = (plan[0]![0] + plan[2]![0]) / 2;
  const cz = (plan[0]![1] + plan[2]![1]) / 2;
  out.box("roof", [cx - 7, y - 0.2, cz - 5], [cx + 2, y + 2.6, cz + 4]);
  out.box("louvre", [cx + 3.5, y - 0.2, cz - 2], [cx + 8, y + 1.6, cz + 6]);
  out.box("aluminium", [cx - 8.5, y - 0.2, cz + 6], [cx - 6, y + 1.1, cz + 8]);
}

/** The two tall antennas and the four short masts round them. */
function antennas(out: Builder, detail: Detail): void {
  const top = AT[108];
  mast(out, "white", [[2.1, top], [1.9, 466], [1.35, 467], [1.2, 494], [0.75, 495], [0.65, 514], [0.4, 515], [0.3, 527]], -3.5, SIDE, detail, 12);
  mast(out, "white", [[1.9, top], [1.75, 461], [1.25, 462], [1.1, 489], [0.65, 490], [0.5, 508], [0.3, 520]], 4, 0, detail, 12);
  for (const [x, z, high, near] of [
    [-10, SIDE + 6, 474, 0],
    [6.5, SIDE - 3, 470, 0],
    [-8, -6, 472, 1],
    [10, 5, 473, 1],
  ] as const) {
    const [mx, mz] = near === 0 ? [-3.5, SIDE] : [4, 0];
    out.stick("white", [x, top, z], [x, high, z], detail === "full" ? 0.75 : 1.1);
    if (detail !== "full") continue;
    for (const y of [top + 8, top + 17]) out.stick("white", [x, y, z], [mx, y, mz], 0.25);
    out.box("white", [x - 0.45, high - 5, z - 0.45], [x + 0.45, high - 2, z + 0.45]);
  }
}

/** The glass boxes that hang out from the 103rd floor on the west side. */
function ledges(out: Builder): void {
  const z = SIDE * 1.5;
  for (let i = 0; i < 4; i++) {
    const x = -6.6 + i * 4.4;
    const [x0, x1, y0, y1, z1] = [x - 1.5, x + 1.5, 410.6, 413.8, z + 1.35];
    out.pane("glassBlue", [x0, y0, z1], [x1 - x0, 0, 0], [0, y1 - y0, 0]);
    out.pane("glassBlue", [x1, y0, z1], [0, 0, z - z1], [0, y1 - y0, 0]);
    out.pane("glassBlue", [x0, y0, z], [0, 0, z1 - z], [0, y1 - y0, 0]);
    for (const y of [y0, y1]) out.box("aluminium", [x0 - 0.12, y - 0.12, z], [x1 + 0.12, y + 0.12, z1 + 0.12]);
    for (const px of [x0, x1]) out.stick("aluminium", [px, y0, z1], [px, y1, z1], 0.18);
  }
}

/** The three glazed floors added along the west front, the glass canopy on the south side, and the granite they stand on. */
function foot(out: Builder, detail: Detail): void {
  const half = SIDE * 1.5;
  out.box("granite", [-half - 6, 0, -half - 6], [half + 14, 0.6, half + 22]);
  curtainWall(out, { plan: rect(SIDE * 3 - 4, 13, 0, half + 6.5), from: 0.6, to: 15, floor: 4.8, bay: 3, glass: "glassBlue", mullion: { material: "aluminium", width: 0.18, depth: 0.3 }, band: { material: "aluminium", height: 0.45, depth: 0.35 }, seed: 70, detail });
  // its roof, falling in three steps to the street
  for (let k = 0; k < 3; k++) out.box(k === 0 ? "frame" : "glassBlue", [-half + 2, 15 - k * 1.4, half + k * 4.3], [half - 2, 15.5 - k * 1.4, half + (k + 1) * 4.3]);
  out.box("glassBlue", [half, 11.5, 2], [half + 10, 12.1, half - 2]);
  if (detail !== "full") return;
  for (const z of [4, 13, 22, half - 4]) {
    out.stick("aluminium", [half + 9, 0.6, z], [half + 9, 11.5, z], 0.45);
    out.stick("aluminium", [half, 12.3, z], [half + 10.2, 12.3, z], 0.25, 0.5);
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  TUBES.forEach(([gx, gz, top], i) => {
    const plan = rect(SIDE, SIDE, gx * SIDE, gz * SIDE);
    SIDES.forEach(([dx, dz], s) => {
      // only what stands above the tube beside it is seen
      const from = height(gx + dx, gz + dz);
      if (from < top) face(out, plan, dx, dz, from, top, 100 + i * 4 + s, detail);
    });
    roof(out, plan, top, detail);
  });
  antennas(out, detail);
  if (detail === "full") ledges(out);
  foot(out, detail);
  return out.done();
}

export const willisTower: Landmark = {
  id: "willis-tower",
  name: { en: "Willis Tower", ja: "ウィリス・タワー" },
  place: { en: "Chicago, Illinois, United States", ja: "アメリカ・イリノイ州シカゴ" },
  year: 1974,
  height: 527,
  heights: { architectural: 442.1, roof: 442.1, floor: 412.7 },
  heightSource: { en: "CTBUH, the council that keeps tall-building records: 442.1 m to the roof, 527 m to the tip, highest floor 412.7 m", ja: "高層ビル・都市居住協議会（CTBUH）：屋根まで442.1m、先端まで527m、最上階412.7m" },
  at: { lon: -87.6360, lat: 41.8787 },
  turn: 270,
  shape: {
    licence: { en: "Made for this package (MIT), traced from photographs", ja: "写真をなぞって、このパッケージ用に作成（MITライセンス）" },
    credit: { en: "Photographs by Potro (CC BY-SA 4.0), w_lemay and Harshil Shah (CC BY-SA 2.0), Wikimedia Commons", ja: "写真（ウィキメディア・コモンズ）：Potro（CC BY-SA 4.0）、w_lemay、Harshil Shah（CC BY-SA 2.0）" },
    basedOn: { en: "The tubes from the published description; bands, columns and antennas from photographs", ja: "9本の筒の並びは公開されている説明、黒い帯・柱・アンテナは写真" },
  },
  tags: ["skyscraper", "steel", "chicago"],
  status: "real",
  setting: { surroundings: "city", light: "crown", lamp: "#b4caff", from: 444 },
  build,
};
