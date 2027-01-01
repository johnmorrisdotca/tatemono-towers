import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

const height = 10.6;
const deck = 1.76;
const foot = 2;
const tuff = "ahuTongarikiTuff";
const ochre = "ahuTongarikiOchre";
const ash = "ahuTongarikiAsh";
const pale = "ahuTongarikiPale";
const lichen = "ahuTongarikiLichen";
const red = "ahuTongarikiScoria";
const basalt = "ahuTongarikiBasalt";
const gravel = "ahuTongarikiGravel";
const joint = "ahuTongarikiJoint";
const tau = 2 * Math.PI;

// Inland view, from left to right. Widths are across the shoulders and temples.
type Moai = readonly [
  x: number, z: number, stature: number, shoulders: number, temples: number,
  chin: number, lean: number, yaw: number, pitch: number, nose: number,
  jaw: number, wear: number, rock: MaterialName,
];

const row: readonly Moai[] = [
  [-27.12, -3.04, 5.65, 2.58, 1.66, 0.622, 0.06, 3, 0.12, 0.68, 0.89, 0.67, pale],
  [-22.79, -3.11, 6.48, 2.63, 1.83, 0.615, -0.04, -2, 0.06, 1.18, 0.91, 0.95, ochre],
  [-18.31, -3.28, 7.24, 3.07, 2.03, 0.58, 0.07, 1, 0.24, 1.06, 0.86, 0.87, tuff],
  [-13.71, -3.14, 6.5, 2.77, 2.02, 0.598, -0.09, 4, 0.17, 0.97, 0.91, 0.78, ash],
  [-9.39, -3.22, 6.55, 3.25, 2.23, 0.597, 0.02, -1, 0.13, 0.54, 0.9, 0.45, tuff],
  [-4.91, -3.07, 6.33, 3.24, 2.26, 0.606, -0.06, 2, 0.14, 0.93, 0.93, 0.79, tuff],
  [-0.84, -3.03, 6.21, 3.38, 2.32, 0.588, 0.08, -4, 0.19, 0.87, 1.01, 0.88, pale],
  [3.65, -3.18, 6.62, 3.23, 2.38, 0.622, 0.1, 3, 0.06, 1.03, 0.99, 0.91, tuff],
  [8.22, -3.21, 6.36, 3.18, 2.33, 0.598, -0.03, 1, 0.19, 0.63, 1.02, 0.76, ash],
  [13.39, -3.09, 6.01, 3.04, 2.19, 0.616, -0.02, -3, 0.08, 0.77, 1.04, 0.83, tuff],
  [18.64, -3.24, height - foot, 3.67, 2.43, 0.648, 0.11, 1, 0.21, 0.78, 0.92, 0.69, ochre],
  [24.4, -3.16, 6.04, 3.32, 2.31, 0.642, -0.08, -2, 0.13, 0.22, 0.94, 0.35, ash],
  [29.31, -3.26, 6.62, 3.09, 2.28, 0.628, -0.07, 2, 0.18, 0.99, 0.92, 0.74, tuff],
  [35.66, -3.17, 6.72, 3.65, 2.53, 0.582, 0.04, -3, 0.04, 0.88, 0.97, 0.91, pale],
  [41.16, -3.1, 6.65, 3.51, 2.39, 0.655, 0.03, 3, 0.22, 1.03, 1.01, 0.96, tuff],
];

function grain(a: number, b: number): number {
  const n = Math.sin(a * 71.31 + b * 127.13) * 43758.5453;
  return n - Math.floor(n);
}

function mound(x: number): number {
  return Math.exp(-x * x);
}

function cap(out: Builder, mat: MaterialName, rim: Vec3[], center: Vec3, bottom = false): void {
  rim.forEach((a, i) => {
    const b = rim[(i + 1) % rim.length]!;
    out.tri(mat, center, bottom ? b : a, bottom ? a : b, bottom ? 0.54 : 0.97);
  });
}

// The belly projects well past the chest. The forearms turn in below it.
type Section = readonly [level: number, width: number, front: number, back: number];
const body: readonly Section[] = [
  [0, 0.877, 0.535, 0.552], [0.026, 0.892, 0.56, 0.56], [0.085, 0.88, 0.576, 0.553],
  [0.126, 0.875, 0.61, 0.548], [0.16, 0.877, 0.651, 0.543], [0.19, 0.88, 0.687, 0.54],
  [0.225, 0.862, 0.766, 0.533], [0.27, 0.858, 0.843, 0.53], [0.32, 0.85, 0.896, 0.526],
  [0.39, 0.844, 0.918, 0.527], [0.46, 0.845, 0.893, 0.534], [0.52, 0.851, 0.841, 0.542],
  [0.58, 0.858, 0.795, 0.56], [0.64, 0.866, 0.748, 0.584], [0.7, 0.877, 0.707, 0.605],
  [0.745, 0.883, 0.67, 0.614], [0.79, 0.887, 0.59, 0.622], [0.84, 0.886, 0.486, 0.627],
  [0.883, 0.875, 0.399, 0.624], [0.921, 0.81, 0.349, 0.615], [0.955, 0.703, 0.318, 0.61],
  [0.991, 0.59, 0.307, 0.602], [1.032, 0.583, 0.343, 0.59],
  [1.077, 0.621, 0.426, 0.575], [1.12, 0.632, 0.44, 0.558],
];

// Cross sections from the underside of the jaw to the flat crown.
type Cut = readonly [level: number, width: number, face: number, bridge: number, breadth: number];
const cuts: readonly Cut[] = [
  [0, 0.71, 0.83, 0, 1], [0.017, 0.87, 1.085, 0, 1], [0.045, 0.93, 1.154, 0, 1],
  [0.084, 0.95, 1.132, 0, 1], [0.14, 0.949, 1.054, 0, 1], [0.19, 0.946, 1.003, 0, 1],
  [0.217, 0.94, 0.987, 0, 1], [0.237, 0.938, 0.98, 0, 1], [0.251, 0.935, 0.972, 0, 1],
  [0.263, 0.933, 0.964, 0, 1], [0.276, 0.931, 0.962, 0, 1], [0.294, 0.93, 0.96, 0, 1],
  [0.323, 0.932, 0.952, 0.015, 0.22], [0.36, 0.935, 0.929, 0.036, 0.23],
  [0.391, 0.94, 0.914, 0.064, 0.25], [0.407, 0.944, 0.899, 0.222, 0.34],
  [0.425, 0.95, 0.89, 0.37, 0.382], [0.451, 0.955, 0.875, 0.421, 0.39],
  [0.481, 0.963, 0.858, 0.41, 0.365], [0.512, 0.971, 0.833, 0.389, 0.327],
  [0.555, 0.98, 0.808, 0.355, 0.29], [0.604, 0.987, 0.771, 0.322, 0.258],
  [0.65, 0.992, 0.727, 0.298, 0.245], [0.692, 0.994, 0.688, 0.265, 0.228],
  [0.733, 0.996, 0.652, 0.247, 0.227], [0.771, 0.998, 0.624, 0.227, 0.221],
  [0.804, 1, 0.648, 0.187, 0.224], [0.823, 1, 0.779, 0.082, 0.239],
  [0.843, 1, 0.859, 0.032, 0.247], [0.87, 0.994, 0.886, 0.009, 0.26],
  [0.91, 0.976, 0.841, 0, 1], [0.954, 0.942, 0.74, 0, 1],
  [0.98, 0.866, 0.629, 0, 1], [0.994, 0.684, 0.48, 0, 1],
];

function statue(out: Builder, spec: Moai, index: number, full: boolean): void {
  const [cx, cz, h, span, temples, chin, lean, yaw, pitch, nose, jaw, wear, mat] = spec;
  const radius = span / 2;
  const half = temples / 2;
  const angle = yaw * tau / 360;
  const cs = Math.cos(angle);
  const sn = Math.sin(angle);
  const point = (x: number, y: number, z: number): Vec3 => [
    cx + cs * x + sn * z + lean * y, foot + y * h, cz + cs * z - sn * x,
  ];
  const fleck = (r: number, c: number) => grain(r + index * 73, c);
  const patina = (r: number, c: number) => {
    if (!full) return 1;
    const stain = Math.sin(c * 0.53 + index + 1.6 * Math.sin(r * 0.41 + c * 0.28));
    const p = fleck(r, c + 85);
    return Math.min(1, 0.55 + 0.45 * p + 0.14 * stain + 0.1 * Math.cos(r * 0.68 - c * 0.82 + index));
  };
  const armAt = (v: number) => 0.72 + 0.51 * Math.min(1, Math.max(0, (v - 0.17) / 0.33))
    + 0.18 * mound((v - 0.81) / 0.18) + 0.041 * Math.sin(index);
  const collar = (a: number) => 0.711 + 0.206 * Math.min(1, Math.abs(a) ** 1.35 / 1.58);
  const armWidth = (v: number) => 0.168 + 0.119 * mound((v - 0.77) / 0.24);
  const torso = ([v, w, front, back]: Section, a: number, lift: number): Vec3 => {
    const s = Math.sin(a);
    const c = Math.cos(a);
    const d = Math.acos(c) - armAt(v);
    const arm = Math.min(1, Math.max(0, (v - 0.13) * 9), Math.max(0, (0.966 - v) * 13));
    const band = d / armWidth(v);
    const relief = arm * (0.52 + 0.48 * wear) * (0.151 * Math.exp(-(band ** 4))
      - 0.069 * mound((Math.abs(band) - 1.26) / 0.32));
    const throat = v - collar(Math.acos(c));
    const chest = c > 0 ? 0.067 * mound((Math.abs(s) - 0.46) / 0.29) * mound((v - 0.681) / 0.074)
      + 0.06 * mound((throat + 0.023) / 0.041) - 0.068 * mound((throat - 0.054) / 0.065) : 0;
    const belly = 0.078 * Math.sin(index * 2.8) * mound((v - 0.4) / 0.27);
    const depth = c > 0 ? front + belly + chest : back;
    const shoulder = mound((v - 0.85) / 0.16);
    const cant = 0.021 * Math.cos(3 * index + 1) * s * shoulder;
    return point(radius * s * (w * (1 + 0.24 * c * c) + relief + lift), (v + cant) * chin,
      radius * (c * (depth * (1 + 0.21 * s * s) + relief + lift) - 0.056 * shoulder));
  };
  const sections = full ? body : [body[0]!, body[9]!, body[15]!, body[19]!, body[23]!];
  const sides = full ? 56 : 8;
  const bearing = (v: number, c: number) => {
    const i = Math.min(c, sides - c);
    if (!full) return tau * i / sides;
    const mid = armAt(v);
    const edge = armWidth(v) * 1.65;
    if (i <= 10) return (mid - edge) * i / 10;
    if (i <= 20) return mid + (i - 15) * edge / 5;
    return mid + edge + (Math.PI - mid - edge) * (i - 20) / 8;
  };
  const trunk = sections.map((section, r) => Array.from({ length: sides }, (_, c) => {
    const a = bearing(section[0], c) * (c > sides / 2 ? -1 : 1);
    const rough = section[0] < 0.29 ? 0.014 : 0.044;
    return torso(section, a, full ? rough * (fleck(r, c) - 0.5) : 0);
  }));
  out.skin(mat, trunk, { shade: (r, c) => {
    const v = sections[r]![0];
    const a = bearing(v, c);
    const groove = Math.abs(a - armAt(v)) / armWidth(v);
    const shade = v > collar(a) && a < 1.32 ? 0.39 + 0.22 * a : v < 0.06 ? 0.61 : 1;
    return shade * patina(r, c) * (full && v > 0.16 && v < 0.89 ? 1 - 0.61 * wear * mound((groove - 1.27) / 0.37) : 1);
  } });
  cap(out, mat, trunk[trunk.length - 1]!, point(0, sections[sections.length - 1]![0] * chin, 0));

  if (full) {
    for (const sign of [-1, 1]) {
      for (let f = 0; f < 5; f++) {
        const finger = Array.from({ length: 5 }, (_, k) => Array.from({ length: 7 }, (_, i) => {
          const u = i / 6;
          const a = armAt(0.224) - (0.7 + 0.061 * Math.sin(f * 1.1) - (f === 4 ? 0.224 : 0)) * u;
          const v = 0.119 + f * 0.024 + 0.069 * (1 - u) ** 2 + (k - 2) * 0.0071
            + (f === 4 ? 0.05 * u : 0) + 0.008 * Math.sin(index + sign);
          const j = body.findIndex(([y]) => y >= v);
          const lo = body[j - 1]!;
          const hi = body[j]!;
          const t = (v - lo[0]) / (hi[0] - lo[0]);
          const mix = (p: number) => lo[p]! * (1 - t) + hi[p]! * t;
          const ridge = Math.sin(k * Math.PI / 4) * Math.sin(Math.PI * u) ** 0.4;
          const palm = 0.047 * mound((u - 0.27) / 0.23) * Math.sin((f * 4 + k) * Math.PI / 20);
          return torso([v, mix(1), mix(2), mix(3)], sign * a, -0.018 + palm + (0.027 + wear * 0.017) * ridge);
        }));
        out.skin(mat, finger, { closed: false, flip: sign > 0, shade: (k) => k === 0 || k === 4 ? 0.51 : 0.8 });
      }
    }
  }

  const tilt = 0.019 * Math.sin(index * 4.5 + 0.5);
  const face = (x: number, v: number, z: number): Vec3 => {
    const level = v + tilt * x * Math.min(1, (1 - v) * 13);
    return point(x * half, chin + level * (1 - chin), half * (z - pitch * v - 0.034));
  };
  const profile = full ? cuts : [cuts[1]!, cuts[10]!, cuts[14]!, cuts[17]!, cuts[24]!, cuts[29]!, cuts[32]!];
  const across = full ? 32 : 6;
  const rear = full ? 14 : 4;
  const shades: number[][] = [];
  const skull = profile.map(([v, width, depth, bridge, breadth], r) => {
    const tones: number[] = [];
    shades.push(tones);
    const w = width * (1 + (jaw - 1) * Math.max(0, 1 - v * 1.6));
    return Array.from({ length: across + rear }, (_, c) => {
      const rough = full ? (fleck(r + 37, c) - 0.5) * (0.042 + (1 - wear) * 0.062) : 0;
      const tone = patina(r + 37, c);
      const side = 0.036 - 0.097 * v;
      if (c > across) {
        const a = (c - across) * Math.PI / rear;
        tones.push(tone);
        return face((w + rough) * Math.cos(a), v, side - (0.784 + rough) * width * Math.sin(a));
      }
      const u = c * 2 / across - 1;
      const x = Math.abs(u);
      const eye = Math.exp(-(((x - 0.51) / 0.353) ** 4));
      const socket = eye * mound((v - 0.75) / 0.084);
      const brow = eye * mound((v - 0.851) / 0.044);
      const mouth = Math.exp(-((x / (0.49 + 0.08 * Math.cos(index))) ** 6)) * wear;
      const lipLine = mound((v - 0.263) / 0.008);
      const ala = mound((x - 0.304) / 0.098) * mound((v - 0.447) / 0.04);
      const nostril = mound((x - 0.235) / 0.077) * mound((v - 0.42) / 0.014);
      const bridgeShape = Math.exp(-((x / breadth) ** (v < 0.5 ? 4.1 : 2.7)));
      const edge = 0.35 * x * x + 0.65 * x ** 7;
      const cheek = mound((x - 0.622) / 0.26) * mound((v - 0.56) / 0.138);
      const loss = (1 - wear) * mound((u - 0.39 * Math.cos(index * 2)) / 0.44)
        * mound((v - (index === 11 ? 0.81 : 0.47)) / 0.22);
      const jawline = (0.042 * Math.sin(2.2 * index) + (index === 10 ? 0.084 : 0)) * mound(v / 0.136);
      const z = depth * (1 - edge) + side * edge + rough - 0.29 * loss + jawline * (1 - edge)
        + nose * (bridge * bridgeShape + 0.116 * ala - 0.156 * nostril)
        + wear * (0.101 * cheek - 0.227 * socket + 0.09 * brow)
        + mouth * (0.085 * mound((v - 0.241) / 0.017) + 0.101 * mound((v - 0.283) / 0.019) - 0.031 * lipLine);
      const y = v + (0.029 * eye - 0.049 * x ** 3) * mound((v - 0.831) / 0.139) * Math.min(1, (1 - v) / 0.08)
        - 0.03 * mound((x - 0.52) / 0.26) * mound((v - 0.263) / 0.083)
        + 0.037 * x * x * mound(v / 0.135) + 0.017 * rough;
      const hollow = 0.58 * socket + 0.46 * nostril + 0.54 * mouth * lipLine
        + 0.47 * bridgeShape * mound((v - 0.405) / 0.024);
      tones.push(tone * (1 - hollow) * (v < 0.03 ? 0.49 : 1) * (1 - 0.52 * loss));
      return face((w + rough) * u, y, z);
    });
  });
  out.skin(mat, skull, { shade: (r, c) => shades[r]![c]! });
  cap(out, mat, skull[0]!, face(0, 0, -0.04), true);
  cap(out, mat, skull[skull.length - 1]!, [cx + lean, index === 10 ? height : foot + h, cz - half * pitch]);

  if (full) {
    for (const sign of [-1, 1]) {
      const folds = [[1, 0.68], [0.96, 0.964], [0.83, 1.076], [0.66, 1.104], [0.55, 1.032], [0.16, 0.981]] as const;
      const ear = folds.map(([scale, side]) => Array.from({ length: 20 }, (_, i) => {
        const a = tau * i / 20;
        const v = 0.572 + (0.351 + 0.031 * Math.cos(index)) * scale * Math.cos(a);
        const lobe = mound((v - 0.306) / 0.09);
        const z = -0.17 - 0.255 * (v - 0.5) + scale * Math.sin(a) * (0.145 + 0.142 * mound((v - 0.8) / 0.14) + 0.077 * lobe);
        const x = side - (1 - jaw) * Math.max(0, 1 - v * 1.6) - 0.047 * lobe + 0.024 * Math.cos(a * 3 + index);
        return face(sign * x, v, z);
      }));
      out.skin(mat, ear, { flip: sign < 0, shade: (r, c) => (r > 3 ? 0.37 : r < 2 ? 0.58 : 1) * patina(r, c) });
      const rim = ear[ear.length - 1]!;
      for (let i = 0; i < rim.length; i++) {
        const j = (i + 1) % rim.length;
        out.tri(mat, face(sign * 0.963, 0.572, -0.19), rim[sign > 0 ? i : j]!, rim[sign > 0 ? j : i]!, 0.38);
      }
    }

    // Small patches of crust cling to the porous tuff.
    for (let i = 0; i < 180; i++) {
      const head = i < 86;
      const surface = head ? skull : trunk;
      const r = Math.floor(fleck(i, 71) * (surface.length - 2));
      const c = Math.floor(fleck(i, 72) * (head ? across : sides));
      const next = (c + 1) % surface[r]!.length;
      const a = surface[r]![c]!;
      const b = surface[r]![next]!;
      const d = surface[r + 1]![next]!;
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const rise = 0.006 / Math.max(0.001, Math.hypot(nx, ny, nz));
      const spot = (u: number, v: number, n = 0): Vec3 => [
        a[0] + u * ux + v * vx + n * nx, a[1] + u * uy + v * vy + n * ny, a[2] + u * uz + v * vz + n * nz,
      ];
      const size = 0.14 + 0.53 * fleck(i, 74);
      const start = 0.06 + (0.73 - size) * fleck(i, 75);
      const p = spot(start, 0.08);
      const q = spot(start + size, 0.08);
      const s = spot(start, 0.08 + size * 0.73);
      const tip = spot(start + size * 0.31, 0.08 + size * 0.29, rise);
      const crust = fleck(i, 76) > 0.57 ? lichen : mat;
      const tint = crust === lichen ? 0.88 : 0.37;
      out.tri(crust, p, q, tip, tint);
      out.tri(crust, q, s, tip, tint * 0.84);
      out.tri(crust, s, p, tip, tint * 0.96);
    }
  }

  // The broken upper lip of the pukao rises towards the front.
  if (index === 13) {
    const bands: readonly (readonly [number, number])[] = full
      ? [[-0.243, 1.255], [-0.13, 1.37], [0.18, 1.396], [1.06, 1.36], [1.245, 1.327],
        [1.31, 1.18], [1.585, 1.148], [1.694, 1.056], [1.76, 0.69]]
      : [[-0.21, 1.35], [1.25, 1.32], [1.72, 1.05]];
    const count = full ? 36 : 9;
    const knot = bands.map(([y, size], r) => Array.from({ length: count }, (_, c) => {
      const a = tau * c / count;
      const width = size * (1 + 0.045 * Math.sin(3 * a) + 0.071 * (fleck(r, c) - 0.5));
      const z = width * Math.cos(a);
      const chip = y > 1 ? 0.268 * mound((a - 1.74) / 0.58) + 0.09 * fleck(6, c) : 0;
      const slope = (0.151 + 0.032 * Math.max(0, y)) * z;
      return point(width * Math.sin(a) - 0.064, 1 + (y + slope - chip - 0.085) / h, z + 0.097 * y);
    }));
    out.skin(red, knot, { shade: (r, c) => (r === 0 ? 0.43 : full && r === 5 ? 0.61 : 1) * patina(r, c) });
    cap(out, red, knot[0]!, point(0, 0.973, 0), true);
    cap(out, red, knot[knot.length - 1]!, point(0, 1 + 1.79 / h, 0.17));
  }
}

function stone(out: Builder, x: number, z: number, y: number, width: number, depth: number, rise: number, seed: number): void {
  const outline = [[-0.77, 1], [0.81, 1], [1, 0.63], [1, -0.72],
    [0.69, -1], [-0.83, -1], [-1, -0.61], [-1, 0.7]] as const;
  const rows = [0, 0.77, 1].map((t, r) => outline.map(([u, v], i): Vec3 => {
    const scale = (r === 2 ? 0.88 : 1) + 0.083 * (grain(seed + r, i) - 0.5);
    return [x + width * u * scale / 2, y + rise * t * (0.91 + 0.09 * grain(i, seed)), z + depth * v * scale / 2];
  }));
  const tone = 0.69 + grain(seed, 53) * 0.3;
  out.skin(basalt, rows, { shade: (r, c) => tone * (r === 0 ? 0.67 : 0.88 + grain(seed, c) * 0.12) });
  if (y > 0) cap(out, basalt, rows[0]!, [x, y, z], true);
  cap(out, basalt, rows[2]!, [x, y + rise, z]);
}

function platform(out: Builder, full: boolean): void {
  const end = 50;
  const front = 2.2;
  const back = -6.4;
  const toe = 6.4;
  const sill = 1.23;
  out.box(full ? joint : basalt, [-end, 0, back], [end, deck, front], 0.89, full ? "+y" : "");
  out.quad(gravel, [-end, 0, toe], [end, 0, toe], [end, sill, front], [-end, sill, front], 0.73);
  out.tri(basalt, [end, 0, toe], [end, 0, front], [end, sill, front]);
  out.tri(basalt, [-end, 0, front], [-end, 0, toe], [-end, sill, front]);
  row.forEach(([x, z, , width], i) => {
    if (!full) {
      out.box(basalt, [x - width / 2, deck, z - 1.13], [x + width / 2, foot, z + 1.16], 0.82, "-y");
      return;
    }
    stone(out, x, z, deck - 0.045, width * 1.08, width * 0.73, 0.324, 51 + i);
    for (const s of [-1, 1]) {
      stone(out, x + s * width * 0.277, z + width * 0.312, deck - 0.02, width * 0.49, 0.68, 0.256, 101 + s * i);
      stone(out, x + s * width * 0.49, z + width * 0.19, deck - 0.042, 0.47 + grain(i, s) * 0.3, 0.83, 0.19, 211 + s * i);
    }
  });
  if (!full) return;

  const paving = Array.from({ length: 15 }, (_, j) => Array.from({ length: 129 }, (_, i): Vec3 => [
    end * (i / 64 - 1) + (i && i < 128 ? 0.39 * (grain(i, j + 44) - 0.5) : 0),
    deck + (i && j && i < 128 && j < 14 ? 0.058 * (grain(i, j) - 0.5) : 0),
    front + (back - front) * j / 14 + (j && j < 14 ? 0.33 * (grain(j, i) - 0.5) : 0),
  ]));
  out.skin(gravel, paving, { closed: false, shade: (r, c) => (0.68 + grain(c, r) * 0.32) * (r >= 7 && r <= 10 && c > 26 && c < 119 ? 0.63 : 1) });
  for (let j = 0; j < 3; j++) {
    const n = 62 + j * 7;
    for (let i = 0; i < n; i++) {
      const x = end * ((2 * i + 1) / n - 1);
      stone(out, x, back + 0.062, j * 0.58, 99.8 / n, 0.56, 0.61, 73 * j + i);
    }
    for (const sign of [-1, 1]) {
      for (let i = 0; i < 8; i++) {
        stone(out, sign * (end - 0.047), back + (i + 0.5) * 1.075, j * 0.58, 0.64, 1.077, 0.608, i + sign * 36 + j * 8);
      }
    }
  }
  let left = -end;
  for (let i = 0; i < 62; i++) {
    const right = -end + (i + 1) * 100 / 62 + (i === 61 ? 0 : 0.81 * (grain(i, 213) - 0.5));
    stone(out, (left + right) / 2, front - 0.073, 1.124, right - left, 0.57, 0.656 + 0.04 * grain(i, 22), i + 421);
    left = right;
  }

  // Staggered courses of water-worn stones on the sloping apron.
  for (let j = 0; j < 8; j++) {
    for (let i = 0; i < 164; i++) {
      const x = (i - 81.88 + 0.46 * (j % 2) + 0.32 * grain(i, j)) * 0.605;
      const z = front + (j + 0.31 + 0.35 * grain(j, i)) * (toe - front) / 8;
      const slope = (d: number) => sill * (toe - d) / (toe - front);
      const size = 0.218 + 0.152 * grain(i, j + 61);
      const tone = 0.48 + 0.52 * grain(i + 8, j);
      const rise = 0.076 + 0.116 * grain(j + 1, i);
      const rings = [1, 0.62].map((scale, r) => Array.from({ length: 5 }, (_, k): Vec3 => {
        const a = k * tau / 5 + grain(j, i) + 0.15 * r;
        const d = Math.min(toe, z + 0.85 * size * scale * Math.cos(a));
        const y = slope(d) + (r ? rise * (0.75 + 0.25 * grain(i + k, j)) : -0.017);
        return [x + size * scale * Math.sin(a), Math.max(0, y), d];
      }));
      out.skin(basalt, rings, { shade: r => tone * (r ? 1 : 0.56) });
      const top = rings[1]!;
      for (let k = 1; k < 4; k++) out.tri(basalt, top[0]!, top[k]!, top[k + 1]!, tone);
    }
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  platform(out, full);
  for (const [i, spec] of row.entries()) statue(out, spec, i, full);
  return out.done();
}

export const ahuTongariki: Landmark = {
  id: "ahu-tongariki",
  name: { en: "Ahu Tongariki", ja: "アフ・トンガリキ" },
  place: { en: "Rapa Nui (Easter Island), Chile", ja: "チリ・ラパ・ヌイ（イースター島）" },
  year: 1996,
  height,
  heights: { architectural: height },
  heightSource: { en: "estimated from photographs", ja: "写真からの推定" },
  at: { lon: -109.27694444, lat: -27.12583333 },
  turn: 301,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs on Wikimedia Commons by Bjørn Christian Tørrissen (CC BY-SA 3.0), Vanessa.blasco (CC BY-SA 3.0), Aupaelfary (CC BY-SA 3.0), Mbmerino (CC BY-SA 3.0) and Oscarxuch (CC BY-SA 3.0), including a banner cropped by Jjtkk from Vanessa.blasco’s photograph (CC BY-SA 3.0). Dimensions were estimated from the photographs.",
      ja: "ウィキメディア・コモンズのBjørn Christian Tørrissen（CC BY-SA 3.0）、Vanessa.blasco（CC BY-SA 3.0）、Aupaelfary（CC BY-SA 3.0）、Mbmerino（CC BY-SA 3.0）、Oscarxuch（CC BY-SA 3.0）の写真と、Vanessa.blascoの写真をJjtkkが横長に切り取った画像（CC BY-SA 3.0）をなぞりました。寸法は写真から推定しました。",
    },
    basedOn: {
      en: "The drawing follows the spacing and outlines of the fifteen moai, their faces and hands, the red topknot and the rows of stones below the platform.",
      ja: "写真を見ながら、15体のモアイの間隔や形、顔と手、赤い髷、台の下に並ぶ石をなぞりました。",
    },
  },
  tags: ["monument", "moai", "rapa-nui", "chile"],
  status: "real",
  setting: { surroundings: "grass", light: "flood", lamp: "#ffd193", show: false },
  build,
};
