import { eiffel } from "./landmarks/eiffel.ts";
import { liberty } from "./landmarks/liberty.ts";
import { person } from "./landmarks/person.ts";
import { tenStorey } from "./landmarks/tenstorey.ts";
import type { Mesh } from "./mesh.ts";
import { type Angle, drawMesh, type Drawing, type Placing, type ViewName, VIEWS } from "./svg.ts";
import type { Detail, Landmark } from "./types.ts";

export { MATERIALS, type Material, type MaterialName } from "./materials.ts";
export { boundsOf, type Group, type Mesh, triangleCount, type Vec3 } from "./mesh.ts";
export { SHOWN_NAME } from "./name.ts";
export type { Detail, Landmark, Words } from "./types.ts";
export { type Angle, drawMesh, type Drawing, type Placing, type ViewName, VIEWS };

/** Every landmark, shortest first. */
export const LANDMARKS: readonly Landmark[] = [tenStorey, liberty, eiffel];

/** A 1.8 m person to stand beside them for scale: not a landmark, but built and drawn the same way. */
export const PERSON: Landmark = person;

const meshes = new Map<string, Mesh>();

export function landmarkOf(id: string): Landmark {
  const found = [person, ...LANDMARKS].find((one) => one.id === id);
  if (!found) throw new Error(`no landmark "${id}"`);
  return found;
}

/** The triangles of a landmark, built once and kept. Metres, y up, the ground at 0, the front towards +z. */
export function meshOf(id: string, detail: Detail = "full"): Mesh {
  const key = `${id}:${detail}`;
  let mesh = meshes.get(key);
  if (!mesh) {
    mesh = landmarkOf(id).build(detail);
    meshes.set(key, mesh);
  }
  return mesh;
}

/** How a landmark is to be drawn: a place and a scale, and optionally the side seen and the detail. */
export interface DrawOptions extends Placing {
  /** Left out: `full` once the thing stands over 700 pixels high, `light` below that. */
  detail?: Detail;
}

/** A landmark as an SVG `<g>`, standing on the point given, at the scale given: to put into a drawing of your own, such as a line-up to scale. */
export function svgGroupOf(id: string, options: DrawOptions): Drawing {
  const detail = options.detail ?? (landmarkOf(id).height * options.unit > 700 ? "full" : "light");
  return drawMesh(meshOf(id, detail), options);
}

/** A landmark as a whole SVG picture of its own, `unit` pixels to a metre. */
export function svgOf(id: string, options: { unit: number; view?: ViewName | Angle; detail?: Detail; margin?: number }): Drawing {
  const landmark = landmarkOf(id);
  const { margin = 4 } = options;
  const first = svgGroupOf(id, { ...options, x: 0, y: 0 });
  const tall = first.height;
  const width = Math.ceil(first.width + margin * 2);
  const height = Math.ceil(tall + margin * 2);
  // seen from above, the ground at the front reaches below the row it stands on
  const elevation = typeof options.view === "object" ? (options.view.el ?? 0) : 0;
  const drop = elevation ? first.height - landmark.height * options.unit : 0;
  const placed = svgGroupOf(id, { ...options, x: margin + first.left, y: margin + tall - Math.max(0, drop) });
  const label = landmark.name.en.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  return { ...placed, width, height, svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${label}">${placed.svg}</svg>` };
}
