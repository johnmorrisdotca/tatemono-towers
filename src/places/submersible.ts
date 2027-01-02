import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail } from "../types.ts";

/**
 * A small inspection sub on a pair of skids, with its bow towards +z.
 * Its dimensions and layout are design choices for the imaginary base.
 *
 * @example
 * ```ts
 * import { submersible } from "@johnmorrisdotca/tatemono-towers/places/base";
 * console.log(submersible("light").groups.length);
 * ```
 */
export function submersible(detail: Detail = "full"): Mesh {
  const out = new Builder();
  const full = detail === "full";
  const points = full ? 40 : 16;
  const ring = (z: number, radius: number, y = 1.42): Vec3[] =>
    Array.from({ length: points }, (_, i) => {
      const t = i * Math.PI * 2 / points;
      return [radius * Math.cos(t), y + radius * Math.sin(t), z];
    });
  const hull = (profile: [number, number][], color: "gilt" | "blackMetal" | "glassBlue" | "steel") => {
    out.skin(color, profile.map(([z, r]) => ring(z, r)), { closed: true, flip: true });
  };
  hull([[-3.6, .18], [-3.22, .57], [-2.5, .98], [-1.4, 1.09], [1.88, 1.09], [2.32, 1.02]], "gilt");
  hull([[2.32, 1.02], [2.45, 1.015], [2.53, .96]], "blackMetal");
  hull([[2.53, .96], [2.85, .91], [3.17, .72], [3.39, .45], [3.52, .09]], "glassBlue");
  hull([[3.52, .09], [3.54, .001]], "steel");
  hull([[-3.62, .001], [-3.6, .18]], "blackMetal");
  for (const z of [-2.34, -.82, 1.5, 2.3]) {
    const r = z === -2.34 ? 1.025 : z === 2.3 ? 1.04 : 1.105;
    hull([[z - .035, r - .022], [z - .035, r], [z + .035, r], [z + .035, r - .022]], "steel");
  }
  for (const side of [-1, 1]) {
    const x = .84 * side;
    out.stick("blackMetal", [x, .09, -2.5], [x, .09, 2.5], .19, .18);
    for (const z of [-1.95, 1.75]) out.stick("steel", [x, .17, z], [side * .58, .68, z], .12);
    out.stick("steel", [x, .09, 2.5], [x, .28, 2.77], .19, .18);
    out.stick("steel", [x, .09, -2.5], [x, .28, -2.77], .19, .18);
    out.tube("blackMetal", [side * 1.08, 1.36, -.92], [side * 1.08, 1.36, 1.56], .16);
    for (const z of [-.9, 1.5]) out.stick("steel", [side * .88, 1.36, z], [side * 1.28, 1.36, z], .08);
    out.tube("blackMetal", [side * 1.04, 1.36, 1.98], [side * 1.04, 1.36, 2.52], .29);
    out.tube("glassLit", [side * 1.04, 1.36, 2.52], [side * 1.04, 1.36, 2.55], .254);
    out.tube("steel", [side * .64, 1.42, -2.46], [side * 1.2, 1.42, -2.46], .16);
    out.tube("blackMetal", [side * 1.16, 1.42, -2.94], [side * 1.16, 1.42, -2.1], .66);
    for (let j = 0; j < 4; j++) {
      const t = j * Math.PI / 2;
      out.stick("steel", [side * 1.16, 1.42, -2.96],
        [side * 1.16 + .26 * Math.sin(t), 1.42 + .26 * Math.cos(t), -3.05], .08, .04);
    }
    if (full) {
      for (const z of [-1.7, -.4, .9]) {
        out.tube("steel", [side * 1.004, 1.6, z], [side * 1.102, 1.6, z], .35);
        out.tube("glassDeep", [side * 1.1, 1.6, z], [side * 1.111, 1.6, z], .28);
      }
      for (const z of [-2.25, -.82, 1.5]) {
        out.stick("steel", [side * .34, 2.44, z], [side * .34, 2.61, z], .035);
      }
      out.tube("steel", [side * .34, 2.61, -2.25], [side * .34, 2.61, 1.5], .045);
    }
  }
  out.turned("blackMetal", [[.62, 2.36], [.62, 2.54], [.52, 2.59], [.01, 2.59]], 0, .4, points);
  out.turned("steel", [[.42, 2.6], [.42, 2.65], [.01, 2.65]], 0, .4, points);
  out.stick("steel", [-.4, 2.68, .4], [.4, 2.68, .4], .055);
  out.tube("blackMetal", [0, 2.44, -1.85], [0, 3.2, -1.85], .045);
  out.tube("red", [0, 3.2, -1.85], [0, 3.32, -1.85], .12);
  return out.done();
}
