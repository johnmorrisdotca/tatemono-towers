import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh } from "../mesh.ts";
import type { Point } from "../parts/plan.ts";
import type { Detail, Landmark } from "../types.ts";
import { add, cross, scale, sub, unit, type Vec3 } from "../vec.ts";

const TIP = 309.6;
const DECK = 244;
const ROOF = 252;
const OPEN = 269.6;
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

const A = sheet([-30.1, 13.9], [-18.4, 32.8], -0.172, "shardMist", 0.78, [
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
const E = sheet([24.5, -10.8], [14.2, -32.8], 0.174, "shardMist", 0.86, [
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

function frame(out: Builder, s: Sheet, full: boolean): void {
  const { along, normal, row, profile } = s;
  for (let i = 1; i < profile.length; i++) {
    const low = Math.max(full ? 0 : DECK, profile[i - 1]![0]), high = profile[i]![0];
    if (high <= low) continue;
    const foot = row(low), head = row(high);
    for (const k of [0, 1] as const) {
      const a = foot[k], b = head[k];
      const bright = s === B && k === 1;
      const width = full ? (bright ? 0.19 : 0.14) : 0.29;
      const end = high === s.top ? mix(a, b, 1 - 0.75 / (high - low)) : b;
      const span = sub(end, a);
      const side = scale(along, width), depth = scale(normal, 0.32);
      const offset = add(scale(side, -0.5), scale(normal, -0.25));
      out.block("shardSpandrel", add(a, offset), side, span, depth);
      if (full) out.block("shardEdge", add(add(a, offset), depth), side, span, scale(normal, 0.045), bright ? 1 : 0.82);
      if (high === s.top) {
        const p = add(end, offset), q = add(p, side);
        const ring = [add(p, depth), add(q, depth), q, p];
        for (let j = 0; j < 4; j++) out.tri("shardGrate", ring[j]!, ring[(j + 1) % 4]!, b);
      }
    }
  }
}

// Long reflections follow the lean of the glass, crossing the floor joints.
function reflection(face: number, x: number, y: number): number {
  const vertical = Math.sin(0.31 * x + face * 2 + 0.65 * Math.sin(y * 0.043));
  const cloud = Math.sin(y * 0.15 + face + 0.7 * Math.sin(x * 0.18 + y * 0.04));
  const group = Math.sin(2.37 * Math.floor((y + 4) / 16) + face * 0.7);
  return 0.74 + 0.22 * y / OPEN + 0.062 * vertical + 0.043 * cloud + 0.046 * group;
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
  for (const [i, f] of floors.entries()) {
    const base = i === 0 ? 0 : 10.4 + floors[i - 1]! * 3.2;
    if (base >= end) break;
    const top = Math.min(end, 10.4 + f * 3.2);
    const lobby = f === 0;
    const plant = f === 25 || f === 26 || f === 46 || f === 61;
    const material = lobby ? "shardSky" : glass;
    const tone = lobby ? 1 : shade * (plant ? 0.82 : 1 + 0.027 * Math.sin(f * 1.73 + index));
    const band = top - (full ? 0.105 : plant ? 0.85 : 0.32);
    const levels = [base, ...cuts.filter((y) => y > base && y < top), band, top].sort((a, b) => a - b);
    for (let i = 1; i < levels.length; i++) {
      const y = levels[i - 1]!, h = levels[i]!;
      if (h - y < 0.0001) continue;
      const [a, b] = row(y), [d, c] = row(h);
      if (y >= band) {
        panel(out, "shardSpandrel", a, b, c, d, plant ? 0.72 : 0.96);
      } else if (full) {
        const left = centre(y), upper = centre(h);
        const from = Math.ceil(Math.max((a[0] - left[0]) / along[0], (d[0] - upper[0]) / along[0]) / pitch);
        const to = Math.floor(Math.min((b[0] - left[0]) / along[0], (c[0] - upper[0]) / along[0]) / pitch);
        let p = a, q = d;
        for (let j = from; j <= Math.max(from, to + 1); j++) {
          const offset = scale(along, pitch * j);
          const r = j > to ? b : add(left, offset), t = j > to ? c : add(upper, offset);
          const x = (j - 0.5) * pitch;
          const pane = 0.036 * Math.sin(j * 4.17 + index + f * 0.24) + 0.018 * Math.sin(j * 7.3 + f * 2.9);
          const sky = Math.cos(j * 1.61 + index + 0.42 * Math.sin(f * 0.32)) + Math.sin(f * 0.54 + j * 0.85 + index);
          const glint = sky > 1.89 && !plant && !lobby;
          const value = glint ? 0.88 + 0.11 * y / OPEN : tone * (reflection(index, x, (base + top) / 2) + pane);
          panel(out, glint ? "shardMist" : material, p, r, t, q, Math.min(1, value));
          if (j <= to) {
            const post = add(r, scale(normal, 0.015)), rise = sub(t, r);
            if (lobby) out.block("shardRail", add(post, scale(along, -0.06)), scale(along, 0.12), rise, scale(normal, 0.22));
            else out.rib("shardRail", post, add(post, rise), 0.043, 0.044, normal);
          }
          p = r;
          q = t;
        }
      } else panel(out, material, a, b, c, d, Math.min(1, tone * reflection(index, 0, (y + h) / 2)));
    }
    if (!full) continue;
    const [a, b] = row(base), [d, c] = row(band);
    out.block("shardSpandrel", add(d, scale(UP, -0.045)), sub(c, d), scale(UP, 0.15), scale(normal, 0.068));
    out.pane("shardSteel", add(d, scale(normal, 0.077)), sub(c, d), scale(UP, 0.032), 0.96);
    if (plant || lobby) {
      for (let k = 1; k < (plant ? 9 : 3); k++) {
        const t = k / (plant ? 9 : 3);
        out.stick(plant ? "shardSpandrel" : "shardRail", mix(a, d, t), mix(b, c, t), 0.15, plant ? 0.075 : 0.13);
      }
    }
  }
}

// The glass recedes from the cut edges above the roof. The steel continues to the tips.
function blade(out: Builder, s: Sheet, full: boolean): void {
  const { row, along, normal, top } = s;
  const levels = [DECK, ...s.profile.map(([y]) => y).filter((y) => y > DECK)];
  if (top > ROOF) levels.push(ROOF);
  if (top > OPEN) levels.push(OPEN);
  for (let i = 0; DECK + i * 3.2 < top - 0.6; i++) {
    const y = DECK + i * 3.2;
    if (!full && y < OPEN) continue;
    const [a, b] = row(y);
    out.block("shardGrate", add(a, scale(normal, -0.3)), sub(b, a), scale(UP, full ? 0.19 : 0.34), scale(normal, 0.34));
    if (full) out.block("shardRail", add(a, scale(normal, 0.04)), sub(b, a), scale(UP, 0.075), scale(normal, 0.05));
    if (y >= OPEN && (i - 8) % 3 === 0 && y + 3.2 < top - 4) {
      const [d, c] = row(y + 3.2);
      const w = full ? 0.075 : 0.13;
      out.stick("shardSteel", mix(a, b, 0.26), mix(d, c, 0.74), w);
      out.stick("shardSteel", mix(a, b, 0.74), mix(d, c, 0.26), w);
    }
  }
  const stops = [...new Set(levels)].sort((a, b) => a - b);
  const reverse = s === E || s === H;
  const glazing = (y: number): [Vec3, Vec3] => {
    const [a, b] = row(y);
    const gap = top > OPEN ? Math.max(0, (y - ROOF) / (OPEN - ROOF)) * 0.38 : 0;
    return reverse ? [mix(a, b, gap), b] : [a, mix(b, a, gap)];
  };
  for (let i = 1; i < stops.length; i++) {
    const y = stops[i - 1]!, h = stops[i]!;
    if (h - y < 0.0001) continue;
    if (y < OPEN) {
      const [left, right] = glazing(y), [upperLeft, upperRight] = glazing(h);
      panel(out, s.glass, left, right, upperRight, upperLeft, s.shade);
      panel(out, "shardSky", right, left, upperLeft, upperRight, 0.82);
      if (!full) continue;
    }
    const [a, b] = row(y), [d, c] = row(h);
    const width = (b[0] - a[0]) / along[0], upper = (c[0] - d[0]) / along[0];
    const pitch = full ? 1.5 : 2.8;
    for (let u = pitch; u < width; u += pitch) {
      const offset = scale(along, reverse ? -u : u);
      const foot = add(reverse ? b : a, offset);
      const head = add(reverse ? c : d, offset);
      const span = scale(sub(head, foot), upper < u ? (width - u) / (width - upper) : 1);
      const w = full ? 0.105 : 0.19;
      out.block("shardRail", add(add(foot, scale(normal, -0.19)), scale(along, -w / 2)), scale(along, w), span, scale(normal, 0.25));
    }
  }
}

function spire(out: Builder, full: boolean): void {
  out.box("shardJoint", [-3.4, DECK, -4.4], [3.4, ROOF, 3.6]);
  const corners = (y: number): Vec3[] => {
    const r = 2.55 - (y - ROOF) * 0.045;
    return [[-r, y, r], [r, y, r], [r, y, -r], [-r, y, -r]];
  };
  let lower = corners(ROOF);
  for (const y of full ? [256.8, 263.2, OPEN, 276, 282.4] : [OPEN, 282.4]) {
    const upper = corners(y);
    for (let k = 0; k < 4; k++) {
      const a = lower[k]!, b = lower[(k + 1) % 4]!, c = upper[(k + 1) % 4]!, d = upper[k]!;
      out.stick("shardSteel", a, d, 0.23, 0.25);
      out.stick("shardSteel", d, c, 0.19, 0.24);
      out.stick("shardSteel", a, c, 0.115, 0.14);
      if (full) out.stick("shardSteel", b, d, 0.115, 0.14);
    }
    if (full) for (const s of [B, E, G, H]) {
      const [a, b] = s.row(y);
      const p = mix(a, b, 0.5);
      const corner = upper.reduce((best, q) => q[0] * p[0] + q[2] * p[2] > best[0] * p[0] + best[2] * p[2] ? q : best);
      out.stick("shardSteel", corner, p, 0.13, 0.18);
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
        out.pane("shardBlue", add(q, [0, -3.03, 0]), bay, [0, 2.81, 0], 0.96 * reflection(i, j * 1.5, y));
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
    frame(out, s, full);
    if (s.top > DECK) blade(out, s, full);
  });
  joints(out, full);
  spire(out, full);
  if (full) entrance(out);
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
  heightSource: { en: "English Wikipedia: 309.6 m (architectural height)", ja: "ウィキペディア英語版：建築上の高さ309.6m" },
  at: { lon: -0.0865, lat: 51.5045 },
  turn: 329,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Acabashi (CC BY-SA 4.0) and Michaelmas1957 (CC BY-SA 3.0), Wikimedia Commons; plan measured on OpenStreetMap (© OpenStreetMap contributors); sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのAcabashi（CC BY-SA 4.0）とMichaelmas1957（CC BY-SA 3.0）の写真をなぞり、建物を上から見た形をOpenStreetMap（© OpenStreetMap contributors）で測りました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "The eight glass faces follow the mapped footprint, with the taper, narrow gaps and exposed steel at the tips traced from photographs.",
      ja: "地図で測った建物の形に合わせて8面のガラスを立て、上に行くほど細くなる形や面のすき間、先端の鉄骨を写真から写し取りました。",
    },
  },
  tags: ["skyscraper", "glass", "london", "united-kingdom"],
  status: "real",
  setting: { surroundings: "city", light: "crown", lamp: "#f0f4ff", from: 262 },
  build,
};
