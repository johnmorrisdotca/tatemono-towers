// Makkah Clock Royal Tower: a stone and glass shaft, the corbelled floors and dark gallery over it, four clock faces between corner turrets, the glass
// jewel, the gilded spire and the crescent; round its foot the six lower towers of the complex, four of them under white tent roofs, on a base of arcades.
// Levels, faces and ornaments are traced from photographs, the plan sizes from photographs checked against a map (NOTICE.md).
// The lettering over the front and back clocks and on the front band is traced outline for outline from a photograph
// (makkah-lettering.ts); the lettering over the side clocks, on their bands and on the turrets, and the emblem on the dials, are left out.
import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";
import { add, hash, scale, type Vec3 } from "../vec.ts";
import { TAKBIR, WAQF } from "./makkah-lettering.ts";

type Point = readonly [number, number];

/** One face of a wall, measured along from its left end as seen from outside. */
interface Side {
  at: (s: number, y: number, proud?: number) => Vec3;
  along: Vec3;
  out: Vec3;
  wide: number;
}

/** A rectangle with its corners cut, round from the front left, counter-clockwise from above. */
function cornered(x: number, z: number, w: number, d: number, cut: number): Point[] {
  const [a, b] = [w / 2, d / 2];
  return (
    [
      [-a + cut, b],
      [a - cut, b],
      [a, b - cut],
      [a, -b + cut],
      [a - cut, -b],
      [-a + cut, -b],
      [-a, -b + cut],
      [-a, b - cut],
    ] as const
  ).map(([px, pz]) => [x + px, z + pz] as const);
}

function sideOf(a: Point, b: Point): Side {
  const wide = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const along: Vec3 = [(b[0] - a[0]) / wide, 0, (b[1] - a[1]) / wide];
  const out: Vec3 = [-along[2], 0, along[0]];
  return { at: (s, y, proud = 0) => [a[0] + along[0] * s + out[0] * proud, y, a[1] + along[2] * s + out[2] * proud], along, out, wide };
}

const sidesOf = (plan: readonly Point[]): Side[] => plan.map((p, i) => sideOf(p, plan[(i + 1) % plan.length]!));

/** A block of stone over an outline, with its roof, and its underside where it juts out over what is below. */
function block(out: Builder, material: MaterialName, plan: readonly Point[], from: number, to: number, roof: MaterialName = material, under = false): void {
  for (const side of sidesOf(plan)) out.quad(material, side.at(0, from), side.at(side.wide, from), side.at(side.wide, to), side.at(0, to));
  const middle: Point = [plan.reduce((s, p) => s + p[0], 0) / plan.length, plan.reduce((s, p) => s + p[1], 0) / plan.length];
  plan.forEach((a, i) => {
    const b = plan[(i + 1) % plan.length]!;
    out.tri(roof, [middle[0], to, middle[1]], [a[0], to, a[1]], [b[0], to, b[1]]);
    if (under) out.tri(material, [middle[0], from, middle[1]], [b[0], from, b[1]], [a[0], from, a[1]], 0.75);
  });
}

/** A flat panel on a face. */
function panel(out: Builder, material: MaterialName, side: Side, s0: number, s1: number, y0: number, y1: number, proud: number, shade = 1): void {
  out.quad(material, side.at(s0, y0, proud), side.at(s1, y0, proud), side.at(s1, y1, proud), side.at(s0, y1, proud), shade);
}

/** A pointed arch on a face, its foot at y and its point `high` above: the glass, and with a rim the curve of its head and the stone round it. */
function arch(out: Builder, side: Side, s: number, y: number, wide: number, high: number, proud: number, glass: MaterialName, rim: MaterialName | undefined, shade = 1): void {
  const h = wide / 2;
  const spring = y + Math.max(0, high - wide * 0.85);
  const rise = y + high - spring;
  const head: readonly Point[] = rim
    ? [
        [h, spring],
        [h * 0.62, spring + rise * 0.66],
        [0, y + high],
        [-h * 0.62, spring + rise * 0.66],
        [-h, spring],
      ]
    : [
        [h, spring],
        [0, y + high],
        [-h, spring],
      ];
  const edge: readonly Point[] = [[-h, y], [h, y], ...head];
  const at = ([u, v]: Point, lift = 0): Vec3 => side.at(s + u, v, proud + lift);
  for (let i = 0; i < edge.length; i++) out.tri(glass, at([0, spring]), at(edge[i]!), at(edge[(i + 1) % edge.length]!), shade);
  if (!rim) return;
  const thick = Math.max(0.3, wide * 0.09);
  for (let i = 1; i < edge.length; i++) out.rib(rim, at(edge[i]!, 0.1), at(edge[(i + 1) % edge.length]!, 0.1), thick, 0.4, side.out);
}

interface Glazing {
  /** The stone at each end of the face, and between two bays. */
  corner: number;
  pier: number;
  /** About how wide a glazed bay is. */
  bay: number;
  floor: number;
  seed: number;
  /** Each pane parted in two, with a line across it: for the tower that is looked at closest. */
  fine?: boolean;
}

/** Tall strips of green glass between stone piers: floor by floor in the full form, and far off as strips crossed by broad stone lines. */
function glazing(out: Builder, side: Side, from: number, to: number, g: Glazing, detail: Detail): void {
  const room = side.wide - g.corner * 2;
  if (room < 2 || to - from < 3) return;
  const bays = Math.max(1, Math.round((room + g.pier) / (g.bay + g.pier)));
  const wide = (room - g.pier * (bays - 1)) / bays;
  const floors = Math.max(1, Math.round((to - from) / g.floor));
  const high = (to - from) / floors;
  for (let b = 0; b < bays; b++) {
    const s0 = g.corner + b * (wide + g.pier);
    if (detail !== "full") {
      // far off, each bay reads as two narrow strips of glass
      for (const u of [0, 0.56]) panel(out, "farJade", side, s0 + wide * u, s0 + wide * (u + 0.44), from, to, 0.25);
      continue;
    }
    for (let f = 0; f < floors; f++) {
      const y = from + f * high;
      const parts = g.fine ? 2 : 1;
      for (let part = 0; part < parts; part++)
        panel(out, "glassGreen", side, s0 + (part * wide) / parts, s0 + ((part + 1) * wide) / parts, y + 0.7, y + high, 0.08, 0.86 + 0.26 * hash(g.seed + b, f, part));
      panel(out, "stoneTan", side, s0, s0 + wide, y, y + 0.7, 0.2, 1.04);
      if (g.fine) panel(out, "aluminium", side, s0, s0 + wide, y + high * 0.62, y + high * 0.62 + 0.14, 0.12);
    }
    for (const u of [0, 0.5, 1]) out.rib("aluminium", side.at(s0 + wide * u, from, 0.05), side.at(s0 + wide * u, to, 0.05), 0.22, 0.3, side.out);
  }
  if (detail !== "full") {
    for (let y = from + 44; y < to - 8; y += 44) panel(out, "farSandstone", side, 0, side.wide, y, y + 3, 0.4);
    return;
  }
  // the piers stand proud of the glass
  for (let b = 0; b <= bays; b++) {
    const [s, w] = b === 0 ? [g.corner / 2, g.corner] : b === bays ? [side.wide - g.corner / 2, g.corner] : [g.corner + b * (wide + g.pier) - g.pier / 2, g.pier];
    out.rib("stoneTan", side.at(s, from), side.at(s, to), w * 0.8, 0.9, side.out);
  }
}

/** One of the six lower towers: where its middle stands, how wide and deep it is, how high its highest point, and whether it wears tents. */
const LOWER: readonly { x: number; z: number; w: number; d: number; top: number; tents: boolean }[] = [
  // Safa and Marwah in front, ZamZam and Hajar beside the clock tower, Qibla and Maqam at the sides
  { x: 68, z: 122, w: 48, d: 84, top: 220, tents: true },
  { x: -57, z: 118, w: 50, d: 86, top: 220, tents: true },
  { x: 69, z: 37, w: 42, d: 102, top: 279, tents: true },
  { x: -74, z: 24, w: 56, d: 84, top: 279, tents: true },
  { x: 134, z: 35, w: 80, d: 56, top: 232, tents: false },
  { x: -143, z: 30, w: 80, d: 58, top: 232, tents: false },
];

function lowerTower(out: Builder, k: number, detail: Detail): void {
  const { x, z, w, d, top, tents } = LOWER[k]!;
  const full = detail === "full";
  const roof = top - (tents ? 19 : 5);
  const plan = cornered(x, z, w, d, 9);
  block(out, full ? "stoneTan" : "farSandstone", plan, 0, roof, "roof");
  sidesOf(plan).forEach((side, i) => {
    if (!full && side.wide < 16) return;
    glazing(out, side, 4, roof - 22, { corner: side.wide < 16 ? 1.2 : 3.2, pier: 1.9, bay: full ? 5.2 : 11, floor: 3.9, seed: 500 + k * 20 + i }, detail);
    // under the roof, a row of tall arches and then the windows of the last floors
    const bays = Math.max(1, Math.round((side.wide - 2) / 5.6));
    for (let b = 0; b < bays; b++) {
      const s = 1 + ((b + 0.5) * (side.wide - 2)) / bays;
      const wide = ((side.wide - 2) / bays) * 0.66;
      if (full) arch(out, side, s, roof - 20, wide, 12, 0.3, "glassGreen", undefined, 0.9);
      if (full) panel(out, "glassGreen", side, s - wide / 2, s + wide / 2, roof - 6, roof - 2.4, 0.15, 0.85);
    }
    if (!full) panel(out, "farJade", side, 1, side.wide - 1, roof - 20, roof - 10, 0.25);
    if (!full) return;
    for (const [y, deep] of [
      [roof - 21.5, 1.3],
      [roof - 7.4, 0.9],
      [roof - 0.7, 1.8],
    ] as const)
      out.stick("stoneTan", side.at(0, y, deep / 2), side.at(side.wide, y, deep / 2), deep, 1.3);
    for (let y = 46; y < roof - 30; y += 47) out.stick("stoneTan", side.at(0, y, 0.6), side.at(side.wide, y, 0.6), 1.2, 1.1);
    // a skin of the glass that steps forward, a tall oriel up the middle of the long faces
    if (side.wide > 34) {
      const [a, b] = [side.wide / 2 - 5, side.wide / 2 + 5];
      for (let y = 20; y < roof - 34; y += 3.9) panel(out, "glassGreen", side, a, b, y + 0.6, y + 3.9, 1.5, 0.92 + 0.2 * hash(900 + k, i, Math.round(y)));
      for (let y = 20; y < roof - 34; y += 3.9) panel(out, "stoneTan", side, a, b, y, y + 0.6, 1.55);
      for (const s of [a, a + 3.3, b - 3.3, b]) out.rib("aluminium", side.at(s, 20), side.at(s, roof - 34), 0.3, 1.65, side.out);
    }
  });
  if (!tents) {
    const upper = cornered(x, z, w - 9, d - 9, 7);
    block(out, full ? "stoneTan" : "farSandstone", upper, roof, top, "roof");
    return;
  }
  // the crown of glass blades leaning out, and the white tents behind it
  for (const side of sidesOf(plan)) {
    const teeth = Math.max(1, Math.round(side.wide / (full ? 7 : 14)));
    const step = side.wide / teeth;
    for (let t = 0; t < teeth; t++) {
      const [a, b] = [t * step, (t + 1) * step];
      const peak = side.at(a + step / 2, roof + 11, 3.6);
      out.tri(full ? "glassPale" : "farSage", side.at(a, roof + 4.5, 2.4), side.at(b, roof + 4.5, 2.4), peak, 1.2);
      out.quad(full ? "glassGreen" : "farJade", side.at(a, roof, 0.2), side.at(b, roof, 0.2), side.at(b, roof + 4.5, 2.4), side.at(a, roof + 4.5, 2.4));
      if (!full) continue;
      for (const foot of [side.at(a, roof + 4.5, 2.4), side.at(b, roof + 4.5, 2.4)]) out.stick("white", foot, peak, 0.5);
      out.stick("aluminium", side.at(a, roof, 0.2), side.at(a, roof + 4.5, 2.4), 0.4);
    }
  }
  const long = d >= w ? 2 : 0;
  for (const t of [-1, 0, 1]) {
    const [px, pz] = [x + (long ? 0 : (t * w) / 3.4), z + (long ? (t * d) / 3.4 : 0)];
    const reach = Math.min(w, d) * (t === 0 ? 0.36 : 0.27);
    const high = t === 0 ? top : top - 5;
    out.turned("white", [[reach, roof], [reach * 0.98, roof + 9], [reach * 0.55, roof + 12.5], [reach * 0.22, high - 3], [0.5, high - 1.5], [0.1, high]], px, pz, full ? 12 : 4, () => 1.05);
  }
}

/** The base: arcades along the front, its wings reaching forward under the front towers, and the dark stone gateway in the middle. */
function base(out: Builder, detail: Detail): void {
  const full = detail === "full";
  const stone: MaterialName = full ? "stoneTan" : "farSandstone";
  const parts: readonly { plan: readonly Point[]; top: number }[] = [
    { plan: [[-36, 165], [36, 165], [36, 20], [-36, 20]], top: 72 },
    { plan: [[36, 167], [97, 195], [97, 60], [36, 60]], top: 84 },
    { plan: [[-97, 195], [-36, 167], [-36, 60], [-97, 60]], top: 84 },
  ];
  parts.forEach(({ plan, top }, p) => {
    block(out, stone, plan, 0, top, "roof");
    sidesOf(plan).forEach((side, i) => {
      // only the faces seen from outside: the front of each part and the outer flanks of the wings
      const seen = side.out[2] > 0.5 || (p === 1 && side.out[0] > 0.8) || (p === 2 && side.out[0] < -0.8);
      if (!seen) return;
      const bays = Math.max(1, Math.round((side.wide - 3) / (full ? 8.4 : 14)));
      const step = (side.wide - 3) / bays;
      for (let b = 0; b < bays; b++) {
        const s = 1.5 + (b + 0.5) * step;
        arch(out, side, s, 0.6, step * 0.66, 16, 0.3, full ? "glassJade" : "farJade", full ? "stoneBrown" : undefined);
        arch(out, side, s, top - 29, step * 0.6, 13, 0.3, full ? "glassGreen" : "farJade", full ? "white" : undefined);
        if (full) for (const u of [-0.2, 0.2]) arch(out, side, s + u * step, top - 11.5, step * 0.32, 8, 0.3, "glassGreen", "stoneTan");
        else panel(out, "farJade", side, s - step * 0.3, s + step * 0.3, top - 11.5, top - 5, 0.3);
        if (!full) {
          panel(out, "farJade", side, s - step * 0.3, s + step * 0.3, 20, top - 33, 0.3);
          continue;
        }
        for (let y = 20; y + 6 < top - 31; y += 7.4) {
          for (const u of [-1, 1]) panel(out, "glassGreen", side, s + u * step * 0.19 - step * 0.15, s + u * step * 0.19 + step * 0.15, y, y + 5.4, 0.12, 0.85 + 0.25 * hash(700 + i, b * 3 + u, Math.round(y)));
          panel(out, "white", side, s - step * 0.34, s + step * 0.34, y + 2.7, y + 2.9, 0.2);
        }
        out.rib("stoneTan", side.at(1.5 + b * step, 0, 0), side.at(1.5 + b * step, top - 14, 0), 1.3, 0.9, side.out);
      }
      if (!full) return;
      for (const [y, deep] of [
        [18, 1.4],
        [top - 31, 1.8],
        [top - 14, 1.2],
        [top - 1, 2.4],
      ] as const)
        out.stick(y === 18 ? "stoneBrown" : "stoneTan", side.at(0, y, deep / 2), side.at(side.wide, y, deep / 2), deep, 1.6);
      for (let s = 2; s < side.wide - 1; s += 3) out.stick("aluminium", side.at(s, top, 1.2), side.at(s, top + 1.6, 1.2), 0.2);
      out.stick("aluminium", side.at(0, top + 1.6, 1.2), side.at(side.wide, top + 1.6, 1.2), 0.25);
    });
  });
  // the gateway: dark granite standing forward, a great pointed arch and windows over it
  const gate: readonly Point[] = [[-19, 173], [19, 173], [19, 165], [-19, 165]];
  block(out, "graniteDark", gate, 0, 60, "roof");
  const front = sidesOf(gate)[0]!;
  arch(out, front, 19, 0.4, 17, 34, 0.25, full ? "opening" : "farJade", full ? "stoneTan" : undefined);
  for (const s of [5, 33]) arch(out, front, s, 0.4, 6, 20, 0.25, full ? "glassJade" : "farJade", full ? "stoneTan" : undefined);
  for (let b = 0; b < 5; b++) arch(out, front, 9.4 + b * 4.8, 36, 3.6, 11, 0.25, full ? "glassGreen" : "farJade", full ? "stoneTan" : undefined);
  for (const s of [3, 7.2, 31.8, 36]) panel(out, full ? "glassGreen" : "farJade", front, s - 1.2, s + 1.2, 24, 52, 0.25);
  for (let b = 0; b < 3; b++) arch(out, front, 6 + b * 13, 51, 5, 8, 0.25, full ? "glassJade" : "farJade", full ? "stoneTan" : undefined);
  if (!full) return;
  for (const y of [22.5, 49, 60]) out.stick("stoneTan", front.at(0, y, 0.5), front.at(38, y, 0.5), 1, 1);
  for (let y = 1; y < 33; y += 2.2) for (const s of [9.2, 28.8]) out.stick("stoneTan", front.at(s, y, 0.3), front.at(s, y + 1.1, 0.3), 1.7, 0.4, front.out);
}

/** The clock tower up to the clocks: the shaft, the corbelled floors with their tall windows, the dark gallery and the little arcade over it. */
function shaft(out: Builder, detail: Detail): void {
  const full = detail === "full";
  const stone: MaterialName = full ? "stoneTan" : "farSandstone";
  const brown: MaterialName = full ? "stoneBrown" : "farBrown";
  const plan = cornered(0, 0, 80, 48, 3);
  block(out, stone, plan, 0, 356, "roof");
  sidesOf(plan).forEach((side, i) => {
    if (side.wide < 6) return;
    for (const [from, to] of [
      [i === 0 ? 74 : 3, 226],
      [234, 352],
    ] as const)
      glazing(out, side, from, to, { corner: 4.6, pier: 2.3, bay: 8, floor: 3.9, seed: 100 + i * 10 + from, fine: true }, detail);
  });
  // a course of little corbels two thirds of the way up, and the cornice at its head
  for (const side of sidesOf(plan)) {
    if (!full) {
      panel(out, "farBrown", side, 0, side.wide, 228, 232, 0.35);
      continue;
    }
    out.stick("stoneTan", side.at(0, 231, 0.9), side.at(side.wide, 231, 0.9), 1.8, 1.4);
    for (let s = 2; s < side.wide - 1; s += 5) {
      out.stick("stoneBrown", side.at(s, 224, 0.8), side.at(s, 230.4, 0.8), 1.4, 1.6, side.out);
      arch(out, side, s + 2.5 > side.wide - 1 ? s : s + 2.5, 232.6, 2.6, 6, 0.6, "glassJade", "stoneTan");
    }
    out.stick("stoneTan", side.at(0, 354, 1.2), side.at(side.wide, 354, 1.2), 2.4, 3);
  }

  // the corbelled floors: piers that step out as they rise, a tall pointed window between each two
  const high = cornered(0, 0, 76, 52, 4);
  block(out, brown, high, 356, 403, "roof", true);
  for (const side of sidesOf(high)) {
    if (side.wide < 8) continue;
    const bays = Math.max(2, Math.round(side.wide / 8.5));
    const step = side.wide / bays;
    for (let b = 0; b <= bays; b++) {
      const s = Math.min(side.wide - 0.9, Math.max(0.9, b * step));
      if (!full) {
        panel(out, "farSandstone", side, s - 0.9, s + 0.9, 360, 403, 0.4);
        continue;
      }
      for (const [y0, y1, deep] of [
        [358, 378, 1.3],
        [378, 392, 2.4],
        [392, 403, 3.6],
      ] as const)
        out.rib("stoneTan", side.at(s, y0), side.at(s, y1), 1.8, deep, side.out);
      out.stick("gilt", side.at(s, 390, 3.8), side.at(s, 402, 3.8), 0.4, 0.4);
    }
    for (let b = 0; b < bays; b++) {
      const s = (b + 0.5) * step;
      arch(out, side, s, 381, step * 0.56, 17, 0.35, full ? "glassJade" : "farJade", full ? "stoneTan" : undefined);
      if (!full) continue;
      for (const u of [-0.17, 0.17]) panel(out, "glassGreen", side, s + u * step - step * 0.12, s + u * step + step * 0.12, 359, 377, 0.25, 0.9);
      for (let y = 359; y < 377; y += 3) panel(out, "stoneTan", side, s - step * 0.3, s + step * 0.3, y, y + 0.35, 0.35);
    }
    if (full) for (const y of [356.6, 379.5, 399.5]) out.stick("stoneBrown", side.at(0, y, 1), side.at(side.wide, y, 1), 2, 1.2);
  }

  // the gallery: a broad dark band, edged in gold, where the lettering runs
  const band = cornered(0, 0, 82, 68, 5);
  block(out, brown, band, 403, 416.5, full ? "stoneTan" : "farSandstone", true);
  for (const side of sidesOf(band)) {
    for (const y of [403.8, 415.6]) out.stick("gilt", side.at(0, y, 0.3), side.at(side.wide, y, 0.3), 0.6, full ? 0.8 : 1.4);
    if (side.wide < 20) {
      if (full) out.turned("gilt", [[0.1, 406], [3, 409.8], [0.1, 413.6]], side.at(side.wide / 2, 0, 0.1)[0], side.at(side.wide / 2, 0, 0.1)[2], 8);
      continue;
    }
    panel(out, full ? "bandStone" : "farBrown", side, 0.6, side.wide - 0.6, 404.2, 415.2, 0.25);
    if (full) for (const s of [0.5, side.wide - 0.5]) out.stick("gilt", side.at(s, 404, 0.4), side.at(s, 415.4, 0.4), 0.5);
  }
  // the words on the band are a sign that changes; the front shows those of the photograph they are traced from
  if (full) lettering(out, "ivory", sidesOf(band)[0]!, WAQF, 0.45);

  const arcade = cornered(0, 0, 66, 58, 6);
  block(out, brown, arcade, 416.5, 426, full ? "stoneTan" : "farSandstone");
  if (full)
    for (const side of sidesOf(arcade)) {
      const bays = Math.max(1, Math.round(side.wide / 4));
      for (let b = 0; b < bays; b++) arch(out, side, ((b + 0.5) * side.wide) / bays, 417.6, 2.2, 6, 0.3, "opening", "stoneTan");
      out.stick("stoneBrown", side.at(0, 425.2, 0.7), side.at(side.wide, 425.2, 0.7), 1.4, 1.4);
    }
  // the small domes at the corners of the gallery
  for (const [x, z] of [
    [-34, 28],
    [34, 28],
    [34, -28],
    [-34, -28],
  ] as const) {
    out.turned(brown, [[3.4, 416.5], [3.4, 426]], x, z, full ? 8 : 4);
    out.turned("gilt", [[3.4, 426], [3.6, 428.4], [2.8, 430.8], [1.1, 432.6], [0.3, 433.4], [0.5, 434.6], [0.08, 437.5]], x, z, full ? 12 : 4);
  }
}

/**
 * Fills traced outlines on a face, cut into flat slices between their points: inside and outside turn and turn about,
 * so the holes in the letters stay open. Outlines are centimetres across from the middle and up from 400 m.
 */
function lettering(out: Builder, material: MaterialName, side: Side, outlines: readonly (readonly number[])[], proud: number): void {
  type Edge = readonly [number, number, number, number];
  const edges: Edge[] = [];
  for (const run of outlines)
    for (let i = 0; i < run.length; i += 2) {
      const [a, b, c, d] = [run[i]!, run[i + 1]!, run[(i + 2) % run.length]!, run[(i + 3) % run.length]!];
      if (b !== d) edges.push(b < d ? [a, b, c, d] : [c, d, a, b]);
    }
  const across = ([a, b, c, d]: Edge, y: number): number => a + ((c - a) * (y - b)) / (d - b);
  const piece = (left: Edge, right: Edge, y0: number, y1: number): void => {
    const at = (edge: Edge, y: number): Vec3 => side.at(side.wide / 2 + across(edge, y) / 100, 400 + y / 100, proud);
    out.quad(material, at(left, y0), at(right, y0), at(right, y1), at(left, y1));
  };
  const levels = [...new Set(edges.flatMap((edge) => [edge[1], edge[3]]))].sort((p, q) => p - q);
  // a slice between the same two edges as the one below it makes one taller piece with it
  let open = new Map<string, { left: Edge; right: Edge; from: number; to: number }>();
  for (let i = 1; i < levels.length; i++) {
    const [y0, y1] = [levels[i - 1]!, levels[i]!];
    const over = edges.filter((edge) => edge[1] <= y0 && edge[3] >= y1).sort((p, q) => across(p, (y0 + y1) / 2) - across(q, (y0 + y1) / 2));
    const now = new Map<string, { left: Edge; right: Edge; from: number; to: number }>();
    for (let k = 0; k + 1 < over.length; k += 2) {
      const [left, right] = [over[k]!, over[k + 1]!];
      const key = `${left.join()} ${right.join()}`;
      now.set(key, { left, right, from: open.get(key)?.from ?? y0, to: y1 });
      open.delete(key);
    }
    for (const done of open.values()) piece(done.left, done.right, done.from, done.to);
    open = now;
  }
  for (const done of open.values()) piece(done.left, done.right, done.from, done.to);
}

/** One of the two bars of an hour mark: how far to the side of the mark's own line, then how far out from the middle of the dial. */
const BAR: readonly Point[] = [
  [0.25, 16.6],
  [1.2, 15.9],
  [1.02, 15.7],
  [1.02, 10.7],
  [1.45, 10.4],
  [1.18, 10.15],
  [1.45, 9.7],
  [0.25, 9.7],
];

/** A clock face on one side of the tower: a gilded square, the white dial in its ring of gilt teeth, twelve marks of two bars and the two hands. */
function clock(out: Builder, side: Side, detail: Detail): void {
  const full = detail === "full";
  const mid = side.wide / 2;
  const [y0, y1] = [426, 469];
  const centre = (y0 + y1) / 2;
  panel(out, "gilt", side, mid - 21.5, mid + 21.5, y0, y1, 0.4, full ? 0.86 : 0.92);
  /** A place on the dial, so far right and up of its middle. */
  const put = (u: number, v: number, proud: number): Vec3 => side.at(mid + u, centre + v, proud);
  const on = (angle: number, r: number, proud: number): Vec3 => put(r * Math.sin(angle), r * Math.cos(angle), proud);
  const around = full ? 48 : 12;
  const disc = (material: MaterialName, r: number, proud: number, shade = 1): void => {
    for (let i = 0; i < around; i++) out.tri(material, on(0, 0, proud), on(((i + 1) / around) * Math.PI * 2, r, proud), on((i / around) * Math.PI * 2, r, proud), shade);
  };
  disc("enamelNavy", 20.6, 0.55);
  disc("white", 19.3, 0.75, 1.08);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    if (!full) {
      out.rib("enamelNavy", on(a, 10, 1), on(a, 16.4, 1), 1.6, 0.3, side.out);
      continue;
    }
    for (const t of [1, -1]) {
      const at = ([across, r]: Point): Vec3 => put(r * Math.sin(a) + t * across * Math.cos(a), r * Math.cos(a) - t * across * Math.sin(a), 1);
      const ring = t > 0 ? [...BAR].reverse() : BAR;
      for (const [k, p] of ring.entries()) out.tri("enamelNavy", at([0.65, 13]), at(p), at(ring[(k + 1) % ring.length]!));
    }
  }
  // ten past ten
  const [hour, minute] = [((10 + 10 / 60) / 12) * Math.PI * 2, (10 / 60) * Math.PI * 2];
  out.stick("enamelNavy", on(hour + Math.PI, 3.5, 1.35), on(hour, 11.5, 1.35), 1.6, 0.4, side.out);
  out.stick("enamelNavy", on(minute + Math.PI, 4.5, 1.7), on(minute, 17, 1.7), 1.1, 0.4, side.out);
  if (!full) return;
  disc("gilt", 1.7, 1.95);
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    out.tri("gilt", on(a + Math.PI / 60, 20.6, 0.8), on(a - Math.PI / 60, 20.6, 0.8), on(a, 19.4, 0.8));
  }
  for (const r of [9.3, 20.7]) for (let i = 0; i < 96; i++) out.stick("gilt", on((i / 96) * Math.PI * 2, r, 0.9), on(((i + 1) / 96) * Math.PI * 2, r, 0.9), 0.3, 0.2, side.out);
  // the scrollwork in the corners of the square
  for (const [u, v] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const) {
    const [cs, cy] = [mid + u * 16.6, centre + v * 16.6];
    for (const [r, at] of [
      [3.4, 0],
      [2, 0],
      [0.9, 0],
    ] as const)
      for (let i = 0; i < 12; i++) {
        const [a, b] = [(i / 12) * Math.PI * 2 + at, ((i + 1) / 12) * Math.PI * 2 + at];
        out.stick("stoneBrown", side.at(cs + r * Math.sin(a), cy + r * Math.cos(a), 0.55), side.at(cs + r * Math.sin(b), cy + r * Math.cos(b), 0.55), 0.28, 0.3, side.out);
      }
  }
  for (const s of [mid - 21.2, mid + 21.2]) out.stick("gilt", side.at(s, y0, 0.8), side.at(s, y1, 0.8), 0.7);
  for (const y of [y0 + 0.3, y1 - 0.3]) out.stick("gilt", side.at(mid - 21.5, y, 0.8), side.at(mid + 21.5, y, 0.8), 0.7);
}

/** The stepped panel over a clock, white with a gilded edge. */
function gable(out: Builder, side: Side, detail: Detail): void {
  const mid = side.wide / 2;
  const half: readonly Point[] = [
    [19.6, 469],
    [19.6, 477],
    [17, 479],
    [16, 482.5],
    [13.5, 484.5],
    [12.5, 487.5],
    [10, 488.5],
    [9, 491.5],
    [7.9, 493.4],
    [0, 495],
  ];
  // far off, every other step of the edge is enough
  const steps = detail === "full" ? half : half.filter((_, i) => [0, 1, 3, 5, 8, 9].includes(i));
  const edge: Point[] = [...steps, ...steps.slice(0, -1).reverse().map(([u, y]) => [-u, y] as const)];
  const at = ([u, y]: Point, proud: number): Vec3 => side.at(mid + u, y, proud);
  for (let i = 0; i + 1 < edge.length; i++) out.tri("white", at([0, 469], 0.5), at(edge[i]!, 0.5), at(edge[i + 1]!, 0.5), 1.04);
  for (let i = 0; i + 1 < edge.length; i++) {
    if (detail === "full") out.stick("gilt", at(edge[i]!, 0.7), at(edge[i + 1]!, 0.7), 0.9, 0.8, side.out);
    else out.rib("gilt", at(edge[i]!, 0.3), at(edge[i + 1]!, 0.3), 1.4, 0.5, side.out);
  }
}

/** The clock floors, the turrets at their corners, and the stepped roof behind the gables. */
function head(out: Builder, detail: Detail): void {
  const full = detail === "full";
  const brown: MaterialName = full ? "stoneBrown" : "farBrown";
  const box = cornered(0, 0, 63, 60, 0.1);
  block(out, brown, box, 426, 469, full ? "stoneTan" : "farSandstone");
  const faces = sidesOf(box).filter((side) => side.wide > 20);
  for (const [i, side] of faces.entries()) {
    clock(out, side, detail);
    gable(out, side, detail);
    // "God is the greatest" stands over the front and back clocks only
    if (full && i % 2 === 0) lettering(out, "enamelNavy", side, TAKBIR, 0.65);
    if (full) out.stick("gilt", side.at(0, 469.4, 0.4), side.at(side.wide, 469.4, 0.4), 0.9, 0.9);
  }
  for (const [x, z] of [
    [-28.5, 27],
    [28.5, 27],
    [28.5, -27],
    [-28.5, -27],
  ] as const) {
    const turret = cornered(x, z, 9.4, 9.4, 1.8);
    block(out, brown, turret, 416.5, 478, brown);
    out.turned("white", [[4.4, 478], [4.5, 480.5]], x, z, full ? 16 : 6);
    out.turned("gilt", [[4.2, 480.5], [4.5, 483.5], [3.5, 486.4], [1.4, 488.6], [0.4, 489.6], [0.9, 491.4], [0.3, 492.8], [0.6, 494.4], [0.08, 498]], x, z, full ? 16 : 6);
    if (!full) continue;
    for (const side of sidesOf(turret)) {
      if (side.wide < 3) continue;
      for (const s of [side.wide * 0.22, side.wide * 0.5, side.wide * 0.78]) out.stick("gilt", side.at(s, 436, 0.1), side.at(s, 468, 0.1), 0.35, 0.3, side.out);
      for (const y of [435, 469.5, 477.4]) out.stick("gilt", side.at(0, y, 0.2), side.at(side.wide, y, 0.2), 0.6, 0.6);
    }
  }
  // the roof climbs in steps to the jewel
  for (const [w, from, to] of [
    [46, 469, 475],
    [38, 475, 481],
    [30, 481, 487],
    [25, 487, 491],
  ] as const)
    block(out, "white", cornered(0, 0, w, w, w * 0.29), from, to, "gilt");
}

/** The jewel: a faceted bulb of glass held in a net of gilded ribs. */
function jewel(out: Builder, detail: Detail): void {
  const full = detail === "full";
  const rings: readonly (readonly [number, number])[] = [
    [491, 11],
    [498, 15],
    [507, 15.6],
    [517, 12.4],
    [526, 8],
    [532, 6.4],
  ];
  const around = 8;
  const at = (i: number, k: number, proud = 0): Vec3 => {
    const [y, r] = rings[i]!;
    const a = ((k + (i % 2) * 0.5) / around) * Math.PI * 2;
    return [(r + proud) * Math.sin(a), y, (r + proud) * Math.cos(a)];
  };
  for (let i = 0; i + 1 < rings.length; i++)
    for (let k = 0; k < around; k++) {
      const [a, b] = [at(i, k), at(i, k + 1)];
      // each ring stands half a face round from the last, so every face is a triangle
      const c = i % 2 === 0 ? at(i + 1, k) : at(i + 1, k + 1);
      const d = i % 2 === 0 ? at(i + 1, k - 1) : at(i + 1, k);
      out.tri("glassJade", a, b, c, 1.25 + 0.3 * hash(61, i, k));
      out.tri("glassJade", a, c, d, 0.95 + 0.3 * hash(62, i, k));
      if (!full) continue;
      out.stick("gilt", at(i, k, 0.15), at(i + 1, k, 0.15), 0.55);
      out.stick("gilt", at(i, k + 1, 0.15), i % 2 === 0 ? at(i + 1, k, 0.15) : at(i + 1, k + 1, 0.15), 0.4);
      out.stick("gilt", at(i, k, 0.15), at(i, k + 1, 0.15), 0.35);
    }
}

/** The gilded spire: eight ribs drawing in as they climb, opening into a lantern of points under the crescent. */
function spire(out: Builder, detail: Detail): void {
  const full = detail === "full";
  const segs = full ? 16 : 8;
  out.turned("gilt", [[6.8, 532], [7.2, 535], [5.6, 536.5]], 0, 0, segs);
  out.turned("gilt", [[4.6, 536.5], [3.6, 550], [2.7, 564]], 0, 0, segs, (band) => (band ? 0.92 : 0.84));
  out.turned("gilt", [[2.7, 564], [3.9, 569.5], [3.2, 571.5], [1.6, 574]], 0, 0, segs);
  out.turned("gilt", [[1.3, 574], [2.2, 576], [1.2, 578], [1.8, 579.6], [1.1, 582]], 0, 0, full ? 12 : 6);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const way = (r: number, y: number): Vec3 => [r * Math.sin(a), y, r * Math.cos(a)];
    out.stick("gilt", way(6.6, 535), way(3.1, 562), full ? 0.8 : 1.2);
    out.stick("white", way(3.1, 562), way(4.8, 573.5), full ? 0.55 : 1);
    if (!full) continue;
    out.stick("blackMetal", way(5.6, 537), way(6, 542), 1.1);
    out.stick("white", way(4.8, 537), way(3, 563), 0.25);
    const b = ((k + 0.5) / 8) * Math.PI * 2;
    const gap = (r: number, y: number): Vec3 => [r * Math.sin(b), y, r * Math.cos(b)];
    out.stick("opening", gap(4.1, 544), gap(3.05, 558), 0.55);
    out.stick("white", way(3.1, 566), gap(3.5, 570.5), 0.3);
    out.stick("white", gap(3.5, 570.5), [3.1 * Math.sin(a + Math.PI / 4), 566, 3.1 * Math.cos(a + Math.PI / 4)], 0.3);
  }
}

/** The crescent: between two circles, its horns up, three metres through. */
function crescent(out: Builder, detail: Detail): void {
  const steps = detail === "full" ? 36 : 10;
  const [outer, inner, apart] = [11.2, 8.8, 3];
  // where the two circles meet, above the middle of the outer one
  const meet = (outer * outer - inner * inner + apart * apart) / (2 * apart);
  const reach = Math.sqrt(outer * outer - meet * meet);
  const middle = 601 - meet;
  const from = Math.atan2(reach, meet);
  const turn = Math.atan2(reach, meet - apart);
  const point = (t: number, thin: boolean, z: number): Vec3 => {
    const a = thin ? turn + (Math.PI * 2 - 2 * turn) * t : from + (Math.PI * 2 - 2 * from) * t;
    const r = thin ? inner : outer;
    return [r * Math.sin(a), middle + (thin ? apart : 0) + r * Math.cos(a), z];
  };
  for (let i = 0; i < steps; i++) {
    const [t0, t1] = [i / steps, (i + 1) / steps];
    // thickest at the bottom, drawn to nothing at the horns
    const deep = (t: number): number => 0.25 + 1.35 * Math.sin(Math.PI * t);
    const [o0, o1] = [point(t0, false, 0), point(t1, false, 0)];
    const [i0, i1] = [point(t0, true, 0), point(t1, true, 0)];
    const at = (p: Vec3, z: number): Vec3 => [p[0], p[1], z];
    const [m0, m1] = [scale(add(o0, i0), 0.5), scale(add(o1, i1), 0.5)];
    for (const face of [1, -1]) {
      const [a, b] = [at(m0, deep(t0) * face), at(m1, deep(t1) * face)];
      if (face > 0) {
        out.quad("gilt", o0, a, b, o1);
        out.quad("gilt", a, i0, i1, b);
      } else {
        out.quad("gilt", o1, b, a, o0);
        out.quad("gilt", b, i1, i0, a);
      }
    }
  }
  out.stick("gilt", [0, 578, 0], [0, middle - outer + 0.8, 0], 1.6);
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  shaft(out, detail);
  head(out, detail);
  jewel(out, detail);
  spire(out, detail);
  crescent(out, detail);
  for (let k = 0; k < LOWER.length; k++) lowerTower(out, k, detail);
  base(out, detail);
  return out.done();
}

export const makkahClockRoyalTower: Landmark = {
  id: "makkah-clock-royal-tower",
  name: { en: "Makkah Clock Royal Tower", ja: "マッカ・ロイヤル・クロックタワー" },
  place: { en: "Mecca, Saudi Arabia", ja: "サウジアラビア・メッカ" },
  year: 2012,
  height: 601,
  heights: { architectural: 601, floor: 494.4 },
  heightSource: { en: "CTBUH, the council that keeps tall-building records: 601 m to the tip, highest floor 494.4 m", ja: "高層ビル・都市居住協議会（CTBUH）：先端まで601m、最上階494.4m" },
  at: { lon: 39.8264, lat: 21.4189 },
  turn: 0,
  shape: {
    licence: { en: "Made for this package (MIT), traced from photographs", ja: "写真をなぞって、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by King Eliot (CC BY-SA 3.0 and 4.0), Ahmadrizo and Aboluay (CC BY-SA 4.0) and jakman1 (CC0), Wikimedia Commons; no image is included",
      ja: "King Eliot（CC BY-SA 3.0と4.0）、Ahmadrizo、Aboluay（CC BY-SA 4.0）、jakman1（CC0）の写真（ウィキメディア・コモンズ）をなぞって作成。画像は含まれません",
    },
    basedOn: {
      en: "Levels, faces and crown from photographs, scaled to the published heights and clock size; lettering traced from a photograph; the side faces' lettering and the emblem on the dials are left out",
      ja: "階の高さ、壁面、最上部は写真から取り、公表されている高さと時計の大きさに合わせています。文字は写真をなぞりました。側面の文字と文字盤の紋章は省いています",
    },
  },
  tags: ["skyscraper", "stone", "clock", "asia"],
  status: "real",
  setting: { surroundings: "plaza", light: "crown", lamp: "#71ffbb", from: 396 },
  build,
};
