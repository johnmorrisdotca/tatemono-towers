import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

const glass = "chicagoSpireGlass";
const sky = "chicagoSpireSkyGlass";
const silver = "chicagoSpireSilverGlass";
const lobby = "chicagoSpireLobbyGlass";
const pearl = "chicagoSpirePearl";
const aluminium = "chicagoSpireAluminium";
const steel = "chicagoSpireSteel";
const soffit = "chicagoSpireSoffit";
const granite = "chicagoSpireGranite";
const height = 610;
const topFloor = 1865 * 0.3048;
const shoulder = 40;
const sector = 2 * Math.PI / 7;
const start = 0.205;
const levels = 150;
const baseRadius = 31.2;
const railEdge = 0.114;
const slotEdge = 0.039;

function polar(angle: number, r: number, y: number): Vec3 {
  return [r * Math.sin(angle), y, r * Math.cos(angle)];
}

function between(a: Vec3, b: Vec3, t: number): Vec3 {
  return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), a[2] + t * (b[2] - a[2])];
}

function rise(i: number): number {
  if (i <= 139) return shoulder + (topFloor - shoulder) * i / 139;
  return topFloor + (609.5 - topFloor) * (i - 139) / 11;
}

// The flutes deepen above the belly, where the white seams turn faster.
function course(i: number, bay: number) {
  const y = rise(i);
  const t = i / levels;
  const axis = start + sector * bay - (1.15 * i + 0.0025 * i * i + 131.25 * t ** 3.9) * Math.PI / 180;
  const belly = 6.75 * t * (1 - t) ** 2;
  const radius = baseRadius - 2.1 * (1 - (1 - t) ** 14) + 3.6 * belly ** 2
    - 9 * t * t - 16.9 * (1 - Math.sqrt(1 - t ** 10));
  const scale = radius / baseRadius;
  return (u: number, relief = 0): Vec3 => {
    const f = Math.abs(u);
    const r = radius * (1 - (0.61 + 0.18 * t * t) * f * (1 - f));
    return polar(axis + sector * u, r + relief * scale, y);
  };
}

type Course = ReturnType<typeof course>;

// A recessed vertical strip of windows runs between the two rounded white rails.
function rail(row: Course, side: number): Vec3[] {
  const points = [
    row(side * slotEdge, -0.62), row(side * 0.04, 0.24), row(side * 0.055, 0.86),
    row(side * 0.078, 1.03), row(side * 0.102, 0.72), row(side * railEdge),
  ];
  return side > 0 ? points : points.reverse();
}

function glazing(i: number): readonly number[] {
  if (i >= 139) return [1, 1, 1, 1, 1];
  return i >= 120 ? [2, 1, 1, 1, 2] : [2, 2, 1, 2, 2];
}

function storey(out: Builder, bay: number, i: number, bottom: Course, top: Course): void {
  const panes = glazing(i);
  const pitch = (1 - 2 * railEdge) / panes.reduce((a, b) => a + b, 0);
  let first = 0;
  for (let part = -1; part < panes.length; part++) {
    const slot = part < 0;
    const count = slot ? 1 : panes[part]!;
    const left = slot ? -slotEdge : railEdge + first * pitch;
    const right = slot ? slotEdge : left + count * pitch;
    const depth = slot ? -0.62 : 0;
    const a = bottom(left, depth);
    const b = bottom(right, depth);
    const c = top(right, depth);
    const d = top(left, depth);
    const lip = slot ? 0.23 : 0.44;
    const e = between(a, d, 0.743);
    const f = between(b, c, 0.743);
    const g = between(bottom(left, depth + lip), top(left, depth + lip), 0.792);
    const h = between(bottom(right, depth + lip), top(right, depth + lip), 0.792);
    const j = between(bottom(left, depth + lip), top(left, depth + lip), 0.977);
    const k = between(bottom(right, depth + lip), top(right, depth + lip), 0.977);
    out.quad(steel, e, f, h, g, 0.65);
    out.quad(slot ? pearl : aluminium, g, h, k, j, 0.98 + 0.02 * Math.cos(i + bay));
    out.quad(pearl, j, k, c, d);
    if (slot) {
      out.quad(i >= 139 ? silver : sky, a, b, f, e, 0.86);
      continue;
    }
    for (let m = 0; m < count; m++) {
      const x = m / count;
      const next = (m + 1) / count;
      const p = between(a, b, x);
      const q = between(e, f, x);
      const window = first + m;
      const reflection = Math.cos(0.46 * window + 0.076 * i + bay * sector * 2);
      const material = i >= 139 ? silver : i < 12 || reflection > 0.72 ? sky : glass;
      const shade = 0.92 + 0.055 * reflection + 0.025 * Math.sin(i * 23.7 + bay * 51 + window * 7.5);
      out.quad(material, p, between(a, b, next), between(e, f, next), q, shade);
      if (window > 0) out.rib(pearl, p, q, 0.135, 0.15, [p[0], 0, p[2]]);
    }
    first += count;
  }
}

function tower(out: Builder, full: boolean): void {
  const floors = [0];
  for (let i = 0; i < levels;) {
    i += full || i >= 148 ? 1 : i < 90 ? 6 : i < 138 ? 4 : 2;
    floors.push(i);
  }
  for (let bay = 0; bay < 7; bay++) {
    const rows = floors.map(i => course(i, bay));
    if (full) {
      for (const side of [-1, 1]) {
        out.skin(pearl, rows.map(row => rail(row, side)), {
          closed: false,
          shade: (_, j) => [0.54, 0.88, 1, 1, 0.96, 0.69][side > 0 ? j : 5 - j]!,
        });
      }
    }
    for (let n = 1; n < rows.length; n++) {
      const a = rows[n - 1]!;
      const b = rows[n]!;
      if (full) {
        storey(out, bay, n - 1, a, b);
      } else {
        const material = floors[n]! >= 140 ? silver : sky;
        out.quad(pearl, a(-0.09, 0.91), a(0.09, 0.91), b(0.09, 0.91), b(-0.09, 0.91));
        out.quad(material, a(0.09, 0.91), a(0.5), b(0.5), b(0.09, 0.91), 0.81);
        out.quad(material, a(0.5), a(0.91, 0.91), b(0.91, 0.91), b(0.5));
      }
    }
    for (const end of [false, true]) {
      const row = end ? rows[rows.length - 1]! : rows[0]!;
      const rim = full ? [...rail(row, -1), ...rail(row, 1)] : [row(-0.09, 0.91), row(0.09, 0.91), row(0.5)];
      if (full) {
        const panes = glazing(end ? levels - 1 : 0);
        const pitch = (1 - 2 * railEdge) / panes.reduce((a, b) => a + b, 0);
        let u = railEdge;
        for (const count of panes) {
          u += count * pitch;
          rim.push(row(u));
        }
      } else rim.push(row(0.91, 0.91));
      for (let j = 1; j < rim.length; j++) {
        if (end) out.tri(pearl, [0, height, 0], rim[j - 1]!, rim[j]!);
        else out.tri(soffit, [0, shoulder, 0], rim[j]!, rim[j - 1]!, 0.72);
      }
    }
  }
}

// The feet fork twice, first under the round lobby and again outside its glass walls.
function arches(out: Builder, bay: number, inner: boolean, full: boolean): void {
  const top = inner ? 17.54 : shoulder;
  const steps = full ? 16 : 4;
  const apex = inner ? 0.97 : 0.85;
  const cap = full ? 3 : 1;
  const rows: Vec3[][] = [];
  for (let i = 0; i <= steps + cap; i++) {
    const angle = Math.min(1, i / steps) * Math.PI / 2;
    const t = apex * Math.sin(angle) + (1 - apex) * Math.max(0, i - steps) / cap;
    const y = t * top;
    const open = 1 - Math.cos(angle);
    const half = 0.052 + 0.448 * open;
    const skew = (inner ? 0.115 : 0.145) * Math.sin(angle) ** 2;
    const axis = start + sector * bay + (1 - t) * 0.208;
    const radius = inner ? 31.4 - 8.3 * t : baseRadius + 3.1 * (1 - t) ** 2;
    const at = (u: number, inset: number) => {
      const f = Math.abs(u);
      const hollow = inner ? 0 : 0.61 * radius * f * (1 - f) * t;
      return polar(axis + sector * u, radius - hollow - inset, y);
    };
    const side = (s: number) => {
      const edge = s * half - skew;
      const ridge = s * (0.022 + 0.056 * t);
      const back = inner ? 3.1 : 4.4;
      const bevel = 0.58 * (1 - t);
      if (!full) return [at(ridge, -0.7), at(edge, bevel), at(edge, back)];
      const groove = s * (0.009 + (slotEdge - 0.009) * t);
      const fold = ridge + s * (0.012 + 0.024 * t);
      return [
        at(groove, 0.62), at(groove + s * 0.001, -0.24), at(ridge, -0.54 - 0.49 * t),
        at(fold, -0.27 * (1 - t)),
        at(fold + (edge - fold) * 0.62, 0.14 - 0.62 * Math.sin(t * Math.PI)),
        at(edge, bevel), at(edge, 1.14), at(edge * 0.92, back - 0.46),
        at(edge * 0.74, back),
      ];
    };
    rows.push([...side(-1).reverse(), ...side(1)]);
  }
  if (!full) {
    out.skin(pearl, rows);
    return;
  }
  const finish = [0.55, 0.88, 1, 0.93, 1, 0.88, 0.65, 0.56, 0.48];
  out.skin(pearl, rows.map(row => row.slice(0, 9)), { closed: false, shade: (_, j) => finish[8 - j]! });
  out.skin(pearl, rows.map(row => row.slice(9)), { closed: false, shade: (_, j) => finish[j]! });
  out.skin(lobby, rows.map(row => [row[8]!, row[9]!]), { closed: false });
  out.skin(steel, rows.map(row => [row[17]!, row[0]!]), { closed: false });
}

function entrance(out: Builder, full: boolean): void {
  const count = full ? 56 : 14;
  const point = (i: number, r: number, y: number) => polar(start + 2 * Math.PI * i / count, r, y);
  for (let i = 0; i < count; i++) {
    for (const [r, low, high, panes] of [[12.6, 0, 17.3, 4], [22.5, 18, shoulder, 5]] as const) {
      const divisions = full ? panes : 1;
      const p = point(i, r, low);
      const q = point(i + 1, r, low);
      const outward: Vec3 = [p[0] + q[0], 0, p[2] + q[2]];
      const h = (high - low) / divisions;
      for (let j = 0; j < divisions; j++) {
        const y = low + h * j;
        const a = point(i, r, y);
        const b = point(i + 1, r, y);
        out.pane(low ? glass : lobby, a, [b[0] - a[0], 0, b[2] - a[2]], [0, h, 0], 0.81 + 0.12 * Math.sin(4.6 * i + j));
        if (full && j > 0) out.rib(low ? pearl : steel, a, b, low ? 0.53 : 0.19, low ? 0.48 : 0.26, outward);
      }
      if (!full) continue;
      if (!low || i % 2 === 0) out.rib(aluminium, p, point(i, r, high), low ? 0.39 : 0.135, low ? 0.55 : 0.31, [p[0], 0, p[2]]);
      if (low === 0 && (i % 8 === 3 || i % 8 === 4)) {
        const middle = between(p, q, 0.5);
        out.stick(steel, middle, [middle[0], 3.35, middle[2]], 0.085);
        out.stick(aluminium, point(i, r + 0.07, 3.35), point(i + 1, r + 0.07, 3.35), 0.18);
        for (const u of [0.41, 0.59]) {
          const a = between(point(i, r + 0.09, 0.86), point(i + 1, r + 0.09, 0.86), u);
          out.stick(aluminium, a, [a[0], 1.68, a[2]], 0.09);
        }
      }
    }
    if (!full) continue;
    const a = point(i, 12.48, 16.1);
    const b = point(i, 22.85, 17.45);
    out.stick(steel, a, b, 0.19, 0.34);
    for (const side of [-1, 1]) {
      out.stick(steel, point(i, 12.55, 14.8), point(i + side, 15.6, 17.29), 0.12, 0.21);
    }
    out.stick(aluminium, point(i, 22.4, 38.6), point(i, 25.8, 39.92), 0.19, 0.26);
  }
  out.turned(aluminium, [[12.4, 17.24], [22.9, 17.24], [23.5, 17.54], [23.5, 18], [22.3, 18.13]], 0, 0, count);
  if (!full) return;
  out.turned(granite, [[35.3, 0], [35.3, 0.12], [35.12, 0.2], [12.4, 0.2]], 0, 0, count);
  out.turned(steel, [[12.55, 0.2], [12.8, 0.2], [12.8, 0.37], [12.55, 0.4]], 0, 0, count);
  for (let i = 0; i < 12; i++) {
    const y = 10.3 + i * 0.52;
    out.turned(steel, [[12.52, y], [13.05, y + 0.09], [13.05, y + 0.18]], 0, 0, count);
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  entrance(out, full);
  for (let bay = 0; bay < 7; bay++) {
    arches(out, bay, true, full);
    arches(out, bay, false, full);
  }
  tower(out, full);
  return out.done();
}

export const chicagoSpire: Landmark = {
  id: "chicago-spire",
  name: { en: "Chicago Spire", ja: "シカゴ・スパイア" },
  place: { en: "Chicago, Illinois, United States", ja: "アメリカ・イリノイ州シカゴ" },
  year: 0,
  status: "cancelled",
  statusNote: {
    en: "Work stopped at the foundations in 2008, and the site is now part of the 400 Lake Shore project.",
    ja: "2008年に基礎工事の段階で建設が止まり、今は同じ場所で「400レイクショア」の計画が進んでいます。",
  },
  height,
  heights: { architectural: height, roof: height, floor: topFloor },
  heightSource: { en: "English Wikipedia: 2,000 ft (610 m)", ja: "ウィキペディア英語版：2,000フィート（610m）" },
  at: { lon: -87.61488889, lat: 41.88988889 },
  turn: 178,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by 準建築人手札網站 Forgemind ArchiMedia from Taichung, Taiwan, Taiwan (CC BY 2.0), Lectrician2 (CC BY-SA 4.0), Milkomède (CC BY-SA 4.0), Hillndale57 (Public domain), Ryan Kirby (Public domain), DR04 at English Wikipedia (Public domain), LlamasTasteFunny at English Wikipedia (Public domain), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズの準建築人手札網站 Forgemind ArchiMedia from Taichung, Taiwan, Taiwan（CC BY 2.0）、Lectrician2（CC BY-SA 4.0）、Milkomède（CC BY-SA 4.0）、Hillndale57（パブリックドメイン）、Ryan Kirby（パブリックドメイン）、DR04 at English Wikipedia（パブリックドメイン）、LlamasTasteFunny at English Wikipedia（パブリックドメイン）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "We followed the two tiers of arches and the white ribs spiralling up the blue glass to the rounded tip in the artist’s impression.",
      ja: "完成予想図を見て、二段のアーチと、青いガラスに沿って丸い先端までらせん状に伸びる白い柱をなぞりました。",
    },
  },
  tags: ["skyscraper", "chicago", "spire", "residential"],
  setting: { surroundings: "waterfront", light: "offices", lamp: "#ffe1b2" },
  build,
};
