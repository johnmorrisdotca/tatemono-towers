// Burj Khalifa: three wings on a hexagonal core, each stepping back in turn up a spiral, faced in glass with steel fins, and a steel spire.
// The steps are traced from a height diagram and photographs (NOTICE.md); the heights are the Council on Tall Buildings'.
import { Builder, type Mesh } from "../mesh.ts";
import { curtainWall, deck, louvres, mast } from "../parts/facade.ts";
import { outward, type Plan, type Point, ring, turned } from "../parts/plan.ts";
import type { Detail, Landmark } from "../types.ts";

/** The wings, by the way each points (0 is towards the front), and where each step is: up to a height, the wing reaches so far from the middle. */
const WINGS: readonly { toward: number; steps: readonly (readonly [number, number])[] }[] = [
  { toward: -60, steps: [[27, 62], [82, 54], [161, 45], [270, 38], [392, 31], [470, 28], [515, 23], [586, 17]] },
  { toward: 60, steps: [[37, 60], [104, 52], [196, 45], [309, 36], [437, 28], [537, 22], [582, 16]] },
  { toward: 180, steps: [[19, 66], [60, 57], [133, 49], [232, 41], [350, 33], [476, 25], [560, 18]] },
];
/** The floors where the plant is, as heights: dark louvred bands all round. */
const PLANT: readonly (readonly [number, number])[] = [[66, 74], [157, 168], [283, 294], [417, 428], [515, 525]];
const FLOOR = 3.65;

/** One wing seen from above: straight flanks, a shallow step, and a rounded nose, pointing along +z before it is turned. */
function wing(length: number, half: number, full: boolean): Plan {
  const nose = length - half * 0.75;
  if (!full)
    return outward([
      [-half, 0],
      [-half * 0.9, nose - 3],
      [0, length],
      [half * 0.9, nose - 3],
      [half, 0],
    ]);
  return outward([
    [-half, 0],
    [-half, nose - 6],
    [-half * 0.74, nose - 6],
    [-half * 0.74, nose],
    [-half * 0.45, length - half * 0.22],
    [0, length],
    [half * 0.45, length - half * 0.22],
    [half * 0.74, nose],
    [half * 0.74, nose - 6],
    [half, nose - 6],
    [half, 0],
  ] as Point[]);
}

function build(detail: Detail): Mesh {
  const full = detail === "full";
  const out = new Builder();
  const face = (plan: Plan, from: number, to: number, seed: number, skip?: (edge: number) => boolean): void => {
    if (to - from < 1) return;
    curtainWall(out, {
      plan,
      from,
      to,
      floor: FLOOR,
      bay: 2.7,
      glass: "glassSilver",
      mullion: { material: "aluminium", width: 0.24, depth: 0.45 },
      band: { material: "steel", height: 0.55, depth: 0.08 },
      seed,
      detail,
      ...(skip ? { skip } : {}),
    });
  };
  /** A stretch of wall with the plant floors cut out of it. */
  const storeys = (plan: Plan, from: number, to: number, seed: number): void => {
    let at = from;
    for (const [a, b] of PLANT) {
      if (b <= at || a >= to) continue;
      face(plan, at, Math.max(at, a), seed);
      louvres(out, plan, Math.max(at, a), Math.min(to, b), detail, { back: "frame", blade: "aluminium" });
      at = Math.min(to, b);
    }
    face(plan, at, to, seed);
  };

  WINGS.forEach(({ toward, steps }, w) => {
    let from = 0;
    steps.forEach(([to, length], i) => {
      const half = Math.max(8, 13.5 - i * 0.85);
      const plan = turned(wing(length, half, full), (toward * Math.PI) / 180);
      // the ground floor is taller, glazed, and set in under the floors above
      if (from === 0) {
        curtainWall(out, { plan: turned(wing(length - 1.6, half - 1.2, full), (toward * Math.PI) / 180), from: 0, to: 11, floor: 11, bay: 3, glass: "glassBlue", mullion: { material: "aluminium", width: 0.3, depth: 0.5 }, detail });
        deck(out, "aluminium", turned(wing(length + 2.5, half + 2, full), (toward * Math.PI) / 180), 12.2, 1.2);
        from = 12.2;
      }
      storeys(plan, from, to, 10 * w + i);
      // the terrace on top of the step, with its parapet
      deck(out, "aluminium", plan, to + 0.3, 0.6, 0.9);
      if (full)
        plan.forEach(([x, z], k) => {
          const [nx, nz] = plan[(k + 1) % plan.length]!;
          out.stick("steel", [x, to + 1.6, z], [nx, to + 1.6, nz], 0.14);
        });
      from = to;
    });
  });

  // the core: what is left when the wings have stopped, stepping in to the foot of the spire
  const tiers: readonly (readonly [number, number])[] = [
    [586, 17],
    [604, 14.5],
    [642, 11],
    [682, 8.4],
    [722, 6],
    [750, 4.3],
  ];
  storeys(ring(6, 18, 0), 12.2, tiers[0]![0], 77);
  for (let i = 1; i < tiers.length; i++) {
    const plan = ring(full ? 18 : 6, tiers[i]![1], i * 0.35);
    face(plan, tiers[i - 1]![0], tiers[i]![0], 90 + i);
    deck(out, "steel", plan, tiers[i]![0] + 0.4, 0.8);
  }
  // the spire: a steel pipe narrowing by stages to the tip
  mast(out, "steel", [[3.4, 750], [3.2, 764], [2.5, 765], [2.4, 784], [1.8, 785], [1.7, 803], [1.1, 804], [1.0, 818], [0.55, 819], [0.5, 828], [0.16, 828.3], [0.14, 829.8]], 0, 0, detail);
  return out.done();
}

export const burjKhalifa: Landmark = {
  id: "burj-khalifa",
  name: { en: "Burj Khalifa", ja: "ブルジュ・ハリファ" },
  place: { en: "Downtown Dubai, United Arab Emirates", ja: "アラブ首長国連邦、ドバイのダウンタウン" },
  year: 2010,
  height: 829.8,
  heights: { architectural: 828, floor: 584.5 },
  heightSource: { en: "Council on Tall Buildings and Urban Habitat: 828 m to the architectural top, 829.8 m to the tip", ja: "高層ビル・都市居住協議会（CTBUH）：建築上の高さ828m、先端まで829.8m" },
  shape: {
    licence: { en: "Made for this package (MIT), traced from a diagram and photographs", ja: "図と写真をなぞって、このパッケージで作成（MITライセンス）" },
    credit: { en: "Height diagram by Astronaut (CC BY-SA 3.0) and a photograph by Essam2K6 (CC BY-SA 4.0), Wikimedia Commons", ja: "高さの比較図：Astronaut（CC BY-SA 3.0）、写真：Essam2K6（CC BY-SA 4.0）。いずれもウィキメディア・コモンズ" },
    basedOn: { en: "The steps from the diagram, the facade from photographs", ja: "段の形は比較図、外壁は写真" },
  },
  tags: ["tower", "skyscraper", "dubai"],
  build,
};
