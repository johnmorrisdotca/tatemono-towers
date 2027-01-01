import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

const stone = "neuschwansteinLimestone";
const trim = "neuschwansteinCarving";
const sand = "neuschwansteinSandstone";
const joint = "neuschwansteinJoint";
const rock = "neuschwansteinBasalt";
const paving = "neuschwansteinPaving";
const brick = "neuschwansteinBrick";
const slate = "neuschwansteinSlate";
const lead = "neuschwansteinLead";
const iron = "neuschwansteinIron";
const glass = "neuschwansteinGlass";
const oak = "neuschwansteinOak";
const gold = "neuschwansteinGold";
const turf = "neuschwansteinTurf";
const pi = Math.PI;
const sides = [-1, 1];
type Face = (x: number, y: number, z: number) => Vec3;
type Pair = readonly [number, number];

function at(p: Face, x: number, z: number, angle = 0): Face {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return (u, y, v) => p(x + c * u + s * v, y, z + c * v - s * u);
}

function radial(p: Face, angle: number, r: number): Face {
  return at(p, r * Math.sin(angle), r * Math.cos(angle), angle);
}

function span(a: Vec3, b: Vec3): Vec3 {
  return [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
}

function build(detail: Detail): Mesh {
  const full = detail === "full";
  const out = new Builder();
  const site = at((x, y, z) => [x, y, z], 0, 0, 55 * pi / 180);
  const ground = at(site, 2, -58.5);

  function box(p: Face, m: MaterialName, x: number, w: number, y: number, top: number, back: number, front: number, shade = 1): void {
    const a = p(x - w / 2, y, back);
    out.block(m, a, span(a, p(x + w / 2, y, back)), [0, top - y, 0], span(a, p(x - w / 2, y, front)), shade);
  }

  function patch(p: Face, m: MaterialName, x: number, w: number, y: number, h: number, d: number, shade = 1): void {
    const a = p(x - w / 2, y, d);
    out.pane(m, a, span(a, p(x + w / 2, y, d)), [0, h, 0], shade);
  }

  function round(p: Face, m: MaterialName, profile: readonly Pair[], n: number, shade = 1): void {
    const [x, , z] = p(0, 0, 0);
    out.turned(m, profile, x, z, n, () => shade);
  }

  function courses(p: Face, w: number, base: number, top: number, step: number, m: MaterialName = stone): void {
    if (!full) return;
    const count = Math.ceil((top - base) / step);
    const h = (top - base) / count;
    const b = w / Math.ceil(w / (step * 2.55));
    for (let j = 0; j < count; j++) {
      for (let i = -(j % 2) / 2; i * b < w - 0.001; i++) {
        const l = Math.max(0, i * b);
        const r = Math.min(w, (i + 1) * b);
        const gap = m === brick ? 0.013 : 0.026;
        patch(p, m, (l + r - w) / 2, r - l - gap, base + j * h + gap / 2, h - gap, 0.012,
          0.925 + 0.074 * Math.sin(73 * i + 41 * j + i * j));
      }
    }
  }

  function arch(p: Face, x: number, y: number, w: number, h: number, edge: number, m: MaterialName = trim, fill: MaterialName = glass, d = 0.03): void {
    if (!full) {
      patch(p, fill, x, w, y, h, d);
      return;
    }
    const r = w / 2;
    const spring = y + h - r;
    const front = d + Math.min(0.17, edge * 1.2);
    patch(p, fill, x, w, y, h - r, d, 0.85);
    const steps = w < 0.75 ? 4 : 6;
    const point = (i: number, radius: number, z: number) =>
      p(x + radius * Math.cos(i * pi / steps), spring + radius * Math.sin(i * pi / steps), z);
    for (let i = 0; i < steps; i++) {
      const a = point(i, r, d);
      const b = point(i + 1, r, d);
      const c = point(i + 1, r, front);
      const e = point(i, r, front);
      out.tri(fill, p(x, spring, d), a, b, 0.67);
      out.quad(m, a, e, c, b, 0.52);
      out.quad(m, e, point(i, r + edge, front), point(i + 1, r + edge, front), c, i % 2 ? 0.94 : 1);
    }
    for (const s of sides) {
      const u = x + s * r;
      patch(p, m, u + s * edge / 2, edge, y, spring - y, front);
      const l = s > 0 ? d : front;
      const hither = s > 0 ? front : d;
      out.quad(m, p(u, y, l), p(u, y, hither), p(u, spring, hither), p(u, spring, l), 0.64);
    }
    if (fill === glass && w > 0.49) {
      patch(p, lead, x, 0.035, y, h - 0.04, d + 0.012, 0.82);
      patch(p, lead, x, w, spring - 0.11, 0.048, d + 0.013);
    }
  }

  function bay(p: Face, x: number, y: number, n: number, w = 0.68, h = 1.94, m: MaterialName = trim): void {
    const gap = 0.21;
    const width = (w + gap) * n - gap;
    if (!full) {
      patch(p, glass, x, width * 0.87, y, h * 0.93, 0.05);
      return;
    }
    const r = width / 2 + 0.17;
    const rise = n > 1 ? 0.83 : 0.49;
    const spring = y + h - rise + 0.36;
    const arc = (i: number, e: number) => p(x + (r + e) * Math.cos(i * pi / 6), spring + (rise + e) * Math.sin(i * pi / 6), 0.06);
    for (let i = 0; i < 6; i++) {
      out.quad(m === sand ? sand : joint, arc(i, 0), arc(i, m === sand ? 0.21 : 0.085),
        arc(i + 1, m === sand ? 0.21 : 0.085), arc(i + 1, 0), 0.86);
    }
    for (let i = 0; i < n; i++) {
      const u = x + (i - (n - 1) / 2) * (w + gap);
      arch(p, u, y, w, h, 0.104, m);
      if (i === 0) continue;
      const post = u - (w + gap) / 2;
      out.rib(m, p(post, y, 0.1), p(post, y + h - w / 2, 0.1), 0.15, 0.12, span(p(0, 0, 0), p(0, 0, 1)));
      patch(p, m, post, 0.31, y + h - w / 2 - 0.11, 0.15, 0.24);
    }
    box(p, m, x, width + 0.39, y - 0.14, y, -0.025, 0.27);
    patch(p, joint, x, width + 0.26, y - 0.21, 0.07, 0.022, 0.75);
  }

  // A row of arched corbels carries each projecting parapet.
  function corbels(p: Face, w: number, y: number, h: number, depth: number, count: number, pointed = false): void {
    const pitch = w / count;
    if (!full) {
      out.quad(stone, p(-w / 2, y, 0), p(w / 2, y, 0), p(w / 2, y + h, depth), p(-w / 2, y + h, depth), 0.86);
      return;
    }
    for (let i = 0; i < count; i++) {
      const x = (i + 0.5) * pitch - w / 2;
      if (pitch < 1.08 && depth < 0.35) {
        const edge = (k: number) => p(x - pitch / 2 * Math.cos(k * pi / 4), y + h * (0.23 + 0.66 * Math.sin(k * pi / 4)), depth);
        for (let k = 0; k < 4; k++) {
          const a = edge(k);
          const b = edge(k + 1);
          out.quad(stone, a, b, [b[0], y + h, b[2]], [a[0], y + h, a[2]]);
          out.tri(joint, p(x, y + h * 0.22, 0.02), b, a, 0.59);
        }
        continue;
      }
      const line = (k: number, back: boolean) => {
        const u = k / 3 - 1;
        const v = pointed ? 1 - Math.abs(u) * 0.63 - u * u * 0.37 : Math.sqrt(Math.max(0, 1 - u * u));
        return p(x + u * pitch * 0.39, y + h * (0.44 + (pointed ? 0.29 : 0.44) * v), back ? 0.015 : depth);
      };
      for (let k = 0; k < 6; k++) {
        const a = line(k, false);
        const b = line(k + 1, false);
        out.quad(stone, a, b, [b[0], y + h, b[2]], [a[0], y + h, a[2]]);
        out.quad(joint, line(k, true), line(k + 1, true), b, a, pointed ? 0.85 : 0.62);
      }
      for (const s of sides) {
        const a = x + s * pitch * 0.39;
        const b = x + s * pitch * 0.5;
        const l = Math.min(a, b);
        const r = Math.max(a, b);
        out.quad(stone, p(l, y, 0), p(r, y, 0), p(r, y + h * 0.44, depth), p(l, y + h * 0.44, depth), 0.87);
        patch(p, stone, (l + r) / 2, r - l, y + h * 0.44, h * 0.56, depth);
        const u = p(a, y, 0);
        const v = p(a, y + h * 0.44, depth);
        const t = p(a, y + h * 0.44, 0);
        out.tri(joint, u, s > 0 ? v : t, s > 0 ? t : v, 0.84);
      }
    }
  }

  function spire(p: Face, r: number, y: number, top: number, finial: number, m: MaterialName = slate, n = 16): void {
    const apex = top - finial;
    const segs = full ? n : 8;
    const knee = y + (apex - y) * 0.14;
    for (let i = 0; i < segs; i++) {
      const a = radial(p, i * 2 * pi / segs, 0);
      const b = radial(p, (i + 1) * 2 * pi / segs, 0);
      const v = a(0, knee, r * 0.8);
      const w = b(0, knee, r * 0.8);
      const shade = 0.94 + 0.055 * Math.cos(i * 3);
      if (full) {
        out.quad(m, a(0, y, r), b(0, y, r), w, v, shade);
        out.tri(m, v, w, p(0, apex, 0), shade);
        out.tri(iron, p(0, y, 0), b(0, y, r), a(0, y, r));
        if (r > 1.3) out.beam(iron, v, p(0, apex, 0), 0.04);
      } else {
        out.tri(m, a(0, y, r), b(0, y, r), p(0, top, 0));
      }
    }
    if (!full || finial === 0) return;
    out.stick(iron, p(0, apex - 0.15, 0), p(0, top, 0), 0.085);
    const b = Math.min(0.21, finial * 0.2);
    for (const k of finial > 2 ? [0.13, 0.33, 0.56] : [0.4]) {
      const mid = apex + k * finial;
      round(p, k === 0.33 ? iron : gold, [[0.04, mid - b], [b, mid], [0.04, mid + b]], 8);
    }
  }

  function battlements(p: Face, r: number, y: number, h: number, count: number, lip: number, m: MaterialName = stone): void {
    const n = full ? count * 2 : 8;
    const outer = r + lip;
    if (full) {
      for (let i = 0; i < count; i++) {
        const a = 2 * pi * i / count;
        const f = radial(p, a, r * Math.cos(pi / count));
        corbels(f, 2 * outer * Math.sin(pi / count), y, h * 0.52, lip, 1);
        box(radial(p, a + pi / count, outer), m, 0, 3.15 * outer / count, y + h * 0.68, y + h, -0.34, -0.025);
      }
      round(p, m, [[r, y], [r, y + h * 0.5], [outer, y + h * 0.52], [outer, y + h * 0.67],
        [outer + 0.075, y + h * 0.68], [outer + 0.075, y + h * 0.73], [r * 0.72, y + h * 0.73]], n);
    } else {
      round(p, m, [[r, y], [outer, y + h * 0.48], [outer, y + h * 0.89], [r * 0.75, y + h * 0.89]], n);
    }
  }

  function slits(p: Face, r: number, y: number, count: number, w: number, h: number, phase = 0): void {
    if (!full) return;
    for (let i = 0; i < count; i++) arch(radial(p, phase + 2 * pi * i / count, r), 0, y, w, h, 0.105);
  }

  function roof(p: Face, half: number, length: number, y: number, top: number, m: MaterialName = stone, metal: MaterialName = slate): void {
    for (const s of sides) {
      const f = radial(p, s > 0 ? 0 : pi, length / 2);
      const l = f(-half, y, 0);
      const r = f(half, y, 0);
      const peak = f(0, top, 0);
      out.tri(m, l, r, peak);
      out.quad(metal, r, f(half, y, -length), f(0, top, -length), peak);
      if (!full) continue;
      for (const k of sides) out.stick(trim, f(k * half, y, 0), peak, 0.22, 0.24);
      for (let d = 0.5; d < length; d += 0.74) {
        out.pane(iron, f(half, y + 0.025, -d), span(f(0, 0, 0), f(0, 0, -0.045)), span(r, peak));
      }
    }
    if (full) out.stick(lead, p(0, top, -length / 2), p(0, top, length / 2), 0.19);
  }

  function wing(p: Face, w: number, length: number, base: number, eave: number, rise: number, rows: readonly number[], bays: number, hip = 0): void {
    box(p, stone, 0, w, base, eave, -length / 2, length / 2);
    if (!hip) roof(p, w / 2, length, eave, eave + rise);
    else {
      for (const s of sides) {
        const f = radial(p, s > 0 ? 0 : pi, length / 2);
        const peak = f(0, eave + rise, -hip);
        const edge = f(w / 2 + 0.21, eave, 0.21);
        out.tri(slate, f(-w / 2 - 0.21, eave, 0.21), edge, peak);
        out.quad(slate, edge, f(w / 2 + 0.21, eave, -length - 0.21), f(0, eave + rise, hip - length), peak, 0.84);
        if (full) for (const k of sides) out.stick(lead, f(k * (w / 2 + 0.21), eave, 0.21), peak, 0.12);
      }
    }
    if (full) {
      for (const level of [...rows, eave]) {
        box(p, joint, 0, w + 0.28, level - 0.53, level - 0.39, -length / 2 - 0.14, length / 2 + 0.14);
        box(p, trim, 0, w + 0.4, level - 0.39, level - 0.22, -length / 2 - 0.2, length / 2 + 0.2);
      }
    }
    for (const s of sides) {
      const f = radial(p, s * pi / 2, w / 2);
      const end = radial(p, s < 0 ? pi : 0, length / 2);
      for (const y of rows) {
        for (let i = 0; i < bays; i++) {
          const x = ((i + 0.5) / bays - 0.5) * length;
          if (hip && s < 0 && (Math.abs(x + 6.52) < 2.65 || Math.abs(x - 3.15) < 2.35)) continue;
          if (bays === 14 && s > 0 && Math.abs(x - 2.83) < 8.5) continue;
          const single = y === rows[0] || (hip > 0 && y === rows[1]);
          bay(f, x, y, single ? 1 : 2, single ? 0.49 : 0.59, 1.64);
        }
        bay(end, 0, y, 2, 0.66, 1.65);
      }
      if (!full) continue;
      if (!hip) arch(end, 0, eave + 0.39, 0.49, rise * 0.43, 0.14);
      corbels(f, length, eave - 1.05, 0.56, 0.19, Math.ceil(length / 0.85));
    }
  }

  // The rock narrows below the west end and spreads under the two courts.
  const outline: Pair[] = [[-10, 0], [-6, -1.4], [9, -0.6], [10.5, 3], [12.3, 19], [9, 38], [17, 51],
    [17.6, 67], [12, 79], [11, 93], [16.3, 99], [16, 104], [11, 105], [-14, 105], [-18, 103],
    [-18, 96], [-16, 87], [-22, 74], [-26.8, 64], [-23.2, 48], [-20, 40], [-13, 28], [-12, 18]];
  const plan = outline.map(([x, z]): Pair => {
    const a = ground(x, 0, z);
    return [a[0], a[2]];
  });
  out.prism(rock, plan, 0, 2.45, { flare: 1.012, top: paving, shade: 0.84 });
  if (full) {
    for (let i = 0; i < outline.length; i++) {
      const [x, z] = outline[i]!;
      const [u, v] = outline[(i + 1) % outline.length]!;
      const n = Math.ceil(Math.hypot(u - x, v - z) / 1.65);
      const point = (j: number, row: number) => {
        const t = j / n;
        const a = x + t * (u - x);
        const b = z + t * (v - z);
        const noise = Math.sin(a * 23 + b * 11 + row * 37);
        const r = (row === 0 ? 1.69 : row === 1 ? 1.13 : -0.12) + noise * 0.54;
        const l = Math.hypot(a + 4, b - 55);
        const h = row === 0 ? 0 : row === 1 ? 1.25 + noise * 0.62 : 2.52 + noise * 0.25;
        return ground(a + r * (a + 4) / l, h, b + r * (b - 55) / l);
      };
      for (const row of [0, 1]) for (let j = 0; j < n; j++) {
        out.tri(rock, point(j + 1, row), point(j, row), point(j, row + 1), 0.65 + 0.22 * Math.sin(i + j * 8));
        out.tri(rock, point(j + 1, row), point(j, row + 1), point(j + 1, row + 1), 0.72 + 0.23 * Math.cos(j + row));
      }
    }
  }
  const court: Pair[] = [[-10, 1], [10, 1], [8, 38], [16, 50], [16, 66], [7, 78], [-8, 78],
    [-13, 75], [-21.4, 74], [-26.6, 64], [-19, 41], [-10.5, 24]];
  out.prism(joint, court.map(([x, z]): Pair => {
    const a = ground(x, 0, z);
    return [a[0], a[2]];
  }), 2.3, 7.2, { top: paving });
  for (let i = 5; i <= 9; i++) {
    const [x, z] = court[i]!;
    const [u, v] = court[i + 1]!;
    const p = at(ground, (x + u) / 2, (z + v) / 2, Math.atan2(v - z, x - u));
    const w = Math.hypot(u - x, v - z);
    if (i === 5) {
      for (const s of sides) box(p, stone, s * 5.2, 4.6, 7.15, 8.18, -0.4, 0.06);
    } else box(p, stone, 0, w, 7.15, 8.18, -0.4, 0.06);
    if (full) {
      courses(p, w, 2.46, 7.15, 0.52);
      if (i !== 5) box(p, trim, 0, w, 8.18, 8.34, -0.5, 0.12);
      for (const s of sides) {
        const x = s * (w / 2 - 0.37);
        box(p, paving, x, 0.76, 2.38, 8.34, -0.53, 0.35);
        box(p, trim, x, 0.95, 8.34, 8.56, -0.61, 0.43);
      }
      if (i === 6) arch(p, 0, 2.46, 1.25, 2.8, 0.23, sand);
    }
  }
  const stair = at(ground, -0.5, 78);
  if (full) {
    for (let i = 0; i < 26; i++) box(stair, stone, 0, 5.2, 2.44, 7.2 - i * 4.75 / 26, i * 0.37, (i + 1) * 0.37);
  } else {
    out.quad(stone, stair(-2.6, 2.45, 9.62), stair(2.6, 2.45, 9.62), stair(2.6, 7.2, 0), stair(-2.6, 7.2, 0));
  }
  for (const s of sides) out.stick(trim, stair(s * 2.7, 7.9, 0), stair(s * 2.7, 3.04, 9.62), 0.38, 1.47);

  // The two halves of the Palas meet on a mitre between the stair towers.
  const bend = 10 * pi / 180;
  const east = at(ground, 0, 19.5, -bend);
  const ridge = 40.8;
  const eave = 28.2;
  const half = 10.2;
  const levels = [7.96, 11.96, 16.43, 20.94, 25.22];
  for (const end of sides) {
    const length = end < 0 ? 19.5 : 25;
    const p = end < 0 ? at(ground, 0, 19.5, pi) : east;
    const seam = (x: number) => -end * x * Math.tan(bend / 2);
    const g = at(p, 0, length);
    const left = g(-half, eave, 0);
    const right = g(half, eave, 0);
    const peak = g(0, ridge, 0);
    out.tri(stone, left, right, peak);
    out.quad(stone, g(-half, 2.2, 0), g(half, 2.2, 0), right, left);
    courses(g, 2 * half, 2.48, eave, 0.55);
    if (full && end < 0) {
      for (const s of sides) {
        const a = g(s * 9.28 - 0.81, 0.37, 0);
        out.block(stone, a, span(a, g(s * 9.28 + 0.81, 0.37, 0)), span(a, g(s * 9.28 - 0.81, 15.97, -1.26)),
          span(a, g(s * 9.28 - 0.81, 0.37, 1.44)), 0.88);
        for (const y of [4.12, 9.43]) arch(g, s * 7.21, y, 0.51, 1.67, 0.15);
      }
    }
    for (const s of sides) {
      const x = s * half;
      const start = seam(x);
      const w = length - start;
      const side = at(p, x, (length + start) / 2, s * pi / 2);
      out.quad(stone, side(-w / 2, 2.2, 0), side(w / 2, 2.2, 0), side(w / 2, eave, 0), side(-w / 2, eave, 0));
      courses(side, w, 2.45, eave, 0.59);
      const a = p(x, eave, start);
      const b = g(x, eave, 0);
      if (s > 0) out.quad(slate, b, a, p(0, ridge, 0), peak, 0.76);
      else out.quad(slate, a, b, peak, p(0, ridge, 0), 0.76);
      const stations = end < 0 ? [3.92, 6.61, 9.76, 13.81, 17.36] : [4.24, 7.4, 10.39, 14.28, 18.56, 22.4];
      for (const [i, distance] of stations.entries()) {
        const u = s * ((length + start) / 2 - distance);
        if (distance < 4.4 && s * end > 0) continue;
        for (const [j, y] of levels.entries()) {
          if (end > 0 && s < 0 && i >= 4 && j < 4) continue;
          const narrow = (end > 0 && i < 3 && j < 2) || (end < 0 && i >= 3 && j === 0);
          const count = narrow ? 1 : (j === 4 && i !== 2) || (i % 3 === 1 && j === 2) ? 3 : 2;
          bay(side, u, y, count, narrow || count === 3 ? 0.56 : 0.69, j === 0 ? 2.04 : 1.77);
        }
        if (full && end < 0 && i % 2 === 0) arch(side, u, 4.23, 0.52, 1.34, 0.15);
        if (full && i % 3 === 2) {
          box(side, trim, u + 1.5, 0.38, 7.2, 27.48, -0.04, 0.19);
          box(side, lead, u + 1.77, 0.11, 7.18, 28.05, 0, 0.16);
        }
      }
      if (!full) continue;
      if (end > 0 && s < 0) {
        const loggia = at(side, 8.54 - (length + start) / 2, 0);
        box(loggia, joint, 0, 12.41, 6.79, 7.12, -0.1, 1.21);
        box(loggia, trim, 0, 12.6, 7.12, 7.35, -0.1, 1.33);
        for (let i = -6; i <= 6; i++) {
          out.stick(stone, loggia(i, 5.84, 0), loggia(i, 6.92, 1.05), 0.39);
          box(loggia, stone, i, 0.19, 7.33, 8.14, 1.01, 1.22);
        }
        box(loggia, sand, 0, 12.51, 8.14, 8.29, 0.96, 1.27);
        const oriel = at(side, 17.12 - (length + start) / 2, 0);
        box(oriel, trim, 0, 7.16, 19.94, 20.41, -0.08, 2.53);
        for (let j = -3; j <= 3; j++) {
          out.stick(stone, oriel(j, 18.76, 0), oriel(j, 20.12, 2.24), 0.4);
          box(oriel, sand, j, 0.13, 20.4, 21.27, 2.16, 2.36);
        }
        box(oriel, trim, 0, 7.09, 21.27, 21.49, 2.1, 2.45);
        for (const k of [-3.27, -1.22, 1.22, 3.27]) {
          box(oriel, trim, k, 0.31, 20.38, 24.06, 1.98, 2.34);
          box(oriel, sand, k, 0.56, 23.56, 24.07, 1.86, 2.44);
        }
        box(oriel, stone, 0, 2.07, 20.35, 24, -0.04, 2.61);
        arch(at(oriel, 0, 2.61), 0, 21.65, 0.78, 1.57, 0.15);
        const cap = oriel(0, 25.43, 0.04);
        out.tri(slate, oriel(-3.71, 23.97, 2.87), oriel(3.71, 23.97, 2.87), cap);
        for (const k of sides) {
          const f = radial(oriel, k * pi / 2, 3.71);
          out.tri(slate, f(-1.45 - k * 1.42, 23.97, 0), f(1.45 - k * 1.42, 23.97, 0), cap);
        }
      }
      for (const y of [7.28, 15.94, 20.46, 27.89]) {
        box(side, joint, 0, w, y - 0.14, y, 0, 0.21);
        box(side, trim, 0, w, y, y + 0.15, 0, 0.32);
      }
      corbels(side, w, 26.99, 0.82, 0.25, Math.round(w / 0.72));
      out.stick(lead, a, b, 0.26);
      out.stick(trim, b, peak, 0.49, 0.53);
      out.stick(joint, g(x, eave - 0.52, 0.13), g(0, ridge - 0.52, 0.13), 0.11);
      for (let d = 0.18; d < w; d += 0.56) {
        const low = p(x, eave + 0.028, start + d);
        const high = p(0, ridge + 0.028, d * length / w);
        out.pane(lead, low, span(low, p(x, eave + 0.028, start + d - s * 0.044)), span(low, high), 0.78);
      }
      for (const d of end < 0 ? [5, 9.1, 13.2, 17] : [4, 8, 12, 16.2, 20.4]) {
        const f = at(p, s * 7.4, d, s * pi / 2);
        box(f, oak, 0, 0.98, 31.33, 32.67, -1.76, 0.2, 0.61);
        roof(at(f, 0, -0.76), 0.61, 2.09, 32.67, 33.32, oak);
        arch(at(f, 0, 0.2), 0, 31.51, 0.55, 1.06, 0.08, oak);
        if (end < 0 && d > 8 && d < 16) {
          const attic = at(p, s * 4.93, d, s * pi / 2);
          box(attic, oak, 0, 0.85, 34.73, 35.45, -1.21, 0.06, 0.62);
          roof(at(attic, 0, -0.51), 0.53, 1.39, 35.45, 35.99, oak);
          patch(attic, glass, 0, 0.52, 34.81, 0.52, 0.08);
        }
      }
      for (const d of end < 0 ? [6.7, 14.7] : [7, 11.3, 18.7, 22.8]) {
        const f = at(p, s * 9.1, d, s * pi / 2);
        box(f, sand, 0, 1.32, 28.22, 31.53, -0.6, 0.65);
        for (const y of [30.2, 31.38, 32.18]) box(f, trim, 0, 1.62, y, y + 0.21, -0.81, 0.81);
        box(f, lead, 0, 1.21, 31.53, 32.18, -0.58, 0.59);
        for (const k of sides) {
          box(f, joint, k * 0.37, 0.39, 32.31, 33.34, -0.24, 0.24);
          box(f, sand, k * 0.37, 0.52, 33.26, 33.48, -0.29, 0.29);
        }
      }
    }
    for (const [j, y] of levels.entries()) {
      for (const x of [-5.6, 0, 5.6]) {
        if (end < 0 && (j === 2 || j === 3)) continue;
        if (end > 0 && j === 4 && x !== 0) continue;
        bay(g, x, y, x === 0 && j !== 4 ? 2 : 3, 0.83, 2.06);
      }
    }
    for (const s of sides) {
      if (end > 0) bay(g, s * 1.58, 30.22, 2, 0.78, 2.12);
      const t = at(g, s * 9.82, -0.32);
      round(t, sand, [[0.45, 19.7], [1.15, 21.1], [1.15, 28.4], [1.39, 29.1]], full ? 12 : 6);
      spire(t, 1.54, 29, end > 0 ? 35.4 : 34.2, 0.85, lead, 10);
      if (!full) continue;
      for (const y of [21.22, 25.14, 28.44]) {
        round(t, trim, [[1.15, y], [1.34, y + 0.18], [1.34, y + 0.36], [1.15, y + 0.39]], 12);
      }
      for (const y of [21.94, 25.95]) slits(t, 1.15, y, 5, 0.37, 1.41);
      for (let j = 0; j < 4; j++) {
        const u = s * (1.08 + j * 1.97);
        const y = 37.13 - j * 2.46;
        for (const k of sides) arch(g, u + k * 0.43, y - 0.93, 0.72, 0.96, 0.09, trim, stone);
        box(g, trim, u + s * 0.95, 0.2, Math.max(27, y - 3.3), y - 0.37, 0, 0.19);
      }
    }
    if (!full) continue;
    for (const y of [15.94, 20.46, 27.89]) box(g, trim, 0, 20.7, y, y + 0.22, -0.08, 0.28);
    out.stick(lead, p(0, ridge, 0), peak, 0.3);
    box(g, sand, 0, 1.15, ridge - 0.5, ridge + 0.42, -0.6, 0.53);
    const crest = g;
    round(crest, lead, [[0.53, ridge + 0.39], [0.31, ridge + 0.74], [0.46, ridge + 1.5],
      [0.19, ridge + 1.72], [0.24, ridge + 2.14], [0.03, ridge + 2.48]], 9);
    for (const s of sides) out.stick(iron, crest(0, ridge + 0.87, 0), crest(s * 0.49, ridge + 2.26, -0.14), 0.18, 0.29);
    if (end < 0) {
      bay(g, 0, 29.68, 3, 0.64, 2.47);
      box(g, stone, 0, 11.15, 15.6, 23.75, -0.06, 2.11);
      roof(at(g, 0, 1.05, pi / 2), 1.28, 11.54, 23.75, 24.75);
      corbels(g, 11.15, 12.9, 2.7, 2.1, 7);
      for (const y of [16.35, 20.64]) {
        for (let i = -3; i <= 3; i++) bay(at(g, 0, 2.11), i * 1.47, y, 1, 1.01, 2.53);
        box(g, trim, 0, 11.62, y - 0.4, y - 0.11, 0, 2.39);
      }
    } else {
      box(g, trim, 0, 6.12, 24.7, 25.15, -0.1, 1.45);
      for (let j = -2; j <= 2; j++) out.stick(sand, g(j * 1.24, 23.47, 0), g(j * 1.24, 24.85, 1.21), 0.34);
      for (let j = 0; j < 16; j++) {
        const a = j * pi / 8;
        const b = (j + 1) * pi / 8;
        const eye = (t: number, r: number) => g(r * Math.cos(t), 34.09 + r * Math.sin(t), 0.18);
        out.tri(glass, g(0, 34.09, 0.18), eye(a, 0.48), eye(b, 0.48));
        out.quad(trim, eye(a, 0.48), eye(a, 0.76), eye(b, 0.76), eye(b, 0.48));
      }
      // The two painted riders flank the balcony over the courtyard.
      for (const s of sides) {
        const f = at(g, s * 5.08, 0.295);
        const paint = (m: MaterialName, x: number, y: number, u: number, v: number, w: number, z: number) => {
          const l = Math.hypot(u - x, v - y);
          const dx = (v - y) * w / (2 * l);
          const dy = (x - u) * w / (2 * l);
          out.quad(m, f(x - dx, y - dy, z), f(x + dx, y + dy, z), f(u + dx, v + dy, z), f(u - dx, v - dy, z));
        };
        paint(brick, s * 0.76, 27.46, -s * 0.68, 28.05, 1.19, 0.01);
        paint(oak, -s * 0.65, 27.78, -s * 1.01, 29.32, 0.64, 0.02);
        paint(gold, -s * 0.99, 29.28, -s * 1.58, 28.86, 0.45, 0.03);
        paint(oak, s * 0.72, 27.39, s * 1.19, 26.14, 0.34, 0.03);
        paint(brick, -s * 0.81, 28.03, -s * 1.69, 27.62, 0.29, 0.04);
        paint(gold, s * 0.34, 27.65, s * 0.33, 29.92, 0.62, 0.06);
        paint(iron, s * 0.19, 28.02, s * 0.33, 29.47, 0.42, 0.08);
        paint(oak, s * 1.49, 30.71, -s * 0.1, 25.88, 0.11, 0.1);
        paint(lead, s * 0.82, 25.87, -s * 1.01, 26.56, 0.39, 0.11);
        const spot = (m: MaterialName, x: number, y: number, w: number, h: number, z: number) => {
          const edge = (i: number) => f(s * x + w * Math.cos(i * pi / 6), y + h * Math.sin(i * pi / 6), z);
          for (let i = 0; i < 12; i++) out.tri(m, f(s * x, y, z), edge(i), edge(i + 1));
        };
        spot(gold, 0.33, 30.02, 0.47, 0.47, 0.07);
        spot(iron, 0.33, 30.02, 0.32, 0.39, 0.08);
        spot(sand, 0.31, 29.95, 0.21, 0.23, 0.09);
        spot(oak, -0.76, 28.67, 0.54, 0.72, 0.045);
        spot(gold, -0.92, 28.82, 0.36, 0.56, 0.05);
        spot(iron, -1.08, 28.94, 0.07, 0.09, 0.06);
        paint(iron, s * 0.28, 29.45, s * 1.24, 29.92, 0.25, 0.09);
        paint(lead, s * 0.21, 28.39, -s * 0.35, 27.83, 0.31, 0.09);
        paint(sand, -s * 0.35, 27.93, -s * 0.44, 27.04, 0.19, 0.1);
        paint(oak, -s * 1.61, 27.62, -s * 1.86, 27.04, 0.19, 0.06);
        for (let k = 0; k < 14; k++) {
          const t = k * 0.4;
          const u = t + 0.41;
          paint(k < 8 ? brick : lead, -s * (0.87 + 0.61 * Math.cos(t)), 26.74 + 0.43 * Math.sin(t),
            -s * (0.87 + 0.61 * Math.cos(u)), 26.74 + 0.43 * Math.sin(u), 0.17, 0.12);
        }
      }
    }
  }

  const north = at(ground, 10.15, 17.55);
  const south = at(ground, -10.38, 19.42);
  round(north, stone, [[3.56, 0], [3.21, 2.4], [3.21, 39.94], [2.83, 40.42], [2.83, 49.41], [2.32, 49.68], [2.32, 51.09]], full ? 36 : 10);
  battlements(north, 2.83, 45.68, 3.94, 20, 0.75);
  spire(north, 2.65, 51, 65, 4.22, lead, 24);
  const watch = at(north, -2.12, -1.43);
  round(watch, stone, [[0.4, 45.9], [1.13, 48.2], [1.13, 52.42]], full ? 16 : 6);
  spire(watch, 1.32, 52.35, 57.2, 0.65, lead, 12);
  round(south, stone, [[2.24, 2.4], [2.24, 30.4], [2.7, 31.52], [2.7, 32.21], [2.44, 32.3], [2.44, 38.5]], full ? 32 : 10);
  battlements(south, 2.44, 36.74, 2.2, 16, 0.26, sand);
  spire(south, 2.36, 38.28, 50.84, 3.1, slate, 20);
  if (full) {
    battlements(north, 3.21, 37.42, 3.16, 18, 0.78);
    slits(north, 2.32, 49.62, 8, 0.5, 1.03);
    slits(watch, 1.13, 49.86, 5, 0.39, 1.29);
    for (const y of [8.2, 12.33, 16.85, 21.44, 25.41, 29.88, 34.5, 41.16]) {
      slits(north, y > 40 ? 2.83 : 3.21, y, 6, 0.69, 1.59, y * 0.28);
    }
    for (let i = 0; i < 4; i++) {
      const f = radial(north, i * pi / 2 + 0.24, 2.82);
      const rim = (j: number, r: number) => f(r * Math.cos(j * pi / 6), 44.07 + r * Math.sin(j * pi / 6), 0.1);
      for (let j = 0; j < 12; j++) {
        out.tri(glass, f(0, 44.07, 0.1), rim(j, 0.39), rim(j + 1, 0.39));
        out.quad(trim, rim(j, 0.39), rim(j, 0.61), rim(j + 1, 0.61), rim(j + 1, 0.39));
      }
    }
    round(north, trim, [[3.21, 39.41], [4.09, 39.49], [4.09, 39.76], [3.15, 39.79]], 36);
    round(watch, trim, [[1.13, 51.77], [1.29, 52.08], [1.29, 52.33], [1.12, 52.39]], 16);
    for (let i = 0; i < 24; i++) {
      const f = radial(south, i * pi / 12, 2.24);
      corbels(f, 0.69, 30.35, 1.23, 0.46, 1);
      box(f, sand, 0, 0.16, 31.65, 32.25, 0.38, 0.52);
    }
    for (const y of [8.41, 12.51, 16.86, 21.15, 25.5, 29.04]) slits(south, 2.24, y, 4, 0.67, 1.52, y * 0.38);
    for (let i = 0; i < 12; i++) bay(radial(south, i * pi / 6, 2.44), 0, 32.88, 1, 0.76, 1.92);
    for (const y of [11.18, 20.49, 31.44, 32.28, 36.57]) {
      const r = y < 30 ? 2.24 : y < 32.4 ? 2.7 : 2.44;
      round(south, trim, [[r, y], [r + 0.14, y + 0.11], [r + 0.14, y + 0.26], [r, y + 0.29]], 32);
    }
    for (const [tower, y, r] of [[north, 54.08, 1.87], [south, 41.23, 1.75]] as const) {
      for (let j = 0; j < 4; j++) {
        const f = radial(tower, j * pi / 2 + 0.35, r);
        box(f, lead, 0, 0.73, y, y + 0.83, -0.82, 0.09);
        roof(at(f, 0, -0.36), 0.49, 1.04, y + 0.83, y + 1.35, lead);
        patch(f, glass, 0, 0.45, y + 0.12, 0.62, 0.11);
      }
    }
    out.tri(iron, north(0, 63.25, 0), north(0.99, 63.64, 0), north(0, 63.93, 0));
  }

  // The Bower and its two projecting bays stand on the ravine side.
  const bower = at(ground, -19.84, 54.11, -13 * pi / 180);
  wing(bower, 10.1, 23.1, 2.32, 18.38, 3.74, [8.15, 12.05, 15.96], 7, 3.6);
  const bowerEnd = at(bower, 0, 11.55);
  box(bowerEnd, stone, 0, 5.78, 6.85, 18.69, -0.16, 0.67);
  roof(at(bowerEnd, 0, -1.13), 2.95, 3.84, 18.69, 21.92);
  for (const y of [8.15, 12.05, 15.96]) {
    bay(at(bowerEnd, 0, 0.67), 0, y, 2, 0.69, 1.72);
    if (full) box(bowerEnd, trim, 0, 6.06, y - 0.59, y - 0.39, 0, 0.92);
  }
  const ravine = at(bower, -5.05, -1.62, -pi / 2);
  box(ravine, joint, 0, 4.98, 0.16, 7.21, -1.81, 0.11, 0.71);
  arch(at(ravine, 0, 0.11), 0, 0.21, 3.37, 4.7, 0.41, paving, iron);
  if (full) {
    for (const s of sides) {
      const near = s > 0 ? 0.17 : 2.71;
      const far = s > 0 ? 2.71 : 0.17;
      out.quad(rock, ravine(1.68 * s, 0.22, near), ravine(1.68 * s, 0.22, far),
        ravine(1.68 * s, 3.06, far), ravine(1.68 * s, 3.06, near), 0.62);
      const verge = at(bower, 0, 0, s * pi / 2);
      for (let j = -14; j <= 14; j++) {
        const x = j * 0.77;
        out.beam(lead, verge(x, 18.41, 5.26), verge(x * 0.68, 22.14, 0), 0.044);
      }
    }
    for (const k of [-1, 0, 1]) {
      box(ravine, paving, k * 1.19, 1.14, 5.68, 6.92, 0.08, 0.26, 0.84);
      patch(ravine, joint, k * 1.19, 1.12, 6.25, 0.043, 0.28);
    }
    box(ravine, trim, 0, 5.63, 6.94, 7.25, -0.09, 0.51);
  }
  wing(at(east, -12.47, 20.72), 5.85, 8.65, 2.34, 23.35, 2.9, [8.17, 12.08, 16.21, 20.58], 2);
  for (const [z, r, h, top, n] of [[-6.52, 3.46, 21.28, 25.42, 4], [3.15, 2.96, 18.53, 21.87, 8]] as const) {
    const p = at(bower, -5.43, z, -pi / 2);
    const apothem = r * Math.cos(pi / n);
    const w = 2 * r * Math.sin(pi / n);
    for (let i = 0; i < n; i++) {
      const f = radial(p, 2 * pi * i / n, apothem);
      const foot = (x: number, y: number, d: number) => {
        const batter = (7.21 - y) * 0.038;
        return f(x * (1 + batter), y, apothem * batter + d);
      };
      out.quad(joint, foot(-w / 2, 0, 0), foot(w / 2, 0, 0), foot(w / 2, 7.21, 0), foot(-w / 2, 7.21, 0), 0.7);
      patch(f, stone, 0, w, 7.21, h - 7.21, 0);
      out.tri(lead, f(-w / 2, h, 0), f(w / 2, h, 0), p(0, top, 0));
      if (Math.cos(2 * pi * i / n) < -0.1) continue;
      if (full) {
        for (let j = 0; j < 15; j++) {
          const pitch = w / Math.ceil(w / 0.99);
          const y = j * 0.48;
          for (let k = -(j % 2) / 2; k * pitch < w - 0.01; k++) {
            const l = Math.max(0, k * pitch) - w / 2 + 0.021;
            const u = Math.min(w, (k + 1) * pitch) - w / 2 - 0.021;
            const d = 0.102 + 0.052 * Math.sin(k * 16 + j * 9);
            const a = foot(l, y + 0.023, d);
            const b = foot(u, y + 0.023, d);
            const c = foot(u, y + 0.45, d);
            const e = foot(l, y + 0.45, d);
            out.quad(paving, a, b, c, e, 0.76 + d * 1.54);
            out.quad(stone, e, c, foot(u, y + 0.48, 0), foot(l, y + 0.48, 0), 0.82);
          }
        }
        box(f, paving, 0, w + 0.1, 6.97, 7.31, -0.08, 0.21);
        box(f, trim, 0, w + 0.12, h - 0.37, h - 0.16, -0.08, 0.18);
      }
      for (const y of [8.13, 12.07, 16.06]) {
        bay(f, 0, y, n === 4 ? 1 : 2, 0.54, 1.74);
        if (full) box(f, trim, 0, w + 0.12, y - 0.59, y - 0.37, -0.05, 0.16);
      }
      if (full) out.stick(lead, f(-w / 2, h, 0), p(0, top, 0), 0.085);
    }
  }
  const cloister = at(ground, 6.27, 61.84);
  wing(cloister, 5.52, 42.1, 2.37, 15.94, 1.73, [8.35, 12.33], 14);
  const knights = at(ground, 11.84, 59.01, -pi / 2);
  wing(knights, 15.65, 11.12, 2.31, 19.82, 5.38, [8.31, 12.27, 16.64], 3);
  const hall = at(knights, 0, 5.56);
  for (const s of sides) {
    for (const x of [3.12, 6.08]) bay(hall, x * s, 17.24, 1, 0.76, 1.69);
    if (full) {
      box(hall, trim, s * 7.48, 0.48, 16.43, 20.26, -0.25, 0.28);
      box(hall, sand, s * 7.48, 0.64, 20.26, 20.54, -0.34, 0.36);
    }
  }
  const knightTower = at(ground, 15.04, 61.14);
  round(knightTower, stone, [[1.85, 2.4], [1.85, 26.75]], full ? 20 : 8);
  battlements(knightTower, 1.85, 24.32, 2.5, 12, 0.47);
  spire(knightTower, 2.06, 26.26, 30.04, 0.81);
  slits(knightTower, 1.85, 22.04, 6, 0.45, 1.24);
  if (full) {
    for (const z of [-3.8, 3.6]) {
      box(knights, sand, 2.41, 1.16, 21, 24.65, z - 0.52, z + 0.52);
      box(knights, trim, 2.41, 1.42, 24.56, 24.91, z - 0.68, z + 0.68);
    }
    const gallery = at(cloister, -2.76, 0, -pi / 2);
    for (let j = 0; j < 14; j++) {
      const u = (j - 6.5) * 42.1 / 14;
      box(gallery, trim, u - 1.46, 0.26, 7.3, 15.48, -0.06, 0.25);
      if (u > 15) arch(gallery, u, 3.54, 0.61, 1.6, 0.14);
      if (j % 2 === 1) box(gallery, sand, u - 1.46, 0.56, 15.86, 16.26, -0.36, 0.26);
    }
    for (let i = 0; i < 15; i++) {
      const d = i * 0.93;
      box(ground, sand, 1, 3.36, 7.19, 7.35 + i * 0.23, 62 - d, 62.93 - d);
    }
    for (const s of sides) {
      box(ground, trim, -8 + 5.1 * s, 0.61, 7.19, 7.29, 58, 72.5);
      for (let j = 0; j < 4; j++) box(ground, trim, -8 + s * 2.51, 0.87, 7.19, 7.31, 59 + j * 3.7, 59.87 + j * 3.7);
    }
    for (const z of [58, 72.5]) box(ground, trim, -8, 10.75, 7.19, 7.3, z, z + 0.53);
    for (let j = 0; j < 8; j++) {
      const a = radial(at(ground, -8, 58), pi / 2 + j * pi / 8, 0);
      const b = radial(at(ground, -8, 58), pi / 2 + (j + 1) * pi / 8, 0);
      out.stick(trim, a(0, 7.25, 3.45), b(0, 7.25, 3.45), 0.52, 0.12);
    }
  }

  // The square tower changes to a round watch room above its pointed arches.
  const square = at(ground, 7.83, 82.54);
  box(square, stone, 0, 8.26, 16.2, 35.02, -4.13, 4.13);
  box(square, stone, 0, 8.69, 0, 16.23, -4.345, 4.345);
  for (let i = 0; i < 4; i++) {
    const p = radial(square, i * pi / 2, 4.13);
    const base = at(p, 0, 0.215);
    courses(p, 8.26, 16.24, 34.8, 0.41);
    courses(base, 8.69, 2.5, 16.19, 0.48);
    for (const s of sides) {
      for (const y of [8.35, 12.44]) bay(base, s * 1.63, y, 2, 0.59, 1.64);
      for (const y of [17.5, 21.86, 26.28]) {
        if (s < 0 && i !== 3 && y === 21.86) continue;
        arch(p, s * 1.38, y, 0.39, 1.34, 0.17);
      }
    }
    if (i !== 2) arch(base, 0, 2.46, 1.56, 3.05, 0.19, sand);
    if (full) {
      corbels(p, 8.26, 29.05, 5.94, 0.96, 3, true);
      for (const s of sides) {
        const a = p(s * 4.13, 29.05, 0);
        const b = p(s * 4.13, 31.66, 0.96);
        const c = p(s * 5.09, 31.66, 0.96);
        out.tri(stone, a, s > 0 ? c : b, s > 0 ? b : c);
        patch(p, stone, s * 4.61, 0.96, 31.66, 3.33, 0.96);
      }
      for (const y of [7.65, 11.94, 16.21]) box(base, trim, 0, 8.87, y, y + 0.18, -0.27, 0.14);
      for (const s of sides) {
        patch(p, glass, s * 2.75, 0.37, 30.24, 1.52, 0.04);
        box(p, trim, s * 4, 0.26, 16.32, 29.1, -0.05, 0.069);
      }
      for (const y of [29, 34.36]) box(p, stone, 0, y === 29 ? 8.41 : 10.22, y, y + 0.15, -0.06, y === 29 ? 0.13 : 1.04);
    } else {
      out.quad(stone, p(-4.13, 29.05, 0), p(4.13, 29.05, 0), p(5.09, 31.66, 0.96), p(-5.09, 31.66, 0.96), 0.86);
      patch(p, stone, 0, 10.18, 31.66, 3.33, 0.96);
    }
  }
  box(square, trim, 0, 10.44, 34.89, 35.41, -5.22, 5.22);
  box(square, lead, 0, 10.56, 35.4, 35.54, -5.28, 5.28);
  round(square, stone, [[2.71, 35.47], [2.71, 39.37], [3.27, 40.06], [3.27, 42.05]], full ? 32 : 10);
  slits(square, 2.71, 35.72, 8, 0.54, 0.87);
  if (full) {
    for (let i = 0; i < 18; i++) {
      const f = radial(square, i * pi / 9, 2.68);
      corbels(f, 1.14, 38.24, 1.63, 0.57, 1);
      patch(f, glass, 0, 0.28, 40.73, 1.32, 0.61);
      if (!(i % 2)) patch(f, iron, 0, 0.46, 37.43, 0.33, 0.06);
    }
    round(square, trim, [[3.21, 39.78], [3.42, 39.92], [3.42, 40.08], [3.27, 40.14]], 36);
  }
  spire(square, 3.65, 41.97, 45, 0.49, slate, 20);
  wing(at(ground, 8.62, 92.6), 4.48, 12.71, 2.4, 10.96, 1.82, [4.04, 8.19], 4);

  // The road turns on a rounded platform outside the red gate.
  const gate = at(ground, -1, 104.4);
  const turn = at(gate, 4.62, -0.4);
  const steps = full ? 28 : 9;
  for (let i = 0; i < steps; i++) {
    const a = radial(turn, pi * (i / steps - 0.5), 0);
    const b = radial(turn, pi * ((i + 1) / steps - 0.5), 0);
    out.quad(joint, a(0, 0, 12.74), b(0, 0, 12.74), b(0, 2.55, 11.92), a(0, 2.55, 11.92), 0.81);
    out.tri(paving, turn(0, 2.55, 0), a(0, 2.55, 11.92), b(0, 2.55, 11.92));
    if (!full) continue;
    out.tri(turf, turn(0, 2.58, 0), a(0, 2.58, 5.19), b(0, 2.58, 5.19), 0.66);
    out.stick(trim, a(0, 2.61, 5.26), b(0, 2.61, 5.26), 0.24, 0.14);
    out.stick(sand, a(0, 2.93, 11.72), b(0, 2.93, 11.72), 0.48, 0.82);
    out.stick(trim, a(0, 3.39, 11.72), b(0, 3.39, 11.72), 0.62, 0.16);
    out.stick(stone, a(0, 2.42, 12.03), b(0, 2.42, 12.03), 0.34, 0.26);
    if (i % 3 === 0) {
      out.stick(paving, a(0, 0.17, 12.68), a(0, 2.34, 11.97), 1.12, 0.96, [0, 1, 0]);
      box(a, trim, 0, 1.28, 2.05, 2.39, 11.81, 12.59);
      box(a, stone, 0, 0.71, 3.35, 3.57, 11.33, 12.09);
    }
  }
  const drive = at(gate, 0, 1.36, -0.28);
  box(drive, paving, 0, 4.76, 2.43, 2.66, -1.4, 4.42);
  if (full) {
    for (const s of sides) {
      box(drive, sand, s * 2.38, 0.25, 2.52, 3.04, 0.59, 4.43);
      box(drive, trim, s * 2.38, 0.35, 3.04, 3.16, 0.59, 4.43);
    }
    const lodge = at(gate, -16.15, -7.4);
    box(lodge, brick, 0, 3.11, 2.36, 5.73, -1.65, 1.61);
    roof(lodge, 1.68, 3.53, 5.73, 6.96);
    arch(at(lodge, 0, -1.65, pi), 0, 2.46, 1.27, 2.12, 0.21, sand, oak);
    box(gate, paving, -16.53, 0.64, 2.38, 3.67, -16.71, -7.56);
    box(gate, trim, -16.53, 0.79, 3.67, 3.85, -16.71, -7.56);
  }
  for (const s of sides) {
    const tower = at(gate, s * 16.05, -0.93);
    round(tower, sand, [[2.54, 3.71], [2.54, 20.54]], full ? 32 : 10);
    round(tower, stone, [[2.94, 0], [2.76, 3.76], [2.54, 4.04]], full ? 32 : 10, 0.86);
    battlements(tower, 2.54, 18.58, 2.91, 14, 0.51, sand);
    spire(tower, 2.19, 20.44, 23.89, 0.47, slate, 14);
    for (const y of [6.31, 11.23, 16.19]) slits(tower, 2.54, y, 4, 0.39, 1.46);
    if (full) {
      for (let j = 0; j < 30; j++) {
        const y = 4.07 + j * 0.48;
        const corner = (i: number, h: number) => radial(tower, (i + (j % 2) / 2) * pi / 12, 2.57)(0, h, 0);
        for (let i = 0; i < 24; i++) {
          out.quad(sand, corner(i, y), corner(i + 1, y), corner(i + 1, y + 0.457), corner(i, y + 0.457),
            0.92 + 0.08 * Math.sin(j * 17 + i * 53));
        }
      }
    }
    const wingWall = at(gate, s * 11.18, 0);
    box(wingWall, brick, 0, 9.82, 2.3, 13.92, -5.94, 0);
    box(wingWall, stone, 0, 9.95, 0.14, 4.09, -6, 0.07, 0.83);
    box(wingWall, slate, 0, 9.84, 13.89, 14.11, -5.97, 0.09);
    for (const f of [wingWall, at(wingWall, 0, -5.94, pi)]) {
      courses(f, 9.82, 4.1, 13.78, 0.29, brick);
      for (const u of [-1.92, 1.56]) {
        const x = u - s * 0.48;
        bay(f, x, 5.53, 1, 0.79, 1.58, sand);
        bay(f, x, 9.57, 2, 0.82, 1.79, sand);
        if (!full) continue;
        patch(f, glass, x, 0.26, 2.79, 0.95, 0.098);
        for (const k of sides) {
          const v = x + k * 0.87;
          out.stick(iron, f(v, 7.76, 0.11), f(v, 8.62, 0.11), 0.083);
          for (const j of sides) out.stick(iron, f(v - 0.23, 8.19 - j * 0.17, 0.11), f(v + 0.23, 8.19 + j * 0.17, 0.11), 0.067);
        }
      }
      if (!full) continue;
      corbels(f, 9.82, 12.58, 1.02, 0.21, 13);
      box(f, sand, 0, 9.82, 13.58, 13.86, 0, 0.26);
      for (let j = -4; j <= 4; j++) box(f, sand, j * 1.09, 0.59, 14.07, 14.71, -0.46, 0);
    }
    box(gate, brick, s * 4.25, 4.15, 2.39, 18.42, -9.1, 0.47);
    box(gate, sand, s * 3.19, 2.04, 2.39, 14.33, -9.16, 1.38);
    box(gate, sand, s * 4.17, 0.85, 2.41, 9.42, 0.31, 2.26);
    const turret = at(gate, s * 3.66, 1.44);
    round(turret, sand, [[0.26, 11.45], [1.22, 12.43], [1.22, 14.38], [0.01, 14.38]], full ? 16 : 6);
    battlements(turret, 1.14, 12.74, 2.25, 8, 0.18, sand);
    for (const y of [5.42, 10.3, 15.24]) arch(at(gate, 0, 0.47), s * 5.16, y, 0.63, 1.29, 0.21, sand);
    const side = at(gate, s * 6.325, -4.315, s * pi / 2);
    for (const x of [-2.69, 0, 2.69]) bay(side, x, 15.37, 1, 0.72, 1.47, sand);
    if (full) {
      courses(side, 9.57, 3.34, 18.41, 0.32, brick);
      const rear = at(gate, 0, -9.11, pi);
      for (const y of [5.42, 10.3, 15.24]) arch(rear, s * 5.16, y, 0.63, 1.29, 0.21, sand);
      for (const f of [at(gate, 0, 0.47), rear]) {
        courses(at(f, s * 5.22, 0), 2.16, 4.03, 18.37, 0.29, brick);
        box(f, sand, s * 5.27, 2.22, 18.14, 18.53, -0.26, 0.19);
        for (let k = 0; k < 3; k++) box(f, sand, s * (4.36 + 0.85 * k), 0.52, 18.53, 19.12, -0.29, 0.16);
      }
      for (let j = 0; j < 33; j++) {
        const y = 2.58 + 0.47 * j;
        box(gate, sand, s * 6.15, j % 2 ? 0.46 : 0.77, y, y + 0.465, 0.05, 0.55);
      }
      for (const f of [at(gate, 0, 1.38), at(gate, 0, -9.16, pi)]) {
        patch(f, glass, s * 2.51, 0.3, 10.24, 0.86, 0.04);
        box(f, trim, s * 2.51, 0.52, 11.1, 11.22, -0.02, 0.17);
      }
    }
  }
  box(gate, sand, 0, 4.37, 8.16, 14.35, -9.16, 1.38);
  box(gate, brick, 0, 4.38, 14.34, 18.42, -9.1, 0.47);
  const segments = full ? 20 : 6;
  for (let j = 0; j < segments; j++) {
    const arc = (k: number, r: number, d: number) => gate(r * Math.cos(pi * k / segments), 6 + r * Math.sin(pi * k / segments), d);
    const a = arc(j, 2.18, 1.38);
    const b = arc(j + 1, 2.18, 1.38);
    const c = arc(j + 1, 2.18, -9.16);
    const d = arc(j, 2.18, -9.16);
    out.quad(joint, d, a, b, c, 0.56);
    out.quad(sand, b, a, [a[0], 8.21, a[2]], [b[0], 8.21, b[2]]);
    out.quad(sand, d, c, [c[0], 8.21, c[2]], [d[0], 8.21, d[2]]);
    if (!full) continue;
    out.quad(trim, a, arc(j, 2.65, 1.52), arc(j + 1, 2.65, 1.52), b, j % 2 ? 0.9 : 0.98);
    out.tri(oak, gate(0, 6, 0.37), arc(j, 2.18, 0.37), arc(j + 1, 2.18, 0.37));
  }
  box(gate, oak, 0, 4.37, 5.74, 6.03, 0.12, 0.37);
  if (full) {
    for (let i = -5; i <= 5; i++) {
      const x = i * 0.38;
      box(gate, iron, x, 0.057, 5.62, 6 + Math.sqrt(4.75 - x * x), 0.36, 0.44);
    }
    for (const y of [6, 6.47, 6.94, 7.41, 7.88]) box(gate, iron, 0, 2 * Math.sqrt(4.75 - (y - 6) ** 2), y, y + 0.06, 0.39, 0.49);
    box(gate, joint, 0, 2.25, 9.04, 10.87, 1.37, 1.55, 0.8);
    for (const y of [8.89, 10.87]) box(gate, sand, 0, 2.52, y, y + 0.17, 1.35, 1.76);
    for (const s of sides) {
      box(gate, trim, s * 2.39, 0.43, 2.45, 6.01, 1.35, 1.52);
      box(gate, sand, s * 2.74, 0.86, 8.03, 8.44, 1.33, 1.61);
      out.stick(sand, gate(s * 4.16, 9.39, 2.11), gate(s * 4.16, 10.62, 0.77), 0.87, 0.31);
      out.stick(sand, gate(s * 0.47, 9.29, 1.62), gate(s * 0.92, 10.34, 1.62), 0.22);
      out.stick(trim, gate(s * 0.89, 10.34, 1.62), gate(s * 0.41, 10.53, 1.62), 0.19);
      patch(gate, joint, s * 2.87, 0.19, 8.92, 0.41, 1.42, 0.54);
    }
    out.tri(sand, gate(-0.59, 10.34, 1.66), gate(0, 9.26, 1.66), gate(0.59, 10.34, 1.66));
    box(gate, sand, 0, 1.15, 10.16, 10.43, 1.55, 1.69);
    for (let j = -2; j <= 2; j++) box(gate, trim, j * 0.2, 0.1, 10.42, 10.68 - Math.abs(j) * 0.048, 1.56, 1.67);
    box(gate, sand, 0, 2.87, 12.28, 14.39, 1.31, 1.78);
    for (const s of sides) box(gate, sand, s * 1.11, 0.65, 11.77, 12.34, 1.37, 1.78);
    arch(at(gate, 0, 1.38), 0, 11.48, 1.46, 0.97, 0.13, sand, joint);
    for (let i = -2; i <= 2; i++) box(gate, sand, i * 1.23, 0.74, 14.32, 15.1, 0.26, 1.38);
  }
  roof(at(gate, 0, -4.32), 4.05, 9.58, 18.42, 23.53, brick, lead);
  if (full) {
    for (const s of sides) {
      const dormer = at(gate, s * 3.53, -4.29, s * pi / 2);
      box(dormer, lead, 0, 1.37, 18.97, 20.24, -1.71, 0.12);
      roof(at(dormer, 0, -0.87), 0.84, 2.21, 20.24, 21.1, lead);
      patch(dormer, glass, 0, 0.86, 19.13, 0.93, 0.16);
    }
  }
  for (const s of sides) {
    const p = s > 0 ? at(gate, 0, 0.5) : at(gate, 0, -9.14, pi);
    for (const k of sides) {
      bay(p, k * 1.35, 15.27, 1, 0.94, 2.05, sand);
      for (let j = 0; j < 5; j++) {
        const x = k * (3.54 - 0.77 * j);
        const y = 18.36 + j * 1.09;
        box(p, sand, x, 0.81, y - 0.15, y + 1.16, -0.43, 0.33);
        if (full) arch(at(p, 0, 0.33), x, y - 0.18, 0.53, 0.87, 0.075, sand, brick);
      }
    }
    box(p, sand, 0, 1.18, 22.91, 24.21, -0.43, 0.33);
    if (full) {
      box(p, sand, 0, 1.07, 19.2, 20.62, -0.04, 0.16);
      patch(p, glass, 0, 0.58, 19.43, 0.96, 0.19);
      out.stick(iron, p(0, 18.15, 0.09), p(0.44, 18.94, 0.44), 0.082);
      out.stick(iron, p(-1.35, 18.63, 0.13), p(1.55, 17.93, 0.13), 0.058);
    }
  }
  return out.done();
}

export const neuschwanstein: Landmark = {
  id: "neuschwanstein",
  name: { en: "Neuschwanstein Castle", ja: "ノイシュヴァンシュタイン城" },
  place: { en: "Bavaria, Germany", ja: "ドイツ・バイエルン州" },
  year: 1886,
  height: 65,
  heights: { architectural: 65 },
  heightSource: {
    en: "English Wikipedia gives 65 m from the foot of the palace’s northern stair tower to its tip.",
    ja: "ウィキペディア英語版によると、宮殿の北側にある階段の塔は、根元から先端まで65mです。",
  },
  at: { lon: 10.74944444, lat: 47.5575 },
  turn: 163,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by C.Stadler/Bwag (talk / email) (CC BY-SA 4.0), AuHaidhausen (CC BY 4.0), Unknown authorUnknown author (Public domain), Hedwig Storch (CC BY-SA 3.0), Jeff Wilcox (CC BY 2.0), Valerio Bruscianelli (CC BY-SA 4.0), Denis Lintner (CC BY 3.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのC.Stadler/Bwag (talk / email)（CC BY-SA 4.0）、AuHaidhausen（CC BY 4.0）、Unknown authorUnknown author（パブリックドメイン）、Hedwig Storch（CC BY-SA 3.0）、Jeff Wilcox（CC BY 2.0）、Valerio Bruscianelli（CC BY-SA 4.0）、Denis Lintner（CC BY 3.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "The photographs show the red gatehouse, the wings along the courtyards, the bend in the palace roof and the distinct shapes of the towers.",
      ja: "写真を見ながら、赤い門、中庭に沿って並ぶ建物、宮殿の屋根の曲がり方、それぞれの塔の形をなぞりました。",
    },
  },
  tags: ["castle", "palace", "monument", "germany"],
  status: "real",
  setting: { surroundings: "rock", light: "flood", lamp: "#8caaff" },
  build,
};
