// The landmarks as three.js objects. `three` is an optional peer: only this entry imports it.
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Group, InstancedMesh, Matrix4, Mesh as ThreeMesh, MeshStandardMaterial } from "three";
import { landmarkOf, meshOf } from "./index.ts";
import { MATERIALS } from "./materials.ts";
import type { Mesh } from "./mesh.ts";
import { warningLamps } from "./night.ts";
import { dress } from "./surfaces.ts";
import type { Detail } from "./types.ts";

export { HOUR } from "./hour.ts";
export { loadPhotoSky, PHOTO_SKIES, photoFor, readHdr, type PhotoName, type PhotoSky, type PhotoSkyKind } from "./photosky.ts";
export { warningLamps } from "./night.ts";
export { createPlace, type Place, type PlaceChoice } from "./place.ts";
export { surroundings } from "./surroundings.ts";
export { createSky, HOURS, TIMES, WEATHERS, type Sky, type SkyChoice, type Time, type Weather } from "./weather.ts";

function repeated(geometry: BufferGeometry, surface: MeshStandardMaterial, copies: ArrayLike<number>): InstancedMesh {
  const count = copies.length / 13;
  const child = new InstancedMesh(geometry, surface, count);
  const place = new Matrix4();
  const tint = new Color();
  for (let i = 0; i < count; i++) {
    const c = (k: number): number => copies[i * 13 + k]!;
    child.setMatrixAt(i, place.set(c(0), c(3), c(6), c(9), c(1), c(4), c(7), c(10), c(2), c(5), c(8), c(11), 0, 0, 0, 1));
    child.setColorAt(i, tint.setScalar(c(12) ** 2.2));
  }
  return child;
}

/**
 * A three.js group for a mesh: one child for each material, and an `InstancedMesh` for each repeated part, with shadows on. Its own geometries and materials, so it can be disposed of on its own.
 *
 * @param mesh - The mesh to show.
 * @param id - The landmark it is, so that no room is lit above its highest floor.
 * @returns A group with one mesh for each material.
 * @example
 * ```ts
 * import { meshOf } from "@johnmorrisdotca/tatemono-towers";
 * import { groupOf } from "@johnmorrisdotca/tatemono-towers/three";
 *
 * console.log(groupOf(meshOf("ten-storey-building", "light")).children.length);
 * ```
 */
export function groupOf(mesh: Mesh, id?: string): Group {
  const group = new Group();
  const landmark = id === undefined ? undefined : landmarkOf(id);
  const own = landmark?.setting && { setting: landmark.setting, height: landmark.height };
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
    const surface = new MeshStandardMaterial({ color, roughness, metalness, vertexColors: true, shadowSide: DoubleSide });
    dress(surface, part.material, landmark?.heights?.floor, own);
    const child = part.copies ? repeated(geometry, surface, part.copies) : new ThreeMesh(geometry, surface);
    child.name = part.material;
    // a rib: a part repeated with three sides, too fine to shade its neighbours
    child.userData.rib = Boolean(part.copies) && part.indices.length === 18;
    child.castShadow = true;
    child.receiveShadow = true;
    group.add(child);
  }
  const lamps = id === undefined ? undefined : warningLamps(mesh, id);
  if (lamps) group.add(lamps);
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
  const group = groupOf(meshOf(id, detail), id);
  group.name = id;
  return group;
}
