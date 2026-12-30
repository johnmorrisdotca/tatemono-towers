// The Statue of Liberty on her pedestal in Fort Wood. Heights and widths of the stonework are read off the National Park Service's measured drawings (HAER NY-138,
// sheets 15 and 19). Heights in the tables are the sheet's own, above the fort's entrance; LIFT takes them to the ground.
import { Builder, type Mesh } from "../mesh.ts";
import type { Vec3 } from "../vec.ts";
import type { Detail, Landmark } from "../types.ts";
import { LIFT, libertyFigure } from "./liberty-figure.ts";
import { face, tier, turned } from "./masonry.ts";

const up = (h: number): number => h + LIFT;

function fort(out: Builder, detail: Detail): void {
  const full = detail === "full";
  // eleven points, as Fort Wood was built
  const star = (outer: number, inner: number): [number, number][] =>
    Array.from({ length: 22 }, (_, i) => {
      const a = (i / 22) * Math.PI * 2;
      const r = i % 2 ? inner : outer;
      return [r * Math.sin(a), r * Math.cos(a)];
    });
  const wall = star(47, 37);
  const foot = star(56, 46);
  const top = up(8.69);
  // the grassed bank the walls stand on
  for (let i = 0; i < 22; i++) {
    const j = (i + 1) % 22;
    out.quad("lawn", [foot[i]![0], 0, foot[i]![1]], [foot[j]![0], 0, foot[j]![1]], [wall[j]![0] * 1.01, LIFT, wall[j]![1] * 1.01], [wall[i]![0] * 1.01, LIFT, wall[i]![1] * 1.01]);
  }
  for (let i = 0; i < 22; i++) {
    const [p, q] = [wall[i]!, wall[(i + 1) % 22]!];
    face(out, "fort", [p[0] * 1.02, LIFT, p[1] * 1.02], [q[0] * 1.02, LIFT, q[1] * 1.02], [q[0], top - 0.6, q[1]], [p[0], top - 0.6, p[1]], full ? 9 : 0, 2);
    out.quad("granite", [p[0] * 1.012, top - 0.6, p[1] * 1.012], [q[0] * 1.012, top - 0.6, q[1] * 1.012], [q[0] * 1.012, top, q[1] * 1.012], [p[0] * 1.012, top, p[1] * 1.012]);
    out.quad("granite", [p[0], top - 0.6, p[1]], [q[0], top - 0.6, q[1]], [q[0] * 1.012, top - 0.6, q[1] * 1.012], [p[0] * 1.012, top - 0.6, p[1] * 1.012]);
    // the walk on top of the walls, and the lawn inside them
    out.quad("paving", [p[0] * 1.012, top, p[1] * 1.012], [q[0] * 1.012, top, q[1] * 1.012], [q[0] * 0.84, top, q[1] * 0.84], [p[0] * 0.84, top, p[1] * 0.84]);
    out.tri("lawn", [0, top, 0], [p[0] * 0.84, top, p[1] * 0.84], [q[0] * 0.84, top, q[1] * 0.84]);
  }
}

/** A square column with its flutes and capital, standing against the recessed wall of the loggia. */
function column(out: Builder, side: number, x: number, z: number, y0: number, y1: number, full: boolean): void {
  const box = (material: "granite" | "graniteDark", x0: number, x1: number, b: number, t: number, z0: number, z1: number, shade = 1): void => {
    const a = turned([x0, b, z0], side);
    const c = turned([x1, t, z1], side);
    out.box(material, [Math.min(a[0], c[0]), b, Math.min(a[2], c[2])], [Math.max(a[0], c[0]), t, Math.max(a[2], c[2])], shade);
  };
  box("granite", x - 0.5, x + 0.5, y0, y0 + 1.25, z - 0.95, z + 0.05, 0.98);
  box("granite", x - 0.42, x + 0.42, y0 + 1.25, y1 - 0.55, z - 0.85, z - 0.05, 1.05);
  box("granite", x - 0.56, x + 0.56, y1 - 0.55, y1 - 0.3, z - 0.98, z + 0.1);
  box("granite", x - 0.68, x + 0.68, y1 - 0.3, y1, z - 1.1, z + 0.18, 1.05);
  if (full) for (const off of [-0.22, 0, 0.22]) box("graniteDark", x + off - 0.045, x + off + 0.045, y0 + 1.5, y1 - 0.75, z - 0.08, z - 0.035, 1.25);
}

function pedestal(out: Builder, detail: Detail): void {
  const full = detail === "full";
  const courses = (n: number): number => (full ? n : 0);
  // the two terraces
  tier(out, "granite", 18.8, 18.6, up(8.69), up(12.6), courses(4), 2.6);
  tier(out, "granite", 18.85, 18.85, up(12.6), up(13.17), courses(1), 2.6);
  tier(out, "granite", 13.0, 12.9, up(13.17), up(15.5), courses(3), 2.1);
  tier(out, "granite", 13.1, 13.1, up(15.5), up(16.21), courses(1), 2.1);
  // the foot of the shaft, with a doorway under a pediment on each side
  tier(out, "granite", 9.35, 9.05, up(16.0), up(18.45), courses(4), 2.0);
  tier(out, "granite", 9.15, 9.15, up(18.45), up(19.25), courses(1), 2.4);
  tier(out, "granite", 9.0, 8.6, up(19.25), up(19.7), 0);
  // the band of forty discs, ten a side, made to carry the arms of the states
  tier(out, "granite", 8.6, 8.6, up(19.7), up(21.45), 0);
  tier(out, "granite", 8.95, 8.95, up(21.45), up(22.0), courses(1), 2.4);
  tier(out, "graniteRough", 9.0, 8.55, up(22.0), up(23.0), courses(2), 1.9);
  tier(out, "granite", 8.15, 8.0, up(23.0), up(24.2), courses(2), 2.0);
  tier(out, "granite", 7.9, 7.9, up(24.2), up(24.75), 0);
  // the plain shaft with its panel
  tier(out, "granite", 7.45, 7.4, up(24.75), up(28.6), courses(6), 2.3);
  tier(out, "granite", 7.8, 7.8, up(28.6), up(29.0), 0);
  // the loggia: a wall set back behind four piers, between rusticated corners
  tier(out, "granite", 6.2, 6.2, up(29.0), up(34.45), courses(10), 1.7, { shade: 0.85, lid: false });
  for (let sx = -1; sx <= 1; sx += 2)
    for (let sz = -1; sz <= 1; sz += 2) {
      const [x0, x1] = [sx * 4.85, sx * 7.45].sort((a, b) => a - b) as [number, number];
      const [z0, z1] = [sz * 4.85, sz * 7.45].sort((a, b) => a - b) as [number, number];
      const corners: Vec3[] = [[x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0]];
      for (let i = 0; i < 4; i++) {
        const [p, q] = [corners[i]!, corners[(i + 1) % 4]!];
        face(out, "graniteRough", [p[0], up(24.75), p[2]], [q[0], up(24.75), q[2]], [q[0], up(34.45), q[2]], [p[0], up(34.45), p[2]], courses(13), 1.25, { rough: 0.09, joint: 0.1 });
      }
    }
  for (let side = 0; side < 4; side++) {
    for (const x of [-4.26, -1.44, 1.36, 4.26]) column(out, side, x, 7.4, up(29.0), up(34.45), full);
    const panel = (x0: number, x1: number, y0: number, y1: number, z: number, material: "opening" | "granite" | "graniteDark" | "door", shade = 1): void =>
      out.quad(material, turned([x0, y0, z], side), turned([x1, y0, z], side), turned([x1, y1, z], side), turned([x0, y1, z], side), shade);
    // the dark of the openings behind the piers, and the little door in the middle one
    for (const x of [-2.85, -0.04, 2.81]) panel(x - 0.85, x + 0.85, up(30.3), up(33.9), 6.28, "opening", x === -0.04 ? 1 : 1.25);
    panel(-0.55, 0.55, up(30.3), up(31.9), 6.32, "door", 0.8);
    // the sill wall between the piers
    for (const x of [-2.85, -0.04, 2.81]) panel(x - 1.0, x + 1.0, up(29.0), up(30.3), 6.9, "granite", 1.02);
    // the framed panel on the plain shaft
    panel(-3.75, 3.75, up(25.75), up(27.75), 7.5, "granite", 1.06);
    for (const [x0, x1, y0, y1] of [[-3.9, 3.9, 27.75, 27.95], [-3.9, 3.9, 25.55, 25.75], [-3.9, -3.75, 25.55, 27.95], [3.75, 3.9, 25.55, 27.95]] as const) panel(x0, x1, up(y0), up(y1), 7.55, "graniteDark", 1.3);
    // the forty discs
    for (let i = 0; i < 10; i++) {
      const x = -7.73 + i * 1.71;
      const segs = full ? 24 : 8;
      const ring = (r: number, proud: number, a: number): Vec3 => turned([x + r * Math.cos(a), up(20.57) + r * Math.sin(a), 8.6 + proud], side);
      for (let k = 0; k < segs; k++) {
        const [a, b] = [(k / segs) * Math.PI * 2, ((k + 1) / segs) * Math.PI * 2];
        out.quad("granite", ring(0.74, 0, a), ring(0.74, 0, b), ring(0.6, 0.22, b), ring(0.6, 0.22, a), 0.86 + 0.2 * Math.max(0, Math.sin(a)));
        out.tri("granite", ring(0, 0.3, 0), ring(0.6, 0.22, a), ring(0.6, 0.22, b), 1.04);
      }
    }
    // the eight small gables above the discs
    for (let i = 0; i < 8; i++) {
      const x = -7.27 + i * 2.065;
      const p = (dx: number, y: number, z: number): Vec3 => turned([x + dx, y, z], side);
      out.quad("granite", p(-0.42, up(22.1), 9.2), p(0.42, up(22.1), 9.2), p(0.42, up(22.75), 9.0), p(-0.42, up(22.75), 9.0), 1.05);
      out.tri("granite", p(-0.5, up(22.75), 9.0), p(0.5, up(22.75), 9.0), p(0, up(23.3), 8.75), 1.12);
    }
    // the doorway: jambs, two medallions, the pediment
    panel(-0.6, 0.6, up(16.0), up(17.45), 9.3, "opening");
    panel(-2.1, -0.75, up(16.0), up(17.8), 9.36, "granite", 1.08);
    panel(0.75, 2.1, up(16.0), up(17.8), 9.36, "granite", 1.08);
    for (const x of [-1.42, 1.42]) {
      const segs = full ? 20 : 8;
      for (let k = 0; k < segs; k++) {
        const [a, b] = [(k / segs) * Math.PI * 2, ((k + 1) / segs) * Math.PI * 2];
        out.tri("graniteRough", turned([x, up(16.6), 9.45], side), turned([x + 0.5 * Math.cos(a), up(16.6) + 0.5 * Math.sin(a), 9.38], side), turned([x + 0.5 * Math.cos(b), up(16.6) + 0.5 * Math.sin(b), 9.38], side), 0.95);
      }
    }
    panel(-2.2, 2.2, up(17.8), up(18.3), 9.45, "granite", 0.95);
    out.tri("granite", turned([-2.25, up(18.3), 9.5], side), turned([2.25, up(18.3), 9.5], side), turned([0, up(19.45), 9.35], side), 1.12);
  }
  // the cornice and its corbels
  tier(out, "granite", 7.55, 7.6, up(34.45), up(35.2), courses(1), 1.9);
  tier(out, "granite", 7.6, 8.05, up(35.2), up(35.75), 0, 2, { shade: 0.86 });
  tier(out, "granite", 8.1, 8.15, up(35.75), up(36.5), courses(1), 2.2);
  // the balcony: a parapet with rounded posts
  for (let side = 0; side < 4; side++) {
    face(out, "granite", turned([-8.3, up(36.5), 8.3], side), turned([8.3, up(36.5), 8.3], side), turned([8.3, up(37.75), 8.3], side), turned([-8.3, up(37.75), 8.3], side), courses(1), 3.2);
    face(out, "granite", turned([8.0, up(36.5), 8.0], side), turned([-8.0, up(36.5), 8.0], side), turned([-8.0, up(37.75), 8.0], side), turned([8.0, up(37.75), 8.0], side), 0, 3);
    out.quad("granite", turned([-8.3, up(37.75), 8.3], side), turned([8.3, up(37.75), 8.3], side), turned([8.0, up(37.75), 8.0], side), turned([-8.0, up(37.75), 8.0], side), 1.1);
    for (let i = 0; i < 6; i++) {
      const x = -8.0 + i * 3.2;
      out.turned("granite", [[0.34, up(36.5)], [0.34, up(38.0)], [0.26, up(38.2)], [0.02, up(38.3)]], turned([x, 0, 8.25], side)[0], turned([x, 0, 8.25], side)[2], full ? 12 : 5);
    }
  }
  // the upper stages under the figure
  tier(out, "granite", 6.75, 6.75, up(36.5), up(39.0), courses(3), 1.8);
  tier(out, "granite", 6.75, 6.4, up(39.0), up(39.55), 0);
  tier(out, "granite", 6.35, 6.35, up(39.55), up(40.75), courses(2), 1.8);
  tier(out, "granite", 6.4, 6.7, up(40.75), up(41.45), courses(1), 1.6);
  tier(out, "granite", 6.7, 6.6, up(41.45), up(41.83), 0);
  // a small window and pediment on each side of the upper stage
  for (let side = 0; side < 4; side++) {
    const p = (x: number, y: number, z: number): Vec3 => turned([x, y, z], side);
    out.quad("opening", p(-0.55, up(36.6), 6.82), p(0.55, up(36.6), 6.82), p(0.55, up(38.7), 6.82), p(-0.55, up(38.7), 6.82));
    out.tri("granite", p(-1.3, up(38.75), 6.9), p(1.3, up(38.75), 6.9), p(0, up(39.75), 6.75), 1.1);
  }
  // the green base the figure stands on
  tier(out, "copper", 6.15, 6.1, up(41.83), up(43.49), 0, 2, { shade: 0.9 });
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  fort(out, detail);
  pedestal(out, detail);
  libertyFigure(out, detail);
  return out.done();
}

export const liberty: Landmark = {
  id: "statue-of-liberty",
  name: { en: "Statue of Liberty", ja: "自由の女神像" },
  place: { en: "Liberty Island, New York, United States", ja: "アメリカ・ニューヨークのリバティ島" },
  year: 1886,
  height: 92.99,
  heightSource: { en: "National Park Service, Statue Statistics: 92.99 m from the ground to the tip of the torch", ja: "アメリカ国立公園局の資料：地面からたいまつの先まで92.99m" },
  at: { lon: -74.0445, lat: 40.6892 },
  turn: 147,
  shape: {
    licence: { en: "Drawn for this package (MIT) from public domain measured drawings and photographs", ja: "パブリックドメインの実測図と写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Historic American Engineering Record, National Park Service, HAER NY-138; face photographs by Jet Lowe; a photograph by Ronile (CC0), Wikimedia Commons, for the crown and the copper",
      ja: "アメリカ国立公園局の歴史的工学記録（HAER NY-138）。顔の写真はJet Lowe撮影。冠と銅の色は、Ronileの写真（CC0、ウィキメディア・コモンズ）をもとにしています",
    },
    basedOn: {
      en: "Measured elevations of the statue, pedestal and fort; the face traced from HAER photographs NY-138-227 (front) and NY-138-228 (profile); the crown windows and the weathered copper traced from a close photograph",
      ja: "像、台座、砦の形は実測立面図をもとにしています。顔はHAERの写真NY-138-227（正面）とNY-138-228（横顔）を、冠の窓と緑青の色合いは近くから撮った写真をなぞりました",
    },
  },
  tags: ["statue", "monument", "new-york"],
  status: "real",
  setting: { surroundings: "waterfront", light: "flood", lamp: "#fff0d2" },
  build,
};
