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

/** One wing seen from above: straight flanks, a shallow step, and a round nose, pointing along +z before it is turned. */
function wing(length: number, half: number, full: boolean): Plan {
  const bulb = half * 0.76;
  const nose = length - bulb;
  const arc = (from: number, to: number, steps: number): Point[] =>
    Array.from({ length: steps + 1 }, (_, i): Point => {
      const a = from + ((to - from) * i) / steps;
      return [bulb * Math.sin(a), nose + bulb * Math.cos(a)];
    });
  if (!full) return outward([[-half, 0], [-half * 0.9, nose - 3], ...arc(-Math.PI / 3, Math.PI / 3, 2), [half * 0.9, nose - 3], [half, 0]]);
  return outward([[-half, 0], [-half, nose - 6], [-bulb, nose - 6], ...arc(-Math.PI / 2, Math.PI / 2, 14), [bulb, nose - 6], [half, nose - 6], [half, 0]]);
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
      far: { glass: "farSlate", line: "farSlateLine", columns: 5, share: 0.3 },
      // the polished fins are what one sees; the floor lines are fine joints behind them
      mullion: { material: "aluminium", width: 0.1, depth: 0.18 },
      fin: { material: "steel", width: 0.3, depth: 0.55, every: 1 },
      band: { material: "aluminium", height: 0.32, depth: 0.04 },
      seed,
      // the flanks and the steps back stand in the shade of the wing beside them; the round nose stands clear
      tint: (edge) => {
        const [[x0, z0], [x1, z1]] = [plan[edge]!, plan[(edge + 1) % plan.length]!];
        const long = Math.hypot(x1 - x0, z1 - z0);
        return long > 5 ? 0.82 : 1;
      },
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
      louvres(out, plan, Math.max(at, a), Math.min(to, b), detail, { back: "blackMetal", blade: "louvre" }, 0.6, { material: "louvre", width: 0.22, depth: 0.55, bay: 2.7 });
      at = Math.min(to, b);
    }
    face(plan, at, to, seed);
  };

  WINGS.forEach(({ toward, steps }, w) => {
    let from = 0;
    steps.forEach(([to, length], i) => {
      const half = Math.max(8, 13.5 - i * 0.85);
      const plan = turned(wing(length, half, full), (toward * Math.PI) / 180);
      // the foot: two glazed terraces that reach out past the wing, under flat canopies
      if (from === 0) {
        const foot = (more: number, wider: number): Plan => turned(wing(length + more, half + wider, full), (toward * Math.PI) / 180);
        for (const [more, wider, low, high] of [
          [15, 7, 0, 9],
          [6, 3, 9, 17],
        ] as const) {
          curtainWall(out, { plan: foot(more, wider), from: low, to: high, floor: 4.3, bay: 3, glass: "glassBlue", mullion: { material: "aluminium", width: 0.2, depth: 0.35 }, band: { material: "white", height: 0.5, depth: 0.4 }, seed: 31 + w, detail });
          deck(out, "aluminium", foot(more + 2.2, wider + 1.6), high + 0.8, 0.8);
        }
        from = 17.8;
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

  // low buildings between the wings, and the entrance's curved canopy at the front
  for (const [turn, far, wide, high] of [
    [0, 50, 15, 13],
    [120, 54, 17, 10],
    [240, 54, 17, 10],
  ] as const) {
    const a = (turn * Math.PI) / 180;
    const [x, z] = [Math.sin(a) * far, Math.cos(a) * far];
    const plan = ring(full ? 24 : 6, wide, a, x, z);
    curtainWall(out, { plan, from: 0, to: high, floor: 4.3, bay: 3, glass: "glassBlue", mullion: { material: "aluminium", width: 0.2, depth: 0.3 }, band: { material: "white", height: 0.6, depth: 0.5 }, seed: 40 + turn, detail });
    deck(out, "white", ring(full ? 24 : 6, wide + 2.5, a, x, z), high + 0.8, 0.8);
  }
  deck(out, "aluminium", ring(full ? 24 : 6, 14, 0, 0, 72), 8, 0.6);
  if (full) for (const x of [-9, -3, 3, 9]) out.stick("steel", [x, 0, 78], [x, 7.6, 78], 0.5);

  // the core: what is left when the wings have stopped, stepping in to the foot of the spire
  const tiers: readonly (readonly [number, number])[] = [
    [586, 17],
    [604, 14.5],
    [642, 11],
    [682, 8.4],
    [722, 6],
    [750, 4.3],
  ];
  storeys(ring(6, 18, 0), 17.8, tiers[0]![0], 77);
  for (let i = 1; i < tiers.length; i++) {
    // far off a side under five metres is not drawn, so the narrowest tier takes fewer of them
    const plan = ring(full ? 18 : tiers[i]![1] < 5 ? 4 : 6, tiers[i]![1], i * 0.35);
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
  place: { en: "Downtown Dubai, United Arab Emirates", ja: "アラブ首長国連邦・ドバイのダウンタウン地区" },
  year: 2010,
  height: 829.8,
  heights: { architectural: 828, floor: 584.5 },
  heightSource: { en: "Council on Tall Buildings and Urban Habitat: 828 m to the architectural top, 829.8 m to the tip", ja: "高層ビル・都市居住協議会（CTBUH）：建築上の高さ828m、先端まで829.8m" },
  at: { lon: 55.2742, lat: 25.1972 },
  turn: 127,
  shape: {
    licence: { en: "Made for this package (MIT), traced from a diagram and photographs", ja: "比較図と写真をなぞって、このパッケージ用に作成（MITライセンス）" },
    credit: { en: "Height diagram by Astronaut (CC BY-SA 3.0); photographs by Essam2K6 (CC BY-SA 4.0), Vincent Eisfeld and Donaldytong (CC BY-SA 3.0)", ja: "高さの比較図：Astronaut（CC BY-SA 3.0）。写真：Essam2K6（CC BY-SA 4.0）、Vincent Eisfeld、Donaldytong（CC BY-SA 3.0）" },
    basedOn: { en: "The steps from the diagram, the facade from photographs", ja: "段の形は比較図、外壁は写真" },
  },
  tags: ["tower", "skyscraper", "dubai"],
  status: "real",
  setting: { surroundings: "city", light: "crown", lamp: "#f2f6ff", from: 0 },
  build,
};
