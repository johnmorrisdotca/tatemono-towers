// Rounded, joined forms (the head, the bare arms and hands, the feet) are described as distance fields and skinned by surface nets, so a neck runs into a jaw and a finger
// into a palm with no open edge. Coordinates are the figure's own: x, height above the fort's entrance, z.
import type { Vec3 } from "../vec.ts";

/** How far a point is outside the form, in metres: negative inside. */
export type Field = (x: number, y: number, z: number) => number;

export interface Skin {
  positions: Vec3[];
  normals: Vec3[];
  shades: number[];
  indices: number[];
}

/** Two forms run together over `k` metres. */
export const join = (a: number, b: number, k: number): number => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};

/** `b` cut out of `a`, the edge rounded over `k` metres. */
export const cut = (a: number, b: number, k: number): number => -join(-a, b, k);

export const ball = (x: number, y: number, z: number, cx: number, cy: number, cz: number, r: number): number => Math.hypot(x - cx, y - cy, z - cz) - r;

export function egg(x: number, y: number, z: number, cx: number, cy: number, cz: number, rx: number, ry: number, rz: number): number {
  const [u, v, w] = [(x - cx) / rx, (y - cy) / ry, (z - cz) / rz];
  const a = Math.hypot(u, v, w);
  const b = Math.hypot(u / rx, v / ry, w / rz);
  return b < 1e-9 ? -Math.min(rx, ry, rz) : (a * (a - 1)) / b;
}

/** A point of a rod: x, height, z and how thick it is there. */
export type Knot = readonly [number, number, number, number];

/** A rod through the knots, round at both ends. Farther than `reach` from its box it answers with the box's distance. */
export function rod(knots: readonly Knot[], reach = 0.6): Field {
  const box = [0, 1, 2].map((k) => [Math.min(...knots.map((p) => p[k]! - p[3])), Math.max(...knots.map((p) => p[k]! + p[3]))]);
  return (x, y, z) => {
    // well away from it, the distance to its box will do
    const far = Math.max(box[0]![0]! - x, x - box[0]![1]!, box[1]![0]! - y, y - box[1]![1]!, box[2]![0]! - z, z - box[2]![1]!);
    if (far > reach) return far;
    let best = Infinity;
    for (let i = 0; i + 1 < knots.length; i++) {
      const [ax, ay, az, ar] = knots[i]!;
      const [bx, by, bz, br] = knots[i + 1]!;
      const [dx, dy, dz] = [bx - ax, by - ay, bz - az];
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz || 1)));
      const d = Math.hypot(x - ax - dx * t, y - ay - dy * t, z - az - dz * t) - ar - (br - ar) * t;
      if (d < best) best = d;
    }
    return best;
  };
}

/** A part of the box sampled more finely than the rest, and never thinned. */
export interface Fine {
  min: Vec3;
  max: Vec3;
  cell: number;
}

/** The places sampled along one axis: `cell` apart, and closer inside the fine part. */
function steps(from: number, to: number, cell: number, fine?: readonly [number, number, number]): number[] {
  const marks = [from];
  while (marks[marks.length - 1]! < to) {
    const v = marks[marks.length - 1]!;
    marks.push(v + (fine && v >= fine[0] - fine[2] / 2 && v < fine[1] ? fine[2] : cell));
  }
  return marks;
}

/** Skins a field inside a box, `cell` metres to a step. Hollows are darkened, and `paint` may darken further. */
export function skinField(field: Field, min: Vec3, max: Vec3, cell: number, paint?: (p: Vec3) => number, most?: number, fine?: Fine): Skin {
  const axes = [0, 1, 2].map((k) => steps(min[k]!, max[k]!, cell, fine && [fine.min[k]!, fine.max[k]!, fine.cell]));
  const [nx, ny, nz] = axes.map((axis) => axis.length) as [number, number, number];
  const place = (k: number, i: number): number => {
    const axis = axes[k]!;
    const low = Math.max(0, Math.min(axis.length - 2, Math.floor(i)));
    return axis[low]! + (axis[low + 1]! - axis[low]!) * (i - low);
  };
  const values = new Float32Array(nx * ny * nz);
  const BLOCK = 4;
  const reach = cell * BLOCK * 1.5;
  for (let bk = 0; bk < nz; bk += BLOCK)
    for (let bj = 0; bj < ny; bj += BLOCK)
      for (let bi = 0; bi < nx; bi += BLOCK) {
        const middle = field(place(0, bi + 1.5), place(1, bj + 1.5), place(2, bk + 1.5));
        const skip = Math.abs(middle) > reach;
        for (let k = bk; k < Math.min(nz, bk + BLOCK); k++)
          for (let j = bj; j < Math.min(ny, bj + BLOCK); j++)
            for (let i = bi; i < Math.min(nx, bi + BLOCK); i++) values[(k * ny + j) * nx + i] = skip ? middle : field(axes[0]![i]!, axes[1]![j]!, axes[2]![k]!);
      }
  const at = (i: number, j: number, k: number): number => values[(k * ny + j) * nx + i]!;
  const made = new Int32Array(nx * ny * nz).fill(-1);
  const out: Skin = { positions: [], normals: [], shades: [], indices: [] };
  const clamp = (v: number): number => Math.max(0, Math.min(1, v));
  const vertex = (i: number, j: number, k: number): number => {
    const key = (k * ny + j) * nx + i;
    if (made[key]! >= 0) return made[key]!;
    let [sx, sy, sz, n] = [0, 0, 0, 0];
    for (let a = 0; a < 8; a++)
      for (const bit of [1, 2, 4]) {
        if (a & bit) continue;
        const b = a | bit;
        const va = at(i + (a & 1), j + ((a >> 1) & 1), k + ((a >> 2) & 1));
        const vb = at(i + (b & 1), j + ((b >> 1) & 1), k + ((b >> 2) & 1));
        if (va < 0 === vb < 0) continue;
        const t = va / (va - vb);
        sx += (a & 1) + ((b & 1) - (a & 1)) * t;
        sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
        sz += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * t;
        n++;
      }
    let p: Vec3 = [place(0, i + sx / n), place(1, j + sy / n), place(2, k + sz / n)];
    const size = Math.min(axes[0]![i + 1]! - axes[0]![i]!, axes[1]![j + 1]! - axes[1]![j]!, axes[2]![k + 1]! - axes[2]![k]!);
    const e = size * 0.4;
    const slope = (q: Vec3): Vec3 => {
      const g: Vec3 = [field(q[0] + e, q[1], q[2]) - field(q[0] - e, q[1], q[2]), field(q[0], q[1] + e, q[2]) - field(q[0], q[1] - e, q[2]), field(q[0], q[1], q[2] + e) - field(q[0], q[1], q[2] - e)];
      const l = Math.hypot(g[0], g[1], g[2]) || 1;
      return [g[0] / l, g[1] / l, g[2] / l];
    };
    let normal = slope(p);
    const off = Math.max(-size * 0.5, Math.min(size * 0.5, field(p[0], p[1], p[2])));
    p = [p[0] - normal[0] * off, p[1] - normal[1] * off, p[2] - normal[2] * off];
    normal = slope(p);
    const open = (d: number): number => clamp(field(p[0] + normal[0] * d, p[1] + normal[1] * d, p[2] + normal[2] * d) / d);
    const index = out.positions.length;
    out.positions.push(p);
    out.normals.push(normal);
    out.shades.push((0.72 + 0.14 * open(0.14) + 0.14 * open(0.45)) * (paint ? paint(p) : 1));
    made[key] = index;
    return index;
  };
  const face = (a: number, b: number, c: number, d: number, forward: boolean): void => {
    const [p, q, r, s] = forward ? [a, b, c, d] : [a, d, c, b];
    const gap = (u: number, v: number): number => {
      const [m, n] = [out.positions[u]!, out.positions[v]!];
      return (m[0] - n[0]) ** 2 + (m[1] - n[1]) ** 2 + (m[2] - n[2]) ** 2;
    };
    if (gap(p, r) <= gap(q, s)) out.indices.push(p, q, r, p, r, s);
    else out.indices.push(p, q, s, q, r, s);
  };
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const inside = at(i, j, k) < 0;
        if (i + 1 < nx && j > 0 && k > 0 && j + 1 < ny && k + 1 < nz && inside !== at(i + 1, j, k) < 0) face(vertex(i, j - 1, k - 1), vertex(i, j, k - 1), vertex(i, j, k), vertex(i, j - 1, k), inside);
        if (j + 1 < ny && i > 0 && k > 0 && i + 1 < nx && k + 1 < nz && inside !== at(i, j + 1, k) < 0) face(vertex(i - 1, j, k - 1), vertex(i - 1, j, k), vertex(i, j, k), vertex(i, j, k - 1), inside);
        if (k + 1 < nz && i > 0 && j > 0 && i + 1 < nx && j + 1 < ny && inside !== at(i, j, k + 1) < 0) face(vertex(i - 1, j - 1, k), vertex(i, j - 1, k), vertex(i, j, k), vertex(i - 1, j, k), inside);
      }
  const kept = fine && ((p: Vec3): boolean => p.every((v, k) => v >= fine.min[k]! && v <= fine.max[k]!));
  return most ? thin(out, field, most, cell * 6, kept) : out;
}

/**
 * Fewer triangles for the same form: the short edges across the flattest cloth and skin are closed up, pass by pass, until no more than `most` are left. A new corner is put
 * back onto the field, so the shape does not shrink, and no triangle is allowed to turn over.
 */
function thin(skin: Skin, field: Field, most: number, longest: number, kept?: (p: Vec3) => boolean): Skin {
  const { positions, normals, shades } = skin;
  let faces: [number, number, number][] = [];
  for (let i = 0; i < skin.indices.length; i += 3) faces.push([skin.indices[i]!, skin.indices[i + 1]!, skin.indices[i + 2]!]);
  const across = (a: Vec3, b: Vec3, c: Vec3): Vec3 => {
    const [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  };
  for (let pass = 0; pass < 14 && faces.length > most; pass++) {
    const round: number[][] = positions.map(() => []);
    faces.forEach((face, f) => {
      for (const v of face) round[v]!.push(f);
    });
    const edges: [number, number, number][] = [];
    for (const face of faces)
      for (let k = 0; k < 3; k++) {
        const [a, b] = [face[k]!, face[(k + 1) % 3]!];
        if (a > b || (kept?.(positions[a]!) && kept(positions[b]!))) continue;
        const [p, q, m, n] = [positions[a]!, positions[b]!, normals[a]!, normals[b]!];
        const long = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
        const bend = 1 - (m[0] * n[0] + m[1] * n[1] + m[2] * n[2]);
        if (long < longest) edges.push([long * (bend + 0.004), a, b]);
      }
    edges.sort((a, b) => a[0] - b[0]);
    const held = new Uint8Array(positions.length);
    const gone = new Uint8Array(faces.length);
    let left = faces.length;
    for (const [, a, b] of edges) {
      if (left <= most) break;
      if (held[a] || held[b]) continue;
      const near = (v: number): Set<number> => new Set(round[v]!.flatMap((f) => faces[f]!));
      const [of_a, of_b] = [near(a), near(b)];
      let shared = 0;
      for (const v of of_a) if (of_b.has(v)) shared++;
      // the two ends and the two far corners, or the surface would pinch
      if (shared !== 4) continue;
      const p = positions[a]!;
      const q = positions[b]!;
      const mid: Vec3 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2];
      const m = normals[a]!;
      const n = normals[b]!;
      const l = Math.hypot(m[0] + n[0], m[1] + n[1], m[2] + n[2]) || 1;
      const normal: Vec3 = [(m[0] + n[0]) / l, (m[1] + n[1]) / l, (m[2] + n[2]) / l];
      const off = field(mid[0], mid[1], mid[2]);
      const moved: Vec3 = Math.abs(off) < longest / 4 ? [mid[0] - normal[0] * off, mid[1] - normal[1] * off, mid[2] - normal[2] * off] : mid;
      const turns = [...round[a]!, ...round[b]!].some((f) => {
        const face = faces[f]!;
        if (face.includes(a) && face.includes(b)) return false;
        const old = across(positions[face[0]]!, positions[face[1]]!, positions[face[2]]!);
        const next = face.map((v) => (v === a || v === b ? moved : positions[v]!));
        const now = across(next[0]!, next[1]!, next[2]!);
        return old[0] * now[0] + old[1] * now[1] + old[2] * now[2] <= 0.35 * Math.hypot(...old) * Math.hypot(...now);
      });
      if (turns) continue;
      positions[a] = moved;
      normals[a] = normal;
      shades[a] = (shades[a]! + shades[b]!) / 2;
      for (const f of round[b]!) {
        const face = faces[f]!;
        if (face.includes(a)) {
          gone[f] = 1;
          left--;
        } else face[face.indexOf(b)] = a;
      }
      for (const v of of_a) held[v] = 1;
      for (const v of of_b) held[v] = 1;
    }
    if (left === faces.length) break;
    faces = faces.filter((_, f) => !gone[f]);
  }
  const place = new Int32Array(positions.length).fill(-1);
  const out: Skin = { positions: [], normals: [], shades: [], indices: [] };
  for (const face of faces)
    for (const v of face) {
      if (place[v]! < 0) {
        place[v] = out.positions.length;
        out.positions.push(positions[v]!);
        out.normals.push(normals[v]!);
        out.shades.push(shades[v]!);
      }
      out.indices.push(place[v]!);
    }
  return out;
}
