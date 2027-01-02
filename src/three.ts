// The landmarks as three.js objects. `three` is an optional peer: only this entry imports it.
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh as ThreeMesh, MeshStandardMaterial, type Texture } from "three";
import { landmarkOf, meshOf } from "./index.ts";
import { MATERIALS } from "./materials.ts";
import { type Group as Part, type Mesh, sheets } from "./mesh.ts";
import { warningLamps } from "./night.ts";
import { dress, hasWindows, type WindowLight } from "./surfaces.ts";
import type { Detail } from "./types.ts";
import { measureWindows } from "./windows.ts";

export { HOUR } from "./hour.ts";
export { loadDivePlace, type DiveScene } from "./places/three.ts";
export { loadPhotoSky, PHOTO_SKIES, photoFor, readHdr, type PhotoName, type PhotoSky, type PhotoSkyKind } from "./photosky.ts";
export { warningLamps } from "./night.ts";
export { createPlace, type Place, type PlaceChoice } from "./place.ts";
export { surroundings } from "./surroundings.ts";
export { createSky, HOURS, TIMES, WEATHERS, type Sky, type SkyChoice, type Time, type Weather } from "./weather.ts";

interface WindowPart {
  material: MeshStandardMaterial;
  geometry: BufferGeometry;
  light: WindowLight;
  attribute?: BufferAttribute;
}

const lights = new WeakMap<Group, { mesh: Mesh; parts: Map<Part, WindowPart>; windows: WindowLight }>();

// The Space Needle's upper deck rises above the last office floor.
function pictureTop(id?: string): number {
  return id === undefined || id === "space-needle" ? Infinity : landmarkOf(id).heights?.floor ?? Infinity;
}

/**
 * The picture size for the full mesh, with one column per window on the widest floor.
 *
 * @param id - A landmark's id.
 * @returns Columns, floors with windows and metres to the highest window, or undefined without glass.
 * @example
 * ```ts
 * import { windowsOf } from "@johnmorrisdotca/tatemono-towers/three";
 *
 * console.log(windowsOf("ten-storey-building"));
 * ```
 */
export function windowsOf(id: string): { columns: number; floors: number; height: number } | undefined {
  return measureWindows(meshOf(id), pictureTop(id));
}

/**
 * Light the windows from a picture. The left edge starts at +z and runs towards +x.
 * The bottom is at ground level. The caller owns the texture and can update it in place.
 *
 * @param group - A group from objectOf or groupOf.
 * @param picture - A texture, or null to restore the usual lights.
 * @param options - Light strength, normally 1. Zero turns the windows off.
 * @returns Whether the group has windows.
 * @example
 * ```ts no-run
 * import { lightWindows, objectOf } from "@johnmorrisdotca/tatemono-towers/three";
 *
 * declare const picture: import("three").Texture;
 * const tower = objectOf("ten-storey-building");
 * lightWindows(tower, picture, { strength: 1 });
 * lightWindows(tower, null);
 * ```
 */
export function lightWindows(group: Group, picture: Texture | null, options?: { strength?: number }): boolean {
  const light = lights.get(group);
  if (!light) return false;
  const { windows, parts } = light;
  if (picture && !windows.height.value) {
    const size = measureWindows(light.mesh, windows.top.value, (part, centres) => {
      const pane = parts.get(part)!;
      pane.attribute = new BufferAttribute(centres, 4);
      pane.light.boxes = true;
    });
    if (!size) return false;
    windows.height.value = size.height;
    windows.top.value = Math.min(windows.top.value, size.height);
    for (const [part, pane] of parts) {
      pane.light.tall = size.floors >= 40;
      const marked = sheets.get(part);
      if (!part.copies || !hasWindows(part.material) || (!marked && part.indices.length === 6)) continue;
      const flags = new Float32Array(part.copies.length / 13);
      if (part.indices.length !== 6) flags.fill(1);
      else for (const index of marked!) flags[index] = 1;
      pane.attribute = new InstancedBufferAttribute(flags, 1);
      pane.light.sheets = true;
    }
  }
  const change = Boolean(windows.picture.value) !== Boolean(picture);
  windows.picture.value = picture;
  windows.strength.value = Math.max(0, options?.strength ?? 1);
  if (change) for (const { material, geometry, attribute, light: pane } of parts.values()) {
    if (attribute) {
      const name = pane.boxes ? "windowCentre" : "windowSheet";
      if (picture) geometry.setAttribute(name, attribute);
      else geometry.deleteAttribute(name);
    }
    material.needsUpdate = true;
  }
  return true;
}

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
  const parts = new Map<Part, WindowPart>();
  const windows: WindowLight = { picture: { value: null }, strength: { value: 1 }, height: { value: 0 }, top: { value: pictureTop(id) } };
  const windowed = mesh.groups.some((part) => hasWindows(part.material));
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
    const light = windowed ? { ...windows } : undefined;
    if (light) parts.set(part, { material: surface, geometry, light });
    dress(surface, part.material, landmark?.heights?.floor, own, light);
    const child = part.copies ? repeated(geometry, surface, part.copies) : new ThreeMesh(geometry, surface);
    child.name = part.material;
    // a rib: a part repeated with three sides, too fine to shade its neighbours
    child.userData.rib = Boolean(part.copies) && part.indices.length === 18;
    child.castShadow = true;
    child.receiveShadow = true;
    group.add(child);
  }
  if (windowed) lights.set(group, { mesh, parts, windows });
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
