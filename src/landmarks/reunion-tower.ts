import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";
import { add, cross, dot, scale, sub, unit } from "../vec.ts";

const concrete = "reunionTowerConcrete";
const glass = "reunionTowerGlass";
const sky = "reunionTowerSky";
const frame = "reunionTowerFrame";
const soffit = "reunionTowerSoffit";
const fascia = "reunionTowerFascia";
const steel = "reunionTowerSteel";
const plate = "reunionTowerPlate";
const lamp = "reunionTowerLamp";
const roof = "reunionTowerRoof";
const tau = 2 * Math.PI;
const up: Vec3 = [0, 1, 0];
const height = 171;
const radius = 17.96;
const centre: Vec3 = [0, height - radius - 0.18, 0];
const core = 4.05;
const lift = 2.26;
const reach = 8.65;
const angles = [56, 176, 296].map(a => a * tau / 360);

function polar(a: number, r: number, y = 0): Vec3 {
  return [Math.sin(a) * r, y, Math.cos(a) * r];
}

const shafts = [
  { foot: [0, 0, 0] as Vec3, r: core, angle: 0 },
  ...angles.map(angle => ({ foot: polar(angle, reach), r: lift, angle })),
];

function bridges(out: Builder, a: number, full: boolean): void {
  const forward = polar(a, 1);
  const across = polar(a + tau / 4, 1);
  const at = (x: number, y: number, z: number): Vec3 => add(polar(a, z, y), scale(across, x));
  const start = 3.75;
  const end = 6.85;
  const slab = (y: number, h: number, w: number, shade: number): void => {
    out.block(concrete, at(-w / 2, y, start), scale(across, w), [0, h, 0], scale(forward, end - start), shade);
  };
  for (const [bottom, top] of [[0, 34], [48.5, 73], [87.5, 112]] as const) {
    slab(bottom, top - bottom, 1.8, 0.78);
    if (!full) continue;
    for (const sign of [-1, 1]) {
      for (let i = Math.floor(bottom / 3.05); i * 3.05 < top; i++) {
        const y = Math.max(bottom, i * 3.05);
        const h = Math.min(top, i * 3.05 + 1.03) - y;
        if (h > 0) out.pane(concrete, at(sign * 0.905, y, sign > 0 ? end : start), scale(forward, sign * (start - end)), [0, h, 0], 0.87);
      }
      out.stick(soffit, at(sign * 0.86, bottom + 0.06, start), at(sign * 0.86, bottom + 0.06, end), 0.095, 0.12);
    }
  }
  for (const y of [41, 80.25, 119.3, 128.6]) {
    slab(y - 0.36, 0.36, 1.65, 0.93);
    if (!full) continue;
    for (const sign of [-1, 1]) {
      const rail = (z: number, h: number): Vec3 => at(sign * 0.8, y + h, z);
      out.stick(frame, rail(start, -0.35), rail(end, -0.35), 0.08, 0.075);
      for (const h of [0.12, 1.1]) out.stick(steel, rail(start, h), rail(end, h), 0.055);
      for (let i = 0; i <= 14; i++) {
        const z = 4.02 + i * 0.174;
        out.stick(steel, rail(z, 0), rail(z, 1.1), i % 7 === 0 ? 0.055 : 0.029);
      }
    }
  }
}

function columns(out: Builder, full: boolean): void {
  for (const a of angles) bridges(out, a, full);
  for (const { foot, angle, r } of shafts) {
    const outer = r === lift;
    const n = full ? (outer ? 36 : 48) : 12;
    const cut = outer ? Math.asin(0.99 / r) : 0;
    const head = outer ? 136.55 : 142.5;
    const row = (y: number): Vec3[] => Array.from({ length: outer ? n + 1 : n }, (_, i) =>
      add(foot, polar(angle + cut + (tau - 2 * cut) * i / n, r, y)));
    const pour = (lo: number, hi: number, shade: number): void => {
      out.skin(concrete, [row(lo), row(hi)], {
        closed: !outer,
        shade: (_, j) => shade * (full ? 0.993 + 0.007 * Math.cos(j * 4 + angle) : 1),
      });
    };
    if (full) {
      for (let i = 0; i * 3.05 < head; i++) {
        const lo = i * 3.05;
        const seam = Math.min(head, lo + 1.03 + 0.045 * Math.sin(7 * i));
        const hi = Math.min(head, (i + 1) * 3.05);
        const shade = (0.98 + 0.018 * Math.sin(i * 2.7 + angle)) * (lo > 135 ? 0.79 : 1);
        pour(lo, seam, shade);
        if (seam < hi) pour(seam, hi, 0.884 * shade);
      }
    } else pour(0, head, 0.94);
    if (outer) {
      const depth = Math.cos(cut) * r;
      const side = polar(angle + tau / 4, 1);
      const face = polar(angle, 1);
      const at = (x: number, y: number, d: number): Vec3 => add(polar(angle, reach + depth + d, y), scale(side, x));
      out.pane(frame, at(-0.99, 0, 0), scale(side, 1.98), [0, head, 0]);
      const panels = full ? 90 : 1;
      for (let i = 0; i < panels; i++) {
        const h = head / panels;
        out.pane(sky, at(-0.93, i * h, 0.022), scale(side, 1.86), [0, h, 0], full ? 0.76 + 0.18 * i / panels + 0.04 * Math.cos(i * 0.65) : 0.8);
        if (full) out.rib(frame, at(-0.95, i * h + 0.022, 0.015), at(0.95, i * h + 0.022, 0.015), 0.04, 0.035, face);
      }
      if (full) {
        for (const x of [-0.965, 0.965]) {
          out.stick(frame, at(x, 0, 0), at(x, head, 0), 0.095, 0.16, face);
          out.rib(steel, at(x, 0, 0.07), at(x, head, 0.07), 0.045, 0.03, face);
        }
        out.stick(frame, at(-0.99, head - 0.08, 0), at(0.99, head - 0.08, 0), 0.18, 0.16);
      }
      out.turned(concrete, [[0, head], [r, head], [r, 142.5]], foot[0], foot[2], n, () => 0.79);
    }
    if (!full) continue;
    out.turned(concrete, [[r, 141.91], [r + 0.17, 142.15], [r + 0.17, 142.47]], foot[0], foot[2], n, () => 0.73);
    // The frame wraps around the four shafts where they pierce the ball.
    const collar = (i: number, offset: number): Vec3 => {
      const [x, , z] = add(foot, polar(tau * i / n, r + offset));
      return [x, centre[1] - Math.sqrt(radius * radius - x * x - z * z), z];
    };
    for (let i = 0; i < n; i++) {
      out.stick(frame, collar(i, 0.125), collar(i + 1, 0.125), 0.105, 0.13);
      if (i % 4 === 0) out.stick(frame, collar(i, -0.04), collar(i, 0.21), 0.24, 0.2);
    }
  }
}

function decks(out: Builder, full: boolean): void {
  const n = full ? 72 : 20;
  const turn = (m: MaterialName, profile: [number, number][], shade = 1): void => {
    out.turned(m, profile, 0, 0, n, () => shade);
  };
  turn(soffit, [[0, 142.4], [14.03, 142.4], [14.03, 143.36]], 0.81);
  turn(fascia, [[14.03, 143.36], [14.68, 143.36], [14.68, 144.33], [12.3, 144.33]]);
  turn(frame, [[full ? 12.3 : 14.1, 144.33], [full ? 12.3 : 14.1, 146.72]], 0.62);
  turn(soffit, [[12.3, 146.72], [15.9, 146.72], [15.9, 147.52]], 0.72);
  turn(fascia, [[15.9, 157.28], [15.9, 158.43], [15.68, 158.55]]);
  turn(roof, [[15.68, 158.55], [0, 158.55]]);
  turn(concrete, [[8.42, 158.54], [8.42, 165.03], [8.55, 165.03], [8.55, 165.28], [0, 165.28]]);
  if (!full) {
    turn(glass, [[15.9, 147.52], [15.9, 157.28]]);
    return;
  }
  turn(frame, [[15.9, 147.36], [15.98, 147.36], [15.98, 147.52], [15.9, 147.52]]);
  turn(steel, [[15.9, 157.25], [15.99, 157.25], [15.99, 157.4], [15.9, 157.4]]);
  turn(frame, [[15.9, 158.14], [15.96, 158.14], [15.96, 158.23], [15.9, 158.23]]);
  turn(fascia, [[13.99, 142.52], [14.12, 142.52], [14.12, 142.74], [14.03, 142.74]]);
  turn(frame, [[14.68, 144.22], [14.76, 144.22], [14.76, 144.34], [14.61, 144.34]]);
  turn(roof, [[8.39, 165.29], [0, 165.29]]);
  const levels = [147.52, 149.81, 152.59, 154.83, 157.28];
  for (let i = 0; i < n; i++) {
    const a = tau * i / n;
    const b = tau * (i + 1) / n;
    const normal = polar((a + b) / 2, 1);
    const span = sub(polar(b, 15.9), polar(a, 15.9));
    const glint = Math.cos(3 * a - 0.8) + 0.54 * Math.cos(7 * a + 1.5);
    for (let j = 0; j < levels.length - 1; j++) {
      const y = levels[j]!;
      const shade = 0.83 + 0.075 * glint + 0.04 * j + 0.035 * Math.sin(i * 13.8);
      out.pane(glint > 1.13 ? sky : glass, polar(a, 15.9, y), span, [0, levels[j + 1]! - y, 0], shade);
      if (j > 0) out.rib(steel, polar(a, 15.9, y), polar(b, 15.9, y), 0.046, 0.045, normal);
    }
    out.stick(frame, polar(a, 15.9, 147.5), polar(a, 15.9, 157.3), 0.105, 0.11, polar(a, 1));
    out.rib(plate, polar(a, 15.95, 147.5), polar(a, 15.95, 157.3), 0.063, 0.048, polar(a, 1));
    out.rib(steel, polar(a, 15.9, 157.4), polar(a, 15.9, 158.38), 0.035, 0.035, polar(a, 1));
    // The open walk sits back under the overhanging glass drum.
    out.stick(frame, polar(a, 14.59, 144.3), polar(a, 14.59, 146.73), 0.058);
    out.stick(steel, polar(a, 14.59, 145.46), polar(b, 14.59, 145.46), 0.058);
    out.stick(steel, polar(a, 14.59, 144.4), polar(b, 14.59, 144.4), 0.045);
    for (const t of [a, (a + b) / 2]) {
      out.rib(steel, polar(t, 14.68, 143.38), polar(t, 14.68, 144.24), 0.038, 0.036, polar(t, 1));
      out.rib(steel, polar(t, 14.03, 142.73), polar(t, 14.03, 143.36), 0.044, 0.06, polar(t, 1));
    }
    out.rib(soffit, polar(a, 6.2, 142.4), polar(a, 14, 142.4), 0.032, 0.022, [0, -1, 0]);
    out.rib(steel, polar(a, 8.4, 158.55), polar(a, 15.6, 158.55), 0.045, 0.035, up);
    out.rib(fascia, polar(a, 8.42, 158.56), polar(a, 8.42, 165.03), 0.046, 0.04, polar(a, 1));
    for (const y of [165.81, 166.29]) out.stick(steel, polar(a, 7.95, y), polar(b, 7.95, y), 0.045);
    if (i % 2 === 0) out.stick(steel, polar(a, 7.95, 165.28), polar(a, 7.95, 166.3), 0.05);
    if (i % 6 === 0) {
      const side = polar(a + tau / 4, 1);
      const vent = (x: number, y: number): Vec3 => add(polar(a, 8.443, y), scale(side, x));
      out.pane(frame, vent(-0.6, 159.05), scale(side, 1.2), [0, 0.92, 0]);
      for (let j = 0; j < 7; j++) {
        const y = 159.11 + j * 0.13;
        out.rib(fascia, vent(-0.6, y), vent(0.6, y), 0.059, 0.085, polar(a, 1));
      }
    }
  }
  for (const a of angles) {
    const [x, , z] = polar(a, reach);
    out.turned(concrete, [[2.32, 158.5], [2.32, 164.91], [2.39, 164.91], [2.39, 165.16], [0, 165.16]], x, z, 32);
    out.turned(roof, [[2.24, 165.17], [0, 165.17]], x, z, 32);
    const side = polar(a + tau / 4, 1);
    const radial = polar(a, 1);
    out.block(fascia, add(polar(a, 2.3, 165.28), scale(side, -1.1)), scale(side, 2.2), [0, 0.74, 0], scale(radial, 2.7));
    for (let i = 0; i < 9; i++) {
      const p = polar(a, 2.5 + 0.28 * i, 166.02);
      out.rib(frame, add(p, scale(side, -0.98)), add(p, scale(side, 0.98)), 0.14, 0.04, up);
    }
  }
}

function joint(out: Builder, p: Vec3, full: boolean): void {
  const normal = unit(sub(p, centre));
  const x = unit(cross(Math.abs(normal[1]) > 0.95 ? [1, 0, 0] : up, normal));
  const y = cross(normal, x);
  const face = add(p, scale(normal, 0.18));
  const sides = full ? 12 : 4;
  const rim = (i: number, r: number, h: number): Vec3 => {
    const a = tau * i / sides;
    return add(add(p, scale(normal, h)), add(scale(x, r * Math.cos(a)), scale(y, r * Math.sin(a))));
  };
  for (let i = 0; i < sides; i++) {
    if (!full) {
      out.tri(lamp, rim(i, 0.46, 0), rim(i + 1, 0.46, 0), face);
      continue;
    }
    const a = rim(i, 0.318, 0.097);
    const b = rim(i + 1, 0.318, 0.097);
    const c = rim(i, 0.318, -0.086);
    const d = rim(i + 1, 0.318, -0.086);
    out.quad(steel, c, d, b, a);
    out.tri(frame, d, c, add(p, scale(normal, -0.086)));
    out.quad(plate, a, b, rim(i + 1, 0.105, 0.097), rim(i, 0.105, 0.097));
    out.quad(frame, rim(i, 0.105, 0.097), rim(i + 1, 0.105, 0.097), rim(i + 1, 0.08, 0.139), rim(i, 0.08, 0.139));
    out.tri(lamp, rim(i, 0.08, 0.139), rim(i + 1, 0.08, 0.139), face);
    if (i % 2 === 0) out.pane(frame, add(rim(i, 0.228, 0.1), scale(add(x, y), -0.018)), scale(x, 0.036), scale(y, 0.036));
  }
}

function member(out: Builder, start: Vec3, end: Vec3, full: boolean, offset: number): void {
  let a = start;
  let b = end;
  if (Math.min(a[1], b[1]) < 140) {
    for (const { foot, r } of shafts) {
      const delta = sub(b, a);
      const x = a[0] - foot[0];
      const z = a[2] - foot[2];
      const length = delta[0] ** 2 + delta[2] ** 2;
      const along = x * delta[0] + z * delta[2];
      const square = along ** 2 - length * (x * x + z * z - (r + offset) ** 2);
      if (square <= 0 || length < 1e-9) continue;
      const lo = (-along - Math.sqrt(square)) / length;
      const hi = (-along + Math.sqrt(square)) / length;
      if (hi <= 0 || lo >= 1) continue;
      if (lo <= 0 && hi >= 1) return;
      if (lo > 0 && hi < 1) {
        out.stick(steel, a, add(a, scale(delta, lo)), 0.103);
      }
      if (hi < 1) a = add(a, scale(delta, hi));
      else b = add(a, scale(delta, lo));
    }
  }
  if (full) {
    out.stick(steel, a, b, 0.103, 0.103, sub(a, centre));
  } else {
    const w = scale(unit(cross(sub(b, a), sub(a, centre))), 0.17);
    out.quad(steel, sub(a, w), add(a, w), add(b, w), sub(b, w));
    out.quad(steel, sub(b, w), add(b, w), add(a, w), sub(a, w));
  }
}

function globe(out: Builder, full: boolean): void {
  // Five struts meet at each pole and at the ten corners of the two staggered rings.
  const corners: Vec3[] = [up, [0, -1, 0]];
  for (let i = 0; i < 10; i++) corners.push(unit(polar(i * tau / 10, 2, i % 2 === 0 ? 1 : -1)));
  const adjacent = (a: Vec3, b: Vec3): boolean => Math.abs(dot(a, b) - 1 / Math.sqrt(5)) < 1e-6;
  const nodes = new Map<string, Vec3>();
  const edges = new Set<string>();
  const n = full ? 3 : 2;
  // Without collars the struts seat inside the concrete, past the flat lift windows.
  const offset = full ? 0.12 : -0.26;
  for (const a of corners) {
    for (const b of corners) {
      if (!adjacent(a, b)) continue;
      const [c, d] = corners.filter(v => adjacent(a, v) && adjacent(b, v));
      const g = scale(add(add(a, b), c!), 1 / 3);
      const h = scale(add(add(a, b), d!), 1 / 3);
      // Fold the triangular grid across the shared edge before projecting it onto the sphere.
      const node = (i: number, j: number): string => {
        const fold = Math.min(i, j);
        const base = add(scale(a, n - i - j + fold), scale(b, fold));
        const v = unit(add(base, add(scale(g, i - fold), scale(h, j - fold))));
        const key = v.map(k => Math.round(k * 1e6)).join(",");
        if (!nodes.has(key)) nodes.set(key, add(centre, scale(v, radius)));
        return key;
      };
      const link = (u: string, v: string): void => {
        const id = u < v ? u + "/" + v : v + "/" + u;
        if (edges.has(id)) return;
        edges.add(id);
        member(out, nodes.get(u)!, nodes.get(v)!, full, offset);
      };
      for (let i = 0; i < n; i++) {
        for (let j = 0; i + j < n; j++) {
          const u = node(i, j);
          const v = node(i + 1, j);
          const w = node(i, j + 1);
          link(u, v);
          link(v, w);
          link(w, u);
        }
      }
    }
  }
  for (const p of nodes.values()) {
    if (p[1] < 140 && shafts.some(({ foot, r }) => Math.hypot(p[0] - foot[0], p[2] - foot[2]) < r + offset)) continue;
    joint(out, p, full);
    if (!full) continue;
    const a = Math.atan2(p[0], p[2]);
    if (Math.abs(p[1] - 158.3) < 0.85) out.stick(frame, polar(a, 15.7, 158.28), p, 0.095);
    if (Math.abs(p[1] - 144) < 0.85) out.stick(steel, polar(a, 14.61, 143.96), p, 0.095);
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  columns(out, full);
  decks(out, full);
  globe(out, full);
  return out.done();
}

export const reunionTower: Landmark = {
  id: "reunion-tower",
  name: { en: "Reunion Tower", ja: "リユニオン・タワー" },
  place: { en: "Dallas, United States", ja: "アメリカ・ダラス" },
  year: 1978,
  height,
  heights: { architectural: height },
  heightSource: { en: "English Wikipedia: 171 m", ja: "ウィキペディア英語版：171m" },
  at: { lon: -96.8089, lat: 32.7753 },
  turn: 237,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Kevin D. Hartnell (CC BY-SA 3.0), Batrak (CC BY-SA 2.0), texas_mustang (CC BY 2.0), Bis032 (CC BY-SA 3.0), Loadmaster (David R. Tribble) (CC BY-SA 3.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのKevin D. Hartnell（CC BY-SA 3.0）、Batrak（CC BY-SA 2.0）、texas_mustang（CC BY 2.0）、Bis032（CC BY-SA 3.0）、Loadmaster (David R. Tribble)（CC BY-SA 3.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "The photographs show four round shafts, the walkways between them and the triangles and lights around the glass decks.",
      ja: "写真を見ながら、丸い4本の柱とその間の通路、ガラス張りの展望台を囲む三角形の枠と明かりをなぞりました。",
    },
  },
  tags: ["observation", "tower", "dallas", "usa"],
  status: "real",
  setting: { surroundings: "city", light: "lattice", lamp: "#ffedc3" },
  build,
};
