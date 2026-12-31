// CN Tower: a hexagonal concrete shaft braced by three tapering legs, glazed lifts in the hollows between them, the round main pod with its white radome
// ring, the small upper pod and the antenna. The outline is traced from a height diagram and photographs (NOTICE.md).
import { Builder, type Mesh } from "../mesh.ts";
import { curtainWall, mast } from "../parts/facade.ts";
import { outward, type Point, ring, turned } from "../parts/plan.ts";
import type { Detail, Landmark } from "../types.ts";
import { add, scale, type Vec3 } from "../vec.ts";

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

/** A smooth curve through the measured rows, `parts` steps to each: a concrete leg has no kinks in it. */
function eased(rows: readonly (readonly [number, number, number])[], parts: number): [number, number, number][] {
  const out: [number, number, number][] = [];
  const at = (i: number): readonly [number, number, number] => rows[Math.max(0, Math.min(rows.length - 1, i))]!;
  for (let i = 0; i + 1 < rows.length; i++)
    for (let n = 0; n < parts; n++) {
      const t = n / parts;
      const [y0, y1] = [at(i)[0], at(i + 1)[0]];
      const y = y0 + (y1 - y0) * t;
      // the slope at each end, from the rows on either side, never overshooting
      const value = (k: 1 | 2): number => {
        const [a, b] = [at(i)[k], at(i + 1)[k]];
        const slope = (j: number): number => (at(j + 1)[k] - at(j - 1)[k]) / (at(j + 1)[0] - at(j - 1)[0]);
        const [m0, m1] = [slope(i), slope(i + 1)];
        const span = y1 - y0;
        return (2 * t ** 3 - 3 * t ** 2 + 1) * a + (t ** 3 - 2 * t ** 2 + t) * span * m0 + (-2 * t ** 3 + 3 * t ** 2) * b + (t ** 3 - t ** 2) * span * m1;
      };
      out.push([y, value(1), value(2)]);
    }
  out.push([...at(rows.length - 1)] as [number, number, number]);
  return out;
}

function build(detail: Detail): Mesh {
  const full = detail === "full";
  const out = new Builder();
  const legs = full ? eased(LEGS, 4) : [LEGS[0]!, LEGS[2]!, LEGS[4]!, LEGS[6]!];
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
      out.quad("glassBlue", at(r0, y0, -1.3), at(r0, y0, 1.3), at(r1, y1, 1.3), at(r1, y1, -1.3));
      if (!full) continue;
      for (const side of [-1.4, 1.4]) out.stick("blackMetal", at(r0 + 0.3, y0, side), at(r1 + 0.3, y1, side), 0.25);
      for (let y = y0 + 4; y < y1; y += 2.3) {
        const r = r0 + ((r1 - r0) * (y - y0)) / (y1 - y0) + 0.3;
        out.stick("aluminium", at(r, y, -1.3), at(r, y, 1.3), 0.16);
      }
    }
  }

  const sides = full ? 96 : 12;
  type Skin = "concreteWarm" | "white" | "blackMetal" | "aluminium" | "louvre" | "red" | "steel";
  const round = (material: Skin, profile: readonly (readonly [number, number])[]): void => out.turned(material, profile, 0, 0, sides);
  const way = (a: number, r: number, y: number): Vec3 => [r * Math.sin(a), y, r * Math.cos(a)];
  /** A ribbed band: the metal skin, and the ribs that stand on it. */
  const ribbed = (from: number, to: number, r0: number, r1: number, count: number, material: Skin = "aluminium"): void => {
    round(material, [[r0, from], [r1, to]]);
    if (!full) return;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      out.rib(material, way(a, r0, from), way(a, r1, to), 0.22, 0.16, way(a, 1, 0));
    }
  };
  const glazing = (radius: number, from: number, to: number, seed: number): void => {
    curtainWall(out, { plan: ring(full ? 96 : radius < 10 ? 8 : 12, radius), from, to, floor: to - from, bay: 1.5, glass: "glassBronze", mullion: { material: "blackMetal", width: 0.12, depth: 0.14 }, seed, detail });
  };

  // under the pod the shaft goes on up into the ring, braced out to it
  const spokes = full ? 9 : 3;
  for (let i = 0; i < spokes; i++) {
    const a = ((i + 0.5) / spokes) * Math.PI * 2;
    out.stick("concreteWarm", way(a, 7, 324), way(a, 15.6, 336.5), 1, 1.6);
  }
  round("concreteWarm", [[7.4, 327], [7.4, 338]]);
  out.skin("louvre", [337.6, 330.6].map((y) => Array.from({ length: sides }, (_, c) => way((c / sides) * Math.PI * 2, 15.5, y))));
  round("louvre", [[7.4, 337.5], [15.6, 337.6]]);
  // the white radome, a fat ring of one smooth skin
  const tube: readonly (readonly [number, number])[] = [[15.5, 330.8], [16.6, 330.3], [17.8, 330.2], [19.1, 330.7], [20.2, 331.8], [20.7, 333.4], [20.6, 334.9], [20, 336.2], [18.9, 337.2], [17.4, 337.8], [15.5, 338]];
  out.skin("white", tube.map(([r, y]) => Array.from({ length: sides }, (_, c) => way((c / sides) * Math.PI * 2, r, y))));
  if (full) round("steel", [[15.3, 330.2], [16.6, 330.25]]);
  // the open gallery over it, with its struts, under the concrete rim of the pod
  round("louvre", [[18.2, 337.4], [18.2, 341.6]]);
  const struts = full ? 24 : 6;
  for (let i = 0; i < struts; i++) {
    const a = (i / struts) * Math.PI * 2;
    out.stick("concreteWarm", way(a, 18.9, 337.3), way(a, 21, 341.6), 0.55, 0.55);
  }
  if (full)
    for (let i = 0; i < 160; i++) {
      const a = (i / 160) * Math.PI * 2;
      out.stick("aluminium", way(a, 18.35, 337.8), way(a, 18.35, 341.4), 0.09, 0.09);
    }
  round("concreteWarm", [[18.2, 341.4], [21.4, 341.7]]);
  round("concreteWarm", [[21.4, 341.7], [21.5, 343]]);
  // two glazed floors between ribbed metal bands
  ribbed(343, 344.6, 21.5, 21.6, 150);
  glazing(21.3, 344.6, 347.2, 3);
  ribbed(347.2, 349.4, 21.6, 21.4, 150);
  glazing(21, 349.4, 352.2, 5);
  ribbed(352.2, 354.6, 21.3, 21, 150);
  // the sloping roof, the drum with its red line, and its flat top
  ribbed(354.6, 358, 20.4, 17, 130, "louvre");
  round("red", [[17, 358], [17, 359.4]]);
  ribbed(359.4, 366.4, 16.9, 16.6, 130);
  round("aluminium", [[16.6, 366.4], [5.6, 367.2]]);
  if (full) {
    round("blackMetal", [[17.2, 354.4], [21.4, 354.8]]);
    // the rail that walkers round the edge are clipped to
    for (let i = 0; i < 48; i++) {
      const [a, b] = [(i / 48) * Math.PI * 2, ((i + 1) / 48) * Math.PI * 2];
      out.stick("steel", way(a, 22.3, 357), way(b, 22.3, 357), 0.14);
      out.stick("steel", way(a, 21.2, 354.6), way(a, 22.3, 357), 0.1);
    }
  }
  // the ribbed equipment rooms clamped to the shaft over the roof
  for (const a of [0.5, 2.6, 4.7]) {
    const [u, v]: Vec3[] = [way(a, 1, 0), way(a + Math.PI / 2, 1, 0)];
    const corner = add(add(scale(u!, 4), scale(v!, -2.6)), [0, 370.5, 0]);
    out.block("aluminium", corner, scale(u!, 4), [0, 6.5, 0], scale(v!, 5.2));
    if (full) for (let k = 0; k <= 8; k++) out.stick("aluminium", add(corner, add(scale(u!, 4.05), scale(v!, (k / 8) * 5.2))), add(corner, add(scale(u!, 4.05), add(scale(v!, (k / 8) * 5.2), [0, 6.5, 0]))), 0.14, 0.14);
  }
  // the upper shaft, six-sided like the one below, and the small pod
  const low = ring(6, 5.7, 0);
  const high = ring(6, 5.2, 0);
  low.forEach(([x, z], c) => {
    const d = (c + 1) % 6;
    out.quad("concreteWarm", [x, 367, z], [low[d]![0], 367, low[d]![1]], [high[d]![0], 440, high[d]![1]], [high[c]![0], 440, high[c]![1]]);
  });
  round("concreteWarm", [[5.2, 439], [7.4, 442]]);
  glazing(7.5, 442, 445, 11);
  ribbed(445, 446.2, 7.9, 7.9, 60, "white");
  ribbed(446.2, 449.6, 7.6, 4.6, 40, "white");
  // the antenna: four white lengths, each thinner, with red and black rings where they join, and a red tip
  mast(out, "white", [[4.5, 449.6], [4.4, 494], [3.2, 495.5], [3.15, 510.5], [1.7, 512], [1.65, 529], [1.4, 530.5], [1.35, 545]], 0, 0, detail, 24);
  for (const [radius, y] of [
    [4.45, 493.4],
    [3.25, 509.8],
    [1.75, 528.4],
  ] as const) {
    round("red", [[radius, y], [radius, y + 1.8]]);
    round("blackMetal", [[radius + 0.15, y + 1.8], [radius + 0.15, y + 2.4]]);
  }
  mast(out, "red", [[1, 545], [0.9, 552], [0.2, 553.3]], 0, 0, detail);
  // the low base building round the foot
  out.prism("concreteWarm", ring(6, 30, Math.PI / 6), 0, 9);
  if (full) curtainWall(out, { plan: ring(6, 30.4, Math.PI / 6), from: 1, to: 7.5, floor: 6.5, bay: 3, glass: "glassBlue", mullion: { material: "aluminium", width: 0.2, depth: 0.3 }, seed: 13, detail });
  return out.done();
}

export const cnTower: Landmark = {
  id: "cn-tower",
  name: { en: "CN Tower", ja: "CNタワー" },
  place: { en: "Toronto, Ontario, Canada", ja: "カナダ・オンタリオ州トロント" },
  year: 1976,
  height: 553.3,
  heights: { architectural: 553.3, roof: 457.2 },
  heightSource: { en: "The CN Tower's own site: 553.33 m in all; Wikipedia: the roof at 457.2 m", ja: "CNタワー公式サイト：全高553.33m。屋根457.2mはウィキペディア英語版の記事「CN Tower」" },
  at: { lon: -79.3871, lat: 43.6426 },
  turn: 106,
  shape: {
    licence: { en: "Made for this package (MIT), traced from a diagram and photographs", ja: "比較図と写真をなぞって、このパッケージ用に作成（MITライセンス）" },
    credit: { en: "Height diagram by Astronaut (CC BY-SA 3.0); photographs by Taxiarchos228 (Free Art License) and Maksim Sokolov (CC BY-SA 4.0)", ja: "高さの比較図：Astronaut（CC BY-SA 3.0）。写真：Taxiarchos228（Free Art License）、Maksim Sokolov（CC BY-SA 4.0）" },
    basedOn: { en: "The outline from the diagram, the legs, lifts and pods from photographs", ja: "輪郭は比較図、脚・エレベーター・展望台は写真" },
  },
  tags: ["tower", "observation", "toronto"],
  status: "real",
  setting: { surroundings: "waterfront", light: "crown", lamp: "#ff1e46", from: 0 },
  build,
};
