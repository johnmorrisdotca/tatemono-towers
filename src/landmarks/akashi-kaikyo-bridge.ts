import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

const steel = "akashiKaikyoBridgeSteel";
const truss = "akashiKaikyoBridgeTruss";
const cable = "akashiKaikyoBridgeCable";
const wire = "akashiKaikyoBridgeWire";
const joint = "akashiKaikyoBridgeJoint";
const pier = "akashiKaikyoBridgePier";
const concrete = "akashiKaikyoBridgeConcrete";
const road = "akashiKaikyoBridgeRoad";
const line = "akashiKaikyoBridgeLine";
const lamp = "akashiKaikyoBridgeLamp";
const beacon = "akashiKaikyoBridgeBeacon";
const sides = [-1, 1];
// In the two Maiko shore views the pier rises 15 of 385 and 15 of 392 pixels
// from water to tip, putting the tower foot about 11 m above the water.
const footElevation = 11;
const height = 282.8 - footElevation;
const saddle = 273 - footElevation;
const tower = 1991 / 2;
const end = tower + 960;
const web = 17.2;

// The road rises from both shores to a shallow crest, with 65 m clear under the lower chord.
function level(x: number): number {
  const r = Math.abs(x);
  if (r >= tower) return 72 - footElevation - 19 * (r - tower) / 960;
  const u = 7 * r / tower;
  const i = Math.floor(u);
  return 80 - footElevation - 8 * (i * i + (u - i) * (2 * i + 1)) / 49;
}

function cableLevel(x: number): number {
  const r = Math.abs(x);
  const low = 88 - footElevation;
  if (r <= tower) return low + (saddle - low) * (r / tower) ** 2;
  const t = (r - tower) / 960;
  const anchor = 58 - footElevation;
  return saddle - (saddle - anchor) * t - 152 * t * (1 - t);
}

function suspension(out: Builder, a: number, b: number, bays: number, z: number, full: boolean): void {
  const n = full ? bays * 2 : Math.ceil(bays / 2);
  const pitch = (b - a) / n;
  const section = (x: number, offset: number, radius: number, count: number): Vec3[] => {
    const lo = Math.max(a, x - 0.5);
    const hi = Math.min(b, x + 0.5);
    const angle = Math.atan2(cableLevel(hi) - cableLevel(lo), hi - lo);
    const c = Math.cos(angle), s = Math.sin(angle);
    return Array.from({ length: count }, (_, j): Vec3 => {
      const t = 2 * Math.PI * j / count;
      const h = radius * Math.sin(t);
      return [x + c * offset + s * h, cableLevel(x) + s * offset - c * h, z + radius * Math.cos(t)];
    });
  };
  const rows: Vec3[][] = [];
  for (let i = 0; i <= n; i++) {
    const x = a + pitch * i;
    rows.push(section(x, 0, full ? 0.56 : 1.27, full ? 10 : 3));
    if (full && i > 0) {
      const p = x - pitch;
      out.stick(wire, [p, cableLevel(p) + 1.52, z], [x, cableLevel(x) + 1.52, z], 0.07);
    }
    if (i === 0 || i === n) continue;
    const y = cableLevel(x);
    const h = level(x);
    if (!full) {
      if (i % 2 === 0) continue;
      for (const s of sides) {
        out.pane(wire, [x - s * 0.51, h - 1, z + s * 0.13], [s * 1.02, 0, 0], [0, y - h + 1, 0]);
      }
      continue;
    }
    if (i % 2 !== 0) continue;
    // Two ropes drop from each band to a common shoe on the upper chord.
    out.skin(truss, [section(x, -1.3, 0.51, 8), section(x, -1.08, 0.76, 8),
      section(x, 1.08, 0.76, 8), section(x, 1.3, 0.51, 8)]);
    out.stick(wire, [x, y + 0.56, z], [x, y + 1.56, z], 0.105);
    out.stick(lamp, [x, y + 1.45, z], [x, y + 1.78, z], 0.34);
    out.block(joint, [x - 1.12, h - 1.55, z - 0.48], [2.24, 0, 0], [0, 1.72, 0], [0, 0, 0.96]);
    for (const s of sides) {
      const u = x + s * 0.64;
      const top = cableLevel(u);
      out.stick(wire, [u, h, z], [u, top, z], 0.155);
      out.stick(joint, [u, top - 1.56, z], [u, top - 0.46, z], 0.34);
      out.stick(steel, [u, h + 0.08, z], [u, h + 1.22, z], 0.38);
    }
  }
  out.skin(full ? cable : truss, rows);
}

function roadway(out: Builder, a: number, b: number, full: boolean): void {
  const along: Vec3 = [b - a, level(b) - level(a), 0];
  const at = (z: number, h: number): Vec3 => [a, level(a) + h, z];
  if (!full) {
    out.block(truss, at(-17.75, -15), along, [0, 15, 0], [0, 0, 35.5], 0.76);
    for (const s of sides) out.pane(steel, at(17.76 * s, -2.8), along, [0, 2.8 * s, 0]);
    return;
  }
  out.block(concrete, at(-0.55, -1.1), along, [0, 2.1, 0], [0, 0, 1.1]);
  for (const s of sides) {
    out.block(road, at(s * 0.54, -1.05), along, [0, 1.05, 0], [0, 0, s * 13.64]);
    out.block(concrete, at(s * 13.85, -0.3), along, [0, 1.28, 0], [0, 0, s * 0.46]);
    out.block(truss, at(s * 14.2, -0.94), along, [0, 0.99, 0], [0, 0, s * 3.55]);
    for (const z of [1.04, 13.22]) out.pane(line, at(s * z + 0.08, 0.018), along, [0, 0, -0.16]);
    for (const z of [3.2, 8.7, 13.3]) {
      out.block(truss, at(s * z, -2.18), along, [0, 1.25, 0], [0, 0, s * 0.53], 0.73);
    }
    out.block(steel, at(s * (web - 0.55), -1.78), along, [0, 1.76, 0], [0, 0, s * 1.1]);
    out.block(truss, at(s * (web - 0.55), -15), along, [0, 1, 0], [0, 0, s * 1.1]);
    out.block(joint, at(s * 6.4, -14.46), along, [0, 0.56, 0], [0, 0, s * 1.65]);
    for (const h of [0.48, 0.93, 1.38]) {
      out.block(wire, at(s * 17.59, h), along, [0, 0.105, 0], [0, 0, s * 0.11]);
    }
  }
}

function streetLight(out: Builder, x: number, s: number): void {
  const h = level(x);
  const z = s * 14.51;
  out.stick(wire, [x, h, z], [x, h + 10.7, z], 0.18);
  out.stick(wire, [x, h + 10.61, z], [x, h + 10.61, s * 11.84], 0.16);
  out.stick(joint, [x, h + 10.56, s * 12.82], [x, h + 10.56, s * 11.48], 0.46, 0.24);
  out.pane(lamp, [x - 0.17, h + 10.43, s * 12.15 - 0.58], [0.34, 0, 0], [0, 0, 1.16]);
}

function girder(out: Builder, a: number, b: number, bays: number): void {
  const step = (b - a) / (2 * bays);
  for (let i = 0; i < 2 * bays; i++) {
    const x = a + i * step;
    const next = x + step;
    const y = level(x);
    const low = y - 14.5;
    const high = y - 0.98;
    const down = i % 2 === 0;
    out.stick(truss, [x, low, -web], [x, low, web], 0.83, 0.94, undefined, 0.86);
    out.stick(truss, [x, high - 0.65, -web], [x, high - 0.65, web], 0.94, 1.42, undefined, 0.8);
    for (const s of sides) {
      const z = s * web;
      out.stick(truss, [x, low, z], [x, high, z], 0.56, 0.76, [0, 0, 1]);
      out.stick(steel, [x, down ? high : low, z], [next, level(next) - (down ? 14.5 : 0.98), z],
        0.78, 0.84, [0, 0, 1]);
      out.stick(truss, [x, low, z], [next, level(next) - 14.5, 0], 0.54, 0.51, undefined, 0.84);
      const plate = (u: number, v: number): Vec3 => [x + s * u, v, s * 17.68];
      out.quad(truss, plate(-1.82, low), plate(1.82, low), plate(0.46, low + 1.64), plate(-0.46, low + 1.64));
      out.quad(truss, plate(-0.46, high - 2.05), plate(0.46, high - 2.05), plate(1.96, high), plate(-1.96, high));
      for (let j = 0; j < 3; j++) {
        const p = x + (j + 0.5) * step / 3;
        const h = level(p);
        out.stick(wire, [p, h, s * 17.64], [p, h + 1.48, s * 17.64], 0.115);
      }
      for (const lane of [5.22, 8.72]) {
        const p = x + step * 0.25;
        const q = x + step * 0.65;
        out.pane(line, [p, level(p) + 0.018, s * lane + 0.075], [q - p, level(q) - level(p), 0], [0, 0, -0.15]);
      }
      if (i % 4 === 1 && Math.abs(x) < end - 54) streetLight(out, x, s);
    }
  }
}

function caissonTop(out: Builder, x: number, full: boolean): void {
  const count = full ? 80 : 16;
  const rim = (i: number, radius: number): Vec3 => {
    const t = 2 * Math.PI * i / count;
    return [x + radius * Math.sin(t), 0, radius * Math.cos(t)];
  };
  for (let i = 0; i < count; i++) {
    out.tri(pier, [x, 0, 0], rim(i, 40), rim(i + 1, 40));
    if (full && i % 20 === 0) {
      const foot = rim(i, 38.5);
      const head: Vec3 = [foot[0], 1.42, foot[2]];
      out.stick(joint, foot, head, 0.44);
      out.stick(beacon, head, [foot[0], 1.97, foot[2]], 0.56);
    }
  }
}

// The legs lean towards the cable saddles. The corners step back on all four faces.
function legCentre(y: number): number {
  return 21.95 - 4.75 * y / saddle;
}

function leg(out: Builder, x: number, s: number, full: boolean): void {
  const centre = (y: number): number => s * legCentre(y);
  const z = centre(0);
  if (!full) {
    out.block(steel, [x - 5.2, 0, z - 3.16], [10.4, 0, 0],
      [0, height, centre(height) - z], [0, 0, 6.32]);
    return;
  }
  const outline = (h: number, cap = false): Vec3[] => {
    const t = h / saddle;
    const a = 7.05 - 3.23 * t, b = 3.39 - 0.8 * t;
    const d = b * 0.27;
    const p = (u: number, v: number): Vec3 => [x + u, cap ? h + s * v * 0.4 : h, centre(h) + v];
    return [p(d - a, b), p(a - d, b), p(a - d, b - d), p(a, b - d), p(a, d - b), p(a - d, d - b),
      p(a - d, -b), p(d - a, -b), p(d - a, d - b), p(-a, d - b), p(-a, b - d), p(d - a, b - d)];
  };
  let row = outline(0);
  const course = (y: number, shade: number, cap = false): void => {
    const next = outline(y, cap);
    for (let j = 0; j < row.length; j++) {
      const k = (j + 1) % row.length;
      out.quad(steel, row[j]!, row[k]!, next[k]!, next[j]!, j % 3 === 0 ? shade : shade * 0.87);
    }
    row = next;
  };
  for (let i = 1; i <= 25; i++) {
    const y = i * saddle / 25;
    course(y - 0.09, i % 2 ? 1 : 0.984);
    course(y, 0.68);
  }
  course(268.7, 0.97, true);
  for (let j = 0; j < row.length; j++) {
    out.tri(truss, [x, 268.7, centre(268.7)], row[j]!, row[(j + 1) % row.length]!);
  }
  out.box(concrete, [x - 8.32, 0, z - 4.48], [x + 8.32, 1.24, z + 4.48]);
  out.box(joint, [x - 7.84, 1.24, z - 4.06], [x + 7.84, 1.85, z + 4.06]);
  for (const t of sides) {
    for (let i = -5; i <= 5; i++) {
      out.stick(steel, [x + 1.24 * i, 1.7, z + t * 3.8], [x + 1.24 * i, 4, z + t * 3.16], 0.18, 0.4);
    }
    const u = x + t * 2.65;
    out.stick(wire, [u, 269, s * 18.66], [u, height, s * 18.66], 0.12);
    for (let i = -1; i <= 1; i++) {
      const px = x + i * 1.77;
      out.block(joint, [px - 0.44, 264.25, centre(265) + t * 2.54], [0.88, 0, 0], [0, 1.12, 0], [0, 0, t * 0.15]);
    }
  }
  out.box(truss, [x - 1.22, 268, s * 17.9 - 0.84], [x + 1.22, 269.74, s * 17.9 + 0.84]);
  out.stick(beacon, [x, 269.74, s * 17.9], [x, 270.47, s * 17.9], 0.63);
}

function pylon(out: Builder, x: number, full: boolean): void {
  caissonTop(out, x, full);
  for (const s of sides) leg(out, x, s, full);
  out.box(truss, [x - 4.8, 41.6, -19.4], [x + 4.8, 45.98, 19.4]);
  out.box(steel, [x - 2.7, 251.1, -16], [x + 2.7, 256.9, 16]);
  for (const [a, b] of [[3.6, 44], [91, 133], [133, 174], [174, 214], [214, 253]] as const) {
    const foot = legCentre(a);
    const head = legCentre(b);
    const thick = a < 50 ? 4.28 : 3.55;
    for (const s of sides) {
      out.stick(steel, [x, a, -s * foot], [x, b, s * head], a < 50 ? 3.94 : 3.1, thick, [1, 0, 0], 0.94);
      if (!full) continue;
      const y = a + (b - a) * foot / (foot + head);
      const face = x + s * (thick / 2 + 0.04);
      const rim = (i: number): Vec3 => {
        const angle = i * Math.PI / 4;
        const r = i % 2 ? 4.52 : 3.29;
        return [face, y + r * Math.cos(angle), s * r * Math.sin(angle)];
      };
      for (let i = 0; i < 8; i++) out.tri(steel, [face, y, 0], rim(i), rim(i + 1), 0.91);
      for (const t of sides) {
        const p: Vec3 = [x, a + 1.25, s * (foot - 1.05)];
        const q: Vec3 = [x, a + 5.45, s * (foot - 4.96)];
        out.stick(truss, [p[0] + t * thick / 2, p[1], p[2]], [q[0] + t * thick / 2, q[1], q[2]], 3.62, 0.14, [1, 0, 0]);
      }
    }
  }
  if (!full) return;
  for (const s of sides) {
    const u = x + 2.48 * s;
    for (const h of [257.43, 258.02]) out.stick(wire, [u, h, -15.6], [u, h, 15.6], 0.095);
    for (let i = -7; i <= 7; i++) out.stick(truss, [u, 256.9, i * 2], [u, 258.06, i * 2], 0.11);
    out.box(joint, [x - 2.68, 45.95, s * web - 1.3], [x + 2.68, 46.61, s * web + 1.3]);
    for (const y of [251.37, 256.66]) out.stick(truss, [x + s * 2.7, y, -15.4], [x + s * 2.7, y, 15.4], 0.24, 0.21);
  }
}

function anchorage(out: Builder, sign: number, full: boolean): void {
  const p = (inset: number, elevation: number, z: number): Vec3 => [sign * (end - inset), elevation - footElevation, z];
  out.block(concrete, p(55, footElevation, -26), [sign * 55, 0, 0], [0, 38 - footElevation, 0], [0, 0, 52], 0.91);
  for (const s of sides) {
    const z = s * 14.35;
    const across: Vec3 = [0, 0, s * 11.65];
    out.block(concrete, p(55, 38, z), [sign * 55, 0, 0], [0, 11, 0], across);
    out.block(concrete, p(36, 49, z), [sign * 36, 0, 0], [0, 15, 0], across);
    const a = p(55, 49, z), b = p(36, 64, z);
    const c = p(36, 64, s * 26), d = p(55, 49, s * 26);
    if (s === sign) {
      out.quad(pier, a, d, c, b);
      out.tri(concrete, d, p(36, 49, s * 26), c);
      out.tri(concrete, a, b, p(36, 49, z));
    } else {
      out.quad(pier, a, b, c, d);
      out.tri(concrete, d, c, p(36, 49, s * 26));
      out.tri(concrete, a, p(36, 49, z), b);
    }
    if (!full) continue;
    for (let i = 1; i <= 8; i++) {
      const inset = 6 * i;
      const top = 63.86 - Math.max(0, inset - 36) * 15 / 19;
      out.rib(pier, p(inset, footElevation, s * 26), p(inset, top, s * 26), 0.12, 0.08, [0, 0, s]);
    }
    for (const y of [13, 21, 29, 37.6, 48.83]) {
      out.rib(pier, p(55, y, s * 26), p(0, y, s * 26), 0.14, 0.09, [0, 0, s]);
    }
    out.block(pier, p(36, 63.86, z), [sign * 36, 0, 0], [0, 0.36, 0], across);
    out.block(joint, p(55.2, 40, s * 16.4), [sign * 0.32, 0, 0], [0, 5.5, 0], [0, 0, s * 6.8]);
    for (let i = 0; i < 10; i++) {
      const y = 40.28 + 0.54 * i;
      out.stick(truss, p(55.26, y, s * 16.4), p(55.26, y, s * 23.2), 0.21, 0.22);
    }
    for (const edge of [15, 25.4]) {
      for (let i = 0; i <= 12; i++) {
        const u = 1 + 2.85 * i;
        out.stick(wire, p(u, 64.2, s * edge), p(u, 65.32, s * edge), 0.1);
      }
      out.stick(wire, p(1, 65.28, s * edge), p(35.2, 65.28, s * edge), 0.12);
    }
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  for (const s of sides) {
    pylon(out, s * tower, full);
    anchorage(out, s, full);
  }
  for (const [a, b, bays] of [[-end, -tower, 34], [-tower, tower, 70], [tower, end, 34]] as const) {
    for (const s of sides) suspension(out, a, b, bays, s * web, full);
    const runs = a === -tower ? 14 : 1;
    for (let i = 0; i < runs; i++) roadway(out, a + (b - a) * i / runs, a + (b - a) * (i + 1) / runs, full);
    if (full) girder(out, a, b, bays);
  }
  return out.done();
}

export const akashiKaikyoBridge: Landmark = {
  id: "akashi-kaikyo-bridge",
  name: { en: "Akashi Kaikyo Bridge", ja: "明石海峡大橋" },
  place: { en: "Kobe and Awaji Island, Japan", ja: "日本・神戸と淡路島" },
  year: 1998,
  height,
  heights: { architectural: height },
  heightSource: {
    en: "English Wikipedia gives 282.8 m above sea level. Subtracting the 11 m pier height estimated from photographs gives 271.8 m from tower foot to tip.",
    ja: "ウィキペディア英語版によると、海面から塔の先まで282.8mです。写真から見積もった橋脚の高さ11mを引くと、塔の足元から先まで271.8mです。",
  },
  at: { lon: 135.0205, lat: 34.6162 },
  turn: 125,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Cmglee (CC BY-SA 4.0), Vickerman625 (CC BY-SA 3.0), そらみみ (CC BY-SA 4.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのCmglee（CC BY-SA 4.0）、Vickerman625（CC BY-SA 3.0）、そらみみ（CC BY-SA 4.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "The cable curves follow the view across the strait, and the braces, deck trusses and lights follow そらみみ’s Maiko shore photographs (20140316 series, CC BY-SA 3.0) and station and ferry views (CC BY-SA 4.0).",
      ja: "海峡を見渡す写真からケーブルの曲がり方を、そらみみさんが舞子の岸で撮った写真（20140316のシリーズ、CC BY-SA 3.0）と舞子駅やフェリーから撮った写真（CC BY-SA 4.0）から塔の筋交い、道路の下の鉄骨、照明をなぞりました。",
    },
  },
  tags: ["monument", "bridge", "suspension", "steel"],
  status: "real",
  setting: { surroundings: "water", light: "lattice", lamp: "#ffe2b5" },
  build,
};
