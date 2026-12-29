// The mesh every landmark is built into: one group of triangles for each material, in metres, y up, the ground at 0 and the front towards +z. Pure: no three.js.
import type { MaterialName } from "./materials.ts";
import { add, cross, dot, scale, sub, unit, type Vec3 } from "./vec.ts";

export type { Vec3 };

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
export interface Group {
  material: MaterialName;
  positions: number[];
  normals: number[];
  shades: number[];
  indices: number[];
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

export class Builder {
  private readonly byMaterial = new Map<MaterialName, Group>();

  group(material: MaterialName): Group {
    let group = this.byMaterial.get(material);
    if (!group) {
      group = { material, positions: [], normals: [], shades: [], indices: [] };
      this.byMaterial.set(material, group);
    }
    return group;
  }

  done(): Mesh {
    return { groups: [...this.byMaterial.values()].filter((group) => group.indices.length) };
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
  for (const group of mesh.groups)
    for (let i = 0; i < group.positions.length; i++) {
      const axis = (i % 3) as 0 | 1 | 2;
      const v = group.positions[i]!;
      if (v < min[axis]) min[axis] = v;
      if (v > max[axis]) max[axis] = v;
    }
  return { min, max };
}

/**
 * How many triangles a mesh has.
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
