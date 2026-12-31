import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import { ring } from "../parts/plan.ts";
import type { Detail, Landmark } from "../types.ts";

const stone = "powStone";
const edge = "powEdge";
const relief = "powCarving";
const recess = "powReveal";
const glass = "powGlass";
const lead = "powLead";
const roof = "powRoof";
const gold = "powGilt";
const blue = "powBlue";
const white = "powOpal";
const pi = Math.PI;
const signs = [-1, 1];
const cardinal = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const;

function wall(out: Builder, x: number, z: number, nx: number, nz: number) {
  const normal: Vec3 = [nx, 0, nz];
  const across = (w: number): Vec3 => [nz * w, 0, -nx * w];
  const p = (u: number, y = 0, d = 0): Vec3 => [x + nz * u + nx * d, y, z - nx * u + nz * d];
  function pane(m: MaterialName, u: number, w: number, a: number, b: number, d: number, shade = 1): void {
    out.pane(m, p(u - w / 2, a, d), across(w), [0, b - a, 0], shade);
  }
  function block(m: MaterialName, u: number, w: number, a: number, b: number, back: number, d: number, shade = 1): void {
    out.block(m, p(u - w / 2, a, back), across(w), [0, b - a, 0], [nx * (d - back), 0, nz * (d - back)], shade);
  }
  function rib(m: MaterialName, u: number, w: number, a: number, b: number, depth: number, d = 0): void {
    out.rib(m, p(u, a, d), p(u, b, d), w, depth, normal);
  }
  function rail(m: MaterialName, u: number, w: number, y: number, h: number, depth: number, d = 0): void {
    out.rib(m, p(u - w / 2, y, d), p(u + w / 2, y, d), h, depth, normal);
  }
  function diamond(m: MaterialName, u: number, y: number, r: number, h: number, d: number, shade = 1): void {
    out.quad(m, p(u, y - h, d), p(u + r, y, d), p(u, y + h, d), p(u - r, y, d), shade);
  }
  return { out, p, pane, block, rib, rail, diamond };
}

type Wall = ReturnType<typeof wall>;

function square(out: Builder, x: number, z: number, w: number, depth: number): Wall[] {
  return cardinal.map(([nx, nz]) => wall(out, x + nx * w / 2, z + nz * depth / 2, nx, nz));
}

function octagon(out: Builder, x: number, z: number, r: number, i: number): Wall {
  const a = (i + 0.5) * pi / 4;
  const nx = Math.sin(a);
  const nz = Math.cos(a);
  return wall(out, x + r * Math.cos(pi / 8) * nx, z + r * Math.cos(pi / 8) * nz, nx, nz);
}

function mass(out: Builder, m: MaterialName, x: number, z: number, w: number, d: number, y: number, top: number, shade = 1): void {
  out.box(m, [x - w / 2, y, z - d / 2], [x + w / 2, top, z + d / 2], shade, "-y");
}

function gabledRange(out: Builder, x: number, z: number, w: number, d: number, h: number, rise: number, alongX: boolean, shade = 1): void {
  for (const [nx, nz] of cardinal) {
    const f = wall(out, x + nx * w / 2, z + nz * d / 2, nx, nz);
    const span = nx ? d : w;
    f.pane(stone, 0, span, 0, h, 0, shade);
    const a = f.p(-span / 2, h);
    const b = f.p(span / 2, h);
    if ((nz !== 0) === alongX) {
      const run = (nx ? w : d) / 2;
      out.quad(roof, a, b, f.p(span / 2, h + rise, -run), f.p(-span / 2, h + rise, -run));
    } else {
      out.tri(roof, a, b, f.p(0, h + rise));
    }
  }
}

function hip(out: Builder, m: MaterialName, x: number, z: number, w: number, d: number, a: number, b: number, tw: number, td: number): void {
  for (const [nx, nz] of cardinal) {
    const f = wall(out, x, z, nx, nz);
    const u = (nx ? d : w) / 2;
    const v = (nx ? w : d) / 2;
    const s = (nx ? td : tw) / 2;
    const t = (nx ? tw : td) / 2;
    out.quad(m, f.p(-u, a, v), f.p(u, a, v), f.p(s, b, t), f.p(-s, b, t));
  }
  out.pane(m, [x - tw / 2, b, z + td / 2], [tw, 0, 0], [0, 0, -td]);
}

function point(out: Builder, m: MaterialName, x: number, z: number, r: number, y: number, top: number, n = 4): void {
  const plan = ring(n, r, n === 4 ? pi / 4 : 0, x, z);
  plan.forEach(([a, b], i) => {
    const [c, d] = plan[(i + 1) % n]!;
    out.tri(m, [a, y, b], [c, y, d], [x, top, z]);
  });
}

function finial(out: Builder, x: number, z: number, y: number, h: number, r: number): void {
  out.block(stone, [x - r / 2, y, z - r / 2], [r, 0, 0], [0, h * 0.45, 0], [0, 0, r]);
  mass(out, edge, x, z, r * 1.28, r * 1.28, y + h * 0.39, y + h * 0.47);
  if (h > 4) {
    out.turned(stone, [[r * 0.73, y + h * 0.47], [r * 0.47, y + h * 0.62],
      [r * 0.51, y + h * 0.65], [r * 0.11, y + h * 0.89]], x, z, 4);
  } else point(out, stone, x, z, r * 0.84, y + h * 0.47, y + h * 0.93);
  point(out, gold, x, z, r * 0.23, y + h * 0.84, y + h);
}

function lancet(f: Wall, u: number, w: number, a: number, b: number, rise: number, d: number, m: MaterialName, mould = 0): void {
  const { p, out } = f;
  const spring = b - rise;
  const head = (i: number, t: number): Vec3 => {
    const k = i - 2;
    return p(u + Math.sign(k) * (Math.abs(k) === 2 ? 1 : 0.72) * (w / 2 + t),
      spring + (Math.abs(k) === 2 ? 0 : k ? 0.61 : 1) * (rise + t), d + t * 0.65);
  };
  f.pane(m, u, w, a, spring, d);
  out.quad(m, head(0, 0), head(4, 0), head(3, 0), head(1, 0));
  out.tri(m, head(1, 0), head(3, 0), head(2, 0));
  if (!mould) return;
  for (let i = 0; i < 4; i++) out.quad(edge, head(i, 0), head(i + 1, 0), head(i + 1, mould), head(i, mould));
  for (const s of signs) {
    const c = u + s * (w + mould) / 2;
    if (mould < 0.15) f.pane(stone, c, mould, a, spring, d + mould * 0.34);
    else f.rib(edge, c, mould, a, spring, mould * 0.65, d);
  }
}

function lights(f: Wall, u: number, w: number, a: number, b: number, n: number, rich: boolean): void {
  const pitch = w / n;
  const mid = a + (b - a) * 0.44;
  f.pane(recess, u, w + 0.22, a - 0.09, b + 0.11, 0.026, 0.81);
  if (!rich) {
    f.pane(glass, u, w, a, b - 0.19, 0.044);
    for (let j = 1; j < n; j++) f.pane(stone, u - w / 2 + j * pitch, 0.13, a, b, 0.07);
    f.pane(stone, u, w, mid, mid + 0.14, 0.08);
    return;
  }
  for (let j = 0; j < n; j++) {
    const c = u - w / 2 + (j + 0.5) * pitch;
    const spring = b - 1.07 * pitch;
    const v = pitch * 0.46;
    const shade = 0.85 + 0.14 * Math.sin(7 * u + j * 3 + a);
    f.pane(glass, c, 2 * v, a, spring, 0.047, shade);
    f.out.tri(glass, f.p(c - v, spring, 0.047), f.p(c + v, spring, 0.047), f.p(c, b, 0.047));
    f.pane(lead, c, 0.037, a, spring, 0.068);
    f.diamond(stone, c, spring + pitch * 0.19, v * 0.62, pitch * 0.4, 0.087);
    f.diamond(recess, c, spring + pitch * 0.19, v * 0.37, pitch * 0.25, 0.097);
    for (const s of signs) {
      const left = Math.min(c, c + s * v);
      const right = Math.max(c, c + s * v);
      const y = s > 0 ? b : spring;
      const top = s > 0 ? spring : b;
      f.out.quad(stone, f.p(left, y, 0.065), f.p(right, top, 0.065), f.p(right, top + 0.12, 0.115), f.p(left, y + 0.12, 0.115));
    }
    if (j) f.rib(stone, c - pitch / 2, j * 2 === n ? 0.19 : 0.125, a, b + 0.1, 0.19);
  }
  for (const s of signs) f.rib(edge, u + s * (w / 2 + 0.08), 0.16, a - 0.1, b + 0.13, 0.23);
  f.rail(stone, u, w, mid, 0.17, 0.19);
  for (const v of [0.14, 0.29, 0.59, 0.74]) f.pane(lead, u, w, a + (b - a) * v, a + (b - a) * v + 0.044, 0.073);
}

function diaper(f: Wall, u: number, w: number, y: number, h: number, n: number, d: number): void {
  const pitch = w / n;
  f.pane(relief, u, w, y - h / 2, y + h / 2, d, 0.84);
  for (let i = 0; i < n; i++) {
    const c = u + (i + 0.5) * pitch - w / 2;
    f.diamond(edge, c, y, pitch * 0.46, h * 0.49, d + 0.025, 0.88);
    f.diamond(relief, c, y, pitch * 0.26, h * 0.29, d + 0.045, 0.73);
  }
}

function dormer(f: Wall, u: number, y: number, d: number, w: number, h: number): void {
  const { p, out } = f;
  f.block(lead, u, w, y, y + h * 0.65, d - w * 1.2, d);
  f.pane(recess, u, w * 0.63, y + h * 0.09, y + h * 0.58, d + 0.024, 0.45);
  const a = p(u - w * 0.66, y + h * 0.62, d + 0.09);
  const b = p(u + w * 0.66, y + h * 0.62, d + 0.09);
  const c = p(u, y + h, d + 0.09);
  const back = p(u, y + h, d - w * 1.2);
  out.tri("powSeam", a, b, c);
  out.quad(roof, a, c, back, p(u - w * 0.66, y + h * 0.62, d - w * 1.2));
  out.quad(roof, c, b, p(u + w * 0.66, y + h * 0.62, d - w * 1.2), back);
  point(out, gold, c[0], c[2], 0.11, c[1] - 0.06, c[1] + 0.38);
}

// The river windows run in groups of four lights between the projecting piers.
function wing(out: Builder, x: number, z: number, length: number, n: number, h: number, side: number, full: boolean): void {
  const w = side ? 15 : length;
  const d = side ? length : 15;
  const pitch = length / n;
  const nz = side ? 0 : 1;
  const f = wall(out, x + side * 7.5, z + nz * 7.5, side, nz);
  if (!full) {
    gabledRange(out, x, z, w, d, h, 5.44, !side);
    for (let i = 0; i < n; i++) {
      const u = i * pitch - length / 2;
      f.pane(glass, u + pitch / 2, pitch * 0.46, 5, h - 4.6, 0.06);
      if (i) out.tri(stone, f.p(u - 0.86, h), f.p(u + 0.86, h), f.p(u, h + 7.6));
    }
    if (!side) f.pane(stone, 0, length, 10.55, 13.33, 0.09);
    return;
  }
  const inner = wall(out, x - side * 7.5, z - nz * 7.5, -side, -nz);
  mass(out, stone, x, z, w, d, 0, h);
  hip(out, roof, x, z, w, d, h - 0.03, h + 5.44, side ? 3.6 : w - 2, side ? d - 2 : 3.6);
  if (full) {
    f.block(lead, 0, length - 2, h + 5.35, h + 5.72, -5.95, -5.66);
    for (let j = 1; j < 6; j++) {
      const y = h + j * 0.91;
      const run = j * 0.95;
      out.quad(lead, f.p(1 - length / 2, y, -run + 0.04), f.p(length / 2 - 1, y, -run + 0.04),
        f.p(length / 2 - 1, y + 0.06, -run - 0.02), f.p(1 - length / 2, y + 0.06, -run - 0.02));
    }
    f.block("powPlinth", 0, length, 0, 1.04, -0.04, 0.38);
    for (const y of [4.25, 10.87, 13.03, 20.3, h - 1.42, h - 0.14]) {
      f.rail(edge, 0, length, y, 0.22, 0.39);
      f.pane(relief, 0, length, y - 0.32, y - 0.1, 0.045, 0.71);
    }
  }
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) * pitch - length / 2;
    const span = pitch * 0.515;
    lights(f, u, span, 4.94, 10.47, 4, true);
    lights(f, u, span, 13.4, 19.97, 4, true);
    const attic = h > 28 ? 25.14 : h - 1.75;
    lights(f, u, span, 20.85, attic, 4, false);
    if (h > 28) {
      f.rail(edge, u, pitch, 25.47, 0.21, 0.36);
      lights(f, u, span, 25.76, h - 1.61, 4, false);
    }
    f.pane(recess, u, 1.73, 1.46, 3.23, 0.04);
    f.rib(stone, u, 0.16, 1.46, 3.29, 0.12);
    f.rail(edge, u, 2.03, 3.3, 0.17, 0.23);
    diaper(f, u, pitch - 0.85, 11.95, 1.62, 4, 0.06);
    diaper(f, u, pitch - 0.78, h - 0.79, 0.98, 5, 0.07);
    for (const s of signs) {
      const c = u + s * pitch * 0.342;
      f.rib(stone, c, 0.22, 4.42, h + 0.04, 0.36);
      f.pane(relief, c, 0.105, 13.43, 19.94, 0.37);
      f.diamond(edge, c, 16.58, 0.16, 0.49, 0.395);
      f.block(stone, c, 0.54, h - 0.21, h + 0.73, -0.34, 0.36);
      const [a, , b] = f.p(c, 0, 0.14);
      point(out, edge, a, b, 0.32, h + 0.7, h + 1.87);
    }
    f.block(stone, u, 1.22, h - 0.2, h + 1.06, -0.35, 0.32);
    diaper(f, u, 1.08, h + 0.48, 0.91, 2, 0.34);
    const crest = f.p(u, h + 1.04, 0.07);
    point(out, stone, crest[0], crest[2], 0.34, crest[1], crest[1] + 1.38);
    for (const y of [5, 13.5, 21]) lights(inner, u, 2.68, y, y === 21 ? h - 1.4 : y + 5.5, 3, false);
    inner.rib(stone, u - pitch / 2 + 0.22, 0.41, 0, h, 0.43);
    dormer(f, u, h + 2.18, -2.05, 0.98, 1.31);
    for (const s of [-1, 0, 1]) {
      const v = u + s * pitch / 3;
      out.pane("powSeam", f.p(v - 0.045, h + 0.04), [nz * 0.09, 0, -side * 0.09], [-side * 5.7, 5.47, -nz * 5.7]);
      if (Math.abs(v) < length / 2 - 1) {
        const [a, , b] = f.p(v, 0, -5.8);
        point(out, lead, a, b, 0.21, h + 5.68, h + 6.36);
      }
    }
    if (!i) continue;
    const v = u - pitch / 2;
    f.block(stone, v, 1.04, 0, h + 2.22, -0.17, 1.21);
    for (const s of signs) f.rib(edge, v + s * 0.41, 0.135, 1.13, h + 2.2, 0.17, 1.2);
    for (const y of [1.12, 4.23, 10.9, 13, 20.3, h - 0.15, h + 2.21]) f.rail(edge, v, 1.18, y, 0.23, 1.41);
    for (const y of [4.8, 13.44]) {
      lancet(f, v, 0.55, y, y + 5.75, 0.64, 1.23, relief);
      f.pane(stone, v, 0.23, y + 0.2, y + 4.94, 1.26);
    }
    const [a, , b] = f.p(v, 0, 0.64);
    finial(out, a, b, h + 2.2, 5.86, 0.81);
  }
}

function turret(out: Builder, x: number, z: number, h: number, full: boolean): void {
  const top = h + 12.35;
  if (!full) {
    point(out, stone, x, z, 1.95, h, top);
    return;
  }
  const shoulder = h + 1.74;
  const cap = top - 4.65;
  out.prism(stone, ring(8, 1.12, 0, x, z), 0, shoulder);
  out.prism(recess, ring(8, 0.65, 0, x, z), shoulder, cap, { shade: 0.65 });
  for (const y of [4.2, 10.92, 13, 20.28, h - 6.46, h - 1.22, shoulder, cap]) {
    out.prism(edge, ring(8, 1.24, 0, x, z), y - 0.17, y + 0.15, { top: y >= shoulder ? edge : false });
  }
  out.prism(edge, ring(8, 1, 0, x, z), shoulder + 2.04, shoulder + 2.31);
  for (const [a, b] of ring(8, 0.92, 0, x, z)) {
    out.stick(edge, [a, shoulder, b], [a, cap, b], 0.22);
    point(out, stone, a, b, 0.21, cap, cap + 1.31);
  }
  out.turned(stone, [[1.07, cap], [0.93, cap + 1.1], [0.43, cap + 2.2],
    [0.54, cap + 2.36], [0.17, top - 0.8], [0.29, top - 0.71]], x, z, 8);
  point(out, gold, x, z, 0.26, top - 0.91, top);
}

function pavilion(out: Builder, x: number, h: number, full: boolean): void {
  const end = Math.abs(x) > 95;
  const z = end ? 51.8 : 49;
  const w = 10.4;
  const d = end ? 26.6 : 21;
  if (full) {
    mass(out, stone, x, z, w, d, 0, h);
    hip(out, roof, x, z, w, d, h - 0.05, h + 5.7, 3.6, d - 7);
  } else gabledRange(out, x, z, w, d, h, 5.7, false);
  for (const s of signs) for (const t of signs) turret(out, x + s * 4.75, z + t * (d / 2 - 0.5), h, full);
  square(out, x, z, w, d).forEach((f, i) => {
    const side = i % 2 === 1;
    const span = side ? d : w;
    if (!full) {
      if (!side) {
        f.pane(glass, 0, 4.2, 5, 20, 0.07);
        f.pane(glass, 0, 4.2, h - 7.6, h - 2, 0.07);
      }
      return;
    }
    for (const y of [4.2, 10.92, 13, 20.28, h - 9.4, h - 7.91, h - 1.22, h - 0.12]) {
      f.rail(edge, 0, span, y, 0.23, 0.48);
      f.pane(relief, 0, span, y - 0.42, y - 0.12, 0.06, 0.76);
    }
    const count = side ? (end ? 5 : 4) : 1;
    const pitch = (span - 2.1) / count;
    for (let j = 0; j < count; j++) {
      const u = (j + 0.5 - count / 2) * pitch;
      const width = side ? 2.76 : 4.36;
      if (!side || j === 0 || j === count - 1) {
        lights(f, u, width, 4.84, 10.49, 4, !side);
        lights(f, u, width, 13.38, 19.89, 4, !side);
        diaper(f, u, pitch, 11.94, 1.45, 5, 0.09);
        f.pane(recess, u, 1.44, 1.12, 3.19, 0.06);
      }
      if (!side || j === 0 || j === count - 1) lights(f, u, width, 20.86, h - 9.84, 4, !side);
      lancet(f, u, width, h - 7.41, h - 1.83, 1.8, 0.045, recess, 0.21);
      for (let k = -1; k <= 1; k++) {
        lancet(f, u + k * width * 0.31, width * 0.26, h - 7.37, h - 2.16 - Math.abs(k) * 0.78, 0.7, 0.089, glass);
        if (k) f.rib(stone, u + k * width * 0.155, 0.14, h - 7.38, h - 2.65, 0.18);
      }
      f.rail(stone, u, width, h - 5.46, 0.17, 0.23);
      if (!side) {
        for (const s of signs) {
          const v = s * 3.19;
          f.rib(stone, v, 0.74, 4.34, h, 0.49);
          for (const y of [5, 13.48, h - 7.46]) {
            lancet(f, v, 0.47, y, y + 5.1, 0.67, 0.51, relief);
            f.diamond(edge, v, y + 2.53, 0.23, 0.6, 0.54);
          }
          f.diamond(edge, s * 0.68, h - 3.02, 0.46, 0.53, 0.26);
          f.diamond(recess, s * 0.68, h - 3.02, 0.27, 0.35, 0.28);
        }
        diaper(f, 0, span - 2, h - 0.67, 0.83, 9, 0.1);
        dormer(f, 0, h + 2.54, -1.43, 1.1, 1.45);
      }
      diaper(f, u, pitch, h - 8.67, 1.03, 5, 0.07);
      for (const s of signs) f.rib(edge, u + s * (width / 2 + 0.43), 0.21, 1.06, h + 0.04, 0.39);
    }
    const merlons = side ? (end ? 11 : 9) : 6;
    for (let j = 1; j < merlons; j++) {
      const [a, , b] = f.p((j / merlons - 0.5) * (span - 1.1));
      f.block(stone, (j / merlons - 0.5) * (span - 1.1), 1.14, h - 0.21, h + 0.89, -0.48, 0.19);
      finial(out, a, b, h + 0.87, j % 2 ? 2.13 : 4.14, 0.46);
    }
  });
}

// The long hall, the two chambers and the cross ranges enclose the courts.
function courtRange(out: Builder, x: number, z: number, w: number, d: number, h: number, rise: number, full: boolean): void {
  const along = w > d;
  if (!full) {
    gabledRange(out, x, z, w, d, h, rise, along, 0.94);
    return;
  }
  mass(out, stone, x, z, w, d, 0, h, 0.94);
  hip(out, roof, x, z, w, d, h - 0.07, h + rise, along ? w - 4 : 2.7, along ? 2.7 : d - 4);
  mass(out, edge, x, z, w + 0.65, d + 0.65, h - 0.54, h - 0.05);
  square(out, x, z, w, d).forEach((f, i) => {
    const length = i % 2 ? d : w;
    const n = Math.max(2, Math.round(length / 5.55));
    const pitch = length / n;
    const longFace = (i % 2 === 0) === along;
    const hall = rise === 12;
    if (longFace) {
      const run = ((along ? d : w) - 2.7) / 2;
      f.block(lead, 0, length - 4, h + rise - 0.15, h + rise + 0.32, -run - 0.33, -run);
      for (let k = 1; k < 5; k++) {
        const y = h + rise * k / 5;
        const back = -run * k / 5 + 0.04;
        const u = length / 2 - 2;
        out.quad(lead, f.p(-u, y, back), f.p(u, y, back), f.p(u, y + 0.08, back - 0.05), f.p(-u, y + 0.08, back - 0.05));
      }
    }
    f.rail(edge, 0, length, 4.2, 0.28, 0.36);
    f.rail(edge, 0, length, 12, 0.33, 0.39);
    for (let j = 0; j < n; j++) {
      const u = (j + 0.5 - n / 2) * pitch;
      if (!longFace && !hall) {
        for (const a of [5, 13.3]) f.pane(glass, u, pitch * 0.54, a, a + 5.82, 0.05);
        continue;
      }
      if (hall) {
        lancet(f, u, pitch * 0.61, 6, h - 1.41, 2.28, 0.05, glass, 0.25);
        for (const s of signs) f.rib(stone, u + s * pitch * 0.1, 0.145, 6, h - 2.5, 0.25);
        f.block(stone, u - pitch / 2 + 0.39, 0.92, 0, h + 0.76, -0.1, 1.3);
        f.block(relief, u - pitch / 2 + 0.39, 1.24, 0, 8.4, -0.2, 1.8);
        const [a, , b] = f.p(u - pitch / 2 + 0.39, 0, 0.68);
        point(out, stone, a, b, 0.74, h + 0.74, h + 3.9);
      } else {
      lights(f, u, pitch * 0.56, 5, 10.92, 3, false);
      lights(f, u, pitch * 0.56, 13.3, h - 1.73, 3, false);
      if (j) {
        const v = u - pitch / 2;
        f.rib(stone, v, 0.67, 0, h, 0.56);
        const [a, , b] = f.p(v, h, 0.16);
        point(out, stone, a, b, 0.61, h - 0.23, h + 3.41);
      }
      }
      if (longFace && j > 0 && j < n - 1) {
        const run = ((along ? d : w) - 2.7) / 2;
        dormer(f, u, h + rise * 0.3, -run * 0.3, 1.33, 1.82);
        for (const v of [u - pitch / 2, u]) {
          out.quad("powSeam", f.p(v, h), f.p(v + 0.11, h), f.p(v + 0.11, h + rise + 0.05, -run), f.p(v, h + rise + 0.05, -run));
        }
      }
    }
  });
}

function lantern(out: Builder, x: number, z: number, h: number, r: number, full: boolean): void {
  if (!full) {
    mass(out, lead, x, z, r * 1.4, r * 1.4, 19, h - 8);
    point(out, roof, x, z, r, h - 8, h);
    return;
  }
  const n = 8;
  out.prism(stone, ring(n, r, 0, x, z), 19, h - 14);
  out.prism(lead, ring(n, r * 0.87, 0, x, z), h - 14, h - 8);
  out.turned(roof, [[r * 1.1, h - 8], [r * 0.49, h - 5.2], [r * 0.48, h - 2.3], [r * 0.09, h - 0.45]], x, z, n);
  point(out, lead, x, z, r * 0.12, h - 0.48, h, n);
  for (const y of [h - 15, h - 13.9, h - 8, h - 5.2]) out.prism("powSeam", ring(8, y === h - 5.2 ? r * 0.54 : r * 1.08, 0, x, z), y - 0.16, y + 0.17);
  for (let i = 0; i < 8; i++) {
    const f = octagon(out, x, z, r * 0.87, i);
    f.pane(recess, 0, r * 0.52, h - 13.58, h - 8.19, 0.03, 0.34);
    for (let j = 0; j < 8; j++) f.pane("powSeam", 0, r * 0.57, h - 13.33 + j * 0.65, h - 13.21 + j * 0.65, 0.07, 0.75);
    const g = octagon(out, x, z, r * 0.48, i);
    g.pane(lead, 0, r * 0.26, h - 4.97, h - 2.51, 0.05);
    const [a, , b] = g.p(-r * 0.18);
    point(out, lead, a, b, 0.17, h - 2.67, h - 0.71);
  }
  for (const [a, b] of ring(8, r, 0, x, z)) {
    out.stick(stone, [a, h - 15, b], [a, h - 7.5, b], 0.26);
    point(out, lead, a, b, 0.32, h - 7.55, h - 5.5);
    out.stick("powSeam", [a, h - 8, b], [(a + x) / 2, h - 5.1, (b + z) / 2], 0.11);
  }
}

// The covered terrace stops short of the two projecting river ends.
function terrace(out: Builder, full: boolean): void {
  if (!full) {
    mass(out, "powPlinth", 0, 57.7, 266.8, 16.8, 0, 1.49);
    mass(out, "powCanvas", -46, 61.46, 105, 5.6, 1.49, 4.65);
    return;
  }
  mass(out, "powPlinth", 0, 55, 266.8, 11.4, 0, 1.37);
  mass(out, "powPlinth", 0, 61, 266.8, 10.2, 0, 1.38);
  mass(out, stone, 0, 61, 266.8, 10.2, 1.38, 1.49);
  mass(out, glass, -46, 61.46, 105, 5.6, 1.49, 3.86);
  hip(out, "powCanvas", -46, 61.46, 105.5, 6.05, 3.84, 4.94, 104, 1.1);
  mass(out, "powPlinth", 0, 65.87, 201, 0.62, 1.42, 2.13);
  mass(out, edge, 0, 65.87, 201, 0.85, 2.13, 2.34);
  for (let k = -12; k <= 12; k++) {
    mass(out, stone, k * 8, 65.86, 0.93, 0.97, 0, 2.81);
    mass(out, edge, k * 8, 65.86, 1.11, 1.15, 2.81, 3.04);
  }
  const f = wall(out, -46, 64.26, 0, 1);
  f.rail("powCanvas", 0, 105.6, 3.77, 0.36, 0.3);
  for (let j = -21; j <= 21; j++) {
    const u = j * 2.5;
    f.rib(edge, u, 0.12, 1.48, 3.86, 0.16);
    if (Math.abs(j) < 21) out.quad("powSeam", f.p(u, 3.89, 0.22), f.p(u + 0.09, 3.89, 0.22),
      f.p(u + 0.09, 4.99, -2.25), f.p(u, 4.99, -2.25));
  }
}

function palace(out: Builder, full: boolean): void {
  const pitch = (266 - 6 * 10.4) / 43;
  mass(out, "powPlinth", -4, -1, 245, 108, 0, 0.24, 0.71);
  let x = -133;
  for (const [n, height, eaves] of [[3, 34.1, 26], [14, 34.1, 24.86], [11, 36.3, 29.16],
    [12, 37.2, 25.2], [3, 35.6, 26.2], [0, 35.6, 0]] as const) {
    pavilion(out, x + 5.2, height, full);
    x += 10.4;
    if (n) wing(out, x + n * pitch / 2, n === 3 ? 55 : 49, n * pitch, n, eaves, 0, full);
    x += n * pitch;
  }
  wing(out, -125.5, -2, 81, 17, 26.4, -1, full);
  wing(out, 125.5, 8.1, 60.8, 13, 26.32, 1, full);
  terrace(out, full);
  courtRange(out, -63, -47, 96, 17, 25, 6, full);
  courtRange(out, 5, -40, 28, 36, 26.4, 6.5, full);
  courtRange(out, 64, -43, 91, 25, 20.4, 12, full);
  courtRange(out, -51, -10, 85, 23, 26, 7.8, full);
  courtRange(out, 55, -10, 76, 22, 24.4, 6.2, full);
  for (const c of [-99, -29, 6, 38, 101]) courtRange(out, c, 20, 13.6, 43, 21.7, 5.1, full);
  for (const c of [-100, -23, 101]) courtRange(out, c, -29, 13.2, 31, 22.1, 4.9, full);
  courtRange(out, 112, -29, 16, 14, 19.7, 4, full);
  lantern(out, -55, -10, 49.2, 4.02, full);
  lantern(out, -43, -10, 55.8, 4.33, full);
  lantern(out, 92, -10, 48.2, 3.34, full);
  lantern(out, -99, 21, 42.4, 2.45, full);
}

function flag(out: Builder, x: number, z: number, full: boolean): void {
  const cloth = (t: number, y: number, d: number): Vec3 =>
    [x - 6.28 * t, 95.92 - 2.28 * t - 3.23 * y + 0.37 * Math.sin(7 * t), z + 0.42 * Math.sin(13 * t) + d];
  const n = full ? 10 : 1;
  for (let j = 0; j < n; j++) {
    const a = j / n;
    const b = (j + 1) / n;
    for (const s of signs) {
      const stripe = (m: MaterialName, l: number, r: number, y: number, v: number, h: number, d: number) => {
        const p = cloth(l, y, s * d);
        const q = cloth(r, v, s * d);
        const t = cloth(r, v + h, s * d);
        const u = cloth(l, y + h, s * d);
        if (s > 0) out.quad(m, p, q, t, u);
        else out.quad(m, u, t, q, p);
      };
      stripe(blue, a, b, 0, 0, 1, 0);
      if (!full) {
        stripe("powRed", a, b, 0.34, 0.34, 0.32, 0.04);
        continue;
      }
      for (const k of signs) {
        const y = 0.43 + k * (a - 0.5) * 0.86;
        const v = 0.43 + k * (b - 0.5) * 0.86;
        stripe(white, a, b, y, v, 0.14, 0.012);
        stripe("powRed", a, b, y + 0.04, v + 0.04, 0.06, 0.024);
      }
      if (b > 0.4 && a < 0.6) stripe(white, Math.max(a, 0.4), Math.min(b, 0.6), 0, 0, 1, 0.035);
      stripe(white, a, b, 0.34, 0.34, 0.32, 0.044);
      if (b > 0.44 && a < 0.56) stripe("powRed", Math.max(a, 0.44), Math.min(b, 0.56), 0, 0, 1, 0.055);
      stripe("powRed", a, b, 0.405, 0.405, 0.19, 0.065);
    }
  }
}

// Each of Victoria Tower's four octagonal turrets opens into two tiers of arches.
function victoriaTurret(out: Builder, x: number, z: number, full: boolean): void {
  if (!full) {
    mass(out, stone, x, z, 3.87, 3.87, 0, 76);
    point(out, stone, x, z, 2.55, 76, 84.3);
    return;
  }
  out.prism(stone, ring(8, 2.28, 0, x, z), 0, 67.6, { shade: 0.9 });
  for (const y of [1.2, 12.8, 18.55, 19.84, 33.5, 34.7, 38.65, 39.91, 53.52, 54.8, 58.9, 60.1, 63.7, 67.6, 72.1, 76.2]) {
    out.prism(edge, ring(8, y > 72.5 ? 1.83 : 2.39, 0, x, z), y - 0.13, y + 0.16, { top: y >= 67.6 ? edge : false, shade: 0.87 });
  }
  for (let i = 0; i < 8; i++) {
    const f = octagon(out, x, z, 2.28, i);
    f.rib(edge, 0.79, 0.16, 0.23, 67.58, 0.16);
    for (const y of [1.56, 7.12, 13.15, 20.13, 26.92, 35, 40.23, 46.77, 55.11, 60.4, 64.1]) {
      const h = y < 18 ? 4.83 : y < 33 || (y > 40 && y < 50) ? 6.12 : 3.14;
      for (const s of signs) {
        lancet(f, s * 0.35, 0.55, y, y + h, 0.51, 0.045, relief);
        f.diamond(recess, s * 0.35, y + h - 0.48, 0.14, 0.19, 0.063, 0.83);
      }
    }
    for (const [r, a, b] of [[2.13, 67.6, 72.1], [1.61, 72.1, 76.2]] as const) {
      const g = octagon(out, x, z, r, i);
      const u = r * Math.sin(pi / 8);
      g.block(stone, -u, 0.41, a, b, -0.38, 0.12, 0.84);
      for (const s of signs) out.stick(relief, g.p(s * u, b - 1.02), g.p(0, b - 0.08), 0.24, 0.34);
      g.block(stone, 0, 2 * u, a, a + 0.78, -0.29, 0.03, 0.91);
      g.rail(edge, 0, u * 2, a + 0.86, 0.17, 0.29, -0.19);
      if (r > 2) {
        const [c, , d] = g.p(-u, b);
        point(out, stone, c, d, 0.24, b, b + 1.62);
      }
    }
  }
  out.turned(relief, [[1.85, 76.2], [1.78, 77.4], [1.19, 78.52], [0.62, 80.1], [0.31, 82.58], [0.58, 82.88]], x, z, 8);
  for (const [r, y] of [[1.91, 76.65], [1.42, 78.28], [0.78, 80], [0.58, 81.18]] as const) {
    out.prism(stone, ring(8, r, 0, x, z), y, y + 0.16, { top: false });
  }
  for (const [a, b] of ring(8, 1.64, 0, x, z)) {
    point(out, edge, a, b, 0.28, 76.23, 78.46);
    out.stick(edge, [a, 77.28, b], [x + (a - x) * 0.33, 80.43, z + (b - z) * 0.33], 0.13);
  }
  out.turned(gold, [[0.32, 82.81], [0.61, 83.29], [0.19, 83.68]], x, z, 8);
  point(out, gold, x, z, 0.28, 83.65, 84.3);
}

function victoria(out: Builder, full: boolean): void {
  const x = -119.9;
  const z = -46.8;
  mass(out, stone, x, z, 19.1, 19.1, 0, 62.21, 0.88);
  hip(out, lead, x, z, 19.1, 19.1, 62.2, 68.1, 12.1, 12.1);
  for (const s of signs) for (const t of signs) victoriaTurret(out, x + s * 8.23, z + t * 8.23, full);
  for (const f of square(out, x, z, 19.1, 19.1)) {
    for (const a of [20.37, 40.45]) for (let j = -1; j <= 1; j++) {
      const u = j * 3.54;
      if (!full) {
        f.pane(glass, u, 2.53, a, a + 10.94, 0.07);
        continue;
      }
      const top = a + 11.77;
      lancet(f, u, 3.23, a - 0.12, top + 0.17, 2.43, 0.022, relief);
      lancet(f, u, 2.83, a, top, 2.1, 0.04, recess, 0.27);
      lancet(f, u, 2.38, a + 0.23, top - 0.37, 1.94, 0.071, glass, 0.115);
      for (let k = -1; k <= 1; k++) {
        f.rib(k ? lead : stone, u + k * 0.59, k ? 0.065 : 0.14, a + 0.21, top - 1.35, 0.18);
        f.diamond(stone, u + k * 0.56, top - 1.72, 0.32, 0.67, 0.21);
        f.diamond(recess, u + k * 0.56, top - 1.72, 0.21, 0.45, 0.23);
      }
      for (let k = 1; k < 19; k++) f.pane(lead, u, 2.35, a + 0.5 * k, a + 0.5 * k + 0.049, 0.102);
      f.rail(relief, u, 2.47, a + 4.66, 0.37, 0.21);
      diaper(f, u, 2.29, a + 4.66, 0.34, 4, 0.22);
      for (const s of signs) {
        f.rib(edge, u + s * 1.61, 0.14, a - 0.19, top + 0.47, 0.37);
        out.stick(edge, f.p(u + s * 1.47, top - 0.82, 0.28), f.p(u, top + 0.7, 0.28), 0.15);
      }
      f.diamond(edge, u, top + 0.72, 0.22, 0.45, 0.33);
      for (const s of signs) f.diamond(relief, u + s * 1.26, top + 0.18, 0.3, 0.6, 0.26);
    }
    if (!full) continue;
    lancet(f, 0, 9.56, 0.24, 12.32, 4.6, 0.04, recess, 0.67);
    lancet(f, 0, 8.6, 0.28, 11.65, 4.26, 0.093, lead, 0.28);
    for (let j = -6; j <= 6; j++) {
      f.rib(recess, j * 0.62, 0.12, 0.29, 11.19 - 0.089 * j * j, 0.21);
      lancet(f, j * 0.91, 0.67, 13.41, 17.99, 0.78, 0.054, relief, 0.096);
    }
    for (const y of [18.55, 33.5, 38.65, 53.52, 58.9]) {
      f.rail(edge, 0, 13.6, y, 0.19, 0.54);
      diaper(f, 0, 13.3, y + 0.64, 1, 14, 0.065);
      f.rail(edge, 0, 13.6, y + 1.25, 0.19, 0.54);
    }
    for (const a of [35.09, 55.14, 60.34]) for (let k = 0; k < 12; k++) {
      const u = (k - 5.5) * 0.93;
      const h = a > 60 ? 2.98 + (k % 4 === 1 || k % 4 === 2 ? 0.88 : 0) : 2.98;
      if (a > 60) f.block(stone, u, 0.94, 62.17, a + h + 0.21, -0.53, 0.01);
      lancet(f, u, 0.66, a, a + h, 0.54, 0.059, recess, 0.1);
    }
    for (let k = -3; k <= 3; k++) {
      const [a, , b] = f.p(1.86 * k, 0, -0.17);
      finial(out, a, b, 62.14, 4.25, 0.36);
    }
  }
  if (full) {
    for (const f of square(out, x, z, 12, 12)) {
      f.rail(gold, 0, 12, 68.48, 0.14, 0.19);
      for (let j = -7; j <= 7; j++) {
        const u = j * 0.81;
        f.rib(gold, u, 0.08, 67.98, 68.97, 0.15);
        f.diamond(gold, u, 68.55, 0.24, 0.29, 0.18);
        out.stick("powSeam", f.p(u, 68.1), f.p(u * 1.58, 62.21, 3.54), 0.07);
      }
    }
    mass(out, lead, x, z, 6.12, 6.12, 71.49, 71.78);
    out.stick(lead, [x, 68.05, z], [x, 78, z], 0.46);
    for (const f of square(out, x, z, 5.76, 5.76)) {
      for (let k = -3; k <= 3; k++) {
        const u = k * 0.9;
        f.block(lead, u, 0.22, 68.06, 71.76, -0.21, 0.09);
        f.rib(gold, u, 0.08, 68.06, 71.76, 0.17);
        if (k < 3) for (const s of signs) out.stick(gold, f.p(u + 0.45 + s * 0.45, 70.63), f.p(u + 0.45, 71.63), 0.093);
      }
      const [a, , b] = f.p(-2.82);
      finial(out, a, b, 71.67, 4.71, 0.48);
      for (const u of [-2.87, 0]) {
        out.stick(lead, f.p(u, 71.7), [x, 78.14, z], 0.26);
        out.stick(gold, f.p(u, 71.7, 0.15), f.p(0, 78.14, -2.73), 0.11);
      }
      out.stick(lead, f.p(-2.87, 71.7), [x, 90, z], 0.039);
    }
    out.turned(gold, [[0.56, 77.68], [0.63, 78.24], [0.22, 78.9]], x, z, 8);
  } else {
    mass(out, lead, x, z, 5.72, 5.72, 68.08, 71.74);
    hip(out, lead, x, z, 5.9, 5.9, 71.74, 78, 0.61, 0.61);
  }
  out.stick(lead, [x, 77.81, z], [x, 97.52, z], full ? 0.31 : 0.52);
  point(out, gold, x, z, 0.55, 97.47, 98.5);
  flag(out, x, z, full);
}

// The open lantern of the central spire stands above the glazed octagon.
function central(out: Builder, full: boolean): void {
  const x = 6;
  const z = -10;
  const r = 8.7;
  out.prism(stone, ring(8, r, 0, x, z), 0, 54.6);
  if (!full) {
    out.turned(stone, [[r, 54.6], [4.51, 61.31], [4.51, 71.33]], x, z, 8);
    point(out, stone, x, z, 4.51, 71.33, 91, 8);
    for (let i = 0; i < 8; i++) {
      octagon(out, x, z, r, i).pane(glass, 0, 4.58, 32, 53.1, 0.06);
      octagon(out, x, z, 4.51, i).pane(recess, 0, 2.38, 61.31, 71.33, 0.06);
    }
    return;
  }
  out.turned(stone, [[8.78, 54.6], [8.36, 56.34], [5.18, 61.31]], x, z, 8, () => 0.87);
  out.prism(stone, ring(8, 5.48, 0, x, z), 60.85, 61.46);
  for (let j = 1; j <= 6; j++) {
    const y = 56.34 + j * 0.67;
    out.prism(relief, ring(8, 8.58 - j * 0.43, 0, x, z), y - 0.12, y + 0.06);
  }
  for (const y of [31.1, 32.14, 54.26, 55.79]) out.prism(edge, ring(8, 9.07, 0, x, z), y - 0.17, y + 0.17);
  for (let i = 0; i < 8; i++) {
    const f = octagon(out, x, z, r, i);
    for (const s of signs) {
      const u = s * 1.38;
      lancet(f, u, 2.26, 32.75, 53.72, 1.39, 0.051, glass, 0.21);
      f.rib(stone, u, 0.19, 32.68, 53.35, 0.29);
      for (const y of [37.86, 43.03, 48.21]) f.rail(stone, u, 2.38, y, 0.19, 0.25);
      for (let j = 1; j < 24; j++) f.pane(lead, u, 2.26, 32.8 + j * 0.8, 32.86 + j * 0.8, 0.074);
      for (const k of signs) {
        f.diamond(stone, u + k * 0.51, 52.59, 0.42, 0.87, 0.16);
        f.diamond(recess, u + k * 0.51, 52.59, 0.27, 0.65, 0.18);
        f.pane(lead, u + k * 0.55, 0.05, 32.78, 52.46, 0.09);
      }
    }
    f.rib(edge, 0, 0.22, 32.1, 54.2, 0.35);
    for (let j = -2; j <= 2; j++) f.block(stone, j * 1.21, 0.63, 54.31, 55.86, -0.51, 0.49);
    const g = octagon(out, x, z, 6.71, i);
    g.block(stone, 0, 1.69, 56.68, 59.02, -1.62, 0.08);
    out.tri(stone, g.p(-0.85, 59, 0.08), g.p(0.85, 59, 0.08), g.p(0, 60.16, 0.08));
    for (const s of signs) out.stick(edge, g.p(s * 0.93, 58.92, 0.16), g.p(0, 60.24, 0.16), 0.19);
    lancet(g, 0, 1.18, 57, 59.78, 1, 0.12, recess, 0.19);
    g.rib(stone, 0, 0.14, 57, 59.7, 0.22);
    const h = octagon(out, x, z, 4.19, i);
    h.block(stone, -1.57, 0.83, 61.31, 71.6, -0.84, 0.31, 0.88);
    h.block(stone, 0, 0.25, 61.31, 71.43, -0.53, 0.16, 0.85);
    for (const y of [63.21, 65.62]) h.block(stone, 0, 3.26, y, y + 0.22, -0.52, 0.15);
    h.block(relief, 0, 3.26, 70.69, 71.48, -0.62, 0.2);
    for (const s of signs) {
      out.stick(stone, h.p(s * 1.48, 69.63), h.p(0, 71.09), 0.47, 0.58);
      for (const k of signs) out.stick(stone, h.p(s * 0.65 + k * 0.54, 68.95), h.p(s * 0.65, 70.32), 0.15, 0.26);
    }
    const a = i * pi / 4;
    const post = wall(out, x, z, Math.sin(a), Math.cos(a));
    post.block(stone, 0, 0.84, 23, 57.1, 7.98, 9.17);
    post.block(stone, 0, 0.69, 0, 50.88, 10.34, 11.12);
    post.rib(edge, 0, 0.29, 24, 50.74, 0.18, 11.1);
    for (const y of [32.4, 45.7]) {
      out.stick(stone, post.p(0, y, 10.84), post.p(0, y + 2.73, 8.58), 0.64, 0.91);
      post.block(edge, 0, 0.92, y - 0.13, y + 0.31, 10.25, 11.23);
    }
    for (const [radius, y, size, width] of [[10.77, 50.81, 5, 0.77], [8.66, 57, 6.3, 0.84], [5.59, 60.35, 9.32, 0.49], [4.21, 71.45, 5.02, 0.52]] as const) {
      const [c, , d] = post.p(0, y, radius);
      finial(out, c, d, y, size, width);
    }
    post.block(stone, 0, 0.55, 59.76, 60.58, 4.89, 5.84);
    out.stick(stone, post.p(0, 62.1, 5.58), post.p(0, 62.1, 4.08), 0.31);
    out.stick(stone, post.p(0, 65.91, 5.58), post.p(0, 67.78, 4.08), 0.37);
    post.block(stone, 0, 0.42, 64.42, 66.14, 5.37, 5.8);
    post.block(edge, 0, 0.74, 71.51, 72.56, 3.81, 4.59);
  }
  out.prism(stone, ring(8, 4.44, 0, x, z), 71.33, 72.49);
  out.turned(stone, [[4.43, 72.49], [3.36, 73.22], [3.23, 75.11], [2.54, 75.54], [0.3, 88.17]], x, z, 8, () => 0.81);
  for (const [a, b] of ring(8, 1)) {
    out.stick(relief, [x + a * 2.54, 75.54, z + b * 2.54], [x + a * 0.33, 88.13, z + b * 0.33], 0.21);
    for (let k = 0; k < 19; k++) {
      const r0 = 2.56 - k * 0.115;
      const y = 75.57 + k * 0.64;
      point(out, relief, x + a * r0, z + b * r0, 0.29, y, y + 0.39);
    }
  }
  for (const y of [79.92, 84.1]) out.prism(relief, ring(8, 2.87 - (y - 75.54) * 0.177, 0, x, z), y, y + 0.21);
  out.turned(gold, [[0.28, 88.1], [0.61, 88.43], [0.15, 88.92], [0.13, 89.67], [0.36, 89.95], [0.12, 90.27]], x, z, 8);
  out.stick(gold, [x, 90.22, z], [x, 91, z], 0.17);
  out.stick(gold, [x - 0.36, 90.66, z], [x + 0.36, 90.66, z], 0.15);
}

function dial(f: Wall, full: boolean): void {
  const y = 57.03;
  const n = 72;
  const polar = (a: number, r: number, d: number): Vec3 => f.p(r * Math.sin(a), y + r * Math.cos(a), d);
  if (!full) {
    f.pane(blue, 0, 9.17, y - 4.59, y + 4.59, 0.06);
    const rim = (i: number) => polar((i + 0.5) * pi / 6, 4.07, 0.1);
    for (let i = 0; i < 5; i++) f.out.quad(white, rim(-i - 2), rim(i + 1), rim(i), rim(-i - 1));
    for (const [a, r] of [[-0.73, 3.82], [-1.63, 2.55]] as const) {
      f.out.tri(blue, polar(a - pi / 2, 0.38, 0.15), polar(a + pi / 2, 0.38, 0.15), polar(a, r, 0.15));
    }
    return;
  }
  function band(m: MaterialName, inner: number, outer: number, d: number, depth = 0): void {
    for (let i = 0; i < n; i++) {
      const a = 2 * pi * i / n;
      const b = 2 * pi * (i + 1) / n;
      if (inner === 0) f.out.tri(m, polar(b, outer, d), polar(a, outer, d), f.p(0, y, d));
      else f.out.quad(m, polar(b, outer, d), polar(a, outer, d), polar(a, inner, d + depth), polar(b, inner, d + depth));
    }
  }
  f.block(gold, 0, 9.73, y - 4.88, y + 4.88, -0.06, 0.39);
  f.pane(relief, 0, 9.17, y - 4.59, y + 4.59, 0.42);
  band(white, 0, 4.01, 0.49);
  if (full) {
    band(gold, 4.16, 4.54, 0.45, 0.24);
    band(blue, 3.96, 4.17, 0.69, -0.18);
    band(blue, 3.73, 3.82, 0.52);
    band(blue, 2.82, 2.92, 0.52);
    band(blue, 2.61, 2.68, 0.52);
    band(gold, 2.54, 2.6, 0.54);
    band(blue, 1.53, 1.58, 0.53);
    const bar = (a: number, start: number, end: number, width: number) => {
      const half = width / 2;
      f.out.quad(blue, polar(a + half / start, start, 0.56), polar(a + half / end, end, 0.56),
        polar(a - half / end, end, 0.56), polar(a - half / start, start, 0.56));
    };
    for (let i = 0; i < 60; i++) {
      const a = 2 * pi * i / 60;
      bar(a, 3.82, 3.99, 0.054);
      if (i % 5) continue;
      for (const s of signs) {
        const v = a + 0.055 * s;
        bar(v, 2.97, 3.68, 0.093);
      }
      bar(a, 1.55, 2.62, 0.045);
      bar(a + pi / 12, 2.62, 3.75, 0.042);
      f.out.tri(gold, polar(a - 0.058, 1.57, 0.56), polar(a + 0.058, 1.57, 0.56), polar(a, 1.85, 0.56));
    }
    for (const s of signs) for (const t of signs) {
      for (let k = 0; k < 8; k++) {
        const angle = k * pi / 4;
        f.diamond(gold, s * 3.83 + 0.53 * Math.sin(angle), y + t * 3.83 + 0.53 * Math.cos(angle), 0.27, 0.27, 0.46);
      }
      f.diamond(gold, s * 3.83, y + t * 3.83, 0.69, 0.69, 0.47);
      f.diamond(relief, s * 3.83, y + t * 3.83, 0.41, 0.41, 0.51);
      f.diamond(edge, s * 3.83, y + t * 3.83, 0.22, 0.22, 0.56);
    }
  }
  for (const [a, r, w] of [[-0.73, 3.82, 0.13], [-1.63, 2.55, 0.24]] as const) {
    f.out.stick(blue, polar(a, -0.64, 0.75), polar(a, r, 0.75), w);
    f.out.quad(blue, polar(a, r - 1.14, 0.86), polar(a + 0.1, r - 0.64, 0.86), polar(a, r, 0.86), polar(a - 0.1, r - 0.64, 0.86));
  }
  band(blue, 0, 0.38, 0.91);
  band(gold, 0, 0.15, 0.93);
}

function elizabeth(out: Builder, full: boolean): void {
  const x = 126;
  const z = -29;
  mass(out, stone, x, z, 13.7, 13.7, 0, 47.55);
  mass(out, stone, x, z, 14.56, 14.56, 47.55, 66.85);
  hip(out, roof, x, z, 14.77, 14.77, 66.85, 73.71, 7.38, 7.38);
  mass(out, gold, x, z, 7.43, 7.43, 73.71, 79.14);
  hip(out, roof, x, z, 7.72, 7.72, 79.14, 84.56, 3.97, 3.97);
  hip(out, roof, x, z, 3.97, 3.97, 84.56, 91.27, 0.48, 0.48);
  for (const f of square(out, x, z, 14.56, 14.56)) {
    dial(f, full);
    if (!full) {
      f.pane(relief, 0, 6.4, 3, 46.8, -0.36);
      f.pane(recess, 0, 9.17, 62.72, 65.44, 0.05);
      f.pane(lead, 0, 6.17, 74.31, 78.36, -3.49);
      continue;
    }
    for (const s of signs) {
      f.block(stone, s * 6.37, 1.51, 0, 63.19, -1.62, 0.31);
      for (const k of [-1, 0, 1]) f.rib(edge, s * 6.37 + k * 0.49, 0.13, 0.26, 63.51, 0.21, 0.3);
      for (const y of [8.2, 18.2, 28.2, 38.2, 48.47, 51.37, 54.45, 57.56, 60.47, 62.24]) {
        diaper(f, s * 6.37, 1.49, y, 0.83, 3, 0.33);
      }
      f.rib(edge, s * 5.21, 0.34, 0.21, 66.92, 0.95, -0.45);
      f.rib(gold, s * 4.91, 0.14, 49.19, 65.62, 0.68);
    }
    for (let j = -3; j <= 3; j++) {
      const u = j * 1.44;
      f.rib(edge, u + 0.72, 0.24, 0.23, 47.59, 0.69, -0.44);
      f.pane(stone, u + 0.72, 0.11, 0.23, 47.59, 0.26);
      for (let k = 0; k < 5; k++) {
        const a = k * 9.67;
        lancet(f, u, 0.95, a + 0.61, a + 8.21, 0.92, -0.392, relief, 0.115);
        for (const s of signs) {
          f.pane(j % 2 === 0 ? stone : recess, u + s * 0.195, 0.16, a + 1.04, a + 7.24, -0.34, 0.81);
          f.diamond(edge, u + s * 0.2, a + 7.45, 0.19, 0.44, -0.29);
        }
        f.rail(stone, u, 0.98, a + 4.14, 0.17, 0.2, -0.39);
        if (k !== 4) diaper(f, u, 1.21, a + 8.99, 1.09, 2, -0.37);
      }
    }
    for (const y of [8.35, 9.6, 18.02, 19.27, 27.69, 28.94, 37.36, 38.61, 47.12]) {
      f.rail(edge, 0, 14.44, y, 0.21, 1.02, -0.45);
    }
    for (const y of [47.66, 48.41, 51.47, 61.86, 65.71, 66.72]) {
      f.rail(edge, 0, 14.93, y, 0.32, 0.72);
      f.rail(gold, 0, 14.95, y + 0.16, 0.114, 0.79);
    }
    for (let j = -4; j <= 4; j++) {
      const u = j * 1.11;
      lancet(f, u, 0.79, 48.79, 51.04, 0.77, 0.071, relief, 0.13);
      lancet(f, u, 0.82, 62.47, 65.31, 0.76, 0.074, lead, 0.13);
      f.rib(gold, u + 0.51, 0.13, 62.29, 65.5, 0.47);
      f.diamond(gold, u, 65.28, 0.18, 0.34, 0.43);
    }
    diaper(f, 0, 13.76, 66.21, 0.6, 23, 0.09);
    const [a, , b] = f.p(-6.99);
    finial(out, a, b, 63, 7.15, 0.71);
    for (let j = -3; j <= 3; j++) {
      const u = 0.86 * j;
      lancet(f, u, 0.63, 74.42, 78.24, 0.71, -3.51, lead, 0.11);
      f.rib(gold, u + 0.43, 0.13, 74.03, 78.69, 0.42, -3.58);
      f.diamond(gold, u, 78.44, 0.34, 0.43, -3.21);
      dormer(f, u * 1.64, 67.65 + (j % 2 === 0 ? 2.37 : 0), j % 2 === 0 ? -1.47 : -0.21, 0.77, 1.12);
    }
    for (const y of [73.84, 74.22, 78.61, 79.02]) f.rail(y < 74 || y > 79 ? lead : gold, 0, 7.91, y, 0.21, 0.51, -3.61);
    for (let k = -5; k <= 5; k++) {
      const u = k / 5;
      out.stick("powSeam", f.p(7.38 * u, 66.91, 0.12), f.p(3.69 * u, 73.74, -3.56), 0.083);
      out.stick("powSeam", f.p(3.86 * u, 79.16, -3.4), f.p(1.98 * u, 84.56, -5.28), 0.081);
      out.stick("powSeam", f.p(1.98 * u, 84.56, -5.28), f.p(0.24 * u, 91.26, -7.03), 0.067);
    }
    for (let k = -2; k <= 2; k++) {
      const high = k % 2 !== 0;
      dormer(f, 1.08 * k, high ? 83.15 : 80.71, high ? -4.68 : -3.89, 0.41, 0.71);
    }
    for (const s of signs) {
      f.rib(gold, s * 3.46, 0.22, 73.84, 79.21, 0.41, -3.59);
      f.rib(edge, s * 5.48, 0.16, 51.56, 65.84, 0.53);
    }
    const [c, , d] = f.p(-3.66, 0, -3.62);
    finial(out, c, d, 78.99, 3.62, 0.21);
  }
  if (full) {
    out.turned(gold, [[0.23, 91.18], [0.57, 91.64], [0.24, 92.13], [0.21, 93.63], [0.45, 94.06], [0.16, 94.53]], x, z, 8);
    out.stick(gold, [x, 94.49, z], [x, 96, z], 0.18);
    out.stick(gold, [x - 0.51, 95.38, z], [x + 0.51, 95.38, z], 0.18);
  } else point(out, gold, x, z, 0.57, 91.23, 96);
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  palace(out, full);
  victoria(out, full);
  central(out, full);
  elizabeth(out, full);
  return out.done();
}

export const palaceOfWestminster: Landmark = {
  id: "palace-of-westminster",
  name: { en: "Palace of Westminster", ja: "ウェストミンスター宮殿" },
  place: { en: "London, United Kingdom", ja: "イギリス・ロンドン" },
  year: 1870,
  height: 98.5,
  heights: { architectural: 98.5 },
  heightSource: { en: "English Wikipedia: Victoria Tower 98.5 m", ja: "ウィキペディア英語版：ヴィクトリア塔98.5m" },
  at: { lon: -0.1247, lat: 51.4992 },
  turn: 100,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by ThatsTheBoss (CC0), Jorge Royan (CC BY-SA 3.0), Julian Herzog (CC BY 4.0), Alvesgaspar (CC BY-SA 3.0), Cary Bass (CC BY-SA 2.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのThatsTheBoss（CC0）、Jorge Royan（CC BY-SA 3.0）、Julian Herzog（CC BY 4.0）、Alvesgaspar（CC BY-SA 3.0）、Cary Bass（CC BY-SA 2.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "We followed the rows of windows along the river, the iron roofs and the shapes of the three towers in the photographs.",
      ja: "写真を見ながら、川沿いに並ぶ窓や鉄の屋根、三つの塔の形をなぞりました。",
    },
  },
  tags: ["monument", "parliament", "london", "united-kingdom"],
  status: "real",
  setting: { surroundings: "waterfront", light: "flood", lamp: "#ffc46c" },
  build,
};
