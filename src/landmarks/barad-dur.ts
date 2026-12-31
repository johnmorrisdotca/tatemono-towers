import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

const rock = "baradDurBasalt";
const stone = "baradDurAshlar";
const iron = "baradDurIron";
const scale = "baradDurScale";
const edge = "baradDurEdge";
const rust = "baradDurOxide";
const soot = "baradDurSoot";
const glass = "baradDurGlass";
const ember = "baradDurEmber";
const fire = "baradDurFire";
const height = 720;
const pi = Math.PI;
const signs = [-1, 1];
type Pair = readonly [number, number];
type Face = (u: number, y: number, d: number) => Vec3;
type Course = readonly [y: number, radius: number, material: MaterialName];

function face(x: number, z: number, angle: number): Face {
  const s = Math.sin(angle);
  const c = Math.cos(angle);
  return (u, y, d) => [x + c * u + s * d, y, z - s * u + c * d];
}

function diff(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function grain(i: number): number {
  const v = Math.sin(91.318 * i + 0.76) * 7431.11;
  return v - Math.floor(v);
}

function drum(out: Builder, x: number, z: number, n: number, y: number, r: number, courses: readonly Course[], lid: MaterialName | false): void {
  const t = Math.tan(pi / n);
  for (let i = 0; i < n; i++) {
    const p = face(x, z, i * 2 * pi / n);
    let a = y;
    let b = r;
    for (const [h, d, m] of courses) {
      out.quad(m, p(-b * t, a, b), p(b * t, a, b), p(d * t, h, d), p(-d * t, h, d), d > b ? 0.73 : 1);
      a = h;
      b = d;
    }
    if (lid) out.tri(lid, [x, a, z], p(-b * t, a, b), p(b * t, a, b), 0.87);
  }
}

// Folded iron vanes grow out of the arrises of the towers.
function vane(out: Builder, p: Face, y: number, d: number, w: number, depth: number, top: number, reach: number, full: boolean): void {
  const section: Pair[] = full
    ? [[-1, 0], [-0.6, 0.72], [0, 1], [0.6, 0.72], [1, 0], [0, -0.86]]
    : [[-1, 0], [0, 1], [1, 0], [0, -0.86]];
  const ring = (h: number, r: number, k: number) => section.map(([u, v]) => p(u * w * k, h, r + v * depth * k));
  const foot = ring(y, d, 1);
  const knee = ring(y + (top - y) * 0.57, d + (reach - d) * 0.38, 0.68);
  const tip = p(0, top, reach);
  for (let i = 0; i < section.length; i++) {
    const j = (i + 1) % section.length;
    const m = i === 1 ? edge : i === 0 || i === 3 ? scale : iron;
    if (full) {
      out.tri(scale, p(0, y, d), foot[j]!, foot[i]!, 0.52);
      out.quad(m, foot[i]!, foot[j]!, knee[j]!, knee[i]!, 0.84);
      out.tri(m, knee[i]!, knee[j]!, tip);
    } else out.tri(m, foot[i]!, foot[j]!, tip);
  }
}

function bay(out: Builder, p: Face, a: number, b: number, r: number, s: number, t: number, key: number, blind: boolean): void {
  const h = b - a;
  const point = (u: number, v: number, depth = 0) => {
    const d = r + (s - r) * v;
    return p(u * t * d, a + h * v, d + depth);
  };
  const tone = 0.88 + 0.12 * grain(key);
  const m = a < 143 ? stone : iron;
  const patch = (l: number, bottom: number, right: number, top: number, k: number) =>
    out.quad(m, point(l, bottom), point(right, bottom), point(right, top), point(l, top), k);
  if (blind) {
    const seam = grain(key + 7) * 0.65;
    patch(-1, 0, seam, 0.5, tone);
    patch(seam, 0, 1, 0.5, tone * 0.91);
    patch(-1, 0.5, -seam, 1, tone * 0.9);
    patch(-seam, 0.5, 1, 1, tone * 1.04);
  } else {
    const q = Math.min(0.36, 2.45 / (t * r));
    const deep = Math.min(2.1, h * 0.16);
    patch(-1, 0, 1, 0.21, tone * 0.95);
    patch(-1, 0.79, 1, 1, tone * 0.83);
    for (const sign of signs) {
      const l = sign < 0 ? -1 : q;
      const u = sign < 0 ? -q : 1;
      patch(l, 0.21, u, 0.51, tone * (1 + sign * 0.04));
      patch(l, 0.51, u, 0.79, tone * (1 - sign * 0.04));
    }
    const a0 = point(-q, 0.21);
    const a1 = point(q, 0.21);
    const a2 = point(q, 0.79);
    const a3 = point(-q, 0.79);
    const half = q * 0.65 * t * s;
    const jamb = (u: number, v: number) => p(u, a + h * v, r + (s - r) * v - deep);
    const b0 = jamb(-half, 0.28);
    const b1 = jamb(half, 0.28);
    const b2 = jamb(half, 0.74);
    const b3 = jamb(-half, 0.74);
    out.quad(edge, a0, a1, b1, b0, 0.71);
    out.quad(scale, a1, a2, b2, b1, 0.69);
    out.quad(soot, a2, a3, b3, b2);
    out.quad(scale, a3, a0, b0, b3, 0.59);
    const lit = grain(key + 5) > (a < 145 ? 0.56 : 0.76);
    out.pane(lit ? ember : glass, b0, diff(b1, b0), diff(b3, b0), lit ? 0.52 + grain(key + 3) * 0.47 : 0.88);
    if (lit) out.stick(iron, point(0, 0.26, -deep + 0.2), point(0, 0.76, -deep + 0.2), 0.24, 0.22);
    out.tri(rust, point(-q, 0.21, 0.04), point(-q * 0.84, 0.02, 0.04), point(-q * 0.4, 0.21, 0.04), 0.62);
  }
  out.quad(scale, point(-1, 0.97, 0.05), point(1, 0.97, 0.05), point(1, 1, 0.05), point(-1, 1, 0.05), 0.63);
}

function shaft(out: Builder, full: boolean, x: number, z: number, n: number, y: number, r: number, top: number, s: number, rows: number): void {
  const main = n === 12;
  const t = Math.tan(pi / n);
  const lip = main ? 10 : s * 0.26;
  const neck = top - lip * 1.65;
  if (!full) {
    if (main) {
      const crown = top === 562;
      drum(out, x, z, 6, y, r, [
        [neck, s, iron], [crown ? 575 : top, crown ? 47 : s + lip, scale],
      ], stone);
    } else {
      drum(out, x, z, 4, y, r * 0.9, [[top, s, y === 0 ? stone : iron]], false);
    }
    return;
  }
  {
    for (let i = 0; i < n; i++) {
      const p = face(x, z, i * 2 * pi / n);
      for (let j = 0; j < rows; j++) {
        const a = y + (neck - y) * j / rows;
        const b = y + (neck - y) * (j + 1) / rows;
        const u = r + (s - r) * j / rows;
        const v = r + (s - r) * (j + 1) / rows;
        bay(out, p, a, b, u, v, t, i * 71 + j + x + y, (j + i % 2) % 4 === 0);
        if (j % 4 !== 3) continue;
        out.stick(scale, p(-v * t, b, v), p(v * t, b, v), 2.3, 2.1);
        if (main) {
          for (const sign of signs) {
            const u = sign * v * t * 0.52;
            out.stick(rust, p(u, b, v + 1), p(u, b, v + 1.6), 0.91);
          }
        }
      }
      for (const sign of signs) {
        const k = sign * 0.69;
        const a = p(k * t * r, y, r - 0.22);
        const b = p(k * t * s, neck, s - 0.22);
        out.rib(main ? iron : scale, a, b, s * 0.064, lip * 0.47, diff(p(0, 0, 1), p(0, 0, 0)));
        out.stick(iron, p(k * t * s, neck - lip, s - 0.3), p(k * t * s, neck + lip, s + lip * 0.91), lip * 0.44, lip * 0.46);
      }
    }
    drum(out, x, z, n, neck, s, [
      [neck + lip * 0.15, s + 0.5, scale], [top - lip * 0.68, s + lip, iron],
      [top - lip * 0.52, s + lip, edge], [top - lip * 0.44, s + lip * 0.81, scale],
      [top - lip * 0.12, s + lip * 0.81, scale], [top, s + lip, edge],
    ], stone);
  }
  for (let i = 0; i < n; i++) {
    const p = face(x, z, (2 * i + 1) * pi / n);
    const k = 1 / Math.cos(pi / n);
    vane(out, p, y, r * k - 1, r * 0.135, r * 0.24, top + lip * 2, (s + lip) * k + lip * 0.45, full);
    const wall = face(x, z, 2 * i * pi / n);
    const radius = s + lip * 0.91;
    const span = radius * t;
    const count = main ? 3 : 2;
    for (let j = 0; j < count; j++) {
      const u = span * ((j + 0.5) * 2 / count - 1);
      const w = span * 0.63 / count;
      const foot = wall(u - w, top - 0.4, radius - 1.7);
      out.block(iron, foot, diff(wall(u + w, top - 0.4, radius - 1.7), foot), [0, lip * 0.88, 0], diff(wall(u - w, top - 0.4, radius + 0.42), foot), 0.94);
      if (main) out.stick(edge, wall(u - w, top + 8, radius), wall(u + w, top + 8, radius), 3.2, 1.2);
    }
  }
}

// The lowest tier bears against twelve sloping spurs of masonry.
function buttresses(out: Builder): void {
  for (let i = 0; i < 12; i++) {
    const p = face(0, 0, (i + 0.5) * pi / 6);
    const courses = [[56, 74, 108, 13], [124, 70, 100, 12], [151, 66, 88, 9], [282, 55, 63, 4]] as const;
    let last: Vec3[] | undefined;
    for (const [y, back, front, w] of courses) {
      const next = [p(-w, y, back), p(-w, y, front - w * 0.55), p(0, y, front), p(w, y, front - w * 0.55), p(w, y, back)];
      if (last) {
        for (let j = 0; j < 4; j++) {
          out.quad(y <= 151 ? stone : iron, last[j]!, last[j + 1]!, next[j + 1]!, next[j]!, j === 0 || j === 3 ? 0.72 : 1);
        }
        out.stick(scale, last[2]!, next[2]!, w * 0.62, 2.7);
        for (const j of [1, 3]) out.stick(iron, last[j]!, next[j]!, 2.3);
      }
      last = next;
    }
    for (const sign of signs) {
      out.stick(edge, p(0, 124, 100), p(sign * 12, 124, 93.4), 1.6, 2.1);
      out.stick(scale, p(sign * 12, 124, 93.4), p(sign * 12, 124, 70), 2.4, 3);
    }
  }
}

// Covered landings carry the iron walks between the keep and the watchtowers.
function crossing(out: Builder, full: boolean, x: number, z: number, radius: number, top: number, y: number): void {
  const p = face(0, 0, Math.atan2(x, z));
  const length = Math.hypot(x, z);
  const r = radius * (1 - 0.34 * (y - 56) / (top - 56 - radius * 0.66 * 0.26 * 1.65));
  const a = y === 307 ? 46 : 57;
  const b = length - r + 4;
  if (!full) {
    out.quad(iron, p(-7, y, b), p(7, y, b), p(7, y, a), p(-7, y, a));
    out.quad(scale, p(7, y - 16, b), p(7, y - 16, a), p(7, y, a), p(7, y, b));
    out.quad(scale, p(-7, y - 16, a), p(-7, y - 16, b), p(-7, y, b), p(-7, y, a));
    out.quad(soot, p(-7, y - 16, a), p(7, y - 16, a), p(7, y - 16, b), p(-7, y - 16, b));
    return;
  }
  drum(out, x, z, 8, y - 12, r, [[y - 4, r + 6, scale], [y, r + 6, iron]], stone);
  const middle = (a + b) / 2;
  out.block(iron, p(-7, y - 5, a), diff(p(7, y - 5, a), p(-7, y - 5, a)), [0, 5, 0], diff(p(0, 0, b), p(0, 0, a)));
  for (const s of signs) {
    const v = s * 5.8;
    out.stick(scale, p(v, y - 37, a), p(v, y - 4, middle + 3), 4, 4);
    out.stick(scale, p(v, y - 4, middle - 3), p(v, y - 37, b), 4, 4);
    out.stick(edge, p(v, y + 4, a), p(v, y + 4, b), 1.1);
    for (let j = 0; j < 10; j++) {
      const d = a + (b - a) * j / 10;
      out.stick(iron, p(v, y, d), p(v, y + 4, d), 1.3);
      out.stick(iron, p(v, y, d), p(v, y + 4, d + (b - a) / 10), 0.75);
    }
    for (const d of [a, b]) {
      out.stick(iron, p(v, y - 19, (middle + d) / 2), p(v, y - 4, (middle + d) / 2), 2);
    }
  }
  drum(out, x, z, 8, y - 3, r + 6, [[y - 2, r + 6.5, edge], [y - 1, r + 6, iron]], false);
}

function bastion(out: Builder, full: boolean, x: number, z: number, y: number, radius: number, top: number, high: boolean): void {
  const n = full ? 8 : 4;
  const r = radius * (high ? 0.66 : 0.79);
  shaft(out, full, x, z, n, y, radius, top, r, Math.ceil((top - y) / 15));
  const h = top + r * (high ? 1.85 : 0.69);
  if (full) {
    drum(out, x, z, n, top, r * 0.91, [
      [top + 2, r * 0.91, scale], [top + 3, r * 0.84, edge],
      [top + (h - top) * 0.66, r * 0.46, iron], [h - 1, r * 0.23, scale], [h, r * 0.23, rust],
    ], iron);
    for (let i = 0; i < n; i++) {
      const p = face(x, z, (2 * i + 1) * pi / n);
      out.stick(edge, p(0, top + 2, r), p(0, top + (h - top) * 0.66, r * 0.5), 0.64, 0.64);
    }
  } else {
    const tip: Vec3 = [x, high ? h + r * 1.47 : h, z];
    for (let i = 0; i < n; i++) {
      const p = face(x, z, i * pi / 2);
      out.tri(scale, p(-r, top, r), p(r, top, r), tip);
    }
    return;
  }
  if (high) vane(out, face(x, z, 0), h - 2, 0, r * 0.25, r * 0.25, h + r * 1.47, 0, full);
  for (let i = 0; i < n; i += high ? 2 : 3) {
    const p = face(x, z, (2 * i + 1) * pi / n);
    vane(out, p, top - 2, r * 1.12, r * 0.21, r * 0.26, top + r * (high ? 1.48 : 1.02), r * 1.46, full);
  }
}

// The west doors and the upper lookout share a deep, shouldered opening.
function portal(out: Builder, p: Face, full: boolean, gate: boolean): void {
  const w = gate ? 38 : 41 * Math.tan(pi / 6);
  const d = gate ? 174 : 41;
  const a = gate ? 46 : 575;
  const h = gate ? 83 : 61;
  const depth = gate ? 20 : 8;
  const point = (u: number, v: number, k: number) => p(u * w, a + v * h, d - depth * k);
  if (!full) {
    const foot = gate ? 0 : 0.12;
    const width = gate ? 0.66 : 0.78;
    const l = point(-width, foot, 0);
    const r = point(width, foot, 0);
    const t = point(0.42, 0.8, 0);
    const u = point(-0.42, 0.8, 0);
    if (!gate) out.quad(scale, point(-1, 0, 0), point(1, 0, 0), r, l);
    out.quad(iron, point(-1, 0, 0), l, u, point(-1, 1, 0));
    out.quad(iron, r, point(1, 0, 0), point(1, 1, 0), t);
    out.quad(scale, u, t, point(1, 1, 0), point(-1, 1, 0), 0.76);
    out.quad(gate ? soot : ember, l, r, t, u);
    return;
  }
  const ring = (u: number, base: number, spring: number, crown: number, head: number, k: number) => [
    point(-u, base, k), point(u, base, k), point(u, spring, k), point(head, crown, k), point(-head, crown, k), point(-u, spring, k),
  ];
  let last = ring(1, 0, 0.65, 1, 1, 0);
  const course = (next: Vec3[], m: MaterialName, shade: number) => {
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6;
      if (i === 0 && gate && last[i]![2] === next[i]![2]) continue;
      out.quad(m, last[i]!, last[j]!, next[j]!, next[i]!, i === 3 ? shade * 0.63 : shade);
    }
    last = next;
  };
  const sill = gate ? 0 : 0.11;
  const opening = gate ? 0.66 : 0.81;
  course(ring(opening + 0.16, sill * 0.6, 0.65, 0.92, 0.33, 0), iron, 0.91);
  course(ring(opening + 0.1, sill * 0.78, 0.64, 0.89, 0.3, -0.17), edge, 0.93);
  course(ring(opening + 0.05, sill * 0.88, 0.62, 0.86, 0.28, -0.17), scale, 1);
  course(ring(opening, sill, 0.61, 0.83, 0.25, 0), iron, 1);
  course(ring(opening - 0.08, sill, 0.58, 0.76, 0.2, 1), scale, 0.63);
  const m = gate ? soot : ember;
  out.quad(m, last[0]!, last[1]!, last[2]!, last[5]!);
  out.quad(m, last[5]!, last[2]!, last[3]!, last[4]!);
  if (!gate) {
    out.quad(fire, point(-0.48, 0.12, 0.97), point(0.48, 0.12, 0.97), point(0.17, 0.75, 0.97), point(-0.17, 0.75, 0.97));
  }
  const bars = gate ? 10 : 3;
  for (let j = -bars; j <= bars; j++) {
    const u = j * (opening - 0.09) / bars;
    const v = 0.76 - Math.max(0, Math.abs(u) - 0.2) * 0.18 / (opening - 0.28);
    out.stick(gate ? iron : scale, point(u, sill, 0.94), point(u, v + 0.01, 0.94), gate ? 1.01 : 0.57, gate ? 1.01 : 0.57);
  }
  for (const v of gate ? [0.05, 0.21, 0.37, 0.53] : [0.3, 0.56]) {
    out.stick(iron, point(-opening + 0.05, v, 0.89), point(opening - 0.05, v, 0.89), 1, gate ? 1.7 : 0.46);
    if (gate) {
      for (let j = -8; j <= 8; j++) {
        out.stick(rust, point(j * 0.055, v, 0.87), point(j * 0.055, v, 0.84), 0.65);
      }
    }
  }
  for (const sign of signs) {
    if (gate) {
      out.stick(edge, point(sign * 0.56, 0.05, 0.85), point(sign * 0.02, 0.53, 0.85), 1.8, 2);
      out.stick(iron, point(sign * 0.025, 0, 0.83), point(sign * 0.025, 0.76, 0.83), 1.7);
      for (const v of [0.13, 0.29, 0.45]) {
        out.stick(rust, point(sign * 0.58, v, 0.91), point(sign * 0.19, v, 0.91), 2.1, 2.4);
        out.stick(edge, point(sign * 0.565, v - 0.035, 0.9), point(sign * 0.565, v + 0.035, 0.9), 2.6);
      }
    }
    for (let j = 1; j < 9; j++) {
      const u = sign * (opening + 0.075);
      out.stick(rust, point(u, j * 0.07, -0.16), point(u, j * 0.07, -0.21), w * 0.028);
    }
  }
}

function summit(out: Builder, full: boolean): void {
  if (full) drum(out, 0, 0, 12, 562, 37, [[571, 49, scale], [575, 49, edge]], stone);
  for (let i = 0; i < 6; i++) {
    const p = face(0, 0, i * pi / 3);
    portal(out, p, full, false);
    const blade = face(0, 0, (i + 0.5) * pi / 3);
    const tip = [700, 712, 690, height, 706, 685][i]!;
    vane(out, blade, 557, 40, 11, 13, tip, 72, full);
    if (!full) {
      const w = 41 * Math.tan(pi / 6);
      out.tri(scale, p(-w, 636, 41), p(w, 636, 41), [0, 659, 0]);
      continue;
    }
    vane(out, p, 637, 44, 7, 8, i % 2 ? 690 : 674, 53, full);
    for (const sign of signs) {
      out.stick(edge, p(sign * 21, 574, 41), p(sign * 21, 636, 41), 1.8);
      out.stick(iron, p(sign * 16, 575, 43), p(sign * 13, 580, 52), 3.5);
      out.stick(iron, p(0, 648, 46), p(sign * 28, 665, 49), 3.5, 4.5);
      out.stick(edge, p(sign * 3, 649, 48), p(sign * 28, 665, 51), 0.9);
      out.stick(scale, p(sign * 13, 645, 46), p(sign * 13, 657, 47), 2.8);
    }
    out.stick(iron, p(-17, 580, 48), p(17, 580, 48), 11, 2.2);
    out.stick(edge, p(-17, 581, 53), p(17, 581, 53), 1.6);
    for (let j = -2; j <= 2; j++) {
      out.stick(scale, p(j * 7, 646, 46), p(j * 2, 659, 10), 1.4);
      out.stick(rust, p(j * 7, 640, 46), p(j * 7, 640, 48), 1.7);
    }
  }
  if (full) {
    drum(out, 0, 0, 6, 636, 41, [[640, 46, iron], [646, 46, edge], [659, 10, scale]], iron);
    drum(out, 0, 0, 6, 641, 46, [[642, 47, rust], [644, 46, iron]], false);
  }
}

const plan: Pair[] = [
  [-54, 134], [54, 134], [131, 109], [179, 31], [155, -88], [85, -154],
  [0, -176], [-85, -154], [-155, -88], [-179, 31], [-131, 109],
];

function curtain(out: Builder, full: boolean): void {
  out.prism(full ? rock : stone, plan, 0, full ? 56 : 72, { top: stone });
  for (let i = 0; i < plan.length; i++) {
    const [x, z] = plan[i]!;
    if (!full && i !== 3 && i !== 9) continue;
    const [u, v] = plan[(i + 1) % plan.length]!;
    const length = Math.hypot(u - x, v - z);
    const p = face(x, z, Math.atan2(z - v, u - x));
    const block = (m: MaterialName, l: number, r: number, a: number, b: number, back: number, front: number) => {
      const o = p(l, a, back);
      out.block(m, o, diff(p(r, a, back), o), [0, b - a, 0], diff(p(l, a, front), o));
    };
    if (full) {
      block(stone, 0, length, 0, 72, -13, 1);
      block(scale, 0, length, 64, 68, -4, 3);
      block(edge, 0, length, 68, 69, -3, 3.4);
      block(iron, 0, length, 69, 73, -2, 2.7);
      const bays = Math.ceil(length / 13);
      const step = length / bays;
      for (let j = 0; j < bays; j++) {
        const a = j * step;
        const b = a + step;
        for (let k = 0; k < 12; k++) {
          const l = j === 0 ? a : a + (k % 2 ? 0.28 : 0) * step;
          const r = Math.min(length, b + (k % 2 ? 0.28 : 0) * step);
          out.pane(stone, p(l, k * 5 + 0.08, 1.1), diff(p(r - 0.09, 0, 0), p(l, 0, 0)), [0, 4.82, 0], 0.72 + 0.26 * grain(17 * j + k));
        }
        if (j % 2 === 1) {
          out.stick(iron, p(a, 1, 7), p(a, 65, 1.8), 4.8, 5.2, diff(p(0, 0, 1), p(0, 0, 0)));
          vane(out, face(...[p(a, 0, 0)[0], p(a, 0, 0)[2], Math.atan2(z - v, u - x)] as const), 66, 1, 2, 2.4, 84, 4, true);
        }
        for (const y of [40, 54]) {
          const mid = (a + b) / 2;
          out.pane(soot, p(mid - 1.2, y, 1.2), diff(p(2.4, 0, 0), p(0, 0, 0)), [0, 5, 0]);
          out.pane(grain(y + j * 3) > 0.66 ? ember : glass, p(mid - 0.52, y + 0.5, 1.25), diff(p(1.04, 0, 0), p(0, 0, 0)), [0, 4.1, 0]);
          block(scale, mid - 1.7, mid + 1.7, y + 5, y + 5.8, 0.88, 2.24);
        }
        for (const l of [a, a + step / 2]) {
          block(iron, l, l + step * 0.31, 72, 76, -1.3, 2.6);
          block(scale, l, l + step * 0.31, 61, 65, 0.8, 3.3);
        }
      }
    }
    if (i === 5) {
      const mid = length / 2;
      block(stone, mid - 18, mid + 18, 0, 94, -6, 14);
      block(scale, mid - 20, mid + 20, 93, 99, -7, 16);
      block(soot, mid - 9, mid + 9, 53, 81, 13, 14.5);
      const a = p(mid - 10, 53, 14);
      const b = p(mid + 10, 53, 14);
      const c = p(mid + 10, 0, 92);
      const d = p(mid - 10, 0, 92);
      out.quad(stone, d, c, b, a);
      out.tri(rock, c, p(mid + 10, 0, 14), b);
      out.tri(rock, p(mid - 10, 0, 14), d, a);
      if (full) {
        for (const s of signs) {
          const u = mid + s * 10;
          out.stick(iron, p(u, 53, 15), p(u, 80, 15), 3);
          out.stick(iron, p(u, 80, 15), p(mid, 88, 15), 3);
          out.stick(scale, p(u, 54, 14), p(u, 1, 92), 2);
          block(ember, u - 1, u + 1, 65, 70, 16, 17);
        }
        for (let j = -4; j <= 4; j++) block(iron, mid + 2 * j - 0.43, mid + 2 * j + 0.43, 53, 81, 14, 15);
        for (let j = -3; j <= 3; j++) block(iron, mid + 5 * j - 1.5, mid + 5 * j + 1.5, 99, 104, 11, 16);
      }
    }
    if (i >= 2) bastion(out, full, x, z, 0, i % 3 === 0 ? 23 : 18, 94 + (i * 17) % 41, false);
  }
  for (const sign of signs) bastion(out, full, sign * 55, 150, 0, 24, 166, false);
  if (!full) {
    out.box(iron, [-38, 0, 132], [38, 129, 174], 1, "+z -y");
    out.quad(stone, [-38, 0, 174], [38, 0, 174], [38, 46, 174], [-38, 46, 174]);
    portal(out, face(0, 0, 0), false, true);
    return;
  }
  out.box(stone, [-38, 0, 132], [38, 46, 174]);
  out.box(iron, [-38, 46, 132], [38, 129, 153]);
  for (const s of signs) {
    out.box(iron, [s * 35 - 3, 46, 153], [s * 35 + 3, 129, 173.9]);
    if (full) {
      const x = s * 34;
      out.stick(scale, [x, 1, 184], [x, 101, 174], 9, 8);
      out.box(iron, [x - 5, 42, 173], [x + 5, 50, 186]);
      out.box(ember, [x - 3, 50, 177], [x + 3, 59, 185]);
      out.box(scale, [x - 4, 59, 175], [x + 4, 62, 186]);
      for (const j of [-2, 0, 2]) out.stick(iron, [x + j, 50, 185], [x + j, 59, 185], 0.75);
    }
  }
  portal(out, face(0, 0, 0), full, true);
  out.box(scale, [-40, 129, 131], [40, 136, 178]);
  if (full) {
    out.box(edge, [-40, 131, 130], [40, 133, 179]);
    for (let j = -5; j <= 5; j++) {
      out.box(iron, [j * 6 - 2, 136, 171], [j * 6 + 2, 143, 178]);
      vane(out, face(j * 6, 175, 0), 142, 0, 2, 3, 162 - Math.abs(j) * 2.7, 6, true);
    }
  }
}

function bridge(out: Builder, full: boolean): void {
  if (!full) {
    out.quad(iron, [-22, 46, 330], [22, 46, 330], [22, 46, 174], [-22, 46, 174]);
    for (const z of [174, 252]) {
      const arch: Pair[] = [[z, 0], [z + 10, 0], [z + 39, 34], [z + 68, 0], [z + 78, 0]];
      for (let i = 1; i < arch.length; i++) {
        const [a, h] = arch[i - 1]!;
        const [b, k] = arch[i]!;
        out.quad(iron, [22, k, b], [22, h, a], [22, 46, a], [22, 46, b]);
        out.quad(iron, [-22, h, a], [-22, k, b], [-22, 46, b], [-22, 46, a]);
        if (h || k) out.quad(soot, [-22, h, a], [22, h, a], [22, k, b], [-22, k, b]);
      }
    }
    out.quad(stone, [-22, 0, 420], [22, 0, 420], [22, 46, 330], [-22, 46, 330]);
    out.tri(stone, [22, 0, 420], [22, 0, 330], [22, 46, 330]);
    out.tri(stone, [-22, 0, 330], [-22, 0, 420], [-22, 46, 330]);
    return;
  }
  out.box(iron, [-22, 40, 174], [22, 46, 330]);
  for (const z of [174, 252, 330]) {
    out.prism(stone, [[-19, z - 5], [19, z - 5], [24, z], [19, z + 5], [-19, z + 5], [-24, z]], 0, 41, { flare: 1.21 });
    if (full) {
      for (const y of [6, 32, 38]) out.box(scale, [-22, y, z - 6], [22, y + 1.5, z + 6]);
    }
  }
  for (const s of signs) {
    const x = s * 19;
    out.box(scale, [x - 1.6, 46, 174], [x + 1.6, 49, 330]);
    for (const z of [174, 252]) {
      const steps = 16;
      const arch = (j: number): Vec3 => {
        const u = 2 * j / steps - 1;
        return [x, 37 - 28 * u * u, z + 39 * (u + 1)];
      };
      for (let j = 0; j < steps; j++) {
        const a = arch(j);
        const b = arch(j + 1);
        out.stick(iron, a, b, 5.4, 5.6);
        out.stick(edge, [x + s * 2.7, a[1], a[2]], [x + s * 2.7, b[1], b[2]], 0.74, 1.25);
        out.stick(iron, a, [x, 42, a[2]], 1.12, 1);
        out.stick(scale, a, [x, 42, b[2]], 0.82, 0.86);
        if (s > 0 && j % 2 === 0) out.stick(scale, a, [-x, a[1], a[2]], 1.32, 1.32);
      }
      for (let i = 0; i < 12; i++) {
        const u = z + i * 6.5;
        out.stick(edge, [x, 48, u], [x, 52, u], 0.87);
        out.stick(iron, [x, 49, u], [x, 52, u + 6.5], 0.58);
        out.stick(iron, [x, 52, u], [x, 49, u + 6.5], 0.58);
        out.stick(rust, [s * 22, 43, u], [s * 22.8, 43, u], 0.85);
      }
      out.stick(edge, [x, 52, z], [x, 52, z + 78], 0.86);
      out.stick(edge, [s * 22, 45, z], [s * 22, 45, z + 78], 1.3);
    }
    if (full) {
      for (const z of [179, 252, 330]) {
        out.box(iron, [x - 2.3, 45, z - 2.3], [x + 2.3, 60, z + 2.3]);
        out.box(ember, [x - 1.8, 60, z - 1.8], [x + 1.8, 65, z + 1.8]);
        vane(out, face(x, z, 0), 65, 0, 2.5, 2.5, 77, 0, true);
      }
    }
    out.stick(iron, [x, 47, 330], [x, 2, 420], 3.4, 3.2);
  }
  const steps = 180;
  for (let i = 0; i < 52; i++) {
    out.pane(stone, [-17.3, 46.05, 177 + 3 * i], [34.6, 0, 0], [0, 0, -2.92], 0.72 + grain(i) * 0.21);
  }
  for (let i = 0; i < steps; i++) {
    const y = 46 * (1 - i / steps);
    const z = 330 + 90 * i / steps;
    out.box(stone, [-18, 0, z], [18, y, z + 0.5], 0.76 + 0.18 * grain(i), "-y -z");
  }
}

// The ash ridge runs east behind the fortress.
function spur(out: Builder, full: boolean): void {
  if (!full) {
    const peak: Vec3 = [-65, 91, -202];
    const ridge: Pair[] = [[-158, -132], [88, -132], [40, -265], [-14, -361], [-110, -265]];
    for (let i = 0; i < ridge.length; i++) {
      const [x, z] = ridge[i]!;
      const [u, v] = ridge[(i + 1) % ridge.length]!;
      out.tri(rock, [x, 0, z], [u, 0, v], peak, 0.8);
    }
    return;
  }
  const ridge = [
    [-132, -35, 123, 72], [-177, -46, 101, 65], [-202, -52, 90, 91],
    [-239, -41, 83, 67], [-265, -36, 65, 76], [-301, -19, 54, 39], [-344, -14, 27, 8],
  ] as const;
  let previous: Vec3[] | undefined;
  for (const [z, x, w, h] of ridge) {
    const line: Vec3[] = [[x - w, 0, z], [x - w * 0.65, h * 0.54, z], [x - 13, h, z],
      [x + 9, h * 0.87, z], [x + w * 0.53, h * 0.68, z], [x + w, 0, z]];
    if (previous) {
      for (let j = 0; j < line.length - 1; j++) {
        out.tri(rock, previous[j]!, previous[j + 1]!, line[j]!, 0.62 + 0.28 * grain(z + j));
        out.tri(rock, line[j]!, previous[j + 1]!, line[j + 1]!, 0.76 + 0.22 * grain(z - j));
      }
    }
    previous = line;
  }
  if (previous) {
    for (let j = 0; j < previous.length - 1; j++) out.tri(rock, previous[j]!, previous[j + 1]!, [-14, 0, -361], 0.7);
  }
  const count = 102;
  for (let i = 0; i < count; i++) {
    const rear = i % 3 === 0;
    const a = (i % 2 ? 1 : -1) * (0.53 + grain(i + 2) * 2.08);
    const k = i / count;
    const x = rear ? -19 - grain(i) * 105 * (1 - k) : Math.sin(a) * (175 + grain(i) * 19);
    const z = rear ? -151 - k * 179 : Math.cos(a) * 163;
    const h = rear ? 18 + (1 - k) * (52 + grain(i + 4) * 58) : 14 + grain(i + 31) * 43;
    const radius = rear ? 39 - k * 17 : 19 + grain(i + 13) * 23;
    const n = 7;
    const vertex = (j: number, level: number): Vec3 => {
      const b = j * 2 * pi / n + i;
      const r = radius * (0.77 + 0.26 * grain(j + i * 5)) * (1 - level * 0.39);
      const y = level === 0 ? 0 : h * (level === 1 ? 0.4 : 0.8) * (0.76 + 0.37 * grain(j + i * 8));
      return [x + Math.sin(b) * r + level * 1.6, y, z + Math.cos(b) * r - level * 2];
    };
    for (let j = 0; j < n; j++) {
      const l = (j + 1) % n;
      const tone = 0.59 + grain(j * 9 + i) * 0.38;
      out.quad(rock, vertex(j, 0), vertex(l, 0), vertex(l, 1), vertex(j, 1), tone * 0.83);
      out.tri(rock, vertex(j, 1), vertex(l, 1), vertex(l, 2), tone);
      out.tri(rock, vertex(j, 1), vertex(l, 2), vertex(j, 2), tone * 0.9);
      out.tri(rock, vertex(j, 2), vertex(l, 2), [x + 3, h, z - 4], tone);
    }
  }
}

function foundries(out: Builder): void {
  for (let i = 0; i < 12; i++) {
    if (i === 1 || i === 6 || i === 8 || i === 10) continue;
    const p = face(0, 0, (i + 0.5) * pi / 6);
    const length = i === 0 || i === 11 ? 123 : 143;
    const h = 96 + (i * 7) % 21;
    const o = p(-15, 55, 78);
    out.block(stone, o, diff(p(15, 55, 78), o), [0, h - 55, 0], diff(p(-15, 55, length), o));
    out.tri(scale, p(16, h, 78), p(-16, h, 78), p(0, h + 12, 78));
    for (const s of signs) {
      const a = p(s * 16, h, 78);
      const b = p(s * 16, h, length + 1);
      const c = p(0, h + 12, length + 1);
      const d = p(0, h + 12, 78);
      if (s > 0) out.quad(iron, b, a, d, c);
      else out.quad(iron, a, b, c, d);
      for (let j = 80; j < length; j += 6) {
        out.stick(scale, p(s * 16, h, j), p(0, h + 12, j), 0.82);
        out.stick(iron, p(s * 15, 56, j), p(s * 15, h, j), 1.05);
      }
    }
    out.tri(scale, p(-16, h, length + 1), p(16, h, length + 1), p(0, h + 12, length + 1));
    for (let j = -3; j <= 3; j++) {
      const u = j * 3.9;
      const a = p(u - 1.5, 70, length + 0.1);
      out.pane(Math.abs(j) === 3 ? glass : ember, a, diff(p(3, 0, 0), p(0, 0, 0)), [0, h - 74, 0], 0.82);
      if (Math.abs(j) < 3) out.pane(fire, p(u - 1.4, 74, length + 0.16), diff(p(2.8, 0, 0), p(0, 0, 0)), [0, 7, 0]);
      out.stick(iron, p(u - 1.95, 57, length), p(u - 1.95, h, length), 1.4);
    }
    for (let y = 76; y < h; y += 7) out.stick(scale, p(-15, y, length + 0.6), p(15, y, length + 0.6), 1.8, 1.3);
    if (i === 0 || i === 11) continue;
    for (let j = 0; j < 2; j++) {
      const [x, , z] = p(0, 0, 111 + j * 21);
      const top = h + 54 + grain(9 * i + j) * 59;
      drum(out, x, z, 8, h, 9, [
        [h + 22, 7.8, stone], [h + 25, 8.3, iron], [top - 9, 5.4, scale],
        [top - 7, 6.8, rust], [top, 6.8, iron], [top, 5, edge], [top - 3, 5, soot],
      ], ember);
      for (let k = 0; k < 8; k++) {
        const q = face(x, z, k * pi / 4);
        out.stick(iron, q(0, h + 24, 8.3), q(0, top - 9, 5.4), 1.1);
        out.pane(ember, q(-1.4, top - 6, 6.85), diff(q(2.8, 0, 0), q(0, 0, 0)), [0, 3.8, 0], 0.76);
      }
    }
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  spur(out, full);
  curtain(out, full);
  bridge(out, full);
  if (full) {
    drum(out, 0, 0, 12, 55, 103, [[102, 91, stone], [108, 94, iron]], stone);
    buttresses(out);
    foundries(out);
  } else {
    drum(out, 0, 0, 6, 72, 111, [[108, 78, stone]], false);
  }
  for (const [x, z, r, top, walk] of [
    [-112, -32, 33, 427, 307], [107, -56, 29, 350, 244], [-32, -117, 26, 293, 211],
    [71, 76, 23, 242, 0], [-73, 78, 20, 193, 0],
  ] as const) {
    bastion(out, full, x, z, full ? 56 : 72, r, top, true);
    if (walk) crossing(out, full, x, z, r, top, walk);
  }
  shaft(out, full, 0, 0, 12, 108, 78, 307, 55, 16);
  shaft(out, full, 0, 0, 12, 307, 50, 492, 38, 14);
  shaft(out, full, 0, 0, 12, 492, 34, 562, 31, 6);
  summit(out, full);
  return out.done();
}

const from = { en: "The Lord of the Rings, J. R. R. Tolkien (1954)", ja: "J・R・R・トールキン『指輪物語』（1954年）" };

export const baradDur: Landmark = {
  id: "barad-dur",
  name: { en: "Barad-dûr", ja: "バラド＝ドゥーア" },
  place: from,
  year: 0,
  status: "fictional",
  statusNote: {
    en: "Barad-dûr is Sauron’s fortress in the story The Lord of the Rings.",
    ja: "バラド＝ドゥーアは『指輪物語』に出てくるサウロンのとりでです。",
  },
  from,
  height,
  heights: { architectural: height },
  heightSource: { en: "Our estimate", ja: "独自の推定値" },
  shape: {
    licence: { en: "Drawn for this package (MIT)", ja: "このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Our own model, not connected with or approved by the owners of the work",
      ja: "独自に作ったモデルです。作品の権利者とは関係がなく、承認も受けていません",
    },
    basedOn: {
      en: "We followed the written description of the black towers, the iron bridge at the west gate and the lookout beneath an iron crown.",
      ja: "原作の描写をもとに、黒い塔がいくつも並ぶとりでを描きました。西門には鉄の橋をかけ、いちばん高い塔には鉄の冠の下に見張り窓を設けました。",
    },
  },
  tags: ["fortress", "tower", "mordor", "fictional"],
  setting: { surroundings: "rock", light: "crown", lamp: "#ff8a3c", from: 575, offices: 0.36 },
  build,
};
