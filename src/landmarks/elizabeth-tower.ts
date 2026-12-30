// The Elizabeth Tower of the Palace of Westminster, which holds Big Ben: traced from photographs of it since the restoration of 2017 to 2022 (Peter Trimming for the
// upper stages, Julian Herzog for the carving and the dials, Diego Delso and Radosław Botev for the whole height). The 96 m, the 12 m square and the dials, 6.9 m
// across with their middles 54.9 m up, are Wikipedia's figures. The tower stands alone, without the palace beside it; the front face is towards +z.
import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";
import { hash, type Vec3 } from "../vec.ts";
import { turned } from "./masonry.ts";

const HEIGHT = 96;
/** The middle of each dial, and its radius. */
const DIAL = 54.9;
const RADIUS = 3.45;

interface Draw {
  out: Builder;
  full: boolean;
}

/** One face of the tower: a point across it, up it, and out from the middle of the plan. */
type Face = (x: number, y: number, z: number) => Vec3;

const faces = (): Face[] => [0, 1, 2, 3].map((side) => (x: number, y: number, z: number) => turned([x, y, z], side));

/** A flat panel on a face. */
const panel = (d: Draw, p: Face, material: MaterialName, x0: number, x1: number, y0: number, y1: number, z: number, shade = 1): void =>
  d.out.quad(material, p(x0, y0, z), p(x1, y0, z), p(x1, y1, z), p(x0, y1, z), shade);

const line = (d: Draw, p: Face, material: MaterialName, x0: number, y0: number, x1: number, y1: number, z: number, width: number, shade = 1): void =>
  d.out.stick(material, p(x0, y0, z), p(x1, y1, z), width, width, undefined, shade);

/** A square stage: four walls and a lid, from one half-width to another. */
function stage(d: Draw, material: MaterialName, half0: number, half1: number, y0: number, y1: number, shade = 1): void {
  for (const p of faces()) d.out.quad(material, p(-half0, y0, half0), p(half0, y0, half0), p(half1, y1, half1), p(-half1, y1, half1), shade);
  d.out.quad(material, [-half1, y1, half1], [half1, y1, half1], [half1, y1, -half1], [-half1, y1, -half1], shade);
  d.out.quad(material, [-half0, y0, -half0], [half0, y0, -half0], [half0, y0, half0], [-half0, y0, half0], shade * 0.7);
}

/** A moulding round the tower. */
const course = (d: Draw, half: number, y: number, thick: number, material: MaterialName = "anston"): void => stage(d, material, half, half, y - thick / 2, y + thick / 2, 1.06);

/** The head of a pointed window or panel: two curves that meet. */
function head(d: Draw, p: Face, material: MaterialName, x0: number, x1: number, spring: number, rise: number, z: number, width: number): void {
  const middle = (x0 + x1) / 2;
  // far off, a single slope each side says it
  if (!d.full) {
    line(d, p, material, x0, spring, middle, spring + rise, z, width);
    return;
  }
  for (const [from, to] of [[x0, middle], [x1, middle]] as const) {
    const bend: [number, number] = [from + (to - from) * 0.25, spring + rise * 0.65];
    line(d, p, material, from, spring, bend[0], bend[1], z, width);
    line(d, p, material, bend[0], bend[1], to, spring + rise, z, width);
  }
}

/** The shaft: corner piers, and between them the tall ribbed panelling with its slit windows, a tier at a time. */
function shaft(d: Draw): void {
  stage(d, "anston", 5.75, 5.75, 0, 45.6, 0.94);
  const tiers = [0, 5.2, 13.2, 21.2, 29.2, 37.2, 45.6];
  for (const [i, p] of faces().entries()) {
    // the clasping buttress at each corner, panelled like the wall
    for (const x of [-5.15, 5.15]) {
      panel(d, p, "anston", x - 0.85, x + 0.85, 0, 45.6, 6.12, 1.03);
      for (const edge of [x - 0.85, x + 0.85]) {
        const inner = edge - Math.sign(edge - x) * 0.04;
        d.out.quad("anston", p(edge, 0, edge > x ? 6.12 : 5.7), p(edge, 0, edge > x ? 5.7 : 6.12), p(edge, 45.6, edge > x ? 5.7 : 6.12), p(edge, 45.6, edge > x ? 6.12 : 5.7), 0.88);
        if (d.full) line(d, p, "anston", inner, 0, inner, 45.6, 6.17, 0.14);
      }
      // the buttress is carved like the wall: ribs up it, and panel heads under each string course
      if (!d.full) continue;
      for (const off of [-0.36, 0, 0.36]) line(d, p, "anston", x + off, 1.2, x + off, 45.6, 6.17, off ? 0.09 : 0.12, 1.06);
      for (let t = 0; t + 1 < tiers.length; t++) {
        for (const off of [-0.54, -0.18, 0.18, 0.54]) head(d, p, "anston", x + off - 0.15, x + off + 0.15, tiers[t + 1]! - 1.2, 0.55, 6.17, 0.07);
        line(d, p, "anstonShade", x - 0.75, tiers[t + 1]! - 1.55, x + 0.75, tiers[t + 1]! - 1.55, 6.16, 0.16);
      }
    }
    const ribs = d.full ? 12 : 4;
    for (let k = 0; k <= ribs; k++) line(d, p, "anston", -4.3 + (8.6 * k) / ribs, 5.2, -4.3 + (8.6 * k) / ribs, 45.6, 5.9, k % 3 ? 0.13 : 0.24, 1.05);
    for (let t = 1; t + 1 < tiers.length; t++) {
      const [y0, y1] = [tiers[t]!, tiers[t + 1]!];
      if (!d.full) {
        for (const x of [-2.15, 2.15]) panel(d, p, "opening", x - 0.22, x + 0.22, y0 + 1.4, y1 - 2, 5.8, 1.1);
        continue;
      }
      // the slit windows, two to each of the three middle bays, and the pointed heads that close every panel
      for (const x of [-2.5, -1.8, -0.36, 0.36, 1.8, 2.5]) panel(d, p, "opening", x - 0.12, x + 0.12, y0 + 1.1, y1 - 2.1, 5.79, 1.15);
      for (let k = 0; k < ribs; k++) {
        const x = -4.3 + (8.6 * k) / ribs;
        head(d, p, "anston", x + 0.06, x + 8.6 / ribs - 0.06, y1 - 1.45, 0.75, 5.86, 0.09);
        head(d, p, "anston", x + 0.06, x + 8.6 / ribs - 0.06, y0 + 0.35, 0.45, 5.83, 0.07);
      }
      line(d, p, "anston", -4.3, y1 - 0.6, 4.3, y1 - 0.6, 5.93, 0.16, 1.08);
      line(d, p, "anstonShade", -4.3, (y0 + y1) / 2, 4.3, (y0 + y1) / 2, 5.87, 0.12);
    }
    // the foot: a plinth, and on the side of the yard a door
    panel(d, p, "anston", -5.9, 5.9, 0, 1.2, 6.25, 0.85);
    // the lowest storey: a row of pointed windows under hoods
    for (const x of d.full && i !== 3 ? [-2.9, -0.95, 0.95, 2.9] : []) {
      panel(d, p, "opening", x - 0.45, x + 0.45, 1.9, 3.5, 5.9, 1.1);
      d.out.tri("opening", p(x - 0.45, 3.5, 5.9), p(x + 0.45, 3.5, 5.9), p(x, 4.2, 5.9));
      head(d, p, "anston", x - 0.6, x + 0.6, 3.5, 0.95, 6, 0.16);
      line(d, p, "anston", x, 1.9, x, 4, 5.95, 0.09);
    }
    if (i === 3) {
      panel(d, p, "opening", -1.1, 1.1, 0, 3.2, 6.27);
      head(d, p, "anston", -1.2, 1.2, 3.1, 1.2, 6.3, 0.25);
    }
  }
  for (const y of d.full ? tiers.slice(1) : [21.2, 45.6]) course(d, 6.2, y, 0.34);
}

/** Under the clock: the corbelled arches, the little windows under their hoods, and the gilded lettering. */
function underClock(d: Draw): void {
  stage(d, "anston", 5.9, 5.9, 45.6, 51, 0.92);
  course(d, 6.35, 47.7, 0.35);
  course(d, 6.3, 50.2, 0.25);
  for (const p of faces()) {
    const n = d.full ? 12 : 6;
    for (let k = 0; k < n; k++) {
      const [x0, x1] = [-5.4 + (10.8 * k) / n, -5.4 + (10.8 * (k + 1)) / n];
      // the corbels stepping out, with a shadowed arch between each two
      panel(d, p, "anstonShade", x0 + 0.18, x1 - 0.18, 45.8, 47, 5.93, 0.75);
      if (d.full) {
        head(d, p, "anston", x0 + 0.1, x1 - 0.1, 46.5, 0.75, 6.12, 0.14);
        line(d, p, "anston", x0, 45.6, x0, 47.5, 6.15, 0.2);
      }
    }
    for (let k = 0; k < 6; k++) {
      const x = -4.25 + k * 1.7;
      panel(d, p, "opening", x - 0.34, x + 0.34, 48.1, 49.4, 5.93, 1.1);
      if (!d.full) continue;
      head(d, p, "anston", x - 0.45, x + 0.45, 49.2, 0.7, 6.05, 0.13);
      line(d, p, "anston", x, 48.1, x, 49.6, 6, 0.09);
      line(d, p, "anston", x - 0.85, 47.9, x - 0.85, 50.1, 6.08, 0.18);
    }
    // the inscription, as strokes of gold
    panel(d, p, "bandStone", -4.3, 4.3, 50.35, 51, 6.22);
    for (let k = 0; k < (d.full ? 74 : 12); k++) {
      const x = -4.15 + (8.3 * k) / (d.full ? 74 : 12);
      panel(d, p, "giltOld", x, x + (d.full ? 0.07 : 0.4), 50.5, 50.62 + 0.25 * hash(k, 3, 1), 6.25, 1.05);
    }
  }
}

/** A round band on a face, from one radius to another. */
function ring(d: Draw, p: Face, material: MaterialName, inner: number, outer: number, z: number, segs: number, shade = 1): void {
  const at = (r: number, a: number): Vec3 => p(r * Math.cos(a), DIAL + r * Math.sin(a), z);
  for (let k = 0; k < segs; k++) {
    const [a, b] = [(k / segs) * Math.PI * 2, ((k + 1) / segs) * Math.PI * 2];
    if (inner <= 0) d.out.tri(material, at(0, 0), at(outer, a), at(outer, b), shade);
    else d.out.quad(material, at(inner, a), at(outer, a), at(outer, b), at(inner, b), shade);
  }
}

/** A dial: opal glass in its iron frame, the numerals and the minutes, the gilded tracery of the middle, and the hands at eight minutes past ten. */
function dial(d: Draw, p: Face, z: number): void {
  const segs = d.full ? 60 : 12;
  ring(d, p, "giltOld", RADIUS, RADIUS + 0.28, z + 0.12, segs);
  ring(d, p, "opal", 0, RADIUS, z + 0.06, segs);
  ring(d, p, "clockBlue", RADIUS - 0.17, RADIUS, z + 0.1, segs);
  if (d.full) ring(d, p, "clockBlue", 2.92, 3.02, z + 0.1, segs);
  ring(d, p, "clockBlue", 2.14, 2.3, z + 0.1, segs);
  const on = (r: number, a: number, aside = 0): [number, number] => [r * Math.cos(a) - aside * Math.sin(a), DIAL + r * Math.sin(a) + aside * Math.cos(a)];
  const stroke = (material: MaterialName, a: [number, number], b: [number, number], width: number, proud: number): void => line(d, p, material, a[0], a[1], b[0], b[1], z + proud, width);
  // how many upright strokes each hour is written with, from twelve round
  const written = [3, 1, 2, 3, 3, 2, 3, 4, 5, 3, 2, 3];
  for (let hour = 0; hour < 12; hour += d.full ? 1 : 3) {
    const a = Math.PI / 2 - (hour * Math.PI) / 6;
    const n = d.full ? written[hour]! : 1;
    for (let k = 0; k < n; k++) {
      const aside = (k - (n - 1) / 2) * 0.13;
      stroke("clockBlue", on(2.34, a, aside), on(2.88, a, aside), d.full ? 0.075 : 0.3, 0.13);
    }
  }
  if (d.full) for (let k = 0; k < 60; k++) {
    const a = (k / 60) * Math.PI * 2;
    stroke("clockBlue", on(3.02, a), on(RADIUS - 0.15, a), k % 5 ? 0.07 : 0.16, 0.11);
  }
  // the tracery: two stars of twelve points, one inside the other
  for (let k = 0; k < (d.full ? 24 : 0); k++) {
    const a = (k / 24) * Math.PI * 2;
    const step = Math.PI / 6;
    stroke("giltOld", on(2.14, a), on(1.2, a + step), 0.035, 0.09);
    stroke("giltOld", on(2.14, a), on(1.2, a - step), 0.035, 0.09);
    if (k % 2 === 0) stroke("giltOld", on(0.2, a), on(1.45, a), 0.035, 0.09);
  }
  // hands: the hour 2.7 m and the minute 4.2 m from end to end
  const hand = (a: number, reach: number, tail: number, width: number, proud: number): void => {
    stroke("clockBlue", on(-tail, a), on(reach, a), width, proud);
    for (const side of d.full ? [1, -1] : []) {
      stroke("clockBlue", on(reach * 0.72, a), on(reach * 0.82, a, side * width * 1.3), width * 0.6, proud);
      stroke("clockBlue", on(reach * 0.82, a, side * width * 1.3), on(reach, a), width * 0.6, proud);
    }
  };
  hand((Math.PI * 146) / 180, 2.1, 0.65, 0.19, 0.2);
  hand((Math.PI * 42) / 180, 3.15, 1.05, 0.12, 0.27);
  if (d.full) ring(d, p, "clockBlue", 0, 0.28, z + 0.34, 16);
}

/** The clock stage: each dial in its gilded square, the buttresses beside it, and the frieze of shields over it. */
function clockStage(d: Draw): void {
  stage(d, "anston", 6.05, 6.05, 51, 61.2, 0.96);
  course(d, 6.4, 51.1, 0.3);
  course(d, 6.45, 61, 0.4);
  for (const p of faces()) {
    const z = 6.08;
    panel(d, p, "anstonShade", -4.05, 4.05, DIAL - 4.05, DIAL + 4.05, z, 0.95);
    for (const [x0, y0, x1, y1] of [[-4.02, -3.95, 4.02, -3.95], [-4.02, 3.95, 4.02, 3.95], [-3.95, -3.95, -3.95, 3.95], [3.95, -3.95, 3.95, 3.95]] as const) line(d, p, "giltOld", x0, DIAL + y0, x1, DIAL + y1, z + 0.1, 0.24);
    // the carved corners, a gilded boss in each
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      const [cx, cy] = [sx * 3.2, DIAL + sy * 3.2];
      const n = d.full ? 10 : 3;
      for (let k = 0; k < n; k++) {
        const [a, b] = [(k / n) * Math.PI * 2, ((k + 1) / n) * Math.PI * 2];
        d.out.tri("giltOld", p(cx, cy, z + 0.25), p(cx + 0.45 * Math.cos(a), cy + 0.45 * Math.sin(a), z + 0.06), p(cx + 0.45 * Math.cos(b), cy + 0.45 * Math.sin(b), z + 0.06), 0.92);
      }
      // the quatrefoil round the boss
      if (d.full) for (let k = 0; k < 16; k++) {
        const at = (i: number): [number, number] => {
          const a = (i / 16) * Math.PI * 2;
          const r = 0.58 + 0.12 * Math.abs(Math.cos(a * 2));
          return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
        };
        line(d, p, "giltOld", ...at(k), ...at(k + 1), z + 0.12, 0.06);
      }
      if (d.full) for (const [dx, dy] of [[0.72, 0], [0, 0.72], [0.45, 0.45]] as const) {
        line(d, p, "giltOld", cx, cy, cx - sx * dx, cy - sy * dy, z + 0.08, 0.06);
        line(d, p, "giltOld", cx, cy, cx + sx * dx * 0.7, cy + sy * dy * 0.7, z + 0.08, 0.06);
      }
    }
    dial(d, p, z);
    // the wall beside the dial, ribbed, and the gilded shafts that frame it, each under a little crown
    for (const x of d.full ? [-5.75, -5.3, -4.85, 4.85, 5.3, 5.75] : []) line(d, p, "anston", x, 51, x, 61, z + 0.06, 0.12, 1.05);
    for (const x of d.full ? [-5.3, 5.3] : []) {
      // the carved diaper work between the ribs, and the heads of the little panels
      for (const y of [52.6, 55.8, 59]) {
        panel(d, p, "anstonShade", x - 0.62, x + 0.62, y - 0.05, y + 1, z + 0.02, 0.9);
        line(d, p, "anston", x - 0.45, y, x + 0.45, y + 0.9, z + 0.07, 0.08);
        line(d, p, "anston", x + 0.45, y, x - 0.45, y + 0.9, z + 0.07, 0.08);
      }
      for (const y of [52.2, 54, 55.4, 57.2, 58.6, 60.4]) line(d, p, "anston", x - 0.65, y, x + 0.65, y, z + 0.08, 0.14, 1.08);
      for (const y of [53.4, 56.6]) for (const side of [-0.23, 0.23]) head(d, p, "anston", x + side - 0.2, x + side + 0.2, y, 0.45, z + 0.08, 0.06);
    }
    for (const x of [-4.4, 4.4]) {
      line(d, p, "anston", x, 50.4, x, 62.6, z + 0.2, 0.42);
      if (d.full) for (let y = 50.8; y < 62.4; y += 0.45) panel(d, p, "giltOld", x - 0.14, x + 0.14, y, y + 0.22, z + 0.43);
      else line(d, p, "giltOld", x, 50.8, x, 62.4, z + 0.45, 0.12);
      d.out.turned("giltOld", d.full ? [[0.3, 62.6], [0.42, 63.1], [0.12, 63.3], [0.2, 63.45], [0.02, 63.8]] : [[0.4, 62.6], [0.02, 63.8]], p(x, 0, z + 0.2)[0], p(x, 0, z + 0.2)[2], d.full ? 8 : 3);
    }
    // the shields of Saint George, then the band of gilded diamonds under its little gables
    const shields = d.full ? 6 : 3;
    for (let k = 0; k < shields; k++) {
      const x = -3.3 + (6.6 * k) / (shields - 1);
      panel(d, p, "white", x - 0.3, x + 0.3, 59.05, 59.75, z + 0.3);
      panel(d, p, "red", x - 0.06, x + 0.06, 59.05, 59.75, z + 0.32, 1.1);
      if (d.full) panel(d, p, "red", x - 0.3, x + 0.3, 59.36, 59.48, z + 0.33, 1.1);
    }
    panel(d, p, "bandStone", -4.2, 4.2, 59.85, 60.75, z + 0.32);
    for (let k = 0; k < (d.full ? 9 : 0); k++) {
      const x = -3.75 + k * 0.94;
      for (const side of [1, -1]) {
        line(d, p, "giltOld", x + side * 0.42, 60.3, x, 60.68, z + 0.36, 0.07);
        line(d, p, "giltOld", x + side * 0.42, 60.3, x, 59.93, z + 0.36, 0.07);
      }
    }
    for (let k = 0; k < (d.full ? 6 : 0); k++) {
      const x = -3.5 + k * 1.4;
      line(d, p, "giltOld", x - 0.55, 61.2, x, 61.85, 6.5, 0.09);
      line(d, p, "giltOld", x + 0.55, 61.2, x, 61.85, 6.5, 0.09);
      line(d, p, "giltOld", x, 61.85, x, 62.4, 6.5, 0.1);
    }
  }
}

/** The belfry, open in pointed arches, with a pinnacle standing off each corner; above it the shields and the first iron railing. */
function belfry(d: Draw): void {
  stage(d, "anston", 5.45, 5.45, 61.2, 64.2, 0.95);
  for (const p of faces()) {
    for (let k = 0; k < 7; k++) {
      const x = -4.08 + k * 1.36;
      panel(d, p, "opening", x - 0.46, x + 0.46, 61.5, 63.2, 5.47);
      d.out.tri("opening", p(x - 0.46, 63.2, 5.47), p(x + 0.46, 63.2, 5.47), p(x, 63.8, 5.47));
      if (d.full) head(d, p, "anston", x - 0.55, x + 0.55, 63.15, 0.85, 5.56, 0.14);
    }
    for (let k = 0; k <= 7; k += d.full ? 1 : 7) line(d, p, "anston", -4.76 + k * 1.36, 61.2, -4.76 + k * 1.36, 64.1, 5.58, 0.3, 1.05);
    // shields under the eaves, green and gold by turns
    panel(d, p, "bandStone", -5.75, 5.75, 64.1, 64.95, 5.75);
    for (let k = 0; k < (d.full ? 10 : 5); k++) {
      const x = -4.95 + k * 1.1;
      panel(d, p, k % 2 ? "enamelGreen" : "giltOld", x - 0.3, x + 0.3, 64.2, 64.85, 5.79);
      if (d.full) panel(d, p, "giltOld", x + 0.4, x + 0.66, 64.4, 64.65, 5.79);
    }
    line(d, p, "giltOld", -5.8, 65.02, 5.8, 65.02, 5.82, 0.12);
  }
  stage(d, "slateIron", 5.8, 5.8, 64.95, 65.3);
  for (const p of faces()) railing(d, p, 5.75, 65.3, 0.95);
  // the pinnacle at each corner, joined to the tower by a little flying arch
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
    const [x, z] = [sx * 6.15, sz * 6.15];
    d.out.box("anston", [x - 0.24, 59.6, z - 0.24], [x + 0.24, 65, z + 0.24]);
    d.out.turned("anston", d.full ? [[0.3, 65], [0.34, 65.2], [0.03, 66.8]] : [[0.32, 65], [0.03, 66.8]], x, z, d.full ? 8 : 3);
    if (d.full) d.out.stick("anston", [x, 62.8, z], [sx * 5.3, 64.4, sz * 5.3], 0.22);
    // and the weathervane that stands at the foot of the roof
    d.out.stick("giltOld", [sx * 5.75, 65.3, sz * 5.75], [sx * 5.75, 70.4, sz * 5.75], 0.11);
    d.out.stick("giltOld", [sx * 5.75 - 0.45, 69.3, sz * 5.75], [sx * 5.75 + 0.45, 69.3, sz * 5.75], 0.22);
    if (!d.full) continue;
    d.out.stick("giltOld", [sx * 5.75, 69.3, sz * 5.75 - 0.45], [sx * 5.75, 69.3, sz * 5.75 + 0.45], 0.22);
    d.out.stick("giltOld", [sx * 5.75 - 0.25, 70, sz * 5.75], [sx * 5.75 + 0.25, 70, sz * 5.75], 0.08);
  }
}

/** A gilded iron railing along the edge of one face. */
function railing(d: Draw, p: Face, half: number, y: number, high: number): void {
  if (!d.full) {
    line(d, p, "giltOld", -half, y + high * 0.75, half, y + high * 0.75, half, 0.16);
    for (const x of [-half, -half / 3, half / 3]) line(d, p, "slateIron", x, y, x, y + high, half, 0.16);
    return;
  }
  line(d, p, "slateIron", -half, y + high * 0.7, half, y + high * 0.7, half, 0.09);
  line(d, p, "giltOld", -half, y + 0.12, half, y + 0.12, half, 0.09);
  const n = Math.round((half * 2) / 0.42);
  for (let k = 0; k <= n; k++) {
    const x = -half + (k * half * 2) / n;
    line(d, p, k % 3 ? "slateIron" : "giltOld", x, y, x, y + high * (k % 3 ? 0.85 : 1.1), half, 0.07);
    panel(d, p, "giltOld", x - 0.09, x + 0.09, y + high * 0.8, y + high, half + 0.05);
  }
}

/** A roof of cast iron tiles, four flat slopes, with gilding up each angle. */
function roof(d: Draw, y0: number, half0: number, y1: number, half1: number): void {
  stage(d, "slateIron", half0, half1, y0, y1);
  const at = (y: number): number => half0 + ((half1 - half0) * (y - y0)) / (y1 - y0);
  for (const p of faces()) {
    // the seams of the tiles running up the slope, and the laps across it
    if (d.full) {
      for (let k = -7; k <= 7; k++) d.out.stick("slateIron", p((k / 8) * half0, y0, half0 + 0.02), p((k / 8) * half1, y1, half1 + 0.02), 0.07, 0.07, undefined, 0.78);
      for (let y = y0 + 0.75; y < y1; y += 0.75) line(d, p, "slateIron", -at(y), y, at(y), y, at(y) + 0.02, 0.05, 1.22);
    }
    d.out.stick("giltOld", p(half0, y0, half0), p(half1, y1, half1), d.full ? 0.13 : 0.22);
    // the crockets that bristle up the angle
    if (d.full) for (let y = y0 + 0.5; y < y1 - 0.3; y += 0.62) d.out.stick("giltOld", p(at(y), y, at(y)), p(at(y) + 0.22, y + 0.3, at(y) + 0.22), 0.11);
  }
}

/** The little gabled windows standing out of a roof, `count` to a face. */
function dormers(d: Draw, y: number, count: number, spread: number, size: number, slope: (y: number) => number): void {
  for (const p of faces())
    for (let k = 0; k < count; k++) {
      const x = count === 1 ? 0 : -spread + (2 * spread * k) / (count - 1);
      const [w, h] = [size * 0.36, size];
      const front = slope(y) + 0.14;
      const back = slope(y + h * 1.7) - 0.05;
      panel(d, p, "opening", x - w * 0.55, x + w * 0.55, y + 0.08, y + h * 0.8, front + 0.03);
      if (!d.full) {
        d.out.tri("giltOld", p(x - w * 1.25, y + h, front + 0.02), p(x + w * 1.25, y + h, front + 0.02), p(x, y + h * 1.6, front + 0.02), 0.9);
        continue;
      }
      panel(d, p, "slateIron", x - w, x + w, y, y + h, front, 1.15);
      d.out.tri("slateIron", p(x - w * 1.25, y + h, front + 0.02), p(x + w * 1.25, y + h, front + 0.02), p(x, y + h * 1.6, front + 0.02), 0.9);
      // cheeks and the little roof back to the slope
      for (const side of [-1, 1]) {
        const [a, b, c] = [p(x + side * w, y, front), p(x + side * w, y + h, front), p(x + side * w, y + h, slope(y + h) - 0.05)];
        if (side > 0) d.out.tri("slateIron", a, c, b, 0.8);
        else d.out.tri("slateIron", a, b, c, 0.8);
        const [e, f, g, i] = [p(x + side * w * 1.25, y + h, front), p(x, y + h * 1.6, front), p(x, y + h * 1.6, back), p(x + side * w * 1.25, y + h, slope(y + h) - 0.05)];
        if (side > 0) d.out.quad("slateIron", e, i, g, f, 1.2);
        else d.out.quad("slateIron", e, f, g, i, 1.2);
        line(d, p, "giltOld", x + side * w * 1.25, y + h, x, y + h * 1.6, front + 0.06, 0.08);
        line(d, p, "giltOld", x + side * w, y, x + side * w, y + h, front + 0.04, 0.06);
      }
      line(d, p, "giltOld", x, y + h * 1.6, x, y + h * 1.95, front + 0.04, 0.07);
    }
}

/** The lower roof, the open lantern of the Ayrton Light in gilded ironwork, and the spire over it. */
function crown(d: Draw): void {
  roof(d, 65.3, 5.55, 71, 3.25);
  const lower = (y: number): number => 5.55 - ((y - 65.3) * 2.3) / 5.7;
  dormers(d, 66.3, d.full ? 4 : 2, 3, 0.85, lower);
  dormers(d, 68.5, d.full ? 3 : 1, 1.9, 0.78, lower);

  stage(d, "slateIron", 3.5, 3.5, 71, 71.5);
  for (const p of faces()) railing(d, p, 3.45, 71.5, 1.05);
  stage(d, "anodized", 2.45, 2.45, 71.5, 76);
  for (const p of faces()) {
    for (let k = 0; k <= 7; k++) {
      const x = -2.75 + (5.5 * k) / 7;
      if (!d.full && k % 2 === 0 && k !== 0) continue;
      line(d, p, "giltOld", x, 71.5, x, 76, 2.75, k === 0 || k === 7 ? 0.22 : 0.14);
      if (d.full && k < 7) head(d, p, "giltOld", x, x + 5.5 / 7, 74.5, 0.7, 2.76, d.full ? 0.08 : 0.14);
      if (d.full && k < 7) {
        line(d, p, "giltOld", x + 5.5 / 14, 75.2, x + 5.5 / 14, 76, 2.76, 0.06);
        line(d, p, "giltOld", x, 75.4, x + 5.5 / 7, 75.4, 2.74, 0.05);
      }
    }
    panel(d, p, "bandStone", -3.1, 3.1, 76, 76.75, 3.1);
    for (let k = 0; k < (d.full ? 6 : 3); k++) panel(d, p, k % 2 ? "enamelGreen" : "giltOld", -2.6 + k * 1.04 - 0.26, -2.6 + k * 1.04 + 0.26, 76.1, 76.65, 3.13);
  }
  stage(d, "slateIron", 3.15, 3.15, 76.75, 77);
  for (const p of faces()) railing(d, p, 3.1, 77, 0.7);
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
    d.out.stick("giltOld", [sx * 2.95, 71.5, sz * 2.95], [sx * 2.95, 76, sz * 2.95], 0.2);
    d.out.stick("giltOld", [sx * 3.05, 77, sz * 3.05], [sx * 3.05, 80.3, sz * 3.05], 0.09);
    d.out.stick("giltOld", [sx * 3.05 - 0.3, 79.6, sz * 3.05], [sx * 3.05 + 0.3, 79.6, sz * 3.05], 0.14);
    if (d.full) d.out.stick("giltOld", [sx * 3.45, 71.5, sz * 3.45], [sx * 3.45, 74, sz * 3.45], 0.09);
  }

  roof(d, 77, 2.95, 89, 0.36);
  const upper = (y: number): number => 2.95 - ((y - 77) * 2.59) / 12;
  dormers(d, 78.6, d.full ? 3 : 1, 1.3, 0.5, upper);
  if (!d.full) return;
  dormers(d, 81.7, 2, 0.6, 0.45, upper);
  dormers(d, 84.8, 1, 0, 0.4, upper);
}

/** The gilded finial: a collar, a spray of leaves and flowers, the orb and the cross. */
function finial(d: Draw): void {
  const segs = d.full ? 12 : 6;
  d.out.turned("giltOld", [[0.36, 89], [0.34, 89.7], [0.55, 90], [0.55, 90.3], [0.16, 90.45], [0.12, 93.6], [0.34, 93.9], [0.36, 94.15], [0.1, 94.45], [0.06, HEIGHT], [0.01, HEIGHT]], 0, 0, segs);
  for (const [y, reach, lift] of d.full ? ([[90.9, 1.15, 0.75], [92.1, 0.85, 0.6]] as const) : ([[90.9, 1.15, 0.75]] as const))
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2 + (y > 91 ? Math.PI / 4 : 0);
      const at = (r: number, h: number): Vec3 => [r * Math.sin(a), h, r * Math.cos(a)];
      d.out.stick("giltOld", at(0.1, y), at(reach * 0.6, y + lift), 0.09);
      d.out.stick("giltOld", at(reach * 0.6, y + lift), at(reach, y + lift * 0.75), 0.08);
      if (d.full) d.out.turned("giltOld", [[0.02, y + lift * 0.55], [0.17, y + lift * 0.75], [0.02, y + lift * 0.95]], at(reach, 0)[0], at(reach, 0)[2], 6);
    }
  // the little crown round the collar
  if (d.full) for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    d.out.stick("giltOld", [0.52 * Math.sin(a), 90.2, 0.52 * Math.cos(a)], [0.72 * Math.sin(a), 90.75, 0.72 * Math.cos(a)], 0.08);
  }
  d.out.stick("giltOld", [-0.5, 95.35, 0], [0.5, 95.35, 0], 0.11);
  d.out.stick("giltOld", [0, 95.35, -0.5], [0, 95.35, 0.5], 0.11);
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const d: Draw = { out, full: detail === "full" };
  shaft(d);
  underClock(d);
  clockStage(d);
  belfry(d);
  crown(d);
  finial(d);
  return out.done();
}

export const elizabethTower: Landmark = {
  id: "elizabeth-tower",
  name: { en: "Elizabeth Tower (Big Ben)", ja: "エリザベス・タワー（ビッグ・ベン）" },
  place: { en: "Palace of Westminster, London, United Kingdom", ja: "イギリス・ロンドンのウェストミンスター宮殿" },
  year: 1859,
  height: HEIGHT,
  heightSource: { en: "English Wikipedia: 96 m (316 ft)", ja: "ウィキペディア英語版：96m（316フィート）" },
  at: { lon: -0.1246, lat: 51.5007 },
  turn: 6,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Peter Trimming (CC BY-SA 2.0), Julian Herzog (CC BY 4.0), Diego Delso (CC BY-SA 4.0), Radosław Botev (CC BY 3.0 pl) and Dave Bezaire (CC BY-SA 2.0), Wikimedia Commons; dial and plan sizes from English Wikipedia",
      ja: "Peter Trimming（CC BY-SA 2.0）、Julian Herzog（CC BY 4.0）、Diego Delso（CC BY-SA 4.0）、Radosław Botev（CC BY 3.0 pl）、Dave Bezaire（CC BY-SA 2.0）の写真（ウィキメディア・コモンズ）をなぞって作成。文字盤と平面の寸法はウィキペディア英語版によります",
    },
    basedOn: {
      en: "The stages and roofs as they look since the restoration; the dials 6.9 m across, 54.9 m up, on a tower 12 m square",
      ja: "各層と屋根は修復後の姿です。塔は12m四方、文字盤は直径6.9mで、高さ54.9mにあります",
    },
  },
  tags: ["tower", "clock", "london"],
  status: "real",
  setting: { surroundings: "waterfront", light: "flood", lamp: "#ffb866" },
  build,
};
