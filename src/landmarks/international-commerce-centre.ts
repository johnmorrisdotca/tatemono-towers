// International Commerce Centre, Hong Kong. Four glass sheets sweep out over the lobby,
// narrow towards the roof and stand free above it, with a deep fold between each pair.
import { Builder, type Mesh } from "../mesh.ts";
import { striped } from "../parts/facade.ts";
import type { Point } from "../parts/plan.ts";
import type { Detail, Landmark } from "../types.ts";
import { add, cross, hash, scale, sub, unit, type Vec3 } from "../vec.ts";

const TOP = 484;
const ROOF = 478;
const LOBBY = 30.6;
const HALF: readonly Point[] = [
  [0, LOBBY], [20, 35.5], [26, 34.3], [32, 33.4], [40, 32.9], [55, 32.2], [70, 31.6],
  [90, 31], [100, 30.6], [110, 30.55], [120, 30.55], [160, 30.55], [200, 30.55],
  [240, 30.55], [260, 30.55], [280, 30.35], [299.4, 30], [300.6, 30.6], [320, 29.9],
  [340, 29.3], [360, 28.6], [380, 28.2], [400, 27.7], [420, 27.15], [440, 26.6],
  [460, 26.2], [TOP, 25.6],
];
const SHEET: readonly Point[] = [
  [20, 16.5], [31, 17], [44, 19.2], [62, 21.7], [70, 22.6], [81, 23.6], [95, 25.2], [110, 26.55],
];

function curve(points: readonly Point[], y: number): number {
  const slope = (i: number): number => {
    const a = points[i]!, b = points[i + 1]!;
    return (b[1] - a[1]) / (b[0] - a[0]);
  };
  const tangent = (i: number): number => {
    if (i === 0 || (points === HALF && i === 1)) return slope(i);
    if (i === points.length - 1) return slope(i - 1);
    const a = slope(i - 1), b = slope(i);
    return a * b <= 0 ? 0 : 2 * a * b / (a + b);
  };
  let i = 0;
  while (i + 2 < points.length && points[i + 1]![0] < y) i++;
  const [[lo, a], [hi, b]] = [points[i]!, points[i + 1]!];
  const t = (y - lo) / (hi - lo);
  return a + (b - a) * t * t * (3 - 2 * t) + (hi - lo) * t * (1 - t) * ((1 - t) * tangent(i) - t * tangent(i + 1));
}

function rotate(face: number, x: number, y: number, z: number): Vec3 {
  for (let i = 0; i < face; i++) [x, z] = [z, -x];
  return [x, y, z];
}

function section(face: number, y: number) {
  const b = curve(HALF, y), p = y < 110 ? curve(SHEET, y) : b - 4;
  const at = (u: number, inset = 0): Vec3 => rotate(face, u * p, y, b - inset);
  // The triangular recess closes into the square notch over the last fifteen metres.
  const t = Math.max(0, Math.min(1, (y - 95) / 15));
  const blend = t * t * (3 - 2 * t);
  const x = (p + 1) * (1 - blend) + (b - 5) * blend;
  const z = b - 3 + blend;
  const k = 25.6 * (1 - blend) + (b - 4.9) * blend;
  const corner = (lower: boolean): Vec3[] => {
    const path: Point[] = [[p, b]];
    if (lower) path.push([p - 0.1 * blend, b - 0.2]);
    path.push([x, z], [k, k]);
    return [
      ...path.map(([a, d]) => rotate(face, a, y, d)),
      ...path.slice(0, -1).reverse().map(([a, d]) => rotate(face, d, y, a)),
    ];
  };
  return { y, p, at, corner };
}

type Section = ReturnType<typeof section>;
type Slot = "blackMetal" | "louvre";
const up: Vec3 = [0, 1, 0];

function groove(out: Builder, low: Section, high: Section, full: boolean, band = false, slot = false): void {
  const lower = low.y < 110;
  const a = low.corner(lower), b = high.corner(lower);
  for (let i = 0; i + 1 < a.length; i++) {
    const j = Math.min(i, a.length - 2 - i);
    const l = a[i]!, r = a[i + 1]!, s = b[i + 1]!, t = b[i]!;
    const shade = j === (lower ? 2 : 1) ? 0.72 : 0.86;
    if (low.y === 299.4 || (slot && j === 2)) {
      out.quad(full ? "blackMetal" : "farSlateLine", l, r, s, t, 0.72);
    } else if (!full) {
      out.quad("farSlate", l, r, s, t, shade);
    } else if (band) {
      out.quad("aluminium", l, r, s, t, shade * 0.8);
    } else if (lower) {
      out.quad("glassSlate", l, r, s, t, shade);
    } else {
      out.pane("glassSlate", l, sub(r, l), sub(t, l), shade);
    }
  }
}

// Only the end bays and the jambs of the plant openings have to take up the taper.
function jamb(s: Section, i: number, bays: number, half: number): Vec3 {
  const wing = Math.round(bays * 0.12);
  if (i === 0 || i === bays) return s.at(i === 0 ? -1 : 1);
  if (i === wing || i === bays - wing) return s.at(i === wing ? -0.76 : 0.76);
  return s.at((2 * i / bays - 1) * half / s.p);
}

function glazing(out: Builder, low: Section, high: Section, half: number, bays: number, open = false): void {
  const wing = Math.round(bays * 0.12);
  for (let i = 0; i < bays; i++) {
    if (open && i >= wing && i < bays - wing) continue;
    const l = jamb(low, i, bays, half), r = jamb(low, i + 1, bays, half);
    const t = jamb(high, i, bays, half), s = jamb(high, i + 1, bays, half);
    const j = Math.min(i, bays - 1 - i);
    if (low.p !== high.p && (j === 0 || j === wing || j === wing - 1)) {
      out.quad("glassCyan", l, r, s, t);
    } else {
      out.pane("glassCyan", l, sub(r, l), sub(t, l));
    }
  }
}

function storey(out: Builder, face: number, low: Section, high: Section, vent: Slot | undefined): void {
  const head = section(face, high.y - 0.26);
  const half = (low.p + head.p) / 2;
  const bays = 2 * Math.round(half / 2.2);
  const wing = Math.round(bays * 0.12);
  const outside = rotate(face, 0, 0, 1);
  const wedge = low.y >= 25 && low.y < 90 && Math.round((low.y - 20) / 4.5) % 2 === 0;
  const middle = (low.y + high.y) / 2;
  const sill = section(face, middle - 1.15), lintel = section(face, middle + 1.15);
  if (vent || wedge) {
    glazing(out, low, sill, half, bays);
    glazing(out, sill, lintel, half, bays, !!vent);
    glazing(out, lintel, head, half, bays);
    groove(out, low, sill, true);
    groove(out, sill, lintel, true, false, wedge);
    groove(out, lintel, head, true);
  } else {
    glazing(out, low, head, half, bays);
    groove(out, low, head, true);
  }
  const bottom = vent || wedge ? sill : low, top = vent || wedge ? lintel : head;
  const mid = (u: number): Vec3 =>
    add(bottom.at(u), scale(sub(top.at(u), bottom.at(u)), (middle - bottom.y) / (top.y - bottom.y)));
  if (vent) {
    out.rib("cladding", mid(-1), mid(-0.76), 0.11, 0.07, outside);
    out.rib("cladding", mid(0.76), mid(1), 0.11, 0.07, outside);
    const a = sill.at(-0.76), b = sill.at(0.76), c = lintel.at(0.76), d = lintel.at(-0.76);
    out.quad(vent, a, b, c, d, vent === "louvre" ? 1 : 0.86);
    for (let i = 1; i <= 5; i++) {
      out.rib(vent, add(a, scale(sub(d, a), i / 6)), add(b, scale(sub(c, b), i / 6)), 0.11, 0.14, outside);
    }
  } else {
    out.rib("cladding", mid(-1), mid(1), 0.11, 0.07, outside);
  }
  for (let i = 0; i <= bays; i += 2) {
    const edge = i === 0 || i === bays;
    const at = (s: Section): Vec3 => jamb(s, i, bays, half);
    const material = edge ? "stainless" : "cladding";
    if (vent && i > wing && i < bays - wing) {
      out.rib(material, at(low), at(sill), 0.04, 0.04, outside);
      out.rib(material, at(lintel), at(head), 0.04, 0.04, outside);
    } else {
      out.rib(material, at(low), at(head), edge ? 0.14 : 0.04, edge ? 0.13 : 0.04, outside);
    }
  }
  groove(out, head, high, true, true);
  out.quad("aluminium", head.at(-1), head.at(1), high.at(1), high.at(-1));
  out.rib("aluminium", head.at(-1), head.at(1), 0.1, 0.16, outside);
}

function far(out: Builder, low: Section, high: Section, vent: Slot | undefined): void {
  const pearl = { glass: "farCyan", line: "farCyanLine", share: 0.1 } as const;
  if (vent) {
    const at = (u: number, offset: number): Vec3 =>
      add(low.at(u), scale(sub(high.at(u), low.at(u)), 0.5 + offset / (high.y - low.y)));
    const a = (u: number): Vec3 => at(u, -1.15), b = (u: number): Vec3 => at(u, 1.15);
    out.quad("farCyan", low.at(-1), low.at(1), a(1), a(-1));
    out.quad("farCyan", a(-1), a(-0.76), b(-0.76), b(-1));
    out.quad("farCyan", a(0.76), a(1), b(1), b(0.76));
    out.quad(vent === "blackMetal" ? "farSlateLine" : "farSilver", a(-0.76), a(0.76), b(0.76), b(-0.76), vent === "louvre" ? 1 : 0.76);
    striped(out, [b(-1), b(1), high.at(1), high.at(-1)], pearl, 1);
  } else {
    const rows = Math.max(1, Math.round((high.y - low.y) / 13.5));
    striped(out, [low.at(-1), low.at(1), high.at(1), high.at(-1)], pearl, rows);
  }
  groove(out, low, high, false);
}

// Start a fresh run at each bank of plant floors and on either side of the joint.
const RUNS: readonly (readonly [number, number, number, Slot?])[] = [
  [20, 42.5, 5], [42.5, 56, 3, "blackMetal"], [56, 110, 12], [110, 173, 14],
  [173, 195.5, 5, "louvre"], [195.5, 294.5, 22], [294.5, 299.4, 1, "blackMetal"],
  [300.6, 309, 2, "louvre"], [309, 398, 20], [398, 416, 4, "louvre"],
  [416, 424, 2], [424, 428, 1, "louvre"], [428, 464, 8],
  [464, 468, 1, "louvre"], [468, ROOF, 2],
];

function facade(out: Builder, face: number, full: boolean): void {
  for (const [from, to, count, material] of RUNS) {
    const cuts = full || material
      ? Array.from({ length: count }, (_, i) => from + (to - from) * (i + 1) / count)
      : [...HALF, ...SHEET].map(([y]) => y).filter((y) => y > from && y < to).concat(to);
    let low = section(face, from);
    for (const y of [...new Set(cuts)].sort((a, b) => a - b)) {
      const high = section(face, y);
      const vent = material && count > 1 && low.y === from && from !== 300.6 ? "blackMetal" : material;
      if (full) storey(out, face, low, high, vent);
      else far(out, low, high, vent);
      low = high;
    }
  }
  const a = section(face, 299.4), b = section(face, 300.6);
  out.quad(full ? "glassCyan" : "farCyan", a.at(-0.76), a.at(0.76), b.at(0.76), b.at(-0.76));
  for (const [l, r] of [[-1, -0.76], [0.76, 1]] as const) {
    out.quad(full ? "blackMetal" : "farSlateLine", a.at(l), a.at(r), b.at(r), b.at(l), 0.7);
  }
  groove(out, a, b, full);
}

function crown(out: Builder, face: number, full: boolean): void {
  const roof = section(face, ROOF), top = section(face, TOP);
  const metal = full ? "stainless" : "farCyanLine";
  const edge = [roof.at(-1), ...roof.corner(false)];
  for (let i = 1; i < edge.length; i++) {
    out.tri(full ? "roof" : "farSlate", [0, ROOF, 0], edge[i - 1]!, edge[i]!);
  }
  if (full) {
    const line = section(face, 482.24), sill = section(face, 482.5), cap = section(face, 483.82);
    glazing(out, roof, line, line.p, 20);
    glazing(out, sill, cap, cap.p, 20);
    const mid = section(face, 480.25);
    const outside = rotate(face, 0, 0, 1);
    out.rib("cladding", mid.at(-1), mid.at(1), 0.11, 0.07, outside);
    out.quad("aluminium", line.at(-1), line.at(1), sill.at(1), sill.at(-1));
    out.quad(metal, cap.at(-1), cap.at(1), top.at(1), top.at(-1));
    for (let i = 0; i <= 20; i += 2) {
      const edge = i === 0 || i === 20;
      out.rib(edge ? "stainless" : "cladding", jamb(roof, i, 20, line.p), jamb(cap, i, 20, cap.p),
        edge ? 0.14 : 0.04, edge ? 0.13 : 0.04, outside);
    }
  } else {
    striped(out, [roof.at(-1), roof.at(1), top.at(1), top.at(-1)], { glass: "farCyan", line: "farCyanLine", share: 0.1 }, 1);
  }
  out.quad(full ? "glassSlate" : "farSlate", roof.at(1, 0.5), roof.at(-1, 0.5), top.at(-1, 0.5), top.at(1, 0.5));
  out.quad(metal, top.at(-1), top.at(1), top.at(1, 0.5), top.at(-1, 0.5));
  out.quad(metal, roof.at(1), roof.at(1, 0.5), top.at(1, 0.5), top.at(1));
  out.quad(metal, roof.at(-1, 0.5), roof.at(-1), top.at(-1), top.at(-1, 0.5));
}

function lobby(out: Builder, face: number, full: boolean): void {
  const at = (x: number, y: number, z = LOBBY): Vec3 => rotate(face, x, y, z);
  const metal = full ? "stainless" : "farCyanLine";
  const path: Point[] = [[-17.5, LOBBY], [17.5, LOBBY], [25.6, 25.6], [LOBBY, 17.5]];
  for (let i = 0; i < 3; i++) {
    const [x, z] = path[i]!, [u, v] = path[i + 1]!;
    const bays = full ? (i === 0 ? 16 : 5) : 1;
    const step = scale(sub(at(u, 0, v), at(x, 0, z)), 1 / bays);
    const normal = unit(cross(step, up));
    for (let j = 0; j < bays; j++) {
      const a = add(at(x, 0, z), scale(step, j));
      out.rib(metal, a, add(a, [0, 20, 0]), full ? 0.22 : 0.44, 0.28, normal);
      if (full) {
        for (let k = 0; k < 4; k++) {
          const p = add(a, [0, k * 5, 0]);
          out.pane("glassSlate", p, step, [0, 5, 0], 0.85 + 0.08 * hash(face, j, k));
          if (k) out.rib("cladding", p, add(p, step), 0.13, 0.14, normal);
        }
      } else {
        out.pane("farSlate", a, step, [0, 20, 0], 0.8);
      }
    }
  }
  const lip = section(face, 20);
  const eave = (u: number): Vec3 => add(lip.at(u, -1.8), [0, -4, 0]);
  const normal = unit(cross(sub(eave(1), eave(-1)), sub(lip.at(-1), eave(-1))));
  out.quad(metal, at(-lip.p, 20), at(lip.p, 20), lip.at(1), lip.at(-1), 0.74);
  out.quad(full ? "glassCyan" : "farCyan", eave(-1), eave(1), lip.at(1), lip.at(-1));
  out.rib(metal, lip.at(-1), lip.at(1), 0.24, 0.16, normal);
  out.rib(metal, eave(-1), eave(1), 0.24, 0.16, normal);
  if (full) {
    const under = scale(normal, -0.12);
    out.quad("glassSlate", add(eave(1), under), add(eave(-1), under), add(lip.at(-1), under), add(lip.at(1), under));
    for (let i = -8; i <= 8; i++) {
      out.rib(metal, eave(i / 8), lip.at(i / 8), Math.abs(i) === 8 ? 0.18 : 0.07, 0.15, normal);
    }
  }
  for (const sign of [-1, 1]) {
    const a = at(sign * 16.5, 20), b = at(sign * 17.5, 20);
    const c = at(sign * 17.5, 20, 32.5), d = lip.at(sign, 0.2);
    const tip = at(sign * 25.6, 20, 25.6);
    if (sign > 0) {
      out.quad(metal, a, b, c, d, 0.72);
      out.tri(metal, b, tip, c, 0.72);
    } else {
      out.quad(metal, d, c, b, a, 0.72);
      out.tri(metal, c, tip, b, 0.72);
    }
  }
}

function tail(out: Builder, face: number, full: boolean): void {
  const row = (y: number): Vec3[] => {
    const t = 1 - y / 60;
    const r = 25.6 + 13.4 * t ** 1.8, inner = 25.6 + 6.4 * t ** 2.4;
    return [rotate(face, 25.6, y, 25.6), rotate(face, inner, y, r),
      rotate(face, r, y, r), rotate(face, r, y, inner)];
  };
  const glass = full ? "glassSlate" : "farSlate";
  const slot = full ? "louvre" : "farSlateLine";
  const tip = rotate(face, 25.6, 60, 25.6);
  let a = row(0);
  const band = (y: number, material: typeof glass | typeof slot | "cladding"): void => {
    const b = row(y);
    for (let j = 0; j < 4; j++) {
      const k = (j + 1) % 4;
      out.quad(material, a[j]!, a[k]!, b[k]!, b[j]!, j === 0 || j === 3 ? 0.62 : 0.74);
    }
    a = b;
  };
  // The floor lines continue down from the sheet at 20 m.
  for (let y = 2; y <= 56; y += full ? 4.5 : 9) {
    if (full) {
      band(y - 0.2, glass);
      band(y, "cladding");
    } else {
      band(y, glass);
    }
    if ((y - 2) % 9 === 0) {
      band(y + 1.1, glass);
      band(y + 3.4, slot);
    }
  }
  for (let i = 0; i < 4; i++) out.tri(glass, a[i]!, a[(i + 1) % 4]!, tip);
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  for (let face = 0; face < 4; face++) {
    lobby(out, face, full);
    tail(out, face, full);
    facade(out, face, full);
    crown(out, face, full);
  }
  out.box(full ? "cladding" : "farSilver", [-11, 5.3, 30.5], [11, 5.75, 36.5]);
  if (full) {
    for (const x of [-9, 9]) out.stick("stainless", [x, 0, 35.4], [x, 5.3, 35.4], 0.3);
    for (let i = -3; i <= 3; i++) {
      const x = i * 2.15;
      out.box("stainless", [x - 0.08, 0, 30.6], [x + 0.08, 3.9, 31]);
      if (i < 3) out.pane("glassTeal", [x, 0, 30.9], [2.15, 0, 0], [0, 3.9, 0]);
    }
    out.box("stainless", [-6.55, 3.9, 30.6], [6.55, 4.2, 31]);
  }
  out.box(full ? "roof" : "farSlate", [-10, ROOF, -7], [10, 482.4, 5], 1, "-y");
  for (const x of [-13, 3]) {
    out.box(full ? "louvre" : "farSilver", [x, ROOF, 7], [x + 10, 480.6, 13], 1, "-y");
  }
  return out.done();
}

export const internationalCommerceCentre: Landmark = {
  id: "international-commerce-centre",
  name: { en: "International Commerce Centre", ja: "環球貿易広場" },
  place: { en: "Hong Kong, China", ja: "中国・香港" },
  year: 2010,
  height: TOP,
  heights: { architectural: 484, floor: 468.8 },
  heightSource: {
    en: "CTBUH, the council that keeps tall-building records: architectural height 484 m, highest floor 468.8 m",
    ja: "高層ビル・都市居住協議会（CTBUH）：建築上の高さ484m、最上階468.8m",
  },
  at: { lon: 114.1602, lat: 22.3034 },
  turn: 132,
  shape: {
    licence: { en: "Made for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Ank Kumar and Wikiac789 (CC BY-SA 4.0) and Bernard Spragg (CC0), Wikimedia Commons; the plan from OpenStreetMap contributors; no image is included",
      ja: "Ank KumarとWikiac789（CC BY-SA 4.0）、Bernard Spragg（CC0）の写真（ウィキメディア・コモンズ）と、OpenStreetMapの協力者による平面形をなぞって作成。画像は含まれません",
    },
    basedOn: {
      en: "The outline, the four separate faces, the plant floors and the flared foot from photographs, scaled to the published height and the mapped footprint",
      ja: "輪郭、4枚の独立した壁面、設備階、外へ広がる足元は写真から取り、公表されている高さと地図上の建物の大きさに合わせています",
    },
  },
  tags: ["skyscraper", "glass", "asia"],
  build,
};
