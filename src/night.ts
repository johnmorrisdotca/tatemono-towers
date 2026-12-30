// The red warning lamps a tall landmark carries, where night photographs show them (NOTICE.md names them). They show only while the lamps are on.
import { BufferAttribute, BufferGeometry, Points, PointsMaterial } from "three";
import { HOUR } from "./hour.ts";
import { landmarkOf } from "./index.ts";
import type { Mesh } from "./mesh.ts";

const RED = [1, 0.06, 0.03] as const;
const WHITE = [1, 0.95, 0.9] as const;
const SODIUM = [1, 0.66, 0.28] as const;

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
 * The lamps of a landmark as points of light that keep their size however far off they are: warning lamps on a tall one, road lamps along a bridge.
 *
 * @param mesh - The landmark's mesh.
 * @param id - Which landmark it is.
 * @returns The lamps, or `undefined` for a low landmark that is no bridge, or a bridge with no lamps in this mesh.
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
  if (landmark.tags.includes("bridge")) return roadLamps(mesh);
  if (landmark.height < 150 || landmark.tags.includes("ruins")) return;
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
  return lamps(places, colours, 3.5);
}

// one lamp for each stretch of road on each side, where the mesh has its lamp heads
function roadLamps(mesh: Mesh): Points | undefined {
  const found = new Map<string, [number, number, number]>();
  for (const { material, positions, copies } of mesh.groups) {
    if (material !== "steelWarm") continue;
    const [from, step, at] = copies ? [copies, 13, 9] : [positions, 3, 0];
    for (let i = 0; i < from.length; i += step) {
      const [x, y, z] = [from[i + at]!, from[i + at + 1]!, from[i + at + 2]!];
      found.set(`${Math.round(x / 20)}:${Math.sign(z)}`, [x, y, z]);
    }
  }
  if (found.size) return lamps([...found.values()], [...found].flatMap(() => [...SODIUM]), 3);
}

function lamps(places: [number, number, number][], colours: number[], size: number): Points {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(places.flat()), 3));
  geometry.setAttribute("color", new BufferAttribute(new Float32Array(colours), 3));
  const material = new PointsMaterial({ size, sizeAttenuation: false, vertexColors: true, toneMapped: false });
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
