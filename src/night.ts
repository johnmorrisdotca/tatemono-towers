// The red warning lamps a tall landmark carries, where night photographs show them (NOTICE.md names them). They show only while the lamps are on.
import { BufferAttribute, BufferGeometry, Points, PointsMaterial } from "three";
import { HOUR } from "./hour.ts";
import { landmarkOf } from "./index.ts";
import type { Mesh } from "./mesh.ts";

const RED = [1, 0.06, 0.03] as const;
const WHITE = [1, 0.95, 0.9] as const;

// the points of a mesh furthest to each of the four sides, about one height
function sides(mesh: Mesh, y: number): [number, number, number][] {
  const best: [number, number, number][] = [];
  const reach = [-Infinity, -Infinity, -Infinity, -Infinity];
  const look = (x: number, at: number, z: number): void => {
    if (Math.abs(at - y) > 6) return;
    [x, -x, z, -z].forEach((far, side) => {
      if (far <= reach[side]!) return;
      reach[side] = far;
      best[side] = [x, y, z];
    });
  };
  for (const { positions, copies } of mesh.groups) {
    if (copies) for (let i = 0; i < copies.length; i += 13) look(copies[i + 9]!, copies[i + 10]!, copies[i + 11]!);
    else for (let i = 0; i < positions.length; i += 3) look(positions[i]!, positions[i + 1]!, positions[i + 2]!);
  }
  return best.filter(Boolean);
}

/**
 * The warning lamps of a tall landmark as points of light that keep their size however far off they are.
 *
 * @param mesh - The landmark's mesh.
 * @param id - Which landmark it is.
 * @returns The lamps, or `undefined` for a low one or a bridge.
 * @example
 * ```ts
 * import { meshOf } from "@johnmorrisdotca/tatemono-towers";
 * import { warningLamps } from "@johnmorrisdotca/tatemono-towers/three";
 *
 * console.log(warningLamps(meshOf("cn-tower", "light"), "cn-tower")?.name);
 * ```
 */
export function warningLamps(mesh: Mesh, id: string): Points | undefined {
  const landmark = landmarkOf(id);
  if (landmark.height < 150 || landmark.tags.includes("bridge")) return;
  const own = landmark.setting;
  let tip: [number, number, number] = [0, -Infinity, 0];
  for (const { positions, copies } of mesh.groups)
    if (!copies) for (let i = 0; i < positions.length; i += 3) if (positions[i + 1]! > tip[1]) tip = [positions[i]!, positions[i + 1]!, positions[i + 2]!];
  const places = [tip];
  const colours: number[] = [...(own?.tip === "white" ? WHITE : RED)];
  for (const y of own?.rings ?? [])
    for (const place of sides(mesh, y)) {
      places.push(place);
      colours.push(...RED);
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(places.flat()), 3));
  geometry.setAttribute("color", new BufferAttribute(new Float32Array(colours), 3));
  const material = new PointsMaterial({ size: 3.5, sizeAttenuation: false, vertexColors: true, toneMapped: false });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.lampsOn = HOUR.lamps;
    shader.uniforms.blink = HOUR.blink;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float lampsOn;\nuniform float blink;")
      .replace("#include <opaque_fragment>", "if (lampsOn * blink < 0.5 || length(gl_PointCoord - 0.5) > 0.5) discard;\n#include <opaque_fragment>");
  };
  const points = new Points(geometry, material);
  points.name = "warning-lamps";
  // light, not surface: corner shading passes it by
  points.userData.backdrop = true;
  return points;
}
