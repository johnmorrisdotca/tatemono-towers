import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

const height = 30;
const signs = [-1, 1] as const;
const directions = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const;
const front = [-31.8, -28, -22.2, -16.3, -10.4, -4.45, 4.45, 10.4, 16.3, 22.2, 28, 31.8];
const side = [-18.4, -14.6, -4.9, 4.9, 14.6, 18.4];
type Face = (u: number, y: number, d: number) => Vec3;

function face(nx: number, nz: number): Face {
  return (u, y, d) => [nz * u + nx * d, y, nz * d - nx * u];
}

function panel(out: Builder, p: Face, m: MaterialName, x: number, y: number, d: number, w: number, h: number, shade = 1): void {
  out.pane(m, p(x - w / 2, y, d), p(w, 0, 0), [0, h, 0], shade);
}

function block(out: Builder, p: Face, m: MaterialName, x: number, y: number, d: number, w: number, h: number, depth: number, shade = 1): void {
  out.block(m, p(x - w / 2, y, d - depth / 2), p(w, 0, 0), [0, h, 0], p(0, 0, depth), shade);
}

function course(out: Builder, m: MaterialName, x: number, z: number, y: number, top: number, shade = 1): void {
  out.box(m, [-x, y, -z], [x, top, z], shade, "-y");
}

// The glazed rolls run up the fall of the roof and stop against the diagonal ridges.
function roof(out: Builder, upper: boolean, full: boolean): void {
  const x = upper ? 32.16 : 35.85;
  const z = upper ? 18.76 : 22.45;
  const endX = upper ? 15.52 : 28;
  const endZ = upper ? 0 : 14.6;
  const base = upper ? 19.02 : 14.86;
  const rise = upper ? 8.36 : 2.12;
  const steps = upper ? (full ? 8 : 4) : (full ? 4 : 2);
  const sweep = (t: number, inset: number) =>
    base + rise * (upper ? 0.39 * t + 0.61 * t ** 2.24 : 0.67 * t + 0.33 * t * t)
    + (upper ? 0.58 : 0.43) * (1 - t) ** 2.35 * Math.max(0, 1 - inset / 7.1) ** 2.6;

  for (const [nx, nz] of directions) {
    const p = face(nx, nz);
    const w = nx ? z : x;
    const d = nx ? x : z;
    const cut = w - (nx ? endZ : endX);
    const run = d - (nx ? endX : endZ);
    const edge = (u: number, t: number, dy = 0): Vec3 =>
      p(u, sweep(t, Math.max(0, w - cut * t - Math.abs(u))) + dy, d - run * t);
    const count = full ? 2 * Math.round(w / 0.399) : 3;
    const pitch = 2 * w / count;
    const station = (i: number, t: number) => {
      const a = 2 * i / count - 1;
      const span = w - cut * t;
      if (full || i === 0 || i === count) return span * a;
      return Math.sign(a) * span * (1 - 4.5 / w);
    };
    const strip = (a: number, b: number, ha: number, hb: number, m: MaterialName, tone: number) => {
      const fan = upper ? 0.088 : 0.041;
      const limit = (u: number) => Math.min(1, Math.max(0, (w - Math.abs(u)) / (cut - fan * Math.abs(u))));
      const ta = limit(a);
      const tb = limit(b);
      const at = (u: number, t: number, h: number) => edge(u * (1 - fan * t), t, h);
      for (let j = 0; j < steps; j++) {
        const t = j / steps;
        if (t >= ta && t >= tb) break;
        const next = (j + 1) / steps;
        const l = at(a, Math.min(t, ta), ha);
        const r = at(b, Math.min(t, tb), hb);
        const s = at(b, Math.min(next, tb), hb);
        const q = at(a, Math.min(next, ta), ha);
        const shade = tone * (0.94 + 0.06 * Math.cos(19 * a + 7 * j));
        if (t >= ta) out.tri(m, l, r, s, shade);
        else if (t >= tb) out.tri(m, l, r, q, shade);
        else if (m === "hshSun" && nz >= 0 && next < Math.min(ta, tb)) {
          const f = 0.16 * steps / run;
          const joint = (v: Vec3, u: Vec3): Vec3 => [
            v[0] + f * (u[0] - v[0]), v[1] + f * (u[1] - v[1]), v[2] + f * (u[2] - v[2]),
          ];
          const left = joint(q, l);
          const right = joint(s, r);
          out.quad(m, l, r, right, left, shade);
          out.quad(j % 3 ? "hshGlaze" : "hshOchre", left, right, s, q, shade);
        } else out.quad(m, l, r, s, q, shade);
      }
    };
    for (let i = 0; i < count; i++) {
      const a = station(i, 0);
      const b = station(i + 1, 0);
      const mid = (a + b) / 2;
      const underside = (u: number) => p(u * (w - 3.98) / w, base - 0.69, d - 3.98);
      out.quad("hshSoffit", edge(a, 0, -0.25), edge(b, 0, -0.25), edge(b, 0), edge(a, 0), 0.77);
      out.quad("hshSoffit", edge(b, 0, -0.25), edge(a, 0, -0.25), underside(a), underside(b), 0.57);
      if (!full) {
        for (let j = 0; j < steps; j++) {
          const t = j / steps;
          const next = (j + 1) / steps;
          const l = edge(station(i, t), t);
          const r = edge(station(i + 1, t), t);
          const q = edge(station(i, next), next);
          if (upper && nx && next === 1) out.tri("hshGlaze", l, r, q);
          else out.quad("hshGlaze", l, r, edge(station(i + 1, next), next), q, 0.94 + 0.06 * t);
        }
        continue;
      }
      const tone = 0.95 + 0.05 * Math.sin(i * 41.73);
      const crest = a + pitch * 0.27;
      strip(a, crest, 0, 0.135, "hshSun", tone);
      strip(crest, crest + 0.108, 0.135, 0, "hshOchre", tone * 0.84);
      strip(crest + 0.108, b, 0, 0, "hshGlaze", tone);
      const y = sweep(0, w - Math.abs(crest));
      const rim = (k: number) => p(crest + 0.125 * Math.cos(k * Math.PI / 4), y + 0.01 + 0.125 * Math.sin(k * Math.PI / 4), d + 0.012);
      for (let k = 0; k < 8; k++) out.tri("hshSun", rim(k), rim(k + 1), p(crest, y + 0.01, d + 0.072), k < 4 ? 1 : 0.74);
      out.tri("hshGlaze", edge(crest + 0.08, 0), p(crest + 0.2, y - 0.19, d + 0.026), edge(b, 0));
      if (i % 2 === 0) {
        out.rib("hshWood", underside(mid), edge(mid, 0, -0.25), 0.17, 0.115, [0, -1, 0]);
      }
    }
  }

  for (const sx of signs) for (const sz of signs) {
    const hip = (t: number, h: number): Vec3 =>
      [sx * (x + (endX - x) * t), sweep(t, 0) + h, sz * (z + (endZ - z) * t)];
    const length = Math.hypot(x - endX, z - endZ);
    const along: Vec3 = [sx * (x - endX) / length, 0, sz * (z - endZ) / length];
    const across: Vec3 = [along[2], 0, -along[0]];
    for (let i = 0; i < steps; i++) {
      const a = i / steps;
      const b = (i + 1) / steps;
      if (!full) {
        out.rib("hshClay", hip(a, -0.08), hip(b, -0.08), 0.64, 0.36, [0, 1, 0]);
      } else {
        out.stick("hshClay", hip(a, 0.07), hip(b, 0.07), 0.64, 0.43);
        out.stick("hshSun", hip(a, 0.25), hip(b, 0.25), 0.57, 0.105);
        out.stick("hshGlaze", hip(a, 0.36), hip(b, 0.36), 0.36, 0.19);
        for (const t of [a, (a + b) / 2]) {
          out.stick("hshOchre", hip(t, 0.36), hip(t + 0.085 / length, 0.36), 0.42, 0.23);
        }
      }
    }
    if (!full) continue;
    for (let i = 0; i <= (upper ? 11 : 12); i++) {
      const t = i === 12 ? 0.985 : (0.16 + i * 0.505) / length;
      const [cx, cy, cz] = hip(t, 0.39);
      const size = i >= 11 ? 2.16 : i === 0 ? 1.29 : 0.94 + 0.09 * (i % 3);
      const animal = (u: number, h: number): Vec3 => [cx + along[0] * u * size, cy + h * size, cz + along[2] * u * size];
      out.stick("hshGlaze", animal(-0.075, 0), animal(0.015, 0.23), size * 0.19, size * 0.23, across);
      out.stick("hshSun", animal(0.02, 0.16), animal(0.09, 0.38), size * 0.12, size * 0.14, across);
      out.stick("hshGlaze", animal(0.025, 0.37), animal(0.195, 0.345), size * 0.135, size * 0.125);
      out.stick("hshGlaze", animal(-0.08, 0.12), animal(-0.19, i % 2 ? 0.32 : 0.26), size * 0.08, size * 0.085);
      if (i >= 11 || i === 0) {
        out.stick("hshSun", animal(0.07, 0.39), animal(-0.025, 0.51), 0.11, 0.08);
        out.stick("hshGlaze", animal(-0.17, 0.26), animal(-0.14, 0.44), 0.09, 0.09);
      }
    }
  }
}

// The two large tails curl back over the ends of the horizontal ridge.
function ridge(out: Builder, full: boolean): void {
  course(out, "hshClay", 15.84, 0.51, 26.99, 27.62);
  course(out, "hshGlaze", 15.9, 0.41, 27.61, 28.28);
  if (full) {
    course(out, "hshSun", 15.93, 0.54, 27.51, 27.64);
    course(out, "hshSun", 15.91, 0.46, 28.15, 28.31);
    for (const s of signs) for (let i = -21; i <= 21; i++) {
      const p = face(0, s);
      panel(out, p, "hshClay", i * 0.69, 27.69, 0.415, 0.61, 0.335, 0.97);
      panel(out, p, "hshGlaze", i * 0.69, 27.72, 0.425, 0.53, 0.275);
      out.pane("hshSun", p(i * 0.69, 27.736, 0.433), p(0.19, 0.12, 0), p(-0.19, 0.12, 0));
    }
  }
  for (const s of signs) {
    const tail: [number, number, number, number][] = full ? [
      [15.53, 27.4, 0.92, 0.59], [15.46, 27.94, 0.87, 0.62],
      [15.56, 28.26, 0.96, 0.53], [15.44, 28.6, 0.89, 0.5],
      [15.12, 28.99, 0.78, 0.48], [14.69, 29.12, 0.46, 0.37],
      [14.53, 29.46, 0.48, 0.41], [14.46, 29.8, 0.43, 0.36], [14.51, height, 0.21, 0.19],
    ] : [[15.54, 27.47, 0.92, 0.56], [15.43, 28.8, 0.84, 0.45], [14.61, height, 0.35, 0.3]];
    const n = full ? 12 : 5;
    const rings = tail.map(([x, y, w, r]) => Array.from({ length: n }, (_, i): Vec3 => {
      const t = 2 * Math.PI * i / n;
      return [x * s + w * Math.sin(t), y, r * Math.cos(t)];
    }));
    out.skin("hshGlaze", rings, { shade: (row) => row === 1 ? 0.82 : 1 });
    const last = rings[rings.length - 1]!;
    for (let i = 1; i < n - 1; i++) out.tri("hshSun", last[0]!, last[i]!, last[i + 1]!);
    if (!full) continue;
    out.turned("hshSun", [[0.18, 28.56], [0.11, 29.13], [0.24, 29.43], [0.19, 29.67], [0.02, 29.88]], s * 15.59, 0, 9);
    out.stick("hshOchre", [s * 14.89, 28.66, 0], [s * 14.1, 28.42, 0], 0.53, 0.3);
    out.turned("hshGlaze", [[0.19, 28.32], [0.21, 28.56], [0.06, 28.7]], s * 14.1, 0, 8);
    for (const k of signs) {
      for (const [x, y, r, d] of [[14.57, 29.56, 0.29, 0.33], [15.73, 28.56, 0.21, 0.46], [15.12, 28.21, 0.3, 0.52]] as const) {
        const point = (j: number, scale: number, h: number): Vec3 =>
          [s * x + r * scale * Math.cos(j * Math.PI / 6), y + k * r * scale * Math.sin(j * Math.PI / 6), k * (d + h)];
        for (let i = 0; i < 12; i++) {
          out.quad("hshSun", point(i, 1, -0.08), point(i + 1, 1, -0.08), point(i + 1, 0.71, 0.104), point(i, 0.71, 0.104));
          out.tri("hshClay", point(i, 0.71, 0.104), point(i + 1, 0.71, 0.104), point(0, 0, 0.07));
        }
      }
      out.stick("hshSun", [s * 16.02, 27.66, k * 0.49], [s * 15.67, 28.45, k * 0.51], 0.12);
      out.stick("hshGlaze", [s * 15.67, 28.45, k * 0.51], [s * 14.94, 28.84, k * 0.36], 0.17);
    }
  }
}

function screen(out: Builder, p: Face, x: number, w: number, d: number, open: boolean, frontDoor: boolean): void {
  const leaves = w > 7 ? 8 : w > 4 ? 6 : 2;
  const pitch = w / leaves;
  panel(out, p, "hshDark", x, 8.16, d + 0.012, w, 4.16);
  block(out, p, "hshRed", x, 8.12, d + 0.11, w + 0.28, 0.18, 0.28, 0.72);
  block(out, p, "hshWood", x, 12.12, d + 0.1, w + 0.35, 0.21, 0.3);
  for (const s of signs) block(out, p, "hshWood", x + s * w / 2, 8.2, d + 0.09, 0.22, 3.95, 0.29, 0.85);
  for (let j = 0; j < leaves; j++) {
    const u = x + (j + 0.5 - leaves / 2) * pitch;
    const gap = open && Math.abs(u - x) < (w > 7 ? 2 : 1) * pitch;
    const y = gap ? 11.18 : 9.29;
    const h = 11.96 - y;
    const span = pitch - 0.17;
    panel(out, p, "hshRed", u, gap ? 11.08 : 8.28, d + 0.06, pitch - 0.018, gap ? 1.04 : 3.84);
    panel(out, p, "hshScreen", u, y, d + 0.085, span, h, 0.78);
    if (!gap) {
      panel(out, p, "hshGold", u, 8.4, d + 0.08, span, 0.72);
      panel(out, p, "hshOchre", u, 8.46, d + 0.093, span - 0.1, 0.6);
      out.pane("hshGold", p(u, 8.5, d + 0.105), p(span * 0.41, 0.26, 0), p(-span * 0.41, 0.26, 0));
      for (const v of [8.34, 9.18, 11.08, 12.025]) panel(out, p, "hshGold", u, v, d + 0.14, pitch - 0.045, 0.052);
      out.rib("hshRed", p(u - pitch / 2, 8.29, d + 0.061), p(u - pitch / 2, 12.12, d + 0.061), 0.083, 0.088, p(0, 0, 1));
    }
    for (const s of signs) {
      panel(out, p, "hshGold", u + s * (span / 2 + 0.015), y, d + 0.11, 0.036, h, 0.96);
      for (let v = -span + 0.11; v < h - 0.04; v += frontDoor ? 0.196 : 0.259) {
        const a = Math.max(0, -v);
        const b = Math.min(span, h - v);
        out.pane("hshRed", p(u + s * (a - span / 2) - 0.023, y + a + v, d + 0.101), p(0.046, 0, 0), p(s * (b - a), b - a, 0), 0.8);
      }
    }
    panel(out, p, "hshRed", u, 11.06, d + 0.132, pitch - 0.02, 0.09, 0.65);
  }
}

function paintedBeam(out: Builder, p: Face, a: number, b: number, d: number, y: number, upper: boolean, index: number): void {
  const x = (a + b) / 2;
  const w = b - a;
  const h = upper ? 1.04 : 0.87;
  const mid = y + h / 2;
  panel(out, p, "hshJade", x, y, d, w - 0.12, h);
  panel(out, p, "hshBlue", x, y + 0.055, d + 0.014, w - 0.26, h - 0.11);
  for (const s of signs) {
    const cx = x + s * (w / 2 - 0.49);
    panel(out, p, "hshJade", cx, y + 0.09, d + 0.036, 0.49, h - 0.18, 0.86);
    out.pane("hshGold", p(cx, mid - 0.18, d + 0.05), p(0.15, 0.18, 0), p(-0.15, 0.18, 0));
    panel(out, p, "hshGold", x, mid + s * (h / 2 - 0.112), d + 0.026, w - 0.34, 0.029);
    const r = (w - 1.5) * 0.39;
    for (let j = 0; j < 4; j++) {
      const v = j * Math.PI / 2;
      const u = (j + 1) * Math.PI / 2;
      const pt = (t: number, offset: number) => p(x + s * (r + 0.12 * Math.sin(t) + offset), mid + (t / Math.PI - 1) * h * 0.35, d + 0.043);
      out.quad("hshGold", pt(v, -0.032 * s), pt(v, 0.032 * s), pt(u, 0.032 * s), pt(u, -0.032 * s), 0.91);
    }
    const motif: MaterialName = index % 2 ? "hshGold" : "hshAqua";
    for (let j = 0; j < 9; j++) {
      const t = j / 9;
      const next = (j + 1) / 9;
      const point = (q: number, off: number) =>
        p(x + s * (0.05 + 0.81 * r * q), mid + h * (0.16 * Math.sin(8.6 * q) + off), d + 0.055);
      out.quad(motif, point(t, -0.076 * s), point(next, -0.076 * s), point(next, 0.076 * s), point(t, 0.076 * s), index % 2 ? 1 : 0.76);
    }
    for (let j = 1; j <= 3; j++) {
      const u = x + s * r * j * 0.225;
      const v = mid + (j % 2 ? -1 : 1) * 0.154;
      out.pane(motif, p(u, v - 0.1, d + 0.06), p(0.128, 0.1, 0), p(-0.128, 0.1, 0), 0.9);
    }
    if (!upper) {
      const u = x + s * (w / 2 - 0.38);
      for (let j = 0; j < 3; j++) {
        const width = 0.41 + 0.37 * j;
        block(out, p, j === 1 ? "hshGold" : "hshJade", u - s * width / 2, 11.64 + 0.26 * j, d - 0.23, width, 0.26, 0.53 + j * 0.05);
      }
      const wing = (x0: number, y0: number, depth: number) => p(u - s * x0, y0, d + depth);
      for (const [m, inset, depth] of [["hshGilt", 0, 0.11], ["hshAzure", 0.1, 0.122], ["hshGold", 0.2, 0.134]] as const) {
        const tip = wing(0.02 + inset, 11.58 + 1.5 * inset, depth);
        const inner = wing(0.02 + inset, 12.44 - inset, depth);
        const outer = wing(1.34 - 2.5 * inset, 12.44 - inset, depth);
        out.tri(m, tip, s > 0 ? inner : outer, s > 0 ? outer : inner);
      }
    }
  }
  if (!upper) {
    panel(out, p, "hshGilt", x, 12.405, d + 0.135, w - 0.27, 0.625);
    panel(out, p, "hshAzure", x, 12.47, d + 0.15, w - 0.42, 0.49);
    panel(out, p, "hshAqua", x, 12.51, d + 0.16, w * 0.64, 0.41);
    for (const s of signs) {
      const u = x + s * (w / 2 - 0.69);
      panel(out, p, "hshGilt", u, 12.48, d + 0.17, 0.49, 0.47);
      panel(out, p, "hshBlue", u, 12.535, d + 0.18, 0.38, 0.36);
      out.pane("hshGold", p(u, 12.56, d + 0.19), p(0.16, 0.16, 0), p(-0.16, 0.16, 0));
      for (let j = 0; j < 7; j++) {
        const u0 = x + s * (j + 0.5) * (w - 2) / 14;
        const r = (w - 2) / 17;
        out.pane(j % 2 ? "hshGold" : "hshGilt", p(u0, 12.52 + 0.082 * (j % 2), d + 0.17 + j * 0.002), p(r, 0.16, 0), p(-r, 0.16, 0));
      }
    }
  }
}

function hall(out: Builder, full: boolean): void {
  course(out, "hshStone", 32.47, 19.06, 8, 8.23);
  course(out, "hshWood", 30.87, 15.1, 8.23, 12.49, 0.71);
  course(out, "hshAqua", 32.25, 18.85, 12.4, 13.06);
  course(out, "hshBlue", 32.12, 18.72, 13.06, 14.28, 0.83);
  course(out, "hshSoffit", 32.45, 19.05, 14.28, 15.49, 0.69);
  course(out, "hshBlue", 28.04, 14.64, 15.49, 18.7, 0.8);
  course(out, "hshSoffit", 28.4, 15, 18.7, 19.59, 0.7);
  if (full) {
    course(out, "hshGilt", 32.37, 18.97, 13, 13.09);
    course(out, "hshJade", 32.34, 18.94, 13.96, 14.1, 0.68);
    course(out, "hshClay", 28.21, 14.81, 16.89, 17.31);
    course(out, "hshSun", 28.25, 14.85, 17.24, 17.36);
    course(out, "hshJade", 28.22, 14.82, 18.43, 18.56, 0.7);
  }
  for (const [nx, nz] of directions) {
    const p = face(nx, nz);
    const grid = nx ? side : front;
    const d = nx ? 31.8 : 18.4;
    const wall = nx ? 30.87 : 15.1;
    if (!full) {
      const width = nx ? 29.46 : 61.24;
      panel(out, p, "hshRed", 0, 8.24, wall + 0.03, width, 0.95, 0.78);
      panel(out, p, "hshWood", 0, 9.19, wall + 0.03, width, 2.86);
    }
    for (let i = 0; i < grid.length - 1; i++) {
      const a = grid[i]!;
      const b = grid[i + 1]!;
      const x = (a + b) / 2;
      const [cx, , cz] = p(a, 0, d);
      const open = nz === 1 && Math.abs(x) < 17;
      if (!full) {
        out.box("hshRed", [cx - 0.43, 8.23, cz - 0.43], [cx + 0.43, 12.49, cz + 0.43], 1, "-y +y");
        if (open) panel(out, p, "hshDark", x, 8.25, wall + 0.05, (b - a - 0.94) / (x === 0 ? 4 : 3), 2.93);
        continue;
      }
      out.turned("hshMarble", [[0.59, 8.23], [0.59, 8.36], [0.49, 8.43], [0.55, 8.51], [0.43, 8.58]], cx, cz, 10);
      out.turned("hshRed", [[0.43, 8.56], [0.396, 12.6]], cx, cz, 16, (_, j) => 0.97 + 0.03 * Math.sin(j * 1.8));
      block(out, p, "hshJade", a, 12.4, d, 0.89, 0.81, 1.18);
      block(out, p, "hshGilt", a, 12.41, d, 0.96, 0.095, 1.22);
      panel(out, p, "hshAqua", a, 12.52, d + 0.6, 0.66, 0.53);
      out.pane("hshGold", p(a, 12.54, d + 0.61), p(0.27, 0.25, 0), p(-0.27, 0.25, 0));

      if (!nx || (i > 0 && i < grid.length - 2)) {
        const left = Math.max(a + 0.47, nx ? -14.73 : -30.62);
        const right = Math.min(b - 0.47, nx ? 14.73 : 30.62);
        screen(out, p, (left + right) / 2, right - left, wall, open, nz === 1);
      }
      paintedBeam(out, p, a, b, d + 0.48, 13.09, false, i);
      for (const upper of [false, true]) {
        if (upper && (i === 0 || i === grid.length - 2)) continue;
        const depth = upper ? d - 3.8 : d;
        if (upper) paintedBeam(out, p, a, b, depth + 0.2, 17.36, true, i);
        const y = upper ? 18.35 : 13.91;
        for (const u of [a, x]) {
          block(out, p, "hshJade", u, y, depth + 0.36, 0.42, 0.28, 0.92, 0.79);
          block(out, p, "hshBlue", u, y + 0.26, depth + 0.5, 1.13, 0.21, 0.74);
          block(out, p, "hshWood", u, y + 0.45, depth + 0.64, 0.34, 0.23, 1.41, 0.74);
          block(out, p, "hshJade", u, y + 0.53, depth + 1.01, 1.52, 0.21, 0.74, 0.71);
          panel(out, p, "hshGold", u, y + 0.28, depth + 0.88, 0.91, 0.059, 0.84);
        }
      }
    }
  }
  const p = face(0, 1);
  block(out, p, "hshWood", 0, 16.18, 16.23, 2.36, 2.43, 3.3);
  panel(out, p, "hshGold", 0, 16.35, 17.9, 2.12, 2.17);
  panel(out, p, "hshCobalt", 0, 16.46, 17.92, 1.89, 1.97);
  if (full) {
    for (const s of signs) {
      for (let i = 0; i < 9; i++) {
        out.pane("hshGold", p(s * 1.1, 16.24 + 0.24 * i, 17.93), p(0.12, 0.12, 0), p(-0.12, 0.12, 0));
      }
      out.stick("hshGilt", p(0, 16.02, 17.88), p(0.94 * s, 16.31, 17.88), 0.19, 0.105);
      out.stick("hshGold", p(s * 0.94, 16.31, 17.88), p(s * 1.24, 16.01, 17.88), 0.17, 0.14);
    }
  }
}

function railing(out: Builder, p: Face, start: number, end: number, d: number, y: number, fall: number, full: boolean): void {
  const w = end - start;
  const n = Math.ceil(w / (full ? 2.36 : 6));
  const pitch = w / n;
  const rail = (m: MaterialName, h: number, thickness: number, depth: number, shade = 1) =>
    out.block(m, p(start, y + h, d - depth / 2), p(w, -fall, 0), [0, thickness, 0], p(0, 0, depth), shade);
  if (!full) {
    out.pane("hshMarble", p(start, y, d + 0.16), p(w, 0, 0), [0, 1.04, 0]);
    out.pane("hshMarble", p(end, y, d - 0.16), p(-w, 0, 0), [0, 1.04, 0]);
    out.pane("hshMarble", p(start, y + 1.04, d + 0.16), p(w, 0, 0), p(0, 0, -0.32));
    for (let i = 0; i <= n; i++) {
      panel(out, p, "hshMarble", start + i * pitch, y + 1.04, d + 0.16, 0.36, 0.51);
    }
    return;
  }
  rail("hshStone", -0.04, 0.24, 0.45, 0.94);
  rail("hshMarble", 0.19, 0.42, 0.235);
  rail("hshMarble", 0.94, 0.21, 0.31);
  rail("hshStone", 0.88, 0.07, 0.24, 0.79);
  for (let i = 0; i <= n; i++) {
    const u = start + i * pitch;
    const v = y - i * fall / n;
    block(out, p, "hshMarble", u, v, d, 0.34, 1.32, 0.36);
    const [px, , pz] = p(u, v, d);
    out.turned("hshMarble", [[0.156, v + 1.28], [0.205, v + 1.51], [0.003, v + 1.65]], px, pz, 6);
    if (i === n) break;
    const dy = fall / n;
    block(out, p, "hshMarble", u + pitch / 2, v + 0.54 - dy / 2, d, 0.155, 0.43, 0.18);
    out.pane("hshStone", p(u + pitch * 0.14, v + 0.25 - dy * 0.14, d + 0.121), p(pitch * 0.72, -dy * 0.72, 0), [0, 0.295, 0], 0.79);
    out.pane("hshMarble", p(u + pitch * 0.5, v + 0.215 - dy * 0.5, d + 0.13), p(pitch * 0.32, 0.17 - dy * 0.32, 0), p(-pitch * 0.32, 0.17 + dy * 0.32, 0));
    out.pane("hshMarble", p(u + pitch * 0.5, v + 0.685 - dy * 0.5, d + 0.101), p(0.21, 0.13 - fall * 0.21 / w, 0), p(-0.21, 0.13 + fall * 0.21 / w, 0));
    if (fall === 0) {
      const c = u + pitch / 2;
      block(out, p, "hshStone", c, v - 0.55, d + 0.36, 0.32, 0.36, 0.73, 0.91);
      out.rib("hshMarble", p(c - 0.22, v - 0.32, d + 0.17), p(c + 0.22, v - 0.32, d + 0.17), 0.19, 0.61, p(0, 0, 1));
      panel(out, p, "hshJoint", c, v - 0.49, d + 0.731, 0.214, 0.094, 0.48);
      for (const s of signs) panel(out, p, "hshJoint", c + s * 0.105, v - 0.335, d + 0.786, 0.07, 0.049, 0.72);
    }
  }
}

function carving(out: Builder, z: number, y: number, length: number, rise: number): void {
  const point = (x: number, t: number, h: number): Vec3 => [x, y - t * rise + h, z + t * length];
  const motif = (x: number, t: number, radius: number, s: number) => {
    const spiral = (i: number, r: number) => {
      const a = i * 0.54;
      const size = radius * (1 - i / 17) + r;
      return point(x + size * Math.cos(a), t + s * size * Math.sin(a) / length, 0.105);
    };
    for (let i = 0; i < 13; i++) {
      out.quad("hshMarble", spiral(i, 0.036 * s), spiral(i, -0.036 * s), spiral(i + 1, -0.036 * s), spiral(i + 1, 0.036 * s), 0.91);
    }
  };
  for (const s of signs) {
    out.block("hshStone", point(2.02 * s - 0.09, 0, 0.04), [0.18, 0, 0], [0, 0.105, 0], [0, -rise, length]);
    out.block("hshJoint", point(1.86 * s - 0.025, 0, 0.073), [0.05, 0, 0], [0, 0.018, 0], [0, -rise, length]);
    const clouds = Math.round(length / 0.86);
    for (let j = 0; j < clouds; j++) motif(1.36 * s, (j + 0.5) / clouds, 0.41, s);
  }
  const body = (i: number, r: number) => {
    const t = 0.08 + 0.84 * i / 36;
    return point(0.69 * Math.sin(t * 14) + r, t, r === 0 ? 0.209 : 0.074);
  };
  for (let i = 0; i < 36; i++) {
    const shade = 0.86 + 0.09 * (i % 2);
    out.quad("hshMarble", body(i, 0), body(i, -0.19), body(i + 1, -0.19), body(i + 1, 0), shade);
    out.quad("hshMarble", body(i, 0.19), body(i, 0), body(i + 1, 0), body(i + 1, 0.19), shade);
    if (i % 3 === 0) {
      for (const s of signs) {
        const t = 0.08 + 0.84 * i / 36;
        const x = 0.69 * Math.sin(t * 14);
        const a = point(x + s * 0.12, t, 0.121);
        const b = point(x + s * 0.43, t + 0.045, 0.08);
        const c = point(x + s * 0.12, t + 0.037, 0.134);
        out.tri("hshStone", a, s > 0 ? c : b, s > 0 ? b : c);
      }
    }
  }
}

function stairs(out: Builder, center: number, half: number, z: number, y: number, length: number, rise: number, full: boolean): void {
  const left = center - half;
  const right = center + half;
  const bottom = y - rise;
  if (!full) {
    const end = z + length;
    const slope: Vec3 = [0, rise, -length];
    if (center === 0) {
      out.pane("hshStone", [left, bottom, end], [-2.08 - left, 0, 0], slope);
      out.pane("hshPaving", [-2.08, bottom, end], [4.16, 0, 0], slope);
      out.pane("hshStone", [2.08, bottom, end], [right - 2.08, 0, 0], slope);
    } else out.pane("hshStone", [left, bottom, end], [right - left, 0, 0], slope);
    for (const s of signs) {
      const x = center + s * half;
      const outside = x + s * 0.22;
      const inside = x - s * 0.22;
      const high = y + 1.21;
      const low = bottom + 1.21;
      const foot: Vec3 = [outside, bottom, end];
      const head: Vec3 = [outside, bottom, z];
      const a: Vec3 = [outside, low, end];
      const b: Vec3 = [outside, high, z];
      if (s > 0) out.quad("hshMarble", foot, head, b, a);
      else out.quad("hshMarble", head, foot, a, b);
      out.pane("hshMarble", [x - 0.22, low, end], [0.44, 0, 0], [0, rise, -length]);
      out.pane("hshMarble", [inside, s > 0 ? y : bottom, s > 0 ? z : end], [0, -s * rise, s * length], [0, 1.21, 0]);
      if (bottom === 0) out.pane("hshMarble", [x - 0.22, bottom, end], [0.44, 0, 0], [0, 1.21, 0]);
    }
    return;
  }
  const ramp = (a: number, b: number, h: number, m: MaterialName) => {
    out.quad(m, [a, bottom + h, z + length], [b, bottom + h, z + length], [b, y + h, z], [a, y + h, z]);
    if (h > 0) out.quad(m, [a, bottom, z + length], [b, bottom, z + length], [b, bottom + h, z + length], [a, bottom + h, z + length]);
    out.tri(m, [a, bottom, z], [a, bottom, z + length], [a, y + h, z], 0.85);
    out.tri(m, [b, bottom, z], [b, y + h, z], [b, bottom, z + length], 0.85);
    if (h > 0) {
      out.tri(m, [a, bottom, z + length], [a, bottom + h, z + length], [a, y + h, z]);
      out.tri(m, [b, bottom, z + length], [b, y + h, z], [b, bottom + h, z + length]);
    }
  };
  const count = Math.round(rise / 0.165);
  const flight = (a: number, b: number) => {
    for (let i = 0; i < count; i++) {
      const z0 = z + i * length / count;
      const z1 = z + (i + 1) * length / count;
      const top = y - i * rise / count;
      out.pane("hshStone", [a, top, z1], [b - a, 0, 0], [0, 0, z0 - z1], 0.94 + 0.05 * Math.cos(i * 3.3));
      out.pane("hshStone", [a, top - rise / count, z1], [b - a, 0, 0], [0, rise / count, 0], 0.92);
      out.pane("hshMarble", [a, top - 0.039, z1 + 0.007], [b - a, 0, 0], [0, 0.039, 0], 0.94);
    }
  };
  if (center === 0) {
    flight(left, -2.03);
    flight(2.03, right);
    ramp(-2.08, 2.08, 0.074, "hshPaving");
    carving(out, z, y, length, rise);
  } else flight(left, right);
  for (const s of signs) {
    const x = center + s * half;
    ramp(x - 0.26, x + 0.26, 0.19, "hshMarble");
    const p: Face = (u, v, d) => [s * d, v, -s * u];
    railing(out, p, s > 0 ? -z - length : z, s > 0 ? -z : z + length, s * x, (s > 0 ? bottom : y) + 0.17, -s * rise, full);
    if (bottom > 0) {
      const end = z + length;
      out.box("hshMarble", [x - 0.22, bottom, end], [x + 0.22, bottom + 0.77, end + 0.79], 1, "-y");
      out.box("hshMarble", [x - 0.16, bottom + 1.08, end], [x + 0.16, bottom + 1.32, end + 0.79]);
    }
  }
}

function burner(out: Builder, x: number, y: number, z: number): void {
  out.box("hshStone", [x - 0.76, y, z - 0.76], [x + 0.76, y + 0.33, z + 0.76]);
  out.box("hshMarble", [x - 0.7, y + 0.33, z - 0.7], [x + 0.7, y + 0.48, z + 0.7], 1, "-y");
  out.turned("hshBronze", [
    [0.56, y + 0.48], [0.51, y + 0.61], [0.38, y + 0.68], [0.64, y + 0.89],
    [0.69, y + 1.35], [0.56, y + 1.49], [0.75, y + 1.57], [0.71, y + 1.66],
    [0.27, y + 1.86], [0.1, y + 1.9], [0.16, y + 2.05], [0.02, y + 2.15],
  ], x, z, 10);
  out.turned("hshBronze", [[0.7, y + 1.31], [0.71, y + 1.38], [0.62, y + 1.44]], x, z, 10, () => 0.67);
  for (const s of signs) {
    out.stick("hshBronze", [x + s * 0.61, y + 1.03, z], [x + s * 0.87, y + 1.44, z], 0.09);
    out.stick("hshBronze", [x + s * 0.87, y + 1.44, z], [x + s * 0.57, y + 1.47, z], 0.09);
  }
}

// The covered grain measure stands west of the stairs and the sundial east.
function instruments(out: Builder): void {
  const z = 23.4;
  const x = 37.65;
  for (const s of signs) {
    const cx = s * x;
    for (const [r, y, h] of [[1.08, 8, 0.24], [0.94, 8.24, 0.18], [0.78, 8.42, 0.94], [0.97, 9.36, 0.19], [1.04, 9.55, 0.13]] as const) {
      out.box("hshMarble", [cx - r, y, z - r], [cx + r, y + h, z + r], 1, "-y");
    }
    for (const k of signs) {
      out.box("hshStone", [cx + 0.59 * k - 0.1, 8.42, z + 0.74], [cx + 0.59 * k + 0.1, 9.36, z + 0.87]);
    }
  }
  out.turned("hshBronze", [[0.51, 9.68], [0.53, 10.03], [0.42, 10.03], [0.41, 9.7]], -x, z, 12);
  for (const s of signs) for (const k of signs) {
    out.box("hshMarble", [-x + s * 0.72 - 0.11, 9.68, z + k * 0.72 - 0.11], [-x + s * 0.72 + 0.11, 10.62, z + k * 0.72 + 0.11]);
  }
  out.box("hshStone", [-x - 1.13, 10.6, z - 1.13], [-x + 1.13, 10.76, z + 1.13]);
  out.prism("hshMarble", [[-x - 0.52, z + 0.12], [-x + 0.52, z + 0.12], [-x + 0.52, z - 0.12], [-x - 0.52, z - 0.12]], 10.76, 11.12, { flare: 2 });
  out.box("hshMarble", [-x - 0.72, 11.1, z - 0.14], [-x + 0.72, 11.22, z + 0.14]);

  out.box("hshStone", [x - 0.32, 9.68, z - 0.02], [x + 0.32, 10.28, z + 0.53]);
  const dial = (i: number, r: number, h: number): Vec3 => {
    const a = Math.PI * i / 12;
    return [x + r * Math.cos(a), 10.37 + 0.8 * r * Math.sin(a) + 0.6 * h, z - 0.6 * r * Math.sin(a) + 0.8 * h];
  };
  for (let i = 0; i < 24; i++) {
    out.tri("hshMarble", dial(0, 0, 0.095), dial(i, 0.77, 0.095), dial(i + 1, 0.77, 0.095));
    out.tri("hshStone", dial(0, 0, -0.095), dial(i + 1, 0.77, -0.095), dial(i, 0.77, -0.095));
    out.quad("hshStone", dial(i, 0.77, -0.095), dial(i + 1, 0.77, -0.095), dial(i + 1, 0.77, 0.095), dial(i, 0.77, 0.095));
    out.tri("hshJoint", dial(i, i % 2 ? 0.58 : 0.46, 0.1), dial(i - 0.1, 0.71, 0.1), dial(i + 0.1, 0.71, 0.1));
  }
  out.tube("hshBronze", dial(0, 0, -0.66), dial(0, 0, 0.66), 0.052);
}

function terraces(out: Builder, full: boolean): void {
  if (full) instruments(out);
  for (const [x, z, bottom, y, length] of [[46.8, 33.7, 0, 4.15, 8.65], [44, 29.2, 4.15, 6.18, 4.5], [41.2, 25, 6.18, 8, 4.2]] as const) {
    const rise = y - bottom;
    course(out, "hshStone", x, z, bottom, y - 0.28);
    course(out, "hshMarble", x + 0.21, z + 0.21, y - 0.28, y, 0.94);
    if (full) {
      course(out, "hshMarble", x + 0.13, z + 0.13, bottom, bottom + 0.24, 0.84);
      course(out, "hshJoint", x + 0.055, z + 0.055, y - 0.48, y - 0.41, 0.94);
      course(out, "hshMarble", x + 0.11, z + 0.11, y - 0.4, y - 0.29);
      if (bottom === 0) {
        course(out, "hshMarble", x + 0.07, z + 0.07, 0.58, 0.76, 0.86);
        course(out, "hshMarble", x + 0.09, z + 0.09, 2.93, 3.18, 0.91);
      }
    }
    for (const [nx, nz] of directions) {
      const p = face(nx, nz);
      const w = nx ? z : x;
      const d = nx ? x : z;
      if (nz === 1) {
        for (const s of signs) {
          railing(out, p, s > 0 ? 4 : -11.7, s > 0 ? 11.7 : -4, d, y, 0, full);
          railing(out, p, s > 0 ? 18 : -w, s > 0 ? w : -18, d, y, 0, full);
        }
      } else railing(out, p, -w, w, d, y, 0, full);
      if (!full) continue;
      const rows = bottom === 0 ? 5 : 2;
      const step = (rise - 0.71) / rows;
      for (let i = 0; i < rows; i++) {
        const v = bottom + 0.24 + i * step;
        panel(out, p, "hshJoint", 0, v, d + 0.009, w * 2, 0.027, 0.94);
        for (let u = -w + (i % 2 ? 1.57 : 3.14); u < w; u += 3.14) {
          panel(out, p, "hshJoint", u, v, d + 0.008, 0.028, step, 0.92);
        }
      }
      const inner = y === 8 ? (nx ? 32.47 : 19.06) : d - (nx ? 2.8 : length);
      for (let u = -w + 1; u < w; u += 1.52) {
        out.pane("hshPaving", p(u, y + 0.007, d), p(0.026, 0, 0), p(0, 0, inner - d));
      }
    }
    const run = full && bottom > 0 ? length - 0.79 : length;
    stairs(out, 0, 4, z, y, run, rise, full);
    for (const s of signs) {
      stairs(out, 14.85 * s, 3.15, z, y, run, rise, full);
      if (full) {
        burner(out, (y === 8 ? 7.62 : 6.98) * s, y, z - 1.19);
        if (y === 8) {
          burner(out, 20.32 * s, y, z - 1.19);
          burner(out, 30.15 * s, y, z - 1.19);
        }
      }
    }
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  terraces(out, full);
  hall(out, full);
  roof(out, false, full);
  roof(out, true, full);
  ridge(out, full);
  return out.done();
}

export const hallOfSupremeHarmony: Landmark = {
  id: "hall-of-supreme-harmony",
  name: { en: "Hall of Supreme Harmony", ja: "太和殿" },
  place: { en: "Beijing, China", ja: "中国・北京" },
  year: 1697,
  height,
  heights: { architectural: height },
  heightSource: { en: "English Wikipedia: some 30 m above the square", ja: "ウィキペディア英語版：広場から約30m" },
  at: { lon: 116.3907, lat: 39.9159 },
  turn: 180,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Peter K Burian (CC BY 4.0), N509FZ (CC BY-SA 4.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのPeter K Burian（CC BY 4.0）、N509FZ（CC BY-SA 4.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "We followed the curves of the two roofs, the rows of red columns and the marble stairs and railings in the photographs.",
      ja: "写真を見ながら、二重の屋根の反り、赤い柱の並び、大理石の階段と手すりの形をなぞりました。",
    },
  },
  tags: ["monument", "palace", "beijing", "china"],
  status: "real",
  setting: { surroundings: "plaza", light: "flood", lamp: "#ffb45e" },
  build,
};
