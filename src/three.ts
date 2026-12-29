// The landmarks as three.js objects. `three` is an optional peer: only this entry imports it.
import { BufferAttribute, BufferGeometry, DoubleSide, Group, Mesh as ThreeMesh, MeshStandardMaterial } from "three";
import { meshOf } from "./index.ts";
import { MATERIALS } from "./materials.ts";
import type { Mesh } from "./mesh.ts";
import type { Detail } from "./types.ts";

/**
 * A three.js group for a mesh: one child for each material, with shadows on. Its own geometries and materials, so it can be disposed of on its own.
 *
 * @param mesh - The mesh to show.
 * @returns A group with one mesh for each material.
 * @example
 * ```ts
 * import { meshOf } from "@johnmorrisdotca/tatemono-towers";
 * import { groupOf } from "@johnmorrisdotca/tatemono-towers/three";
 *
 * console.log(groupOf(meshOf("ten-storey-building", "light")).children.length);
 * ```
 */
export function groupOf(mesh: Mesh): Group {
  const group = new Group();
  for (const part of mesh.groups) {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(new Float32Array(part.positions), 3));
    geometry.setAttribute("normal", new BufferAttribute(new Float32Array(part.normals), 3));
    const colours = new Float32Array(part.shades.length * 3);
    // vertex colours are linear; a shade is meant on the sRGB colour
    for (let i = 0; i < part.shades.length; i++) colours.fill(part.shades[i]! ** 2.2, i * 3, i * 3 + 3);
    geometry.setAttribute("color", new BufferAttribute(colours, 3));
    geometry.setIndex(new BufferAttribute(new Uint32Array(part.indices), 1));
    const { color, roughness, metalness } = MATERIALS[part.material];
    // many walls and skins are single sheets: both sides must cast, or light leaks through them
    const child = new ThreeMesh(geometry, new MeshStandardMaterial({ color, roughness, metalness, vertexColors: true, shadowSide: DoubleSide }));
    child.name = part.material;
    child.castShadow = true;
    child.receiveShadow = true;
    group.add(child);
  }
  return group;
}

/**
 * A landmark as a three.js group: metres, y up, the ground at 0, the front towards +z.
 *
 * @param id - A landmark's id.
 * @param detail - `full` unless you ask for `light`.
 * @returns The group, named after the id.
 * @example
 * ```ts
 * import { objectOf } from "@johnmorrisdotca/tatemono-towers/three";
 *
 * console.log(objectOf("eiffel-tower", "light").name);
 * ```
 */
export function objectOf(id: string, detail: Detail = "full"): Group {
  const group = groupOf(meshOf(id, detail));
  group.name = id;
  return group;
}
