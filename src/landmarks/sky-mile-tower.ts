import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

const height = 1700;
const glass = "skyMileTowerGlass";
const pale = "skyMileTowerSkyGlass";
const blue = "skyMileTowerBayGlass";
const lobby = "skyMileTowerAtriumGlass";
const spandrel = "skyMileTowerSpandrel";
const metal = "skyMileTowerAluminium";
const steel = "skyMileTowerSteel";
const white = "skyMileTowerEnamel";
const soffit = "skyMileTowerSoffit";
const stone = "skyMileTowerStone";
const roof = "skyMileTowerRoof";

type Tier = readonly [base: number, top: number, left: number, right: number, back: number, front: number];

// The two banks exchange width above each open court.
const west: Tier[][] = [
  [
    [0, 73, -69, 11, 66, 245], [77, 378, -69, 11, 66, 245],
    [378, 678, -59, -34, 66, 232], [678, 1004, -46, 8, 66, 219],
    [1004, 1378, -36, -15, 66, 212], [1378, 1598, -25, 4, 66, 197],
    [1598, height, -25, -4, 66, 197],
  ],
  [
    [0, 378, -72, 12, -71, 71], [378, 678, -61, -33, -71, 71],
    [678, 1004, -48, 9, -71, 71], [1004, 1409, -39, -14, -71, 71],
    [1409, 1598, -26, 5, -36, 71], [1598, height, -26, -4, -36, 71],
  ],
  [
    [0, 386, -66, 10, -244, -66], [408, 674, -56, -35, -233, -66],
    [674, 1001, -43, 7, -221, -66], [1001, 1046, -34, -16, -221, -66],
    [1050, 1384, -34, -16, -210, -66], [1384, height, -24, -5, -199, -34],
  ],
];
const east: Tier[][] = [
  [
    [0, 73, 45, 67, 66, 239], [77, 395, 45, 67, 66, 239],
    [395, 696, -10, 56, 66, 232], [696, 1014, 24, 45, 66, 219],
    [1014, 1416, -7, 33, 66, 212], [1416, 1547, 12, 26, 66, 197],
  ],
  [
    [0, 410, 43, 72, -71, 71], [410, 681, -11, 61, -71, 71],
    [681, 1040, 23, 49, -71, 71], [1040, 1376, -8, 37, -71, 71],
    [1376, 1547, 11, 27, -71, 71],
  ],
  [
    [0, 386, 44, 69, -244, -66], [408, 762, -9, 58, -233, -66],
    [762, 1046, 25, 46, -221, -66], [1050, 1384, -6, 34, -210, -66],
    [1384, 1547, 13, 25, -199, -66],
  ],
];

function plan(left: number, right: number, back: number, front: number): [number, number][] {
  const cut = Math.min(9, (right - left) * 0.18);
  const inset = Math.min(15, (front - back) * 0.12);
  return [
    [left + cut, front], [right - cut, front], [right, front - inset], [right, back + inset],
    [right - cut, back], [left + cut, back], [left, back + inset], [left, front - inset],
  ];
}

function facade(out: Builder, a: Vec3, b: Vec3, face: number, seed: number, full: boolean): void {
  const width = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const dx = (b[0] - a[0]) / width;
  const dz = (b[2] - a[2]) / width;
  const normal: Vec3 = [-dz, 0, dx];
  const p = (u: number, y: number, d = 0): Vec3 => [a[0] + u * dx - d * dz, y, a[2] + u * dz + d * dx];
  const along = (length: number): Vec3 => [length * dx, 0, length * dz];
  const top = (u: number) => a[1] + (b[1] - a[1]) * u / width;
  const outer = face % 2 === 0;
  const broad = outer && width > 18;
  const tint = broad ? glass : outer ? pale : blue;
  const base = seed % 10000;
  const low = Math.min(a[1], b[1]);
  const sill = base + (base === 0 ? 18 : 13);
  const shade = outer ? 1 : 0.79;

  if (!full) {
    out.quad(tint, p(0, base), p(width, base), b, a, shade);
    return;
  }
  out.pane(lobby, p(0, base), along(width), [0, sill - base, 0], shade);

  const bays = Math.max(2, Math.round(width / (outer ? 3.55 : 6.8)));
  const pitch = width / bays;
  for (let j = 0; j < bays; j++) {
    const u = j * pitch;
    const v = u + pitch;
    const reflection = Math.sin((j + seed) * 1.79) + 0.6 * Math.cos(j * 0.52 + face);
    const paint = broad && reflection > 1.27 ? pale : broad && reflection < -1.28 ? blue : tint;
    out.quad(paint, p(u, sill), p(v, sill), p(v, top(v)), p(u, top(u)), shade * (0.93 + 0.042 * reflection));
    if (j === 0) continue;
    const fin = j % 5 === 0;
    out.rib(fin ? metal : steel, p(u, base), p(u, top(u) - 0.8), fin ? 0.42 : 0.155, fin ? 0.94 : 0.39, normal);
  }

  const rise = 4.65;
  const slope = (b[1] - a[1]) / width;
  for (let row = 0; ; row++) {
    const y = sill + row * rise;
    const limit = y + 1.7;
    if (limit >= Math.max(a[1], b[1])) break;
    const left = limit > a[1] ? (limit - a[1]) / slope : 0;
    const right = limit > b[1] ? (limit - a[1]) / slope : width;
    if (right - left < 0.5) continue;
    const belt = row % 10 === 0;
    const weather = 0.92 + 0.06 * Math.sin(row * 2.38 + seed);
    out.pane(spandrel, p(left, y, 0.054), along(right - left), [0, belt ? 1.48 : 0.92, 0], shade * weather);
    if (!outer) continue;
    if (belt) {
      out.rib(metal, p(left, y + 1, 0.03), p(right, y + 1, 0.03), 0.61, 0.86, normal);
    } else {
      out.pane(metal, p(left, y + 0.8, 0.087), along(right - left), [0, 0.21, 0], weather);
    }
    if ((row + seed) % 4 === 0 && y + rise < low) {
      const bay = (row * 13 + seed) % (bays - 1);
      const drop = 0.75 + 0.32 * ((row + face) % 7);
      out.pane("skyMileTowerBlind", p(bay * pitch, y + rise - drop, 0.032), along(2 * pitch), [0, drop, 0], 0.86);
    }
  }

  out.block(base === 0 ? stone : steel, p(0, base, -0.2), along(width), [0, base === 0 ? 1.35 : 1, 0], [-dz * 1.6, 0, dx * 1.6]);
  out.rib(white, p(0, sill - 1.2), p(width, sill - 1.2), 1.1, 1.15, normal);
  out.rib(metal, p(0, base + 3.9), p(width, base + 3.9), 0.48, 0.8, normal);
  out.rib(steel, p(0, a[1] - 1.65), p(width, b[1] - 1.65), 1.5, 1, normal);
  out.rib(white, p(0.65, base), p(0.65, top(0.65) - 1), 1.15, 1.12, normal);
  if (!broad) return;

  // Paired braces meet over the double-height lobbies.
  const divisions = Math.max(1, Math.round((low - sill) / 91));
  const h = (low - sill - 4) / divisions;
  const panels = Math.ceil(width / 84);
  for (let i = 0; i < panels; i++) {
    const left = width * i / panels;
    const right = width * (i + 1) / panels;
    for (let k = 0; k < divisions; k++) {
      const y = sill + k * h;
      const reverse = k % 2 === 1;
      const joint = p((left + right) / 2, reverse ? y : y + h, 0.65);
      for (const u of [left + 1, right - 1]) {
        out.stick(metal, p(u, reverse ? y + h : y, 0.65), joint, 1.25, 1.4, normal);
      }
    }
  }
  for (const u of [0.19, 0.5, 0.81]) {
    out.stick(base === 0 ? stone : metal, p(width * u, base, 0.5), p(width * u, sill, 0.5), 1.6, 2, normal);
  }
  if (base !== 0 || width < 29 || face % 4 !== 0) return;
  out.block(steel, p(width * 0.3, 6.6, -0.1), along(width * 0.4), [0, 0.84, 0], [-dz * 8, 0, dx * 8]);
  for (let j = -4; j <= 4; j++) {
    const u = width / 2 + j * 2.9;
    out.stick(metal, p(u, 0, 1.5), p(u, 6.6, 1.5), 0.24, 0.4, normal);
    if (j < 4) out.pane(blue, p(u, 0, 1.45), along(2.9), [0, 6.6, 0]);
  }
}

function canopy(out: Builder, a: Vec3, b: Vec3, centre: Vec3, full: boolean): void {
  if (!full) {
    out.tri(roof, centre, a, b);
    return;
  }
  const point = (p: Vec3, t: number): Vec3 => [
    p[0] + t * (centre[0] - p[0]),
    p[1] + t * (centre[1] - p[1]),
    p[2] + t * (centre[2] - p[2]),
  ];
  let start = 0;
  for (const [end, paint] of [
    [0.035, white], [0.14, steel], [0.16, metal], [0.44, blue],
    [0.46, metal], [0.72, glass], [0.745, metal],
  ] as const) {
    out.quad(paint, point(a, start), point(b, start), point(b, end), point(a, end));
    start = end;
  }
  out.tri(roof, centre, point(a, start), point(b, start));
}

function wing(out: Builder, index: number, tiers: Tier[], full: boolean): void {
  for (const [level, [base, end, left, right, back, front]] of tiers.entries()) {
    const next = tiers[level + 1];
    const outline = plan(left, right, back, front);
    const shoulder = next && next[0] === end
      ? plan(Math.min(left + 8, Math.max(left, next[2])), Math.max(right - 8, Math.min(right, next[3])),
        Math.max(back, next[4]), Math.min(front, next[5]))
      : outline;
    const summit = (z: number) => Math.min(end, height + Math.min(0, z + 34));
    const centreZ = (back + front) / 2;
    const centre: Vec3 = [(left + right) / 2, summit(centreZ), centreZ];
    const row = outline.map(([x, z]): Vec3 => [x, next && shoulder !== outline ? end - 9 : summit(z), z]);
    for (const [i, a] of row.entries()) {
      const j = (i + 1) % row.length;
      const b = row[j]!;
      facade(out, a, b, i, (index * 10 + i) * 10000 + base, full);
      if (!next) {
        canopy(out, a, b, centre, full);
      } else if (shoulder !== outline) {
        const [x, z] = shoulder[i]!;
        const [u, v] = shoulder[j]!;
        const c: Vec3 = [u, end, v];
        const d: Vec3 = [x, end, z];
        out.quad(steel, a, b, c, d, 0.88);
        out.tri(roof, centre, d, c);
        if (full) {
          out.stick(metal, a, d, 0.85);
          out.stick(metal, a, b, 0.75);
        }
      } else {
        out.tri(roof, centre, a, b);
      }
      if (base > 0) {
        out.tri(soffit, [centre[0], base, centre[2]], [b[0], base, b[2]], [a[0], base, a[2]], 0.72);
      }
    }
  }
}

function galleries(out: Builder, full: boolean): void {
  // Recessed transfer halls leave a clear passage from the bay through each court.
  for (const [base, top, left, right, depth] of [
    [255, 378, 9, 46, 58], [378, 410, -11, 46, 54],
    [597, 678, -36, -8, 51], [678, 748, 6, 26, 47],
    [902, 1004, 6, 26, 48], [1004, 1040, -17, 26, 44],
    [1040, 1075, -17, -5, 39], [1238, 1376, -17, -5, 38],
    [1376, 1409, -17, 14, 32], [1409, 1420, 2, 14, 28],
    [1440, 1452, 2, 14, 25], [1480, 1492, 2, 14, 25], [1523, 1534, 2, 14, 25],
  ] as const) {
    out.box(lobby, [left, base, -depth], [right, top, depth], 0.87);
    if (!full) continue;
    const width = right - left;
    const bays = Math.ceil(width / 3.2);
    for (const y of [base, top - 1.6]) {
      out.block(steel, [left, y, -depth - 1], [width, 0, 0], [0, 1.6, 0], [0, 0, 2 * depth + 2]);
    }
    for (const side of [-1, 1]) {
      const normal: Vec3 = [0, 0, side];
      const z = side * depth;
      for (let k = 1; k < bays; k++) {
        const x = left + width * k / bays;
        out.rib(metal, [x, base, z], [x, top, z], 0.27, 0.48, normal);
      }
      for (let y = base + 4.65; y < top - 2; y += 4.65) {
        out.rib(spandrel, [left, y, z], [right, y, z], 0.83, 0.28, normal);
      }
      for (const x of [left + 1, right - 1]) {
        out.stick(metal, [x, base + 1, z], [(left + right) / 2, Math.min(top - 1, base + 22), z], 1, 1.55, normal);
      }
    }
  }

  for (const [left, right] of [[-61, -39], [46, 65]] as const) {
    out.block(steel, [left, 391, -244], [right - left, 0, 0], [0, 3, 0], [0, 0, 186]);
    if (!full) continue;
    for (const x of [left + 2, right - 2]) {
      out.stick(metal, [x, 392, -206], [x, 411, -94], 1.35);
      out.stick(steel, [x, 392, -161], [x, 384, -87], 1.6);
    }
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  for (const [i, tiers] of [...west, ...east].entries()) wing(out, i, tiers, full);
  galleries(out, full);
  return out.done();
}

export const skyMileTower: Landmark = {
  id: "sky-mile-tower",
  name: { en: "Sky Mile Tower", ja: "スカイマイルタワー" },
  place: { en: "JP", ja: "日本" },
  year: 0,
  status: "cancelled",
  statusNote: {
    en: "The tower was never built, and the proposed site is still part of Tokyo Bay.",
    ja: "タワーは建てられず、予定地は今も東京湾の海のままです。",
  },
  height,
  heights: { architectural: height },
  heightSource: { en: "English Wikipedia: 1700 m", ja: "ウィキペディア英語版：1700m" },
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Rantsadan (CC0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのRantsadan（CC0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "I followed the staggered steps on both sides, the narrow horizontal gaps and the roof sloping down to the right in Rantsadan’s outline.",
      ja: "Rantsadanの図を見て、左右で高さの違う段、横に細く開いたすき間、右に下がる屋根の形をなぞりました。",
    },
  },
  tags: ["skyscraper", "tokyo", "japan", "unbuilt"],
  setting: { surroundings: "waterfront", light: "offices", lamp: "#ffdaab" },
  build,
};
