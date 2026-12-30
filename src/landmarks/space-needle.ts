// Space Needle: three pairs of sweeping steel legs close around the lift shaft, then fork under the fluted bowl.
// The legs, the hexagonal Skyline level and the open sunshade around the saucer are traced from photographs (NOTICE.md).
import type { MaterialName } from "../materials.ts";
import { Builder, extensions, type Mesh } from "../mesh.ts";
import { striped } from "../parts/facade.ts";
import type { Detail, Landmark } from "../types.ts";
import { add, scale, sub, type Vec3 } from "../vec.ts";

const TURN = 2 * Math.PI;
const between = (p: Vec3, q: Vec3, t: number): Vec3 => add(p, scale(sub(q, p), t));
const at = (a: number, r: number, y: number, side = 0): Vec3 => [
  r * Math.sin(a) + side * Math.cos(a), y, r * Math.cos(a) - side * Math.sin(a),
];

// Height, radius of the pair, half the distance between beam centres.
type Station = readonly [number, number, number];
const LEGS: readonly Station[] = [
  [0, 15.5, 3], [10, 14.4, 2.8], [30, 12.6, 2.5], [50, 10.6, 2.2],
  [70, 8.7, 1.85], [86, 7.1, 1.66], [100, 5.8, 1.65], [107, 5.2, 1.65],
  [115, 5.2, 1.65], [125, 5.8, 1.75], [135, 7, 2.1], [145, 8.8, 3], [150, 9.8, 3.6],
];

// A horizontal tangent at either end of a constant stretch keeps the waist from overshooting.
function station(y: number): Station {
  let i = 0;
  while (LEGS[i + 1]![0] < y) i++;
  const lo = LEGS[i]!, hi = LEGS[i + 1]!;
  const span = hi[0] - lo[0], t = (y - lo[0]) / span;
  const value = (k: 1 | 2): number => {
    const slope = (j: number): number => {
      const a = LEGS[j]!, b = LEGS[j + 1]!;
      return (b[k] - a[k]) / (b[0] - a[0]);
    };
    const tangent = (j: number): number => {
      if (j === 0) return slope(0);
      if (j === LEGS.length - 1) return slope(j - 1);
      const left = slope(j - 1), right = slope(j);
      return left * right > 0 ? (2 * left * right) / (left + right) : 0;
    };
    return lo[k] + (hi[k] - lo[k]) * t * t * (3 - 2 * t)
      + span * t * (1 - t) * ((1 - t) * tangent(i) - t * tangent(i + 1));
  };
  return [y, value(1), value(2)];
}

function web(out: Builder, a: number, rows: readonly Station[]): void {
  // The slot narrows to a point below the waist and opens on an ellipse above it.
  const plate = rows.filter(([y]) => y >= 79 && y <= 127);
  for (const sign of [-1, 1]) {
    const sections = plate.map(([y, r, s]) => {
      const gap = s - 0.85;
      const opening = y < 86 ? 1 - ((y - 79) / 7) ** 2
        : y > 123 ? Math.sqrt(1 - ((127 - y) / 4) ** 2) : 0;
      const x = sign * gap * opening, edge = sign * (gap + 0.06);
      return [at(a, r - 0.88, y, x), at(a, r + 0.88, y, x),
        at(a, r + 0.88, y, edge), at(a, r - 0.88, y, edge)] as const;
    });
    for (let j = 0; j < 3; j++) {
      const face = sections.map(row => [row[j]!, row[j + 1]!]);
      const draw = (part: Vec3[][]): void => out.skin("ivory", part, { closed: false, flip: sign < 0 });
      if (j === 0) {
        draw(face.filter((_, i) => plate[i]![0] <= 86));
        draw(face.filter((_, i) => plate[i]![0] >= 123));
      } else draw(face);
    }
  }
}

function legs(out: Builder, full: boolean): void {
  const heights = full ? Array.from({ length: 151 }, (_, y) => y)
    : [0, 10, 30, 50, 70, 79, 83, 86, 100, 107, 115, 123, 124, 125, 127, 135, 145, 150];
  // Sample the nearly horizontal tangent at the bottom of the upper fork.
  if (full) heights.splice(124, 0, 123.04, 123.16, 123.36, 123.64);
  const rows = heights.map(station);
  const section = full
    ? [[-0.74, 0.95], [0.74, 0.95], [0.85, 0.84], [0.85, -0.84],
      [0.74, -0.95], [-0.74, -0.95], [-0.85, -0.84], [-0.85, 0.84]] as const
    : [[-0.85, 0.95], [0.85, 0.95], [0.85, -0.95], [-0.85, -0.95]] as const;
  for (let k = 0; k < 3; k++) {
    const a = k * TURN / 3;
    for (const sign of [-1, 1]) {
      const contours = rows.map(([y, r, s]) => section.map(([x, z]) => at(a, r + z, y, sign * s + x)));
      for (let j = 0; j < section.length; j++) {
        const next = (j + 1) % section.length;
        out.skin("ivory", contours.map(row => [row[j]!, row[next]!]), { closed: false });
        for (const end of [0, rows.length - 1]) {
          const [y, r, s] = rows[end]!;
          const ring = contours[end]!;
          out.tri("ivory", at(a, r, y, sign * s), ring[end ? j : next]!, ring[end ? next : j]!);
        }
      }
      if (full) {
        for (let y = 12; y <= 140; y += 8) {
          const [, r, s] = station(y);
          const x = sign * s;
          out.stick("ivory", at(a, r + 0.94, y, x - 0.7), at(a, r + 0.94, y, x + 0.7), 0.12, 0.45, undefined, 0.96);
          for (const edge of [-0.56, 0.56])
            for (const dy of [-0.13, 0.13])
              out.stick("steelWarm", at(a, r + 0.95, y + dy, x + edge), at(a, r + 1.04, y + dy, x + edge), 0.065);
        }
      }
    }
    web(out, a, rows);
    for (let y = 12; y <= 80; y += 8) {
      const [, r, s] = station(y);
      out.stick("ivory", at(a, r, y, -s), at(a, r, y, s), 1.02, 1.24);
    }
    for (let y = 30; y <= 120; y += 30) {
      const [, r, s] = station(y);
      for (const sign of [-1, 1]) out.stick("blackMetal", at(a, 3, y), at(a, r, y, sign * s), 0.32, 0.52);
    }
  }
}

function shaft(out: Builder, full: boolean): void {
  const pitch = full ? 2.5 : 15;
  for (let k = 0; k < 3; k++) {
    const a = k * TURN / 3, b = (k + 1) * TURN / 3, face = (a + b) / 2;
    out.stick("blackMetal", at(a, 3, 0), at(a, 3, 150), 0.52, 0.55, at(a, 1, 0));
    out.stick("ivory", at(a, 3.31, 0), at(a, 3.31, 146.5), 0.19, 0.13, at(a, 1, 0));
    for (let y = 0; y < 150; y += pitch) {
      out.stick("blackMetal", at(a, 3, y + 0.2), at(b, 3, y + 0.2), 0.24, full ? 0.2 : 0.4);
      if (!full) continue;
      const reverse = (y / pitch) % 2 === 1;
      out.stick("blackMetal", at(reverse ? b : a, 3, y + 0.2), at(reverse ? a : b, 3, y + pitch), 0.16);
      for (const sign of [-1, 1]) {
        const x = sign * 1.12;
        out.stick("blackMetal", at(face, 1.5, y + 0.2, x), at(face, 2.06, y + 0.2, x), 0.14);
        out.stick("blackMetal", at(face, 1.5, y + 1.45, sign * 0.48), at(face, 1.5, y + 1.45, sign * 2.6), 0.09);
      }
    }
    if (full) {
      for (const sign of [-1, 1]) {
        for (const [r, x, size] of [[1.5, 0.48, 0.16], [2.06, 1.12, 0.11], [1.56, 2.25, 0.1]] as const)
          out.stick("blackMetal", at(face, r, 0, sign * x), at(face, r, 150, sign * x), size, size, at(face, 1, 0));
        out.rib("louvre", at(a, 3.25, 0, sign * 0.18), at(a, 3.25, 146.5, sign * 0.18), 0.07, 0.07, at(a, 1, 0));
      }
    }
  }

  const a = TURN / 6;
  const band = (base: number, height: number): void =>
    out.block("anston", at(a, 1.84, base, -1.34), at(a, 0, 0, 2.68), [0, height, 0], at(a, 2.36, 0));
  if (!full) out.stick("blackMetal", at(a, 1.65, 55, -2.6), at(a, 1.65, 55, 2.6), 0.62, 0.48);
  out.block("blackMetal", at(a, 1.85, 54.85, -1.18), at(a, 0, 0, 2.36), [0, 0.3, 0], at(a, 2.1, 0));
  for (const base of [51.75, 55.15]) {
    band(base, 0.6);
    band(base + 2.6, 0.5);
    const y = base + 0.6;
    const corners = [at(a, 4.13, y, -1.28), at(a, 4.13, y, 1.28), at(a, 1.9, y, 1.28), at(a, 1.9, y, -1.28)];
    corners.forEach((p, i) => {
      const q = corners[(i + 1) % 4]!;
      out.pane(full ? "glassDusk" : "farSlate", p, sub(q, p), [0, 2, 0], 0.78);
      if (!full) return;
      for (const t of [0, 0.5]) {
        const c = between(p, q, t);
        out.stick("anston", c, [c[0], y + 2, c[2]], 0.085);
      }
    });
  }
}

function cap(out: Builder, material: MaterialName, r: number, y: number, n: number, top: boolean): void {
  for (let i = 0; i < n; i++) {
    const p = at(TURN * i / n, r, y), q = at(TURN * (i + 1) / n, r, y);
    out.tri(material, [0, y, 0], top ? p : q, top ? q : p);
  }
}

function platform(out: Builder, full: boolean): void {
  const n = full ? 72 : 18;
  out.turned("white", [[7.4, 61], [8.7, 61], [8.7, 62.45], [7.4, 62.45], [7.4, 61]], 0, 0, n);
  for (let i = 0; i < (full ? 6 : 3); i++) {
    const a = i * TURN / (full ? 6 : 3);
    const leg = !full || i % 2 === 0;
    const [, r, s] = station(61.75);
    out.stick("white", at(a, 1.5, 61.75), at(a, leg ? r : 8.45, 61.75), 1.25, 1.32);
    if (leg) out.stick("white", at(a, r, 61.75, -s), at(a, r, 61.75, s), 1.1, 1.32);
  }
  for (let i = 0; i < n; i++) {
    const a = i * TURN / n, b = (i + 1) * TURN / n;
    if (full) {
      out.stick("steel", at(a, 8.6, 62.4), at(a, 8.6, 63.94), 0.075);
      for (const y of [62.94, 63.44, 63.94]) out.stick("white", at(a, 8.6, y), at(b, 8.6, y), 0.085);
    } else if (i % 3 === 0) out.stick("white", at(a, 8.6, 62.4), at(a, 8.6, 63.92), 0.16);
  }
  if (!full) out.turned("white", [[8.6, 63.8], [8.6, 64]], 0, 0, n);
}

function glassRing(out: Builder, full: boolean, n: number, r: number, bottom: number, top: number,
  frame: MaterialName, width: number, lean = 0, entrance = false): void {
  for (let i = 0; i < n; i++) {
    const a = TURN * i / n, b = TURN * (i + 1) / n;
    const p = at(a, r, bottom), q = at(b, r, bottom);
    const u = at(a, r + lean, top), v = at(b, r + lean, top);
    if (!full) {
      striped(out, [p, q, v, u], { glass: "farSlate", line: "farSlateLine", share: 0.11 }, 1, 0, 0.68);
      continue;
    }
    const shade = 0.84 + 0.08 * Math.sin(i * 13.7);
    const normal = at(a, 1, 0);
    out.rib(frame, p, u, width, width * 0.88, normal);
    if (entrance && (i < 2 || i >= n - 2)) {
      const left = at(a, r, 3.25), right = at(b, r, 3.25);
      out.pane("glassDusk", p, sub(q, p), sub(left, p), 1.13);
      out.pane("glassDusk", left, sub(right, left), sub(u, left), shade);
      out.stick(frame, left, right, 0.22, 0.15);
      const handle = between(p, q, i % 2 ? 0.13 : 0.87);
      out.stick("stainless", [handle[0], 1, handle[2]], [handle[0], 1.95, handle[2]], 0.085);
    } else {
      const sill = sub(q, p);
      out.pane("glassDusk", p, sill, sub(u, p), shade);
      // A flared bay is a trapezoid. Close the widening beside the rectangular pane.
      if (lean > 0) {
        const group = out.group("glassDusk");
        const extra = extensions.get(group) ?? [];
        extra.push({ first: group.indices.length, centre: between(q, u, 0.5), rise: top - bottom });
        extensions.set(group, extra);
        out.tri("glassDusk", q, v, add(u, sill), shade);
      }
    }
  }
}

function pavilion(out: Builder, full: boolean): void {
  for (const [radius, base] of [[18.5, 0], [13.5, 4.5]] as const) {
    const n = full ? 96 : 18;
    const r = radius - 0.1, top = base + 4.5;
    glassRing(out, full, n, r, base, top - 0.22, "ivory", 0.1, 0, base === 0);
    out.turned("ivory", [[r, top - 0.22], [radius, top - 0.22], [radius, top]], 0, 0, n);
    if (base === 0) out.turned("steel", [[radius, top], [13.4, top]], 0, 0, n);
    else cap(out, "steel", radius, top, n, true);
    if (!full) continue;
    out.turned("blackMetal", [[r + 0.03, base], [r + 0.03, base + 0.12], [r, base + 0.12]], 0, 0, n);
    for (let i = 0; i < n; i++) {
      const a = TURN * i / n, b = TURN * (i + 1) / n;
      out.stick("steel", at(a, r, base + 3.84), at(b, r, base + 3.84), 0.08, 0.07);
      if (i % 3 === 0) out.stick("steel", at(a, r - 0.33, base), at(a, r - 0.33, top), 0.28, 0.36, at(a, 1, 0));
    }
  }
}

// Radius and height of the flared underside of the 100-foot level, from the legs out to its lip.
const FLARE = [[6, 30.5], [8.6, 30.8], [10.8, 31.6], [12.4, 32.6], [13.5, 33.7], [14.1, 34.6]] as const;

function skyline(out: Builder, full: boolean): void {
  cap(out, "steelWarm", 6, 30.5, 6, false);
  cap(out, "white", 15, 36.6, 6, true);
  for (let i = 0; i < 6; i++) {
    const a = TURN * i / 6, b = TURN * (i + 1) / 6;
    const out6 = at((a + b) / 2, 1, 0);
    const side = (r: number, y: number, t: number): Vec3 => between(at(a, r, y), at(b, r, y), t);
    const band = (r0: number, y0: number, r1: number, y1: number, shade = 1): void =>
      out.quad("ivory", at(a, r0, y0), at(b, r0, y0), at(b, r1, y1), at(a, r1, y1), shade);
    for (let k = 1; k < FLARE.length; k++) band(FLARE[k - 1]![0], FLARE[k - 1]![1], FLARE[k]![0], FLARE[k]![1], 0.92);
    band(14.1, 34.6, 14.1, 35.05);
    band(14.1, 35.05, 14.2, 35.05);
    band(14.6, 36.05, 15, 36.2);
    band(15, 36.2, 15, 36.6);
    const p = at(a, 14.2, 35.05), q = at(b, 14.2, 35.05);
    if (!full) {
      striped(out, [p, q, at(b, 14.6, 36.05), at(a, 14.6, 36.05)], { glass: "farSlate", line: "farSlateLine", share: 0.1 }, 1, 0, 0.64);
    } else {
      for (let j = 0; j < 10; j++) {
        const u = side(14.2, 35.05, j / 10), v = side(14.2, 35.05, (j + 1) / 10);
        const lean = sub(side(14.6, 36.05, j / 10), u);
        out.pane("glassDusk", u, sub(v, u), lean, 0.82 + 0.04 * (j % 3));
        out.rib("ivory", u, side(14.6, 36.05, j / 10), 0.09, 0.1, out6);
      }
    }
    const joists = full ? 6 : 3;
    for (let j = 0; j < joists; j++) {
      const s = (j + 0.5) / joists;
      for (let k = full ? 1 : 3; k < FLARE.length; k += full ? 1 : 2) {
        const [r0, y0] = FLARE[full ? k - 1 : k - 2]!, [r1, y1] = FLARE[k]!;
        // painted as pale as the legs, and lit from below only by the ground
        out.stick("ivory", side(r0, y0 - 0.4, s), side(r1, y1 - 0.4, s), full ? 0.42 : 0.6, 0.9, undefined, 1.25);
      }
    }
    const [, r, s] = station(27.6);
    const angle = i % 2 === 0 ? a : b;
    out.stick("ivory", at(angle, r, 27.6, i % 2 === 0 ? s : -s), side(10.8, 31.4, 0.5), 0.76, 0.96);
  }
}

// The fins end in free tips. Only the recessed cone behind them carries the glass.
const FIN = [
  [9, 146.5], [10, 146.71], [11, 146.97], [12, 147.29], [13, 147.68],
  [14, 148.15], [15, 148.72], [16, 149.45], [16.5, 149.89], [17, 150.4],
] as const;

function bowl(out: Builder, full: boolean): void {
  const n = full ? 144 : 24;
  cap(out, "blackMetal", 8.4, 146.5, n, false);
  out.turned("ivory", [[8.4, 146.5], [8.4, 146.32], [9.15, 146.32], [9.15, 147.72]], 0, 0, n);
  out.turned("blackMetal", [[9.15, 147.72], [12, 148.56], [14.6, 149.76], [13, 152.2]], 0, 0, n);
  const ribs = full ? 48 : 24;
  const rows = full ? FIN : [FIN[0], FIN[5], FIN[9]];
  for (let i = 0; i < ribs; i++) {
    const a = TURN * i / ribs;
    const w = full ? 0.175 : 0.29;
    const sections = rows.map(([r, y]) => [
      at(a, r, y, -w), at(a, r, y, w), at(a, r, y + 1.4, w), at(a, r, y + 1.4, -w),
    ] as const);
    for (let j = 0; j < 4; j++) {
      out.skin("ivory", sections.map(p => [p[j]!, p[(j + 1) % 4]!]), { closed: false });
    }
    const first = sections[0]!, last = sections[sections.length - 1]!;
    out.quad("ivory", first[3], first[2], first[1], first[0]);
    out.quad("ivory", last[0], last[1], last[2], last[3]);
    if (full && i % 4 === 0)
      out.stick("blackMetal", at(a, 1.5, 146.4), at(a, 8.48, 146.4), 0.32, 0.38);
  }
}

function halo(out: Builder, full: boolean): void {
  const n = full ? 144 : 24;
  glassRing(out, full, n, 13, 152.2, 155.6, "ivory", 0.075, 3);
  out.turned("steelWarm", [[16, 155.6], [16.3, 155.6], [16.3, 156.25], [14.9, 156.52]], 0, 0, n);
  out.turned("white", [[14.9, 156.52], [13.64, 157.82], [14.7, 157.82], [14.7, 158.1], [13.64, 158.1]], 0, 0, n);
  out.turned("white", [[21.15, 157], [21.5, 157], [21.5, 157.5], [21.1, 157.5]], 0, 0, n);
  out.turned("blackMetal", [[21.1, 157.5], [21.1, 156.82], [21.3, 156.82], [21.3, 157], [21.15, 157]], 0, 0, n);
  const spokes = full ? 72 : 24;
  const height = (r: number): number => 156 + (r - 16.2) * 0.25;
  for (let i = 0; i < spokes; i++) {
    const a = TURN * i / spokes;
    out.stick("ivory", at(a, 16.2, height(16.2)), at(a, 21.28, height(21.28)), full ? 0.16 : 0.24, 0.21);
  }
  if (!full) return;
  for (const r of [17.05, 18.05, 19.05, 20.05]) {
    const y = height(r);
    out.turned("steelShade", [[r, y - 0.04], [r + 0.07, y - 0.04], [r + 0.07, y + 0.04],
      [r, y + 0.04], [r, y - 0.04]], 0, 0, n);
  }
}

function observationDeck(out: Builder, full: boolean): void {
  const n = full ? 120 : 24;
  glassRing(out, full, full ? 60 : n, 13.7, 158.1, 160.64, "steel", 0.135, 0.53);
  const posts = full ? 48 : 12;
  for (let i = 0; i < posts; i++) {
    const a = TURN * i / posts, b = TURN * (i + 1) / posts;
    out.stick("ivory", at(a, 14.6, 158), at(a, 16.2, 160.8), full ? 0.065 : 0.11);
    out.stick("ivory", at(a, 16.2, 160.8), at(b, 16.2, 160.8), full ? 0.06 : 0.1);
  }
  out.turned("ivory", [[14.18, 160.64], [14.5, 160.64], [14.5, 160.8], [9, 163.6], [5.8, 163.6]], 0, 0, n);
  const cup = full
    ? [[5.8, 163.6], [5.81, 164.1], [5.86, 164.6], [5.96, 165.1], [6.12, 165.6],
      [6.34, 166.06], [6.63, 166.48], [6.99, 166.88], [7.2, 167.08]] as const
    : [[5.8, 163.6], [5.96, 165.1], [6.34, 166.06], [7.2, 167.08]] as const;
  out.skin("ivory", cup.map(([r, y]) => Array.from({ length: n }, (_, i) => at(i * TURN / n, r, y))));
  out.turned("ivory", [[7.2, 167.08], [7.2, 167.4], [5.2, 167.4]], 0, 0, n);
  out.turned("blackMetal", [[5.2, 167.4], [5.2, 169.8]], 0, 0, n);
  cap(out, "roof", 5.2, 169.8, n, true);
  if (!full) return;
  for (let i = 0; i < 24; i++) {
    const a = TURN * i / 24, b = TURN * (i + 1) / 24;
    out.rib("steelShade", at(a, 5.18, 167.4), at(a, 5.18, 169.8), 0.07, 0.085, at(a, 1, 0));
    out.stick("ivory", at(a, 4.95, 169.8), at(a, 4.95, 170.63), 0.054);
    for (const y of [170.22, 170.63]) out.stick("ivory", at(a, 4.95, y), at(b, 4.95, y), 0.05);
  }
}

function needle(out: Builder, full: boolean): void {
  const n = full ? 48 : 12;
  const chord = (a: number, t: number): Vec3 => at(a, 1.2 - t, 169.8 + 8.2 * t);
  for (let i = 0; i < 3; i++) {
    const a = TURN * i / 3, b = TURN * (i + 1) / 3;
    out.stick("ivory", chord(a, 0), chord(a, 1), 0.15);
    if (!full) continue;
    for (let j = 0; j < 5; j++) {
      const t = j / 5;
      out.stick("anston", chord(a, t), chord(b, t), 0.075);
      out.stick("anston", chord(a, t), chord(b, (j + 1) / 5), 0.052);
    }
  }
  cap(out, "anston", 0.34, 177.87, n, false);
  out.turned("anston", [[0.34, 177.87], [0.34, 178.2], [0.22, 178.2]], 0, 0, n);
  out.turned("ivory", [[0.22, 178.2], [0.14, 183.53]], 0, 0, n);
  out.turned("red", [[0.14, 183.53], [0.23, 183.6], [0.23, 184.06], [0.125, 184.14]], 0, 0, n);
  out.turned("ivory", [[0.125, 184.14], [0.12, 184.4]], 0, 0, n);
  cap(out, "ivory", 0.12, 184.4, n, true);
  if (full) out.turned("anston", [[0.16, 181.4], [0.39, 181.4], [0.39, 181.69], [0.16, 181.69]], 0, 0, n);
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  legs(out, full);
  shaft(out, full);
  pavilion(out, full);
  skyline(out, full);
  platform(out, full);
  bowl(out, full);
  halo(out, full);
  observationDeck(out, full);
  needle(out, full);
  return out.done();
}

export const spaceNeedle: Landmark = {
  id: "space-needle",
  name: { en: "Space Needle", ja: "スペースニードル" },
  place: { en: "Seattle, United States", ja: "アメリカ・シアトル" },
  year: 1962,
  height: 184.4,
  heights: { architectural: 184.4, floor: 158 },
  heightSource: {
    en: "English Wikipedia: 605 ft (184.4 m) to the tip, observation deck at 520 ft (158 m)",
    ja: "ウィキペディア英語版：先端まで605フィート（184.4m）、展望台は520フィート（158m）",
  },
  at: { lon: -122.3493, lat: 47.6205 },
  turn: 0,
  shape: {
    licence: { en: "Made for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Jordon Kalilich (public domain), SEAotter206 (CC BY 4.0) and Dietmar Rabich (CC BY-SA 4.0), Wikimedia Commons; levels and leg positions from OpenStreetMap contributors; no image is included",
      ja: "Jordon Kalilich（パブリックドメイン）、SEAotter206（CC BY 4.0）、Dietmar Rabich（CC BY-SA 4.0）の写真（ウィキメディア・コモンズ）をなぞって作成。各階の高さと脚の位置は、OpenStreetMapの協力者のデータによります。画像は含まれません",
    },
    basedOn: {
      en: "The legs, the core, the lower level and the saucer from photographs, scaled to the published heights and the mapped levels",
      ja: "脚、中心の支柱、下の階、円盤部は写真から取り、公表されている高さと、地図データにある各階の高さに合わせています",
    },
  },
  tags: ["tower", "steel", "observation"],
  status: "real",
  setting: { surroundings: "garden", light: "crown", lamp: "#fff0d2", from: 0 },
  build,
};
