// The Oriental Pearl Tower: three concrete columns and three leaning legs, the two great spheres with their bands of red triangular glazing, the five small
// ones and the hotel floors between the columns, the capsule sphere at the top of the concrete and the mast. Traced from photographs (NOTICE.md).
import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";
import { add, cross, hash, scale, sub, unit, type Vec3 } from "../vec.ts";

/** The great spheres: how high the middle stands and how far it reaches. */
const LOWER = { y: 95, r: 25 };
const UPPER = { y: 272, r: 22.5 };
const CAPSULE = { y: 346, r: 8 };
/** The three upright columns: how far from the middle, how thick, and where round the middle. */
const [APART, THICK] = [10, 4.5];
const COLUMNS = [Math.PI / 3, -Math.PI / 3, Math.PI];
/** The legs: where they lean from and to, and the balls on them. */
const LEGS = [0, (Math.PI * 2) / 3, (-Math.PI * 2) / 3];
const [HEAD_R, HEAD_Y, FOOT_R] = [9, 78, 53];

const way = (angle: number, r: number, y: number): Vec3 => [r * Math.sin(angle), y, r * Math.cos(angle)];
const RAD = Math.PI / 180;

/** A round bar from one point to another, smooth all round. */
function pipe(out: Builder, material: MaterialName, a: Vec3, b: Vec3, radius: number, sides: number): void {
  const along = unit(sub(b, a));
  const u = unit(cross(along, Math.abs(along[2]) > 0.95 ? [1, 0, 0] : [0, 0, 1]));
  const v = cross(u, along);
  const rows = [a, b].map((p) =>
    Array.from({ length: sides }, (_, i): Vec3 => {
      const turn = (i / sides) * Math.PI * 2;
      return add(p, add(scale(u, radius * Math.sin(turn)), scale(v, radius * Math.cos(turn))));
    }),
  );
  out.skin(material, rows);
}

/** A sphere, or the part of it between two latitudes in degrees. */
function globe(out: Builder, material: MaterialName, at: Vec3, r: number, from: number, to: number, sides: number, rows: number): void {
  const ring = (lat: number): Vec3[] =>
    Array.from({ length: sides }, (_, i): Vec3 => add(at, way((i / sides) * Math.PI * 2, r * Math.cos(lat * RAD), r * Math.sin(lat * RAD))));
  out.skin(
    material,
    Array.from({ length: rows + 1 }, (_, k) => ring(from + ((to - from) * k) / rows)),
  );
}

/** A band of a sphere glazed in triangles, with the steel lines between them. */
function triangles(out: Builder, at: Vec3, r: number, from: number, to: number, sides: number, rows: number, seed: number): void {
  const point = (lat: number, i: number, lift = 0): Vec3 => add(at, way((i / sides) * Math.PI * 2, (r + lift) * Math.cos(lat * RAD), (r + lift) * Math.sin(lat * RAD)));
  for (let k = 0; k < rows; k++) {
    const [y0, y1] = [from + ((to - from) * k) / rows, from + ((to - from) * (k + 1)) / rows];
    const shift = (k % 2) / 2;
    for (let i = 0; i < sides; i++) {
      const [a, b] = [i + shift, i + shift + 1];
      const tone = (n: number): number => 0.82 + 0.36 * hash(seed, i * 2 + n, k);
      out.tri("glassRuby", point(y0, a), point(y0, b), point(y1, a + 0.5), tone(0));
      out.tri("glassRuby", point(y0, b), point(y1, b + 0.5), point(y1, a + 0.5), tone(1));
      for (const [p, q] of [
        [point(y0, a, 0.08), point(y0, b, 0.08)],
        [point(y0, a, 0.08), point(y1, a + 0.5, 0.08)],
        [point(y0, b, 0.08), point(y1, a + 0.5, 0.08)],
      ] as const)
        out.rib("aluminium", p, q, 0.16, 0.12, sub(p, at));
    }
  }
}

/** The round windows of a sphere at one latitude. */
function portholes(out: Builder, at: Vec3, r: number, lat: number, count: number): void {
  for (let i = 0; i < count; i++) {
    const turn = ((i + 0.5) / count) * Math.PI * 2;
    const normal = way(turn, Math.cos(lat * RAD), Math.sin(lat * RAD));
    const middle = add(at, scale(normal, r + 0.12));
    const u = way(turn + Math.PI / 2, 1, 0);
    const v = cross(normal, u);
    const rim = (j: number): Vec3 => add(middle, add(scale(u, 0.75 * Math.cos((j / 8) * Math.PI * 2)), scale(v, 0.75 * Math.sin((j / 8) * Math.PI * 2))));
    for (let j = 0; j < 8; j++) out.tri("glassRuby", middle, rim(j), rim(j + 1), 0.55);
  }
}

/** The joints of a sphere's metal skin: fine meridians over its pale parts. */
function joints(out: Builder, at: Vec3, r: number, from: number, to: number, count: number): void {
  for (let i = 0; i < count; i++) {
    const turn = (i / count) * Math.PI * 2;
    for (let k = 0; k < 4; k++) {
      const [a, b] = [from + ((to - from) * k) / 4, from + ((to - from) * (k + 1)) / 4];
      const p = add(at, way(turn, (r + 0.03) * Math.cos(a * RAD), (r + 0.03) * Math.sin(a * RAD)));
      const q = add(at, way(turn, (r + 0.03) * Math.cos(b * RAD), (r + 0.03) * Math.sin(b * RAD)));
      out.rib("cladding", p, q, 0.1, 0.05, sub(p, at));
    }
  }
}

/** The two great spheres: pale metal above and below, the red triangles, the dark window strip and the deck that stands out. */
function greatSpheres(out: Builder, detail: Detail): void {
  const full = detail === "full";
  const pale: MaterialName = full ? "aluminium" : "cladding";
  const [sides, fine] = full ? [64, 48] : [14, 14];
  const low: Vec3 = [0, LOWER.y, 0];
  const high: Vec3 = [0, UPPER.y, 0];
  globe(out, pale, low, LOWER.r, -90, -26, sides, full ? 12 : 2);
  globe(out, pale, low, LOWER.r, 30, 90, sides, full ? 12 : 2);
  globe(out, full ? "glassDeck" : "farBronze", low, LOWER.r - 0.4, -2, 7, sides, 1);
  globe(out, pale, high, UPPER.r, -90, -9, sides, full ? 14 : 3);
  globe(out, full ? "glassDeck" : "farBronze", high, UPPER.r - 0.2, -3, 7, sides, 1);
  if (!full) {
    for (const [at, r, from, to] of [
      [low, LOWER.r, -26, -2],
      [low, LOWER.r, 7, 30],
      [high, UPPER.r, 7, 80],
    ] as const)
      globe(out, "farRuby", at, r, from, to, sides, to - from > 40 ? 4 : 1);
    globe(out, pale, high, UPPER.r, 80, 90, sides, 1);
    out.turned(pale, [[UPPER.r - 0.2, UPPER.y - 4.5], [UPPER.r + 1.4, UPPER.y - 3.6], [UPPER.r - 0.1, UPPER.y - 1.2]], 0, 0, sides);
    return;
  }
  triangles(out, low, LOWER.r, -26, -2, fine, 3, 11);
  triangles(out, low, LOWER.r, 7, 30, fine, 3, 13);
  triangles(out, high, UPPER.r, 7, 80, fine, 9, 17);
  globe(out, "aluminium", high, UPPER.r, 80, 90, sides, 2);
  portholes(out, low, LOWER.r, -39, 44);
  portholes(out, low, LOWER.r, 42, 44);
  joints(out, low, LOWER.r, -80, -26, 72);
  joints(out, low, LOWER.r, 30, 75, 72);
  joints(out, high, UPPER.r, -75, -9, 72);
  // the outdoor ledge under the upper windows, and the floor lines behind the glass strips
  out.turned("aluminium", [[UPPER.r - 0.4, UPPER.y - 4.5], [UPPER.r + 1.5, UPPER.y - 3.6], [UPPER.r + 1.5, UPPER.y - 2.6], [UPPER.r - 0.1, UPPER.y - 1.2]], 0, 0, sides);
  for (let i = 0; i < 96; i++) {
    const turn = (i / 96) * Math.PI * 2;
    out.stick("cladding", way(turn, UPPER.r + 1.4, UPPER.y - 2.6), way(turn, UPPER.r + 1.4, UPPER.y - 1.2), 0.1);
    out.rib("aluminium", way(turn, UPPER.r - 0.1, UPPER.y - 1.2), way(turn, UPPER.r - 0.25, UPPER.y + 2.7), 0.18, 0.15, way(turn, 1, 0));
    out.rib("aluminium", way(turn, LOWER.r - 0.4, LOWER.y - 0.9), way(turn, LOWER.r - 0.55, LOWER.y + 3), 0.18, 0.15, way(turn, 1, 0));
  }
  out.turned("aluminium", [[LOWER.r - 0.1, LOWER.y + 0.9], [LOWER.r + 0.35, LOWER.y + 1.2], [LOWER.r - 0.15, LOWER.y + 1.5]], 0, 0, sides);
}

/** The columns and legs of concrete, with the metal balls where the struts meet the legs. */
function structure(out: Builder, detail: Detail): void {
  const full = detail === "full";
  const [sides, stone] = [full ? 28 : 8, "concreteWarm" as const];
  for (const angle of COLUMNS) {
    const [x, , z] = way(angle, APART, 0);
    out.turned(stone, [[THICK, 0], [THICK, UPPER.y - 14]], x, z, sides);
    // the joints between one pour of concrete and the next
    if (full)
      for (let y = 6; y < UPPER.y - 16; y += 6.2) out.turned("concrete", [[THICK + 0.04, y], [THICK + 0.04, y + 0.18]], x, z, sides);
  }
  for (const angle of LEGS) {
    const on = (y: number): Vec3 => way(angle, FOOT_R + (HEAD_R - FOOT_R) * (y / HEAD_Y), y);
    // the leaning end starts inside a pad, so that none of it goes under the ground
    out.turned(stone, [[4.6, 0], [4.2, 3]], on(1)[0], on(1)[2], sides);
    pipe(out, stone, on(2), way(angle, HEAD_R, HEAD_Y), 3.5, sides);
    if (full) for (let y = 6; y < 68; y += 6.2) pipe(out, "concrete", on(y), on(y + 0.2), 3.55, sides);
    const ball = on(32);
    globe(out, full ? "steel" : "cladding", ball, 5.8, -90, 90, full ? 32 : 8, full ? 16 : 4);
    if (full) joints(out, ball, 5.8, -70, 70, 20);
    pipe(out, stone, ball, way(angle, 12, 6), 2, full ? 16 : 6);
  }
  // the glazed lift shaft in the middle of the columns, up to the lower sphere
  out.turned(full ? "glassJade" : "farSage", [[3, 0], [3, 72]], 0, 0, full ? 16 : 6);
  if (full) {
    for (let i = 0; i < 8; i++) out.stick("aluminium", way((i / 8) * Math.PI * 2, 3.1, 0), way((i / 8) * Math.PI * 2, 3.1, 72), 0.22);
    for (let y = 4; y < 70; y += 4) out.turned("aluminium", [[3.12, y], [3.12, y + 0.2]], 0, 0, 16);
    // the collar that ties the columns below the lower sphere
    for (let i = 0; i < 3; i++) out.stick("concreteWarm", way(COLUMNS[i]!, APART, 36), way(COLUMNS[(i + 1) % 3]!, APART, 36), 2.2, 2.6);
  }
}

/** Between the two spheres: the five small spheres, and the little floors with their red bands. */
function between(out: Builder, detail: Detail): void {
  const full = detail === "full";
  // each hangs like a bowl under one of the little floors
  for (const y of [136, 160, 183, 207, 231]) {
    globe(out, full ? "aluminium" : "cladding", [0, y, 0], 5, -90, 90, full ? 28 : 8, full ? 14 : 4);
    if (full) joints(out, [0, y, 0], 5, -75, 75, 24);
  }
  for (const y of [121, 143, 167, 190, 214, 238]) {
    const box = (half: number, from: number, to: number, material: MaterialName): void => out.box(material, [-half, from, -3], [half, to, 9]);
    box(6, y - 2.6, y - 0.9, full ? "concreteWarm" : "farStone");
    box(5.8, y - 0.9, y + 0.9, full ? "glassRuby" : "farRuby");
    box(6, y + 0.9, y + 2, full ? "concreteWarm" : "farStone");
    if (!full) continue;
    for (let x = -5.8; x <= 5.8; x += 1.16) out.stick("aluminium", [x, y - 0.9, 9.05], [x, y + 0.9, 9.05], 0.12);
    for (let x = -6; x <= 6; x += 1.5) out.stick("cladding", [x, y + 2, 9], [x, y + 3.2, 9], 0.08);
    out.stick("cladding", [-6, y + 3.2, 9], [6, y + 3.2, 9], 0.14);
    for (const x of [-6, 6]) out.box("concreteWarm", [x - 0.7, y - 3, 7.6], [x + 0.7, y + 2.4, 9.6]);
  }
}

/** Above the upper sphere: the concrete neck, the drum of antennas, the capsule and the mast to its red and white tip. */
function crown(out: Builder, detail: Detail): void {
  const full = detail === "full";
  const sides = full ? 24 : 8;
  const foot = UPPER.y + UPPER.r - 0.6;
  out.turned("concreteWarm", [[5.5, foot], [5, 310]], 0, 0, sides);
  out.turned("louvre", [[3.6, 310], [3.6, 339]], 0, 0, sides);
  if (full) {
    for (let y = 311; y <= 338; y += 3) {
      out.turned("cladding", [[5.2, y], [5.2, y + 0.25]], 0, 0, sides);
      for (let i = 0; i < 24; i++) {
        const turn = (i / 24) * Math.PI * 2;
        out.stick("cladding", way(turn, 3.6, y + 0.1), way(turn, 5.2, y + 0.1), 0.14);
        out.stick("cladding", way(turn, 5.2, y), way(turn, 5.2, y + 3), 0.14);
      }
    }
    out.turned("cladding", [[5, 309.6], [6.4, 310.4], [6.4, 311], [3.6, 311.2]], 0, 0, sides);
  }
  const at: Vec3 = [0, CAPSULE.y, 0];
  globe(out, full ? "aluminium" : "cladding", at, CAPSULE.r, -90, -4, full ? 40 : 10, full ? 8 : 2);
  globe(out, full ? "cladding" : "farSage", at, CAPSULE.r, 28, 90, full ? 40 : 10, full ? 6 : 2);
  if (full) {
    triangles(out, at, CAPSULE.r, -4, 12, 32, 1, 23);
    triangles(out, at, CAPSULE.r, 16, 28, 32, 1, 29);
    globe(out, "glassDeck", at, CAPSULE.r - 0.1, 12, 16, 40, 1);
    joints(out, at, CAPSULE.r, -70, -5, 40);
  } else globe(out, "farRuby", at, CAPSULE.r, -4, 28, 10, 1);
  // the square mast in two lengths, the platform, and the needle
  out.turned("cladding", [[3, CAPSULE.y + CAPSULE.r - 0.4], [3, 386]], 0, 0, full ? 4 : 4);
  if (full)
    for (let y = 356; y < 386; y += 2.4) out.turned("louvre", [[3.5, y], [3.5, y + 0.3]], 0, 0, 4);
  out.turned("cladding", [[3, 386], [1.4, 388], [1.4, 412]], 0, 0, sides);
  out.turned("louvre", [[1.4, 412], [3.2, 413], [3.2, 414.4], [1, 415.5]], 0, 0, sides);
  out.turned("cladding", [[1, 415.5], [0.7, 440]], 0, 0, full ? 12 : 4);
  for (let i = 0; i < 4; i++) out.turned(i % 2 ? "white" : "red", [[0.7 - i * 0.06, 440 + i * 7], [i === 3 ? 0.05 : 0.64 - i * 0.06, 447 + i * 7]], 0, 0, full ? 12 : 4);
  if (full)
    for (const y of [362, 374, 398, 424, 436])
      for (let i = 0; i < 4; i++) out.stick("cladding", [0, y, 0], way((i / 4) * Math.PI * 2 + 0.4, y < 386 ? 5.5 : 2.8, y), 0.18);
}

/** The foot: the round terrace the columns stand in, its glazed pavilion and the canopy over the way in. */
function terrace(out: Builder, detail: Detail): void {
  const full = detail === "full";
  const sides = full ? 72 : 12;
  out.turned("concrete", [[62, 0], [62, 1.4], [56, 1.4]], 0, 0, sides);
  out.turned("concrete", [[24, 0.4], [24, 1.8], [18, 2]], 0, 0, sides);
  out.turned(full ? "glassJade" : "farSage", [[18, 2], [18, 7]], 0, 0, sides);
  out.turned("cladding", [[18, 7], [19, 7.4], [19, 8], [12, 8.6], [0.1, 8.8]], 0, 0, sides);
  if (full) for (let i = 0; i < 48; i++) out.rib("aluminium", way((i / 48) * Math.PI * 2, 18, 2), way((i / 48) * Math.PI * 2, 18, 7), 0.2, 0.2, way((i / 48) * Math.PI * 2, 1, 0));
  // the canopy over the entrance, in front of the front leg
  const bays = full ? 16 : 4;
  const spread = (i: number): number => -0.45 + (0.9 * i) / bays;
  for (let i = 0; i < bays; i++) {
    const [a, b] = [spread(i), spread(i + 1)];
    out.quad(full ? "glassPale" : "farSage", way(a, 62, 6), way(b, 62, 6), way(b, 46, 11), way(a, 46, 11));
    if (!full) continue;
    out.stick("aluminium", way(a, 62, 6.1), way(a, 46, 11.1), 0.3);
    out.stick("aluminium", way(a, 62, 6), way(b, 62, 6), 0.5);
    out.stick("aluminium", way(a, 46, 11), way(b, 46, 11), 0.5);
    out.stick("aluminium", way(a, 61, 0), way(a, 61, 6), 0.45);
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  terrace(out, detail);
  structure(out, detail);
  greatSpheres(out, detail);
  between(out, detail);
  crown(out, detail);
  return out.done();
}

export const orientalPearlTower: Landmark = {
  id: "oriental-pearl-tower",
  name: { en: "Oriental Pearl Tower", ja: "東方明珠電視塔" },
  place: { en: "Shanghai, China", ja: "中国・上海" },
  year: 1995,
  height: 468,
  heights: { architectural: 468, floor: 342 },
  heightSource: { en: "CTBUH: 468 m to the tip, highest floor 342 m", ja: "高層ビル・都市居住協議会（CTBUH）：先端まで468m、最上階342m" },
  at: { lon: 121.4953, lat: 31.2419 },
  turn: 255,
  shape: {
    licence: { en: "Made for this package (MIT), traced from photographs", ja: "写真をなぞって、このパッケージ用に作成（MITライセンス）" },
    credit: { en: "Traced from photographs by Balon Greyjoy and Gary Todd (CC0), Jakub Hałun (CC BY-SA 3.0) and Tim Sheerman-Chase (CC BY 2.0), Wikimedia Commons; no image is included", ja: "Balon GreyjoyとGary Todd（CC0）、Jakub Hałun（CC BY-SA 3.0）、Tim Sheerman-Chase（CC BY 2.0）の写真（ウィキメディア・コモンズ）をなぞって作成。画像は含まれません" },
    basedOn: { en: "Columns, legs, spheres, decks and mast from photographs, scaled to the published heights and sphere sizes", ja: "柱、脚、球体、展望台、アンテナは写真から取り、公表されている高さと球の大きさに合わせています" },
  },
  tags: ["tower", "spheres", "asia"],
  status: "real",
  setting: { surroundings: "waterfront", light: "lattice", lamp: "#ffb0e6" },
  build,
};
