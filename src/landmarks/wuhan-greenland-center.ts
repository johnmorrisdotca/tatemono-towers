// Wuhan Greenland Center. Three silver columns curl over the rim at different heights.
// Between them the floor edges follow the skew of the plan, bridging the open plant floors.
import { Builder, type Mesh } from "../mesh.ts";
import { striped } from "../parts/facade.ts";
import type { Point } from "../parts/plan.ts";
import type { Detail, Landmark } from "../types.ts";
import { add, cross, scale, sub, unit, type Vec3 } from "../vec.ts";

const TOP = 475.6;
const ROOF = 459;
const PLANT: readonly Point[] = [[163, 176], [298, 312], [432, 447]];
const RADIUS: readonly Point[] = [
  [-60, 22.2], [-50, 23.3], [-40, 26.3], [-30, 32.4], [-20, 39.9], [-10, 43.6], [0, 44.2],
  [10, 41.5], [20, 34.8], [30, 27.5], [40, 23.9], [50, 22.3], [60, 22.2],
];
const TAPER: readonly Point[] = [
  [0, 1], [60, 1], [100, 1], [140, 1], [180, 0.997], [200, 0.992], [220, 0.985], [240, 0.982],
  [260, 0.968], [280, 0.961], [300, 0.939], [320, 0.924], [340, 0.908], [360, 0.887], [380, 0.865],
  [400, 0.838], [420, 0.809], [440, 0.780], [455, 0.757], [465, 0.735], [TOP, 0.70],
];

// Monotone cubic interpolation. The two ends of the plan meet at a minimum.
function curve(points: readonly Point[], x: number): number {
  const last = points.length - 1;
  const slope = (i: number): number => {
    const [a, b] = points[i]!, [c, d] = points[i + 1]!;
    return (d - b) / (c - a);
  };
  const tangent = (i: number): number => {
    if (i === 0 || i === last) return points === RADIUS ? 0 : slope(i === 0 ? 0 : last - 1);
    const a = slope(i - 1), b = slope(i);
    return a * b <= 0 ? 0 : 2 * a * b / (a + b);
  };
  let i = 0;
  while (i + 1 < last && points[i + 1]![0] < x) i++;
  const [lo, a] = points[i]!, [hi, b] = points[i + 1]!;
  const t = (x - lo) / (hi - lo);
  return a + (b - a) * t * t * (3 - 2 * t) + (hi - lo) * t * (1 - t) * ((1 - t) * tangent(i) - t * tangent(i + 1));
}

const COLUMN = 18;
const OPENING = 27;
const BAYS = [
  -18, -15, -12, -9, -6, -3, 0, 3, 6, 9, 12, 15, 18, 21, 24, 27, 30, 33, 36,
  40, 45, 50, 55, 60, 65, 70, 75, 80, 84, 87, 90, 93, 96, 99,
];
const FAR_BAYS = [-18, -12, -6, 0, 6, 12, 18, 24, 27, 36, 48, 60, 72, 84, 93, 96];
const FAR_LEVELS = [0, 18, 140, 163, 176, 200, 220, 237.3, 238, 260, 280, 298, 312, 340, 360, 380, 400, 432, 447, ROOF];
const up: Vec3 = [0, 1, 0];

interface Station {
  d: number;
  base: Vec3;
  normal: Vec3;
  rim: number;
  /** The half of its face that shows on the left from outside. */
  left: boolean;
}

function footprint(angle: number): Vec3 {
  const a = angle * Math.PI / 180;
  const r = curve(RADIUS, angle - 120 * Math.round(angle / 120));
  return [r * Math.sin(a), 0, r * Math.cos(a)];
}

function station(angle: number): Station {
  const lobe = Math.floor(angle / 120);
  const offset = angle - 120 * lobe;
  const d = Math.min(offset, 120 - offset);
  const start = lobe % 3 === 0 ? TOP : 468;
  const end = (lobe + 1) % 3 === 0 ? TOP : 468;
  const t = Math.max(0, Math.min(1, (offset - COLUMN) / (120 - 2 * COLUMN)));
  const rim = start + (end - start) * t - 8 * t * (1 - t);
  const normal = unit(cross(sub(footprint(angle + 0.01), footprint(angle - 0.01)), up));
  return { d, base: footprint(angle), normal, rim, left: offset < 60 };
}

function section(y: number): (p: Station, off?: number) => Vec3 {
  const s = curve(TAPER, y);
  return ({ base, normal }, off = 0) => [base[0] * s + normal[0] * off, y, base[2] * s + normal[2] * off];
}

function levels(): number[] {
  const heights = [0, 6, 12];
  for (let y = 18; y <= ROOF; y += 4.5) heights.push(y);
  for (const y of [...PLANT.flat(), 238]) heights[Math.round(y / 4.5) - 1] = y;
  return heights;
}

const plantEdge = (y: number): boolean => PLANT.some(([lo, hi]) => y === lo || y === hi);
const plantFloor = (y: number): boolean => PLANT.some(([lo, hi]) => y >= lo && y < hi);

// Each floor is a deep shelf: a thin pale edge, a dark underside, and its shadow on the glass below.
function ledge(out: Builder, p: Station, q: Station, y: number): void {
  const thick = plantEdge(y);
  const band = y === 238;
  const h = thick ? 0.8 : band ? 0.72 : 0.32;
  const reach = thick ? 1.7 : 1.35;
  const foot = section(y - h), head = section(y);
  const a = foot(p, reach), b = foot(q, reach), c = head(q, reach), d = head(p, reach);
  out.quad(band ? "stainless" : "cladding", a, b, c, d);
  out.quad("louvre", d, c, head(q), head(p));
  out.quad("blackMetal", foot(p), foot(q), b, a);
  if (p.d === COLUMN) out.quad("cladding", foot(p), a, d, head(p));
  if (q.d === COLUMN) out.quad("cladding", b, foot(q), head(q), c);
  const shade = section(y - h - 1.1);
  out.quad("blackMetal", shade(p, 0.03), shade(q, 0.03), foot(q, 0.03), foot(p, 0.03));
}

// The recessed wall stops short of the column so daylight can pass behind it.
function opening(out: Builder, p: Station, q: Station, low: number, high: number, full: boolean): void {
  const foot = section(low), head = section(high);
  const top = low >= PLANT[2]![0];
  const end = Math.min(p.d, q.d) < 24;
  // the two lower open floors let daylight through at both ends; the highest only shows a dark slot at its left
  const slot = !top && end;
  const dark = top && end && p.left && low < PLANT[2]![0] + 4.5;
  const inset = slot ? -4 : dark ? -2.5 : -0.8;
  const a = foot(p, inset), b = foot(q, inset), c = head(q, inset), d = head(p, inset);
  const metal = full ? "cladding" : "farSlateLine";
  const back = full ? "glassDusk" : "farSlate";
  if (plantEdge(low)) out.quad(metal, foot(p), foot(q), b, a, 0.6);
  if (plantEdge(high)) out.quad(metal, d, c, head(q), head(p), 0.45);
  if (p.d === COLUMN) out.quad(back, foot(p), a, d, head(p), 0.6);
  if (q.d === COLUMN) out.quad(back, b, foot(q), head(q), c, 0.6);
  if (!full) {
    out.quad("farPearlLine", foot(p), foot(q), section(low + 1)(q), section(low + 1)(p));
    out.quad("farPearlLine", section(high - 1)(p), section(high - 1)(q), head(q), head(p));
  }
  if (slot) return;
  out.quad(top ? (dark ? "anodized" : "farSky") : back, a, b, c, d, 0.55);
  if (!top && p.d === 24) out.quad(back, foot(p, -4), a, d, head(p, -4), 0.55);
  if (!top && q.d === 24) out.quad(back, b, foot(q, -4), head(q, -4), c, 0.55);
  if (p.d === OPENING || (top && p.d === COLUMN)) out.quad(back, foot(p), a, d, head(p), 0.7);
  if (q.d === OPENING || (top && q.d === COLUMN)) out.quad(back, b, foot(q), head(q), c, 0.7);
  if (!full || top) return;
  for (let y = low + 0.45; y < high; y += 0.65) {
    const t = (y - low) / (high - low);
    const left = add(a, scale(sub(d, a), t)), right = add(b, scale(sub(c, b), t));
    out.pane("louvre", left, sub(right, left), add(scale(p.normal, 0.18), [0, 0.1, 0]), 0.55);
  }
}

function mullions(out: Builder, p: Station, heights: number[]): void {
  let low = 0;
  for (const high of heights.slice(1)) {
    const lobby = low < 18;
    const span = low < 139.5 ? 121.5 : low < 400 ? 13.5 : 9;
    if (high < ROOF && high !== 18 && high !== 140 && !plantEdge(high) && high - low < span) continue;
    if (!(plantFloor(low) && p.d > COLUMN && p.d < OPENING)) {
      const a = section(low)(p, -0.025), b = section(high)(p, -0.025);
      if (p.d <= COLUMN) out.rib("louvre", a, b, p.d === COLUMN ? 0.22 : 0.085, 0.115, p.normal);
      else if (lobby) out.rib("steel", a, b, 0.28, 0.42, p.normal);
      else out.rib("louvre", a, b, 0.05, 0.07, p.normal);
    }
    low = high;
  }
}

function wall(out: Builder, p: Station, q: Station, heights: number[], full: boolean): void {
  const edge = Math.max(p.d, q.d);
  const silver = edge <= COLUMN;
  for (let i = 1; i < heights.length; i++) {
    const low = heights[i - 1]!, high = heights[i]!;
    const foot = section(low), head = section(high);
    const a = foot(p), b = foot(q), c = head(q), d = head(p);
    if (silver) {
      if (!full) out.quad("farPearl", a, b, c, d);
    } else if (edge <= OPENING && plantFloor(low)) {
      opening(out, p, q, low, high, full);
    } else if (!full) {
      if (high === 238) out.quad("farPearl", a, b, c, d);
      else {
        const rows = Math.max(1, Math.round((high - low) / 9));
        striped(out, [a, b, c, d], { glass: "farSlate", line: "farSlateLine", share: 0.2 }, rows, 0, 0.8);
      }
    } else {
      // Centre the narrower head of each pane under the two upright mullions.
      out.pane("farSky", a, sub(b, a), scale(add(sub(d, a), sub(c, b)), 0.5), 0.55);
    }
    if (!full) continue;
    if (!silver && high >= 18) ledge(out, p, q, high);
    else {
      const seam = add(scale(p.normal, 0.035), [0, silver ? -0.085 : -0.18, 0]);
      out.pane(silver ? "louvre" : "steel", add(d, seam), sub(c, d), scale(seam, -1), 0.85);
    }
  }
  if (full) mullions(out, p, heights);
}

const CROWN_STEPS = [0, 0.25, 0.5, 0.75, 0.87, 0.95, 0.99, 1];

function point(s: Station, t: number, off = 0): Vec3 {
  const y = ROOF + t * (s.rim - ROOF);
  const roll = Math.max(0, 1 - (s.rim - y) / 4);
  const curl = Math.min(1, Math.max(0, (OPENING - s.d) / (OPENING - COLUMN)));
  return section(y)(s, off - 2.4 * curl * (1 - Math.sqrt(1 - roll * roll)));
}

function crown(out: Builder, p: Station, q: Station, full: boolean): void {
  const roof = section(ROOF);
  out.tri(full ? "roof" : "farSlate", [0, ROOF, 0], roof(p), roof(q));
  const silver = Math.max(p.d, q.d) <= COLUMN;
  const steps = full ? CROWN_STEPS : [0, 0.75, 0.95, 1];
  for (let i = 1; i < steps.length; i++) {
    const lo = steps[i - 1]!, hi = steps[i]!;
    const a = point(p, lo), b = point(q, lo), c = point(q, hi), d = point(p, hi);
    if (!silver) out.quad("farSky", a, b, c, d, full ? 0.55 : 0.7);
    else if (!full) out.quad("farPearl", a, b, c, d);
    if (!full) continue;
    out.quad("louvre", point(q, lo, -0.35), point(p, lo, -0.35), point(p, hi, -0.35), point(q, hi, -0.35), 0.65);
    if (hi <= 0.95) out.rib(silver ? "louvre" : "cladding", a, d, 0.09, 0.085, p.normal);
    if (!silver && hi <= 0.75) {
      const left = point(p, hi, 0.65), right = point(q, hi, 0.65);
      const drop: Vec3 = [0, -0.22, 0];
      out.quad("aluminium", left, right, c, d);
      out.quad("aluminium", add(left, drop), add(right, drop), right, left);
      out.quad("cladding", add(d, drop), add(c, drop), add(right, drop), add(left, drop), 0.7);
    }
  }
  out.quad(full ? "stainless" : "farPearlLine", point(p, 1), point(q, 1), point(q, 1, -0.35), point(p, 1, -0.35));
  if (full && Math.min(p.d, q.d) >= 36) {
    const frame = section(469.8);
    const a = frame(p, -1.5), b = frame(q, -1.5);
    out.stick("blackMetal", [a[0], ROOF, a[2]], a, 0.24);
    out.stick("blackMetal", a, b, 0.3, 0.4);
    if (q.d === 36) out.stick("blackMetal", [b[0], ROOF, b[2]], b, 0.24);
  }
}

function equipment(out: Builder): void {
  for (const x of [-7, 1]) {
    out.box("louvre", [x, ROOF, -5], [x + 6, 463, 4], 0.75, "-y");
    out.box("roof", [x + 0.4, 463, -4.6], [x + 5.6, 463.5, 3.6]);
  }
}

function entrance(out: Builder, full: boolean): void {
  const metal = full ? "aluminium" : "farPearlLine";
  const bays = full ? 16 : 8;
  const thickness = 0.9;
  const canopy = (t: number, front: boolean, down = 0): Vec3 => {
    const arch = 1 - t * t;
    return section(5.6 + 0.45 * arch - down)(station(16 * t), front ? 3.2 + 3.8 * arch : -0.25);
  };
  for (let i = 0; i < bays; i++) {
    const s = 2 * i / bays - 1, t = 2 * (i + 1) / bays - 1;
    const a = canopy(s, true), b = canopy(t, true), c = canopy(t, false), d = canopy(s, false);
    const e = canopy(s, true, thickness), f = canopy(t, true, thickness);
    const g = canopy(t, false, thickness), h = canopy(s, false, thickness);
    out.quad(metal, a, b, c, d);
    out.quad(metal, e, f, b, a);
    out.quad(full ? "cladding" : "farSlateLine", h, g, f, e, 0.72);
    if (i === 0) out.quad(metal, h, e, a, d);
    if (i === bays - 1) out.quad(metal, f, g, c, b);
    if (!full) continue;
    if (i % 2 === 0) out.stick("steel", h, e, 0.13, 0.19);
    if (i === 3 || i === 13) out.stick("steel", [e[0], 0, e[2]], e, 0.3);
  }
  if (!full) return;
  for (let i = -3; i <= 3; i++) {
    const p = station(i * 2.75), q = station((i + 1) * 2.75);
    const a = section(0)(p, 0.24), b = section(0)(q, 0.24);
    out.rib("stainless", section(0)(p, 0.24), section(4.3)(p, 0.24), 0.16, 0.23, p.normal);
    if (i === 3) break;
    out.pane("glassSlate", a, sub(b, a), [0, 4.3, 0], 0.64);
    out.stick("steel", section(4.3)(p, 0.24), section(4.3)(q, 0.24), 0.22, 0.18);
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  const heights = full ? levels() : FAR_LEVELS;
  const plan = [0, 120, 240].flatMap((angle) => {
    const bays = (full ? BAYS : FAR_BAYS).map((d) => station(angle + d));
    if (full) {
      const column = bays.filter((p) => p.d <= COLUMN);
      const rows = heights.map((y) => column.map((p) => section(y)(p)));
      for (const t of CROWN_STEPS.slice(1)) rows.push(column.map((p) => point(p, t)));
      out.skin("cladding", rows, { closed: false });
    }
    return bays;
  });
  for (let i = 0; i < plan.length; i++) {
    const p = plan[i]!, q = plan[(i + 1) % plan.length]!;
    wall(out, p, q, heights, full);
    crown(out, p, q, full);
  }
  if (full) equipment(out);
  entrance(out, full);
  return out.done();
}

export const wuhanGreenlandCenter: Landmark = {
  id: "wuhan-greenland-center",
  name: { en: "Wuhan Greenland Center", ja: "武漢グリーンランドセンター" },
  place: { en: "Wuhan, China", ja: "中国・武漢" },
  year: 2023,
  height: TOP,
  heights: { architectural: TOP, floor: 467 },
  heightSource: {
    en: "CTBUH, the council that keeps tall-building records: architectural height 475.6 m, highest floor 467 m",
    ja: "高層ビル・都市居住協議会（CTBUH）：建築上の高さ475.6m、最上階467m",
  },
  at: { lon: 114.3174, lat: 30.5858 },
  turn: 270,
  shape: {
    licence: { en: "Made for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by S5A-0043 (CC BY 4.0) and WiNG (CC BY-SA 4.0), Wikimedia Commons; the plan from OpenStreetMap contributors; no image is included",
      ja: "S5A-0043（CC BY 4.0）とWiNG（CC BY-SA 4.0）の写真（ウィキメディア・コモンズ）と、OpenStreetMapの協力者による平面形をなぞって作成。画像は含まれません",
    },
    basedOn: {
      en: "The outline, the three corner columns, the floor ledges, the open floors and the top from photographs, scaled to the published height and the mapped footprint; the foot is our reading, as no photograph used shows it clear of the trees",
      ja: "輪郭、3本の角の柱、各階の張り出し、壁のない階、最上部は写真から取り、公表されている高さと地図上の建物の大きさに合わせています。足元は、使った写真では木に隠れて見えないため、推定で作っています",
    },
  },
  tags: ["skyscraper", "glass", "asia"],
  status: "real",
  setting: { surroundings: "waterfront", light: "crown", lamp: "#dfe8ff" },
  build,
};
