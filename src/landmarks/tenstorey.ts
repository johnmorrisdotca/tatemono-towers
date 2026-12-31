// A ten-storey apartment block 30 m tall and 18 m wide, of the kind that stands all over Japan: a glazed entrance on the ground floor, balconies to the front,
// an open corridor to the back, and the lift house and water tank on the roof. It is our own design, not a real building.
import { Builder, type Mesh } from "../mesh.ts";
import type { MaterialName } from "../materials.ts";
import { hash, type Vec3 } from "../vec.ts";
import type { Detail, Landmark } from "../types.ts";

const W = 9;
const D = 5.6;
const GROUND = 3.55;
const STOREY = 2.78;
const ROOF = GROUND + STOREY * 9;

function build(detail: Detail): Mesh {
  const full = detail === "full";
  const out = new Builder();
  const box = (m: MaterialName, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, shade = 1, skip = ""): void => out.box(m, [x0, y0, z0], [x1, y1, z1], shade, skip);
  /** A window on a wall facing +z or -z (at z) or +x or -x: glass in a frame with a middle bar and a sill. */
  const window_ = (axis: "z" | "x", at: number, facing: 1 | -1, a0: number, a1: number, y0: number, y1: number, lit = false): void => {
    const slab = (m: MaterialName, from: number, to: number, low: number, high: number, proud: number, shade = 1): void => {
      const [n0, n1] = [at, at + facing * proud].sort((p, q) => p - q) as [number, number];
      if (axis === "z") box(m, from, to, low, high, n0, n1, shade);
      else box(m, n0, n1, low, high, from, to, shade);
    };
    slab(lit ? "glassLit" : "glass", a0, a1, y0, y1, 0.02);
    const bar = 0.07;
    slab("frame", a0 - bar, a1 + bar, y1, y1 + bar, 0.09);
    slab("frame", a0 - bar, a1 + bar, y0 - bar, y0, 0.09);
    slab("frame", a0 - bar, a0, y0, y1, 0.09);
    slab("frame", a1, a1 + bar, y0, y1, 0.09);
    if (!full) return;
    slab("frame", (a0 + a1) / 2 - 0.03, (a0 + a1) / 2 + 0.03, y0, y1, 0.07);
    slab("concrete", a0 - 0.14, a1 + 0.14, y0 - 0.16, y0 - bar, 0.18);
  };

  // the paved plot and the planting
  box("paving", -W - 1.4, W + 1.4, 0, 0.12, -D - 1.4, D + 3.2);
  for (const x of [-7.6, -5.4, 5.4, 7.6]) {
    box("concrete", x - 0.9, x + 0.9, 0.12, 0.55, D + 0.6, D + 1.5);
    for (let i = 0; i < (full ? 5 : 2); i++) out.turned("leaf", [[0.05, 0.5], [0.42, 0.72], [0.34, 1.0], [0.02, 1.18]], x - 0.6 + i * (full ? 0.3 : 1.2), D + 1.05 + (i % 2) * 0.12, 7);
  }

  // the ground floor: piers, glass, the doors and the canopy over them
  box("concrete", -W, W, 0.12, GROUND, -D, D - 1.3);
  for (const x of [-8.75, -4.5, -1.9, 1.9, 4.5, 8.75]) box("tile", x - 0.25, x + 0.25, 0.12, GROUND - 0.3, D - 0.75, D - 0.05);
  for (const [a, b] of [[-8.4, -4.85], [-4.15, -2.25], [2.25, 4.15], [4.85, 8.4]] as const) window_("z", D - 1.3, 1, a, b, 0.75, 2.85, hash(a) > 0.5);
  for (const [a, b] of [[-1.65, -1.5], [-0.06, 0.06], [1.5, 1.65]] as const) box("frame", a, b, 0.12, 2.85, D - 1.32, D - 1.18);
  box("frame", -1.5, 1.5, 2.65, 2.85, D - 1.32, D - 1.18);
  box("frame", -1.5, 1.5, 0.12, 0.2, D - 1.32, D - 1.18);
  for (const [a, b] of [[-1.5, -0.06], [0.06, 1.5]] as const) box("glassLit", a, b, 0.2, 2.65, D - 1.25, D - 1.2);
  for (const x of [-0.2, 0.2]) box("rail", x - 0.03, x + 0.03, 1.0, 1.5, D - 1.2, D - 1.12);
  box("frame", -2.6, 2.6, 2.95, 3.15, D - 1.3, D + 1.5);
  box("rail", -2.5, 2.5, 3.15, 3.2, D - 1.2, D + 1.4);
  for (const x of [-2.35, 2.35]) box("rail", x - 0.07, x + 0.07, 0.12, 2.95, D + 1.2, D + 1.34);
  box("concrete", -W - 0.05, W + 0.05, GROUND - 0.3, GROUND, -D - 0.05, D + 0.05);

  // nine floors over it, four flats to a floor
  const flats = [-9, -4.5, 0, 4.5, 9];
  for (let floor = 0; floor < 9; floor++) {
    const y = GROUND + floor * STOREY;
    const top = y + STOREY;
    // the body behind the balconies
    box("plaster", -W, W, y, top - 0.02, -D, D - 1.45, 1, "+y -y");
    // the balcony slab, with its edge showing
    box("concrete", -W - 0.05, W + 0.05, top - 0.22, top, D - 1.45, D + 0.12);
    for (let i = 0; i < 4; i++) {
      const [x0, x1] = [flats[i]!, flats[i + 1]!];
      const lit = hash(floor, i, 3) > 0.72;
      // the sliding door and the window beside it at the back of the balcony
      window_("z", D - 1.45, 1, x0 + 0.45, x0 + 2.45, y + 0.14, y + 2.15, lit);
      window_("z", D - 1.45, 1, x0 + 2.95, x0 + 3.95, y + 0.95, y + 2.15, hash(floor, i, 9) > 0.8);
      // the partition between flats
      box("plaster", x0 - 0.09, x0 + 0.09, y, top - 0.22, D - 1.45, D + 0.02, 1.04);
      // the front: a low upstand, then a panel or bars, and the handrail
      box("concrete", x0 + 0.09, x1 - 0.09, y, y + 0.12, D - 0.1, D + 0.06);
      const panel: MaterialName = i === 1 || i === 2 ? "glass" : "tile";
      box(panel, x0 + 0.12, x1 - 0.12, y + 0.2, y + 1.02, D - 0.04, D + 0.03);
      box("rail", x0 + 0.09, x1 - 0.09, y + 1.08, y + 1.16, D - 0.07, D + 0.07);
      if (full) for (let x = x0 + 0.12; x < x1; x += 1.07) box("rail", x - 0.025, x + 0.025, y + 0.12, y + 1.1, D + 0.02, D + 0.07);
      if (full && hash(floor, i, 5) > 0.55) box("concrete", x0 + 3.1, x0 + 3.95, y + 0.12, y + 0.72, D - 1.4, D - 1.05, 1.08);
      // the back: the open corridor, a door and a kitchen window to each flat
      box("door", x0 + 0.8, x0 + 1.75, y + 0.05, y + 2.1, -D - 0.05, -D);
      window_("z", -D, -1, x0 + 2.5, x0 + 3.7, y + 1.15, y + 2.1, hash(floor, i, 7) > 0.75);
    }
    box("plaster", W - 0.09, W + 0.09, y, top - 0.22, D - 1.45, D + 0.02, 1.04);
    box("concrete", -W - 0.05, W + 0.05, y - 0.02, y + 0.14, -D - 1.25, -D);
    box("tile", -W - 0.05, W + 0.05, y + 0.14, y + 1.05, -D - 1.25, -D - 1.13);
    box("rail", -W - 0.06, W + 0.06, y + 1.12, y + 1.18, -D - 1.27, -D - 1.11);
    // the two end walls, with their windows and a band of tile
    for (const side of [1, -1] as const) {
      window_("x", side * W, side, -3.4, -2.2, y + 0.95, y + 2.15, hash(floor, side, 1) > 0.8);
      window_("x", side * W, side, 0.6, 2.2, y + 0.95, y + 2.15, hash(floor, side, 2) > 0.8);
    }
  }
  // the accent band of tile up the two ends
  for (const side of [1, -1] as const) box("tile", side * W - 0.06, side * W + 0.06, GROUND, ROOF, -1.7, -0.3);
  // tile joints on the end walls
  if (full) for (let y = GROUND + 0.7; y < ROOF; y += STOREY) for (const side of [1, -1] as const) box("concrete", side * W - 0.03, side * W + 0.03, y - 0.02, y + 0.02, -D, D - 1.45, 0.9);

  // the roof: slab, parapet, lift house, water tank, plant and railing
  box("roof", -W - 0.05, W + 0.05, ROOF - 0.05, ROOF + 0.06, -D - 0.05, D + 0.05);
  const lip = ROOF + 0.75;
  box("plaster", -W, W, ROOF, lip, D - 0.22, D);
  box("plaster", -W, W, ROOF, lip, -D, -D + 0.22);
  box("plaster", -W, -W + 0.22, ROOF, lip, -D + 0.22, D - 0.22);
  box("plaster", W - 0.22, W, ROOF, lip, -D + 0.22, D - 0.22);
  box("frame", -W - 0.06, W + 0.06, lip, lip + 0.09, D - 0.26, D + 0.06);
  box("frame", -W - 0.06, W + 0.06, lip, lip + 0.09, -D - 0.06, -D + 0.26);
  box("frame", -W - 0.06, -W + 0.26, lip, lip + 0.09, -D + 0.26, D - 0.26);
  box("frame", W - 0.26, W + 0.06, lip, lip + 0.09, -D + 0.26, D - 0.26);
  // the lift house tops out at 30 m
  box("plaster", -6.6, -2.6, ROOF, 29.85, -3.6, 1.0);
  box("frame", -6.75, -2.45, 29.85, 30, -3.75, 1.15);
  box("door", -5.2, -4.2, ROOF, ROOF + 1.0, 1.0, 1.05);
  // the water tank on its stand
  for (const [x, z] of [[2.2, -3.4], [5.4, -3.4], [2.2, -1.0], [5.4, -1.0]] as const) box("frame", x - 0.08, x + 0.08, ROOF, ROOF + 0.45, z - 0.08, z + 0.08);
  box("concrete", 1.9, 5.7, ROOF + 0.45, 29.75, -3.7, -0.7, 1.08);
  if (full) for (const y of [29.0, 29.35]) box("rail", 1.87, 5.73, y - 0.02, y + 0.02, -3.73, -0.67);
  // air-conditioning plant and a mast
  for (const [x, z] of [[-0.9, 2.2], [0.9, 2.2], [2.7, 2.2], [6.9, 2.2]] as const) {
    box("rail", x - 0.65, x + 0.65, ROOF + 0.2, ROOF + 1.1, z - 0.45, z + 0.45, 0.9);
    out.turned("frame", [[0.34, ROOF + 1.1], [0.3, ROOF + 1.18], [0.02, ROOF + 1.2]], x, z, full ? 16 : 6);
  }
  const rail = (a: Vec3, b: Vec3): void => out.beam("rail", a, b, 0.05);
  const ring = [[-W + 0.11, D - 0.11], [W - 0.11, D - 0.11], [W - 0.11, -D + 0.11], [-W + 0.11, -D + 0.11]] as const;
  for (let i = 0; i < 4; i++) {
    const [p, q] = [ring[i]!, ring[(i + 1) % 4]!];
    rail([p[0], lip + 0.55, p[1]], [q[0], lip + 0.55, q[1]]);
    const posts = full ? Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 1.5) : 3;
    for (let k = 0; k < posts; k++) {
      const x = p[0] + ((q[0] - p[0]) * k) / posts;
      const z = p[1] + ((q[1] - p[1]) * k) / posts;
      rail([x, lip, z], [x, lip + 0.56, z]);
    }
  }
  // drain pipes at the front corners
  for (const x of [-W + 0.25, W - 0.25]) out.turned("frame", [[0.07, 0.12], [0.07, ROOF]], x, D + 0.14, 6);
  return out.done();
}

export const tenStorey: Landmark = {
  id: "ten-storey-building",
  name: { en: "Ten-storey building", ja: "10階建てのビル" },
  place: { en: "An example, not a real place", ja: "見本（実在の場所ではありません）" },
  year: 0,
  height: 30,
  heightSource: { en: "A round size: ten storeys, 30 m", ja: "きりのよい数値：10階建てで30m" },
  shape: {
    licence: { en: "Drawn for this package (MIT)", ja: "このパッケージ用に作成（MITライセンス）" },
    credit: { en: "Our own design", ja: "独自のデザイン" },
    basedOn: { en: "The shape of a common Japanese apartment block, not any real one", ja: "日本でよく見るマンションの形（実在の建物ではありません）" },
  },
  tags: ["building", "scale"],
  status: "fictional",
  statusNote: { en: "An example of a common apartment block, not a real building.", ja: "よくあるマンションの見本で、実在する建物ではありません。" },
  from: { en: "This package's own example", ja: "このパッケージの見本" },
  setting: { surroundings: "city", light: "offices", lamp: "#ffd29a" },
  build,
};
