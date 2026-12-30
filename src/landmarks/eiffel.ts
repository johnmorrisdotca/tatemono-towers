// The Eiffel Tower, built panel by panel from the diagram on plate I of Gustave Eiffel, "La tour de trois cents mètres" (1900), a public domain book (ETH-Bibliothek,
// doi.org/10.3931/e-rara-28271): the height of every panel, the width of every pillar, the platforms and the arch are the figures printed there. The first floor is drawn
// as it is today, without the arcades of 1889, and the antenna takes the tower to today's 330 m.
import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh } from "../mesh.ts";
import { hash, mix, type Vec3 } from "../vec.ts";
import type { Detail, Landmark } from "../types.ts";

/** The supports' centres stand 2.5 m above the ground at the middle of the tower (levels 36.00 and 33.50 on the plate). */
const SUPPORT = 2.5;

/** The lower tower, panel by panel: [height above the supports, half the outer width, side of each of the four square pillars]. */
const PILLARS: readonly (readonly [number, number, number])[] = [
  [0, 58.22, 15], [3.94, 56.24, 15], [14.94, 50.71, 15], [25.94, 45.18, 15], [36.94, 39.65, 15], [47.94, 34.13, 15], [54.94, 31.35, 15],
  [65.94, 27.65, 14.1], [76.94, 24.48, 13.15], [87.94, 21.6, 12.2], [98.14, 19.16, 11.32], [108.14, 16.82, 10.46], [113.04, 15.85, 10.41],
];

/** Above the second floor, where the four pillars become one shaft: [height above the supports, half the outer width, half the gap between the inner rafters]. */
const SHAFT: readonly (readonly [number, number, number])[] = [
  [113.04, 15.85, 5.44], [124.34, 14.34, 4.44], [135.04, 12.9, 3.5], [145.64, 11.8, 2.57], [156.14, 10.8, 1.65], [166.64, 10.0, 0.93], [176.64, 9.25, 0.25],
  [186.64, 8.7, 0], [196.24, 8.23, 0], [205.34, 7.79, 0], [213.94, 7.37, 0], [222.07, 6.97, 0], [229.77, 6.6, 0], [237.05, 6.24, 0], [243.94, 5.9, 0], [250.46, 5.59, 0], [256.62, 5.28, 0], [262.45, 5.0, 0], [268.0, 4.95, 0], [273.63, 4.95, 0],
];

const height = (s: number): number => s + SUPPORT;

/** The paint: darker below, lighter at the top. */
const paint = (y: number): MaterialName => (y < 57 ? "ironLow" : y < 180 ? "iron" : "ironHigh");

interface Draw {
  out: Builder;
  full: boolean;
}

function bar(d: Draw, a: Vec3, b: Vec3, width: number, material?: MaterialName): void {
  d.out.beam(material ?? paint((a[1] + b[1]) / 2), a, b, width, width, undefined, 0.94 + 0.12 * hash(a[0] + b[0], a[1], a[2] + b[2]));
}

/** A girder that is itself a lattice: two chords `apart` from each other with lacing between them, lying in the face whose outward direction is `out`. */
function girder(d: Draw, a: Vec3, b: Vec3, apart: number, chord: number, out: Vec3): void {
  if (!d.full) {
    bar(d, a, b, apart * 0.62);
    return;
  }
  const along: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const length = Math.hypot(...along) || 1;
  let side: Vec3 = [along[1] * out[2] - along[2] * out[1], along[2] * out[0] - along[0] * out[2], along[0] * out[1] - along[1] * out[0]];
  const l = Math.hypot(...side) || 1;
  side = [(side[0] / l) * (apart / 2), (side[1] / l) * (apart / 2), (side[2] / l) * (apart / 2)];
  const shift = (p: Vec3, s: number): Vec3 => [p[0] + side[0] * s, p[1] + side[1] * s, p[2] + side[2] * s];
  bar(d, shift(a, 1), shift(b, 1), chord);
  bar(d, shift(a, -1), shift(b, -1), chord);
  const steps = Math.max(2, Math.round(length / (apart * 1.05)));
  for (let i = 0; i < steps; i++) bar(d, shift(mix(a, b, i / steps), i % 2 ? 1 : -1), shift(mix(a, b, (i + 1) / steps), i % 2 ? -1 : 1), chord * 0.55);
}

/** A point of the front face carried round to the other three. */
const turn = (p: Vec3, side: number): Vec3 => (side === 0 ? p : side === 1 ? [p[2], p[1], -p[0]] : side === 2 ? [-p[0], p[1], -p[2]] : [-p[2], p[1], p[0]]);

/** The pillar's half widths at any height above the supports, between the panel points. */
function pillarAt(s: number): [number, number] {
  let i = 0;
  while (i < PILLARS.length - 2 && PILLARS[i + 1]![0] < s) i++;
  const [a, b] = [PILLARS[i]!, PILLARS[i + 1]!];
  const t = (s - a[0]) / (b[0] - a[0]);
  return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function pillars(d: Draw): void {
  for (let corner = 0; corner < 4; corner++) {
    // one pillar, then the same one turned to each corner
    for (let i = 0; i + 1 < PILLARS.length; i++) {
      const [s0, o0, w0] = PILLARS[i]!;
      const [s1, o1, w1] = PILLARS[i + 1]!;
      const ring = (s: number, o: number, w: number): Vec3[] => ([[o - w, o], [o, o], [o, o - w], [o - w, o - w]] as const).map(([x, z]) => turn([x, height(s), z], corner));
      const low = ring(s0, o0, w0);
      const high = ring(s1, o1, w1);
      const rafter = 1.5 - (s0 / 115) * 0.6;
      for (let k = 0; k < 4; k++) bar(d, low[k]!, high[k]!, rafter);
      for (let k = 0; k < 4; k++) {
        const n = (k + 1) % 4;
        const [a, b, c, e] = [low[k]!, low[n]!, high[n]!, high[k]!];
        const middle = mix(mix(a, b, 0.5), mix(e, c, 0.5), 0.5);
        const centre = mix(mix(low[0]!, low[2]!, 0.5), mix(high[0]!, high[2]!, 0.5), 0.5);
        const outward: Vec3 = [middle[0] - centre[0], 0, middle[2] - centre[2]];
        // a short panel at the foot and the girder floors have one cross; the tall panels below the first floor are full lattice
        const wide = s1 - s0 > 6;
        const apart = s0 < 50 ? 1.35 : 0.85;
        if (wide) {
          girder(d, a, c, apart, 0.28, outward);
          girder(d, b, e, apart, 0.28, outward);
        } else {
          bar(d, a, c, 0.5);
          bar(d, b, e, 0.5);
        }
        girder(d, e, c, apart * 0.8, 0.3, outward);
        if (i === 0) bar(d, a, b, 0.8);
        if (d.full && wide) {
          // the middle post of each face and the light bracing across it
          bar(d, mix(a, b, 0.5), mix(e, c, 0.5), 0.3);
          bar(d, mix(a, e, 0.5), mix(b, c, 0.5), 0.3);
        }
      }
      // braces across the inside of the pillar at each panel point
      if (d.full) {
        bar(d, high[0]!, high[2]!, 0.25);
        bar(d, high[1]!, high[3]!, 0.25);
      }
    }
  }
}

function shaft(d: Draw): void {
  for (let i = 0; i + 1 < SHAFT.length; i++) {
    const [s0, o0, g0] = SHAFT[i]!;
    const [s1, o1, g1] = SHAFT[i + 1]!;
    const [y0, y1] = [height(s0), height(s1)];
    const rafter = 0.95 - ((s0 - 113) / 160) * 0.45;
    const brace = rafter * 0.52;
    for (let side = 0; side < 4; side++) {
      const p = (x: number, y: number, o: number): Vec3 => turn([x, y, o], side);
      bar(d, p(o0, y0, o0), p(o1, y1, o1), rafter * 1.15);
      // the inner rafters, two while the pillars are still apart, then one post up the middle of the face
      const lines: [number, number][] = g0 > 0.3 ? [[-o0, -o1], [-g0, -g1], [g0, g1], [o0, o1]] : [[-o0, -o1], [0, 0], [o0, o1]];
      for (let k = 1; k + 1 < lines.length; k++) bar(d, p(lines[k]![0], y0, o0), p(lines[k]![1], y1, o1), rafter * 0.7);
      for (let k = 0; k + 1 < lines.length; k++) {
        const [a0, a1] = lines[k]!;
        const [b0, b1] = lines[k + 1]!;
        bar(d, p(a0, y0, o0), p(b1, y1, o1), brace);
        bar(d, p(b0, y0, o0), p(a1, y1, o1), brace);
      }
      bar(d, p(-o1, y1, o1), p(o1, y1, o1), brace * 1.1);
    }
  }
}

/** A deck: a floor with a hole in the middle, its edge beam and its railing. */
function deck(d: Draw, y: number, half: number, hole: number, thick: number, rail = 1.2): void {
  for (let side = 0; side < 4; side++) {
    const p = (x: number, h: number, z: number): Vec3 => turn([x, h, z], side);
    d.out.quad("ironDeck", p(-half, y, half), p(half, y, half), p(hole, y, hole), p(-hole, y, hole), 1.25);
    d.out.quad("ironDeck", p(-half, y - thick, half), p(-hole, y - thick, hole), p(hole, y - thick, hole), p(half, y - thick, half), 0.9);
    d.out.quad(paint(y), p(-half, y - thick, half), p(half, y - thick, half), p(half, y, half), p(-half, y, half), 1.1);
    if (hole > 0) d.out.quad(paint(y), p(hole, y - thick, hole), p(-hole, y - thick, hole), p(-hole, y, hole), p(hole, y, hole), 0.8);
    bar(d, p(-half, y + rail, half), p(half, y + rail, half), 0.22);
    const posts = Math.round((half * 2) / (d.full ? 1.4 : 7));
    for (let i = 0; i < posts; i++) bar(d, p(-half + (i * half * 2) / posts, y, half), p(-half + (i * half * 2) / posts, y + rail, half), 0.14);
  }
}

/** A flat lattice girder round the four faces between two heights, its chords at the faces' half widths. */
function lattice(d: Draw, y0: number, half0: number, y1: number, half1: number, cells: number, width: number, posts = true): void {
  for (let side = 0; side < 4; side++) {
    const p = (t: number, y: number, o: number): Vec3 => turn([-o + 2 * o * t, y, o], side);
    bar(d, p(0, y0, half0), p(1, y0, half0), width * 2.2);
    bar(d, p(0, y1, half1), p(1, y1, half1), width * 2.2);
    for (let i = 0; i < cells; i++) {
      const [t0, t1] = [i / cells, (i + 1) / cells];
      bar(d, p(t0, y0, half0), p(t1, y1, half1), width);
      bar(d, p(t1, y0, half0), p(t0, y1, half1), width);
      if (posts) bar(d, p(t0, y0, half0), p(t0, y1, half1), width * 1.3);
    }
  }
}

function pavilion(d: Draw, x0: number, x1: number, z0: number, z1: number, y0: number, y1: number): void {
  for (let side = 0; side < 4; side++) {
    const corner = (x: number, z: number, y: number): Vec3 => turn([x, y, z], side);
    d.out.quad("glass", corner(x0, z1, y0), corner(x1, z1, y0), corner(x1, z1, y1), corner(x0, z1, y1));
    d.out.quad("ironDeck", corner(x0, z0, y0), corner(x0, z0, y1), corner(x1, z0, y1), corner(x1, z0, y0));
    d.out.quad("ironDeck", corner(x0, z1, y0), corner(x0, z1, y1), corner(x0, z0, y1), corner(x0, z0, y0));
    d.out.quad("ironDeck", corner(x1, z0, y0), corner(x1, z0, y1), corner(x1, z1, y1), corner(x1, z1, y0));
    d.out.quad("antenna", corner(x0, z1 + 0.6, y1), corner(x1, z1 + 0.6, y1), corner(x1, z0, y1 + 0.5), corner(x0, z0, y1 + 0.5), 0.8);
    if (d.full) for (let x = x0; x <= x1 + 0.01; x += 2.2) bar(d, corner(x, z1 + 0.05, y0), corner(x, z1 + 0.05, y1), 0.16);
  }
}

function floors(d: Draw): void {
  const { full } = d;
  // first floor, 57.63 m: the girder under it, the frieze with the names, the deck and its glass pavilions
  const [o5] = pillarAt(47.94);
  const [o6] = pillarAt(54.94);
  lattice(d, height(47.94), o5, height(52.9), o6 + 0.6, full ? 22 : 9, full ? 0.34 : 0.7);
  for (let side = 0; side < 4; side++) {
    const p = (x: number, y: number, z: number): Vec3 => turn([x, y, z], side);
    // the frieze
    d.out.quad("ironLow", p(-33.2, 54.6, 33.2), p(33.2, 54.6, 33.2), p(34.6, 56.9, 34.6), p(-34.6, 56.9, 34.6), 1.14);
    d.out.quad("ironDeck", p(-32.6, 52.9, 32.4), p(32.6, 52.9, 32.4), p(33.2, 54.6, 33.2), p(-33.2, 54.6, 33.2), 1.05);
    // the brackets under the cornice, and the gilded names on the frieze as short bright dashes
    const names = 18;
    for (let i = 0; i <= names; i++) {
      const x = -31.5 + (i * 63) / names;
      bar(d, p(x, 54.6, 33.3), p(x * 1.04, 57.1, 35.2), full ? 0.5 : 0.8, "iron");
      if (full && i < names) for (let k = 0; k < 6; k++) d.out.quad("gilt", p(x + 0.7 + k * 0.38, 55.45, 33.85), p(x + 0.95 + k * 0.38, 55.45, 33.85), p(x + 0.95 + k * 0.38, 56.0, 34.2), p(x + 0.7 + k * 0.38, 56.0, 34.2), 0.8);
    }
    pavilionSide(d, side);
  }
  deck(d, 57.63, 35.35, 15, 0.7);
  // second floor, 115.73 m
  const [o10] = pillarAt(98.14);
  const [o12] = pillarAt(113.04);
  lattice(d, height(98.14), o10, height(102.2), o10 - 1.0, full ? 16 : 6, full ? 0.26 : 0.55, false);
  lattice(d, height(108.14), 16.9, height(113.04), o12 + 0.4, full ? 10 : 4, full ? 0.3 : 0.6);
  for (let side = 0; side < 4; side++) {
    const p = (x: number, y: number, z: number): Vec3 => turn([x, y, z], side);
    d.out.quad("ironLow", p(-17.2, 112.6, 17.2), p(17.2, 112.6, 17.2), p(18.8, 115.2, 18.8), p(-18.8, 115.2, 18.8), 1.05);
    for (let i = 0; i <= 8; i++) bar(d, p(-16.8 + i * 4.2, 112.4, 17.1), p((-16.8 + i * 4.2) * 1.1, 115.3, 19), full ? 0.35 : 0.6, "iron");
  }
  deck(d, 115.73, 18.8, 6, 0.6);
  pavilion(d, -7.5, 7.5, 10.5, 14, 115.73, 119.2);
  deck(d, 119.6, 15.3, 8, 0.45, 1.3);
  // the small platform part way up, 195.9 m
  deck(d, 195.93, 9.4, 3, 0.5);
}

/** One side's glass pavilion on the first floor. */
function pavilionSide(d: Draw, side: number): void {
  const p = (x: number, y: number, z: number): Vec3 => turn([x, y, z], side);
  d.out.quad("glass", p(-15, 57.63, 30), p(15, 57.63, 30), p(14, 61.4, 28.6), p(-14, 61.4, 28.6));
  d.out.quad("ironDeck", p(-14, 61.4, 28.6), p(14, 61.4, 28.6), p(14, 61.9, 22), p(-14, 61.9, 22), 1.3);
  d.out.quad("glass", p(15, 57.63, 22), p(-15, 57.63, 22), p(-14, 61.9, 22), p(14, 61.9, 22), 0.8);
  for (const x of [-15, 15]) d.out.quad("ironDeck", p(x, 57.63, x < 0 ? 22 : 30), p(x, 57.63, x < 0 ? 30 : 22), p((x * 14) / 15, x < 0 ? 61.4 : 61.9, x < 0 ? 28.6 : 22), p((x * 14) / 15, x < 0 ? 61.9 : 61.4, x < 0 ? 22 : 28.6));
  if (d.full) for (let i = 0; i <= 12; i++) bar(d, p(-15 + i * 2.5, 57.63, 30.05), p(-14 + i * (28 / 12), 61.4, 28.65), 0.2);
}

/** The great decorative arch on each face: its span is the 74.24 m between the pillars at the ground, the crown of its underside 39.40 m up. */
function arches(d: Draw): void {
  const radius = 37.12;
  const centre = 39.4 - radius;
  const steps = d.full ? 48 : 18;
  // the arch lies in the face of the tower, which leans in as it rises
  const faceAt = (y: number): number => pillarAt(Math.max(0, y - SUPPORT))[0] - 0.4;
  for (let side = 0; side < 4; side++) {
    const point = (angle: number, extra: number): Vec3 => {
      const x = (radius + extra) * Math.cos(angle);
      const y = centre + (radius + extra * 0.92) * Math.sin(angle);
      return turn([x, y, faceAt(y)], side);
    };
    const from = 0.03;
    const to = Math.PI - 0.03;
    const at = (i: number): number => from + ((to - from) * i) / steps;
    // the band grows thinner towards the crown
    const band = (i: number): number => 4.4 - 1.7 * Math.sin(at(i));
    for (let i = 0; i < steps; i++) {
      bar(d, point(at(i), 0), point(at(i + 1), 0), 0.9, "ironLow");
      bar(d, point(at(i), band(i)), point(at(i + 1), band(i + 1)), 0.6, "ironLow");
      bar(d, point(at(i), 0), point(at(i), band(i)), 0.3, "iron");
      bar(d, point(at(i), 0), point(at(i + 1), band(i + 1)), 0.24, "iron");
      if (d.full) {
        bar(d, point(at(i + 1), 0), point(at(i), band(i)), 0.24, "iron");
        bar(d, point(at(i), band(i) * 0.5), point(at(i + 1), band(i + 1) * 0.5), 0.18, "iron");
        // the under side of the arch has depth: a second ring set back
        const back = (p: Vec3): Vec3 => turn([0, 0, 0], side).map((_, axis) => p[axis]! * (axis === 1 ? 1 : 0.975)) as Vec3;
        bar(d, back(point(at(i), 0)), back(point(at(i + 1), 0)), 0.6, "ironLow");
        bar(d, point(at(i), 0), back(point(at(i), 0)), 0.3, "iron");
      }
    }
    // the small arches standing on the great one, up to the girder
    const girderFoot = height(47.94);
    const columns = d.full ? 24 : 10;
    let before: Vec3 | null = null;
    for (let i = 0; i <= columns; i++) {
      const x = -24 + (48 * i) / columns;
      const y = centre + Math.sqrt(Math.max(0, (radius + 3.4) ** 2 - x * x)) - 0.4;
      const foot = turn([x, y, faceAt(y)], side);
      const head = turn([x, girderFoot, faceAt(girderFoot)], side);
      if (y < girderFoot - 0.8) bar(d, foot, head, 0.36, "iron");
      if (d.full && before && i > 0) {
        const mid = turn([x - 24 / columns, girderFoot - 0.3, faceAt(girderFoot)], side);
        const low = Math.min(girderFoot - 0.6, girderFoot - 2);
        bar(d, turn([x - 48 / columns, low, faceAt(low)], side), mid, 0.22, "iron");
        bar(d, mid, turn([x, low, faceAt(low)], side), 0.22, "iron");
      }
      before = head;
    }
  }
}

/** The stone shoes the four pillars stand on, one under each rafter. */
function shoes(d: Draw): void {
  for (let corner = 0; corner < 4; corner++)
    for (const [x, z] of [[58.22, 58.22], [43.22, 58.22], [58.22, 43.22], [43.22, 43.22]] as const) {
      const ring = (half: number, y: number): Vec3[] => ([[-1, 1], [1, 1], [1, -1], [-1, -1]] as const).map(([sx, sz]) => turn([x + sx * half, y, z + sz * half], corner));
      const [low, high] = [ring(4.2, 0), ring(2.2, SUPPORT + 0.6)];
      for (let k = 0; k < 4; k++) d.out.quad("granite", low[k]!, low[(k + 1) % 4]!, high[(k + 1) % 4]!, high[k]!, 0.9);
      d.out.quad("granite", high[0]!, high[1]!, high[2]!, high[3]!);
    }
}

/** The third floor at 276.13 m, the campanile over it, and the antenna up to 330 m. */
function top(d: Draw): void {
  const { out, full } = d;
  const y = 276.13;
  // the corbels that carry the third floor out from the shaft
  for (let side = 0; side < 4; side++) {
    const p = (x: number, h: number, z: number): Vec3 => turn([x, h, z], side);
    for (const x of full ? [-4.95, -2.5, 0, 2.5, 4.95] : [-4.95, 4.95]) {
      bar(d, p(x, 268.5, 4.95), p(x * 1.3, 272.5, 6), 0.35, "ironHigh");
      bar(d, p(x * 1.3, 272.5, 6), p(x * 1.65, y - 0.4, 8.2), 0.35, "ironHigh");
    }
    // the closed gallery, its windows, and the open one above behind its grille
    out.quad("ironHigh", p(-8.25, y - 0.5, 8.25), p(8.25, y - 0.5, 8.25), p(8.25, y + 0.8, 8.25), p(-8.25, y + 0.8, 8.25));
    out.quad("glass", p(-8.25, y + 0.8, 8.25), p(8.25, y + 0.8, 8.25), p(8.0, y + 2.9, 8.0), p(-8.0, y + 2.9, 8.0));
    out.quad("ironHigh", p(-9.3, y + 2.9, 9.3), p(9.3, y + 2.9, 9.3), p(9.3, y + 3.5, 9.3), p(-9.3, y + 3.5, 9.3), 1.08);
    out.quad("ironDeck", p(-9.3, y + 3.5, 9.3), p(9.3, y + 3.5, 9.3), p(5, y + 3.6, 5), p(-5, y + 3.6, 5), 1.2);
    const posts = full ? 14 : 4;
    for (let i = 0; i <= posts; i++) bar(d, p(-8 + (16 * i) / posts, y + 0.8, 8.15), p(-8 + (16 * i) / posts, y + 2.9, 8.05), 0.2, "ironHigh");
    for (let i = 0; i <= posts; i++) bar(d, p(-9.1 + (18.2 * i) / posts, y + 3.5, 9.1), p(-8.7 + (17.4 * i) / posts, y + 6, 8.7), 0.14, "ironHigh");
    bar(d, p(-8.7, y + 6, 8.7), p(8.7, y + 6, 8.7), 0.3, "ironHigh");
    // the upper house
    out.quad("ironHigh", p(-4.6, y + 3.5, 4.6), p(4.6, y + 3.5, 4.6), p(4.6, y + 8, 4.6), p(-4.6, y + 8, 4.6), 0.92);
    out.quad("opening", p(-3.6, y + 4.4, 4.65), p(3.6, y + 4.4, 4.65), p(3.6, y + 6.4, 4.65), p(-3.6, y + 6.4, 4.65));
    out.quad("ironDeck", p(-5.6, y + 8, 5.6), p(5.6, y + 8, 5.6), p(3.5, y + 8.6, 3.5), p(-3.5, y + 8.6, 3.5), 1.2);
    bar(d, p(-5.6, y + 8, 5.6), p(5.6, y + 8, 5.6), 0.35, "ironHigh");
  }
  // the campanile: four arched ribs meeting under the lantern
  const steps = full ? 12 : 5;
  for (let side = 0; side < 4; side++) {
    const rib = (i: number): Vec3 => {
      const a = (i / steps) * (Math.PI / 2);
      const r = 1.4 + 3.1 * Math.cos(a);
      return turn([r, y + 8.6 + 8.4 * Math.sin(a), r], side);
    };
    for (let i = 0; i < steps; i++) bar(d, rib(i), rib(i + 1), 0.6, "ironHigh");
  }
  out.turned("ironDeck", [[2.9, 293.0], [2.9, 293.7], [1.7, 293.9], [1.7, 296.6], [2.1, 296.8], [1.9, 297.3], [1.2, 299.2], [0.5, 300.4], [0.9, 300.5]], 0, 0, full ? 24 : 8);
  out.turned("glass", [[1.75, 294.2], [1.75, 296.2]], 0, 0, full ? 24 : 8);
  out.turned("ironHigh", [[1.4, y + 8.6], [1.4, 293.0]], 0, 0, full ? 16 : 6);
  // the antenna mast and its arrays
  out.turned("antenna", [[1.25, 300.4], [1.25, 308], [0.95, 308.4], [0.95, 317.5], [0.6, 318], [0.6, 324], [0.32, 324.3], [0.32, 328], [0.14, 328.2], [0.14, 330]], 0, 0, full ? 16 : 6);
  const rings: [number, number, number][] = [[301.5, 2.4, 0.5], [304, 2.4, 0.5], [306.5, 2.4, 0.5], [310, 1.9, 0.4], [312.5, 1.9, 0.4], [315, 1.9, 0.4], [320, 1.3, 0.3], [322.5, 1.3, 0.3]];
  for (const [h, reach, size] of rings)
    for (let side = 0; side < 4; side++) {
      bar(d, turn([0, h, 0], side), turn([0, h, reach], side), 0.18, "antenna");
      bar(d, turn([0, h - size * 1.6, reach], side), turn([0, h + size * 1.6, reach], side), size * 0.6, "antenna");
    }
  if (full) for (const h of [300.6, 308.4, 318]) deck(d, h, 2.6, 1.3, 0.2, 1);
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const d: Draw = { out, full: detail === "full" };
  shoes(d);
  pillars(d);
  arches(d);
  shaft(d);
  floors(d);
  top(d);
  return out.done();
}

export const eiffel: Landmark = {
  id: "eiffel-tower",
  name: { en: "Eiffel Tower", ja: "エッフェル塔" },
  place: { en: "Champ de Mars, Paris, France", ja: "フランス・パリのシャン・ド・マルス公園" },
  year: 1889,
  height: 330,
  heightSource: { en: "The tower's operator: 330 m to the tip since the antenna of March 2022", ja: "塔の運営会社の発表：2022年3月のアンテナ設置後、先端まで330m" },
  at: { lon: 2.2945, lat: 48.8583 },
  turn: 314,
  shape: {
    licence: { en: "Drawn for this package (MIT) from a public domain book", ja: "パブリックドメインの本をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: { en: "Gustave Eiffel, La tour de trois cents mètres (1900), ETH-Bibliothek", ja: "ギュスターヴ・エッフェル『300メートルの塔』（1900年）、チューリッヒ工科大学図書館" },
    basedOn: { en: "The panel diagram and elevation on plate I", ja: "図版Iの立面図と骨組図" },
  },
  tags: ["tower", "lattice", "paris"],
  status: "real",
  setting: { surroundings: "garden", light: "lattice", lamp: "#ffae3c" },
  build,
};
