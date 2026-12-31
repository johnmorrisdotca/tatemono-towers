// The Washington Monument: a marble shaft 55 ft 1 1/2 in square at the foot and 34 ft 5 1/2 in square 500 ft up (the National Park Service's figures), under a
// pyramid 55 ft high; the marble changes shade where building stopped, about 152 ft up, with a few darker courses just above (measured from the photographs). The courses, the pyramid's windows and red lamps, the glass screening
// room at the east door and the ring of fifty flags are traced from photographs on Wikimedia Commons (Greyfiveys, "Washington Monument 2022"; Iswzo,
// "Washington Monument in 2017, NW side"). The east face, with the door, is towards +z.
import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";
import { hash, type Vec3 } from "../vec.ts";
import { turned } from "./masonry.ts";

const HEIGHT = 169.046;
/** The top of the shaft, the height at which the marble changes, and the top of the darker courses just above the change. */
const [SHOULDER, CHANGE, BAND] = [152.29, 46.3, 51.5];
/** Half the width of the shaft at the ground and at its top. */
const [FOOT, NECK] = [8.4, 5.25];
/** The height of one course of marble. */
const COURSE = 0.61;

const half = (y: number): number => (y <= SHOULDER ? FOOT + ((NECK - FOOT) * y) / SHOULDER : NECK * (1 - (y - SHOULDER) / (HEIGHT - SHOULDER)));

interface Draw {
  out: Builder;
  full: boolean;
}

/** A strip of one face, from one height to another. */
function strip(d: Draw, side: number, material: MaterialName, y0: number, y1: number, shade: number): void {
  const [a, b] = [half(y0), half(y1)];
  d.out.quad(material, turned([-a, y0, a], side), turned([a, y0, a], side), turned([b, y1, b], side), turned([-b, y1, b], side), shade);
}

/** A flat patch on a face, a little proud of it: u along the face, y up it. */
function patch(d: Draw, side: number, material: MaterialName, u: number, y: number, wide: number, high: number): void {
  const [a, b] = [half(y) + 0.04, half(y + high) + 0.04];
  d.out.quad(material, turned([u - wide / 2, y, a], side), turned([u + wide / 2, y, a], side), turned([u + wide / 2, y + high, b], side), turned([u - wide / 2, y + high, b], side));
}

/** The shaft, course by course, each a shade of its own, and the pyramid's slabs. */
function shaft(d: Draw): void {
  const step = d.full ? COURSE : 7;
  for (let side = 0; side < 4; side++) {
    for (const [from, to, material] of [[0, CHANGE, "obeliskLower"], [CHANGE, BAND, "obeliskBand"], [BAND, SHOULDER, "obelisk"]] as const) {
      const rows = Math.max(1, Math.round((to - from) / step));
      for (let i = 0; i < rows; i++) strip(d, side, material, from + ((to - from) * i) / rows, from + ((to - from) * (i + 1)) / rows, 0.975 + 0.05 * hash(i, side, from));
    }
    const slabs = d.full ? 13 : 2;
    for (let i = 0; i < slabs; i++) {
      const [y0, y1] = [SHOULDER + ((HEIGHT - SHOULDER) * i) / slabs, SHOULDER + ((HEIGHT - SHOULDER) * (i + 1)) / slabs];
      strip(d, side, "obelisk", y0, y1, (i % 2 ? 0.975 : 1.015) + 0.03 * hash(i, side, 7));
    }
    // two small windows in each face of the pyramid, and two red lamps above them
    for (const u of [-0.95, 0.95]) {
      patch(d, side, "opening", u, 153.6, 0.75, side === 0 ? 0.61 : 0.46);
      if (d.full) patch(d, side, "lamp", u, 157.3, 0.3, 0.3);
    }
  }
}

/** The east door and the glass screening room before it. */
function entrance(d: Draw): void {
  const [wide, high, out] = [4, 4.6, half(0) + 5.6];
  const back = half(high) - 0.2;
  d.out.box("glass", [-wide, 0, back], [wide, high - 0.45, out], 0.55, "-z -y +y");
  d.out.box("frame", [-wide - 0.15, high - 0.45, back], [wide + 0.15, high, out + 0.15], 1.25, "-z");
  for (const x of [-wide - 0.15, wide - 0.3]) d.out.box("frame", [x, 0, out - 0.3], [x + 0.45, high - 0.45, out + 0.15], 1.25, "-y +y");
  if (d.full) {
    for (let u = -wide; u <= wide + 0.01; u += wide / 3) d.out.stick("frame", [u, 0, out + 0.04], [u, high - 0.45, out + 0.04], 0.14);
    for (const x of [-wide - 0.04, wide + 0.04]) for (let z = back + 1.4; z <= out; z += 1.4) d.out.stick("frame", [x, 0, z], [x, high - 0.45, z], 0.12);
    d.out.stick("frame", [-wide, 2.5, out + 0.05], [wide, 2.5, out + 0.05], 0.1);
  } else d.out.stick("frame", [0, 0, out + 0.04], [0, high - 0.45, out + 0.04], 0.3);
}

/** The walled-up west door, which shows as a shallow recess. */
function alcove(d: Draw): void {
  patch(d, 2, "obeliskLower", 0, 0, 2.6, 4.9);
  patch(d, 2, "opening", 0, 0.05, 1.83, 4.3);
}

/** The ring of fifty flags on the paved circle round the foot. */
function flags(d: Draw): void {
  const [ring, high] = [37, 7.6];
  for (let i = 0; i < 60; i++) {
    const [a, b] = [(i / 60) * Math.PI * 2, ((i + 1) / 60) * Math.PI * 2];
    const at = (t: number, r: number): Vec3 => [r * Math.sin(t), 0.08, r * Math.cos(t)];
    d.out.quad("paving", at(a, ring - 4), at(a, ring + 2), at(b, ring + 2), at(b, ring - 4), 1.04);
  }
  for (let i = 0; i < 50; i++) {
    const t = ((i + 0.5) / 50) * Math.PI * 2;
    const [x, z] = [ring * Math.sin(t), ring * Math.cos(t)];
    d.out.stick("antenna", [x, 0, z], [x, high, z], 0.14);
    // every flag flies the same way: red and white stripes, and the blue of the union
    for (let k = 0; k < 7; k++) {
      const [y0, y1] = [high - 1.5 + (k * 1.5) / 7, high - 1.5 + ((k + 1) * 1.5) / 7];
      const from = k >= 3 ? 1 : 0.07;
      for (const flip of [false, true]) {
        const edge: readonly Vec3[] = [[x + from, y0 - 0.05 * from, z], [x + 2.3, y0 - 0.3, z + 0.25], [x + 2.3, y1 - 0.3, z + 0.25], [x + from, y1 - 0.05 * from, z]];
        const [p, q, r, s] = flip ? [edge[1]!, edge[0]!, edge[3]!, edge[2]!] : [edge[0]!, edge[1]!, edge[2]!, edge[3]!];
        d.out.quad(k % 2 ? "white" : "red", p, q, r, s);
      }
    }
    for (const flip of [false, true]) {
      const union: readonly Vec3[] = [[x + 0.07, high - 1.5 + (3 * 1.5) / 7, z], [x + 1, high - 0.91, z + 0.07], [x + 1, high - 0.05, z + 0.07], [x + 0.07, high, z]];
      const [p, q, r, s] = flip ? [union[1]!, union[0]!, union[3]!, union[2]!] : [union[0]!, union[1]!, union[2]!, union[3]!];
      d.out.quad("clockBlue", p, q, r, s);
    }
  }
}

function build(detail: Detail): Mesh {
  const d: Draw = { out: new Builder(), full: detail === "full" };
  shaft(d);
  entrance(d);
  alcove(d);
  if (d.full) flags(d);
  return d.out.done();
}

export const washingtonMonument: Landmark = {
  id: "washington-monument",
  name: { en: "Washington Monument", ja: "ワシントン記念塔" },
  place: { en: "Washington, D.C., United States", ja: "アメリカ・ワシントンD.C." },
  year: 1884,
  height: HEIGHT,
  heightSource: {
    en: "National Geodetic Survey, 2013–14: 169.046 m (554 ft 7 11/32 in), as given by English Wikipedia",
    ja: "アメリカ国立測地測量局の2013〜14年の測量：169.046m（554フィート7と11/32インチ）。ウィキペディア英語版によります",
  },
  at: { lon: -77.0353, lat: 38.8894 },
  turn: 90,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Greyfiveys (CC BY-SA 4.0) and Iswzo (CC BY-SA 4.0), Wikimedia Commons; widths from the National Park Service",
      ja: "Greyfiveys（CC BY-SA 4.0）とIswzo（CC BY-SA 4.0）の写真（ウィキメディア・コモンズ）をなぞって作成。幅はアメリカ国立公園局の数字です",
    },
    basedOn: {
      en: "A shaft 16.8 m square at the foot and 10.5 m at the top, the two shades of marble, the east screening room and the fifty flags",
      ja: "下が16.8m四方、上が10.5m四方の塔身、2色の大理石、東側の保安検査所、50本の星条旗",
    },
  },
  tags: ["monument", "obelisk", "washington"],
  status: "real",
  setting: { surroundings: "grass", light: "flood", lamp: "#fff0d2" },
  build,
};
