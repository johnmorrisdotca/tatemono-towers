import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

const height = 1758.7;
const roof = 5280 * 0.3048;
const storey = roof / 528;
const glass = "theIllinoisGlass";
const pearl = "theIllinoisPearlGlass";
const smoke = "theIllinoisSmokeGlass";
const trim = "theIllinoisAluminium";
const steel = "theIllinoisSteel";
const bronze = "theIllinoisBronze";
const frame = "theIllinoisFrame";
const stone = "theIllinoisStone";
const paving = "theIllinoisPaving";
const beacon = "theIllinoisBeacon";

type Point = readonly [number, number];
type Level = readonly [floor: number, left: Point, front: Point, start: number, end: number, projection: number, right: Point];

// The elevator banks break through the sloping sides of the tripod.
const levels: readonly Level[] = [
  [0, [-54, -54], [-21, 73], 21, 23, 0, [75, -19]],
  [45, [-50, -50], [-19.5, 67.5], 21, 23, 0, [69.4, -17.6]],
  [140, [-41, -40], [-16, 55], 6.5, 24, 7, [57, -14.5]],
  [225, [-40, -33], [-13, 44.5], -3, 25, 13, [46, -11.6]],
  [273, [-40, -28], [-11.4, 38.5], -9.5, 26, 16, [39.8, -10]],
  [274, [-40, -28], [-11.4, 38.4], -9.5, 19.5, 11.5, [39.7, -10]],
  [320, [-39.6, -24], [-9.7, 32.7], -8.2, 20, 14, [33.7, -8.5]],
  [321, [-31.3, -21], [-9.6, 32.6], -8.1, 20, 14, [33.6, -8.5]],
  [332, [-30.8, -20], [-9.2, 31.2], -7.7, 20, 14.5, [32.2, -8.2]],
  [333, [-30.7, -20], [-9.2, 31.1], -7.7, 12.8, 9, [32.1, -8.2]],
  [369, [-25.5, -17], [-7.9, 26.5], -6.6, 13.1, 10, [27.4, -7]],
  [372, [-19.4, -16], [-7.8, 26.2], -6.5, 13.1, 10, [27, -6.9]],
  [391, [-18.2, -15], [-7.1, 23.8], -5.9, 13.3, 11, [24.6, -6.3]],
  [392, [-18.1, -15], [-7.1, 23.7], -5.9, 6, 6, [24.5, -6.3]],
  [453, [-12.3, -10], [-4.7, 16.2], -3.7, 6.4, 7, [16.6, -4.2]],
  [454, [-12.2, -10], [-4.7, 16.1], -3.7, 3, 3, [16.5, -4.2]],
  [500, [-7.5, -6], [-3, 10], -2, 2.5, 2, [10.2, -2.6]],
  [528, [-4.1, -4], [-1.7, 5.6], -1, 1.6, 0.8, [5.8, -1.5]],
];

function plan([, left, front, start, end, projection, right]: Level): Point[] {
  const wall = (x: number, offset: number): Point =>
    [x, front[1] + (right[1] - front[1]) * (x - front[0]) / (right[0] - front[0]) + offset];
  return [left, front, wall(start, 0), wall(end, projection), wall(end + 1.6, 0), right];
}

const windows = [glass, pearl, smoke, glass, pearl, glass] as const;
const bands = [34, 57, 68, 76, 116, 158, 203, 228, 237, 263, 295, 312, 329, 334, 348, 365, 379, 391, 411, 425, 438, 454, 466, 482, 498, 513];

function lightShaft(out: Builder): void {
  const rows = levels.filter(([floor]) => floor !== 140 && floor !== 225 && floor !== 500).map((level) => {
    const [floor, left, front, , , , right] = level;
    const at = ([x, z]: Point): Vec3 => [x, floor * storey, z];
    return { floor, left: at(left), front: at(front), bank: at(plan(level)[3]!), right: at(right) };
  });
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1]!;
    const b = rows[i]!;
    out.quad(glass, a.left, a.front, b.front, b.left, 0.82);
    out.quad(glass, a.right, a.left, b.left, b.right);
    if (b.floor <= 45) {
      out.quad(pearl, a.front, a.right, b.right, b.front);
      continue;
    }
    // The dark face of the lift bank widens from a point to the front corner.
    if (a.floor === 45) {
      out.tri(pearl, a.front, a.bank, b.front);
      out.tri(smoke, a.bank, b.bank, b.front);
    } else {
      out.quad(b.floor - a.floor === 1 && a.bank[0] > b.bank[0] + 2 ? trim : smoke,
        a.front, a.bank, b.bank, b.front);
    }
    out.quad(pearl, a.bank, a.right, b.right, b.bank);
  }
  const cap = rows[rows.length - 1]!;
  out.quad(steel, cap.left, cap.front, cap.bank, cap.right);
}

function shaft(out: Builder, full: boolean): void {
  if (!full) {
    lightShaft(out);
    return;
  }
  for (let tier = 1; tier < levels.length; tier++) {
    const low = levels[tier - 1]!;
    const high = levels[tier]!;
    const base = plan(low);
    const top = plan(high);
    const count = high[0] - low[0];
    for (let face = 0; face < base.length; face++) {
      const next = (face + 1) % base.length;
      const a = base[face]!;
      const b = base[next]!;
      const c = top[face]!;
      const d = top[next]!;
      const width = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const upper = Math.hypot(d[0] - c[0], d[1] - c[1]);
      const point = (u: number, floor: number, lip = 0): Vec3 => {
        const t = (floor - low[0]) / count;
        const x = (1 - u) * (a[0] + t * (c[0] - a[0])) + u * (b[0] + t * (d[0] - b[0]));
        const z = (1 - u) * (a[1] + t * (c[1] - a[1])) + u * (b[1] + t * (d[1] - b[1]));
        const flare = 1 + lip / Math.hypot(x, z);
        return [x * flare, floor * storey, z * flare];
      };
      const bank = face === 2 && high[0] > 45;
      const material = face === 2 && !bank ? pearl : windows[face]!;
      const shade = face === 3 ? 0.47 : face === 0 ? 0.82 : 1;
      const parapet = count <= 3 && (width - upper > 2 || (face === 4 && upper - width > 2));
      if (count <= 3) {
        out.quad(parapet ? trim : material, point(0, low[0]), point(1, low[0]), point(1, high[0]), point(0, high[0]), shade);
        continue;
      }

      const bays = Math.ceil(Math.max(width, upper) / 3.8);
      const rail = face === 0 || face === 5 ? steel : trim;
      const normal: Vec3 = [a[1] - b[1], 0, b[0] - a[0]];
      for (let j = 1; j < bays; j++) {
        out.rib(frame, point(j / bays, low[0]), point(j / bays, high[0]), 0.095, 0.11, normal);
      }
      out.stick(rail, point(0, low[0]), point(0, high[0]), 0.19, 0.19);

      for (let f = low[0]; f < high[0]; f++) {
        const belt = bands.includes(f + 1);
        const sill = f + (belt ? 0.57 : 0.69);
        const tone = 0.945 + 0.045 * Math.cos(f * 2.17 + face);
        for (let j = 0; j < bays; j++) {
          const l = j / bays;
          const r = (j + 1) / bays;
          const tint = 0.95 + 0.05 * Math.sin(j * 17.3 + f * 0.19 + Math.floor(f / 5) * 3.1);
          out.quad(material, point(l, f), point(r, f), point(r, sill), point(l, sill), shade * tone * tint);
        }
        // Each projecting floor has a shaded soffit, a folded metal edge and a bright upper lip.
        const edge = (m: MaterialName, y0: number, r0: number, y1: number, r1: number, light: number) =>
          out.quad(m, point(0, y0, r0), point(1, y0, r0), point(1, y1, r1), point(0, y1, r1), light);
        const lip = belt ? 0.85 : 0.54;
        edge(frame, sill, 0, sill, lip, 0.62);
        edge(belt ? bronze : rail, sill, lip, f + 0.94, lip, tone * (bank ? 0.7 : shade));
        edge(belt ? bronze : trim, f + 0.94, lip, f + 1, lip + 0.07, 1);
        edge(steel, f + 1, lip + 0.07, f + 1, 0, 0.86);
      }
      if (bank && high[0] >= 273 && high[0] <= 453 && high[0] !== 320 && high[0] !== 369) {
        const start = Math.max(low[0], high[0] - 12);
        const u = 1 - 1.7 / upper;
        out.rib(frame, point(u, start, 0.45), point(u, high[0], 0.45), 2.65, 0.36, normal);
        for (let f = start; f < high[0]; f++) {
          out.stick(steel, point(u - 1.3 / upper, f + 0.8, 1), point(u + 1.3 / upper, f + 0.8, 1), 0.26, 0.24);
        }
      }
    }
  }
  const cap = plan(levels[levels.length - 1]!);
  cap.forEach(([x, z], i) => {
    const [u, v] = cap[(i + 1) % cap.length]!;
    out.tri(steel, [0, roof, 0], [x, roof, z], [u, roof, v]);
  });
}

function lookout(out: Builder, full: boolean): void {
  const y = 457 * storey;
  const deck: Point[] = [[-19.6, -3], [-11, 4], [-5, 3], [-7, -8], [-16.5, -8]];
  const top = y + 10.6;
  deck.forEach(([x, z], i) => {
    const [u, v] = deck[(i + 1) % deck.length]!;
    out.tri(steel, [u, top, v], [x, top, z], [-8, y, -3], 0.72);
    if (full) out.stick(trim, [x, top, z], [-8, y, -3], 0.44);
  });
  if (!full) {
    out.prism(glass, deck, top, top + 4.1, { shade: 0.63, top: trim });
    return;
  }
  out.prism(frame, deck, top, top + 1.1);
  out.prism(glass, deck, top + 1.1, top + 3.5, { shade: 0.63 });
  out.prism(trim, deck, top + 3.5, top + 4.1);
}

function mast(out: Builder, full: boolean): void {
  if (!full) {
    out.turned(steel, [[3.9, roof], [2.4, 1694]], 0, 0, 4);
    out.turned(beacon, [[2.4, 1694], [1.45, 1696]], 0, 0, 4);
    out.turned(steel, [[1.45, 1696], [0.68, height - 1.8]], 0, 0, 4);
    out.prism(beacon, [[0, 0.68], [0.68, 0], [0, -0.68], [-0.68, 0]], height - 1.8, height);
    return;
  }
  const n = 16;
  out.turned(steel, [[3.9, roof], [2.9, 1668], [2.4, 1694], [1.45, 1696], [0.68, 1749], [0.48, height - 1.8]], 0, 0, n);
  for (let i = 0; i < 26; i++) {
    const y = roof + i * 3.2;
    const r = 4.34 - i * 0.058;
    out.turned(trim, [[r - 0.6, y], [r, y + 0.16], [r, y + 0.84], [r - 0.6, y + 1]], 0, 0, n);
  }
  for (let i = 0; i < 6; i++) {
    const angle = i * Math.PI / 3;
    const at = (r: number, y: number): Vec3 => [r * Math.sin(angle), y, r * Math.cos(angle)];
    out.tube(trim, at(3.85, roof), at(2.36, 1695), 0.25);
    out.tube(trim, at(1.44, 1695), at(0.64, 1749), 0.14);
  }
  out.turned(beacon, [[2.25, 1694], [2.65, 1694.2], [2.65, 1695.5], [1.4, 1696]], 0, 0, n);
  out.turned(beacon, [[0.48, height - 1.8], [0.9, height - 1.5], [0.9, height - 0.4], [0.35, height]], 0, 0, n);
  out.prism(beacon, Array.from({ length: n }, (_, i): Point => {
    const a = 2 * Math.PI * i / n;
    return [0.35 * Math.sin(a), 0.35 * Math.cos(a)];
  }), height - 0.5, height);
}

function podium(out: Builder, full: boolean): void {
  // The open galleries meet the stepped terraces at the entrance.
  out.box(frame, [-136, 0, -67], [-10, 6, 62]);
  out.box(smoke, [-85, 6, -47], [-16, 42, 45], 0.57);
  for (let i = 0; i <= (full ? 8 : 3); i++) {
    for (let j = 0; j <= 6; j += full ? 1 : 6) {
      if (i > 3 && i < 8 && j > 0 && j < 6) continue;
      const x = -131 + i * 13;
      const z = -62 + j * 19.8;
      out.block(i < 4 ? frame : steel, [x - 1, 6, z - 1], [2, 0, 0], [0, 37, 0], [0, 0, 2]);
    }
  }
  for (let i = full ? 1 : 5; i <= 5; i++) {
    const y = 6 + 7.4 * i;
    out.box(i === 5 ? steel : frame, [-136, y - 1.2, -67], [-12, y, 62], 0.9);
    if (!full) continue;
    for (const s of [-1, 1]) {
      const z = s > 0 ? 60.5 : -65.5;
      out.stick(trim, [-134, y - 0.22, z + 1.55 * s], [-13, y - 0.22, z + 1.55 * s], 0.24);
      for (let j = 0; j < 23; j++) {
        const x = -85 + 3 * j;
        out.pane(glass, [x + (s < 0 ? 3 : 0), y - 7.4, s > 0 ? 45.1 : -47.1], [s * 2.86, 0, 0], [0, 6.2, 0], 0.68 + 0.13 * Math.cos(j + i));
      }
      if (i === 5) continue;
      out.stick(steel, [-133, y + 1.12, z], [-14, y + 1.12, z], 0.12);
      for (let j = 0; j < 30; j++) {
        const x = -132 + j * 4;
        out.stick(steel, [x, y, z], [x, y + 1.14, z], 0.09);
      }
    }
  }

  for (let step = 0; step < 4; step++) {
    const y = step * 10.6;
    const left = -36 + step * 5.7;
    const right = 174 - step * 25.5;
    const front = 104 - step * 10;
    const back = -99 + step * 9;
    const terrace = (inset: number): Point[] => [
      [left + inset, front - inset], [right - 56, front - inset], [right - inset, front - 54],
      [right - inset, back + 39], [right - 41, back + inset], [left + inset, back + inset],
    ];
    if (!full) {
      out.prism(stone, terrace(0), y, y + 10.6, { top: paving });
      continue;
    }
    for (let i = 0; i < 3; i++) {
      const h = y + i * 10.6 / 3;
      const line = h + 10.6 / 3;
      out.prism(smoke, terrace(1.3), h, line - 1.85, { shade: 0.7, top: false });
      out.prism(stone, terrace(0), line - 1.85, line - 0.24, { shade: 0.96 + 0.035 * Math.sin(step + i), top: false });
      out.prism(trim, terrace(0), line - 0.24, line, { top: paving });
      const outer = terrace(0);
      const inner = terrace(1.3);
      outer.forEach(([x, z], k) => {
        const next = (k + 1) % outer.length;
        const [u, v] = outer[next]!;
        const [a, b] = inner[k]!;
        const [c, d] = inner[next]!;
        const soffit = line - 1.85;
        out.quad(stone, [a, soffit, b], [c, soffit, d], [u, soffit, v], [x, soffit, z], 0.55);
        const bays = Math.ceil(Math.hypot(c - a, d - b) / 5);
        for (let j = 0; j < bays; j++) {
          const px = a + (c - a) * j / bays;
          const pz = b + (d - b) * j / bays;
          out.rib(bronze, [px, h, pz], [px, soffit, pz], 0.19, 0.32, [b - d, 0, c - a]);
        }
      });
    }
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  podium(out, full);
  shaft(out, full);
  lookout(out, full);
  mast(out, full);
  return out.done();
}

export const theIllinois: Landmark = {
  id: "the-illinois",
  name: { en: "The Illinois", ja: "ザ・イリノイ" },
  place: { en: "Chicago, Illinois, United States", ja: "アメリカ・イリノイ州シカゴ" },
  year: 0,
  status: "cancelled",
  statusNote: {
    en: "Frank Lloyd Wright described the design in his 1957 book, but the tower was never built and does not stand in Chicago today.",
    ja: "フランク・ロイド・ライトが1957年の著書で紹介した計画は実現せず、この塔がシカゴに建つことはありませんでした。",
  },
  height,
  heights: { architectural: height, roof },
  heightSource: { en: "English Wikipedia: 1758.7 m", ja: "ウィキペディア英語版：1758.7m" },
  shape: {
    licence: { en: "Drawn for this package (MIT) from a rendering", ja: "完成予想図をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from a rendering by Milkomède (CC BY-SA 4.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのMilkomède（CC BY-SA 4.0）の完成予想図をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "We followed the stepped base, projecting elevator banks, horizontal bands and slender mast in Milkomède’s rendering of The Illinois.",
      ja: "Milkomèdeが描いたザ・イリノイの完成予想図を見ながら、階段状の土台、外に張り出したエレベーター、横の帯、細いアンテナの形をなぞりました。",
    },
  },
  tags: ["skyscraper", "chicago", "wright", "unbuilt"],
  setting: { surroundings: "city", light: "offices", lamp: "#ffd192", rings: [1695] },
  build,
};
