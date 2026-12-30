// Merdeka 118: a shaft of blue glass cut into long triangles and diamonds. Its plan is a square whose corners are cut back deeply and barely by turns
// from one zone to the next, so the faces lean across each other; above the roof a faceted spire. Traced from photographs and scaled to the published
// heights (NOTICE.md).
import { Builder, type Mesh } from "../mesh.ts";
import { curtainWall, striped } from "../parts/facade.ts";
import type { Detail, Landmark } from "../types.ts";
import { add, cross, dot, hash, mix, scale, sub, unit, type Vec3 } from "../vec.ts";

/** The levels where the facets meet, and half the width of the square there: it stands a little proud at every other one. */
const LEVELS = [
  [0, 31],
  [84, 28.6],
  [168, 29.8],
  [252, 27],
  [335, 28.8],
  [420, 26.2],
  [486, 26],
] as const;
/** How far back a corner is cut where it is cut deeply, and where it is barely cut. */
const [DEEP, SHALLOW] = [13, 0.5];
/** The front is not met square: the tower stands turned, showing two faces and the corner between. */
const TURN = 0.42;
/** The levels of the rows of slots, where the plant is. */
const SLOTS = [168, 335, 486];
const ROOF = 502.8;
const TIP = 680.5;

const spun = (x: number, y: number, z: number): Vec3 => [x * Math.cos(TURN) + z * Math.sin(TURN), y, z * Math.cos(TURN) - x * Math.sin(TURN)];

/** The corners, going round so that walls face out: front right, back right, back left, front left. */
const CORNERS = [
  [1, 1],
  [1, -1],
  [-1, -1],
  [-1, 1],
] as const;

/** The two points where corner `k` is cut, at a level: the one on the face before it, going round, and the one on the face after. */
function cut(k: number, y: number, half: number, deep: number): [Vec3, Vec3] {
  const [sx, sz] = CORNERS[k]!;
  const [px, pz] = CORNERS[(k + 3) % 4]!;
  const [nx, nz] = CORNERS[(k + 1) % 4]!;
  const toward = (ox: number, oz: number): Vec3 => spun(sx * half + Math.sign(ox - sx) * deep, y, sz * half + Math.sign(oz - sz) * deep);
  return [toward(px, pz), toward(nx, nz)];
}

/** The eight points of the plan at a level, a pair to each corner. */
const planAt = (j: number): [Vec3, Vec3][] => CORNERS.map((_, k) => cut(k, LEVELS[j]![0], LEVELS[j]![1], (j + k) % 2 === 0 ? DEEP : SHALLOW));

/** A facet of the glass, from its bottom edge to its top edge: panes, a line at every floor and, close to, the upright joints. */
function facet(out: Builder, a0: Vec3, b0: Vec3, a1: Vec3, b1: Vec3, seed: number, detail: Detail, tone: number): void {
  const full = detail === "full";
  const rows = full ? Math.max(1, Math.round((a1[1] - a0[1]) / 4.5)) : 1;
  const wide = Math.max(Math.hypot(b0[0] - a0[0], b0[2] - a0[2]), Math.hypot(b1[0] - a1[0], b1[2] - a1[2]));
  const cols = full ? Math.max(1, Math.round(wide / 3)) : 1;
  const at = (t: number, u: number): Vec3 => mix(mix(a0, a1, t), mix(b0, b1, t), u);
  const faceOut = unit(cross(sub(b0, a0), sub(a1, a0)));
  if (!full) {
    // far off, each facet takes its own depth of blue, crossed by broad floor lines
    striped(out, [a0, b0, b1, a1], { glass: "farNavy", line: "farNavyLine", share: 0.3 }, Math.max(1, Math.round((a1[1] - a0[1]) / 21)), 0, tone * (0.86 + 0.26 * hash(seed, 0, 0)));
    return;
  }
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const [t0, t1, u0, u1] = [r / rows, (r + 1) / rows, c / cols, (c + 1) / cols];
      out.quad("glassDeep", at(t0, u0), at(t0, u1), at(t1, u1), at(t1, u0), tone * (0.97 + 0.06 * hash(seed, r, c)));
    }
  const lift = scale(faceOut, 0.08);
  for (let r = 1; r < rows; r++) {
    const [left, right] = [add(at(r / rows, 0), lift), add(at(r / rows, 1), lift)];
    out.pane("frame", left, sub(right, left), [0, 0.22, 0]);
  }
  for (let c = 1; c < cols; c++) out.rib("frame", at(0, c / cols), at(1, c / cols), 0.1, 0.08, faceOut);
}

/** The glass, and far off the flat blue that stands for it. */
const glassOf = (detail: Detail): "glassDeep" | "farNavy" => (detail === "full" ? "glassDeep" : "farNavy");

/** A seam along the edge of a facet, standing out of it: the fine lines that draw the diamonds. Those along the edges of the corners carry the lamps. */
function seam(out: Builder, a: Vec3, b: Vec3, detail: Detail, width = 0.34, material: "louvre" | "lamps" = "louvre"): void {
  const way = unit([(a[0] + b[0]) / 2, 0, (a[2] + b[2]) / 2]);
  // a seam that starts on the ground starts a little above it, so that its slanting end does not go under
  // the lamps show from far off, so the light model keeps them, broader
  if (detail === "full" || material === "lamps") out.rib(material, a[1] ? a : mix(a, b, 0.01), b, detail === "full" ? width : 2 * width, 0.2, way);
}

function shaft(out: Builder, detail: Detail): void {
  for (let j = 0; j + 1 < LEVELS.length; j++) {
    const [low, high] = [planAt(j), planAt(j + 1)];
    for (let k = 0; k < 4; k++) {
      const next = (k + 1) % 4;
      // the face after this corner, then the corner itself
      facet(out, low[k]![1], low[next]![0], high[k]![1], high[next]![0], 500 + j * 9 + k, detail, k % 2 ? 0.88 : 0.96);
      facet(out, low[k]![0], low[k]![1], high[k]![0], high[k]![1], 560 + j * 9 + k, detail, 1.04);
      seam(out, low[k]![0], high[k]![0], detail, 0.55, "lamps");
      seam(out, low[k]![1], high[k]![1], detail, 0.55, "lamps");
      // and the long diagonal that crosses the face
      if ((j + k) % 2) seam(out, low[k]![1], high[next]![0], detail, 0.24);
      else seam(out, low[next]![0], high[k]![1], detail, 0.24);
    }
  }
  // the rows of slots where the plant is, a face at a time
  for (const y of SLOTS) {
    const j = LEVELS.findIndex((level) => level[0] === y);
    const here = planAt(j);
    for (let k = 0; k < 4; k++) {
      const [a, b] = [here[k]![1], here[(k + 1) % 4]![0]];
      const out3 = unit(cross(sub(b, a), [0, 1, 0]));
      const n = detail === "full" ? Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 2.4) : 1;
      for (let i = 0; i < n; i++) {
        const p = add(add(mix(a, b, (i + 0.2) / n), scale(out3, 0.45)), [0, -3.6, 0]);
        out.pane("anodized", p, scale(sub(b, a), (n > 1 ? 0.5 : 0.6) / n), [0, 3.4, 0]);
      }
    }
  }
}

/** Above the last zone: the glass box of the crown, the blade at one corner, the roof and the window that juts out under it. */
function crown(out: Builder, detail: Detail): void {
  const full = detail === "full";
  const base = planAt(LEVELS.length - 1);
  // the head of the box: a square smaller than the shaft, set towards the back and the left, its roof falling a little
  const head: Vec3[] = [spun(18.5, ROOF + 18, 20), spun(18.5, ROOF + 12, -23), spun(-23, ROOF + 16, -23), spun(-23, ROOF + 24, 20)];
  for (let k = 0; k < 4; k++) {
    const next = (k + 1) % 4;
    const foot = [base[k]![1], base[next]![0]] as const;
    facet(out, foot[0], foot[1], head[k]!, head[next]!, 640 + k, detail, k % 2 ? 0.9 : 0.98);
    // the corner closes to a point under the box
    out.tri(glassOf(detail), base[k]![0], base[k]![1], head[k]!, 0.86);
    seam(out, base[k]![1], head[k]!, detail, 0.55, "lamps");
    seam(out, base[k]![0], head[k]!, detail, 0.55, "lamps");
    out.stick("cladding", head[k]!, head[next]!, full ? 0.6 : 1.2);
  }
  out.quad("roof", head[0]!, head[1]!, head[2]!, head[3]!);
  // the blade: a corner of the glass carried on past the roof to a point
  const point = spun(26.5, ROOF + 30, 23.5);
  const [low, high] = [base[0]![0], base[0]![1]];
  for (const [a, b] of [
    [low, high],
    [high, head[0]!],
    [head[0]!, low],
  ] as const)
    out.tri(glassOf(detail), a, b, point, 0.74);
  for (const from of [low, high, head[0]!]) seam(out, from, point, detail, 0.55, "lamps");
  // the observation window that juts from the front face
  const [a, b] = [base[3]![1], base[0]![0]];
  const faceOut = unit(cross(sub(b, a), [0, 1, 0]));
  const middle = add(mix(a, b, 0.78), [0, 8, 0]);
  const along = unit(sub(b, a));
  const corner = (u: number, v: number, w: number): Vec3 => add(add(add(middle, scale(along, u)), [0, v, 0]), scale(faceOut, w));
  out.pane(glassOf(detail), corner(-3, 0, 3), scale(along, 6), [0, 4.5, 0]);
  for (const side of [-1, 1]) {
    const q = [corner(side * 3, 0, -2), corner(side * 3, 0, 3), corner(side * 3, 4.5, 3), corner(side * 3, 4.5, -2)] as const;
    if (side > 0) out.quad(glassOf(detail), q[1], q[0], q[3], q[2]);
    else out.quad(glassOf(detail), q[0], q[1], q[2], q[3]);
  }
  for (const v of [0, 4.5]) out.stick("stainless", corner(-3, v, 3), corner(3, v, 3), 0.3);
}

/** The spire: four-sided stages, each turned an eighth on the one below, so that its sides are all triangles, swelling and narrowing as it climbs. */
function spire(out: Builder, detail: Detail): void {
  const [x, z] = [spun(6, 0, -10)[0], spun(6, 0, -10)[2]];
  const stages = [
    [ROOF + 8, 6.4],
    [528, 4.2],
    [548, 5.6],
    [570, 3.4],
    [598, 4.1],
    [622, 2.2],
    [650, 1.7],
    [TIP - 1, 1.3],
  ] as const;
  const ringAt = (i: number): Vec3[] =>
    [0, 1, 2, 3].map((k): Vec3 => {
      const a = TURN + (k * Math.PI) / 2 + (i % 2) * (Math.PI / 4);
      return [x + stages[i]![1] * Math.sin(a), stages[i]![0], z + stages[i]![1] * Math.cos(a)];
    });
  const side = (a: Vec3, b: Vec3, c: Vec3, shade: number): void => {
    // wound so that it faces away from the axis
    const n = cross(sub(b, a), sub(c, a));
    const from: Vec3 = [(a[0] + b[0] + c[0]) / 3 - x, 0, (a[2] + b[2] + c[2]) / 3 - z];
    const glass = detail === "full" ? "glassSpire" : "spireFar";
    if (dot(n, from) >= 0) out.tri(glass, a, b, c, shade);
    else out.tri(glass, a, c, b, shade);
  };
  for (let i = 0; i + 1 < stages.length; i++) {
    const [low, high] = [ringAt(i), ringAt(i + 1)];
    for (let k = 0; k < 4; k++) {
      const next = (k + 1) % 4;
      // the upper ring stands an eighth on or back from the lower one
      const over = i % 2 ? high[(k + 1) % 4]! : high[k]!;
      const before = i % 2 ? high[k]! : high[(k + 3) % 4]!;
      side(low[k]!, low[next]!, over, 0.5 + 0.12 * (k % 2));
      side(low[k]!, over, before, 0.62);
      if (detail === "full") out.stick("frame", low[k]!, over, 0.18);
    }
  }
  out.turned("stainless", [[1.5, TIP - 1], [1.3, TIP]], x, z, 4);
}

/** At its foot, the sloped glass roof over the way in. */
function foot(out: Builder, detail: Detail): void {
  const peak = spun(0, 26, 46);
  const ring: Vec3[] = [spun(-29, 9, 29), spun(-20, 7, 62), spun(20, 7, 62), spun(29, 9, 29)];
  for (let i = 0; i < 3; i++) out.tri(glassOf(detail), ring[i]!, ring[i + 1]!, peak, 0.6 + 0.1 * (i % 2));
  out.tri(glassOf(detail), ring[3]!, ring[0]!, peak, 0.5);
  for (const p of ring) {
    out.stick("white", p, peak, detail === "full" ? 0.6 : 1.2);
    out.stick("cladding", [p[0], 0, p[2]], p, 0.9);
  }
  for (let i = 0; i < 4; i++) out.stick("white", ring[i]!, ring[(i + 1) % 4]!, 0.7);
  curtainWall(out, {
    plan: [spun(-22, 0, 31), spun(-16, 0, 55), spun(16, 0, 55), spun(22, 0, 31)].map((p) => [p[0], p[2]] as const),
    from: 0,
    to: 7,
    floor: 7,
    bay: 3,
    glass: glassOf(detail),
    mullion: { material: "aluminium", width: 0.16, depth: 0.2 },
    seed: 660,
    detail,
  });
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  shaft(out, detail);
  crown(out, detail);
  spire(out, detail);
  foot(out, detail);
  return out.done();
}

export const merdeka118: Landmark = {
  id: "merdeka-118",
  name: { en: "Merdeka 118", ja: "ムルデカ118" },
  place: { en: "Kuala Lumpur, Malaysia", ja: "マレーシア・クアラルンプール" },
  year: 2023,
  height: TIP,
  heights: { architectural: 678.9, floor: ROOF },
  heightSource: { en: "CTBUH, the council that keeps tall-building records: 680.5 m to the tip, architectural height 678.9 m, highest floor 502.8 m", ja: "高層ビル・都市居住協議会（CTBUH）：先端まで680.5m、建築上の高さ678.9m、最上階502.8m" },
  at: { lon: 101.7006, lat: 3.1417 },
  turn: 282,
  shape: {
    licence: { en: "Made for this package (MIT), traced from photographs", ja: "写真をなぞって、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Ahmad Ali Karim (CC0) and Subhrajyoti07 (CC BY-SA 4.0), Wikimedia Commons; no image is included",
      ja: "Ahmad Ali Karim（CC0）とSubhrajyoti07（CC BY-SA 4.0）の写真（ウィキメディア・コモンズ）をなぞって作成。画像は含まれません",
    },
    basedOn: { en: "The facets, zone levels, crown and spire from photographs, scaled to the published heights", ja: "切子状の面、区画の高さ、最上部、尖塔は写真から取り、公表されている高さに合わせています" },
  },
  tags: ["skyscraper", "glass", "asia"],
  status: "real",
  setting: { surroundings: "city", light: "offices", lamp: "#dfe8ff" },
  build,
};
