// Tianjin CTF Finance Centre. The ribs follow the folds of the curtain wall all the way into the open petals.
import { Builder, type Mesh } from "../mesh.ts";
import { striped } from "../parts/facade.ts";
import type { Point } from "../parts/plan.ts";
import type { Detail, Landmark } from "../types.ts";
import { add, cross, hash, scale, sub, unit, type Vec3 } from "../vec.ts";

const HIGHEST = 439.4;
const TOP = 530.4;
const ROOF = 468;
const OPEN = 454.5;
const SCREEN = 486;
const BAYS = 32;
const PLANT = [30, 92, 163, 243, 311, 381, 441];
const HALF: readonly Point[] = [
  [0, 36.6], [40, 36.2], [90, 35.7], [130, 34.9], [150, 33.6], [175, 31.2], [200, 29],
  [225, 27.1], [250, 26.5], [275, 26.3], [300, 26.2], [325, 25.9], [350, 25.3], [375, 24.3],
  [400, 23.2], [420, 22.2], [440, 21], [460, 19.1], [475, 17.9], [490, 16.3], [505, 14.9],
  [515, 14.4], [522, 12.6], [527, 10.8], [TOP, 9],
];
const VALLEY: readonly Point[] = [[0, 1], [130, 2], [250, 1.4], [400, 1.2], [505, 0.5]];
const MIDDLE: readonly Point[] = [[0, 0.8], [130, 2.2], [250, 1.2], [400, 1.4], [505, 0.5]];
const CORNER: readonly Point[] = [[0, 0], [130, 0.8], [250, 0.6], [400, 0.5], [505, 0.3]];

// Two rounded petals a face, parted by a notch where the ribs cross.
const rim = (u: number): number => TOP - (Math.abs(u) < 0.5 ? 7 : 3) * (1 - 2 * Math.abs(u)) ** 2;
const CROSSING = rim(0) - 0.4;
const END = rim(0.3) - 0.25;
const COLUMN: readonly Point[] = [
  [0, 0.85], [40, 0.72], [90, 0.62], [130, 0.6], [175, 0.54], [200, 0.45], [225, 0.37],
  [250, 0.3], [300, 0.28], [345, 0.33], [400, 0.47], [440, 0.65], [475, 0.95],
  [490, 0.82], [505, 0.55], [517, 0.18], [CROSSING, 0], [525.6, -0.12], [END, -0.3],
];

/** Cubic through the readings, with a level tangent wherever the curve turns back. */
function curve(points: readonly Point[], y: number): number {
  if (y >= points[points.length - 1]![0]) return points[points.length - 1]![1];
  const slope = (i: number): number => {
    const [a, b] = [points[i]!, points[i + 1]!];
    return (b[1] - a[1]) / (b[0] - a[0]);
  };
  const tangent = (i: number): number => {
    if (i === 0) return slope(0);
    if (i === points.length - 1) return slope(i - 1);
    const [a, b] = [slope(i - 1), slope(i)];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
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

const mix = (a: Vec3, b: Vec3, t: number): Vec3 => add(a, scale(sub(b, a), t));
const up: Vec3 = [0, 1, 0];

// Half a face is a straight radius followed by one eighth of a circle of the same radius.
function section(y: number): (face: number, u: number, off?: number) => Vec3 {
  const r = curve(HALF, y) / 2;
  const uc = Math.abs(curve(COLUMN, y));
  const depth = curve(VALLEY, y);
  const middle = curve(MIDDLE, y);
  const corner = curve(CORNER, y);
  return (face: number, u: number, off = 0): Vec3 => {
    const t = Math.abs(u);
    const length = t * (1 + Math.PI / 4);
    const angle = Math.max(0, length - 1);
    const span = t < uc ? uc : 1 - uc;
    const lobe = (t < uc ? middle : corner) * Math.sin((t - uc) * Math.PI / (2 * span)) ** 2;
    const distance = (t - uc) / 0.1;
    const hollow = depth * Math.exp(-distance * distance);
    const radius = r + lobe * Math.min(1, span / 0.15) - hollow + off;
    const x = r * Math.min(length, 1) + radius * Math.sin(angle);
    return rotate(face, Math.sign(u) * x, y, r + radius * Math.cos(angle));
  };
}

function ring(y: number): Vec3[] {
  const at = section(y);
  return Array.from({ length: 4 * BAYS }, (_, i) => at(Math.floor(i / BAYS), 2 * (i % BAYS) / BAYS - 1));
}

function floors(out: Builder): void {
  let base = ring(0);
  for (let f = 0; f < OPEN / 4.5; f++) {
    const low = f * 4.5, high = low + 4.5;
    const lobby = low < 18;
    const plant = PLANT.some((y) => y >= low && y < high);
    const head = ring(high - 0.6), top = ring(high);
    const limit = curve(COLUMN, low + 2.25);
    if (!plant) {
      out.skin("glassSage", [base, head], {
        shade: (_, i) => (lobby ? 0.74 : 0.97) + 0.03 * hash(17, i, f),
      });
    }
    out.skin("cladding", [head, top], { shade: () => 0.9 });
    for (let i = 0; i < base.length; i++) {
      const j = (i + 1) % base.length;
      const vent = plant && Math.abs((2 * (i % BAYS) + 1) / BAYS - 1) < limit;
      const a = base[i]!, b = base[j]!, c = head[j]!, d = head[i]!;
      if (plant) out.quad(vent ? "cladding" : "glassSage", a, b, c, d, vent ? 0.82 : 0.98);

      const tangent = unit(sub(b, a));
      const normal = cross(tangent, up);
      const close = lobby || vent;
      const t = close || f % 2 === 0 ? 0 : 0.5;
      const foot = mix(a, b, t), end = mix(d, c, t);
      if (close || (i + Math.floor(f / 2)) % 2 === 0) {
        const start = mix(foot, end, low === 0 ? 0.01 : 0);
        out.rib("cladding", start, end, close ? 0.12 : 0.1, close ? 0.21 : 0.14, normal);
      } else {
        out.pane("cladding", foot, add(scale(tangent, 0.09), scale(normal, 0.065)), sub(end, foot));
      }
      if (close) {
        const centre = mix(a, b, 0.5), upper = mix(d, c, 0.5);
        out.rib("cladding", mix(centre, upper, low === 0 ? 0.01 : 0), upper, 0.095, 0.15, normal);
      }
    }
    base = top;
  }
}

const LIGHT_BAYS = 12;
const LIGHT_LEVELS = [
  0, 18, 40, 90, 130, 150, 175, 200, 225, 250, 275, 300, 325, 345, 350, 375, 400, 420, 440, OPEN,
];

function far(out: Builder, face: number): void {
  for (let j = 1; j < LIGHT_LEVELS.length; j++) {
    const low = LIGHT_LEVELS[j - 1]!, high = LIGHT_LEVELS[j]!;
    const bottom = section(low), top = section(high);
    for (let i = 0; i < LIGHT_BAYS; i++) {
      const u = 2 * i / LIGHT_BAYS - 1, v = 2 * (i + 1) / LIGHT_BAYS - 1;
      const wall = [bottom(face, u), bottom(face, v), top(face, v), top(face, u)] as const;
      striped(out, wall, { glass: "farSage", line: "farSageLine", share: 0.13 }, 1, 0, low === 0 ? 0.76 : 1);
    }
  }
}

function crown(out: Builder, face: number, full: boolean): void {
  const bays = full ? BAYS : LIGHT_BAYS;
  const metal = full ? "aluminium" : "farSageLine";
  const roof = section(ROOF);
  const tiers = full ? [OPEN, 459, 463.5, ROOF, 472.5, 477, 481.5, SCREEN] : [OPEN, 460, ROOF, 475, SCREEN];
  const rings = full ? [490.5, 495, 499.5, 504, 508.5, 513, 517.5, 522, 526.5] : [490, 505, 515];
  const stops = full ? [...tiers, ...rings, TOP] : [SCREEN, ...rings, 522, 527, TOP];
  for (let i = 0; i < bays; i++) {
    const u = 2 * i / bays - 1, v = 2 * (i + 1) / bays - 1;
    out.tri(full ? "roof" : "farSage", [0, ROOF, 0], roof(face, u), roof(face, v));

    // Each pair of half-bays opens from the middle, leaving the glass against the posts.
    for (let k = 1; k < tiers.length; k++) {
      const low = tiers[k - 1]!, high = tiers[k]!;
      const gap = 0.55 * ((low + high) / 2 - OPEN) / (SCREEN - OPEN);
      const foot = section(low), head = section(high - (0.82 - 0.62 * gap)), top = section(high);
      const a = foot(face, u), b = foot(face, v), c = head(face, v), d = head(face, u);
      const left = i % 2 === 0 ? 0 : gap, right = i % 2 === 0 ? 1 - gap : 1;
      out.quad(full ? "glassSage" : "farSage", mix(a, b, left), mix(a, b, right), mix(d, c, right), mix(d, c, left));
      out.quad(metal, d, c, top(face, v), top(face, u));
      if (full) out.quad("stainless", head(face, v, -0.08), head(face, u, -0.08), top(face, u, -0.08), top(face, v, -0.08));
    }

    const tip = rim(u) - 0.26;
    // Narrow lights between the posts carry the skin on up to the rim.
    for (let y = SCREEN; full && y < tip - 0.5; y += 4.5) {
      const high = Math.min(y + 3.7, Math.min(tip, rim(v) - 0.26));
      if (high <= y) break;
      const foot = section(y), head = section(high);
      const a = foot(face, u), b = foot(face, v), c = head(face, v), d = head(face, u);
      out.quad("glassSage", mix(a, b, 0.3), mix(a, b, 0.7), mix(d, c, 0.7), mix(d, c, 0.3));
      out.quad("glassSage", mix(a, b, 0.7), mix(a, b, 0.3), mix(d, c, 0.3), mix(d, c, 0.7));
    }
    if (!full || i % 2 === 0) {
      for (let k = 1; k < stops.length; k++) {
        const low = stops[k - 1]!;
        if (low >= tip) break;
        const foot = section(low), head = section(Math.min(tip, stops[k]!));
        if (full) {
          const facing = sub(foot(face, u, 1), foot(face, u));
          out.stick("aluminium", foot(face, u), head(face, u), 0.19, 0.24, facing);
        } else {
          const w = 0.034;
          const left = Math.max(-1, u - w), right = Math.min(1, u + w);
          out.quad(metal, foot(face, left), foot(face, right), head(face, right), head(face, left));
        }
      }
    }
    for (const y of rings) {
      const half = full ? 0.105 : 0.32;
      const cut = y < rim(0) ? 0 : (1 - Math.sqrt((TOP - y) / 7)) / 2;
      const left = u < 0 ? u : Math.max(u, cut), right = v > 0 ? v : Math.min(v, -cut);
      if (right <= left) continue;
      const foot = section(y - half), head = section(y + half);
      out.quad(metal, foot(face, left), foot(face, right), head(face, right), head(face, left));
      if (full) out.quad("stainless", foot(face, right, -0.08), foot(face, left, -0.08), head(face, left, -0.08), head(face, right, -0.08));
    }

    const edge = (t: number, down: number, off: number): Vec3 => section(rim(t) - down)(face, t, off);
    const a = edge(u, 0, 0.17), b = edge(v, 0, 0.17), c = edge(v, 0, -0.17), d = edge(u, 0, -0.17);
    const e = edge(u, 0.5, 0.17), f = edge(v, 0.5, 0.17), g = edge(v, 0.5, -0.17), h = edge(u, 0.5, -0.17);
    out.quad(full ? "stainless" : metal, e, f, b, a);
    out.quad(metal, a, b, c, d);
    out.quad(metal, g, h, d, c);
    out.quad(metal, h, g, f, e);
  }
}

function columns(out: Builder, face: number, full: boolean): void {
  const heights: number[] = [];
  if (full) {
    for (let i = 1; i < COLUMN.length; i++) {
      const low = COLUMN[i - 1]![0], high = COLUMN[i]![0];
      const steps = Math.ceil((high - low) / (low >= 520 ? 0.22 : low >= 440 ? 2.5 : 4.5));
      for (let j = 0; j < steps; j++) heights.push(low + (high - low) * j / steps);
    }
    heights.push(END);
  } else {
    heights.push(...LIGHT_LEVELS, 460, ROOF, 475, 483, 490, 498, 505, 512, 517, 520, CROSSING, 525.6, 527, END);
  }
  const bays = full ? BAYS : LIGHT_BAYS;
  for (const sign of [-1, 1]) {
    let previous: Vec3 | undefined;
    for (const height of heights) {
      const y = Math.max(0.12, height);
      const u = sign * curve(COLUMN, y);
      const at = section(y);
      const facing = sub(at(face, u, 1), at(face, u));
      // Seat the edge on the chord of the actual bay, even on the coarser distant skin.
      const index = (u + 1) * bays / 2;
      const left = Math.floor(index) * 2 / bays - 1;
      const point = mix(at(face, left), at(face, left + 2 / bays), index - Math.floor(index));
      const p = add(point, scale(facing, full ? -0.035 : -0.06));
      if (previous) out.rib(full ? "stainless" : "farSageLine", previous, p, full ? 0.7 : 0.9, full ? 0.55 : 0.6, facing);
      previous = p;
      if (height === 475) {
        out.rib(full ? "stainless" : "farSageLine", p, at(face, sign), full ? 0.7 : 0.9, 0.5, facing);
      }
    }
  }
}

function entrance(out: Builder, face: number, full: boolean): void {
  if (face !== 0) return;
  const parts = full ? 20 : 8;
  const point = (t: number, front: boolean, down = 0): Vec3 => {
    const arch = 1 - t * t;
    const y = 13 + 1.6 * arch - down;
    return section(y)(face, 0.64 * t, front ? 3 + 6 * arch : -0.12);
  };
  for (let i = 0; i < parts; i++) {
    const s = 2 * i / parts - 1, t = 2 * (i + 1) / parts - 1;
    const a = point(s, true), b = point(t, true);
    const c = point(t, false), d = point(s, false);
    const e = point(s, true, 0.35), f = point(t, true, 0.35);
    out.quad(full ? "stainless" : "farSage", a, b, c, d, full ? 0.92 : 1);
    out.quad(full ? "stainless" : "farSageLine", e, f, b, a);
    if (full) {
      out.quad("glassSage", e, point(s, false, 0.35), point(t, false, 0.35), f, 0.88);
      if (i > 0) out.stick("aluminium", point(s, false, 0.16), point(s, true, 0.16), 0.075, 0.32);
      if (i % 4 === 2) out.stick("steel", section(9.5)(face, 0.64 * s, -0.1), e, 0.3);
    }
  }
  if (!full) return;
  const sill = section(0), jamb = section(0.04), lintel = section(9);
  for (let i = -6; i <= 6; i++) {
    const u = i / 16;
    const top = lintel(face, u, 0.23);
    out.rib("steel", jamb(face, u), top, 0.5, 0.45, rotate(face, 0, 0, 1));
    if (i === 6) break;
    const v = (i + 1) / 16;
    out.quad("glassSage", sill(face, u, 0.23), sill(face, v, 0.23), lintel(face, v, 0.23), top, 0.45);
    out.stick("aluminium", top, lintel(face, v, 0.23), 0.52, 0.16);
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  if (full) floors(out);
  for (let face = 0; face < 4; face++) {
    if (!full) far(out, face);
    columns(out, face, full);
    crown(out, face, full);
    entrance(out, face, full);
  }
  return out.done();
}

export const tianjinCtfFinanceCentre: Landmark = {
  id: "tianjin-ctf-finance-centre",
  name: { en: "Tianjin CTF Finance Centre", ja: "天津周大福金融中心" },
  place: { en: "Tianjin, China", ja: "中国・天津" },
  year: 2019,
  height: TOP,
  heights: { architectural: 530, floor: HIGHEST },
  heightSource: {
    en: "CTBUH, the council that keeps tall-building records: architectural height 530 m, 530.4 m to the tip, highest floor 439.4 m",
    ja: "高層ビル・都市居住協議会（CTBUH）：建築上の高さ530m、先端まで530.4m、最上階439.4m",
  },
  at: { lon: 117.6984, lat: 39.0215 },
  turn: 204,
  shape: {
    licence: { en: "Made for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by KangTyngrwey and BD2412 (CC BY-SA 4.0), Wikimedia Commons; no image is included",
      ja: "KangTyngrweyとBD2412（CC BY-SA 4.0）の写真（ウィキメディア・コモンズ）をなぞって作成。画像は含まれません",
    },
    basedOn: {
      en: "The outline, the eight megacolumn lines, the plant floors and the open crown from photographs, scaled to the published height and the mapped footprint",
      ja: "輪郭、8本の巨大な柱の線、設備階、骨組みだけの最上部は写真から取り、公表されている高さと地図上の建物の大きさに合わせています",
    },
  },
  tags: ["skyscraper", "glass", "asia"],
  status: "real",
  setting: { surroundings: "city", light: "crown", lamp: "#dfe8ff" },
  build,
};
