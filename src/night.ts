// The red warning lamps a tall landmark carries, where night photographs show them (NOTICE.md names them). They show only while the lamps are on.
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, CylinderGeometry, Mesh as ThreeMesh, Points, PointsMaterial, ShaderMaterial } from "three";
import { HOUR } from "./hour.ts";
import { landmarkOf } from "./index.ts";
import type { Mesh } from "./mesh.ts";
import type { Setting } from "./types.ts";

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
 * The warning lamps, road lamps and upward beam of a landmark. The points of light keep their size however far off they are.
 *
 * @param mesh - The landmark's mesh.
 * @param id - Which landmark it is.
 * @returns The lamps with any beam attached, or `undefined` if the landmark has neither in this mesh.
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
  const beam = landmark.setting?.beam;
  let points: Points | undefined;
  if (landmark.tags.includes("bridge")) points = roadLamps(mesh);
  else if (landmark.height >= 150 && !landmark.tags.includes("ruins")) points = towerLamps(mesh, landmark.setting);
  if (beam) {
    points ??= lamps([], [], 0);
    points.add(upwardBeam(beam));
  }
  return points;
}

function upwardBeam({ from, radius, colour }: NonNullable<Setting["beam"]>): ThreeMesh {
  const geometry = new CylinderGeometry(1, 1, 1, 32, 1, true);
  // Only the shader opens the cone, so even a bounds check of every vertex sees just the tip.
  const positions = geometry.getAttribute("position");
  for (let i = 0; i < positions.count; i++) positions.setXYZ(i, 0, from, 0);
  const drift = { value: 0 };
  const material = new ShaderMaterial({
    transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false,
    uniforms: { lampsOn: HOUR.lamps, tint: { value: new Color(colour) }, radius: { value: radius }, drift },
    vertexShader: `
      uniform float radius;
      varying float rise, across;
      void main() {
        rise = uv.y;
        vec3 tip = (modelViewMatrix * vec4(position, 1.0)).xyz;
        vec3 eye = isOrthographic ? vec3(0.0, 0.0, 1.0) : -tip;
        vec3 side = cross(modelViewMatrix[1].xyz, eye);
        vec3 radial = mat3(modelViewMatrix) * normal;
        across = dot(normalize(radial), side / max(length(side), 0.00001));
        vec3 offset = normal * radius * (1.0 + 4.0 * rise);
        offset.y = 1200.0 * rise;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position + offset, 1.0);
      }`,
    fragmentShader: `
      uniform float lampsOn, drift;
      uniform vec3 tint;
      varying float rise, across;
      void main() {
        if (lampsOn <= 0.0) discard;
        float core = exp(-7.0 * across * across) * (1.0 - smoothstep(0.6, 1.0, abs(across)));
        float haze = 0.95 + 0.05 * sin(83.0 * rise + 2.0 * across - drift);
        float light = core * (1.0 - rise) * (1.0 - rise) * exp(-3.0 * rise);
        gl_FragColor = vec4(tint, lampsOn * light * haze);
        #include <colorspace_fragment>
      }`,
  });
  const beam = new ThreeMesh(geometry, material);
  beam.name = "upward-beam";
  beam.userData.backdrop = true;
  beam.frustumCulled = false;
  beam.onBeforeRender = () => {
    drift.value = performance.now() * 0.00035;
  };
  return beam;
}

function towerLamps(mesh: Mesh, own?: Setting): Points {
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
    if (material !== "steelWarm" && material !== "lamp") continue;
    const [from, step, at] = copies ? [copies, 13, 9] : [positions, 3, 0];
    for (let i = 0; i < from.length; i += step) {
      const [x, y, z] = [from[i + at]!, from[i + at + 1]!, from[i + at + 2]!];
      found.set(`${material}:${Math.round(x / 20)}:${Math.sign(z)}`, [x, y, z]);
    }
  }
  if (found.size) return lamps([...found.values()], [...found.values()].flatMap(([, y]) => y > 200 ? RED : SODIUM), 3);
}

function lamps(places: [number, number, number][], colours: number[], size: number): Points {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(places.flat()), 3));
  geometry.setAttribute("color", new BufferAttribute(new Float32Array(colours), 3));
  const material = new PointsMaterial({ size, sizeAttenuation: false, vertexColors: true, toneMapped: false });
  material.visible = places.length > 0;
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
