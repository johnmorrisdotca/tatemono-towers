import { Builder, type Vec3, type Mesh } from "../mesh.ts";
import type { Detail } from "../types.ts";

/**
 * An original lagoon canoe with an outrigger and two seats. The hull runs
 * along z, the bow points to +z and the waterline is y = 0.
 *
 * @example
 * ```ts
 * import { villageBoat } from "@johnmorrisdotca/tatemono-towers/places/village";
 * console.log(villageBoat().groups.length);
 * ```
 */
export function villageBoat(detail: Detail = "full"): Mesh {
  const out = new Builder();
  const sides = [-1, 1];
  const ends = [-3.1, -2.86, -2.24, -1.45, -.72, 0, .72, 1.45, 2.24, 2.86, 3.1];
  const gunwale = (z: number, side: number): Vec3 => [
    side * (.07 + .55 * Math.cos(z * Math.PI / 6.2)), .34 + .55 * (z / 3.1) ** 4, z,
  ];
  const hull = ends.map((z): Vec3[] => {
    const [w, y] = gunwale(z, 1);
    const keel = y - .6 * Math.cos(z * Math.PI / 6.2) - .09;
    return [[-w, y, z], [-w * .8, y - .21, z], [-w * .42, keel + .1, z],
      [0, keel, z], [w * .42, keel + .1, z], [w * .8, y - .21, z], [w, y, z]];
  });
  out.skin("copperDark", hull);
  out.skin("ironDeck", hull.map(row => row.map(([x, y, z]): Vec3 => [x * .94, y + .034, z])).reverse());
  for (const side of sides) {
    for (let i = 1; i < ends.length; i++) {
      const a = gunwale(ends[i - 1], side), b = gunwale(ends[i], side);
      out.stick("ironHigh", a, b, .07, .08);
      out.stick("gilt", [a[0], a[1] - .095, a[2]], [b[0], b[1] - .095, b[2]], .024, .02);
    }
    const z = side * 3.1;
    out.stick("ironHigh", [-.08, .89, z], [.08, .89, z], .08);
    out.stick("ironHigh", [0, .79, z], [0, 1.02, z], .05);
  }
  for (const z of [-1.9, -.86, .86, 1.9]) {
    const w = gunwale(z, 1)[0];
    out.block("ironHigh", [-w, .21, z - .14], [w * 2, 0, 0], [0, .06, 0], [0, 0, .28]);
    if (detail === "full") {
      for (const side of sides) out.stick("ironDeck", [side * w, .26, z], [side * .21, -.14, z], .045);
    }
  }
  for (const z of [-1.15, 1.15]) {
    out.stick("ironHigh", [-.55, .39, z], [1.84, .39, z], .08);
    out.stick("ironDeck", [1.75, .4, z], [1.75, .04, z], .07);
    out.stick("ironDeck", [1.5, .39, z], [1.75, .06, z], .035);
  }
  out.tube("red", [1.75, .01, -2.4], [1.75, .01, 2.4], .23);
  for (const z of [-2.4, 2.4]) out.stick("red", [1.75, .01, z], [1.75, .23, z * 1.14], .18);
  out.stick("ironHigh", [-.4, .32, -1.95], [.45, .37, .8], .045);
  out.stick("ironDeck", [.45, .37, .8], [.61, .39, 1.33], .24, .032);
  return out.done();
}
