import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import { curve } from "../parts/dome.ts";
import type { Detail, Landmark } from "../types.ts";

const white = "cathedralOfBrasiliaConcrete";
const glass = "cathedralOfBrasiliaGlass";
const blue = "cathedralOfBrasiliaBlue";
const green = "cathedralOfBrasiliaGreen";
const dark = "cathedralOfBrasiliaClerestory";
const joint = "cathedralOfBrasiliaJoint";
const steel = "cathedralOfBrasiliaSteel";
const bronze = "cathedralOfBrasiliaBronze";
const water = "cathedralOfBrasiliaWater";
const coping = "cathedralOfBrasiliaCoping";
const paving = "cathedralOfBrasiliaPaving";
const patina = "cathedralOfBrasiliaPatina";
const lead = "cathedralOfBrasiliaLead";
const height = 42;
const pitch = Math.PI / 8;

function radial(a: number, r: number, y: number): Vec3 {
  return [r * Math.sin(a), y, r * Math.cos(a)];
}

// Height, radius of the sharp outer fold, radius at the glass, share of a bay in concrete.
const sections = [
  [0, 34.42, 34.01, 0.075],
  [0.55, 35, 34.15, 0.086],
  [2.22, 32.36, 31.37, 0.106],
  [3.9, 29.63, 28.54, 0.132],
  [5.59, 26.87, 25.66, 0.164],
  [7.31, 24.04, 22.67, 0.205],
  [9.06, 21.19, 19.68, 0.263],
  [10.86, 18.35, 16.74, 0.345],
  [12.7, 15.59, 14.02, 0.451],
  [14.66, 12.99, 11.63, 0.596],
  [16.86, 10.77, 9.76, 0.783],
  [19.38, 9.51, 8.79, 1],
  [20.65, 9.25, 8.62, 1],
  [21.96, 9.15, 8.57, 1],
  [23.26, 9.2, 8.62, 0.897],
  [24.77, 9.42, 8.83, 0.721],
  [26.38, 9.8, 9.16, 0.504],
  [27.08, 10.01, 9.39, 0.438],
  [30.23, 11.11, 10.6, 0.238],
  [33.52, 12.52, 12.15, 0.069],
] as const;

interface Section {
  y: number;
  ridge: number;
  radius: number;
  width: number;
}

function outline(steps: number): Section[] {
  const ridge = curve(sections.map(([y, r]) => [r, y]), steps);
  const edge = curve(sections.map(([y, , r]) => [r, y]), steps);
  const width = curve(sections.map(([y, , , w]) => [w, y]), steps);
  return ridge.map(([r, y], i) => ({
    y, ridge: r, radius: edge[i]![0], width: Math.min(1, width[i]![0]),
  }));
}

function pier(out: Builder, a: number, profile: Section[], full: boolean): void {
  const rows = profile.map(({ y, ridge, radius, width }) => {
    const half = pitch * width / 2;
    const left = radial(a - half, radius, y);
    const right = radial(a + half, radius, y);
    if (!full) return [left, radial(a, ridge, y), right];
    const bevel = Math.min(0.095 / ridge, half * 0.24);
    const back = radius - Math.min(0.76, 0.25 + width * 0.65);
    return [
      radial(a - half * 0.52, back, y),
      radial(a - half, radius - 0.19, y),
      left, radial(a - bevel, ridge, y), radial(a + bevel, ridge, y), right,
      radial(a + half, radius - 0.19, y),
      radial(a + half * 0.52, back, y),
    ];
  });
  const shades = full ? [0.72, 0.79, 1, 1, 0.97, 0.79, 0.72, 0.78] : [1, 0.97, 0.8];
  const top = rows[rows.length - 1]!;
  for (let i = 0; i < top.length; i++) {
    const j = (i + 1) % top.length;
    out.skin(white, rows.map(row => [row[i]!, row[j]!]), {
      closed: false, shade: () => shades[i]!,
    });
  }
  for (let i = 1; i + 1 < top.length; i++) out.tri(white, top[0]!, top[i]!, top[i + 1]!);
}

// The waves of stained glass pass behind the zigzag joints in the outer sheets.
function ribbon(out: Builder, corners: Vec3[], shade: number): void {
  const lower = corners[0]![1] < 4.7;
  const field = corners.map(p => {
    const a = Math.atan2(p[0], p[2]);
    const swell = Math.sin(4 * a) ** 2;
    const centre = lower ? 1.35 + 1.58 * swell + 0.49 * Math.sin(8 * a)
      : 6.1 + 3.44 * swell - 0.79 * Math.sin(8 * a);
    const half = lower ? 0.48 + 0.57 * swell : 0.83 + 1.16 * swell;
    return { p, value: (p[1] - centre) / half };
  });
  const face = (polygon: typeof field, tint: typeof glass | typeof green | typeof blue) => {
    for (let i = 2; i < polygon.length; i++) {
      out.tri(tint, polygon[0]!.p, polygon[i - 1]!.p, polygon[i]!.p, shade);
    }
  };
  let rest = field;
  for (const edge of [-1, 1]) {
    const below: typeof field = [];
    const above: typeof field = [];
    for (let i = 0; i < rest.length; i++) {
      const a = rest[i]!;
      const b = rest[(i + 1) % rest.length]!;
      if (a.value <= edge) below.push(a);
      if (a.value >= edge) above.push(a);
      if ((a.value - edge) * (b.value - edge) >= 0) continue;
      const t = (edge - a.value) / (b.value - a.value);
      const p: Vec3 = [
        a.p[0] + t * (b.p[0] - a.p[0]), a.p[1] + t * (b.p[1] - a.p[1]),
        a.p[2] + t * (b.p[2] - a.p[2]),
      ];
      below.push({ p, value: edge });
      above.push({ p, value: edge });
    }
    face(below, edge < 0 ? glass : lower ? green : blue);
    rest = above;
  }
  face(rest, glass);
}

function glazing(out: Builder, bay: number, rows: Section[], upper: boolean, full: boolean): void {
  const angle = bay * pitch;
  const halfWidth = (s: Section) => (1 - s.width) * pitch / 2;
  const span = (s: Section) => Math.min(8, halfWidth(s) * s.radius / 0.76);
  const cols = full ? (upper ? 2 : 8) : 1;
  const point = (row: number, col: number): Vec3 => {
    const s = rows[row]!;
    const count = upper || !full ? cols : Math.max(0.01, span(s));
    const edge = Math.abs(col) >= count;
    const zig = edge || !full || upper ? 0 : (row % 2 ? 0.103 : -0.103) * Math.min(1, count - Math.abs(col));
    const t = edge ? Math.sign(col) : (col + zig) / count;
    const fold = full && !edge && !upper ? 0.022 * Math.sin(col * 1.86 + row * 0.43) : 0;
    return radial(angle + halfWidth(s) * t, s.radius - (full ? 0.085 : 0) + fold, s.y);
  };
  for (let k = 0; k + 1 < rows.length; k++) {
    const lo = rows[k]!;
    const hi = rows[k + 1]!;
    const lower = lo.width === 1 ? 0 : upper || !full ? cols : Math.ceil(span(lo));
    const higher = hi.width === 1 ? 0 : upper || !full ? cols : Math.ceil(span(hi));
    const n = Math.max(lower, higher);
    const normal = radial(angle, hi.y - lo.y, lo.radius - hi.radius);
    for (let j = -n; j < n; j++) {
      const a = point(k, j);
      const b = point(k, j + 1);
      const c = point(k + 1, j + 1);
      const d = point(k + 1, j);
      const lane = Math.abs(j + 0.5);
      const shade = full ? 0.94 + 0.041 * Math.sin(3.7 * j + 6.04 * k + 2 * bay)
        + 0.024 * Math.sin(11.3 * j + 5.2 * k) - 0.14 * (lane / n) ** 4
        - (upper ? 0.1 : 0.16 * (lo.y / 20) ** 2) : 1;
      const tint = upper ? dark : glass;
      if (full && !upper && lo.y < 12) ribbon(out, lane > higher ? [a, b, c] : [a, b, c, d], shade);
      else if (lane > lower) out.tri(tint, a, c, d, shade);
      else if (lane > higher) out.tri(tint, a, b, c, shade);
      else out.quad(tint, a, b, c, d, shade);
      if (!full) continue;
      if (lane < lower) out.rib(lead, a, b, upper ? 0.044 : 0.017, 0.013, normal);
      if (Math.abs(j) < n) out.rib(lead, a, d, upper ? 0.039 : 0.019, 0.014, normal);
    }
    if (!full) continue;
    for (const side of [-cols, cols]) {
      out.stick(joint, point(k, side), point(k + 1, side), 0.105, 0.13, normal);
    }
  }
}

function foot(out: Builder, full: boolean): void {
  const n = full ? 128 : 32;
  out.turned(joint, [[33.96, 0], [33.96, 0.42], [34.17, 0.52]], 0, 0, n);
  out.turned(water, [[47, 0.09], [33.84, 0.09]], 0, 0, n);
  out.turned(coping, [[47.52, 0], [47.52, 0.2], [46.98, 0.2], [46.98, 0.085]], 0, 0, n);
  if (!full) return;
  out.turned(joint, [[47.04, 0.085], [47.04, 0.13], [46.91, 0.13], [46.91, 0.09]], 0, 0, n);
  for (let i = 0; i < n; i++) {
    const a = i * Math.PI * 2 / n;
    out.rib(lead, radial(a, 46.98, 0.2), radial(a, 47.52, 0.2), 0.016, 0.003, [0, 1, 0]);
  }
  out.turned(joint, [[34.09, 0.38], [34.19, 0.43], [34.19, 0.54], [34.02, 0.54]], 0, 0, n);
  for (let i = 0; i < 16; i++) {
    for (const offset of [-0.125, 0.125]) {
      const a = pitch * i + offset;
      const across = radial(a + Math.PI / 2, 1, 0);
      const p = (r: number, y: number, shift: number): Vec3 => {
        const [x, , z] = radial(a, r, y);
        return [x + shift * across[0], y, z + shift * across[2]];
      };
      out.stick(joint, p(35.45, 0.09, -0.36), p(35.45, 0.09, 0.36), 0.5, 0.18);
      for (const sign of [-1, 1]) out.stick(steel, p(35.45, 0.13, 0.29 * sign), p(35.45, 0.43, 0.29 * sign), 0.055);
      out.stick(joint, p(35.57, 0.34, 0), p(35.33, 0.52, 0), 0.56, 0.37, radial(a, 0.6, 0.8));
      out.stick(glass, p(35.33, 0.52, 0), p(35.32, 0.528, 0), 0.47, 0.29, radial(a, 0.6, 0.8));
    }
  }
}

function crown(out: Builder, full: boolean): void {
  const segs = full ? 96 : 32;
  out.turned(white, [[8.47, 26.34], [9.46, 26.34], [9.46, 26.98], [8.73, 26.98]], 0, 0, segs);
  out.turned(steel, [[8.74, 26.96], [0.22, 27.34]], 0, 0, segs);
  out.box(steel, [-0.137, 27.24, -0.137], [0.137, height, 0.137]);
  out.box(steel, [-4.03, 38.86, -0.15], [4.03, 39.14, 0.15]);
  if (!full) return;
  out.turned(joint, [[8.89, 26.24], [9.25, 26.24], [9.25, 26.35]], 0, 0, segs);
  out.turned(white, [[8.77, 26.94], [8.77, 27.08], [8.58, 27.08], [8.58, 26.95]], 0, 0, segs);
  out.turned(white, [[0.89, 27.27], [0.89, 27.52], [0.37, 27.74], [0.37, 28], [0, 28]], 0, 0, 24);
  out.turned(steel, [[0.185, 29.58], [0.185, 29.8], [0, 29.8]], 0, 0, 16);
  for (let i = 0; i < 16; i++) {
    const a = i * pitch;
    out.stick(steel, radial(a, 0.82, 27.325), radial(a, 8.63, 26.98), 0.065, 0.06);
    if (i % 4 === 2) {
      out.tube(joint, [0, 29.7, 0], radial(a, 5.84, 27.095), 0.044);
      out.stick(steel, radial(a, 5.84, 27.04), radial(a, 5.84, 27.26), 0.18);
    }
    for (const s of [-1, 1]) out.tube(steel, radial(a + s * 0.065, 9.42, 26.75), radial(a + s * 0.065, 9.52, 26.75), 0.081);
  }
  for (let i = 1; i < 6; i++) {
    if (i === 3) continue;
    const a = i * Math.PI / 6;
    const dx = Math.cos(a) * 1.78;
    const dy = Math.sin(a) * 1.78;
    out.stick(steel, [-dx, 39 - dy, 0], [dx, 39 + dy, 0], 0.104, 0.097, [0, 0, 1]);
  }
  out.box(lead, [-4.03, 38.835, -0.151], [4.03, 38.88, 0.151]);
  for (const s of [-1, 1]) out.stick(white, [0.12 * s, 27.9, 0.127], [0.12 * s, 42, 0.127], 0.035);
  out.tube(steel, [0, 39, -0.19], [0, 39, 0.19], 0.47);
}

function bell(out: Builder, x: number, z: number, r: number, full: boolean): void {
  const y = 17.35;
  const shape = full ? [
    [0.82, 0], [0.97, -0.04], [1, 0.035], [0.97, 0.12], [0.88, 0.17],
    [0.78, 0.36], [0.67, 0.68], [0.59, 1.14], [0.6, 1.19], [0.59, 1.24],
    [0.55, 1.25], [0.51, 1.37], [0.38, 1.45], [0, 1.48],
  ] as const : [[1, 0], [0.59, 1.23], [0, 1.48]] as const;
  out.turned(bronze, shape.map(([w, h]) => [r * w, y + r * h]), x, z, full ? 28 : 6);
  const axle = y + r * 0.95;
  out.stick(steel, [x - 1.76, axle, z], [x + 1.76, axle, z], 0.14, 0.14);
  if (!full) return;
  out.turned(bronze, [[0, y - 0.22], [0.1, y - 0.17], [0.12, y - 0.07], [0.059, y + 0.05],
    [0.059, axle], [r * 0.49, axle], [r * 0.62, y + 0.42 * r], [r * 0.82, y]], x, z, 20, () => 0.55);
  const head = y + 1.68 * r;
  for (const sign of [-1, 1]) {
    out.stick(steel, [x + sign * 0.94, axle, z], [x + sign * 0.77, head, z], 0.15, 0.23);
    out.stick(bronze, [x + sign * 0.14, y + r * 1.39, z], [x + sign * 0.14, head + 0.16, z], 0.073);
    out.stick(steel, [x + sign * 1.45, axle - 0.09, z], [x + sign * 1.45, axle + 0.21, z], 0.21, 0.32);
  }
  out.box(steel, [x - 0.83, head - 0.09, z - 0.13], [x + 0.83, head + 0.09, z + 0.13]);
  const wheel = (a: number): Vec3 => [x - 1.12, axle + 0.64 * Math.cos(a), z + 0.64 * Math.sin(a)];
  for (let i = 0; i < 16; i++) {
    out.tube(steel, wheel(i * pitch), wheel((i + 1) * pitch), 0.047);
    if (i % 4 === 0) out.tube(steel, [x - 1.12, axle, z], wheel(i * pitch), 0.033);
  }
  for (const dx of [-0.26, 0, 0.26]) {
    out.stick(bronze, [x + dx, head - 0.12, z + 0.14], [x + dx, head + 0.22, z + 0.14], 0.057);
  }
  out.box(steel, [x - 0.35, head + 0.15, z - 0.17], [x + 0.35, head + 0.22, z + 0.17]);
}

// A single flared support carries the four bells between five upturned fins.
function campanile(out: Builder, full: boolean): void {
  const x = 38;
  const z = 37;
  const shaft = curve([[8.65, 0], [6.52, 0.74], [4.55, 2.07], [2.96, 4.04],
    [1.73, 6.63], [0.97, 9.65], [0.58, 13.12], [0.43, 16.34]], full ? 5 : 1);
  const sides = full ? 8 : 2;
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    const at = (u: number, v: number, y: number): Vec3 =>
      [x + u * Math.cos(a) + v * Math.sin(a), y, z + v * Math.cos(a) - u * Math.sin(a)];
    const lip = (r: number) => 0.37 + (r - 0.43) * 0.044;
    out.skin(white, shaft.map(([r, y]) => [at(-lip(r), r, y), at(lip(r), r, y)]), { closed: false });
    out.skin(white, shaft.map(([r, y]) => Array.from({ length: sides + 1 }, (_, j) => {
      const t = j / sides;
      const w = r - lip(r);
      const bend = w * 0.67 * t * (1 - t);
      return at(lip(r) + w * t - bend, r - w * t - bend, y);
    })), { closed: false, shade: row => 0.99 - 0.13 * (row / (shaft.length - 1)) ** 6 });
  }
  out.box(white, [x - 7.14, 16.28, z - 1.94], [x + 7.14, 16.7, z + 1.94], 1, "-y");
  out.quad("cathedralOfBrasiliaSoffit", [x - 7.14, 16.28, z - 1.94], [x + 7.14, 16.28, z - 1.94],
    [x + 7.14, 16.28, z + 1.94], [x - 7.14, 16.28, z + 1.94]);
  for (let i = -2; i <= 2; i++) {
    const cx = x + i * 3.49;
    const fin = curve([[1.2, 16.7], [0.67, 16.86], [0.33, 17.31], [0.17, 18.17], [0.12, 20]], full ? 5 : 1);
    const rows = fin.map(([w, y]): Vec3[] => [
      [cx - (i === -2 ? 0.16 : w), y, z + 1.94], [cx + (i === 2 ? 0.16 : w), y, z + 1.94],
      [cx + (i === 2 ? 0.16 : w), y, z - 1.94], [cx - (i === -2 ? 0.16 : w), y, z - 1.94],
    ]);
    for (let k = 0; k < 4; k++) out.skin(white, rows.map(row => [row[k]!, row[(k + 1) % 4]!]), { closed: false });
    const cap = rows[rows.length - 1]!;
    out.quad(white, cap[0]!, cap[1]!, cap[2]!, cap[3]!);
  }
  for (let i = 0; i < 4; i++) bell(out, x + (i - 1.5) * 3.49, z, 0.62 + 0.072 * i, full);
}

// The tall bronzes face across the walk. Three stand to the left of the ramp.
function evangelist(out: Builder, x: number, z: number, pose: number, full: boolean): void {
  const angle = x > 0 ? -1.19 : 1.34 + pose * 0.14;
  const at = (u: number, y: number, v: number): Vec3 =>
    [x + u * Math.cos(angle) + v * Math.sin(angle), y + 0.19, z + v * Math.cos(angle) - u * Math.sin(angle)];
  out.box(patina, [x - 0.41, 0.07, z - 0.36], [x + 0.41, 0.19, z + 0.36], 0.77, "-y");
  const lean = pose === 0 ? 0.095 : pose === 3 ? -0.052 : 0.04;
  const body = (rows: [number, number, number, number, number][], folds = false) => {
    const n = full ? (folds ? 18 : 10) : 4;
    const rings = rows.map(([y, u, v, w, d]) => Array.from({ length: n }, (_, i) => {
      const a = i * 2 * Math.PI / n;
      const pleat = folds && full ? 1 + 0.092 * Math.cos(7 * a + 3 * y) : 1;
      return at(u + w * Math.sin(a) * pleat, y, v + d * Math.cos(a) * pleat);
    }));
    out.skin(patina, rings, { shade: (_, i) => folds && i % 3 === 1 ? 0.78 : 1 });
    const cap = rings[rings.length - 1]!;
    for (let i = 2; i < n; i++) out.tri(patina, cap[0]!, cap[i - 1]!, cap[i]!);
  };
  if (!full) {
    body([[0, 0, 0, 0.17, 0.14], [1.22, 0, 0, 0.19, 0.14], [1.98, 0, lean, 0.32, 0.2],
      [2.14, 0, lean, 0.1, 0.1], [2.5, 0, lean, 0.12, 0.14]]);
    return;
  }
  for (const s of [-1, 1]) {
    const v = s * 0.052;
    body([[0, 0.092 * s, v + 0.068, 0.083, 0.182], [0.064, 0.092 * s, v + 0.073, 0.084, 0.178],
      [0.14, 0.092 * s, v, 0.06, 0.084], [0.47, 0.09 * s, v - 0.031, 0.086, 0.104],
      [0.71, 0.1 * s, v + 0.02, 0.079, 0.09], [1.19, 0.083 * s, 0, 0.118, 0.13]]);
  }
  body([[0.62, 0, -0.024, 0.17, 0.15], [0.93, 0, -0.016, 0.192, 0.16],
    [1.16, 0, 0, 0.222, 0.162], [1.43, 0, 0, 0.175, 0.145], [1.68, 0, lean, 0.22, 0.17],
    [1.9, 0, lean, 0.292, 0.182], [2, 0, lean, 0.25, 0.139], [2.065, 0, lean, 0.09, 0.092]], true);
  body([[2, 0, lean, 0.093, 0.09], [2.15, 0, lean + 0.016, 0.074, 0.08],
    [2.19, 0, lean + 0.056, 0.084, 0.11], [2.31, 0, lean + 0.035, 0.114, 0.138],
    [2.433, 0, lean + 0.022, 0.126, 0.146], [2.49, 0, lean + 0.015, 0.084, 0.103],
    [2.5, 0, lean, 0.042, 0.055]]);
  out.stick(patina, at(0, 2.376, lean + 0.147), at(0, 2.283, lean + 0.192), 0.036, 0.045);
  for (const s of [-1, 1]) {
    const raised = pose === 3 && s === -1;
    const bent = pose === 0 && s === 1;
    const elbow = at(s * (bent ? 0.41 : 0.253), raised ? 1.63 : 1.53, bent ? -0.092 : 0.04);
    const palm = raised ? at(-0.34, 2.01, 0.33) : bent ? at(0.246, 1.79, 0.21)
      : at(0.217 * s, 1.125 + pose * 0.034, 0.14);
    out.tube(patina, at(s * 0.222, 1.93, lean), elbow, 0.165);
    out.tube(patina, elbow, palm, 0.122);
    for (let i = -2; i <= 2; i++) {
      const end = raised ? at(-0.34 + i * 0.021, 2.155 - i * i * 0.009, 0.342)
        : bent ? at(0.1, 1.835 + i * 0.019, 0.25) : at(0.21 * s + i * 0.018, 1.02 + pose * 0.034, 0.172);
      out.tube(patina, palm, end, 0.031);
    }
  }
  if (pose === 1) out.tube(patina, at(0.22, 1.06, -0.031), at(0.22, 1.174, 0.342), 0.082);
}

function approach(out: Builder, full: boolean): void {
  const end = 76.5;
  const start = 47.4;
  const mouth = 62.4;
  const side = 2.32;
  for (const s of [-1, 1]) {
    const x = s > 0 ? side : -8.32;
    out.box(full ? "cathedralOfBrasiliaGrass" : paving, [x, 0, start], [x + 6, 0.074, end], 1, "-y");
    if (full) {
      for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 12; j++) {
          const z = start + j * 2.425;
          out.block(paving, [x + 1.5 * i + 0.045, 0.074, z + 0.044], [1.41, 0, 0], [0, 0.024, 0],
            [0, 0, 2.337], 0.928 + 0.071 * Math.sin(i * 19 + s * j * 5.72));
        }
      }
    }
    const wall = s * (side - 0.16);
    out.box(joint, [wall - 0.16, 0, start], [wall + 0.16, 0.255, mouth]);
    out.box(coping, [wall - 0.235, 0.38, start], [wall + 0.235, 0.54, mouth]);
    const count = full ? 10 : 2;
    for (let i = 0; i < count; i++) {
      const z = start + 0.15 + i * 14.7 / (count - 1);
      out.block(coping, [wall - 0.115, 0.25, z - 0.07], [0.23, 0, 0], [0, 0.14, 0], [0, 0, 0.14]);
    }
  }
  out.box(paving, [-side, 0, mouth], [side, 0.098, end], 1, "-y");
  out.box(joint, [-2, 0, start], [2, 0.31, start + 0.68], 0.25);
  out.box(coping, [-2, 0.31, start], [2, 0.54, start + 0.68]);
  const steps = full ? 18 : 1;
  const floor = (s: number, t: number): Vec3 => [s * 2, 0.004 + 0.094 * t, start + (mouth - start) * t];
  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    const u = (i + 1) / steps;
    out.quad(lead, floor(-1, u), floor(1, u), floor(1, t), floor(-1, t), 0.12 + 0.8 * t);
  }
  evangelist(out, -2.98, 74.65, 0, full);
  evangelist(out, -2.88, 70.48, 1, full);
  evangelist(out, -2.75, 65.76, 2, full);
  evangelist(out, 3.02, 67.14, 3, full);
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  const steps = full ? 3 : 1;
  const measured = outline(steps);
  const profile = full ? measured : measured.filter((_, i) => ![2, 3, 5, 6, 8, 12, 14, 18].includes(i));
  const lower = profile.filter(s => s.y >= sections[1][0] && s.y <= sections[11][0]);
  const upper = profile.filter(s => s.y >= sections[13][0] && s.y <= sections[16][0]);
  foot(out, full);
  approach(out, full);
  for (let i = 0; i < 16; i++) {
    pier(out, (i + 0.5) * pitch, profile, full);
    glazing(out, i, lower, false, full);
    glazing(out, i, upper, true, full);
  }
  crown(out, full);
  campanile(out, full);
  return out.done();
}

export const cathedralOfBrasilia: Landmark = {
  id: "cathedral-of-brasilia",
  name: { en: "Cathedral of Brasília", ja: "ブラジリア大聖堂" },
  place: { en: "Brasília, Brazil", ja: "ブラジル・ブラジリア" },
  year: 1970,
  status: "real",
  height,
  heights: { architectural: height },
  heightSource: { en: "English Wikipedia: 42 m", ja: "ウィキペディア英語版：42m" },
  at: { lon: -47.87555556, lat: -15.79833333 },
  turn: 32,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Tampasteve (talk) (Uploads) (Public domain), Tissiana de A. de Souza (CC BY-SA 4.0), Agência Brasília from Brasília, Brasil (CC BY 2.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのTampasteve (talk) (Uploads)（パブリックドメイン）、Tissiana de A. de Souza（CC BY-SA 4.0）、Agência Brasília from Brasília, Brasil（CC BY 2.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "We followed the curves of the sixteen white pillars, the blue and green bands in the glass, the rays around the cross and the four bells to the right of the entrance.",
      ja: "写真を見ながら、白い柱16本の曲がり方、ガラスの青と緑の帯、十字架から広がる光の形、入り口の右に並ぶ4つの鐘をなぞりました。",
    },
  },
  tags: ["monument", "cathedral", "brasilia", "brazil", "modernism"],
  setting: { surroundings: "grass", light: "flood", lamp: "#ffe3ba" },
  build,
};
