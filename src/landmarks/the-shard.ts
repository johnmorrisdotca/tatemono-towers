import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh } from "../mesh.ts";
import type { Point } from "../parts/plan.ts";
import type { Detail, Landmark } from "../types.ts";
import { add, cross, scale, sub, unit, type Vec3 } from "../vec.ts";

const TIP = 309.6;
const DECK = 244;
const ROOF = 252;
const UP: Vec3 = [0, 1, 0];
const mix = (a: Vec3, b: Vec3, t: number): Vec3 => add(a, scale(sub(b, a), t));

// Each sheet has a straight sill and a constant lean. The two cut edges are
// measured in front elevation, going round the tower from left to right.
type Cut = readonly [y: number, start: number, end: number];

function sheet(a: Point, b: Point, retreat: number, glass: MaterialName, shade: number, cuts: Cut[]) {
  const along = unit([b[0] - a[0], 0, b[1] - a[1]]);
  const normal = cross(along, UP);
  const slope = along[2] / along[0];
  const profile: Cut[] = [[0, a[0], b[0]], ...cuts];
  const top = profile[profile.length - 1]![0];
  const row = (y: number): [Vec3, Vec3] => {
    let i = 1;
    while (i < profile.length - 1 && profile[i]![0] < y) i++;
    const lo = profile[i - 1]!, hi = profile[i]!;
    const t = (y - lo[0]) / (hi[0] - lo[0]);
    const edge = (k: 1 | 2): Vec3 => {
      const x = lo[k] * (1 - t) + hi[k] * t;
      return [x, y, a[1] + slope * (x - a[0]) + retreat * y];
    };
    return [edge(1), edge(2)];
  };
  return { along, normal, glass, shade, profile, top, row };
}

type Sheet = ReturnType<typeof sheet>;

const A = sheet([-30.1, 13.9], [-18.4, 32.8], -0.172, "shardMist", 0.91, [
  [70, -24.6, -18.1], [102, -21.9, -16.45], [167, -16.8, -12.35],
  [231, -11.5, -8.65], [244, -9.55, -8.22], [252, -8.05, -8.05],
]);
const B = sheet([-18.4, 32.8], [12.5, 27.2], -0.081, "shardBlue", 0.96, [
  [10.4, -17.45, 12.5], [70, -16, 11.8], [102, -14.55, 11], [167, -10.65, 8],
  [231, -7.35, 5], [263, -5.1, 4.1], [284, -3.85, 2.55], [TIP, -1.15, -1.15],
]);
const C = sheet([12.7, 23.9], [32.6, 10], -0.093, "shardSky", 0.98, [
  [70, 11.15, 28.2], [102, 10.4, 25.55], [134, 8.85, 21.95], [167, 7.3, 18.7],
  [199, 5.8, 15.75], [231, 4.55, 12.45], [244, 4.38, 11.25], [260, 9.4, 9.4],
]);
const D = sheet([33.9, 9.1], [24.5, -10.8], 0.154, "shardSlate", 0.87, [
  [70, 29.5, 21.5], [102, 26.7, 19.5], [134, 22.7, 17.2], [167, 19.5, 15],
  [199, 16.9, 13.35], [231, 13.2, 12.4], [235, 12.8, 12.8],
]);
const E = sheet([24.5, -10.8], [14.2, -32.8], 0.174, "shardMist", 0.99, [
  [70, 20.9, 11.7], [102, 19, 10], [167, 14.55, 7.65], [199, 13, 6.4],
  [231, 12.2, 5], [263, 9.5, 3.5], [284, 7.14, 3.4], [296, 5.95, 4.25], [306.8, 5.04, 5.04],
]);
const F = sheet([14.2, -32.8], [-6.1, -32.2], 0.09, "shardBlue", 0.85, [
  [102, 10.6, -5.9], [167, 7.9, -5.55], [231, 4.7, -5], [244, 4, -4.6], [254, 1, 1],
]);
const G = sheet([-8, -31.7], [-24.7, -19.2], 0.103, "shardSky", 0.9, [
  [102, -7.4, -19.4], [167, -6.6, -16.25], [231, -5.9, -12], [263, -1.4, -9],
  [277.6, -1.25, -6.2], [290, -2.7, -2.7],
]);
const H = sheet([-33.9, -9], [-27.4, 11.8], -0.2672, "shardSlate", 0.98, [
  [70, -28, -22.95], [102, -25, -20.8], [134, -22, -18.05], [167, -19, -15.35],
  [199, -16, -12.95], [231, -12.7, -10.35], [252, -10.63, -7.5], [263, -9.5, -6.25],
  [284, -7.65, -5.3], [296, -6.45, -5.45], [304.2, -5.55, -5.55],
]);
const sheets = [A, B, C, D, E, F, G, H];

function panel(out: Builder, m: MaterialName, a: Vec3, b: Vec3, c: Vec3, d: Vec3, shade = 1): void {
  const same = (p: Vec3, q: Vec3): boolean => Math.abs(p[0] - q[0]) + Math.abs(p[2] - q[2]) < 0.00001;
  if (same(a, b)) {
    if (!same(c, d)) out.tri(m, a, c, d, shade);
  } else if (same(c, d)) out.tri(m, a, b, c, shade);
  else out.quad(m, a, b, c, d, shade);
}

// The glass stands beyond the dark returns at the winter gardens.
function joints(out: Builder, full: boolean): void {
  const levels = [...new Set(sheets.flatMap((s) => s.profile.map(([y]) => y)).filter((y) => y < DECK)), DECK];
  levels.sort((a, b) => a - b);
  for (let i = 1; i < levels.length; i++) {
    const low = levels[i - 1]!, high = levels[i]!;
    const active = sheets.filter((s) => s.top >= high);
    active.forEach((s, j) => {
      const next = active[(j + 1) % active.length]!;
      const section = (y: number): Vec3[] => {
        const p = s.row(y)[1], q = next.row(y)[0];
        if (s === G) {
          const t = y / DECK;
          return [p, [-28 + 17 * t, y, -13.3 + 9.2 * t], q];
        }
        if (!full) return [p, q];
        if (s === A) return [p, [(p[0] + q[0]) / 2, y, Math.min(p[2], q[2]) - 1.35], q];
        return [p, mix(p, [0, y, 0], 0.045), mix(q, [0, y, 0], 0.045), q];
      };
      const bottom = section(low), top = section(high);
      for (let k = 1; k < bottom.length; k++) {
        panel(out, s === G ? "shardSlate" : "shardJoint", bottom[k - 1]!, bottom[k]!, top[k]!, top[k - 1]!, k === 1 ? 0.69 : 0.92);
      }
      if (full && s === A) {
        for (let f = 1; f <= 73; f++) {
          const y = 10.4 + f * 3.2;
          if (y <= low || y > high) continue;
          const [p, r, q] = section(y);
          out.stick("shardGrate", mix(p!, r!, 0.26), mix(q!, r!, 0.26), 0.16, 0.12);
        }
      }
      if (high === DECK) {
        const centre: Vec3 = [0, DECK, 0];
        out.tri("shardGrate", centre, ...s.row(DECK));
        for (let k = 1; k < top.length; k++) out.tri("shardGrate", centre, top[k - 1]!, top[k]!);
      }
    });
  }
}

function frame(out: Builder, s: Sheet): void {
  const { along, normal, row, profile } = s;
  for (let i = 1; i < profile.length; i++) {
    const low = profile[i - 1]![0], high = profile[i]![0];
    const foot = row(low), head = row(high);
    for (const k of [0, 1] as const) {
      const a = foot[k], b = head[k], span = sub(b, a);
      const bright = s === B && k === 1;
      const width = bright ? 0.19 : 0.12;
      if (high === s.top) {
        const edge = add(a, scale(normal, 0.07));
        out.tri("shardEdge", add(edge, scale(along, -width / 2)), add(edge, scale(along, width / 2)), b);
        continue;
      }
      out.block("shardSpandrel", add(a, scale(normal, -0.32)), scale(along, k ? -0.17 : 0.17), span, scale(normal, 0.39));
      out.block("shardEdge", add(add(a, scale(normal, 0.07)), scale(along, -width / 2)), scale(along, width), span, scale(normal, 0.065), bright ? 1 : 0.88);
    }
  }
}

// Long reflections follow the lean of the glass, crossing the floor joints.
function reflection(face: number, x: number, y: number): number {
  const vertical = Math.sin(0.31 * x + face * 2 + 0.65 * Math.sin(y * 0.043));
  const cloud = Math.sin(y * 0.15 + face + 0.7 * Math.sin(x * 0.18 + y * 0.04));
  return 0.91 + 0.034 * vertical + 0.035 * cloud + 0.021 * Math.cos(y * 0.067 - x * 0.12);
}

function wall(out: Builder, s: Sheet, full: boolean, index: number): void {
  const { along, normal, row, glass, shade } = s;
  const end = Math.min(s.top, DECK);
  const middle = (y: number): Vec3 => mix(...row(y), 0.5);
  const centre = (y: number): Vec3 => mix(middle(0), middle(end), y / end);
  const cuts = s.profile.map(([y]) => y);
  const floors = full ? Array.from({ length: 74 }, (_, i) => i)
    : [0, 4, 8, 12, 16, 20, 24, 26, 30, 34, 38, 42, 46, 50, 54, 58, 61, 65, 69, 73];
  const pitch = 1.5;
  const bays = Math.ceil((row(0)[1][0] - row(0)[0][0]) / along[0] / pitch);
  for (const [i, f] of floors.entries()) {
    const base = i === 0 ? 0 : 10.4 + floors[i - 1]! * 3.2;
    if (base >= end) break;
    const top = Math.min(end, 10.4 + f * 3.2);
    const lobby = f === 0;
    const plant = f === 25 || f === 26 || f === 46 || f === 61;
    const material = lobby ? "shardSky" : glass;
    const tone = lobby ? 1 : shade * (plant ? 0.94 : 1);
    const band = top - (full ? 0.16 : plant ? 1.6 : 0.55);
    const levels = [base, ...cuts.filter((y) => y > base && y < top), band, top].sort((a, b) => a - b);
    for (let i = 1; i < levels.length; i++) {
      const y = levels[i - 1]!, h = levels[i]!;
      if (h - y < 0.0001) continue;
      const [a, b] = row(y), [d, c] = row(h);
      if (y >= band) {
        panel(out, plant ? "shardSpandrel" : "shardRail", a, b, c, d, shade * 0.86);
      } else if (full) {
        const strip = (p: Vec3, q: Vec3) => Array.from({ length: bays + 1 }, (_, j) => mix(p, q, j / bays));
        const rows = [strip(a, b), strip(d, c)];
        out.skin(material, rows, {
          closed: false,
          shade: (r, j) => {
            const [x, level] = rows[r]![j]!;
            return tone * reflection(index, (x - centre(level)[0]) / along[0], level);
          },
        });
      } else panel(out, material, a, b, c, d, tone * reflection(index, 0, (y + h) / 2));
    }
    if (!full) continue;
    const [a, b] = row(base), [d, c] = row(band);
    const left = centre(base), upper = centre(band);
    const rise = sub(upper, left);
    const first = Math.ceil(Math.max(a[0] - left[0], d[0] - upper[0]) / (pitch * Math.abs(along[0])));
    const from = along[0] > 0 ? first : Math.ceil(Math.max((a[0] - left[0]) / along[0], (d[0] - upper[0]) / along[0]) / pitch);
    const to = Math.floor(Math.min((b[0] - left[0]) / along[0], (c[0] - upper[0]) / along[0]) / pitch);
    for (let j = from; j <= to; j++) {
      const p = add(add(left, scale(along, pitch * j)), scale(normal, 0.025));
      if (lobby) out.block("shardRail", add(p, scale(along, -0.06)), scale(along, 0.12), rise, scale(normal, 0.22));
      else out.rib("shardRail", p, add(p, rise), 0.047, 0.044, normal);
    }
    out.block("shardSpandrel", add(d, scale(UP, -0.4)), sub(c, d), scale(UP, 0.46), scale(normal, 0.068), 0.9);
    out.pane("shardRail", add(d, scale(normal, 0.077)), sub(c, d), scale(UP, 0.055), 0.96);
    if (plant || lobby) {
      for (let k = 1; k < (plant ? 9 : 3); k++) {
        const t = k / (plant ? 9 : 3);
        out.stick(plant ? "shardSpandrel" : "shardRail", mix(a, d, t), mix(b, c, t), 0.15, plant ? 0.075 : 0.13);
      }
    }
  }
}

// Above the gallery each sheet narrows to a point. Only the last few bays
// leave a strip of the frame uncovered along the cut edge.
function blade(out: Builder, s: Sheet, full: boolean): void {
  const { row, along, normal, top } = s;
  const levels = [DECK, ...s.profile.map(([y]) => y).filter((y) => y > DECK)];
  if (full) {
    for (let i = 1; DECK + i * 3.2 < top - 0.3; i++) levels.push(DECK + i * 3.2);
  }
  const stops = [...new Set(levels)].sort((a, b) => a - b);
  const reverse = s === E || s === H;
  const glazing = (y: number): [Vec3, Vec3] => {
    const [a, b] = row(y);
    const gap = full && top > 280 ? Math.max(0, 1 - (top - y) / 15) * 0.26 : 0;
    return reverse ? [mix(a, b, gap), b] : [a, mix(b, a, gap)];
  };
  for (let i = 1; i < stops.length; i++) {
    const y = stops[i - 1]!, h = stops[i]!;
    if (h - y < 0.0001) continue;
    const [left, right] = glazing(y), [upperRight, upperLeft] = glazing(h);
    panel(out, s.glass, left, right, upperLeft, upperRight, s.shade * 0.94);
    panel(out, "shardMist", right, left, upperRight, upperLeft, 0.88);
    if (!full) continue;
    const [a, b] = row(y), [d, c] = row(h);
    const width = (b[0] - a[0]) / along[0], upper = (c[0] - d[0]) / along[0];
    const level = Math.abs((y - DECK) / 3.2 - Math.round((y - DECK) / 3.2)) < 0.001;
    if (level && width > 0.2) {
      out.block("shardGrate", add(a, scale(normal, -0.31)), sub(b, a), scale(UP, 0.18), scale(normal, 0.35));
      out.block("shardRail", add(a, scale(normal, 0.04)), sub(b, a), scale(UP, 0.065), scale(normal, 0.06));
    }
    for (let u = 1.5; u < width; u += 1.5) {
      const offset = scale(along, reverse ? -u : u);
      const foot = add(reverse ? b : a, offset);
      const head = add(reverse ? c : d, offset);
      const span = scale(sub(head, foot), upper < u ? (width - u) / (width - upper) : 1);
      out.block("shardSteel", add(add(foot, scale(normal, -0.19)), scale(along, -0.045)), scale(along, 0.09), span, scale(normal, 0.24));
    }
  }
}

function spire(out: Builder): void {
  out.box("shardJoint", [-3.4, DECK, -4.4], [3.4, ROOF, 3.6]);
  const corners = (y: number): Vec3[] => {
    const r = 4.35 - (y - DECK) * 0.055;
    return [[-r, y, r], [r, y, r], [r, y, -r], [-r, y, -r]];
  };
  let lower = corners(DECK);
  for (let i = 0; i <= 5; i++) {
    const y = ROOF + i * 6.4, upper = corners(y);
    const r = upper[1]![0] + 0.65;
    for (let k = 0; k < 4; k++) {
      const a = lower[k]!, b = lower[(k + 1) % 4]!, c = upper[(k + 1) % 4]!, d = upper[k]!;
      out.stick("shardSteel", a, d, 0.38, 0.4);
      out.stick("shardSteel", d, c, 0.38, 0.48);
      out.stick("shardSteel", a, c, 0.19, 0.22);
      out.stick("shardSteel", b, d, 0.19, 0.22);
      const edge = (t: number, h: number): Vec3 => {
        const p = mix(d, c, t);
        return [p[0] * r / d[0] * Math.sign(d[0]), y + h, p[2] * r / Math.abs(d[0])];
      };
      out.stick("shardSteel", edge(0, 0), edge(1, 0), 0.23, 0.34);
      for (const h of [0.54, 1.06]) out.stick("shardSteel", edge(0, h), edge(1, h), 0.057);
      for (let j = 0; j < 12; j++) out.stick("shardSteel", edge(j / 12, 0), edge(j / 12, 1.06), j % 3 === 0 ? 0.075 : 0.028);
      out.stick("shardSteel", [0, y - 0.18, 0], edge(0, -0.18), 0.17, 0.24);
    }
    for (let j = -1; j <= 1; j++) out.stick("shardSteel", [-r, y - 0.12, j * r / 2], [r, y - 0.12, j * r / 2], 0.21, 0.3);
    for (let j = 0; j < 50; j++) {
      out.block("shardGrate", [-r + j * r / 25, y, -r], [r / 32, 0, 0], [0, 0.08, 0], [0, 0, 2 * r]);
    }
    for (const s of [B, E, G, H]) {
      const [a, b] = s.row(y);
      for (const t of [0.18, 0.82]) {
        const p = mix(a, b, t);
        out.stick("shardSteel", [0, y - 0.12, 0], p, 0.16, 0.24);
      }
    }
    lower = upper;
  }
}

function annex(out: Builder, plan: Point[], height: number, full: boolean): void {
  out.prism("shardBlue", plan, 0, height, { top: "shardGrate", shade: 0.84 });
  if (!full) return;
  plan.forEach(([x, z], i) => {
    const [xx, zz] = plan[(i + 1) % plan.length]!;
    const a: Vec3 = [x, 0, z], span: Vec3 = [xx - x, 0, zz - z];
    const along = unit(span), normal = cross(along, UP);
    const n = Math.ceil(Math.hypot(xx - x, zz - z) / 1.5);
    const bay = scale(span, 1 / n);
    for (let y = 6.4; y < height - 0.5; y += 3.2) {
      const p = add(add(a, scale(UP, y)), scale(normal, 0.06));
      out.pane("shardRail", p, span, scale(UP, 0.17), 0.86);
      out.block("shardSpandrel", add(p, [0, -0.21, 0]), span, [0, 0.21, 0], scale(normal, 0.065));
      for (let j = 0; j < n; j++) {
        const q = add(add(p, scale(bay, j)), scale(normal, -0.033));
        out.pane("shardMist", add(q, [0, -3.03, 0]), bay, [0, 2.81, 0], 0.91 * reflection(i, j * 1.5, y));
      }
    }
    for (let j = 0; j < 2 * n; j++) {
      const p = add(a, scale(bay, j / 2));
      out.block("shardRail", p, scale(along, 0.057), scale(UP, height), scale(normal, 0.27), j % 2 ? 0.78 : 1);
    }
    out.block("shardEdge", add(a, [0, height - 0.4, 0]), span, [0, 0.4, 0], scale(normal, 0.29));
    out.block("shardSteel", add(a, [0, height - 0.42, 0]), span, [0, 0.42, 0], scale(normal, -0.55));
  });
}

function entrance(out: Builder): void {
  const { along, normal, row } = B;
  const at = (x: number, y: number, z: number): Vec3 => add(add(mix(...row(y), 0.5), scale(along, x)), scale(normal, z));
  for (let j = -7; j <= 7; j++) {
    const x = j * 1.5;
    out.stick("shardEdge", at(x, 5.15, 0), at(x, 5.15, 5.4), 0.1, 0.25);
    if (j % 3 === 0) out.stick("shardSteel", at(x, 8.8, 0), at(x, 5.2, 4.85), 0.065);
    if (j === 7) break;
    out.block("shardSky", at(x, 5.2, 0), scale(along, 1.5), [0, 0.08, 0], scale(normal, 5.4));
    if (Math.abs(x + 0.75) > 6) continue;
    out.block("shardRail", at(x, 0, 0.24), scale(along, 1.5), [0, 3.4, 0], scale(normal, 0.12));
    out.block("shardSky", at(x + 0.08, 0.15, 0.37), scale(along, 1.34), [0, 3.1, 0], scale(normal, 0.04), 0.94);
    const handle = x + (j % 2 ? 0.2 : 1.3);
    out.stick("shardEdge", at(handle, 0.8, 0.55), at(handle, 1.7, 0.64), 0.052);
  }
  out.block("shardJoint", at(-6, 3.4, 0.24), scale(along, 12), [0, 0.32, 0], scale(normal, 0.18));
  out.block("shardEdge", at(-10.5, 5, 5.32), scale(along, 21), [0, 0.32, 0], scale(normal, 0.13));
}

function build(detail: Detail): Mesh {
  const out = new Builder(), full = detail === "full";
  sheets.forEach((s, i) => {
    wall(out, s, full, i);
    if (full) frame(out, s);
    if (s.top > DECK) blade(out, s, full);
  });
  joints(out, full);
  if (full) {
    spire(out);
    entrance(out);
  } else out.box("shardSpandrel", [-3.4, DECK, -4.4], [3.4, ROOF, 3.6]);
  annex(out, [[-24.7, -19.2], [-8, -31.7], [-10.4, -37.3], [-28.8, -30.2]], 74, full);
  annex(out, [[14.2, -32.8], [11.8, -40.5], [5.1, -63.3], [-12.6, -51.5], [-6.1, -32.2]], 70, full);
  return out.done();
}

export const theShard: Landmark = {
  id: "the-shard",
  name: { en: "The Shard", ja: "ザ・シャード" },
  place: { en: "London, United Kingdom", ja: "イギリス・ロンドン" },
  year: 2012,
  height: TIP,
  heights: { architectural: TIP, roof: ROOF },
  heightSource: { en: "English Wikipedia: 309.6 m (architectural height)", ja: "ウィキペディア英語版：建物の高さ309.6m" },
  at: { lon: -0.0865, lat: 51.5045 },
  turn: 329,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Acabashi (CC BY-SA 4.0) and Michaelmas1957 (CC BY-SA 3.0), Wikimedia Commons; plan measured on OpenStreetMap (© OpenStreetMap contributors); sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのAcabashi（CC BY-SA 4.0）とMichaelmas1957（CC BY-SA 3.0）の写真をなぞり、建物の形をOpenStreetMap（© OpenStreetMap contributors）で測りました。寸法はウィキペディア英語版から取りました",
    },
    basedOn: {
      en: "The eight glass faces follow the mapped footprint, with the taper, narrow gaps and exposed steel at the tips traced from photographs.",
      ja: "地図で測った建物の形に合わせて8面のガラスを立て、上に行くほど細くなる形や面のすき間、先端の鉄骨を写真から写し取りました。",
    },
  },
  tags: ["skyscraper", "glass", "london", "united-kingdom"],
  build,
};
