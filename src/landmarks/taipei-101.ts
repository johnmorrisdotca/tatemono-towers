// Taipei 101: a sloped foot of 25 floors, the four coins, eight stacked segments of eight floors each that lean outwards, and above them the narrow
// upper tower, the bowl of rings and the pinnacle. Blue-green glass, corners notched twice, curled ruyi ornaments at the head of every segment.
// The outline and its levels are traced from photographs, scaled to the published heights (NOTICE.md).
import { Builder, type Mesh } from "../mesh.ts";
import { curtainWall, deck, louvres } from "../parts/facade.ts";
import { outward, type Plan, type Point, rect } from "../parts/plan.ts";
import type { MaterialName } from "../materials.ts";
import type { Detail, Landmark } from "../types.ts";
import { add, cross, scale, unit, type Vec3 } from "../vec.ts";

/** Where the sloped foot ends, where the first segment starts, how high each segment is, and the side of the square at the foot and head of one. */
const FOOT = 112;
const FIRST = 119;
const HIGH = 34;
const [NARROW, WIDE] = [47.5, 53];
const TOP = FIRST + HIGH * 8;

/** A square of side `side` with each corner cut back in two steps of `step` metres. */
function notched(side: number, step: number): Plan {
  const h = side / 2;
  const corner: Point[] = [
    [h, h - 2 * step],
    [h - step, h - 2 * step],
    [h - step, h - step],
    [h - 2 * step, h - step],
    [h - 2 * step, h],
  ];
  const points: Point[] = [];
  for (let k = 0; k < 4; k++) {
    const [s, c] = [Math.round(Math.sin((k * Math.PI) / 2)), Math.round(Math.cos((k * Math.PI) / 2))];
    for (const [x, z] of corner) points.push([x * c - z * s, x * s + z * c]);
  }
  return outward(points);
}

/** Across and out, for one of the four faces: 0 is the front. */
const sides = (k: number): { along: Vec3; out: Vec3 } => {
  const a = (k * Math.PI) / 2;
  const [s, c] = [Math.round(Math.sin(a)), Math.round(Math.cos(a))];
  return { along: [c, 0, -s], out: [s, 0, c] };
};
/** The point `across` metres along a face, `out` metres from the middle of the tower. */
const on = (k: number, across: number, y: number, out: number): Vec3 => {
  const { along, out: n } = sides(k);
  return add(add(scale(along, across), scale(n, out)), [0, y, 0]);
};

/** A round plate standing upright, facing `n`. */
function disc(out: Builder, material: MaterialName, middle: Vec3, n: Vec3, radius: number, thick: number, segs: number): void {
  const right = unit(cross([0, 1, 0], n));
  const at = (i: number, proud: number): Vec3 => {
    const a = (i / segs) * Math.PI * 2;
    return add(add(add(middle, scale(right, Math.cos(a) * radius)), [0, Math.sin(a) * radius, 0]), scale(n, proud));
  };
  const front = add(middle, scale(n, thick / 2));
  for (let i = 0; i < segs; i++) {
    out.tri(material, front, at(i, thick / 2), at(i + 1, thick / 2));
    out.quad(material, at(i, -thick / 2), at(i + 1, -thick / 2), at(i + 1, thick / 2), at(i, thick / 2));
  }
}

/** The curled ornament that hangs under the head of a segment, at the middle of a face: a cloud of three lobes, its curls, a stem and a knob. */
function ruyi(out: Builder, k: number, y: number, far: number, size: number, full: boolean): void {
  const n = sides(k).out;
  disc(out, "stainless", on(k, 0, y, far + 0.75), n, size * 0.85, 1.1, full ? 16 : 6);
  if (!full) return;
  for (const side of [-1, 1]) {
    disc(out, "stainless", on(k, side * size * 0.82, y - size * 0.3, far + 0.7), n, size * 0.66, 1, 12);
    // the curl, wound inwards from the foot of the lobe
    const at = (i: number): Vec3 => {
      const a = -Math.PI / 2 + (i / 10) * Math.PI * 2.4;
      const r = size * 0.48 * (1 - i / 16);
      return on(k, side * (size * 0.82 + Math.cos(a) * r), y - size * 0.3 + Math.sin(a) * r, far + 1.24);
    };
    for (let i = 0; i < 10; i++) out.stick("louvre", at(i), at(i + 1), size * 0.11, 0.1);
  }
  out.stick("stainless", on(k, 0, y - size * 0.6, far + 0.8), on(k, 0, y - size * 2.5, far + 0.8), size * 0.5, 1, sides(k).along);
  disc(out, "stainless", on(k, 0, y - size * 2.8, far + 0.85), n, size * 0.62, 1.2, 12);
}

/** One of the eight segments: leaning walls with a ledge at every floor, the upturned parapet and its ornaments. */
function segment(out: Builder, k: number, detail: Detail): void {
  const full = detail === "full";
  const [y0, y1] = [FIRST + HIGH * k, FIRST + HIGH * (k + 1)];
  const step = 2.5;
  curtainWall(out, {
    plan: notched(NARROW, step),
    top: notched(WIDE, step),
    from: y0,
    to: y1,
    floor: HIGH / 8,
    bay: 1.55,
    glass: "glassJade",
    mullion: { material: "aluminium", width: 0.09, depth: 0.14 },
    band: { material: "aluminium", height: 0.5, depth: 0.28 },
    vary: 0.14,
    seed: 100 + k,
    far: { glass: "farTeal", line: "farTealLine", rows: HIGH / 4 },
    detail,
  });
  deck(out, "roof", notched(WIDE - 0.3, step), y1, 0.5);
  const half = WIDE / 2;
  const face = half - 2 * step;
  for (let f = 0; f < 4; f++) {
    // the parapet lifts towards the corners, like an eave
    const parts = full ? 12 : 2;
    const lift = (u: number): number => y1 - 0.5 + 1.7 * (2 * u - 1) ** 2;
    for (let i = 0; i < parts; i++) {
      const [u0, u1] = [i / parts, (i + 1) / parts];
      out.stick("aluminium", on(f, face * (2 * u0 - 1), lift(u0), half + 0.25), on(f, face * (2 * u1 - 1), lift(u1), half + 0.25), 0.7, 1);
      if (full) out.quad("cladding", on(f, face * (2 * u0 - 1), y1 - 1.4, half + 0.1), on(f, face * (2 * u1 - 1), y1 - 1.4, half + 0.1), on(f, face * (2 * u1 - 1), lift(u1), half + 0.1), on(f, face * (2 * u0 - 1), lift(u0), half + 0.1));
    }
    ruyi(out, f, y1 - 3.4, half - 0.2, 2.4, full);
    if (!full) continue;
    // at each end of the face, a bracket curling out sideways
    for (const side of [-1, 1]) {
      const at = side * (face + 0.2);
      out.stick("stainless", on(f, at, y1 - 6, half - 0.6), on(f, at, y1 + 1.2, half + 1.4), 1.6, 1.5, sides(f).along);
      disc(out, "stainless", on(f, at, y1 - 4, half + 0.6), sides(f).along, 1.8, 1.4, 12);
    }
  }
}

/** The sloped foot, the band above it with a coin on each face, and the ways in. */
function foot(out: Builder, detail: Detail): void {
  const full = detail === "full";
  const [low, high] = [63, 50];
  const step = 2.5;
  curtainWall(out, {
    plan: notched(low, step),
    top: notched(high, step),
    from: 0,
    to: FOOT,
    floor: 4.3,
    bay: 1.6,
    glass: "glassJade",
    mullion: { material: "aluminium", width: 0.1, depth: 0.16 },
    band: { material: "cladding", height: 0.8, depth: 0.3 },
    vary: 0.14,
    seed: 90,
    far: { glass: "farTeal", line: "farTealLine", rows: 8.6 },
    detail,
  });
  out.prism("cladding", notched(high, step), FOOT, FIRST, { top: "roof" });
  const half = high / 2;
  for (let f = 0; f < 4; f++) {
    const n = sides(f).out;
    const middle = on(f, 0, 115.8, half + 0.9);
    disc(out, "aluminium", middle, n, 6.3, 2, full ? 40 : 8);
    disc(out, "glassDeck", on(f, 0, 115.8, half + 2), n, 5, 0.2, full ? 40 : 8);
    if (!full) continue;
    for (const side of [-1, 1]) {
      out.stick("aluminium", on(f, -1.7, 115.8 + side * 1.7, half + 2.2), on(f, 1.7, 115.8 + side * 1.7, half + 2.2), 0.35);
      out.stick("aluminium", on(f, side * 1.7, 115.8 - 1.7, half + 2.2), on(f, side * 1.7, 115.8 + 1.7, half + 2.2), 0.35);
      out.stick("aluminium", on(f, side * 4.9, 115.8, half + 2.2), on(f, side * 1.7, 115.8, half + 2.2), 0.3);
      out.stick("aluminium", on(f, 0, 115.8 + side * 4.9, half + 2.2), on(f, 0, 115.8 + side * 1.7, half + 2.2), 0.3);
    }
    for (let i = -3; i <= 3; i++) if (i) out.stick("frame", on(f, i * 2.9, FOOT + 0.6, half + 0.1), on(f, i * 2.9, FIRST - 0.6, half + 0.1), 0.3);
    // the darker plant floors up the middle of each face
    for (let row = 0; row < 3; row++) {
      const y = 36 + row * 4.3;
      const far = (low + (high - low) * (y / FOOT)) / 2;
      for (const x of [-11, -3.5, 4]) out.stick("louvre", on(f, x, y, far + 0.1), on(f, x + 6.5, y, far + 0.1), 0.3, 3.2);
    }
    // the way in: a canopy, tall glass doors under it
    const ground = low / 2;
    out.sheet("glassBlue", on(f, -8, 0.1, ground + 0.3), scale(sides(f).along, 16), [0, 9, 0]);
    for (let x = -8; x <= 8; x += 2) out.stick("aluminium", on(f, x, 0, ground + 0.45), on(f, x, 9, ground + 0.45), 0.16);
    out.stick("aluminium", on(f, -10, 9.6, ground + 2), on(f, 10, 9.6, ground + 2), 4.5, 0.6, n);
  }
}

/** Everything above the eighth segment: the roof storeys, the upper tower, the plant box, the bowl and the pinnacle. */
function crown(out: Builder, detail: Detail): void {
  const full = detail === "full";
  const wall = (side: number, top: number, from: number, to: number, ledge: number, seed: number): void => {
    curtainWall(out, {
      plan: notched(side, side * 0.035),
      top: notched(top, side * 0.035),
      from,
      to,
      floor: 4.2,
      bay: 1.5,
      glass: "glassJade",
      mullion: { material: "aluminium", width: 0.09, depth: 0.14 },
      band: { material: "cladding", height: 0.95, depth: ledge },
      seed,
      far: { glass: "farTeal", line: "farTealLine", rows: 6, share: 0.4 },
      detail,
    });
    deck(out, "roof", notched(top - 0.2, side * 0.035), to, 0.4);
  };
  wall(30, 30, TOP, TOP + 9, 1.1, 200);
  wall(15, 19, TOP + 9, TOP + 37, 1.35, 210);
  wall(19, 20.5, TOP + 37, TOP + 50, 2.2, 220);
  for (let f = 0; f < 4; f++) {
    ruyi(out, f, TOP + 33, 9.3, 1.4, full);
    if (!full) continue;
    for (const side of [-1, 1]) disc(out, "aluminium", on(f, side * 8.2, TOP + 33, 9.6), sides(f).along, 0.8, 0.6, 10);
    // the struts that brace the foot of the upper tower, the frames at the corners and the rails
    out.stick("cladding", on(f, 0, TOP + 9, 14.4), on(f, 0, TOP + 17, 8.2), 1.6, 0.8, sides(f).along);
    for (const x of [-13.5, -11.5, -9.5]) out.stick("frame", on(f, x, TOP + 9, 14.6), on(f, x, TOP + 15, 14.6), 0.25);
    for (const y of [TOP + 12, TOP + 15]) out.stick("frame", on(f, -13.5, y, 14.6), on(f, -9.5, y, 14.6), 0.2);
    for (const [y, far] of [
      [TOP + 10.2, 15.2],
      [TOP + 51.2, 10.4],
    ] as const) {
      out.stick("rail", on(f, -far, y, far), on(f, far, y, far), 0.12);
      for (let i = -5; i <= 5; i++) out.stick("rail", on(f, (i / 5) * far, y - 1.2, far), on(f, (i / 5) * far, y, far), 0.08);
    }
  }
  const box = TOP + 50;
  louvres(out, rect(10, 10), box, box + 11, detail, { back: "blackMetal", blade: "cladding" }, 0.5, { material: "cladding", width: 0.3, depth: 0.4, bay: 5 });
  // the bowl: rings one above another, each wider than the last
  const bowl = box + 11;
  for (let i = 0; i < 7; i++) {
    const [r, y] = [4.3 + i * 0.42, bowl + i * 0.85];
    out.turned(i % 2 ? "cladding" : "antenna", [[r - 0.7, y], [r, y + 0.25], [r, y + 0.5], [r - 0.7, y + 0.75]], 0, 0, full ? 32 : 8);
  }
  out.turned("blackMetal", [[3, bowl], [3, bowl + 6]], 0, 0, full ? 20 : 6);
  // the pinnacle: a square shaft in metal panels, then discs round it
  if (!full) out.turned("antenna", [[3.1, bowl + 6], [1.85, 489]], 0, 0, 4);
  else
    curtainWall(out, {
      plan: rect(4.4, 4.4),
      top: rect(2.6, 2.6),
      from: bowl + 6,
      to: 489,
      floor: 1.6,
      bay: 1.4,
      glass: "antenna",
      band: { material: "frame", height: 0.1, depth: 0.04 },
      mullion: { material: "frame", width: 0.08, depth: 0.05 },
      seed: 230,
      detail,
    });
  out.turned("antenna", [[1.3, 489], [1.15, 505.6]], 0, 0, full ? 16 : 6);
  for (let i = 0; i < 9; i++) {
    const y = 489.2 + i * 1.8;
    out.turned("cladding", [[1.2, y], [1.95, y + 0.25], [1.95, y + 0.85], [1.2, y + 1.1]], 0, 0, full ? 20 : 6);
  }
  out.turned("antenna", [[1.15, 505.6], [1.3, 506.4], [0.6, 507.4], [0.08, 508]], 0, 0, full ? 16 : 6);
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  foot(out, detail);
  for (let k = 0; k < 8; k++) segment(out, k, detail);
  crown(out, detail);
  return out.done();
}

export const taipei101: Landmark = {
  id: "taipei-101",
  name: { en: "Taipei 101", ja: "台北101" },
  place: { en: "Taipei, Taiwan", ja: "台湾・台北" },
  year: 2004,
  height: 508,
  heights: { architectural: 508, floor: 438 },
  heightSource: { en: "CTBUH, the council that keeps tall-building records: 508 m to the tip, highest floor 438 m", ja: "高層ビル・都市居住協議会（CTBUH）：先端まで508m、最上階438m" },
  at: { lon: 121.5646, lat: 25.0339 },
  turn: 181,
  shape: {
    licence: { en: "Made for this package (MIT), traced from photographs", ja: "写真をなぞって、このパッケージ用に作成（MITライセンス）" },
    credit: { en: "Traced from photographs by AngMoKio and CEphoto, Uwe Aranas (CC BY-SA 3.0) and Sinsyuan (CC BY-SA 4.0), Wikimedia Commons; no image is included", ja: "AngMoKio、CEphoto, Uwe Aranas（CC BY-SA 3.0）、Sinsyuan（CC BY-SA 4.0）の写真（ウィキメディア・コモンズ）をなぞって作成。画像は含まれません" },
    basedOn: { en: "The outline, levels and ornaments from photographs, scaled to the published heights", ja: "輪郭、階の高さ、装飾は写真から取り、公表されている高さに合わせています" },
  },
  tags: ["skyscraper", "glass", "asia"],
  status: "real",
  setting: { surroundings: "city", light: "crown", lamp: "#ad54ff", from: 438 },
  build,
};
