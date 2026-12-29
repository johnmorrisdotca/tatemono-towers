// CN Tower: a hexagonal concrete shaft braced by three tapering legs, glazed lifts in the hollows between them, the round main pod with its white radome
// ring, the small upper pod and the antenna. The outline is traced from a height diagram and photographs (NOTICE.md).
import { Builder, type Mesh } from "../mesh.ts";
import { curtainWall, mast } from "../parts/facade.ts";
import { outward, type Point, ring, turned } from "../parts/plan.ts";
import type { Detail, Landmark } from "../types.ts";

/** How far a leg reaches from the middle, and how thick it is at its end, going up: [height, reach, thickness]. */
const LEGS: readonly (readonly [number, number, number])[] = [
  [0, 34, 8],
  [20, 29, 7.4],
  [55, 22, 6.4],
  [100, 17.2, 5.4],
  [175, 13.6, 4.4],
  [252, 11.4, 3.8],
  [327, 9.4, 3.4],
];
/** The core's radius at the same heights. */
const CORE: readonly (readonly [number, number])[] = [
  [0, 14],
  [100, 10.2],
  [175, 8.8],
  [252, 8],
  [327, 7.4],
];

function build(detail: Detail): Mesh {
  const full = detail === "full";
  const out = new Builder();
  const legs = full ? LEGS : [LEGS[0]!, LEGS[2]!, LEGS[4]!, LEGS[6]!];
  for (let k = 0; k < 3; k++) {
    const angle = (Math.PI / 3) * (2 * k + 1);
    // a leg: from the core out to a flat end, narrowing as it rises
    const rows = legs.map(([y, reach, thick]) =>
      turned(
        outward([
          [-thick * 0.8, 3],
          [-thick / 2, reach - 1],
          [-thick / 4, reach],
          [thick / 4, reach],
          [thick / 2, reach - 1],
          [thick * 0.8, 3],
        ] as Point[]),
        angle,
      ).map(([x, z]): [number, number, number] => [x, y, z]),
    );
    // each face is its own skin, so that its edges stay sharp
    for (let c = 0; c < rows[0]!.length; c++) {
      const next = (c + 1) % rows[0]!.length;
      for (let r = 0; r + 1 < rows.length; r++) {
        // the concrete was poured in lifts, and each dried a shade of its own
        const [a0, b0, b1, a1] = [rows[r]![c]!, rows[r]![next]!, rows[r + 1]![next]!, rows[r + 1]![c]!];
        const lifts = full ? Math.ceil((a1[1] - a0[1]) / 9) : 1;
        for (let n = 0; n < lifts; n++) {
          const up = (from: typeof a0, to: typeof a0, t: number): [number, number, number] => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t];
          const shade = (c === 2 ? 1.04 : 1) * (full ? 1 + 0.025 * Math.sin((r * 37 + n) * 2.3) : 1);
          out.quad("concreteWarm", up(a0, a1, n / lifts), up(b0, b1, n / lifts), up(b0, b1, (n + 1) / lifts), up(a0, a1, (n + 1) / lifts), shade);
        }
      }
    }
  }
  // the core between them, a hexagon with a face towards each hollow
  for (let i = 0; i + 1 < CORE.length; i++) {
    const [[y0, r0], [y1, r1]] = [CORE[i]!, CORE[i + 1]!];
    const low = ring(6, r0, Math.PI / 6);
    const high = ring(6, r1, Math.PI / 6);
    low.forEach(([x, z], c) => {
      const d = (c + 1) % 6;
      out.quad("concreteWarm", [x, y0, z], [low[d]![0], y0, low[d]![1]], [high[d]![0], y1, high[d]![1]], [high[c]![0], y1, high[c]![1]], 0.9);
    });
    // the glazed lift shafts, one up the middle of each hollow
    for (let k = 0; k < 3; k++) {
      const a = (Math.PI * 2 * k) / 3;
      const at = (r: number, y: number, side: number): [number, number, number] => [Math.sin(a) * r * 0.92 + Math.cos(a) * side, y, Math.cos(a) * r * 0.92 - Math.sin(a) * side];
      out.quad("glassBronze", at(r0, y0, -1.3), at(r0, y0, 1.3), at(r1, y1, 1.3), at(r1, y1, -1.3));
      if (!full) continue;
      for (const side of [-1.4, 1.4]) out.stick("blackMetal", at(r0 + 0.3, y0, side), at(r1 + 0.3, y1, side), 0.25);
      for (let y = y0 + 4; y < y1; y += 4.5) {
        const r = r0 + ((r1 - r0) * (y - y0)) / (y1 - y0) + 0.3;
        out.stick("aluminium", at(r, y, -1.3), at(r, y, 1.3), 0.18);
      }
    }
  }

  const sides = full ? 48 : 12;
  const round = (material: "concreteWarm" | "white" | "blackMetal" | "aluminium" | "red", profile: readonly (readonly [number, number])[]): void => out.turned(material, profile, 0, 0, sides);
  const glazing = (radius: number, from: number, to: number, seed: number): void => {
    curtainWall(out, { plan: ring(full ? 48 : 12, radius), from, to, floor: to - from, bay: 2.4, glass: "glassBronze", mullion: { material: "blackMetal", width: 0.14, depth: 0.15 }, seed, detail });
  };
  // the main pod: the white radome ring, the two glazed floors between white rims, the dark roof and the drum on top with its red line
  round("concreteWarm", [[7.6, 320], [10, 326], [15, 328]]);
  round("white", [[15, 328], [17.6, 328.6], [19.3, 329.9], [20.3, 331.8], [20.6, 334.4], [20.4, 337], [19.5, 339.3], [17.8, 341], [15.5, 342]]);
  round("blackMetal", [[15.5, 342], [18.6, 343.5]]);
  round("white", [[18.6, 343.5], [21, 344], [21, 345.2], [19.6, 345.6]]);
  glazing(19.8, 345.6, 348.6, 3);
  round("white", [[19.8, 348.6], [21.4, 349], [21.4, 350.6], [20, 351]]);
  glazing(20.4, 351, 354, 5);
  round("white", [[20.4, 354], [21.4, 354.6], [21.4, 355.8], [19.4, 356.5]]);
  round("blackMetal", [[19.4, 356.5], [16.6, 361]]);
  round("white", [[16.6, 361], [16.6, 363]]);
  round("red", [[16.65, 363], [16.65, 364.2]]);
  round("white", [[16.6, 364.2], [16.4, 368], [8, 369], [5.6, 369.5]]);
  if (full) {
    for (let i = 0; i < 48; i++) {
      const [a, b] = [(i / 48) * Math.PI * 2, ((i + 1) / 48) * Math.PI * 2];
      out.stick("aluminium", [21.6 * Math.sin(a), 357, 21.6 * Math.cos(a)], [21.6 * Math.sin(b), 357, 21.6 * Math.cos(b)], 0.15);
      out.stick("aluminium", [19.6 * Math.sin(a), 356.5, 19.6 * Math.cos(a)], [21.6 * Math.sin(a), 357, 21.6 * Math.cos(a)], 0.12);
    }
    // the dish housings on the pod's roof
    for (const a of [0.4, 2.1, 3.9, 5.3]) out.box("white", [6 * Math.sin(a) - 1.2, 369, 6 * Math.cos(a) - 1.2], [6 * Math.sin(a) + 1.2, 374, 6 * Math.cos(a) + 1.2]);
  }
  // the upper shaft, the small pod, and the antenna with its red bands
  round("concreteWarm", [[5.6, 369], [5.1, 439]]);
  round("aluminium", [[5.1, 439], [7.4, 441.5]]);
  glazing(7.4, 441.5, 444.5, 11);
  round("white", [[7.4, 444.5], [7.8, 445.5], [4.6, 450]]);
  mast(out, "white", [[4.1, 450], [4, 488], [3.1, 490.5], [3, 504], [1.9, 506.5], [1.8, 524], [1.4, 526], [1.3, 543]], 0, 0, detail);
  for (const [radius, y] of [
    [4.05, 486],
    [3.05, 503],
    [1.85, 522.5],
  ] as const)
    round("red", [[radius, y], [radius, y + 2.4]]);
  mast(out, "red", [[0.9, 543], [0.8, 551], [0.2, 553.3]], 0, 0, detail);
  // the low base building round the foot
  out.prism("concreteWarm", ring(6, 30, Math.PI / 6), 0, 9);
  if (full) curtainWall(out, { plan: ring(6, 30.4, Math.PI / 6), from: 1, to: 7.5, floor: 6.5, bay: 3, glass: "glassBlue", mullion: { material: "aluminium", width: 0.2, depth: 0.3 }, seed: 13, detail });
  return out.done();
}

export const cnTower: Landmark = {
  id: "cn-tower",
  name: { en: "CN Tower", ja: "CNタワー" },
  place: { en: "Toronto, Ontario, Canada", ja: "カナダ、オンタリオ州トロント" },
  year: 1976,
  height: 553.3,
  heights: { architectural: 553.3, roof: 457.2 },
  heightSource: { en: "Wikipedia, CN Tower: 553.3 m in all, the roof at 457.2 m", ja: "ウィキペディア英語版の記事「CN Tower」：全高553.3m、屋根457.2m" },
  shape: {
    licence: { en: "Made for this package (MIT), traced from a diagram and photographs", ja: "図と写真をなぞって、このパッケージで作成（MITライセンス）" },
    credit: { en: "Height diagram by Astronaut (CC BY-SA 3.0) and a photograph by Taxiarchos228 (Free Art License), Wikimedia Commons", ja: "高さの比較図：Astronaut（CC BY-SA 3.0）、写真：Taxiarchos228（Free Art License）。いずれもウィキメディア・コモンズ" },
    basedOn: { en: "The outline from the diagram, the legs, lifts and pods from photographs", ja: "輪郭は比較図、支え・エレベーター・展望台は写真" },
  },
  tags: ["tower", "observation", "toronto"],
  build,
};
