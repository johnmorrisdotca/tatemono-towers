// A person 1.8 m tall, to stand beside a landmark for scale. A plain figure with no face.
import { Builder, type Mesh } from "../mesh.ts";
import type { Vec3 } from "../vec.ts";
import type { Detail, Landmark } from "../types.ts";

function build(detail: Detail): Mesh {
  const out = new Builder();
  const segs = detail === "full" ? 20 : 8;
  /** A rounded limb from a to b, thinner at b. */
  const limb = (a: Vec3, b: Vec3, r0: number, r1: number): void => {
    const rows: Vec3[][] = [];
    for (const [t, r] of [[0, 0.02], [0.04, r0 * 0.85], [0.15, r0], [0.85, r1], [0.96, r1 * 0.85], [1, 0.02]] as const)
      rows.push(Array.from({ length: segs }, (_, c): Vec3 => {
        const angle = (c / segs) * Math.PI * 2;
        return [a[0] + (b[0] - a[0]) * t + r * Math.sin(angle), a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t + r * Math.cos(angle)];
      }));
    out.skin("person", a[1] > b[1] ? rows.reverse() : rows);
  };
  for (const side of [-1, 1]) {
    limb([side * 0.11, 0, 0], [side * 0.1, 0.92, 0], 0.065, 0.095);
    limb([side * 0.3, 0.74, 0.02], [side * 0.22, 1.45, 0], 0.035, 0.065);
    limb([side * 0.11, 0, -0.02], [side * 0.12, 0.05, 0.14], 0.06, 0.04);
  }
  out.turned("person", [[0.02, 0.84], [0.17, 0.9], [0.14, 1.08], [0.2, 1.38], [0.18, 1.47], [0.06, 1.52], [0.055, 1.56], [0.11, 1.62], [0.125, 1.68], [0.1, 1.76], [0.02, 1.8]], 0, 0, segs);
  return out.done();
}

export const person: Landmark = {
  id: "person",
  name: { en: "A person, 1.8 m", ja: "人（1.8m）" },
  place: { en: "For scale", ja: "大きさの目安" },
  year: 0,
  height: 1.8,
  heightSource: { en: "A round size", ja: "きりのよい数値" },
  shape: {
    licence: { en: "Drawn for this package (MIT)", ja: "このパッケージ用に作成（MITライセンス）" },
    credit: { en: "Our own design", ja: "独自のデザイン" },
    basedOn: { en: "A plain figure", ja: "簡略化した人の形" },
  },
  tags: ["scale"],
  status: "real",
  build,
};
