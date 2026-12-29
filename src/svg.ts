// The same triangles as the mesh, drawn flat from any side as SVG: an orthographic drawing to scale, the far faces first. Pure.
import { type MaterialName, MATERIALS } from "./materials.ts";
import type { Mesh } from "./mesh.ts";
import { cross, dot, unit, type Vec3 } from "./vec.ts";

export type ViewName = "front" | "three-quarter" | "left" | "right" | "back";

/** A direction to look from: `az` degrees round the upright axis from the front (towards the thing's left as we face it: positive is from our right), `el` degrees above the level. */
export interface Angle {
  az: number;
  el?: number;
}

export const VIEWS: Record<ViewName, Angle> = { front: { az: 0 }, "three-quarter": { az: 35 }, right: { az: 90 }, back: { az: 180 }, left: { az: -90 } };

export interface Drawing {
  /** A `<g>` of filled paths, or a whole `<svg>` from `svgOf`. */
  svg: string;
  /** The size of what is drawn, in pixels. */
  width: number;
  height: number;
  /** Where the drawing reaches to the left and right of the point it was placed on. */
  left: number;
  right: number;
}

export interface Placing {
  /** Where the middle of the thing's plan stands, in pixels. */
  x: number;
  /** The pixel row of the ground. */
  y: number;
  /** Pixels for a metre. */
  unit: number;
  view?: ViewName | Angle;
}

/** Faces are sorted by their middles, which misleads for a wide one: none is drawn longer than this many metres on a side. */
const PIECE = 1.2;
/** Nor shorter than this many pixels as drawn. */
const SHOWN = 8;
/** Struts of one colour: their order among themselves hardly shows, so they are cut into far longer lengths and the drawing stays small. */
const STRUTS: ReadonlySet<MaterialName> = new Set(["ironLow", "iron", "ironHigh", "rail"]);

const SUN: Vec3 = unit([-0.55, 0.62, 0.56]);
const channels = (hex: string): [number, number, number] => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
const n1 = (v: number): string => String(Math.round(v * 10) / 10);

interface Face {
  depth: number;
  fill: string;
  d: string;
}

/** A corner on the page, its depth, and where it is in the model. */
type Corner = [number, number, number, number, number, number];

/** A face, halved across its longest side until none is longer than the limit. */
function cut(faces: Face[], fill: string, a: Corner, b: Corner, c: Corner, limit: number, turns = 0): void {
  const long = (p: Corner, q: Corner): number => (p[3] - q[3]) ** 2 + (p[4] - q[4]) ** 2 + (p[5] - q[5]) ** 2;
  const sides = [long(a, b), long(b, c), long(c, a)];
  const longest = Math.max(...sides);
  if (longest > limit * limit && turns < 12) {
    const [p, q, r] = sides[0] === longest ? [a, b, c] : sides[1] === longest ? [b, c, a] : [c, a, b];
    const half = p.map((v, i) => (v + q[i]!) / 2) as Corner;
    cut(faces, fill, p, half, r, limit, turns + 1);
    cut(faces, fill, half, q, r, limit, turns + 1);
    return;
  }
  faces.push({ depth: (a[2] + b[2] + c[2]) / 3, fill, d: `M${n1(a[0])} ${n1(a[1])}L${n1(b[0])} ${n1(b[1])} ${n1(c[0])} ${n1(c[1])}Z` });
}

/** What lies flat on a face, lettering, glazing and doors, would sink into it when sorted by middles: it is sorted as if this many metres nearer. */
const INLAID: Partial<Record<MaterialName, number>> = { letter: 0.5, glass: 0.55, glassLit: 0.55, frame: 0.6, door: 0.55, opening: 0.4, tile: 0.35 };

/** A mesh drawn at a place and a scale. */
export function drawMesh(mesh: Mesh, placing: Placing): Drawing {
  const view = typeof placing.view === "object" ? placing.view : VIEWS[placing.view ?? "front"];
  const az = (view.az * Math.PI) / 180;
  const el = ((view.el ?? 0) * Math.PI) / 180;
  const toward: Vec3 = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
  const right: Vec3 = [Math.cos(az), 0, -Math.sin(az)];
  const up = cross(toward, right);
  // the sun stays over the viewer's left shoulder
  const sun: Vec3 = [SUN[0] * right[0] + SUN[2] * Math.sin(az), SUN[1], SUN[0] * right[2] + SUN[2] * Math.cos(az)];
  const faces: Face[] = [];
  // drawn small, a slip in the order is too small to see, and every cut costs bytes
  const piece = Math.max(PIECE, SHOWN / placing.unit);
  let [minX, maxX, minY, maxY] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const group of mesh.groups) {
    const base = channels(MATERIALS[group.material].color);
    const count = group.positions.length / 3;
    const screen = new Float64Array(count * 2);
    const depth = new Float64Array(count);
    for (let i = 0; i < count; i++) {
      const p: Vec3 = [group.positions[i * 3]!, group.positions[i * 3 + 1]!, group.positions[i * 3 + 2]!];
      const x = placing.x + dot(p, right) * placing.unit;
      const y = placing.y - dot(p, up) * placing.unit;
      screen[i * 2] = x;
      screen[i * 2 + 1] = y;
      depth[i] = dot(p, toward) + (INLAID[group.material] ?? 0);
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    for (let t = 0; t < group.indices.length; t += 3) {
      const [a, b, c] = [group.indices[t]!, group.indices[t + 1]!, group.indices[t + 2]!];
      // wound the wrong way on the page: it faces away
      const area = (screen[b * 2]! - screen[a * 2]!) * (screen[c * 2 + 1]! - screen[a * 2 + 1]!) - (screen[c * 2]! - screen[a * 2]!) * (screen[b * 2 + 1]! - screen[a * 2 + 1]!);
      if (area >= -0.004) continue;
      const normal = unit([0, 1, 2].map((k) => group.normals[a * 3 + k]! + group.normals[b * 3 + k]! + group.normals[c * 3 + k]!) as Vec3);
      const lit = (0.55 + 0.62 * Math.max(0, dot(normal, sun)) + 0.07 * normal[1]) * ((group.shades[a]! + group.shades[b]! + group.shades[c]!) / 3);
      const fill = `#${base.map((v) => Math.min(255, Math.round((v * lit) / 5) * 5).toString(16).padStart(2, "0")).join("")}`;
      const corner = (i: number): Corner => [screen[i * 2]!, screen[i * 2 + 1]!, depth[i]!, group.positions[i * 3]!, group.positions[i * 3 + 1]!, group.positions[i * 3 + 2]!];
      const [p, q, r] = [corner(a), corner(b), corner(c)];
      cut(faces, fill, p, q, r, STRUTS.has(group.material) ? piece * 10 : piece);
    }
  }
  faces.sort((a, b) => a.depth - b.depth);
  const paths: string[] = [];
  for (let i = 0; i < faces.length; ) {
    const { fill } = faces[i]!;
    let d = "";
    while (i < faces.length && faces[i]!.fill === fill) d += faces[i++]!.d;
    // a hairline of its own colour closes the seams between neighbouring faces
    paths.push(`<path fill="${fill}" stroke="${fill}" d="${d}"/>`);
  }
  const empty = !faces.length;
  return {
    svg: `<g stroke-width=".25" stroke-linejoin="round">${paths.join("")}</g>`,
    width: empty ? 0 : maxX - minX,
    height: empty ? 0 : maxY - minY,
    left: empty ? 0 : placing.x - minX,
    right: empty ? 0 : maxX - placing.x,
  };
}
