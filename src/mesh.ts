// The mesh every landmark is built into: one group of triangles for each material, in metres, y up, the ground at 0 and the front towards +z. Pure: no three.js.
import type { MaterialName } from "./materials.ts";
import { add, cross, dot, scale, sub, unit, type Vec3 } from "./vec.ts";

export type { Vec3 };

export interface Triangles<Vertices = number[], Indices = number[]> {
  positions: Vertices;
  normals: Vertices;
  indices: Indices;
}

/**
 * The triangles of one material. `shades` multiplies the material's colour at each vertex: 1 leaves it, less darkens it.
 *
 * @example
 * ```ts
 * import { type Group, meshOf } from "@johnmorrisdotca/tatemono-towers";
 *
 * const groups: Group[] = meshOf("ten-storey-building", "light").groups;
 * console.log(groups.map((group) => group.material));
 * ```
 */
export interface Group extends Triangles {
  material: MaterialName;
  shades: number[];
  /**
   * The group is one part repeated: thirteen numbers for each copy, the part's three axes (x, y, z), where its corner goes, and a shade.
   * A point (a, b, c) of the part lands at corner + a·x + b·y + c·z. Left out: the group is drawn once, as it is.
   */
  copies?: number[];
}

/**
 * A whole thing: one group of triangles for each material. Metres, y up, the ground at 0, the front towards +z.
 *
 * @example
 * ```ts
 * import { type Mesh, meshOf } from "@johnmorrisdotca/tatemono-towers";
 *
 * const mesh: Mesh = meshOf("eiffel-tower", "light");
 * console.log(mesh.groups.length);
 * ```
 */
export interface Mesh {
  groups: Group[];
}

/** Six sides of a round tube one metre long and one across, standing in the middle of that cube, open at its ends, each corner with the normal of the round. */
const TUBE = Array.from({ length: 6 }, (_, i) => {
  const at = (k: number, y: number): { p: Vec3; n: Vec3 } => {
    const a = (-k / 6) * Math.PI * 2;
    return { p: [0.5 + Math.cos(a) * 0.5, y, 0.5 + Math.sin(a) * 0.5], n: [Math.cos(a), 0, Math.sin(a)] };
  };
  return [at(i, 0), at(i + 1, 0), at(i + 1, 1), at(i, 1)];
});

/** The parts that are repeated: a box, a face, a box with only the three sides that show on a wall (front and flanks), and a tube, each one metre on a side with a corner at the origin. */
const UNIT = {
  face: { faces: [[[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]]] },
  bar: {
    faces: [
      [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]],
      [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]],
      [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]],
    ],
  },
  box: {
    faces: [
      [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]],
      [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]],
      [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]],
      [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]],
      [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]],
      [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]],
    ],
  },
  tube: { faces: TUBE.map((face) => face.map(({ p }) => p)), normals: TUBE.map((face) => face.map(({ n }) => n)) },
} as const satisfies Record<string, { faces: readonly (readonly Vec3[])[]; normals?: readonly (readonly Vec3[])[] }>;

// Keep the window layout out of the public mesh and its saved form.
export const sheets = new WeakMap<Group, number[]>();
export const extensions = new WeakMap<Group, { first: number; centre: Vec3; rise: number }[]>();

export class Builder {
  private readonly byMaterial = new Map<MaterialName, Group>();
  private readonly repeated = new Map<string, Group>();

  private copy(part: keyof typeof UNIT, material: MaterialName, o: Vec3, x: Vec3, y: Vec3, z: Vec3, shade: number): void {
    const key = `${part} ${material}`;
    let group = this.repeated.get(key);
    if (!group) {
      group = { material, positions: [], normals: [], shades: [], indices: [], copies: [] };
      const smooth = (UNIT[part] as { normals?: readonly (readonly Vec3[])[] }).normals;
      (UNIT[part].faces as readonly (readonly Vec3[])[]).forEach((corners, f) => {
        const [a, b, c, d] = corners;
        const flat = unit(cross(sub(c!, a!), sub(d!, b!)));
        const i = group!.shades.length;
        corners.forEach((p, k) => {
          this.vertex(group!, p, smooth?.[f]?.[k] ?? flat, 1);
        });
        group!.indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
      });
      this.repeated.set(key, group);
    }
    group.copies!.push(...x, ...y, ...z, ...o, shade);
  }

  /** A box of any size and lean from its corner and three edges, stored once and repeated. */
  block(material: MaterialName, o: Vec3, x: Vec3, y: Vec3, z: Vec3, shade = 1): void {
    // edges that go round the other way would turn the box inside out
    if (dot(cross(x, y), z) < 0) this.copy("box", material, add(o, z), x, y, scale(z, -1), shade);
    else this.copy("box", material, o, x, y, z, shade);
  }

  /** A four-cornered face from a corner and two edges, seen from the side x × y points to, stored once and repeated. */
  pane(material: MaterialName, o: Vec3, x: Vec3, y: Vec3, shade = 1): void {
    this.copy("face", material, o, x, y, unit(cross(x, y)), shade);
  }

  /** One face standing in for a row or stack of windows. */
  sheet(material: MaterialName, o: Vec3, x: Vec3, y: Vec3, shade = 1): void {
    this.pane(material, o, x, y, shade);
    const group = this.repeated.get(`face ${material}`)!;
    const rows = sheets.get(group) ?? [];
    rows.push(group.copies!.length / 13 - 1);
    sheets.set(group, rows);
  }

  /** A rib standing out of a wall from a to b: a box without its back and ends, its front turned the way `out` points. */
  rib(material: MaterialName, a: Vec3, b: Vec3, width: number, depth: number, out: Vec3): void {
    const along = sub(b, a);
    const u = unit(cross(unit(along), out));
    const v = unit(cross(u, unit(along)));
    this.copy("bar", material, sub(a, scale(u, width / 2)), scale(u, width), along, scale(v, depth), 1);
  }

  /** A bar from a to b, `width` by `depth` across, as a repeated box: a mullion, a floor line, a member of a lattice. `side` sets which way the width lies. */
  stick(material: MaterialName, a: Vec3, b: Vec3, width: number, depth = width, side?: Vec3, shade = 1): void {
    const along = sub(b, a);
    const forward = unit(along);
    let across = side ?? (Math.abs(forward[1]) > 0.95 ? ([1, 0, 0] as Vec3) : ([0, 1, 0] as Vec3));
    let u = unit(cross(forward, across));
    if (!u[0] && !u[1] && !u[2]) {
      across = [0, 0, 1];
      u = unit(cross(forward, across));
    }
    const v = unit(cross(u, forward));
    const x = scale(u, width);
    const z = scale(v, depth);
    this.block(material, sub(a, add(scale(x, 0.5), scale(z, 0.5))), x, along, z, shade);
  }

  /** A round tube from a to b, `width` across: a member of a tubular lattice. */
  tube(material: MaterialName, a: Vec3, b: Vec3, width: number, shade = 1): void {
    const along = sub(b, a);
    const forward = unit(along);
    const u = unit(cross(forward, Math.abs(forward[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0]));
    const x = scale(u, width);
    const z = scale(unit(cross(u, forward)), width);
    this.copy("tube", material, sub(a, add(scale(x, 0.5), scale(z, 0.5))), x, along, z, shade);
  }

  group(material: MaterialName): Group {
    let group = this.byMaterial.get(material);
    if (!group) {
      group = { material, positions: [], normals: [], shades: [], indices: [] };
      this.byMaterial.set(material, group);
    }
    return group;
  }

  done(): Mesh {
    return { groups: [...this.byMaterial.values(), ...this.repeated.values()].filter((group) => group.indices.length) };
  }

  private vertex(group: Group, p: Vec3, n: Vec3, shade: number): number {
    group.positions.push(p[0], p[1], p[2]);
    group.normals.push(n[0], n[1], n[2]);
    group.shades.push(shade);
    return group.shades.length - 1;
  }

  /** A flat triangle, seen from the side its corners go round counter-clockwise. */
  tri(material: MaterialName, a: Vec3, b: Vec3, c: Vec3, shade = 1): void {
    const n = unit(cross(sub(b, a), sub(c, a)));
    const group = this.group(material);
    const i = this.vertex(group, a, n, shade);
    this.vertex(group, b, n, shade);
    this.vertex(group, c, n, shade);
    group.indices.push(i, i + 1, i + 2);
  }

  /** A flat four-cornered face, corners counter-clockwise from the front. */
  quad(material: MaterialName, a: Vec3, b: Vec3, c: Vec3, d: Vec3, shade = 1): void {
    const n = unit(cross(sub(c, a), sub(d, b)));
    const group = this.group(material);
    const i = this.vertex(group, a, n, shade);
    this.vertex(group, b, n, shade);
    this.vertex(group, c, n, shade);
    this.vertex(group, d, n, shade);
    group.indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }

  /** A box from its two extreme corners. `skip` leaves faces out: any of "+x -x +y -y +z -z". */
  box(material: MaterialName, min: Vec3, max: Vec3, shade = 1, skip = ""): void {
    const [x0, y0, z0] = min;
    const [x1, y1, z1] = max;
    if (!skip.includes("+z")) this.quad(material, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], shade);
    if (!skip.includes("-z")) this.quad(material, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], shade);
    if (!skip.includes("+x")) this.quad(material, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], shade);
    if (!skip.includes("-x")) this.quad(material, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], shade);
    if (!skip.includes("+y")) this.quad(material, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], shade);
    if (!skip.includes("-y")) this.quad(material, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], shade);
  }

  /** A straight bar from a to b, `width` by `depth` across, open at its ends: a girder of a lattice. `side` sets which way the width lies. */
  beam(material: MaterialName, a: Vec3, b: Vec3, width: number, depth = width, side?: Vec3, shade = 1): void {
    const along = unit(sub(b, a));
    let across = side ?? (Math.abs(along[1]) > 0.95 ? ([1, 0, 0] as Vec3) : ([0, 1, 0] as Vec3));
    let u = unit(cross(along, across));
    if (!u[0] && !u[1] && !u[2]) {
      across = [0, 0, 1];
      u = unit(cross(along, across));
    }
    const v = unit(cross(u, along));
    const corner = (p: Vec3, su: number, sv: number): Vec3 => add(p, add(scale(u, (su * width) / 2), scale(v, (sv * depth) / 2)));
    const ring: [number, number][] = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];
    for (let i = 0; i < 4; i++) {
      const [p, q] = [ring[i]!, ring[(i + 1) % 4]!];
      this.quad(material, corner(a, p[0], p[1]), corner(b, p[0], p[1]), corner(b, q[0], q[1]), corner(a, q[0], q[1]), shade);
    }
  }

  /** A walled shape on a plan: `plan` is [x, z] points going round, from y0 to y1; `flare` scales the plan at its foot. The top is closed when the plan can be seen whole from its middle. */
  prism(material: MaterialName, plan: readonly (readonly [number, number])[], y0: number, y1: number, options: { flare?: number; top?: MaterialName | false; shade?: number } = {}): void {
    const { flare = 1, top = material, shade = 1 } = options;
    let area = 0;
    for (let i = 0; i < plan.length; i++) {
      const [ax, az] = plan[i]!;
      const [bx, bz] = plan[(i + 1) % plan.length]!;
      area += ax * bz - bx * az;
    }
    const round = area < 0 ? plan : [...plan].reverse();
    const cx = round.reduce((sum, p) => sum + p[0], 0) / round.length;
    const cz = round.reduce((sum, p) => sum + p[1], 0) / round.length;
    for (let i = 0; i < round.length; i++) {
      const [ax, az] = round[i]!;
      const [bx, bz] = round[(i + 1) % round.length]!;
      this.quad(material, [cx + (ax - cx) * flare, y0, cz + (az - cz) * flare], [cx + (bx - cx) * flare, y0, cz + (bz - cz) * flare], [bx, y1, bz], [ax, y1, az], shade);
    }
    if (top === false) return;
    for (let i = 0; i < round.length; i++) {
      const [ax, az] = round[i]!;
      const [bx, bz] = round[(i + 1) % round.length]!;
      this.tri(top, [cx, y1, cz], [ax, y1, az], [bx, y1, bz], shade);
    }
  }

  /**
   * A skin over rows of points (all rows as long), smooth across its cells. `closed` joins the last column to the first. Rows go upward and columns go round
   * counter-clockwise seen from above, which faces the skin outward.
   */
  skin(material: MaterialName, rows: readonly (readonly Vec3[])[], options: { closed?: boolean; shade?: (row: number, col: number) => number; flip?: boolean } = {}): void {
    const { closed = true, shade, flip = false } = options;
    const height = rows.length;
    const width = rows[0]!.length;
    const group = this.group(material);
    const base = group.shades.length;
    const at = (r: number, c: number): Vec3 => rows[Math.max(0, Math.min(height - 1, r))]![closed ? (c + width) % width : Math.max(0, Math.min(width - 1, c))]!;
    for (let r = 0; r < height; r++)
      for (let c = 0; c < width; c++) {
        let n = cross(sub(at(r, c + 1), at(r, c - 1)), sub(at(r + 1, c), at(r - 1, c)));
        if (flip) n = scale(n, -1);
        // where a row closes to a point, the neighbours round it say nothing: look along the column instead
        if (dot(n, n) < 1e-12) n = [0, r === 0 ? -1 : 1, 0];
        this.vertex(group, rows[r]![c]!, unit(n), shade ? shade(r, c) : 1);
      }
    const last = closed ? width : width - 1;
    for (let r = 0; r + 1 < height; r++)
      for (let c = 0; c < last; c++) {
        const a = base + r * width + c;
        const b = base + r * width + ((c + 1) % width);
        const d = base + (r + 1) * width + c;
        const e = base + (r + 1) * width + ((c + 1) % width);
        if (flip) group.indices.push(a, e, b, a, d, e);
        else group.indices.push(a, b, e, a, e, d);
      }
  }

  /** A body turned round an upright axis: `profile` is [radius, y] going up. */
  turned(material: MaterialName, profile: readonly (readonly [number, number])[], x: number, z: number, segs: number, shade?: (row: number, col: number) => number): void {
    for (let i = 0; i + 1 < profile.length; i++) {
      const pair = [profile[i]!, profile[i + 1]!];
      const rows = pair.map(([r, y]) => Array.from({ length: segs }, (_, c): Vec3 => {
        const a = (c / segs) * Math.PI * 2;
        return [x + r * Math.sin(a), y, z + r * Math.cos(a)];
      }));
      this.skin(material, rows, shade ? { shade: (_, c) => shade(i, c) } : {});
    }
  }
}

/** One group with every copy written out. */
function written(group: Group): Group {
  const { material, positions, normals, shades, indices, copies } = group;
  if (!copies) return group;
  const out: Group = { material, positions: [], normals: [], shades: [], indices: [] };
  const vertices = shades.length;
  for (let at = 0; at < copies.length; at += 13) {
    const [xx, xy, xz, yx, yy, yz, zx, zy, zz, ox, oy, oz, shade] = copies.slice(at, at + 13) as [number, number, number, number, number, number, number, number, number, number, number, number, number];
    // a normal follows the faces, not the edges: across the other two axes
    const turned = [cross([yx, yy, yz], [zx, zy, zz]), cross([zx, zy, zz], [xx, xy, xz]), cross([xx, xy, xz], [yx, yy, yz])] as const;
    const first = out.shades.length;
    for (let i = 0; i < vertices; i++) {
      const [a, b, c] = [positions[i * 3]!, positions[i * 3 + 1]!, positions[i * 3 + 2]!];
      out.positions.push(ox + a * xx + b * yx + c * zx, oy + a * xy + b * yy + c * zy, oz + a * xz + b * yz + c * zz);
      const n = unit([0, 1, 2].map((k) => normals[i * 3]! * turned[0][k]! + normals[i * 3 + 1]! * turned[1][k]! + normals[i * 3 + 2]! * turned[2][k]!) as Vec3);
      out.normals.push(n[0], n[1], n[2]);
      out.shades.push(shades[i]! * shade);
    }
    for (const index of indices) out.indices.push(first + index);
  }
  return out;
}

/**
 * A mesh with every repeated part written out as plain triangles: for a program that does not repeat parts.
 *
 * @param mesh - The mesh to write out.
 * @returns A mesh whose groups have no `copies`.
 * @example
 * ```ts
 * import { flatten, meshOf, triangleCount } from "@johnmorrisdotca/tatemono-towers";
 *
 * console.log(triangleCount(flatten(meshOf("ten-storey-building", "light"))));
 * ```
 */
export const flatten = (mesh: Mesh): Mesh => ({ groups: mesh.groups.map(written) });

/**
 * The smallest box that holds a mesh.
 *
 * @param mesh - The mesh to measure.
 * @returns The lowest and the highest corner, in metres.
 * @example
 * ```ts
 * import { boundsOf, meshOf } from "@johnmorrisdotca/tatemono-towers";
 *
 * const { min, max } = boundsOf(meshOf("eiffel-tower", "light"));
 * console.log(max[1] - min[1]);
 * ```
 */
export function boundsOf(mesh: Mesh): { min: Vec3; max: Vec3 } {
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const group of flatten(mesh).groups)
    for (let i = 0; i < group.positions.length; i++) {
      const axis = (i % 3) as 0 | 1 | 2;
      const v = group.positions[i]!;
      if (v < min[axis]) min[axis] = v;
      if (v > max[axis]) max[axis] = v;
    }
  return { min, max };
}

/**
 * How many triangles a mesh stores: a repeated part counts once. `flatten` first for the number drawn.
 *
 * @param mesh - The mesh to count.
 * @returns The number of triangles.
 * @example
 * ```ts
 * import { meshOf, triangleCount } from "@johnmorrisdotca/tatemono-towers";
 *
 * console.log(triangleCount(meshOf("eiffel-tower", "light")));
 * ```
 */
export const triangleCount = (mesh: Mesh): number => mesh.groups.reduce((sum, group) => sum + group.indices.length / 3, 0);
