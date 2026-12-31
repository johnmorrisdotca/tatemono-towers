import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import { archHead, archWall } from "../parts/arch.ts";
import { dome } from "../parts/dome.ts";
import type { Detail, Landmark } from "../types.ts";

const marble = "greatMosqueOfMeccaMarble";
const tile = "greatMosqueOfMeccaTile";
const ivory = "greatMosqueOfMeccaIvory";
const stone = "greatMosqueOfMeccaStone";
const granite = "greatMosqueOfMeccaGranite";
const joint = "greatMosqueOfMeccaJoint";
const shade = "greatMosqueOfMeccaArcade";
const lamp = "greatMosqueOfMeccaLamp";
const cloth = "greatMosqueOfMeccaCloth";
const silk = "greatMosqueOfMeccaSilk";
const gold = "greatMosqueOfMeccaGold";
const brass = "greatMosqueOfMeccaBrass";
const glass = "greatMosqueOfMeccaGlass";
const silver = "greatMosqueOfMeccaSilver";
const bronze = "greatMosqueOfMeccaDome";
const copper = "greatMosqueOfMeccaCopper";
const carpet = "greatMosqueOfMeccaCarpet";
const basalt = "greatMosqueOfMeccaBasalt";
const inlay = "greatMosqueOfMeccaInlay";
const weave = "greatMosqueOfMeccaWeave";
const patina = "greatMosqueOfMeccaPatina";
const rug = "greatMosqueOfMeccaRug";
const pi = Math.PI;
const height = 139;
const signs = [-1, 1];
type Point = readonly [number, number];
type Face = (x: number, y: number, z: number) => Vec3;

function face(x: number, z: number, angle: number): Face {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return (u, y, v) => [x + c * u + s * v, y, z + c * v - s * u];
}

function edge(a: Point, b: Point): [Face, number] {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  return [face((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(-dz, dx)), Math.hypot(dx, dz)];
}

function panel(out: Builder, p: Face, m: MaterialName, x: number, w: number, y: number, top: number, d: number, tone = 1): void {
  const a = p(x - w / 2, y, d);
  const b = p(x + w / 2, y, d);
  out.pane(m, a, [b[0] - a[0], 0, b[2] - a[2]], [0, top - y, 0], tone);
}

function block(out: Builder, p: Face, m: MaterialName, x: number, w: number, y: number, top: number, back: number, d: number, tone = 1): void {
  const a = p(x - w / 2, y, back);
  const b = p(x + w / 2, y, back);
  const c = p(x - w / 2, y, d);
  out.block(m, a, [b[0] - a[0], 0, b[2] - a[2]], [0, top - y, 0], [c[0] - a[0], 0, c[2] - a[2]], tone);
}

function windowHead(out: Builder, p: Face, m: MaterialName, x: number, w: number, y: number, spring: number, rise: number, d: number, full: boolean): void {
  panel(out, p, m, x, w, y, spring, d);
  const head = archHead("keel", w, rise, full ? 3 : 1);
  for (let i = 1; i < head.length; i++) {
    const [u, v] = head[i - 1]!;
    const [s, t] = head[i]!;
    out.tri(m, p(x, spring, d), p(x + s, spring + t, d), p(x + u, spring + v, d));
  }
}

function oval(out: Builder, p: Face, m: MaterialName, x: number, y: number, rx: number, ry: number, d: number, n = 12): void {
  const at = (i: number) => p(x + rx * Math.cos(i * 2 * pi / n), y + ry * Math.sin(i * 2 * pi / n), d);
  for (let i = 0; i < n; i++) out.tri(m, p(x, y, d + 0.009), at(i), at(i + 1));
}

function border(out: Builder, p: Face, x: number, y: number, w: number, h: number, d: number): void {
  const r = h / 2;
  const end = w / 2 - r;
  for (const s of signs) {
    panel(out, p, inlay, x, 2 * end, y + s * r - 0.014, y + s * r + 0.014, d);
    const arc = (k: number, radius: number) => {
      const t = k * pi / 8;
      return p(x + s * (end + radius * Math.cos(t)), y + s * radius * Math.sin(t), d);
    };
    for (let k = -4; k < 4; k++) {
      out.quad(inlay, arc(k, r + 0.014), arc(k + 1, r + 0.014), arc(k + 1, r - 0.014), arc(k, r - 0.014));
    }
  }
}

// The curtain parts above the raised door, near the eastern corner.
function door(out: Builder, p: Face): void {
  const x = -3.12;
  block(out, p, brass, x, 2.06, 1.95, 5.55, -0.02, 0.073);
  for (const s of signs) {
    const u = x + s * 0.46;
    panel(out, p, gold, u, 0.89, 2.01, 5.45, 0.081);
    for (const y of [2.55, 3.66, 4.77]) {
      panel(out, p, brass, u, 0.74, y - 0.48, y + 0.48, 0.088);
      panel(out, p, gold, u, 0.67, y - 0.44, y + 0.44, 0.096);
      oval(out, p, brass, u, y, 0.26, 0.29, 0.1, 8);
      oval(out, p, gold, u, y, 0.21, 0.24, 0.114, 8);
    }
  }
  block(out, p, brass, x, 1.47, 3.12, 3.28, 0.11, 0.19);
  panel(out, p, weave, x, 3.43, 5.59, 8.58, 0.142);
  panel(out, p, inlay, x, 3.36, 8.53, 8.58, 0.165);
  for (const s of signs) {
    const a = x + s * 1.715;
    const b = x + s * 0.68;
    const l = s < 0;
    out.quad(weave, p(l ? a : b, 2.27, 0.175), p(l ? b : a, 2.27, 0.175),
      p(l ? x : a, 5.59, 0.142), p(l ? a : x, 5.59, 0.142));
    out.stick(gold, p(b, 2.27, 0.18), p(x, 5.59, 0.15), 0.048, 0.042);
    for (const dx of [1.31, 1.63]) panel(out, p, gold, x + s * dx, 0.045, 2.3, 8.54, 0.184);
    for (let i = 0; i < 7; i++) {
      const y = 2.66 + i * 0.88;
      oval(out, p, gold, x + s * 1.47, y, 0.118, 0.142, 0.185);
      oval(out, p, silk, x + s * 1.47, y, 0.077, 0.093, 0.197);
      oval(out, p, inlay, x + s * 1.47, y, 0.04, 0.061, 0.21, 6);
      for (const dx of [1.39, 1.55]) panel(out, p, gold, x + s * dx, 0.026, y + 0.17, y + 0.65, 0.19);
    }
    for (const y of [2.36, 2.92, 3.48, 4.04, 5.12, 5.5]) {
      const len = 0.58 + (y - 2.36) * 0.202;
      panel(out, p, gold, x + s * (1.27 - len / 2), len, y, y + 0.066, 0.183);
    }
    oval(out, p, gold, x + s * 0.81, 4.61, 0.407, 0.427, 0.181, 24);
    oval(out, p, silk, x + s * 0.81, 4.61, 0.35, 0.37, 0.194, 24);
    oval(out, p, silver, x + s * 0.81, 4.61, 0.24, 0.26, 0.206);
    oval(out, p, gold, x + s * 0.81, 4.61, 0.108, 0.117, 0.218);
    for (let k = 0; k < 12; k++) {
      const t = k * pi / 6;
      oval(out, p, inlay, x + s * 0.81 + 0.3 * Math.cos(t), 4.61 + 0.32 * Math.sin(t), 0.042, 0.042, 0.211, 6);
    }
    for (const y of [2.62, 3.19, 3.75, 5.33]) {
      const w = 0.54 + (y - 2.36) * 0.202;
      border(out, p, x + s * (1.25 - w / 2), y, w, 0.245, 0.192);
    }
  }
  for (const y of [5.61, 5.91, 6.83, 7.15, 7.93, 8.3, 8.47]) {
    panel(out, p, gold, x, 2.6, y, y + 0.052, 0.156);
  }
  for (let i = 0; i < 4; i++) {
    const u = x + (i - 1.5) * 0.615;
    oval(out, p, gold, u, 7.56, 0.283, 0.33, 0.155);
    oval(out, p, silver, u, 7.56, 0.21, 0.25, 0.17);
    oval(out, p, weave, u, 7.56, 0.16, 0.2, 0.182, 8);
    oval(out, p, inlay, u, 7.56, 0.095, 0.12, 0.194, 8);
  }
  panel(out, p, silver, x, 2.28, 6.07, 6.72, 0.15);
  panel(out, p, silk, x, 2.18, 6.12, 6.67, 0.16);
  for (const y of [5.77, 7.01, 8.14]) border(out, p, x, y, 2.41, 0.18, 0.179);
  border(out, p, x, 6.39, 2.08, 0.44, 0.181);
}

function maqam(out: Builder, x: number, z: number, full: boolean): void {
  if (!full) {
    out.turned(gold, [[1, 0], [1, 2.12], [0, 3.1]], x, z, 4);
    return;
  }
  out.turned(brass, [[1.07, 0], [1.07, 0.17], [0.91, 0.26], [0.91, 0.47], [0.95, 0.52], [0.86, 0.61]], x, z, 6);
  out.turned(glass, [[0.86, 0.61], [0.86, 2.06]], x, z, 6);
  for (let i = 0; i < 6; i++) {
    const p = face(x, z, (i + 0.5) * pi / 3);
    for (const s of signs) block(out, p, gold, s * 0.422, 0.075, 0.54, 2.1, 0.706, 0.82);
    archWall(out, brass, p(-0.394, 0.6, 0.798), p(0.394, 0.6, 0.798),
      { kind: "keel", width: 0.66, spring: 0.97, rise: 0.4, top: 1.48, depth: 0.047 }, "full");
    panel(out, p, inlay, 0, 0.87, 2.018, 2.06, 0.808);
    for (const s of signs) {
      for (let k = -3; k <= 8; k++) {
        const y = 0.61 + k * 0.17;
        const lo = Math.max(0.61, y);
        const hi = Math.min(1.98, y + 0.66);
        out.stick(gold, p(s * (lo - y - 0.33), lo, 0.762), p(s * (hi - y - 0.33), hi, 0.762), 0.017);
      }
      oval(out, p, inlay, s * 0.29, 1.883, 0.055, 0.059, 0.805);
    }
  }
  out.turned(gold, [[0.89, 2.04], [0.99, 2.1], [0.99, 2.18], [0.4, 2.45], [0.4, 2.55]], x, z, 6);
  out.turned(brass, [[0.4, 2.55], [0.4, 2.73], [0.42, 2.77]], x, z, 24);
  out.turned(gold, [[0.42, 2.77], [0.38, 2.88], [0.25, 2.99], [0.045, 3.06], [0.065, 3.13],
    [0.025, 3.18], [0.054, 3.23], [0.016, 3.28]], x, z, 16);
  const p = face(x, z, 2.49);
  for (let i = -8; i < 8; i++) {
    const arc = (k: number, r: number) => p(r * Math.sin(k * 0.293), 3.37 - r * Math.cos(k * 0.293), 0);
    out.stick(inlay, arc(i, 0.098), arc(i + 1, 0.098), 0.03 - 0.003 * Math.abs(i + 0.5));
  }
}

function kaaba(out: Builder, full: boolean): void {
  const angle = 3 * pi / 4;
  const base = face(0, 0, angle);
  const a = 6.43;
  const b = 5.515;
  if (full) {
    block(out, base, marble, 0, 2 * a + 1.1, 0, 0.27, -b - 0.55, b + 0.55);
    block(out, base, cloth, 0, 2 * a, 0.27, 13.01, -b, b);
    block(out, base, ivory, 0, 2 * a - 0.44, 13, 13.035, -b + 0.22, b - 0.22);
  } else {
    out.quad(ivory, base(-a, 13.1, b), base(a, 13.1, b), base(a, 13.1, -b), base(-a, 13.1, -b));
  }
  for (let i = 0; i < 4; i++) {
    const r = i % 2 ? a : b;
    const w = i % 2 ? b : a;
    const side = face(0, 0, angle + i * pi / 2);
    const p: Face = (u, y, d) => side(u, y, r + d);
    if (full) block(out, p, cloth, 0, 2 * w - (i % 2 ? 0.5 : 0), 13.01, 13.1, -0.25, 0);
    else panel(out, p, cloth, 0, 2 * w, 0, 13.1, 0);
    panel(out, p, gold, 0, 2 * w, 8.94, 9.91, 0.036);
    if (!full) {
      if (!i) panel(out, p, gold, -3.12, 2.08, 1.95, 8.54, 0.05);
      continue;
    }
    out.quad(tile, p(-w - 0.55, 0.27, 0.55), p(w + 0.55, 0.27, 0.55), p(w, 0.78, 0), p(-w, 0.78, 0));
    for (let k = 0; k < 12; k++) {
      const x = (k - 5.5) * w / 6;
      const fold = (s: number, y: number) => p(x + s * (0.055 + 0.11 * (1 - y / 13)), y, s === 0 ? 0.031 : 0.002);
      for (const s of [-1, 0]) {
        out.quad(cloth, fold(s, 0.78), fold(s + 1, 0.78), fold(s + 1, 12.99), fold(s, 12.99), s ? 0.89 : 1);
      }
    }
    for (const y of [8.98, 9.82]) {
      panel(out, p, weave, 0, w * 2, y, y + 0.05, 0.043);
      panel(out, p, inlay, 0, w * 2, y + 0.017, y + 0.033, 0.051);
    }
    for (let k = 0; k < 4; k++) {
      const x = (k - 1.5) * w / 2;
      panel(out, p, weave, x, w * 0.5 - 0.032, 9.065, 9.765, 0.048);
      border(out, p, x, 9.415, w * 0.5 - 0.11, 0.62, 0.057);
      border(out, p, x, 9.415, w * 0.5 - 0.22, 0.51, 0.061);
      panel(out, p, gold, x, w * 0.5 - 0.61, 9.22, 9.61, 0.059);
      for (const s of signs) oval(out, p, gold, x + s * (w * 0.25 - 0.305), 9.415, 0.162, 0.195, 0.06);
    }
    for (const s of signs) {
      panel(out, p, gold, s * (w - 0.26), 0.51, 7.84, 8.58, 0.043);
      oval(out, p, gold, s * (w - 1.07), 8.21, 0.255, 0.37, 0.048, 8);
      oval(out, p, brass, s * (w - 1.07), 8.21, 0.167, 0.261, 0.06, 8);
    }
    for (const s of i ? signs : [1]) {
      const len = i ? w - 2.06 : w - 1.02;
      const x = s * (w - 1.56 - len / 2);
      panel(out, p, gold, x, len, 7.86, 8.56, 0.048);
      panel(out, p, weave, x, len - 0.063, 7.9, 8.52, 0.054);
      border(out, p, x, 8.21, len - 0.13, 0.538, 0.063);
      panel(out, p, gold, x, len - 0.52, 8.04, 8.38, 0.064);
    }
    oval(out, p, gold, i ? 0 : -0.97, 8.21, 0.25, 0.36, 0.05, 8);
    if (!i) door(out, p);
    if (i === 1) {
      block(out, p, gold, 0, 0.36, 12.43, 12.66, -0.04, 2.13);
      block(out, p, brass, 0, 0.39, 12.13, 12.71, 2.05, 2.21);
      for (const s of signs) {
        block(out, p, inlay, s * 0.189, 0.034, 12.42, 12.72, -0.03, 2.19);
        out.stick(gold, p(s * 0.15, 11.87, 0), p(s * 0.15, 12.46, 0.83), 0.065);
      }
    }
  }
  const [x, , z] = base(-0.65, 0, 16.95);
  maqam(out, x, z, full);
  if (!full) return;
  const [ex, , ez] = base(-a, 0, b);
  const east = face(ex, ez, angle - pi / 4);
  oval(out, east, silver, 0, 1.52, 0.32, 0.48, 0.03, 32);
  oval(out, east, cloth, 0, 1.52, 0.177, 0.29, 0.048, 24);
  const wall = (t: number, r: number, y: number) => base(a + r * Math.cos(t), y, -r * Math.sin(t));
  for (let i = 0; i < 32; i++) {
    const u = (i - 16) * 1.31 / 16;
    const v = (i - 15) * 1.31 / 16;
    out.quad(ivory, wall(u, 8.7, 0), wall(v, 8.7, 0), wall(v, 8.7, 1.32), wall(u, 8.7, 1.32));
    out.quad(tile, wall(v, 7.35, 0), wall(u, 7.35, 0), wall(u, 7.35, 1.32), wall(v, 7.35, 1.32));
    out.quad(marble, wall(u, 7.35, 1.32), wall(u, 8.7, 1.32), wall(v, 8.7, 1.32), wall(v, 7.35, 1.32));
  }
  for (const s of signs) {
    const r = s > 0 ? 8.7 : 7.35;
    out.quad(ivory, wall(s * 1.31, r, 0), wall(s * 1.31, 16.05 - r, 0),
      wall(s * 1.31, 16.05 - r, 1.32), wall(s * 1.31, r, 1.32));
  }
}

// Inner edge of the upper gallery, outer edge of its terrace and number of wide vaults.
const court: readonly (readonly [Point, Point, number])[] = [
  [[-26, 84], [-38, 145], 4], [[21, 80], [45, 137], 4],
  [[59, 49], [100, 83], 2], [[73, 27], [123, 36], 2],
  [[72, 1], [124, -12], 5], [[47, -55], [82, -103], 2],
  [[34, -76], [61, -139], 2], [[13, -89], [24, -163], 4],
  [[-34, -94], [-58, -170], 2], [[-55, -83], [-96, -151], 5],
  [[-88, -37], [-144, -75], 2], [[-95, -15], [-155, -30], 2],
  [[-94, 10], [-151, 26], 2], [[-85, 32], [-138, 55], 5],
  [[-51, 72], [-82, 120], 2],
];

function between(a: Point, b: Point, t: number): Point {
  return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
}

function at(a: Point, y: number): Vec3 {
  return [a[0], y, a[1]];
}

function terrace(out: Builder, m: MaterialName, a: Point, b: Point, c: Point, d: Point, y: number, tone = 1): void {
  out.quad(m, at(a, y), at(c, y), at(d, y), at(b, y), tone);
}

function vault(out: Builder, p: Face, x: number, bay: number, low: boolean, exterior: boolean): void {
  const y = low || exterior ? 0 : 8.6;
  const top = low ? 8.6 : exterior ? 18.9 : 20.2;
  const spring = low ? 4.7 : exterior ? 12.6 : 14.65;
  const rise = low ? 2.3 : exterior ? 4.65 : 4.35;
  const span = bay * (low ? 0.83 : exterior ? 0.69 : 0.88);
  const depth = low ? 1.25 : 2.3;
  const trim = Math.min(low ? 0.235 : 0.46, (bay - span) * 0.43);
  const stonework = low ? stone : ivory;
  const head = archHead(low ? "pointed" : "keel", span, rise, low ? 4 : 5);
  const rim = (j: number, t: number, d: number) => {
    const [u, v] = head[j]!;
    return p(x + u * (1 + 2 * t / span), spring + v * (1 + t / rise), d);
  };
  for (let i = 1; i < head.length; i++) {
    const a = rim(i - 1, 0, 0);
    const b = rim(i, 0, 0);
    const c = rim(i, trim, 0);
    const d = rim(i - 1, trim, 0);
    out.quad(low ? (i % 2 ? ivory : bronze) : tile, a, b, c, d, i % 2 ? 1 : 0.86);
    out.quad(stonework, d, c, [c[0], top, c[2]], [d[0], top, d[2]]);
    out.quad(stonework, a, rim(i - 1, 0, -depth), rim(i, 0, -depth), b, 0.68);
  }
  const pier = (bay - span) / 2;
  for (const s of signs) {
    const u = x + s * (bay - pier) / 2;
    const left = u - pier / 2;
    const right = u + pier / 2;
    panel(out, p, low ? ivory : stonework, u, pier, y, spring, 0);
    const inner = s < 0 ? right : left;
    const near = s < 0 ? 0 : -depth;
    const far = -depth - near;
    out.quad(stonework, p(inner, y, near), p(inner, y, far), p(inner, spring, far), p(inner, spring, near), 0.72);
    panel(out, p, stonework, u + s * trim / 2, pier - trim, spring, top, 0);
    panel(out, p, low ? gold : stone, u, pier + trim * 0.46, spring - 0.64, spring - 0.43, 0.083);
    block(out, p, marble, u, pier + trim * 0.9, spring - 0.47, spring, -depth, 0.24);
    panel(out, p, granite, u, pier * 0.69, y, y + 0.83, 0.018);
  }
  panel(out, p, shade, x, bay, y, top, -depth, 0.95);
  panel(out, p, stone, x, bay, y + 0.1, y + 0.42, -depth + 0.025, 0.65);
  panel(out, p, lamp, x, span * 0.28, spring - 0.6, spring - 0.44, -depth + 0.05);
  for (const s of signs) panel(out, p, lamp, x + s * span * 0.108, span * 0.039, spring - 0.81, spring - 0.33, -depth + 0.066);
  panel(out, p, brass, x, 0.08, spring - 0.44, spring + rise, -depth + 0.04);
  if (!low && !exterior) {
    block(out, p, tile, x, bay, 10.92, 11.62, -depth, -0.29);
    panel(out, p, stone, x, bay, 11.62, 12.31, -0.47);
    for (let k = -5; k <= 5; k++) panel(out, p, ivory, x + k * span / 12, 0.29, 11.62, 12.37, -0.42);
    panel(out, p, marble, x, span, 12.33, 12.56, -0.4);
    oval(out, p, brass, x - bay / 2, 18.14, 0.38, 0.38, 0.049, 8);
  }
}

function gallery(out: Builder, a: Point, b: Point, n: number, low: boolean, exterior: boolean): void {
  const [p, length] = edge(a, b);
  const step = length / n;
  const top = low ? 8.6 : exterior ? 18.9 : 20.2;
  for (let j = 0; j < n; j++) {
    const x = (j + 0.5) * step - length / 2;
    vault(out, p, x, step, low, exterior);
    if (!low) continue;
    const [cx, , cz] = p(x, 0, -2.44);
    const r = Math.min(2.15, step * 0.48);
    out.turned(ivory, [[r, top], [0.94 * r, top + 0.54], [0.57 * r, top + 1.14], [0, top + 1.39]], cx, cz, 8);
    panel(out, p, stone, x, step * 0.47, 7.52, 7.91, 0.025);
    for (let k = -1; k <= 1; k++) {
      const u = x + k * step / 3;
      out.tri(ivory, p(u - 0.39, top, 0), p(u + 0.39, top, 0), p(u, top + 0.52, 0));
    }
  }
  if (low) {
    block(out, p, ivory, 0, length, 8.02, 8.36, -0.1, 0.21);
    return;
  }
  panel(out, p, marble, 0, length, top, 21.6, 0);
  block(out, p, tile, 0, length, top - 0.26, top + 0.19, -0.05, 0.44);
  block(out, p, marble, 0, length, 21.36, 21.69, -0.4, 0.36);
  block(out, p, ivory, 0, length, 21.59, 22.39, -0.41, 0.05);
  for (let k = 0; k < n * 4; k++) {
    const x = (k + 0.5) * step / 4 - length / 2;
    panel(out, p, granite, x, step * 0.18, 21.78, 22.21, 0.066);
  }
  for (let j = 0; j < n; j++) {
    const x = (j + 0.5) * step - length / 2;
    block(out, p, ivory, x, 0.23, 22.24, 23.4, -0.31, -0.08);
    block(out, p, lamp, x, 1.04, 23.29, 23.61, -0.38, 0);
  }
}

// Rows on the roof follow the turn of the courtyard, with marble paths between sections.
function rows(out: Builder, a: Point, b: Point, c: Point, d: Point, y: number, count: number, sections: number, bend: number): void {
  for (let row = 0; row < count; row++) {
    const t = (row + 0.12) / count;
    const line = (f: number, offset: number) => between(between(a, b, f), between(c, d, f),
      t + offset / count + bend * 4 * f * (1 - f));
    for (let k = 0; k < sections; k++) {
      const f = (k + 0.044) / sections;
      const g = (k + 0.956) / sections;
      const m = row % 5 === 2 ? rug : carpet;
      const tone = 0.76 + 0.08 * ((row + k) % 4);
      terrace(out, m, line(f, 0), line(g, 0), line(f, 0.71), line(g, 0.71), y, tone);
      terrace(out, stone, line(f, 0.59), line(g, 0.59), line(f, 0.64), line(g, 0.64), y + 0.012);
    }
  }
}

function mataf(out: Builder, full: boolean): void {
  for (let i = 0; i < court.length; i++) {
    const [a, c, bays] = court[i]!;
    const [b, d] = court[(i + 1) % court.length]!;
    const l = between(a, c, -0.139);
    const r = between(b, d, -0.139);
    out.tri(marble, [0, 0.2, 0], at(a, 0.2), at(b, 0.2));
    terrace(out, marble, a, b, c, d, 21.6);
    if (!full) {
      const [p, length] = edge(b, a);
      panel(out, p, stone, 0, length, 0, 8.6, 0, 0.65);
      panel(out, p, ivory, 0, length, 8.6, 21.6, 0);
      const n = Math.ceil(bays / 2);
      const w = length / n;
      for (let j = 0; j < n; j++) panel(out, p, shade, (j + 0.5) * w - length / 2, w * 0.78, 9, 18, 0.09);
      if (i < 3) {
        const [outer, span] = edge(c, d);
        panel(out, outer, ivory, 0, span, 0, 21.6, 0);
        for (let j = 0; j < bays; j++) panel(out, outer, shade, ((j + 0.5) / bays - 0.5) * span, span * 0.69 / bays, 0, 16, 0.09);
      }
      continue;
    }
    terrace(out, ivory, l, r, a, b, 8.6);
    gallery(out, r, l, bays * 3, true, false);
    gallery(out, b, a, bays, false, false);
    if (i < 3) gallery(out, c, d, bays * 2, false, true);
    for (const [start, end, count] of [[0.16, 0.48, 9], [0.57, 0.83, 7]] as const) {
      rows(out, between(a, c, start), between(b, d, start), between(a, c, end), between(b, d, end),
        21.628, count, bays, bays > 3 ? 0.128 : 0.046);
    }
    for (let j = 0; j < bays; j++) {
      const [x, z] = between(a, b, (j + 0.5) / bays);
      const [u, v] = between(c, d, (j + 0.5) / bays);
      const [px, pz] = between([x, z], [u, v], 0.067);
      out.stick(silver, [px, 21.6, pz], [px, 25.73, pz], 0.105);
      out.stick(lamp, [px, 25.7, pz], [px, 26.12, pz], 0.44);
      const [qx, qz] = between([x, z], [u, v], 0.541);
      out.stick(silver, [qx, 21.6, qz], [qx, 26.04, qz], 0.12);
      out.stick(lamp, [qx, 25.93, qz], [qx, 26.35, qz], 0.56);
    }
  }
  if (!full) return;
  for (let j = 1; j <= 14; j++) {
    const r = j * 3.86;
    out.turned(tile, [[r, 0.23], [r - (j % 7 ? 0.042 : 0.12), 0.23]], 0, 0, 72);
  }
}

function roofDome(out: Builder, x: number, z: number, full: boolean): void {
  const n = full ? 32 : 6;
  if (!full) {
    out.turned(ivory, [[8.8, 32], [8.4, 37.44]], x, z, n);
    out.turned(bronze, [[8.4, 37.44], [6.8, 41.5], [0, 44.17]], x, z, n);
    return;
  }
  out.turned(ivory, [[8.8, 32], [8.8, 36.6], [9.07, 36.94], [8.4, 37.44]], x, z, n);
  if (full) {
    out.turned(stone, [[8.83, 32], [8.83, 32.77], [8.81, 32.96]], x, z, n);
    out.turned(brass, [[8.84, 35.93], [8.84, 36.13]], x, z, n);
    out.turned(bronze, [[9.02, 36.96], [9.02, 37.17], [8.56, 37.47]], x, z, n);
    out.turned(ivory, [[8.56, 37.47], [8.56, 37.73], [8.32, 37.84]], x, z, n);
    for (let k = 0; k < n; k++) {
      const p = face(x, z, (k + 0.5) * 2 * pi / n);
      windowHead(out, p, shade, 0, 1.01, 32.92, 34.84, 0.77, 8.78, true);
      block(out, p, marble, 0.81, 0.22, 32.81, 35.98, 8.66, 8.96);
    }
  }
  dome(out, bronze, [[8.4, 37.44], [8.21, 38.6], [7.8, 39.81], [7.03, 41.09], [6.02, 42.1],
    [4.75, 42.98], [3.34, 43.62], [1.73, 44.03], [0, 44.17]],
  x, z, "full", { segs: n, shade: (i, k) => (i ? 1 : 0.86) * (k % 4 ? 1 : 0.96) });
  out.turned(gold, [[0.38, 44.06], [0.15, 44.53], [0.24, 44.78], [0, 45.58]], x, z, 10);
}

function hallWall(out: Builder, a: Point, b: Point, bottom: number, full: boolean): void {
  const [p, length] = edge(a, b);
  const n = Math.max(1, Math.round(length / (full ? 13.2 : 43)));
  const w = length / n;
  panel(out, p, ivory, 0, length, bottom, 32, 0);
  if (!full) {
    if (!bottom) {
      for (let i = 0; i < n; i++) panel(out, p, granite, (i + 0.5) * w - length / 2, w * 0.78, 0, 19.83, 0.1, 0.72);
    }
    return;
  }
  if (bottom === 0) panel(out, p, granite, 0, length, 0, 19.83, 0.035);
  for (let i = 0; i < n; i++) {
    const x = w * (i + 0.5) - length / 2;
    if (bottom === 0) {
        const entry = i % 5 === 2;
        archWall(out, entry ? stone : granite, p(x - w / 2, 0, 1.4), p(x + w / 2, 0, 1.4),
          { width: w * (entry ? 0.73 : 0.55), kind: "pointed", spring: 11.52, rise: entry ? 5.82 : 4.84,
            top: 19.83, depth: 1.31, back: shade, reveal: ivory }, "light");
        for (const s of signs) block(out, p, entry ? marble : stone, x + s * w * 0.408, 0.64, 0, 19.6, 1.27, entry ? 2.4 : 1.73);
        if (!entry) {
          panel(out, p, basalt, x, w * 0.56, 0, 4.73, 0.135);
          panel(out, p, tile, x, w * 0.56, 4.6, 5.08, 0.155);
          for (const s of signs) panel(out, p, granite, x + s * w * 0.094, 0.34, 5.06, 14.29, 0.17);
        }
    }
    for (let k = -1; k <= 1; k++) {
      const u = x + k * w * 0.235;
      windowHead(out, p, stone, u, w * 0.213, 22.67, 27.82, 1.77, 0.07, true);
      windowHead(out, p, shade, u, w * 0.174, 22.84, 27.7, 1.38, 0.092, true);
      panel(out, p, lamp, u, w * 0.115, 25, 25.13, 0.12);
    }
    block(out, p, marble, x - w * 0.45, 0.84, bottom, 31.46, -0.1, 0.57);
    block(out, p, tile, x, w * 0.81, 22.21, 22.79, -0.1, 0.43);
  }
  if (!bottom) block(out, p, tile, 0, length, 19.58, 20.42, -0.2, 1.74);
  block(out, p, stone, 0, length, 30.46, 30.86, -0.11, 0.49);
  block(out, p, marble, 0, length, 31.47, 32.37, -0.78, 0.91);
  block(out, p, ivory, 0, length, 32.3, 33.18, -0.66, 0.35);
  for (let i = 0; i < n * 5; i++) panel(out, p, basalt, (i + 0.5) * w / 5 - length / 2, w * 0.137, 32.47, 33.01, 0.375);
}

function upperHall(out: Builder, a: Point, b: Point, c: Point, d: Point, full: boolean): void {
  const l = between(a, c, 0.36);
  const r = between(b, d, 0.36);
  terrace(out, marble, l, r, c, d, 43);
  for (const [u, v] of [[r, l], [c, d], [l, c], [d, r]] as const) {
    const [p, length] = edge(u, v);
    panel(out, p, ivory, 0, length, 32, 43, 0);
    if (!full || u === l || u === d) continue;
    const n = Math.round(length / 14);
    const w = length / n;
    for (let j = 0; j < n; j++) {
      const x = (j + 0.5) * w - length / 2;
      for (let k = -1; k <= 1; k++) windowHead(out, p, shade, x + k * w * 0.23, w * 0.175, 33.2, 38.38, 1.73, 0.07, true);
      block(out, p, marble, x - w * 0.437, 1.29, 32, 42.85, -0.1, 0.94);
      panel(out, p, granite, x, 0.71 * w, 33.02, 33.52, 0.14);
    }
    block(out, p, tile, 0, length, 40.96, 41.5, -0.4, 0.68);
    block(out, p, marble, 0, length, 42.62, 43.65, -0.6, 1.06);
  }
}

// The long eastern gallery ends in a half round hall beside the courtyard.
function eastWing(out: Builder, full: boolean): void {
  const outside: Point[] = [[164, 36], [166, -32], [132, -132], [110, -210], [33, -298]];
  for (let i = 0; i < 4; i++) {
    const a = court[i + 3]![1];
    const b = court[i + 4]![1];
    const c = outside[i]!;
    const d = outside[i + 1]!;
    terrace(out, tile, a, b, c, d, 32);
    hallWall(out, c, d, 0, full);
    hallWall(out, b, a, 21.6, full);
    if (!full) continue;
    const start = between(a, c, 0.54);
    const end = between(b, d, 0.54);
    const [p, length] = edge(start, end);
    const [back] = edge(end, start);
    block(out, p, ivory, 0, length - 2, 32, 34.73, -6.4, 6.4);
    block(out, p, marble, 0, length - 1, 34.67, 35.12, -7, 7);
    for (let j = 4; j < length - 3; j += 4) {
      const x = j - length / 2;
      panel(out, p, joint, x, 2.56, 32.54, 34.42, 6.44);
      panel(out, back, joint, -x, 2.56, 32.54, 34.42, 6.44);
      block(out, p, tile, x, 2.85, 35.1, 35.49, -6.4, 6.4);
    }
  }
  const n = full ? 10 : 4;
  const end = (i: number): Point => [143.5 - 20.5 * Math.cos(i * pi / n), 36 + 20.5 * Math.sin(i * pi / n)];
  for (let i = 0; i < n; i++) {
    const a = end(i);
    const b = end(i + 1);
    const [p, w] = edge(a, b);
    out.tri(marble, [143.5, 32, 36], at(a, 32), at(b, 32));
    panel(out, p, stone, 0, w, 0, 32, 0);
    if (!full) {
      panel(out, p, shade, 0, w * 0.67, 0, 16, 0.11);
      continue;
    }
    windowHead(out, p, shade, 0, w * 0.67, 0, 13, 3.4, 0.11, true);
    windowHead(out, p, shade, 0, w * 0.68, 19.9, 26, 2.6, 0.11, true);
    block(out, p, marble, 0, w + 0.3, 17.8, 19.43, -0.1, 0.71);
    block(out, p, ivory, 0, w + 0.41, 29.94, 32.68, -0.24, 1);
    block(out, p, ivory, -w * 0.45, 0.79, 0, 31, -0.12, 0.64);
  }
  if (!full) {
    out.turned(bronze, [[15.7, 32], [0, 38.2]], 143.5, 34, 6);
    return;
  }
  out.turned(ivory, [[15.7, 32], [15.7, 34.15], [15.1, 34.63]], 143.5, 34, n * 2);
  out.turned(bronze, [[15.1, 34.63], [12, 36.39], [6, 37.79], [0, 38.2]], 143.5, 34, n * 2);
}

function halls(out: Builder, full: boolean): void {
  const perimeter: Point[] = [[33, -298], [-76, -305], [-227, -315], [-339, -185],
    [-281, -70], [-257, 45], [-227, 157], [-147, 224], [-38, 145]];
  eastWing(out, full);
  for (let i = 0; i + 1 < perimeter.length; i++) {
    const a = court[7 + i]![1];
    const b = court[(8 + i) % court.length]![1];
    const c = perimeter[i]!;
    const d = perimeter[i + 1]!;
    if (i === perimeter.length - 2) out.tri(tile, at(a, 32), at(c, 32), at(b, 32));
    else terrace(out, tile, a, b, c, d, 32);
    hallWall(out, c, d, 0, full);
    hallWall(out, b, a, 21.6, full);
    if (i < 5) upperHall(out, a, b, c, d, full);
    if (!full) continue;
    if (i >= 5) {
      if (i === 5) {
        rows(out, between(a, c, 0.12), between(b, d, 0.12), between(a, c, 0.46), between(b, d, 0.46), 32.04, 14, 3, 0.06);
        rows(out, between(a, c, 0.56), between(b, d, 0.56), between(a, c, 0.91), between(b, d, 0.91), 32.04, 16, 4, 0.09);
      } else if (i === 6) {
        rows(out, [-146, 72], [-89, 126], [-166, 98], [-104, 148], 32.04, 12, 4, 0.07);
        rows(out, [-199, 130], [-136, 182], [-222, 155], [-152, 214], 32.04, 15, 4, 0.08);
        rows(out, [-101, 133], [-57, 145], [-113, 167], [-79, 166], 32.04, 11, 3, 0.14);
      }
      continue;
    }
    for (let k = 0; k < 4; k++) {
      const [u, v] = between(a, b, (k + 0.5) / 4);
      const [r, s] = between(c, d, (k + 0.5) / 4);
      const [x, z] = between([u, v], [r, s], 0.76);
      const p = face(x, z, Math.atan2(c[1] - d[1], d[0] - c[0]));
      const w = Math.min(18, Math.hypot(c[0] - d[0], c[1] - d[1]) / 5);
      block(out, p, ivory, 0, w, 43, 46.36, -8, 8);
      block(out, p, marble, 0, w + 0.66, 46.32, 46.72, -8.4, 8.4);
      for (let j = -2; j <= 2; j++) {
        panel(out, p, joint, j * w * 0.174, w * 0.122, 43.46, 45.9, 8.03);
        block(out, p, tile, j * w * 0.174, w * 0.134, 46.71, 47.05, -7, 7);
      }
    }
  }
  for (let i = 0; i < 3; i++) roofDome(out, -153 + i * 15.2, 118 + i * 14.8, full);
  for (const [x, z] of [[-204, -164], [-34, -236]] as const) {
    if (!full) {
      out.turned(ivory, [[17, 32], [18.2, 50.4], [8.8, 57.2]], x, z, 6);
      out.turned(bronze, [[8.8, 57.2], [0, 61.4]], x, z, 6);
      continue;
    }
    out.turned(ivory, [[17, 32], [17, 49], [18.2, 49.6], [18.2, 50.4]], x, z, 12);
    out.turned(stone, [[18.2, 50.4], [8.8, 53.2], [8.8, 57.2]], x, z, 12);
    out.turned(bronze, [[8.8, 57.2], [9.7, 57.6], [3.4, 60.1], [0, 61.4]], x, z, 12);
    if (full) out.turned(gold, [[0.45, 61], [0.27, 62.3], [0.52, 62.71], [0, 65.2]], x, z, 8);
    if (full) {
      for (let i = 0; i < 12; i++) {
        const p = face(x, z, (i + 0.5) * pi / 6);
        for (const u of [-2.5, 0, 2.5]) windowHead(out, p, shade, u, 1.91, 43.4, 46.97, 1.4, 16.46, true);
        windowHead(out, p, shade, 0, 2.1, 53.27, 55.39, 1.29, 8.54, true);
        block(out, p, ivory, 0, 9.46, 50.36, 50.91, 16.95, 17.76);
      }
    }
  }
}

function crescent(out: Builder, x: number, z: number): void {
  const p = face(x, z, 0.12);
  const arc = (i: number, inside: boolean, d: number) => {
    if (i === 0 || i === 20) return p(i === 0 ? -0.88 : 0.88, height, d);
    const a = (i / 10 - 1) * (inside ? 2.09 : 2.45);
    const r = inside ? 1.01 : 1.38;
    return p(r * Math.sin(a), 137.93 + (inside ? 0.57 : 0) - r * Math.cos(a), d);
  };
  for (let i = 0; i < 20; i++) {
    const a = arc(i, false, 0);
    const b = arc(i + 1, false, 0);
    const c = arc(i + 1, true, 0);
    const d = arc(i, true, 0);
    for (const s of signs) {
      const e = arc(i, false, s * 0.19);
      const f = arc(i + 1, false, s * 0.19);
      if (s > 0) {
        out.quad(gold, a, b, f, e);
        if (i === 0) out.tri(gold, e, f, c);
        else if (i === 19) out.tri(gold, e, f, d);
        else out.quad(gold, e, f, c, d);
      } else {
        out.quad(gold, b, a, e, f);
        if (i === 0) out.tri(gold, f, e, c);
        else if (i === 19) out.tri(gold, f, e, d);
        else out.quad(gold, f, e, d, c);
      }
    }
  }
}

function minaret(out: Builder, x: number, z: number, front: boolean, full: boolean): void {
  const cap = front ? copper : patina;
  if (!full) {
    out.turned(ivory, [[7.5, 0], [5.8, 76], [9, 81], [5.3, 83], [4.6, 119], [7, 124]], x, z, 4);
    out.turned(cap, [[7, 124], [1.5, 128]], x, z, 4);
    out.turned(gold, [[1.5, 128], [0, height]], x, z, 4);
    return;
  }
  const base = face(x, z, 0.0895);
  block(out, base, front ? basalt : granite, 0, 13.9, 0, 40.4, -6.95, 6.95);
  block(out, base, ivory, 0, 14.4, 39.9, 41.3, -7.2, 7.2);
  for (let i = 0; i < 4; i++) {
    const p = face(x, z, 0.0895 + i * pi / 2);
    for (const s of signs) {
      block(out, p, stone, s * 5.9, 1.44, 0, 40, 6.89, 7.39);
      windowHead(out, p, joint, s * 1.99, 2.29, 7.7, 28.2, 2.67, 6.98, true);
      windowHead(out, p, granite, s * 1.99, 1.7, 7.94, 28.11, 2.15, 7.04, true);
    }
    for (let k = 0; k < 15; k++) panel(out, p, joint, 0, 10.2, 2.4 + k * 2.5, 2.51 + k * 2.5, 7.01);
    if (front) {
      for (const s of signs) {
        block(out, p, granite, s * 4.34, 0.81, 0, 39.8, 6.94, 7.57);
        panel(out, p, basalt, s * 1.99, 1.34, 8.4, 27.42, 7.08);
      }
      block(out, p, stone, 0, 13.95, 36.9, 37.73, 6.84, 7.69);
    }
  }
  for (const [bottom, top, radius] of [[41.3, 48, 6.4], [50, 80, 5.43], [82, 115, 4.63]] as const) {
    out.turned(ivory, [[radius, bottom], [radius, top - 5]], x, z, 16);
    const r = radius + 2.81;
    out.turned(marble, [[radius, top - 5], [radius + 0.32, top - 4.6], [radius + 0.44, top - 3.5],
      [r - 1.2, top - 2.2], [r - 1.05, top - 1.71], [r, top - 0.92], [r, top], [0, top]], x, z, 16);
    out.turned(copper, [[r + 0.04, top - 0.8], [r + 0.04, top - 0.39]], x, z, 16);
    out.turned(ivory, [[radius - 0.51, top], [radius - 0.51, top + 2], [3.4, top + 2]], x, z, 16);
    out.turned(ivory, [[r - 0.38, top + 1.74], [r - 0.38, top + 2.09], [r - 0.92, top + 2.09]], x, z, 16);
    for (let j = 0; j < 16; j++) {
      const a = j * pi / 8;
      const p = face(x, z, a);
      block(out, p, ivory, 0, 0.45, top, top + 1.86, r - 0.92, r - 0.39);
      const q = face(x, z, a + pi / 16);
      panel(out, q, basalt, 0, (r - 0.68) * 0.39, top + 0.06, top + 1.77, (r - 0.69) * 0.981);
      for (const s of signs) {
        panel(out, q, ivory, s * 0.52, 0.42, top + 0.14, top + 1.68, (r - 0.65) * 0.981);
      }
      if (bottom < 45) continue;
      block(out, p, marble, 0, 0.29, bottom, top - 4.49, radius - 0.16, radius + 0.106);
      const d = radius * Math.cos(pi / 16);
      panel(out, q, j % 2 ? tile : marble, 0, 1.25, bottom + 1.15, top - 10.17, d + 0.014, j % 2 ? 0.87 : 1);
      for (let k = 1; k <= 6; k++) {
        const y = bottom + 1.15 + (top - bottom - 11.32) * k / 7;
        panel(out, q, stone, 0, 1.44, y, y + 0.079, d + 0.026);
      }
      windowHead(out, q, stone, 0, 1.35, top - 9.7, top - 7.27, 1.15, d + 0.031, true);
      windowHead(out, q, shade, 0, 0.91, top - 9.41, top - 7.39, 0.83, d + 0.048, true);
    }
  }
  out.turned(stone, [[3.58, 117], [3.58, 123.8]], x, z, 12);
  for (let j = 0; j < 12; j++) {
    const p = face(x, z, j * pi / 6);
    block(out, p, marble, 0, 0.53, 115, 124, 4.46, 5);
    block(out, p, ivory, 0, 0.94, 122.72, 123.96, 4.19, 5.29);
    windowHead(out, face(x, z, (j + 0.5) * pi / 6), shade, 0, 1.28, 117.3, 121.28, 1.1, 3.49, true);
  }
  out.turned(marble, [[5.11, 123.7], [6.42, 124.22], [6.42, 124.8]], x, z, 24);
  out.turned(patina, [[6.34, 124.24], [6.77, 124.47], [6.77, 124.84], [6.39, 124.92]], x, z, 24);
  out.turned(cap, [[6.42, 124.8], [5.95, 125.25], [3.62, 126.37], [2.07, 127.68], [1.21, 129]], x, z, 24);
  out.turned(gold, [[1.21, 129], [0.48, 130.15], [0.93, 130.88], [0.61, 131.89], [0.29, 132.16],
    [0.32, 133.18], [0.66, 133.78], [0.28, 134.6], [0.19, 136.88]], x, z, 16);
  crescent(out, x, z);
}

function gate(out: Builder, full: boolean): void {
  const p = face(4, 149, 0.0895);
  if (!full) {
    block(out, p, basalt, 0, 39, 0, 40.05, -13.7, 6.59);
    panel(out, p, tile, 0, 28.8, 0, 17.81, 6.7);
    for (const x of [-9.6, 0, 9.6]) {
      windowHead(out, p, shade, x, 7.63, 0, 10.33, 4.83, 6.83, false);
      panel(out, p, shade, x, 5.95, 19.51, 25.94, 6.7);
    }
    for (const s of signs) {
      const [x, , z] = p(s * 21.66, 0, 1.04);
      minaret(out, x, z, true, false);
    }
    return;
  }
  block(out, p, basalt, 0, 39, 0, 37.8, -13.7, 5.04);
  block(out, p, stone, 0, 38.7, 36.7, 39.32, -12, 6.3);
  block(out, p, tile, 0, 38.9, 39.3, 40.05, -12.4, 6.59);
  for (let j = -1; j <= 1; j++) {
    const x = j * 9.6;
    archWall(out, tile, p(x - 4.8, 0, 8.2), p(x + 4.8, 0, 8.2),
      { kind: "pointed", width: 7.63, spring: 10.33, rise: 4.83, top: 17.24, depth: 3.09, back: shade,
        reveal: stone, moulding: { material: tile, width: 0.57, depth: 0.39 } }, full ? "full" : "light");
    for (const k of [-1, 0, 1]) {
      const u = x + k * 2.14;
      if (full) windowHead(out, p, ivory, u, 2.01, 19.48, 24.48, 1.87, 5.08, true);
      windowHead(out, p, shade, u, 1.67, 19.51, 24.31, 1.63, 5.11, full);
    }
    if (!full) continue;
    block(out, p, marble, x, 7.76, 18.6, 19.57, 5, 6.04);
    block(out, p, marble, x, 1.68, 15.18, 16.51, 8.17, 8.76);
    oval(out, p, brass, x, 15.83, 0.52, 0.53, 8.78);
    for (const s of signs) {
      block(out, p, granite, x + s * 3.34, 0.49, 0, 10.28, 5.11, 7.36);
      block(out, p, ivory, x + s * 3.34, 0.81, 9.71, 10.44, 5.15, 7.55);
      for (const y of [4.68, 8.14]) panel(out, p, lamp, x + s * 2.74, 0.46, y, y + 0.73, 5.19);
    }
    for (const s of signs) {
      block(out, p, granite, x + s * 4.36, 0.63, 17.24, 35.42, 4.96, 6.05);
      block(out, p, ivory, x + s * 4.36, 0.9, 32.76, 35.72, 5.04, 6.46);
      block(out, p, stone, x + s * 4.36, 0.82, 0, 10.33, 7.9, 8.62);
    }
    for (let k = -2; k <= 2; k++) {
      panel(out, p, joint, x + k * 1.39, 0.88, 28.14, 34.94, 5.12);
      panel(out, p, stone, x + k * 1.39, 0.68, 28.4, 34.77, 5.15);
    }
  }
  block(out, p, marble, 0, 28.92, 17.16, 17.81, 4.97, 8.66);
  if (full) {
    block(out, p, tile, 0, 58.9, 0, 0.14, 8.12, 18.6);
    for (let k = -5; k <= 5; k++) {
      const x = k * 4.8;
      panel(out, p, granite, x, 0.23, 0, 0.15, 18.62);
      out.stick(granite, p(x, 0.143, 8.17), p(x, 0.143, 18.61), 0.12, 0.018);
    }
    for (const s of signs) {
      block(out, p, granite, s * 32.8, 8.62, 0, 22.41, -15.5, 0.94);
      block(out, p, tile, s * 32.8, 9.01, 21.67, 22.84, -15.74, 1.17);
      for (let k = 0; k < 3; k++) windowHead(out, p, shade, s * (30.56 + k * 2.34), 1.56, 9.21, 14.12, 1.69, 1.01, true);
    }
    block(out, p, granite, 0, 29.2, 40.04, 40.61, -11.14, 4.94);
    block(out, p, joint, 0, 6.4, 40.6, 41.14, -6.34, -0.11);
    block(out, p, basalt, 0, 5.66, 41.13, 41.22, -5.97, -0.48);
    block(out, p, joint, 0, 29.1, 35.41, 36.14, 4.9, 6.4);
    for (let i = -11; i <= 11; i++) block(out, p, ivory, i * 1.22, 0.69, 39.96, 41.19, 5.44, 6.19);
    for (const s of signs) block(out, p, granite, s * 14.72, 0.67, 0, 17.26, 5, 8.24);
  }
  for (const s of signs) {
    const [x, , z] = p(s * 21.66, 0, 1.04);
    minaret(out, x, z, true, full);
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  mataf(out, full);
  halls(out, full);
  gate(out, full);
  for (const [x, z] of [[-301, -209], [-256, -261], [-52, -284], [127, 46]] as const) {
    minaret(out, x, z, false, full);
  }
  kaaba(out, full);
  return out.done();
}

export const greatMosqueOfMecca: Landmark = {
  id: "great-mosque-of-mecca",
  name: { en: "Great Mosque of Mecca", ja: "メッカの大モスク" },
  place: { en: "Mecca, Saudi Arabia", ja: "サウジアラビア・メッカ" },
  year: 638,
  status: "real",
  height,
  heights: { architectural: height },
  heightSource: { en: "English Wikipedia", ja: "ウィキペディア英語版" },
  at: { lon: 39.82611111, lat: 21.4225 },
  turn: 195,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Saudipics.com (CC BY-SA 4.0), Richard Mortel from Riyadh, Saudi Arabia (CC BY 2.0), TaLha Hussain (BAIG) (CC BY 3.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのSaudipics.com（CC BY-SA 4.0）、Richard Mortel from Riyadh, Saudi Arabia（CC BY 2.0）、TaLha Hussain (BAIG)（CC BY 3.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "We followed the Kaaba’s gold bands and door, the arches around the courtyard, the three domes and the minarets in the photographs.",
      ja: "写真を見ながら、カアバの金色の帯と扉、中庭を囲むアーチ、三つのドームと塔の形をなぞりました。",
    },
  },
  tags: ["mosque", "monument", "mecca", "kaaba", "saudi-arabia"],
  setting: { surroundings: "city", light: "flood", lamp: "#fff5df", show: false },
  build,
};
