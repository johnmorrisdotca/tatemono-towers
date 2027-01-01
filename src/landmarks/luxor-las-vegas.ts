import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

const height = 108.8136;
const glass = "luxorLasVegasGlass";
const joint = "luxorLasVegasJoint";
const dark = "luxorLasVegasVent";
const silver = "luxorLasVegasCap";
const white = "luxorLasVegasLamp";
const mirror = "luxorLasVegasMirror";
const stone = "luxorLasVegasStone";
const limestone = "luxorLasVegasLimestone";
const ochre = "luxorLasVegasOchre";
const gold = "luxorLasVegasGold";
const blue = "luxorLasVegasBlue";
const kohl = "luxorLasVegasKohl";
const sides = [-1, 1] as const;
const pi = Math.PI;
const front = 92.5;
const toes = front + 79.8576;
const span = 12.192;
const crown = 32.3088;

function pyramid(out: Builder, full: boolean): void {
  const vent = height - 15.24;
  const cap = height - 4.15;
  const rim = height - 0.52;
  for (const [nx, nz] of [[0, 1], [1, 0], [0, -1], [-1, 0]] as const) {
    const half = nx === 0 ? 91 : front;
    const run = nx === 0 ? front : 91;
    const width = (y: number) => half * (1 - y / height);
    const p = (u: number, y: number, offset = 0): Vec3 => {
      const d = run * (1 - y / height) + offset;
      return [nz * u + nx * d, y, nx * -u + nz * d];
    };
    const band = (m: MaterialName, a: number, b: number, shade = 1) =>
      out.quad(m, p(-width(a), a), p(width(a), a), p(width(b), b), p(-width(b), b), shade);
    const normal: Vec3 = [nx, run / height, nz];
    const crossbar = (y: number, w: number, d: number, m: MaterialName) =>
      out.rib(m, p(-width(y), y), p(width(y), y), w, d, normal);

    // The black slot runs across all four slopes just below the silver pyramidion.
    band(dark, vent - 0.54, vent + 0.54);
    band(silver, cap, rim);
    out.tri(white, p(-width(rim), rim), p(width(rim), rim), [0, height, 0]);
    if (!full) {
      band(glass, 0, 18, 0.69);
      band(glass, 18, 57, 0.84);
      band(glass, 57, vent - 0.54);
      band(glass, vent + 0.54, cap, 0.9);
      continue;
    }
    band(joint, 0, vent - 0.54, 0.83);
    band(joint, vent + 0.54, cap, 0.83);
    const pitch = half / 60;
    for (let row = 0; row < 58; row++) {
      const above = row >= 52;
      const rise = above ? (cap - vent - 0.54) / 6 : (vent - 0.54) / 52;
      const low = above ? vent + 0.54 + (row - 52) * rise : row * rise;
      const y0 = low + 0.024;
      const y1 = low + rise - 0.024;
      const top = width(y1) - 0.075;
      const bottom = width(y0) - 0.075;
      for (let i = 0; i * pitch < bottom; i++) {
        const a = i * pitch + 0.023;
        const b = (i + 1) * pitch - 0.023;
        if (a >= bottom) break;
        for (const s of sides) {
          const u = s * (i + 0.5);
          const ripple = Math.sin(0.21 * u + 0.28 * row) * Math.cos(0.09 * u - 0.31 * row);
          const patch = Math.sin(147.29 * u + 73.57 * row + nx) * Math.cos(row * 11.6 + u * 1.82);
          const shade = 0.63 + 0.32 * y0 / height + 0.065 * ripple + 0.076 * patch;
          if (b <= top) {
            out.pane(glass, p(s > 0 ? a : -b, y0, 0.026), [nz * (b - a), 0, -nx * (b - a)],
              p(0, y1 - y0, -run), shade);
          } else {
            const edge = (x: number) => height * (1 - (x + 0.075) / half);
            const corner = (x: number, y: number) => p(s * x, y, 0.026);
            const points = [corner(a, y0), corner(Math.min(b, bottom), y0)];
            if (b < bottom) points.push(corner(b, edge(b)));
            if (a < top) points.push(corner(top, y1), corner(a, y1));
            else points.push(corner(a, edge(a)));
            if (s < 0) points.reverse();
            for (let j = 2; j < points.length; j++)
              out.tri(glass, points[0]!, points[j - 1]!, points[j]!, shade);
          }
        }
      }
      if (row > 0 && row % 2 === 0 && !above) crossbar(low, 0.064, 0.042, joint);
    }
    for (let i = -58; i <= 58; i += 2) {
      const x = i * pitch;
      const y = Math.min(vent - 0.54, height * (1 - Math.abs(x) / half));
      out.rib(joint, p(x, 0.05), p(x, y), 0.062, 0.04, normal);
    }
    for (const s of sides) {
      crossbar(vent + s * 0.54, 0.13, 0.1, joint);
      out.rib(joint, p(s * width(0.1), 0.1), p(s * width(cap), cap), 0.19, 0.07, normal);
    }
    for (let i = -16; i <= 16; i++) {
      const x = i * 0.73;
      out.rib(joint, p(x, vent - 0.54), p(x, vent + 0.54), 0.063, 0.065, normal);
    }
    crossbar(cap, 0.15, 0.1, dark);
    for (let i = -4; i <= 4; i++) {
      const u = i / 4;
      out.stick(joint, p(u * width(cap), cap), p(u * width(rim), rim), 0.081, 0.095);
    }
    for (let i = 1; i <= 4; i++) crossbar(cap + (rim - cap) * i / 4, 0.083, 0.092, joint);
  }
}

function hotel(out: Builder): void {
  out.box(limestone, [91, 0, -112], [163, 10, 90], 0.85);
  out.box(limestone, [163, 0, -112], [190, 10, -39], 0.85);
  for (const [x, z, length, h] of [[105, -39, 123, 74], [135, -105, 102, 70]] as const) {
    out.box(mirror, [x, 10, z], [x + 22, h, z + length], 0.92);
    out.box(joint, [x, h, z], [x + 22, h + 1.5, z + length], 0.57);
    for (let i = 0; i < 8; i++) {
      const a = x + 22 + 3.6 * i;
      const b = z + length * 0.55 - 3.6 * i;
      out.box(mirror, [a, 10, b - 20], [a + 3.6, h - 3.6 * (i + 1), b], 0.8 + i * 0.022);
    }
  }
}

function obelisk(out: Builder, full: boolean): void {
  const x = 19;
  const z = 225;
  const course = (r: number, y: number, h: number, flare = 1, shade = 1) =>
    out.prism(limestone, [[x - r, z + r], [x + r, z + r], [x + r, z - r], [x - r, z - r]], y, h, { flare, shade });
  course(4.32, 0, 0.7);
  course(3.71, 0.7, 2.66, 1.04, 0.86);
  course(3.95, 2.66, 3.17);
  course(1.57, 3.17, 39.32, 1.66);
  for (const s of sides) {
    const r = 1.57 * s;
    out.tri(limestone, [x - r, 39.32, z + r], [x + r, 39.32, z + r], [x, 44, z], 0.92);
    out.tri(limestone, [x + r, 39.32, z + r], [x + r, 39.32, z - r], [x, 44, z], 0.92);
  }
  if (!full) return;
  course(4.04, 0.7, 0.88, 1.06, 0.74);
  course(3.82, 2.36, 2.66, 0.97);
  course(2.84, 3.17, 3.48, 1.05, 0.88);
}

// Horizontal sections give the width and the front and back of each carving.
type Section = readonly [y: number, radius: number, nose: number, back: number, x?: number];

function carving(out: Builder, m: MaterialName, sections: readonly Section[], n: number, shade = 1, power = 1): void {
  const shape = (v: number) => Math.sign(v) * Math.abs(v) ** power;
  const rows = sections.map(([y, r, a, b, x = 0]) => Array.from({ length: n }, (_, i): Vec3 => {
    const t = 2 * pi * i / n;
    return [x + r * shape(Math.sin(t)), y, (a + b + (a - b) * shape(Math.cos(t))) / 2];
  }));
  out.skin(m, rows, { shade: () => shade });
  for (const s of sides) {
    const j = s < 0 ? 0 : rows.length - 1;
    const [y, , a, b, x = 0] = sections[j]!;
    const row = rows[j]!;
    for (let i = 0; i < n; i++)
      out.tri(m, [x, y, (a + b) / 2], row[i]!, row[(i + n + s) % n]!, shade);
  }
}

function oval(out: Builder, m: MaterialName, x: number, y: number, z: number,
  w: number, h: number, d: number, shade = 1, n = 16): void {
  const steps = Math.ceil(n / 2);
  const rows = Array.from({ length: steps }, (_, i): Section => {
    const a = pi * ((i + 0.5) / steps - 0.5);
    const r = Math.cos(a);
    return [y + h * Math.sin(a), w * r, z + d * r, z - d * r, x];
  });
  carving(out, m, rows, n, shade);
}

// The paws have a flat sole, nearly upright sides and a long roll over each toe.
type Slice = readonly [z: number, x: number, radius: number, top: number, foot: number];

function lion(out: Builder, full: boolean): void {
  const body = (slices: readonly Slice[], n: number, power: number, shade = 1) => {
    const shape = (v: number) => Math.sign(v) * Math.abs(v) ** power;
    const rows = slices.map(([z, x, w, h, base]) => Array.from({ length: n }, (_, i): Vec3 => {
      const t = 2 * pi * i / n;
      return [x + w * shape(Math.sin(t)), (h + base + (h - base) * shape(Math.cos(t))) / 2, z];
    }));
    out.skin(stone, rows, { flip: true, shade: (_, i) => shade * (0.9 + 0.1 * Math.cos(2 * pi * i / n)) });
    for (const s of sides) {
      const j = s < 0 ? 0 : rows.length - 1;
      const [z, x, , h, base] = slices[j]!;
      for (let i = 0; i < n; i++)
        out.tri(stone, [x, (h + base) / 2, z], rows[j]![i]!, rows[j]![(i + n - s) % n]!, shade);
    }
  };
  out.box(limestone, [-span, 0, front], [span, 0.54, toes], 0.87);
  body([
    [front, 0, 5.8, 7.2, 0.45], [95, 0, 8.4, 10.3, 0.45], [101, 0, 9.3, 11.6, 0.45],
    [116, 0, 8.8, 10.8, 0.45], [127, 0, 8.9, 11.1, 0.45], [135, 0, 9.6, 14.4, 0.45],
    [141, 0, 9.9, 18.2, 0.45], [144.6, 0, 9.1, 18.8, 0.45],
  ], full ? 44 : 8, 0.63);
  carving(out, stone, [
    [4.1, 8.9, 148, 129], [9, 9.5, 148.1, 130], [14, 8.3, 148.55, 134],
    [18.8, 6.6, 148.4, 137], [21.4, 3.5, 148.27, 140], [24.6, 3.1, 148.4, 141],
  ], full ? 56 : 10, 0.96, 0.85);
  for (const s of sides) {
    const x = s * 7.53;
    if (full) {
      body([
        [93, s * 6.2, 2.3, 6.1, 0.48], [94.6, s * 6.6, 4.25, 9.8, 0.42],
        [98, s * 7, 4.98, 11.7, 0.45], [102, s * 7.25, 4.9, 12.4, 0.45],
        [106, x, 4.4, 11.6, 0.48], [113, x, 4, 7.7, 0.47], [120, x, 3.2, 4.1, 0.48],
      ], 32, 0.79);
      body([[101, x, 3.8, 4, 0.47], [117, x, 4.42, 4.8, 0.45], [121, x, 4.3, 4.2, 0.45],
        [124, x, 3.6, 3.3, 0.45], [125, x, 2.3, 2.1, 0.48]], 24, 0.56, 0.94);
      body([[131, s * 5, 3.6, 11.3, 0.46], [137, s * 5.2, 4.8, 16.4, 0.46],
        [141.4, s * 5.4, 5.17, 19.1, 0.46], [144, s * 5.7, 5, 19.92, 0.46],
        [145.7, s * 5.85, 4.92, 19.55, 0.46], [147.2, s * 6.4, 4.44, 17.1, 0.46],
        [149.4, x, 3.9, 10.2, 0.46], [152.6, x, 3.75, 6.9, 0.46]], 40, 0.94);
    }
    body([
      [133, x, 3.2, 6.8, 0.48], [142, x, 4.48, 9.3, 0.46], [149, x, 4.48, 8.1, 0.43],
      [156, x, 4.24, 7.22, 0.42], [163, x, 4.4, 7.04, 0.45],
      [167.8, x, span - 7.53, 7.23, 0.46], [full ? 170.3 : toes, x, 4.5, 5.67, 0.48],
    ], full ? 40 : 8, 0.57);
    if (!full) continue;
    for (let i = 0; i < 4; i++) {
      const u = s * (4.06 + 2.31 * i);
      const end = toes - [0.23, 0, 0.14, 0.52][i]!;
      const h = [7.18, 7.42, 7.39, 7.11][i]!;
      body([
        [163.5, u, 0.86, 6.42, 0.47], [166.8, u, 1.15, h - 0.21, 0.45],
        [168.2, u, 1.19, h, 0.45], [end - 2.2, u, 1.19, h - 0.24, 0.45],
        [end - 1.15, u, 1.18, h - 0.94, 0.45], [end - 0.45, u, 1.17, h - 1.98, 0.45],
        [end - 0.09, u, 1.08, 3.85, 0.46], [end, u, 0.91, 2.04, 0.48],
      ], 24, 0.56);
    }
  }
}

function headdress(out: Builder, full: boolean): void {
  // The pleats flare behind the ears and fold forward over the shoulders.
  const folds = [
    [14.45, 2.03, 3.88, 148.94], [17.9, 2.04, 5.25, 148.58],
    [19.75, 2.62, 6.54, 146.6], [20.72, 2.85, 8.47, 144.85],
    [21.17, 2.8, 8.26, 144.8], [26.9, 2.4, 4.28, 145.15], [28.8, 1.7, 3.32, 145.7],
  ] as const;
  for (const s of sides) {
    const row = (y: number, back: boolean): Vec3[] => {
      const j = folds.findIndex(([h]) => h >= y);
      const b = folds[j < 0 ? folds.length - 1 : Math.max(1, j)]!;
      const a = folds[j < 0 ? folds.length - 2 : Math.max(0, j - 1)]!;
      const t = (y - a[0]) / (b[0] - a[0]);
      const mix = (k: 1 | 2 | 3) => a[k] + (b[k] - a[k]) * t;
      const n = full ? 10 : 2;
      return Array.from({ length: n + 1 }, (_, i): Vec3 => {
        const f = i / n;
        const x = mix(1) + (mix(2) - mix(1)) * f;
        const z = mix(3) + Math.min(1, (y - 14.45) / 5) * (2.78 * (1 - f) + 0.63 * Math.sin(pi * f));
        return [s * x, y + 0.36 * (1 - f) ** 2, back ? z - 0.62 - 3.88 * (1 - f) : z];
      });
    };
    const count = full ? 30 : 8;
    for (let i = 0; i < count; i++) {
      const y = 14.45 + 14.35 * i / count;
      const next = 14.45 + 14.35 * (i + 1) / count;
      const a = row(y, false);
      const b = row(next, false);
      const c = row(y, true);
      const d = row(next, true);
      const m = i % 2 ? blue : gold;
      out.skin(m, [a, b], { closed: false, flip: s < 0 });
      out.skin(m, [c, d], { closed: false, flip: s > 0, shade: () => 0.81 });
      for (const k of [0, a.length - 1]) {
        if ((k === 0) === (s < 0)) out.quad(m, a[k]!, c[k]!, d[k]!, b[k]!, 0.77);
        else out.quad(m, c[k]!, a[k]!, b[k]!, d[k]!, 0.77);
      }
      if (i === 0 || i === count - 1)
        out.skin(m, i === 0 ? [a, c] : [b, d], { closed: false, flip: (i === 0) === (s > 0) });
      if (full) for (let k = 1; k < a.length; k++) out.tube(ochre, a[k - 1]!, a[k]!, 0.045, 0.74);
    }
  }

  const n = full ? 72 : 16;
  const levels = full ? 12 : 4;
  const cap = (i: number, j: number): Vec3 => {
    const a = 2 * pi * i / n;
    const t = j / levels;
    const r = Math.cos(t * pi * 0.49);
    const c = Math.cos(a);
    const low = 25.71 + 3.43 * Math.max(0, c) ** 0.6 + 1.4 * Math.min(0, c);
    return [3.83 * Math.sin(a) * r, low + (30.94 - low) * Math.sin(t * pi / 2),
      146.05 + (c > 0 ? 4.14 : 5.03) * c * r - 0.94 * t];
  };
  for (let i = 0; i < n; i++) {
    const m = Math.floor((i + 1) / (full ? 2 : 1)) % 2 ? blue : gold;
    const rows = Array.from({ length: levels + 1 }, (_, j) => [cap(i, j), cap(i + 1, j)]);
    out.skin(m, rows, { closed: false });
    out.tri(gold, [0, 30.95, 145.11], cap(i, levels), cap(i + 1, levels));
    out.tri(ochre, [0, 26, 146], cap(i + 1, 0), cap(i, 0), 0.76);
    if (full) out.tube(gold, cap(i, 0), cap(i + 1, 0), 0.161);
  }
  carving(out, gold, [
    [29.46, 0.33, 150.42, 149.2], [30.12, 0.55, 150.62, 149.02],
    [30.94, 0.85, 150.42, 149.1], [31.46, 0.76, 150.31, 149.48],
    [31.6, 0.38, 150.41, 149.66], [32.03, 0.32, 150.87, 149.89], [crown, 0.19, 150.87, 150.29],
  ], full ? 28 : 6);
  if (full) {
    oval(out, ochre, 0, 31.75, 150.44, 0.32, 0.43, 0.34, 0.65);
    for (let i = 0; i < 8; i++) {
      const y = 29.78 + 0.14 * i;
      const z = 150.6 - 0.16 * Math.abs(y - 30.12);
      out.tube(ochre, [-0.24, y, z], [0.24, y, z], 0.056, 0.76);
    }
  }
}

function face(out: Builder, full: boolean): void {
  const profile: Section[] = [
    [22.54, 1.53, 149.8, 144.2], [22.77, 2.26, 150.13, 143.82],
    [23.12, 2.61, 150.17, 143.28], [23.55, 2.92, 150.02, 142.92],
    [24.04, 3.08, 149.97, 142.6], [24.69, 3.24, 150.06, 142.41],
    [25.54, 3.39, 149.98, 142.34], [26.22, 3.47, 150, 142.25],
    [26.74, 3.45, 149.96, 142.22], [27.27, 3.38, 149.9, 142.21],
    [27.78, 3.31, 150.05, 142.31], [28.16, 3.25, 150.15, 142.45],
    [28.65, 3.16, 150.09, 142.8], [29.17, 3, 149.91, 143.2], [29.82, 2.63, 149.03, 144],
  ];
  const cheek = (x: number, y: number): number => {
    const i = Math.max(1, profile.findIndex(([h]) => h >= y));
    const a = profile[i - 1]!;
    const b = profile[i]!;
    const t = (y - a[0]) / (b[0] - a[0]);
    const mix = (k: 1 | 2 | 3) => a[k] + t * (b[k] - a[k]);
    const u = Math.min(1, Math.abs(x) / mix(1));
    const curve = Math.sqrt(1 - u * u);
    const socket = Math.exp(-(((Math.abs(x) - 1.53) / 0.92) ** 2 + ((y - 27.18) / 0.52) ** 2));
    const bone = Math.exp(-(((Math.abs(x) - 1.97) / 1.04) ** 2 + ((y - 26.13) / 0.66) ** 2));
    return mix(2) - (mix(2) - mix(3)) * (1 - curve ** 0.72) / 2 + 0.16 * bone - 0.19 * socket;
  };
  if (full) {
    const rows = profile.map(([y, r, f, b]) => Array.from({ length: 96 }, (_, i): Vec3 => {
      const t = i * pi / 48;
      const x = r * Math.sin(t);
      return [x, y, Math.cos(t) >= 0 ? cheek(x, y) : (f + b + (f - b) * Math.cos(t)) / 2];
    }));
    out.skin(stone, rows, { shade: (i) => i < 2 ? 0.8 + 0.09 * i : 1 });
    for (let i = 0; i < 96; i++) out.tri(stone, [0, 22.48, 147], rows[0]![(i + 1) % 96]!, rows[0]![i]!, 0.74);
  } else {
    carving(out, stone, profile.filter((_, i) => i % 3 === 0 || i === 14), 10);
  }
  carving(out, stone, [
    [25.48, 0.31, 150.49, 149.6], [25.68, 0.62, 150.93, 149.5], [25.9, 0.55, 151.14, 149.54],
    [26.12, 0.38, 151.05, 149.54], [27.43, 0.27, 150.2, 149.47], [27.99, 0.46, 150.1, 149.48],
  ], full ? 32 : 5);
  if (!full) {
    carving(out, blue, [[17.45, 0.79, 149.61, 148], [22.7, 1.07, 150.16, 148.4]], 6);
    for (const s of sides) out.stick(kohl, [s * 0.58, 27, 149.97], [s * 2.62, 27.23, 148.91], 0.26, 0.26);
    return;
  }
  for (const s of sides) {
    oval(out, stone, s * 0.46, 25.76, 150.17, 0.31, 0.34, 0.51, 0.96, 24);
    oval(out, ochre, s * 0.39, 25.61, 150.63, 0.176, 0.123, 0.145, 0.4);
    oval(out, stone, s * 3.46, 25.25, 146.85, 0.68, 1.12, 0.47, 0.98, 24);
    oval(out, ochre, s * 3.68, 25.39, 147.18, 0.32, 0.71, 0.16, 0.83);
    oval(out, stone, s * 3.64, 25.17, 147.27, 0.18, 0.44, 0.14);
    for (let j = 0; j < 24; j++) {
      const ear = (i: number): Vec3 => {
        const t = i * pi / 12;
        return [s * (3.62 + 0.4 * Math.cos(t)), 25.34 + 0.9 * Math.sin(t), 147.15 - 0.15 * Math.cos(t)];
      };
      out.tube(stone, ear(j), ear(j + 1), 0.19);
    }
    const eye = (i: number, v: number): Vec3 => {
      const t = i / 28;
      const x = s * (0.63 + 1.99 * t);
      const arc = Math.sin(pi * t) ** 0.81;
      const y = 26.93 + 0.11 * t + arc * (v * 0.74 - 0.1);
      return [x, y, cheek(x, y) + 0.063 + arc * (0.105 + 0.22 * Math.sin(pi * v))];
    };
    out.skin(limestone, Array.from({ length: 9 }, (_, j) =>
      Array.from({ length: 29 }, (_, i) => eye(i, j / 8))), { closed: false, flip: s < 0 });
    for (let i = 0; i < 28; i++) {
      out.tube(kohl, eye(i, 1), eye(i + 1, 1), 0.132);
      out.tube(kohl, eye(i, 0), eye(i + 1, 0), 0.072);
    }
    const brow = (i: number): Vec3 => {
      const t = i / 36;
      const x = s * (0.62 + 2.58 * t);
      const y = 28.39 + 0.16 * Math.sin(pi * t) - 1.46 * t ** 4;
      return [x, y, cheek(x, y) + 0.047];
    };
    for (let i = 0; i < 36; i++) out.tube(kohl, brow(i), brow(i + 1), 0.244 - 0.136 * (i / 36) ** 2);
    const tail: Vec3 = [s * 3.15, 26.61, cheek(3.15, 26.61) + 0.04];
    out.tube(kohl, eye(28, 1), tail, 0.105);
    const [x, y, z] = eye(13, 0.51);
    oval(out, blue, x, y, z - 0.014, 0.286, 0.31, 0.155, 0.88, 24);
    oval(out, dark, x, y + 0.048, z + 0.125, 0.113, 0.14, 0.058);
    oval(out, white, x - 0.055, y + 0.111, z + 0.172, 0.035, 0.035, 0.019, 1, 8);
  }
  const lips = (i: number, v: number, projection: number): Vec3 => {
    const t = i / 20 - 1;
    const x = t * 1.18;
    const r = 1 - t * t;
    const y = 24.37 + 0.22 * r + v * r * (1 - 0.17 * Math.exp(-60 * t * t));
    return [x, y, cheek(x, y) + 0.025 + projection * r];
  };
  for (const [m, shade, lip] of [
    [stone, 0.97, [[-0.39, 0], [-0.28, 0.29], [-0.12, 0.36], [-0.043, 0.24]]],
    [ochre, 0.49, [[-0.043, 0.24], [0.024, 0.27]]],
    [stone, 0.9, [[0.024, 0.27], [0.12, 0.4], [0.3, 0.23], [0.46, 0]]],
  ] as const) {
    out.skin(m, lip.map(([v, d]) => Array.from({ length: 41 }, (_, i) => lips(i, v, d))),
      { closed: false, shade: () => shade });
  }
  carving(out, gold, [[17.13, 0.76, 149.96, 147.96], [22.67, 1.07, 150.22, 148.62]], 40, 0.9, 0.66);
  for (let i = 0; i < 12; i++) {
    const braid = (j: number, v: number): Vec3 => {
      const t = j * pi / 48;
      const u = (i + v) / 12;
      const r = 0.78 + 0.31 * u + 0.057 * Math.sin(pi * v);
      const y = 17.21 + 4.78 * u + 0.36 * Math.abs(Math.sin(t));
      const z = 149.13 + 0.3 * u + (0.9 + 0.063 * Math.sin(pi * v)) * Math.cos(t) ** 0.62;
      return [r * Math.sin(t), y, z];
    };
    out.skin(blue, [0, 0.23, 0.52, 0.92].map(v => Array.from({ length: 49 }, (_, j) => braid(j - 24, v))),
      { closed: false, shade: j => j === 0 ? 0.68 : 1 });
  }
}

function entrance(out: Builder, full: boolean): void {
  out.box(dark, [-2.53, 0.53, 144.6], [2.53, 4.27, 145.2]);
  out.box(stone, [-2.53, 4.18, 144.5], [2.53, 6.36, 150.08]);
  out.box(stone, [-2.05, 6.36, 147.26], [2.05, 17.53, 149.02], 0.95);
  for (const s of sides) {
    const x = s * 2.91;
    out.box(stone, [x - 0.58, 0.51, 144.5], [x + 0.58, 6.38, 149.9], 0.89);
    out.box(limestone, [x - 0.39, 0.54, 150], [x + 0.39, 1.23, toes], 0.88);
    if (!full) continue;
    for (const [y, w, h] of [[0.54, 1.37, 0.86], [1.4, 1.64, 0.19], [1.59, 1.31, 0.53],
      [2.12, 1.51, 0.18], [2.3, 1.22, 3.88]] as const)
      out.block(stone, [x - w / 2, y, 149.8], [w, 0, 0], [0, h, 0], [0, 0, w * 0.48]);
    for (let i = 0; i < 8; i++) {
      const z = 150 + i * (toes - 150) / 8;
      out.block(stone, [x - 0.43, 1.23, z], [0.86, 0, 0], [0, 0.29, 0], [0, 0, 2.77]);
      out.pane(dark, [s * 1.47 - 0.307, 6.71 + i * 0.17, 149.036], [0.614, 0, 0], [0, 0.094, 0]);
    }
  }
  if (!full) return;
  for (let i = -2; i <= 2; i++)
    out.pane(glass, [0.88 * i - 0.412, 0.61, 145.22], [0.824, 0, 0], [0, 2.92, 0], 0.53);

  // A smaller standing pharaoh fills the space between the beard and the doorway.
  for (const s of sides) {
    const x = 0.414 * s;
    const z = s > 0 ? 149.54 : 149.31;
    oval(out, limestone, x, 6.54, z + 0.23, 0.41, 0.21, 0.72);
    for (let i = 0; i < 5; i++)
      oval(out, limestone, x + s * (i - 2) * 0.134, 6.49, z + 0.86 - i * 0.038, 0.085, 0.13, 0.19, 0.96, 8);
    carving(out, stone, [
      [6.48, 0.24, z + 0.29, z - 0.29, x], [7.21, 0.23, z + 0.2, z - 0.26, x],
      [8.6, 0.378, z + 0.26, z - 0.53, x], [9.32, 0.31, z + 0.37, z - 0.32, x],
      [9.63, 0.35, z + 0.43, z - 0.35, x], [10.92, 0.43, z + 0.42, z - 0.55, x],
    ], 20);
    carving(out, stone, [
      [10.72, 0.18, 149.75, 149.2, s * 1.22], [11.01, 0.27, 149.84, 149.16, s * 1.22],
      [11.4, 0.22, 149.66, 149.09, s * 1.23], [12.37, 0.3, 149.62, 148.94, s * 1.19],
      [13.1, 0.24, 149.58, 148.87, s * 1.19], [14.15, 0.34, 149.68, 148.78, s * 1.18],
      [14.54, 0.31, 149.6, 148.82, s * 1.15], [14.77, 0.14, 149.41, 149, s * 1.06],
    ], 16);
    oval(out, stone, s * 1.09, 11.05, 149.7, 0.12, 0.18, 0.16);
  }
  carving(out, stone, [[11.47, 0.8, 149.8, 148.78], [12.54, 0.74, 149.77, 148.8],
    [13.86, 1.18, 149.94, 148.68], [14.57, 1.28, 149.79, 148.61],
    [14.81, 0.56, 149.59, 148.73], [15.51, 0.43, 149.69, 148.71]], 28);
  carving(out, limestone, [[10.31, 0.95, 150.12, 148.61], [10.97, 0.91, 150, 148.72],
    [11.97, 0.77, 149.9, 148.76]], 28);
  carving(out, gold, [[11.9, 0.81, 149.93, 148.7], [12.1, 0.81, 149.93, 148.7]], 28, 0.81);
  for (let i = -6; i <= 6; i++) {
    const t = i / 6;
    out.tube(stone, [0.39 * t, 11.9, 149.91 - 0.15 * t * t],
      [0.85 * t, 10.32, 150.13 - 0.42 * t * t], 0.047, 0.81);
  }
  carving(out, stone, [[15.2, 0.32, 149.96, 149], [15.72, 0.55, 150.05, 148.81],
    [16.36, 0.59, 150.01, 148.82], [16.66, 0.43, 149.87, 148.87]], 24);
  oval(out, stone, 0, 15.8, 150.03, 0.112, 0.185, 0.148);
  oval(out, blue, 0, 14.99, 149.95, 0.159, 0.49, 0.15);
  oval(out, gold, 0, 16.55, 149.31, 0.73, 0.49, 0.77);
  for (const s of sides) {
    out.tube(kohl, [s * 0.11, 16.04, 150.03], [s * 0.43, 16.08, 149.85], 0.083);
    for (let j = 0; j < 12; j++) {
      const r = 1.23 - Math.abs(j - 6) * 0.09;
      out.block(j % 2 ? gold : blue, [s * 0.38, 14.3 + j * 0.19, 148.88],
        [s * (r - 0.38), 0, 0], [0, 0.19, 0], [0, 0, 0.62]);
    }
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  pyramid(out, full);
  hotel(out);
  obelisk(out, full);
  lion(out, full);
  headdress(out, full);
  face(out, full);
  entrance(out, full);
  return out.done();
}

export const luxorLasVegas: Landmark = {
  id: "luxor-las-vegas",
  name: { en: "Luxor Las Vegas", ja: "ルクソール・ラスベガス" },
  place: { en: "Las Vegas, United States", ja: "アメリカ・ラスベガス" },
  year: 1993,
  height,
  heights: { architectural: height },
  heightSource: { en: "English Wikipedia", ja: "ウィキペディア英語版" },
  at: { lon: -115.1758, lat: 36.0956 },
  turn: 90,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Mike McBey (CC BY 2.0), Alexander Plushev (CC BY 2.0), André Corboz (CC BY-SA 4.0), The Erica Chang (CC BY 3.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのMike McBey（CC BY 2.0）、Alexander Plushev（CC BY 2.0）、André Corboz（CC BY-SA 4.0）、The Erica Chang（CC BY 3.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "I followed the black glass panels, the sphinx’s face and striped headdress, the obelisk and the stepped hotel wings in the photographs.",
      ja: "写真を見ながら、黒いガラスの並び、スフィンクスの顔としま模様の頭飾り、オベリスク、階段状のホテルの形をなぞりました。",
    },
  },
  tags: ["monument", "pyramid", "hotel", "sphinx"],
  status: "real",
  setting: {
    surroundings: "city", light: "crown", lamp: "#edf7ff", from: height - 4.15, tip: "white",
    beam: { from: height, radius: 3, colour: "#f5faff" },
  },
  build,
};
