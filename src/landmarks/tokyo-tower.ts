// Tokyo Tower, traced from a photograph of the whole tower (Laitr Keiows, "Tokyo Tower during daytime", Wikimedia Commons): the outline, the floors of the lattice,
// the two decks, the drums of the broadcasting antenna and where each band of orange and white begins. The 88 m between the feet is the figure Japanese Wikipedia
// gives. It is set out on a square, the front face towards +z, with the five-storey building that stands between its legs.
import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";
import { add, cross, mix, scale, sub, unit, type Vec3 } from "../vec.ts";
import { turned } from "./masonry.ts";

const HEIGHT = 333;

/** The corner posts: [height, half the distance between two of them]. */
const PROFILE: readonly (readonly [number, number])[] = [
  [0, 44], [5, 41.6], [11, 38.8], [19, 35], [27.6, 31], [33, 28.2], [40, 24.8], [46, 22], [53, 19.7], [64.5, 16.9], [76, 14.9], [86, 13.2], [97, 11.8], [105, 11],
  [118, 10.3], [129.5, 9.1], [143, 8.2], [151, 7.7], [160, 7.1], [170, 6.5], [185, 5.8], [196, 5.2], [207, 4.8], [216, 4.6], [225, 4.5], [241, 4.3],
];

/** Where the paint changes, from the ground up: orange first. */
const BANDS: readonly number[] = [159, 187.8, 216.8, 246, 275.5, 303.6];

const paint = (y: number): MaterialName => (BANDS.filter((edge) => y > edge).length % 2 ? "towerWhite" : "towerOrange");

const spread = (h: number): number => {
  let i = 0;
  while (i < PROFILE.length - 2 && PROFILE[i + 1]![0] < h) i++;
  const [[h0, a0], [h1, a1]] = [PROFILE[i]!, PROFILE[i + 1]!];
  return a0 + ((a1 - a0) * (h - h0)) / (h1 - h0);
};

interface Draw {
  out: Builder;
  full: boolean;
}

/** A member of the lattice, painted band by band. */
function bar(d: Draw, a: Vec3, b: Vec3, width: number, shade = 1): void {
  const cuts = BANDS.filter((edge) => (a[1] - edge) * (b[1] - edge) < 0).map((edge) => (edge - a[1]) / (b[1] - a[1]));
  const stops = [0, ...cuts.sort((p, q) => p - q), 1];
  for (let i = 0; i + 1 < stops.length; i++) {
    const [p, q] = [mix(a, b, stops[i]!), mix(a, b, stops[i + 1]!)];
    d.out.beam(paint((p[1] + q[1]) / 2), p, q, width, width, undefined, shade);
  }
}

/** A point of one face: `t` from -1 (left post) to 1 (right post) at a height. */
const onFace = (side: number, t: number, h: number, inset = 0): Vec3 => turned([t * (spread(h) - inset), h, spread(h) - inset], side);

/** The corner posts from one height to another, following the curve. */
function posts(d: Draw, from: number, to: number): void {
  const bends = d.full ? PROFILE.map(([h]) => h) : [53, 76, 105, 143, 196];
  const stops = [from, ...bends.filter((h) => h > from && h < to), to];
  for (let side = 0; side < 4; side++)
    for (let i = 0; i + 1 < stops.length; i++) {
      const [h0, h1] = [stops[i]!, stops[i + 1]!];
      const width = 1.2 - (h0 / 241) * 0.82;
      bar(d, onFace(side, 1, h0), onFace(side, 1, h1), d.full ? width : width * 1.35);
      // close up, each post shows a second chord beside it with the lacing between
      if (!d.full || h0 > 140) continue;
      for (const face of [0, 1]) {
        const second = (h: number): Vec3 => turned(face ? [spread(h), h, spread(h) - width * 1.5] : [spread(h) - width * 1.5, h, spread(h)], side);
        bar(d, second(h0), second(h1), width * 0.4);
        const n = Math.max(2, Math.round((h1 - h0) / 2.2));
        for (let k = 0; k < n; k++) {
          const [p, q] = [h0 + ((h1 - h0) * k) / n, h0 + ((h1 - h0) * (k + 1)) / n];
          bar(d, k % 2 ? second(p) : onFace(side, 1, p), k % 2 ? onFace(side, 1, q) : second(q), width * 0.22);
        }
      }
    }
}

/** One row of crossed braces round the four faces, `bays` across. */
function panel(d: Draw, h0: number, h1: number, bays: number, width: number, halves = false): void {
  for (let side = 0; side < 4; side++) {
    const at = (i: number, h: number): Vec3 => onFace(side, -1 + (2 * i) / bays, h);
    bar(d, at(0, h1), at(bays, h1), width * 1.25);
    for (let i = 0; i < bays; i++) {
      bar(d, at(i, h0), at(i + 1, h1), width);
      bar(d, at(i + 1, h0), at(i, h1), width);
      if (i) bar(d, at(i, h0), at(i, h1), width * 1.3);
    }
    if (!halves || !d.full) continue;
    const middle = (h0 + h1) / 2;
    bar(d, at(0, middle), at(bays, middle), width * 0.55);
    for (let i = 0; i < bays; i++) {
      // the small struts that hold the long braces half way
      bar(d, at(i + 0.5, h0), at(i + 0.25, (h0 * 3 + h1) / 4), width * 0.45);
      bar(d, at(i + 0.5, h0), at(i + 0.75, (h0 * 3 + h1) / 4), width * 0.45);
      bar(d, at(i + 0.5, h1), at(i + 0.25, (h0 + h1 * 3) / 4), width * 0.45);
      bar(d, at(i + 0.5, h1), at(i + 0.75, (h0 + h1 * 3) / 4), width * 0.45);
    }
  }
}

/** A walkway round the inside of the faces, with its rail. */
function walkway(d: Draw, h: number): void {
  // above the main deck the walkways stand out beyond the posts
  const half = spread(h) + (h > 130 ? 0.9 : 0);
  const deep = Math.min(2.4, half * 0.34);
  const material = paint(h);
  for (let side = 0; side < 4; side++) {
    const p = (x: number, y: number, z: number): Vec3 => turned([x, y, z], side);
    d.out.quad(material, p(-half, h, half), p(half, h, half), p(half - deep, h, half - deep), p(-half + deep, h, half - deep), 0.95);
    d.out.quad(material, p(-half, h - 0.3, half), p(-half + deep, h - 0.3, half - deep), p(half - deep, h - 0.3, half - deep), p(half, h - 0.3, half), 0.7);
    d.out.quad(material, p(-half, h - 0.3, half), p(half, h - 0.3, half), p(half, h, half), p(-half, h, half));
    if (!d.full) continue;
    bar(d, p(-half, h + 1.15, half), p(half, h + 1.15, half), 0.12);
    const n = Math.round((half * 2) / 1.6);
    for (let i = 0; i <= n; i++) bar(d, p(-half + (i * half * 2) / n, h, half), p(-half + (i * half * 2) / n, h + 1.15, half), 0.08);
  }
}

/** How wide each leg is, from its foot to where the four are tied together at 37 m. */
const legWidth = (h: number): number => (h < 12 ? 3.6 + h * 0.2 : 6 + (h - 12) * 0.08);

/** The four legs: square towers of lattice in their own right, on their footings. */
function legs(d: Draw): void {
  const levels = d.full ? [0.6, 5, 10.5, 16.5, 23, 30, 37] : [0.6, 12, 24, 37];
  for (let corner = 0; corner < 4; corner++) {
    const chord = (k: number, h: number): Vec3 => {
      const [a, w] = [spread(h), legWidth(h)];
      const [x, z] = ([[a, a], [a - w, a], [a - w, a - w], [a, a - w]] as const)[k]!;
      return turned([x, h, z], corner);
    };
    for (let i = 0; i + 1 < levels.length; i++) {
      const [h0, h1] = [levels[i]!, levels[i + 1]!];
      // the outer post is drawn here: the posts above take over from 37 m
      for (let k = 0; k < 4; k++) bar(d, chord(k, h0), chord(k, h1), k ? 0.62 : 1.15);
      for (let k = 0; k < 4; k++) {
        const n = (k + 1) % 4;
        bar(d, chord(k, h1), chord(n, h1), 0.36);
        bar(d, chord(k, h0), chord(n, h1), 0.34);
        if (d.full) bar(d, chord(n, h0), chord(k, h1), 0.34);
      }
    }
    for (let k = 0; k < 4; k++) {
      const [x, , z] = chord(k, 0);
      d.out.box("concrete", [x - 1.3, 0, z - 1.3], [x + 1.3, 1.6, z + 1.3]);
    }
  }
}

/** The arch under each face, two rings laced together, and the struts that stand on it. */
function arches(d: Draw): void {
  const [inner, outer] = [34.4, 36.6];
  const steps = d.full ? 40 : 9;
  for (let side = 0; side < 4; side++) {
    const point = (r: number, angle: number): Vec3 => {
      const y = r * Math.sin(angle);
      return turned([r * Math.cos(angle), y, spread(y)], side);
    };
    const from = 0.14;
    const at = (i: number): number => from + ((Math.PI - 2 * from) * i) / steps;
    for (let i = 0; i < steps; i++) {
      bar(d, point(inner, at(i)), point(inner, at(i + 1)), d.full ? 0.55 : 1);
      bar(d, point(outer, at(i)), point(outer, at(i + 1)), 0.4);
      if (!d.full) continue;
      bar(d, point(inner, at(i)), point(outer, at(i)), 0.22);
      bar(d, point(inner, at(i)), point(outer, at(i + 1)), 0.2);
    }
    const struts = d.full ? 14 : 4;
    let before: Vec3 | null = null;
    for (let i = 0; i <= struts; i++) {
      const x = -24 + (48 * i) / struts;
      const y = Math.sqrt(outer * outer - x * x);
      const foot = turned([x, y, spread(y)], side);
      const head = turned([x, 37, spread(37)], side);
      if (y < 36) bar(d, foot, head, 0.34);
      if (d.full && before) bar(d, x < 0 ? before : head, x < 0 ? foot : turned([x - 48 / struts, Math.sqrt(outer * outer - (x - 48 / struts) ** 2), spread(Math.sqrt(outer * outer - (x - 48 / struts) ** 2))], side), 0.24);
      before = head;
    }
    bar(d, onFace(side, -1, 37), onFace(side, 1, 37), 0.8);
  }
}

/** A square mast of lattice, standing on the middle. */
function mast(d: Draw, y0: number, y1: number, half0: number, half1: number, step: number, width: number): void {
  const n = Math.max(1, Math.round((y1 - y0) / (d.full ? step : step * 5)));
  const half = (y: number): number => half0 + ((half1 - half0) * (y - y0)) / (y1 - y0);
  for (let side = 0; side < 4; side++) {
    const p = (t: number, y: number): Vec3 => turned([t * half(y), y, half(y)], side);
    bar(d, p(1, y0), p(1, y1), d.full ? width : width * 1.6);
    for (let i = 0; i < n; i++) {
      const [a, b] = [y0 + ((y1 - y0) * i) / n, y0 + ((y1 - y0) * (i + 1)) / n];
      if (d.full) bar(d, p(-1, b), p(1, b), width * 0.6);
      bar(d, p(-1, a), p(1, b), d.full ? width * 0.5 : width);
      if (d.full) bar(d, p(1, a), p(-1, b), width * 0.5);
    }
  }
}

/** The lifts and stairs up the middle: a white mesh casing beside an open red frame. */
function core(d: Draw): void {
  const { out, full } = d;
  out.box("cladding", [-4, 19, -3], [-0.4, 118, 3], 0.82);
  if (full) for (let y = 21; y < 118; y += 2.6) for (let side = 0; side < 4; side++) {
    const c: Vec3 = [-2.2, y, 0];
    const [wide, deep] = side % 2 ? [3, 1.8] : [1.8, 3];
    const p = (x: number): Vec3 => add(c, turned([x, 0, deep + 0.04], side));
    out.stick("aluminium", p(-wide), p(wide), 0.12);
  }
  for (const [x, z] of [[0.3, -3], [4, -3], [4, 3], [0.3, 3]] as const) bar(d, [x, 19, z], [x, 118, z], full ? 0.45 : 0.9);
  const step = full ? 3.6 : 24;
  for (let y = 19; y + step <= 118; y += step) {
    bar(d, [0.3, y, 3], [4, y + step, 3], 0.28);
    bar(d, [4, y, -3], [0.3, y + step, -3], 0.28);
    bar(d, [4, y, 3], [4, y + step, -3], 0.28);
    if (!full) continue;
    for (const z of [-3, 3]) bar(d, [0.3, y + step, z], [4, y + step, z], 0.24);
    out.box("towerOrange", [0.4, y + 1.7, -2.8], [3.9, y + 1.95, 2.8], 0.8);
  }
  mast(d, 129.5, 221, 1.9, 1.5, 4, 0.28);
  mast(d, 228, 241, 1.6, 1.6, 2.6, 0.28);
}

/** The corners of a square of half-width `half` with its corners cut off by `cut`, going round from the front left. */
const octagon = (half: number, cut: number): [number, number][] => [
  [-half + cut, half], [half - cut, half], [half, half - cut], [half, -half + cut], [half - cut, -half], [-half + cut, -half], [-half, -half + cut], [-half, half - cut],
];

/** A storey on an eight-sided plan whose walls may lean, with rows of windows: each row is [bottom, top] as parts of its height. */
function storey(d: Draw, y0: number, y1: number, half0: number, half1: number, cut: number, rows: readonly (readonly [number, number])[], pitch: number): void {
  const [low, high] = [octagon(half0, cut), octagon(half1, cut)];
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8;
    const a: Vec3 = [low[i]![0], y0, low[i]![1]];
    const b: Vec3 = [low[j]![0], y0, low[j]![1]];
    const c: Vec3 = [high[j]![0], y1, high[j]![1]];
    const e: Vec3 = [high[i]![0], y1, high[i]![1]];
    d.out.quad("white", a, b, c, e);
    const normal = unit(cross(sub(c, a), sub(e, b)));
    const at = (u: number, v: number): Vec3 => add(mix(mix(a, b, u), mix(e, c, u), v), scale(normal, 0.07));
    const columns = Math.max(1, Math.round(Math.hypot(...sub(b, a)) / (d.full ? pitch : pitch * 4)));
    for (const [v0, v1] of rows)
      for (let k = 0; k < columns; k++) {
        const [u0, u1] = [(k + (d.full ? 0.2 : 0.08)) / columns, (k + (d.full ? 0.8 : 0.92)) / columns];
        const o = at(u0, v0);
        d.out.pane("glassDeck", o, sub(at(u1, v0), o), sub(at(u0, v1), o));
      }
  }
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8;
    d.out.tri("white", [0, y1, 0], [high[i]![0], y1, high[i]![1]], [high[j]![0], y1, high[j]![1]], 0.92);
    d.out.tri("white", [0, y0, 0], [low[j]![0], y0, low[j]![1]], [low[i]![0], y0, low[i]![1]], 0.6);
  }
}

/** The main deck, two floors at 120 m and 125 m. */
function mainDeck(d: Draw): void {
  const { out, full } = d;
  storey(d, 118, 129.3, 12.9, 13.8, 3.4, [[0.11, 0.23], [0.32, 0.44], [0.6, 0.86]], 0.85);
  // the parapet and what stands on the roof
  const roof = octagon(13.8, 3.4);
  for (let i = 0; i < 8; i++) {
    const [p, q] = [roof[i]!, roof[(i + 1) % 8]!];
    out.stick("white", [p[0], 130.1, p[1]], [q[0], 130.1, q[1]], 0.18);
    const n = full ? 8 : 1;
    for (let k = 0; k < n; k++) out.stick("white", [p[0] + ((q[0] - p[0]) * k) / n, 129.3, p[1] + ((q[1] - p[1]) * k) / n], [p[0] + ((q[0] - p[0]) * k) / n, 130.1, p[1] + ((q[1] - p[1]) * k) / n], 0.1);
  }
  out.box("white", [-7, 129.3, -5], [-1.5, 133.4, 5]);
  out.box("white", [2, 129.3, -6], [6.5, 132, 2]);
}

/** The top deck at 224 m, a ring of dark windows on a white bowl, over its platform of equipment. */
function topDeck(d: Draw): void {
  const { out, full } = d;
  storey(d, 221.4, 223, 5.2, 6.9, 2.1, [], 1);
  storey(d, 223, 226.6, 6.6, 6.6, 2, [[0.16, 0.84]], 0.7);
  storey(d, 226.6, 227.6, 7, 6.6, 2.1, [], 1);
  for (let side = 0; side < 4; side++) {
    const p = (x: number, y: number, z: number): Vec3 => turned([x, y, z], side);
    out.box("white", [-6.2, 219, -6.2], [6.2, 219.35, 6.2]);
    if (!full) continue;
    out.stick("white", p(-6.2, 220.4, 6.2), p(6.2, 220.4, 6.2), 0.14);
    for (let x = -6.2; x <= 6.2; x += 1.55) out.stick("white", p(x, 219.35, 6.2), p(x, 220.4, 6.2), 0.1);
    for (const x of [-3.6, -0.6, 2.8]) {
      const o = p(x, 219.4, 5.2);
      out.block("white", o, sub(p(x + 1.5, 219.4, 5.2), o), [0, 1.4, 0], sub(p(x, 219.4, 6), o));
    }
  }
}

/** The two ribbed drums that hold the digital broadcasting antennas, 13 m across. */
function drums(d: Draw): void {
  const { out, full } = d;
  const segs = full ? 40 : 10;
  for (const [material, y0, radius] of [["towerWhite", 240.4, 7], ["towerOrange", 246.3, 6.75]] as const) {
    const rings = full ? 5 : 2;
    const high = 5.6 / rings;
    for (let i = 0; i < rings; i++) {
      const y = y0 + i * high;
      out.turned(material, [[radius - 0.5, y], [radius, y + 0.14], [radius, y + high - 0.14], [radius - 0.5, y + high]], 0, 0, segs);
    }
    out.turned(material, [[0.4, y0], [radius - 0.5, y0]], 0, 0, segs, () => 0.6);
    out.turned(material, [[radius - 0.5, y0 + 5.6], [0.4, y0 + 5.6]], 0, 0, segs, () => 0.95);
    if (full) for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const at = (y: number): Vec3 => [(radius + 0.02) * Math.sin(a), y, (radius + 0.02) * Math.cos(a)];
      out.stick(material, at(y0 + 0.1), at(y0 + 5.5), 0.12, 0.12, undefined, 0.7);
    }
  }
  out.turned("towerOrange", [[2.4, 252], [2.4, 253]], 0, 0, segs);
}

/** The antenna above the drums, to 333 m. */
function antenna(d: Draw): void {
  const { out, full } = d;
  const segs = full ? 24 : 8;
  out.turned("towerOrange", [[0.6, 253], [4.9, 253], [4.9, 254.4], [0.6, 254.4]], 0, 0, segs);
  if (full) for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    bar(d, [4.8 * Math.sin(a), 254.4, 4.8 * Math.cos(a)], [4.8 * Math.sin(a), 255.6, 4.8 * Math.cos(a)], 0.14);
  }
  mast(d, 254.4, 266.6, 2.25, 2.15, 1.6, 0.4);
  // the four upright aerials round the foot of the mast
  for (let side = 0; side < 4; side++) {
    bar(d, turned([0, 254.4, 3.4], side), turned([0, 267.5, 3.4], side), full ? 0.42 : 0.7);
    for (const y of [256, 260.5, 265]) bar(d, turned([0, y, 2.2], side), turned([0, y, 3.4], side), 0.2);
  }
  mast(d, 266.6, 275.5, 2.1, 1.9, 1.5, 0.36);
  mast(d, 275.5, 303.6, 1.7, 1.25, 1.5, 0.28);
  // the rows of small aerials up the white part and the orange above it
  if (full) for (let y = 256; y < 303; y += 0.75) {
    const half = y < 275.5 ? 2.2 : 1.7 - ((y - 275.5) / 28) * 0.45;
    for (let side = 0; side < 4; side++) bar(d, turned([-half - 0.4, y, half + 0.12], side), turned([half + 0.4, y, half + 0.12], side), 0.09);
  }
  out.box(paint(260), [-1.3, 254.4, -1.3], [1.3, 275.5, 1.3], 0.7);
  out.box("towerWhite", [-0.85, 275.5, -0.85], [0.85, 303.6, 0.85], 0.7);
  mast(d, 303.6, 309, 1.2, 0.9, 1.3, 0.28);
  out.box("towerOrange", [-0.7, 303.6, -0.7], [0.7, 309, 0.7], 0.8);
  mast(d, 309, 314.4, 1.45, 1.45, 0.9, 0.24);
  out.box("towerOrange", [-0.9, 309, -0.9], [0.9, 314.4, 0.9], 0.85);
  out.turned("towerOrange", [[0.48, 314.4], [0.42, 321], [0.26, 321.2], [0.24, 330], [0.12, 330.2], [0.12, HEIGHT], [0.01, HEIGHT]], 0, 0, full ? 12 : 4);
}

/** The white dishes hung about the shaft. */
function dishes(d: Draw): void {
  const list: readonly (readonly [number, number, number, number])[] = [
    [0, -0.55, 105, 1.15], [0, 0.62, 108.5, 1.5], [0, -0.3, 131, 1.2], [1, 0.4, 134, 1.5], [0, 0.05, 141, 1.25], [0, 0.95, 143.5, 1.1], [3, -0.8, 144, 1],
    [0, -1.02, 153.5, 0.9], [0, 1.02, 154, 0.9], [1, -0.5, 160, 1], [0, -1.05, 171, 1], [0, 0.35, 176, 0.9], [0, 1.08, 183, 1.1], [0, -1.08, 185, 1],
    [0, -1.3, 201.5, 1.25], [0, 0.1, 201, 1.45], [0, 1.3, 201.5, 1.35], [2, 0.3, 176, 1.1], [1, 0.9, 186, 1], [3, 0.2, 153, 1.2],
    [0, -0.95, 130.5, 0.9], [0, 0.9, 131, 1.05], [0, 0.35, 135, 0.8], [1, -0.9, 142, 1.1], [1, 0.95, 131.5, 1.3], [3, 0.7, 133, 1.2], [3, -0.5, 154.5, 1], [2, -0.6, 143, 1.4], [2, 0.8, 108, 1.3], [1, -0.2, 165, 0.8], [3, 0.9, 166, 0.9], [1, 0.3, 105.5, 1],
  ];
  const segs = d.full ? 14 : 6;
  for (const [side, t, y, r] of list) {
    const z = spread(y) + 0.7;
    const ring = (i: number): Vec3 => turned([t * spread(y) + r * Math.cos((i / segs) * Math.PI * 2), y + r * Math.sin((i / segs) * Math.PI * 2), z], side);
    const middle = turned([t * spread(y), y, z + r * 0.28], side);
    const back = turned([t * spread(y), y, z - 0.3], side);
    for (let i = 0; i < segs; i++) {
      d.out.tri("white", middle, ring(i), ring(i + 1));
      d.out.tri("white", back, ring(i + 1), ring(i), 0.72);
    }
    bar(d, turned([t * spread(y), y, spread(y) - 0.4], side), back, 0.3);
  }
}

/** The cabinets and small aerials crowded on the shaft. */
function equipment(d: Draw): void {
  if (!d.full) return;
  // [height, how many to a face, size]
  const rows: readonly (readonly [number, number, number])[] = [[132, 4, 1.3], [136.5, 3, 1], [146, 3, 0.9], [156, 2, 0.8], [166.5, 2, 0.7], [178.5, 2, 0.7], [232, 4, 1], [235.5, 4, 1.1], [238.6, 3, 0.9]];
  for (const [y, count, size] of rows)
    for (let side = 0; side < 4; side++) {
      const z = spread(y) + 0.45;
      for (let i = 0; i < count; i++) {
        const x = (-1 + (2 * (i + 0.5)) / count) * (z + (y > 200 ? 0.5 : 0));
        const o = turned([x - size * 0.45, y, z - size * 0.3], side);
        d.out.block("white", o, sub(turned([x + size * 0.45, y, z - size * 0.3], side), o), [0, size * 1.25, 0], sub(turned([x - size * 0.45, y, z + size * 0.4], side), o), 0.9);
        bar(d, turned([x, y + size * 0.6, z - 1], side), turned([x, y + size * 0.6, z - 0.3], side), 0.16);
      }
    }
}

/** The five-storey building between the legs. */
function footTown(d: Draw): void {
  const { out, full } = d;
  out.box("stoneBrown", [-27, 0, -22], [27, 19, 22]);
  for (let side = 0; side < 4; side++) {
    const [wide, deep] = side % 2 ? [22, 27] : [27, 22];
    const p = (x: number, y: number): Vec3 => turned([x, y, deep + 0.05], side);
    for (const y of [1.2, 5.4, 9.2, 13]) {
      const n = Math.round((wide * 2) / (full ? 3 : 9));
      for (let i = 0; i < n; i++) {
        const x = -wide + ((i + 0.2) * wide * 2) / n;
        out.quad("glassSmoke", p(x, y), p(x + (wide * 1.2) / n, y), p(x + (wide * 1.2) / n, y + 2.2), p(x, y + 2.2));
      }
    }
    out.quad("cladding", p(-wide, 17.6), p(wide, 17.6), p(wide, 18.2), p(-wide, 18.2), 0.9);
    out.stick("cladding", turned([-wide, 19.6, deep - 0.2], side), turned([wide, 19.6, deep - 0.2], side), 0.3);
  }
  const plant: readonly (readonly [number, number, number, number, number])[] = [[-20, -14, 8, 6, 3], [6, -16, 10, 7, 2.2], [14, 6, 8, 9, 3.4], [-22, 4, 7, 10, 1.8], [-6, 12, 9, 6, 2.6]];
  for (const [x, z, w, depth, high] of plant) {
    out.box("cladding", [x, 19, z], [x + w, 19 + high, z + depth]);
    if (full) for (let k = 0; k < 4; k++) out.box("aluminium", [x + 0.5 + k * (w / 4), 19 + high, z + 0.8], [x + 0.5 + k * (w / 4) + w / 6, 19 + high + 0.9, z + depth - 0.8]);
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const d: Draw = { out, full: detail === "full" };
  footTown(d);
  legs(d);
  arches(d);
  posts(d, 37, 241);
  // the deep band that ties the legs together over the arches
  if (d.full) {
    panel(d, 37, 44, 6, 0.42);
    panel(d, 44, 51, 6, 0.42);
    for (const [h0, h1] of [[51, 64.5], [64.5, 76], [76, 87.5], [87.5, 97]] as const) panel(d, h0, h1, 2, 0.46, true);
    panel(d, 97, 105, 2, 0.4, true);
    panel(d, 105, 111.5, 4, 0.34);
    panel(d, 111.5, 118, 4, 0.34);
    for (const [h0, h1] of [[129.5, 141], [141, 153], [153, 164], [164, 176], [176, 186]] as const) panel(d, h0, h1, 1, 0.34, true);
    for (const [h0, h1] of [[186, 193.5], [193.5, 201], [201, 208.5], [208.5, 216], [216, 221.4]] as const) panel(d, h0, h1, 1, 0.28);
    panel(d, 227.6, 234, 1, 0.26);
    panel(d, 234, 240.4, 1, 0.26);
  } else {
    panel(d, 37, 51, 3, 0.8);
    for (const [h0, h1] of [[51, 76], [76, 97], [97, 118]] as const) panel(d, h0, h1, 2, 0.75);
    for (const [h0, h1] of [[129.5, 153], [153, 176], [176, 201], [201, 221.4], [227.6, 240.4]] as const) panel(d, h0, h1, 1, 0.6);
  }
  for (const h of d.full ? [44, 51, 64.5, 76, 87.5, 97, 105, 141, 153, 164, 176, 186, 201] : [51, 87.5, 153, 201]) walkway(d, h);
  core(d);
  mainDeck(d);
  topDeck(d);
  drums(d);
  antenna(d);
  dishes(d);
  equipment(d);
  return out.done();
}

export const tokyoTower: Landmark = {
  id: "tokyo-tower",
  name: { en: "Tokyo Tower", ja: "東京タワー" },
  place: { en: "Shiba Park, Minato, Tokyo, Japan", ja: "日本・東京都港区芝公園" },
  year: 1958,
  height: HEIGHT,
  heightSource: { en: "Tokyo Tower's operator: 333 m", ja: "東京タワーの公式サイト：333m" },
  at: { lon: 139.7455, lat: 35.6586 },
  turn: 304,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from a photograph by Laitr Keiows (CC BY-SA 3.0), Wikimedia Commons; the 88 m between the feet from Japanese Wikipedia",
      ja: "Laitr Keiowsの写真（CC BY-SA 3.0、ウィキメディア・コモンズ）をなぞって作成。脚の間隔88mはウィキペディア日本語版によります",
    },
    basedOn: {
      en: "The outline, the floors of the lattice, the decks, the antenna drums, the dishes and the bands of paint, measured on the photograph",
      ja: "輪郭、骨組みの段、展望台、アンテナの円筒、パラボラアンテナ、塗り分けの帯を写真の上で測りました",
    },
  },
  tags: ["tower", "lattice", "tokyo"],
  status: "real",
  setting: { surroundings: "city", light: "lattice", lamp: "#ff6410" },
  build,
};
