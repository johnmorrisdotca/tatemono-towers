// The undersea base hangar, an imaginary building. Metres, y up, the foot of the slab at 0, the floor at 0.4, the gate towards +z.
// Every part is a repeated box or face, so the hall costs one draw for each material. Pure: no three.js.
import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";

/**
 * How much to build: every part, or a light form with the same walls, openings, pillars and walkways.
 *
 * @example
 * ```ts
 * import { type Detail, baseHall } from "@johnmorrisdotca/tatemono-towers/places/base";
 *
 * const detail: Detail = "light";
 * console.log(baseHall(detail).groups.length);
 * ```
 */
export type Detail = "full" | "light";

/**
 * The hangar's id and its name in English and Japanese.
 *
 * @example
 * ```ts
 * import { base } from "@johnmorrisdotca/tatemono-towers/places/base";
 *
 * console.log(base.name.en, base.name.ja);
 * ```
 */
export const base = { id: "base", name: { en: "The Flooded Base", ja: "沈んだ基地" } } as const;

const HALF_WIDTH = 30;
const HALF_LENGTH = 85;
const FLOOR = 0.4;
const EAVE = 19;
const RIDGE = 23;
const DECK = 7;
const PILLAR_X = 20;
const PILLAR_Z: readonly number[] = Array.from({ length: 12 }, (_, i) => -77 + i * 14);
const BAY_Z: readonly number[] = Array.from({ length: 11 }, (_, i) => -70 + i * 14);
const SKYLIGHT_Z: readonly number[] = [-56, -28, 0, 28, 56];
/** Where each stair starts; it climbs towards +z. */
const STAIR_Z: readonly number[] = [-60, 40];
const SIDES = [-1, 1] as const;

/** The underside of the roof above x. */
const roofY = (x: number): number => RIDGE - ((RIDGE - EAVE) * Math.abs(x)) / HALF_WIDTH;

/**
 * Where things are in the hall, in metres: the pillars as [x, z], the holes in the roof, and places kept clear for a camera,
 * for tanks standing on the floor and for a small submersible (`size` is width, height, length).
 *
 * @example
 * ```ts
 * import { baseLayout } from "@johnmorrisdotca/tatemono-towers/places/base";
 *
 * console.log(baseLayout.pillars.length, baseLayout.skylights.length, baseLayout.cameras[0]!.position);
 * ```
 */
export const baseLayout = {
  floor: FLOOR,
  pillars: PILLAR_Z.flatMap((z) => SIDES.map((s): [number, number] => [s * PILLAR_X, z])),
  skylights: SKYLIGHT_Z.flatMap((z) =>
    SIDES.map((s) => ({ x: (s < 0 ? [-12, -4] : [4, 12]) as [number, number], z: [z - 4, z + 4] as [number, number] })),
  ),
  cameras: [
    { name: "outside the gate", position: [0, 5, 105] as Vec3, target: [0, 7, 40] as Vec3 },
    { name: "swimming lane", position: [0, 4, 70] as Vec3, target: [0, 7, -40] as Vec3 },
    { name: "under the trusses", position: [-12, 17.4, 10] as Vec3, target: [6, 11, -28] as Vec3 },
    { name: "side walkway", position: [26, 8.7, 2] as Vec3, target: [0, 8, -28] as Vec3 },
    { name: "rear walkway", position: [0, 8.7, -81.5] as Vec3, target: [0, 7, 20] as Vec3 },
  ],
  tanks: [-50, 0, 50].flatMap((z) => SIDES.map((s): Vec3 => [s * 15, FLOOR, z])),
  submersible: { position: [0, FLOOR, -50] as Vec3, size: [5, 4, 9] as Vec3 },
};

/** A box from its low corner to its high corner, as a repeated part. */
function cube(b: Builder, material: MaterialName, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, shade = 1): void {
  b.block(material, [x0, y0, z0], [x1 - x0, 0, 0], [0, y1 - y0, 0], [0, 0, z1 - z0], shade);
}

/** A box given by its distances from the aisle, on the side s. */
function flank(b: Builder, material: MaterialName, s: number, near: number, far: number, y0: number, y1: number, z0: number, z1: number, shade = 1): void {
  cube(b, material, Math.min(s * near, s * far), y0, z0, Math.max(s * near, s * far), y1, z1, shade);
}

/** A rivet head on a face across x, standing out towards `out`. */
const rivetX = (b: Builder, x: number, y: number, z: number, out: number): void => cube(b, "steel", Math.min(x, x + out * 0.05), y - 0.045, z - 0.045, Math.max(x, x + out * 0.05), y + 0.045, z + 0.045);

/** A rivet head on a face across z, standing out towards `out`. */
const rivetZ = (b: Builder, x: number, y: number, z: number, out: number): void => cube(b, "steel", x - 0.045, y - 0.045, Math.min(z, z + out * 0.05), x + 0.045, y + 0.045, Math.max(z, z + out * 0.05));

/** A handrail whose posts stand on the line from a to c and are footed a little below it. */
function handrail(b: Builder, a: Vec3, c: Vec3, full: boolean): void {
  const length = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
  const posts = Math.max(1, Math.ceil(length / (full ? 1.4 : 2.8)));
  for (let i = 0; i <= posts; i++) {
    const t = i / posts;
    const [x, y, z] = [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, a[2] + (c[2] - a[2]) * t];
    b.stick("rail", [x, y - 0.2, z], [x, y + 1.1, z], 0.07);
  }
  for (const height of full ? [1.1, 0.6, 0.12] : [1.1, 0.6]) b.stick("rail", [a[0], a[1] + height, a[2]], [c[0], c[1] + height, c[2]], height === 1.1 ? 0.1 : 0.06);
}

interface Hole {
  u0: number;
  u1: number;
  v0: number;
  v1: number;
}

/** Fills a wall round its holes: u runs along the wall, v goes up. */
function pierced(u0: number, u1: number, v0: number, v1: number, holes: readonly Hole[], place: (u0: number, u1: number, v0: number, v1: number) => void): void {
  const cuts = [...new Set([u0, u1, ...holes.flatMap((h) => [h.u0, h.u1])])].sort((p, q) => p - q);
  for (let i = 0; i + 1 < cuts.length; i++) {
    const [left, right] = [cuts[i]!, cuts[i + 1]!];
    const middle = (left + right) / 2;
    let low = v0;
    for (const hole of holes.filter((h) => h.u0 < middle && h.u1 > middle).sort((p, q) => p.v0 - q.v0)) {
      if (hole.v0 > low) place(left, right, low, hole.v0);
      low = hole.v1;
    }
    if (v1 > low) place(left, right, low, v1);
  }
}

/** A glazed window in a wall that faces along `axis`, its middle plane at `at`. */
function glazing(b: Builder, axis: "x" | "z", at: number, hole: Hole, full: boolean): void {
  const { u0, u1, v0, v1 } = hole;
  const p = (u: number, v: number): Vec3 => (axis === "x" ? [at, v, u] : [u, v, at]);
  const bars = full ? 4 : 2;
  for (let i = 0; i <= bars; i++) {
    const u = u0 + ((u1 - u0) * i) / bars;
    b.stick("frame", p(u, v0), p(u, v1), 0.16);
  }
  for (const v of full ? [v0, (v0 + v1) / 2, v1] : [v0, v1]) b.stick("frame", p(u0, v), p(u1, v), 0.18);
  const [w, h] = [u1 - u0, v1 - v0];
  if (axis === "x") {
    b.pane("glass", [at + 0.02, v0, u1], [0, 0, -w], [0, h, 0]);
    b.pane("glass", [at - 0.02, v0, u0], [0, 0, w], [0, h, 0]);
  } else {
    b.pane("glass", [u0, v0, at + 0.02], [w, 0, 0], [0, h, 0]);
    b.pane("glass", [u1, v0, at - 0.02], [-w, 0, 0], [0, h, 0]);
  }
}

/** The slab, and over all of it the floor finish with the swimming lane marked flush in it. */
function floor(b: Builder, full: boolean): void {
  cube(b, "concrete", -HALF_WIDTH, 0, -HALF_LENGTH, HALF_WIDTH, 0.3, HALF_LENGTH, 0.85);
  const strips: [number, number, MaterialName][] = [
    [-30, -8.3, "paving"],
    [-8.3, -8, "gilt"],
    [-8, 8, "graniteDark"],
    [8, 8.3, "gilt"],
    [8.3, 30, "paving"],
  ];
  const count = full ? 34 : 1;
  const step = (HALF_LENGTH * 2) / count;
  for (let i = 0; i < count; i++)
    for (const [x0, x1, material] of strips) cube(b, material, x0, 0.3, -HALF_LENGTH + i * step, x1, FLOOR, -HALF_LENGTH + (i + 1) * step, i % 2 ? 0.93 : 1);
}

/** The four walls with their windows, pilasters and louvres. */
function walls(b: Builder, full: boolean): void {
  for (const s of SIDES) {
    const windows = BAY_Z.map((z): Hole => ({ u0: z - 4, u1: z + 4, v0: 9, v1: 15.5 }));
    pierced(-83.6, 83, FLOOR, roofY(28.6), windows, (z0, z1, y0, y1) => flank(b, "concrete", s, 28.6, 29.4, y0, y1, z0, z1));
    for (const hole of windows) {
      glazing(b, "x", s * 29, hole, full);
      flank(b, "concreteWarm", s, 28.45, 29.6, hole.v0 - 0.2, hole.v0 + 0.05, hole.u0 - 0.3, hole.u1 + 0.3);
    }
    for (const z of PILLAR_Z) flank(b, "concreteWarm", s, 29.4, 30, FLOOR, EAVE, z - 0.5, z + 0.5);
    for (const z of BAY_Z) {
      flank(b, "blackMetal", s, 29.4, 29.46, 2, 4.4, z - 2, z + 2);
      for (let y = 2.2; y < 4.3; y += full ? 0.35 : 1) flank(b, "louvre", s, 29.46, 29.58, y, y + 0.16, z - 1.9, z + 1.9);
    }
  }

  const front: Hole[] = [
    { u0: -26, u1: -18, v0: 8, v1: 13.5 },
    { u0: -14, u1: 14, v0: FLOOR, v1: 12.4 },
    { u0: 18, u1: 26, v0: 8, v1: 13.5 },
  ];
  const rear: Hole[] = [-18, 0, 18].map((x) => ({ u0: x - 5, u1: x + 5, v0: 9, v1: 15 }));
  for (const [z0, z1, holes] of [
    [83, 83.8, front],
    [-84.4, -83.6, rear],
  ] as const) {
    pierced(-29.4, 29.4, FLOOR, EAVE, holes, (x0, x1, y0, y1) => cube(b, "concrete", x0, y0, z0, x1, y1, z1));
    // the gables: two leaning slabs, set back a hair inside the wall below them
    for (const s of SIDES) b.block("concrete", [0, RIDGE - 4, z0 + 0.02], [s * 29.4, roofY(29.4) - RIDGE, 0], [0, 4.02, 0], [0, 0, z1 - z0 - 0.04]);
    for (const hole of holes) if (hole.v0 > FLOOR) glazing(b, "z", (z0 + z1) / 2, hole, full);
  }
  for (const s of SIDES) {
    flank(b, "concreteWarm", s, 28, 30, FLOOR, EAVE, 83.8, HALF_LENGTH);
    flank(b, "concreteWarm", s, 8.5, 9.5, FLOOR, EAVE, -HALF_LENGTH, -84.4);
    flank(b, "concreteWarm", s, 27.6, 29.4, FLOOR, EAVE, -HALF_LENGTH, -84.4);
  }
}

/** The pitched roof with its open skylights, curbs, lamps and ventilators. */
function roof(b: Builder, full: boolean): void {
  const slab = (s: number, near: number, far: number, z0: number, z1: number): void =>
    b.block("roof", [s * near, roofY(near), z0], [s * (far - near), roofY(far) - roofY(near), 0], [0, 0.3, 0], [0, 0, z1 - z0]);
  const solid: [number, number][] = [];
  let from = -HALF_LENGTH;
  for (const z of SKYLIGHT_Z) {
    solid.push([from, z - 4]);
    from = z + 4;
  }
  solid.push([from, HALF_LENGTH]);

  for (const s of SIDES) {
    slab(s, 0, 4, -HALF_LENGTH, HALF_LENGTH);
    slab(s, 12, HALF_WIDTH, -HALF_LENGTH, HALF_LENGTH);
    for (const [z0, z1] of solid) slab(s, 4, 12, z0, z1);
    for (const z of SKYLIGHT_Z) {
      flank(b, "frame", s, 3.7, 4, roofY(4) + 0.25, roofY(3.7) + 0.8, z - 4.3, z + 4.3);
      flank(b, "frame", s, 12, 12.3, roofY(12.3) + 0.25, roofY(12) + 0.8, z - 4.3, z + 4.3);
      for (const edge of [z - 4.3, z + 4]) b.block("frame", [s * 3.7, roofY(3.7) + 0.25, edge], [s * 8.6, roofY(12.3) - roofY(3.7), 0], [0, 0.55, 0], [0, 0, 0.3]);
      for (const x of [3.8, 12.2]) flank(b, "lamps", s, x - 0.12, x + 0.12, roofY(x) - 0.14, roofY(x) + 0.02, z - 4, z + 4);
    }
    if (full) for (const z of PILLAR_Z) b.stick("frame", [0, RIDGE + 0.32, z], [s * 29.9, roofY(29.9) + 0.32, z], 0.12);
  }
  cube(b, "frame", -0.5, RIDGE + 0.1, -HALF_LENGTH, 0.5, RIDGE + 0.45, HALF_LENGTH);
  for (const z of [-42, 14, 70]) {
    cube(b, "cladding", -1.8, RIDGE - 0.1, z - 2, 1.8, RIDGE + 1.6, z + 2);
    cube(b, "roof", -2.1, RIDGE + 1.6, z - 2.3, 2.1, RIDGE + 1.85, z + 2.3);
    for (const s of SIDES) for (let y = RIDGE + 0.6; y < RIDGE + 1.5; y += full ? 0.3 : 0.6) flank(b, "louvre", s, 1.8, 1.92, y, y + 0.14, z - 1.7, z + 1.7);
  }
}

/** One riveted roof truss across the hall at z. */
function truss(b: Builder, z: number, full: boolean): void {
  const low = 18.4;
  const high = (x: number): number => roofY(x) - 0.2;
  const xs = [-28.6, -24, -20, -16, -12, -8, -4, 0, 4, 8, 12, 16, 20, 24, 28.6];
  b.stick("frame", [-28.6, low, z], [28.6, low, z], 0.3, 0.35);
  for (const s of SIDES) b.stick("frame", [s * 28.6, high(28.6), z], [0, high(0), z], 0.3);
  for (const x of xs) b.stick("frame", [x, low, z], [x, high(x), z], 0.2);
  for (let i = 0; i + 1 < xs.length; i++) {
    const [left, right] = [xs[i]!, xs[i + 1]!];
    const [foot, head] = right <= 0 ? [left, right] : [right, left];
    b.stick("frame", [foot, low, z], [head, high(head), z], 0.16);
  }
  if (!full) return;
  for (const x of xs.slice(1, -1))
    for (const y of [low, high(x) - 0.08]) {
      cube(b, "frame", x - 0.35, y - 0.25, z - 0.2, x + 0.35, y + 0.17, z + 0.2, 1.1);
      for (const out of SIDES) for (const dx of [-0.22, 0.22]) for (const dy of [-0.16, 0.08]) rivetZ(b, x + dx, y + dy, z + out * 0.2, out);
    }
}

/** Pillars, trusses, purlins, braces and the two crane runways. */
function structure(b: Builder, full: boolean): void {
  for (const z of PILLAR_Z) {
    truss(b, z, full);
    for (const s of SIDES) {
      flank(b, "concreteWarm", s, 19.3, 20.7, FLOOR, 0.7, z - 0.7, z + 0.7);
      for (const x of [19.59, 20.27]) flank(b, "frame", s, x, x + 0.14, FLOOR, 18.4, z - 0.4, z + 0.4);
      flank(b, "frame", s, 19.73, 20.27, FLOOR, 18.4, z - 0.07, z + 0.07);
      flank(b, "lamps", s, 19.5, 19.59, 5, 6.5, z - 0.12, z + 0.12);
      if (full)
        for (let y = 1.1; y < 18; y += 0.9)
          for (const dz of [-0.26, 0.26]) {
            rivetX(b, s * 19.59, y, z + dz, -s);
            rivetX(b, s * 20.41, y, z + dz, s);
          }
      // knee braces, then the bracket that carries the crane runway
      b.stick("frame", [s * 19.65, 16.2, z], [s * 17.5, 18.4, z], 0.22);
      b.stick("frame", [s * 20.35, 16.2, z], [s * 22.5, 18.4, z], 0.22);
      flank(b, "frame", s, 18.65, 19.6, 12.6, 13, z - 0.3, z + 0.3);
      b.stick("frame", [s * 19.65, 11.4, z], [s * 18.85, 12.7, z], 0.24);
    }
  }
  for (const x of [-27, -20, -13, -3, 0, 3, 13, 20, 27]) b.stick("frame", [x, roofY(x) - 0.1, -83.6], [x, roofY(x) - 0.1, 83], 0.25);
  for (const s of SIDES) {
    flank(b, "frame", s, 18.65, 19.35, 13, 13.8, -78, 78);
    flank(b, "rail", s, 18.92, 19.08, 13.8, 14, -78, 78);
    for (const z of [-78, 77.6]) flank(b, "red", s, 18.75, 19.25, 14, 14.7, z, z + 0.4);
    b.stick("frame", [s * PILLAR_X, 17.4, -77], [s * PILLAR_X, 17.4, 77], 0.3);
    for (const z of [-77, 63]) {
      b.stick("frame", [s * PILLAR_X, 8, z], [s * PILLAR_X, 12.8, z + 14], 0.18);
      b.stick("frame", [s * PILLAR_X, 12.8, z], [s * PILLAR_X, 8, z + 14], 0.18);
      b.stick("frame", [s * PILLAR_X, 8, z], [s * PILLAR_X, 8, z + 14], 0.24);
      if (!full) continue;
      for (const [x0, x1] of [
        [4, 20],
        [20, 4],
      ] as const)
        b.stick("frame", [s * x0, roofY(x0) - 0.2, z], [s * x1, roofY(x1) - 0.2, z + 14], 0.12);
    }
  }
}

/** The travelling crane: bridge at z, carriage at x, hook block at height `hook`. */
function crane(b: Builder, z: number, x: number, hook: number, full: boolean): void {
  for (const s of SIDES) {
    flank(b, "gilt", s, 18.55, 19.45, 14.2, 14.8, z - 2.4, z + 2.4, 0.9);
    for (const dz of [-1.8, 1.8]) flank(b, "blackMetal", s, 18.85, 19.15, 14, 14.35, z + dz - 0.35, z + dz + 0.35);
    flank(b, "gilt", s, 17.8, 18.2, 14.8, 15.2, z - 1.2, z + 1.2);
  }
  for (const side of SIDES) {
    const middle = z + side * 1.2;
    cube(b, "gilt", -19.4, 14.6, middle - 0.25, 19.4, 15.6, middle + 0.25);
    cube(b, "rail", -18, 15.6, middle - 0.08, 18, 15.75, middle + 0.08);
    const face = middle + side * 0.25;
    if (full)
      for (let u = -18.5; u <= 18; u += 1.6) cube(b, "blackMetal", u, 14.75, Math.min(face, face + side * 0.03), u + 0.6, 15.45, Math.max(face, face + side * 0.03));
  }
  // the carriage and its winch
  for (const side of SIDES) {
    for (const dx of [-1, 1]) cube(b, "blackMetal", x + dx - 0.25, 15.75, z + side * 1.2 - 0.12, x + dx + 0.25, 16.05, z + side * 1.2 + 0.12);
    cube(b, "frame", x - 1.4, 15.95, z + side * 1.2 - 0.2, x + 1.4, 16.35, z + side * 1.2 + 0.2);
    cube(b, "frame", x + side * 1.1 - 0.15, 16, z - 1.4, x + side * 1.1 + 0.15, 16.3, z + 1.4);
    cube(b, "frame", x + side * 1.05 - 0.15, 16.2, z - 0.45, x + side * 1.05 + 0.15, 16.9, z + 0.45);
  }
  b.stick("red", [x - 1, 16.55, z], [x + 1, 16.55, z], 0.7);
  cube(b, "red", x + 1.15, 16.2, z - 0.4, x + 1.9, 16.8, z + 0.4, 0.85);
  for (const dx of [-0.6, 0.6]) for (const dz of [-0.25, 0.25]) b.stick("blackMetal", [x + dx, 16.55, z + dz], [x + dx, hook + 0.7, z + dz], full ? 0.07 : 0.1);
  cube(b, "gilt", x - 0.8, hook, z - 0.45, x + 0.8, hook + 0.8, z + 0.45);
  if (full) for (const side of SIDES) for (const dx of [-0.6, 0.6]) rivetZ(b, x + dx, hook + 0.4, z + side * 0.45, side);
  const curve: [number, number][] = [
    [0, 0.05],
    [0, -0.75],
    [0.25, -1.1],
    [0.6, -1.05],
    [0.72, -0.7],
  ];
  for (let i = 0; i + 1 < curve.length; i++) b.stick("blackMetal", [x + curve[i]![0], hook + curve[i]![1], z], [x + curve[i + 1]![0], hook + curve[i + 1]![1], z], 0.22);
}

/** The main gate on the front wall: guide tracks, header, winches, cables and the door leaf raised by `lift`. */
function gate(b: Builder, lift: number, full: boolean): void {
  const bottom = FLOOR + lift;
  const top = bottom + 12.4;
  for (const s of SIDES) {
    flank(b, "frame", s, 14.68, 14.83, FLOOR, 20.6, 83.8, 84.72);
    flank(b, "frame", s, 14.1, 14.68, FLOOR, 20.6, 83.8, 83.95);
    flank(b, "frame", s, 14.1, 14.68, FLOOR, 20.6, 84.6, 84.72);
    for (const y of [bottom + 1, top - 1]) flank(b, "blackMetal", s, 14.5, 14.68, y - 0.3, y + 0.3, 84.1, 84.35);
  }
  cube(b, "frame", -14.83, 20.6, 83.8, 14.83, 20.95, 84.5);

  cube(b, "blackMetal", -14.5, bottom, 84.05, 14.5, bottom + 0.2, 84.4);
  const panel = 12.2 / 10;
  for (let i = 0; i < 10; i++) {
    const y = bottom + 0.2 + i * panel;
    cube(b, "cladding", -14.5, y, 84.05, 14.5, y + panel, 84.4, i % 2 ? 0.9 : 1);
    cube(b, "frame", -14.5, y + panel - 0.1, 84.4, 14.5, y + panel, 84.48);
  }
  for (const x of full ? [-14.3, -7, 0, 7, 14.3] : [-7, 7]) cube(b, "frame", x - 0.12, bottom + 0.2, 84.4, x + 0.12, top, 84.56);
  if (full)
    for (let x = -14; x < 13.5; x += 2) {
      b.block("gilt", [x, bottom + 0.3, 84.48], [0.8, 0, 0], [0.6, 0.9, 0], [0, 0, 0.03]);
      for (let i = 1; i < 10; i++) rivetZ(b, x + 0.5, bottom + 0.2 + i * panel - 0.05, 84.48, 1);
    }

  for (const s of SIDES) {
    const x = s * 7;
    cube(b, "frame", x - 0.4, top - 0.35, 84.4, x + 0.4, top, 84.8);
    for (const side of SIDES) cube(b, "frame", x + side * 0.95 - 0.12, 20.9, 84, x + side * 0.95 + 0.12, 21.4, 84.85);
    b.stick("red", [x - 0.9, 21.2, 84.68], [x + 0.9, 21.2, 84.68], 0.4);
    for (const dx of [-0.28, 0.28]) b.stick("blackMetal", [x + dx, 21.2, 84.74], [x + dx, top - 0.2, 84.74], 0.08);
  }
}

/** The walkways at 7 m along both sides and across the back, with two stairs on each side. */
function walkways(b: Builder, full: boolean): void {
  const rise = (DECK - FLOOR) / 36;
  const going = 0.28;
  for (const s of SIDES) {
    flank(b, "frame", s, 24.6, 28.6, 6.75, DECK, -83.6, 80);
    flank(b, "steel", s, 24.6, 24.9, 6.45, 6.75, -79.6, 80);
    for (const z of PILLAR_Z) flank(b, "frame", s, 24.75, 25.05, FLOOR, 6.75, z - 0.15, z + 0.15);
    for (const z of [...PILLAR_Z, ...BAY_Z]) b.stick("frame", [s * 28.65, 5, z], [s * 26, 6.8, z], 0.2);

    const edge = s * 24.65;
    let from = -79.6;
    for (const start of STAIR_Z) {
      const lower = start + 17 * going;
      const upper = lower + 1.6;
      const arrive = upper + 17 * going;
      const end = arrive + 1.6;
      for (const [foot, z] of [
        [FLOOR, start],
        [FLOOR + 18 * rise, upper],
      ] as const) {
        for (let i = 1; i <= 17; i++) flank(b, "steel", s, 23, 24.6, foot + i * rise - 0.08, foot + i * rise, z + (i - 1) * going, z + i * going);
        for (const x of [23.05, 24.55]) {
          b.stick("frame", [s * x, foot + rise - 0.22, z], [s * x, foot + 18 * rise - 0.22, z + 17 * going], 0.08, 0.3);
          handrail(b, [s * x, foot + rise, z], [s * x, foot + 18 * rise, z + 17 * going], full);
        }
      }
      const half = FLOOR + 18 * rise;
      flank(b, "steel", s, 23, 24.6, half - 0.22, half, lower, upper);
      flank(b, "steel", s, 23, 24.6, DECK - 0.22, DECK, arrive, end);
      for (const x of [23.05, 24.55]) {
        handrail(b, [s * x, half, lower], [s * x, half, upper], full);
        b.stick("frame", [s * x, FLOOR, (lower + upper) / 2], [s * x, half - 0.1, (lower + upper) / 2], 0.14);
        b.stick("frame", [s * x, FLOOR, end - 0.3], [s * x, DECK - 0.1, end - 0.3], 0.14);
      }
      handrail(b, [s * 23.05, DECK, arrive], [s * 23.05, DECK, end], full);
      handrail(b, [s * 23.05, DECK, end], [edge, DECK, end], full);
      handrail(b, [edge, DECK, from], [edge, DECK, arrive], full);
      from = end;
    }
    handrail(b, [edge, DECK, from], [edge, DECK, 79.95], full);
    handrail(b, [edge, DECK, 79.95], [s * 28.55, DECK, 79.95], full);
  }
  cube(b, "frame", -24.6, 6.75, -83.6, 24.6, DECK, -79.6);
  cube(b, "steel", -24.6, 6.45, -79.9, 24.6, 6.75, -79.6);
  for (const x of [-22, -10, 10, 22]) {
    cube(b, "frame", x - 0.15, FLOOR, -79.9, x + 0.15, 6.45, -79.6);
    b.stick("frame", [x, 5, -83.65], [x, 6.8, -81], 0.2);
  }
  handrail(b, [-24.65, DECK, -79.65], [24.65, DECK, -79.65], full);
}

/** Service bays under the walkways, air ducts, wall fans and plant under the rear walkway. */
function services(b: Builder, full: boolean): void {
  for (const s of SIDES) {
    for (const z of PILLAR_Z) flank(b, "concreteWarm", s, 25.05, 28.6, FLOOR, 4.2, z - 0.1, z + 0.1);
    BAY_Z.forEach((z, bay) => {
      if (bay % 3 === 0) {
        // a rack of gas bottles
        for (let i = 0; i < 5; i++) {
          const at = z - 2.4 + i * 1.2;
          b.stick("cladding", [s * 27.9, FLOOR, at], [s * 27.9, 2.8, at], 0.7);
          if (full) b.stick("blackMetal", [s * 27.9, 2.8, at], [s * 27.9, 3.15, at], 0.25);
        }
        flank(b, "red", s, 27.45, 27.55, 1.9, 2.1, z - 3, z + 3);
        for (const dz of [-3, 3]) flank(b, "frame", s, 27.45, 28.6, 1.9, 2.1, z + dz - 0.08, z + dz + 0.08);
      } else if (bay % 3 === 1) {
        // a pump set and its pipe into the wall
        flank(b, "concreteWarm", s, 26.2, 28.4, FLOOR, 0.8, z - 2.5, z + 2.5);
        flank(b, "frame", s, 26.5, 28, 0.8, 2.2, z - 2.2, z - 0.4);
        b.stick("red", [s * 27.2, 1.45, z - 0.5], [s * 27.2, 1.45, z + 2.2], 1.4);
        if (!full) return;
        b.stick("steel", [s * 27.2, 2.1, z + 1.4], [s * 27.2, 4.1, z + 1.4], 0.35);
        b.stick("steel", [s * 27.05, 4, z + 1.4], [s * 28.65, 4, z + 1.4], 0.35);
        for (let dz = -2; dz <= -0.6; dz += 0.35) flank(b, "louvre", s, 26.38, 26.5, 1, 2, z + dz, z + dz + 0.15);
      } else {
        // lockers and a workbench
        for (let i = 0; i < 4; i++) {
          const at = z - 3.4 + i * 0.9;
          flank(b, "cladding", s, 27.8, 28.6, FLOOR, 2.8, at, at + 0.86, i % 2 ? 0.88 : 1);
          if (full) flank(b, "blackMetal", s, 27.76, 27.8, 1.6, 2, at + 0.65, at + 0.72);
        }
        flank(b, "steel", s, 27, 28.6, 1.35, 1.5, z + 0.5, z + 3.5);
        for (const dz of [0.6, 3.3]) flank(b, "frame", s, 27.05, 27.2, FLOOR, 1.35, z + dz, z + dz + 0.12);
        if (full) flank(b, "red", s, 27.6, 28.2, 1.5, 1.9, z + 1.2, z + 2);
      }
    });

    flank(b, "steel", s, 27.6, 28.6, 16, 17, -80, 80, 0.85);
    for (const z of BAY_Z) {
      flank(b, "blackMetal", s, 27.54, 27.6, 16.2, 16.8, z - 1, z + 1);
      if (full) for (let dz = -0.9; dz < 0.9; dz += 0.3) flank(b, "louvre", s, 27.48, 27.54, 16.22, 16.78, z + dz, z + dz + 0.12);
    }
    if (full) for (const z of PILLAR_Z) flank(b, "frame", s, 27.54, 28.6, 15.94, 17.06, z - 0.1, z + 0.1);
    for (const z of [-36.5, 19.5, 61.5]) flank(b, "steel", s, 27.8, 28.6, FLOOR, 16, z - 0.4, z + 0.4, 0.85);

    // a wall fan above the rear walkway
    const [x, y] = [s * 9, 12];
    const rim = (i: number, radius: number): Vec3 => [x + radius * Math.cos((i * Math.PI) / 4), y + radius * Math.sin((i * Math.PI) / 4), -83.45];
    for (let i = 0; i < 8; i++) b.stick("frame", rim(i, 2), rim(i + 1, 2), 0.3);
    for (let i = 0; i < 8; i += full ? 1 : 2) b.stick("louvre", [x, y, -83.45], rim(i, 1.95), 0.5, 0.08, [0, 0, 1]);
    cube(b, "blackMetal", x - 0.4, y - 0.4, -83.6, x + 0.4, y + 0.4, -83.3);

    // plant on the floor under the rear walkway
    flank(b, "cladding", s, 13, 17, FLOOR, 3, -83.6, -81.4);
    flank(b, "roof", s, 12.8, 17.2, 3, 3.2, -83.6, -81.2);
    if (full) {
      for (let u = 13.4; u < 16.6; u += 0.4) flank(b, "louvre", s, u, u + 0.18, 1, 2.6, -81.4, -81.3);
      b.stick("steel", [s * 15, 3.1, -82.5], [s * 15, 6.8, -82.5], 0.5);
    }
  }
}

const within = (value: number, low: number, high: number): number => Math.max(low, Math.min(high, value));

/**
 * The travelling crane alone, in the hall's coordinates. Its wheels run on rails whose tops are at y = 14, x = ±19;
 * `baseHall` supplies them. Values outside the safe travel are held to it: z ±74, x ±15, hook 1.8 to 13.
 *
 * @param detail - "full" or "light".
 * @param at - Where the bridge stands (z), where its carriage is (x) and the height of the foot of the hook block (hook).
 * @returns The crane's mesh.
 * @example
 * ```ts
 * import { baseCrane } from "@johnmorrisdotca/tatemono-towers/places/base";
 *
 * const crane = baseCrane("full", { z: 14, x: -6, hook: 9 });
 * console.log(crane.groups.length);
 * ```
 */
export function baseCrane(detail: Detail = "full", at: { z?: number; x?: number; hook?: number } = {}): Mesh {
  const b = new Builder();
  crane(b, within(at.z ?? -28, -74, 74), within(at.x ?? 6, -15, 15), within(at.hook ?? 10, 1.8, 13), detail === "full");
  return b.done();
}

/**
 * The main gate alone, in the hall's coordinates: tracks, header, winches, cables and door, 28 m between the jambs.
 *
 * @param detail - "full" or "light".
 * @param lift - How far the door is raised, in metres, from 0 (shut) to 7.6.
 * @returns The gate's mesh.
 * @example
 * ```ts
 * import { baseGate } from "@johnmorrisdotca/tatemono-towers/places/base";
 *
 * const shut = baseGate("light", 0);
 * console.log(shut.groups.length);
 * ```
 */
export function baseGate(detail: Detail = "full", lift = 7.6): Mesh {
  const b = new Builder();
  gate(b, within(lift, 0, 7.6), detail === "full");
  return b.done();
}

/**
 * One roof truss alone, 57.2 m across, at z = 0 and at its height in the hall (bottom chord at y = 18.4).
 *
 * @param detail - "full", with gusset plates and rivets, or "light".
 * @returns The truss's mesh.
 * @example
 * ```ts
 * import { baseTruss } from "@johnmorrisdotca/tatemono-towers/places/base";
 * import { boundsOf } from "@johnmorrisdotca/tatemono-towers";
 *
 * console.log(boundsOf(baseTruss("light")).max[1]);
 * ```
 */
export function baseTruss(detail: Detail = "full"): Mesh {
  const b = new Builder();
  truss(b, 0, detail === "full");
  return b.done();
}

/**
 * The whole hangar: 60 m wide (x), 170 m long (z), floor at y = 0.4, eaves at 19 m, the gate open towards +z.
 * One mesh serves both the 3D view and the drawing. The skylights are real holes: light falls through them when
 * the renderer casts shadows from a light above; the mesh itself gives off none.
 *
 * @param detail - "full" or "light".
 * @returns The hall's mesh, one repeated group for each material and kind of part.
 * @example
 * ```ts
 * import { baseHall } from "@johnmorrisdotca/tatemono-towers/places/base";
 * import { boundsOf, triangleCount } from "@johnmorrisdotca/tatemono-towers";
 *
 * const hall = baseHall();
 * console.log(boundsOf(hall), triangleCount(hall), triangleCount(baseHall("light")));
 * ```
 */
export function baseHall(detail: Detail = "full"): Mesh {
  const full = detail === "full";
  const b = new Builder();
  floor(b, full);
  walls(b, full);
  roof(b, full);
  structure(b, full);
  crane(b, -28, 6, 10, full);
  gate(b, 7.6, full);
  walkways(b, full);
  services(b, full);
  return b.done();
}

export { submersible } from "./submersible.ts";
