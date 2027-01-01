import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

const height = 350.2;
const needleBase = height - 45;
const jumpLevel = 261;
const concrete = "theStratConcrete";
const ivory = "theStratIvory";
const soffit = "theStratSoffit";
const glass = "theStratGlass";
const sky = "theStratSky";
const smoke = "theStratSmoke";
const seal = "theStratSeal";
const frame = "theStratFrame";
const steel = "theStratSteel";
const deck = "theStratDeck";
const red = "theStratRed";
const green = "theStratGreen";
const degree = Math.PI / 180;
const face = -17 * degree;
const bay = 5 * degree;

function point(a: number, r: number, y: number, u = 0): Vec3 {
  return [r * Math.sin(a) + u * Math.cos(a), y, r * Math.cos(a) - u * Math.sin(a)];
}

function base(out: Builder): void {
  for (const [x0, z0, x1, z1, h] of [
    [-55, -60, 51, -19, 12.4], [-34, -19, 34, 6, 9.6], [-14, 6, 12, 15, 6.8],
    [-51, -53, -32, -22, 21], [12, -58, 50, -38, 24], [39, -36, 66, 22, 19.6],
  ] as const) {
    out.box(concrete, [x0, 0, z0], [x1, h, z1], 0.84, "-y");
    out.box(deck, [x0 - 0.16, h, z0 - 0.16], [x1 + 0.16, h + 0.46, z1 + 0.16]);
  }
}

// The three legs meet alternate faces of the hexagonal lift shaft, then pull away again under the pod.
function shaft(out: Builder, full: boolean): void {
  const levels = full ? Array.from({ length: 81 }, (_, i) => i * 2.94) :
    [0, 40, 76, 108, 137, 155, 174, 199, 219, 235.2];
  for (let side = 0; side < 6; side++) {
    const a = face + side * Math.PI / 3;
    const w = 6.6 / Math.sqrt(3);
    const core = (y: number, inset: number) => [point(a, 6.6 - inset, y, -w), point(a, 6.6 - inset, y, w)];
    if (full) {
      for (let i = 0; i < 79; i++) {
        const y = i * 2.94;
        const top = Math.min(y + 2.94, 232.2);
        out.skin(concrete, [core(y, 0.012), core(y + 0.022, 0), core(top - 0.018, 0), core(top, 0.012)], {
          closed: false, shade: (j) => (j === 0 || j === 3 ? 0.86 : 0.984 + 0.012 * Math.cos(i * 4.1 + side)),
        });
      }
    } else {
      out.skin(concrete, [core(0, 0), core(232.2, 0)], { closed: false });
    }
    if (side % 2 === 0) continue;
    const section = (y: number, inset: number) => {
      const outer = 11.55 + (y - 151) ** 2 * (y < 151 ? 0.000755 : 0.00124) - inset;
      const inner = 3.95 + (y - 148) ** 2 * (y < 148 ? 0.000632 : 0.00104) + inset;
      const half = 3.24 + 0.48 * (1 - y / 235.2) - inset;
      const p = (u: number, r: number) => point(a, r, y, u);
      if (!full) return [p(-half, outer), p(half, outer), p(half, inner), p(-half, inner)];
      const b = 0.11;
      return [
        p(b - half, outer), p(half - b, outer), p(half, outer - b), p(half, inner + b),
        p(half - b, inner), p(b - half, inner), p(-half, inner + b), p(-half, outer - b),
      ];
    };
    const rows = levels.flatMap((y, i) => {
      if (!full || i === 0 || i === levels.length - 1) return [section(y, 0)];
      return [section(y - 0.026, 0), section(y, 0.014), section(y + 0.026, 0)];
    });
    const end = rows.at(-1)!;
    for (let k = 0; k < end.length; k++) {
      const next = (k + 1) % end.length;
      out.skin(concrete, rows.map((row) => [row[k]!, row[next]!]), {
        closed: false,
        shade: (i, j) => {
          const back = k === end.length / 2;
          const joint = full && i % 3 === 2 && i !== rows.length - 1;
          const shade = back ? 0.77 : full && (k === 2 && j === 1 || k === 6 && j === 0) ? 0.87 : 1;
          return shade * (joint ? 0.83 : 0.991 + 0.009 * Math.sin(Math.floor((i + 1) / 3) * 4.7));
        },
      });
      out.tri(concrete, point(a, 16, 235.2), end[k]!, end[next]!, 0.92);
    }
  }
}

function collar(out: Builder): void {
  out.turned(soffit, [[0, 231.98], [12.15, 231.98], [12.65, 232.35]], 0, 0, 72);
  out.turned(concrete, [[12.65, 232.35], [14.18, 233.32], [14.18, 233.62], [14.02, 233.76],
    [14.02, 237.72], [14.29, 237.84], [14.29, 238.28], [13.97, 238.28]], 0, 0, 72);
  for (let i = 0; i < 72; i++) {
    const a = face + i * bay;
    const b = a + bay / 2;
    const p = (r: number, y: number, u = 0) => point(b, r, y, u);
    out.stick(concrete, point(a, 6.5, 231.74), point(a, 12.24, 231.74), 0.32, 0.55);
    out.stick(ivory, point(a, 13.99, 233.57), point(a, 13.99, 237.93), 0.14, 0.27, point(a, 1, 0));
    const slot = i % 24;
    const vent = slot >= 1 && slot <= 4 || slot >= 19 && slot <= 22;
    out.stick(soffit, p(14.04, 234.03, -0.46), p(14.04, 234.03, 0.46), 0.1, 0.12);
    if (!vent) continue;
    out.pane(seal, p(14.04, 234.62, -0.27), point(b, 0, 0, 0.54), [0, 2.47, 0]);
    for (const s of [-1, 1]) {
      out.stick(ivory, p(14.08, 234.54, s * 0.31), p(14.08, 237.17, s * 0.31), 0.09, 0.21, point(b, 1, 0));
    }
    for (let j = 0; j < 12; j++) {
      const y = 234.69 + j * 0.21;
      out.stick(steel, p(14.07, y, -0.27), p(14.07, y, 0.27), 0.09, 0.042, [0, 1, 0], 0.67);
    }
  }
}

type Section = readonly [number, number];

function glazing(out: Builder, profile: readonly Section[], lower: boolean): void {
  for (let i = 0; i < 72; i++) {
    const a = face + i * bay;
    const b = a + bay;
    const reflection = 0.9 + 0.067 * Math.cos(3 * a) + 0.043 * Math.sin(11 * a) + 0.04 * Math.sin(i * 23);
    for (let j = 1; j < profile.length; j++) {
      const [r, y] = profile[j - 1]!;
      const [s, h] = profile[j]!;
      const tint = lower ? glass : j === 1 || j === 4 ? smoke : j === 7 ? sky : glass;
      out.quad(tint, point(a, r, y), point(b, r, y), point(b, s, h), point(a, s, h),
        reflection * (0.94 + 0.06 * Math.cos(i * 17 + j * 7)));
      out.stick(seal, point(a, r, y), point(a, s, h), 0.135, 0.09, point(a, 1, 0));
      out.stick(frame, point(a, r + 0.05, y), point(a, s + 0.05, h), i % 4 === 0 ? 0.116 : 0.079, 0.11, point(a, 1, 0));
      out.stick(frame, point(a, s + 0.01, h), point(b, s + 0.01, h), 0.083, j === 4 ? 0.102 : 0.057);
    }
  }
}

// Crossing struts run two bays of the diamond pattern from the collar to the overhang.
function pod(out: Builder): void {
  collar(out);
  const slope: Section[] = [];
  for (let j = 0; j <= 6; j++) {
    const t = j / 6;
    const radius = Math.hypot(14.04 * (1 - t) + 20.68 * t * Math.cos(8 * bay), 20.68 * t * Math.sin(8 * bay));
    slope.push([radius, 238.28 + t * 11.58]);
  }
  glazing(out, slope, true);
  for (let i = 0; i < 18; i++) {
    const a = face + (4 * i + 2) * bay;
    out.stick(frame, point(a, 20.55, 249.81), point(a, 21.19, 249.81), 0.37, 0.28);
    for (const sign of [-1, 1]) {
      const d = sign === 1 ? 0.19 : 0.36;
      const foot = point(a, 14.04 + d, 238.16);
      const head = point(a + sign * 8 * bay, 20.68 + d, 249.97);
      out.stick(ivory, foot, head, 0.165, 0.17, point(a + sign * 4 * bay, 1, 0));
      out.stick(steel, point(a, 13.93, 238.3), foot, 0.34, 0.32);
    }
  }
  out.turned(seal, [[20.68, 249.86], [21.36, 249.86], [21.36, 250.33]], 0, 0, 72);
  out.turned(soffit, [[21.36, 250.33], [22.91, 250.33]], 0, 0, 72);
  out.turned(ivory, [[22.91, 250.33], [23.24, 250.59], [23.24, 251.7], [22.96, 251.85]], 0, 0, 72);
  out.turned(seal, [[22.96, 251.85], [23.16, 252.06]], 0, 0, 72);
  glazing(out, [
    [23.16, 252.06], [24.1, 254.46], [25.06, 256.86], [26.02, 259.26],
    [26.97, 261.66], [27.84, 263.85], [28.9, 266.55], [27.12, 268.16],
  ], false);
  out.turned(seal, [[28.84, 266.4], [29.03, 266.5], [29.03, 266.68], [28.73, 266.68]], 0, 0, 72);
  out.turned(ivory, [[27.12, 268.16], [27.47, 268.25], [27.47, 269.69], [27.12, 269.86]], 0, 0, 72);
  out.turned(deck, [[27.12, 269.86], [0, 269.86]], 0, 0, 72);
}

function railing(out: Builder, radius: number, y: number, count: number, high: boolean): void {
  const step = 2 * Math.PI / count;
  for (let i = 0; i < count; i++) {
    const a = face + step * i;
    const p = (h: number, offset: number, next = 0) => point(a + next * step, radius + offset, y + h);
    out.tube(frame, p(0, 0), p(1.28, 0), 0.09);
    for (const h of [0.16, 0.68, 1.25]) out.tube(steel, p(h, 0), p(h, 0, 1), h > 1 ? 0.089 : 0.052);
    if (!high) continue;
    out.tube(frame, p(1.25, 0), p(2.98, -0.26), 0.09);
    out.tube(frame, p(2.98, -0.26), p(3.55, -0.76), 0.09);
    for (const [h, d] of [[2.98, -0.26], [3.55, -0.76]] as const) out.tube(frame, p(h, d), p(h, d, 1), 0.08);
    for (let j = 1; j < 6; j++) {
      const t = j / 6;
      out.tube(steel, p(0.16, 0, t), p(1.25, 0, t), 0.028);
      out.tube(steel, p(1.25, 0, t), p(2.98, -0.26, t), 0.028);
    }
  }
}

function roof(out: Builder): void {
  railing(out, 26.72, 269.86, 72, true);
  out.turned(smoke, [[18.1, 269.86], [18.1, 273.58]], 0, 0, 72);
  out.turned(ivory, [[18.1, 273.58], [19.25, 273.58], [19.25, 274.31], [18.8, 274.52]], 0, 0, 72);
  out.turned(deck, [[18.8, 274.52], [11.2, 274.52]], 0, 0, 72);
  out.turned(concrete, [[11.2, 274.52], [11.2, 278.8], [9.74, 280.24], [6.65, 280.24],
    [6.65, 281.14], [0, 281.14]], 0, 0, 72);
  railing(out, 18.57, 274.52, 48, false);
  railing(out, 9.36, 280.24, 30, false);
  for (let i = 0; i < 72; i++) {
    const a = face + bay * i;
    out.stick(frame, point(a, 18.12, 269.86), point(a, 18.12, 273.58), i % 4 === 0 ? 0.31 : 0.095, 0.22, point(a, 1, 0));
    out.stick(frame, point(a, 18.13, 272.6), point(a + bay, 18.13, 272.6), 0.12, 0.08);
    out.stick(ivory, point(a, 11.15, 274.52), point(a, 11.15, 278.8), 0.19, 0.32, point(a, 1, 0));
    if (i % 6 > 1) continue;
    const b = a + bay / 2;
    out.pane(seal, point(b, 11.19, 275.32, -0.37), point(b, 0, 0, 0.74), [0, 2.72, 0]);
    for (let j = 0; j < 15; j++) {
      const h = 275.42 + j * 0.18;
      out.stick(steel, point(b, 11.23, h, -0.38), point(b, 11.23, h, 0.38), 0.1, 0.077);
    }
  }
}

// The jump platform projects through the sloping glass. The tilting track sits above it on the open deck.
function rides(out: Builder): void {
  const jump = face - 68 * degree;
  const p = (r: number, h: number, u = 0) => point(jump, r, jumpLevel + h, u);
  out.block(deck, p(26.4, -0.18, -0.62), point(jump, 0, 0, 1.24), [0, 0.18, 0], point(jump, 7.8, 0));
  for (const s of [-1, 1]) {
    const u = s * 0.61;
    for (const h of [-0.61, 0, 0.52, 1.11]) out.stick(frame, p(26.4, h, u), p(34.2, h, u), 0.078);
    for (let i = 0; i < 10; i++) {
      const r = 26.4 + i * 0.78;
      out.stick(steel, p(r, -0.61, u), p(r + 0.78, 0, u), 0.061);
      out.stick(frame, p(r + 0.78, -0.61, u), p(r + 0.78, 1.11, u), 0.066);
    }
    out.stick(steel, p(27.3, 1.79, u), p(34.15, -0.08, u), 0.078);
  }
  const track = face - 41 * degree;
  const q = (r: number, y: number, u = 0) => point(track, r, y, u);
  const rail = (r: number, u: number, h = 0) => q(r, 276.6 - (r - 23) * 0.115 + h, u);
  for (const s of [-1, 1]) {
    for (const foot of [20, 25.6]) out.stick(ivory, q(foot, 269.86, s * 1.55), rail(23, s * 1.06), 0.6, 0.62);
    out.stick(green, rail(12, s * 0.82), rail(34.2, s * 0.82), 0.32, 0.39);
    out.tube(seal, rail(12, s * 0.82, 0.24), rail(34.2, s * 0.82, 0.24), 0.16);
    for (let i = 0; i < 22; i++) {
      out.stick(steel, rail(12 + i, s * 0.82), rail(12.5 + i, 0, -0.82), 0.11);
      out.stick(steel, rail(12.5 + i, 0, -0.82), rail(13 + i, s * 0.82), 0.11);
    }
  }
  out.stick(green, rail(12, 0, -0.82), rail(34.2, 0, -0.82), 0.23);
  for (let i = 0; i <= 22; i++) out.stick(frame, rail(12 + i, -0.82), rail(12 + i, 0.82), 0.13);
  out.stick(red, rail(15, 0, 0.57), rail(19.6, 0, 0.57), 1.98, 0.55);
  for (let i = 0; i < 4; i++) {
    out.stick(seal, rail(15.2 + i * 1.1, -0.93, 1.18), rail(15.2 + i * 1.1, 0.93, 1.18), 0.24, 1.05);
  }
}

function mast(out: Builder): void {
  out.turned(steel, [[3.6, 281.14], [3.6, 282.08], [2.3, 282.74], [0, 282.74]], 0, 0, 32);
  const cap = 346.7;
  const pitch = (cap - needleBase) / 14;
  const beam = 0.1016;
  const crown = height - beam;
  out.block(ivory, point(face, -1.46, 282.74, -1.46), point(face, 0, 0, 2.92),
    [0, needleBase - 282.74, 0], point(face, 2.92, 0));
  out.turned(frame, [[0.68, needleBase], [0.68, cap]], 0, 0, 24);
  for (let i = 0; i < 4; i++) {
    const a = face + i * Math.PI / 2;
    const p = (u: number, y: number, r = 1.41) => point(a, r, y, u);
    out.stick(ivory, p(-1.41, needleBase), p(-1.41, cap), 0.34, 0.34, point(a, 1, 0));
    for (const u of [-0.86, 0.86]) {
      out.stick(steel, p(u, 282.46, 1.6), p(u, cap, 1.6), 0.17, 0.18, point(a, 1, 0));
      out.tube(ivory, p(u, 282.46, 1.71), p(u, cap, 1.71), 0.115);
      for (let j = 1; j < 8; j++) {
        const y = 282.74 + (needleBase - 282.74) * j / 8;
        out.stick(frame, p(u, y, 1.44), p(u, y, 1.69), 0.23, 0.22);
      }
    }
    for (let j = 0; j < 14; j++) {
      const y = needleBase + j * pitch;
      out.stick(ivory, p(-1.41, y), p(1.41, y), 0.28, 0.19);
      for (const s of [-1, 1]) {
        out.stick(frame, p(s * 1.41, y, 1.27), p(-s * 1.41, y + pitch, 1.27), 0.119, 0.123);
        out.stick(frame, p(s * 0.86, y, 1.3), p(s * 0.86, y, 1.69), 0.23, 0.22);
      }
    }
    out.stick(ivory, p(-1.6, cap), p(1.6, cap), 0.43, 0.57);
    out.stick(steel, p(-1.41, cap), p(-1.41, 349.43), 0.13, 0.13);
    out.stick(red, p(-1.41, 349.43), p(-1.41, crown), 0.2, 0.2);
    out.stick(frame, p(-1.41, cap), p(1.41, crown - 0.1), 0.09);
    if (i < 2) {
      const y = crown + beam / 2;
      out.stick(ivory, p(-1.48, y), p(1.48, y, -1.41), beam);
    }
    out.stick(red, p(-1.36, 284.78, 2.13), p(1.36, 284.78, 2.13), 1.11, 0.52);
    out.stick(steel, p(-1.36, 285.5, 1.93), p(1.36, 285.5, 1.93), 0.44, 1.16);
    for (let j = 0; j < 4; j++) {
      const u = (j - 1.5) * 0.67;
      out.stick(seal, p(u, 284.98, 2.26), p(u, 286.36, 2.11), 0.53, 0.35, point(a, 1, 0));
      for (const s of [-1, 1]) out.tube(red, p(u + s * 0.21, 286.06, 2.21), p(u + s * 0.21, 285.1, 2.69), 0.09);
    }
  }
  out.turned(ivory, [[0.68, cap], [1.84, cap], [1.84, 347.32], [1.25, 347.6], [1.25, 348.32], [0, 348.32]], 0, 0, 24);
  out.turned(red, [[0.22, 348.32], [0.22, crown], [0, crown]], 0, 0, 12);
}

function silhouette(out: Builder): void {
  for (const [material, profile] of [
    [concrete, [[0, 232], [12.6, 232], [14.1, 234], [14.1, 238.28]]],
    [smoke, [[14.1, 238.28], [20.8, 250]]],
    [ivory, [[20.8, 250], [23.2, 250.5], [23.2, 252]]],
    [glass, [[23.2, 252], [28.9, 266.55], [27.2, 268.16]]],
    [ivory, [[27.2, 268.16], [27.2, 269.86], [18.2, 269.86]]],
    [smoke, [[18.2, 269.86], [18.2, 273.6]]],
    [concrete, [[18.2, 273.6], [18.2, 274.52], [11.2, 274.52], [11.2, 278.8], [8, 281.14], [0, 281.14]]],
  ] as const) out.turned(material, profile, 0, 0, 20);
  out.box(steel, [-2.4, 281.14, -2.4], [2.4, 286, 2.4]);
  out.box(ivory, [-1.46, 286, -1.46], [1.46, needleBase, 1.46]);
  out.box(ivory, [-1.55, needleBase, -1.55], [1.55, 347.6, 1.55]);
  out.box(frame, [-0.88, 347.6, -0.88], [0.88, height, 0.88]);
  out.stick(frame, point(face - 68 * degree, 26.4, jumpLevel - 0.365), point(face - 68 * degree, 34.2, jumpLevel - 0.365), 1.3, 0.73);
  out.stick(steel, point(face - 41 * degree, 10, 277.8), point(face - 41 * degree, 34.2, 275.3), 1.8, 1.1);
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  base(out);
  shaft(out, detail === "full");
  if (detail === "full") {
    pod(out);
    roof(out);
    rides(out);
    mast(out);
  } else silhouette(out);
  return out.done();
}

export const theStrat: Landmark = {
  id: "the-strat",
  name: { en: "The Strat", ja: "ザ・ストラット" },
  place: { en: "Las Vegas, United States", ja: "アメリカ・ラスベガス" },
  year: 1996, // https://lasvegassun.com/news/1996/apr/30/tower-draws-rave-reviews/
  height,
  heights: { architectural: height },
  heightSource: { en: "English Wikipedia: 1,149 ft (350.2 m)", ja: "ウィキペディア英語版：1,149フィート（350.2m）" },
  at: { lon: -115.155389, lat: 36.147386 },
  turn: 184,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by O Palsson (CC BY 2.0), Mike McBey (CC BY 2.0), anokarina (CC BY-SA 2.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのO Palsson（CC BY 2.0）、Mike McBey（CC BY 2.0）、anokarina（CC BY-SA 2.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "The curves of the three legs, the beams under the observation deck and the crossing braces in front of the sloping windows were traced from the photographs.",
      ja: "写真を見ながら、3本の脚の曲がり方、展望台の下のはり、傾いた窓の前で交差する筋かいをなぞりました。",
    },
  },
  tags: ["tower", "observation", "las-vegas", "usa"],
  status: "real",
  setting: { surroundings: "city", light: "crown", lamp: "#ffdfad", from: 232 },
  build,
};
