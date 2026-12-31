import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

const crest = 158;
const lake = crest - 9;
const height = 174;
const radius = 236;
const bend = 183.5;
const left = -bend - 56;
const right = bend + 69;
const soffit = crest - 1.35;
const face = "kurobeDamFace";
const deck = "kurobeDamCrest";
const pier = "kurobeDamPier";
const joint = "kurobeDamJoint";
const steel = "kurobeDamSteel";
const rail = "kurobeDamRail";
const repair = "kurobeDamRepair";
const sides = [-1, 1];
const tau = Math.PI * 2;
const noise = (n: number): number => {
  const a = Math.sin(n * 17.237 + 8.4) * 43758.5453;
  return a - Math.floor(a);
};

function between(a: Vec3, b: Vec3, t: number): Vec3 {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

// Distance along the road from the crown. The lower arches tighten towards the river.
function wall(s: number, y: number, offset = 0, upstream = false): Vec3 {
  const fall = Math.max(0, 1 - y / crest);
  const thickness = 8.1 + 31.6 * fall ** 1.32;
  const d = offset - (upstream ? thickness : 0);
  const r = radius - 4.05 - fall * (42 + 22 * fall);
  const a = Math.min(Math.abs(s), bend) / radius;
  const wing = Math.max(0, Math.abs(s) - bend);
  const angle = -0.36;
  const mitre = Math.max(0, 1 - Math.abs(Math.abs(s) - bend) / 14);
  const normal = wing > 0 ? angle : a;
  const corner = (a + angle) / 2;
  const scale = mitre / Math.cos((a - angle) / 2);
  const nx = (1 - mitre) * Math.sin(normal) + scale * Math.sin(corner);
  const nz = (1 - mitre) * Math.cos(normal) + scale * Math.cos(corner);
  const x = r * Math.sin(a) + wing * Math.cos(angle) - d * nx;
  const z = -33 + 4.05 + fall * (12 + 16 * fall) + r * (1 - Math.cos(a)) + wing * Math.sin(angle) + d * nz;
  return [Math.sign(s) * x, y, z];
}

function bay(i: number): number {
  if (i < -13) return -bend + (i + 13) * 14;
  if (i > 13) return bend + (i - 13) * 17.25;
  return Math.sign(i) * (13.5 * Math.min(5, Math.abs(i)) + 14.5 * Math.max(0, Math.abs(i) - 5));
}

function concrete(out: Builder, a: number, b: number, seam: boolean, full: boolean): void {
  const s = (a + b) / 2;
  const spill = Math.abs(s) < 67.5;
  const top = spill ? 146 : soffit;
  const levels = full ? [...Array.from({ length: 49 }, (_, i) => 2 + i * 3), 149, 152, 155, soffit] : [57, 101, 146, soffit];
  const run = Math.abs(s);
  const wet = Math.exp(-(((run - (s > 0 ? 147 : 154)) / 37) ** 2));
  const block = noise(bayIndex(s));
  const stain = noise(a * 31);
  let bottom = 0;
  for (const y of levels) {
    if (y > top) break;
    const waterline = 77 + 19 * Math.cos((s + 24) / 25) + 12 * stain;
    const damp = Math.max(0, Math.min(1, (waterline + 21 - y) / 34));
    const streak = wet * Math.min(1, (161 - y) / 17) * (0.53 + 0.24 * stain);
    const tone = (0.92 + 0.08 * block - 0.055 * noise(y + s)) * (1 - 0.6 * damp) * (1 - streak);
    const p = wall(a, bottom);
    const q = wall(b, bottom);
    const r = wall(b, y);
    const t = wall(a, y);
    out.quad(face, p, q, r, t, tone);
    if (full) {
      if (seam) {
        out.quad(joint, wall(a, bottom, 0.045), wall(a + 0.14, bottom, 0.045),
          wall(a + 0.14, y, 0.045), wall(a, y, 0.045), 0.76);
      }
      if (y % 6 === 2) {
        out.quad(face, wall(a, y - 0.065, 0.035), wall(b, y - 0.065, 0.035),
          wall(b, y, 0.035), wall(a, y, 0.035), tone * 0.75);
      }
      for (let k = 0; k < (seam || wet > 0.19 ? 2 : 1); k++) {
        const drip = noise(21 * a + k);
        const start = seam ? soffit : (k ? 134 : 146);
        if (y > start || y < start - 13 - 102 * drip || (!seam && !k && stain < 0.47)) continue;
        const x = a + 0.18 + k * 1.21 + (seam ? 0 : 0.87 * drip);
        const w = 0.05 + (0.14 + noise(y + 13 * a) * 0.44) * drip;
        out.quad(face, wall(x, bottom, 0.065), wall(x + w, bottom, 0.065),
          wall(x + w * 1.24, y, 0.065), wall(x, y, 0.065), tone * (0.29 + 0.32 * stain));
      }
      if (noise(s * 7 + y) > 0.964) {
        const x = a + 0.46;
        out.quad(repair, wall(x, y - 1.14, 0.06), wall(b - 0.61, y - 1.14, 0.06),
          wall(b - 0.61, y - 0.16, 0.06), wall(x, y - 0.16, 0.06), tone * 0.97);
      }
    }
    bottom = y;
  }
  let base = 0;
  for (const y of full ? [57, 101, 146, lake, 151, 154, top] : [top]) {
    if (y <= base || y > top) continue;
    const tone = (0.8 + block * 0.13) * (y === 151 ? 0.66 : 1);
    out.quad(face, wall(b, base, 0, true), wall(a, base, 0, true), wall(a, y, 0, true), wall(b, y, 0, true), tone);
    if (full && seam && base >= lake) {
      const w = 0.18 + (soffit - base) * stain * 0.32;
      out.quad(face, wall(a + w, base, -0.052, true), wall(a, base, -0.052, true),
        wall(a, y, -0.052, true), wall(a + w * 0.72, y, -0.052, true), tone * 0.41);
    }
    base = y;
  }
  out.quad("kurobeDamLake", wall(a, lake, -3.8), wall(b, lake, -3.8), shore(b), shore(a));
}

function bayIndex(s: number): number {
  return Math.floor(Math.abs(s) <= 67.5 ? s / 13.5 : Math.sign(s) * (5 + (Math.abs(s) - 67.5) / 14.5));
}

// Ten free overflows under the road, with curved aprons and a deep shadow under the bridge.
function spillway(out: Builder, full: boolean): void {
  const profile = full
    ? [[146, 0], [146.6, 3.4], [147.4, 3.35], [149.5, 1.2], [151.2, -0.75], [152.28, -2.55], [152.5, -4.2], [152.5, -7.3], [152, -8.35], [146, -8.85]] as const
    : [[146, 0], [147, 3.4], [152.5, -3.6], [152.5, -8.4], [146, -8.85]] as const;
  for (let i = -5; i < 5; i++) {
    const a = i * 13.5;
    const b = a + 13.5;
    if (full) {
      out.stick(deck, wall(a, 156.54, 0.64), wall(b, 156.54, 0.64), 1.88, 0.63);
      out.stick(joint, wall(a, 156.14, -5.7), wall(b, 156.14, -5.7), 0.72, 1.02);
    }
    for (let j = 1; j < profile.length; j++) {
      const [y, d] = profile[j - 1]!;
      const [v, e] = profile[j]!;
      const lower = (s: number) => j === profile.length - 1 ? wall(s, v, 0, true) : wall(s, v, e);
      out.quad(pier, wall(a, y, d), wall(b, y, d), lower(b), lower(a), d > 1 ? 0.44 : 0.24);
    }
  }
  for (let i = -5; i <= 5; i++) {
    const s = 13.5 * i;
    const nose = full ? [[146, 3.42], [148, 3.48], [152, 1.9], [155, 1.44], [soffit, 1.44]] as const
      : [[146, 3.42], [soffit, 1.44]] as const;
    for (let j = 1; j < nose.length; j++) {
      const [y, d] = nose[j - 1]!;
      const [v, e] = nose[j]!;
      out.quad(pier, wall(s - 1, y, d), wall(s + 1, y, d), wall(s + 1, v, e), wall(s - 1, v, e), 0.94);
      out.quad(pier, wall(s + 1, y, -8.6), wall(s - 1, y, -8.6), wall(s - 1, v, -8.6), wall(s + 1, v, -8.6), 0.84);
      for (const side of sides) {
        const u = s + side;
        const p = side > 0 ? d : -8.6;
        const q = side > 0 ? e : -8.6;
        out.quad(pier, wall(u, y, p), wall(u, y, side > 0 ? -8.6 : d),
          wall(u, v, side > 0 ? -8.6 : e), wall(u, v, q), 0.49);
      }
    }
    if (full) {
      out.stick(repair, wall(s - 1.16, 156.24, 0.45), wall(s + 1.16, 156.24, 0.45), 2.72, 0.79);
      out.stick(joint, wall(s - 0.86, 147.18, 3.51), wall(s + 0.86, 147.18, 3.51), 0.1, 0.18);
    }
  }
}

function roadway(out: Builder, a: number, b: number, full: boolean): void {
  const lip = 0;
  const back = lip - 8.1;
  const paving = (material: MaterialName, near: number, far: number, y: number, tone: number) =>
    out.quad(material, wall(a, y, near), wall(b, y, near), wall(b, y, far), wall(a, y, far), tone);
  paving(deck, lip, back, crest, full ? 0.9 + 0.085 * noise(a) : 1);
  paving(joint, back, lip, soffit, 0.72);
  for (const side of sides) {
    const d = side === 1 ? lip : back;
    const l = side === 1 ? a : b;
    const r = side === 1 ? b : a;
    out.quad(deck, wall(l, soffit, d), wall(r, soffit, d), wall(r, crest, d), wall(l, crest, d), 0.91);
    if (!full) continue;
    const curb = d - side * 0.19;
    const edge = d - side * 0.87;
    paving(repair, Math.max(d, edge), Math.min(d, edge), crest + 0.12, 0.98);
    for (const k of [d, edge]) {
      const x = k === d ? l : r;
      const z = k === d ? r : l;
      out.quad(repair, wall(x, crest, k), wall(z, crest, k), wall(z, crest + 0.12, k), wall(x, crest + 0.12, k));
    }
    for (const h of [0.39, 0.81, 1.25]) {
      out.rib(h > 1 ? steel : rail, wall(a, crest + h, curb), wall(b, crest + h, curb), 0.115, 0.11, [0, 1, 0]);
    }
    for (const s of [a, (a + b) / 2]) out.rib(rail, wall(s, crest + 0.1, curb), wall(s, crest + 1.28, curb), 0.107, 0.11, [0, 0, side]);
    out.rib(rail, wall(a, crest - 0.46, d), wall(b, crest - 0.46, d), 0.28, 0.18, [0, 0, side]);
  }
  if (!full) return;
  out.stick(joint, wall(a, crest, back + 0.89), wall(a, crest, lip - 0.89), 0.047, 0.016);
  if (noise(a) > 0.82) {
    const d = lip - 2.6 - noise(b) * 2.75;
    out.pane(repair, wall(a + 0.5, crest + 0.018, d), [0.66, 0, 0], [0, 0, -0.85], 0.91);
  }
}

function gallery(out: Builder, a: number, b: number, y: number): void {
  const d = y === 146 && Math.abs((a + b) / 2) < 67.5 ? 3.45 : 0;
  const front = d + 1.18;
  if (d && (a === -67.5 || b === 67.5)) {
    const end = a < 0 ? a : b;
    out.stick(steel, wall(end, y, 1.18), wall(end, y, front), 1.08, 0.2);
    out.stick(rail, wall(end, y + 1, 1.18), wall(end, y + 1, front), 0.076);
  }
  out.quad(steel, wall(a, y, front), wall(b, y, front), wall(b, y, -0.19), wall(a, y, -0.19));
  out.quad(rail, wall(a, y - 0.36, front), wall(b, y - 0.36, front), wall(b, y, front), wall(a, y, front), 0.86);
  out.quad(face, wall(a, y - 0.87, 0.056), wall(b, y - 0.87, 0.056), wall(b, y, 0.056), wall(a, y, 0.056), 0.28);
  for (const h of [0.49, 1.01]) out.beam(steel, wall(a, y + h, front), wall(b, y + h, front), 0.063);
  for (const s of [a, (a + b) / 2]) {
    out.rib(rail, wall(s, y - 0.2, front), wall(s, y + 1.04, front), 0.075, 0.075, [0, 0, 1]);
  }
  out.beam(rail, wall(a, y - 0.98, d), wall(a, y - 0.18, front), 0.108, 0.115);
}

function access(out: Builder, side: number): void {
  const s = side * 168;
  for (let i = 0; i < 13; i++) {
    const y = 87.8 + i * 5.4;
    const v = y + 5.4;
    const a = s + (i % 2 ? 1.4 : -1.4);
    const b = 2 * s - a;
    out.stick(steel, wall(s - 2.05, y, 0.83), wall(s + 2.05, y, 0.83), 1.8, 0.19);
    if (i % 3 === 1) {
      const end = s + side * (i % 2 ? 9 : -8);
      out.stick(steel, wall(s, y, 0.83), wall(end, y, 0.83), 1.8, 0.28);
      out.stick(rail, wall(s, y + 1, 1.7), wall(end, y + 1, 1.7), 0.092);
      for (let k = 1; k <= 5; k++) {
        const u = s + (end - s) * k / 5;
        out.stick(rail, wall(u, y, 1.7), wall(u, y + 1, 1.7), 0.089);
      }
    }
    for (const d of [0.46, 1.5]) {
      out.stick(rail, wall(a, y, d), wall(b, v, d), 0.15, 0.19);
      out.stick(rail, wall(a, y + 1, d), wall(b, v + 1, d), 0.076);
      for (let k = 0; k < 4; k++) {
        const u = a + (b - a) * k / 4;
        out.stick(steel, wall(u, y + k * 1.35, d), wall(u, y + k * 1.35 + 1, d), 0.063);
      }
    }
    for (let k = 1; k <= 20; k++) {
      const u = a + (b - a) * k / 20;
      const h = y + k * 0.27;
      out.stick(steel, wall(u, h, 0.4), wall(u, h, 1.57), 0.22, 0.075);
    }
  }
  for (const y of [86, 101, 134, 146]) {
    for (const x of [79, 127, 154]) {
      const u = side * x;
      out.quad(joint, wall(u - 0.63, y, 0.08), wall(u + 0.63, y, 0.08),
        wall(u + 0.63, y + 2.16, 0.08), wall(u - 0.63, y + 2.16, 0.08));
      out.stick(rail, wall(u - 0.48, y + 1, 0.14), wall(u + 0.48, y + 1, 0.14), 0.15, 1.97);
      out.stick(repair, wall(u - 0.82, y + 2.23, 0.18), wall(u + 0.82, y + 2.23, 0.18), 0.58, 0.17);
    }
  }
}

// The shoreline hooks round behind the two straight wings.
function shore(s: number): Vec3 {
  const t = s / (s < 0 ? left : right);
  const [x, , z] = wall(s, lake, -3.8);
  const cove = -76 + 23 * t * t + 4 * Math.sin(s / 21) + 2 * Math.cos(s / 8);
  return [x, lake, cove + (z - 5 - cove) * t ** 6];
}

type Slope = [Vec3, Vec3, Vec3, Vec3];

function valley(out: Builder, full: boolean): void {
  const cuts = full ? 4 : 1;
  const bank: Slope[] = [];
  for (let i = -17 * cuts; i <= 17 * cuts; i++) {
    const k = Math.floor(i / cuts);
    const s = bay(k) + (bay(k + 1) - bay(k)) * (i / cuts - k);
    const t = s / (s < 0 ? -left : right);
    const [x, , z] = shore(s);
    const back = 1 - t ** 4;
    const h = 0.95 + 0.84 * noise(i) + t ** 6 * (12 + 4 * Math.sin(s / 11));
    bank.push([[x * 0.87, 0, z + 14 * back], [x, lake, z],
      [x + 9 * t ** 3, lake + h, z - 4 * back], [x + 28 * t ** 3, 0, z - 19 * back]]);
  }
  const rear = bank.length - 1;
  const reach = full ? 6 : 1;
  for (const side of sides) {
    const far = side > 0;
    const [toe, rim, peak, edge] = bank[far ? bank.length - 1 : 0]!;
    const start = rim[2];
    const profiles: Slope[] = [
      [toe, rim, peak, edge],
      [[101, 0, 12], [199, lake, 13], [222, far ? height : 163, 15], [249, 0, 19]],
      [[46, 0, 24], [182, far ? 143 : 116, 27], [205, far ? 161 : 128, 30], [239, 0, 39]],
      [[43, 0, 42], [150, far ? 102 : 69, 42], [176, far ? 124 : 81, 46], [208, 0, 57]],
      [[49, 0, 61], [106, far ? 52 : 32, 64], [132, far ? 68 : 46, 66], [172, 0, 79]],
      [[53, 0, 91], [76, 17, 90], [94, far ? 31 : 23, 93], [122, 0, 103]],
      [[60, 0, 128], [69, 1.6, 126], [77, 3, 125], [88, 0, 124]],
    ];
    for (let i = 1; i < profiles.length; i++) {
      const row = profiles[i]!;
      for (let j = 1; j <= reach; j++) {
        const at = (n: number): Vec3 => {
          const prev = profiles[i - 1]![n]!;
          const [x, y, z] = row[n]!;
          const p: Vec3 = i === 1 ? prev : [side * prev[0], prev[1], i === 2 ? Math.max(start + 5, prev[2]) : prev[2]];
          return between(p, [side * x, y, i === 1 ? Math.max(start + 5, z) : z], j / reach);
        };
        const section: Slope = [at(0), at(1), at(2), at(3)];
        if (far) bank.push(section);
        else bank.unshift(section);
      }
    }
  }
  const foot = 6 * reach;
  const cliff = full ? 10 : 1;
  const ridge = cliff + (full ? 3 : 1);
  const end = ridge + (full ? 6 : 1);
  const point = (i: number, j: number): Vec3 => {
    const [a, b, c, d] = bank[i]!;
    const p = j <= cliff ? between(a, b, j / cliff)
      : j <= ridge ? between(b, c, (j - cliff) / (ridge - cliff)) : between(c, d, (j - ridge) / (end - ridge));
    if (!full || j === cliff || j === ridge || !j || j === end) return p;
    const key = 397 * i + j * 37;
    const flank = i < foot || i > foot + rear;
    const split = Math.sin(i * 0.61 + j * 0.26) + Math.cos(i * 1.7 - j * 0.37);
    const relief = Math.min(1, p[1] / 20, (height - p[1]) / 9);
    if (!flank && j < cliff) return p;
    return [
      p[0] + relief * (flank ? 3.2 : 0.36) * split,
      p[1] + relief * (noise(key) - 0.5) * (flank ? 7 : 2),
      p[2] + relief * (flank ? 1.3 : 0.65) * (noise(key + 4) - 0.5),
    ];
  };
  for (let i = 0; i + 1 < bank.length; i++) {
    const flank = i < foot || i >= foot + rear;
    for (let j = 0; j < end; j++) {
      if (!flank && j < cliff - 1) continue;
      const bottom = !flank && j < cliff ? 0 : j;
      const a = point(i, bottom);
      const b = point(i + 1, bottom);
      const c = point(i + 1, j + 1);
      const d = point(i, j + 1);
      const key = i * 197 + j * 47;
      const cover = Math.sin(i * 0.63 + j * 0.4) + Math.sin(i * 0.33 - j * 1.28) + noise(key);
      const ledge = j >= cliff && j < ridge;
      const trees = ledge ? (flank || a[1] > lake + 3) : flank && j > 1 && j < ridge + 2 && cover > 0.25;
      const stone = trees ? (cover > 1 ? "kurobeDamForest" : "kurobeDamPine") : "kurobeDamRock";
      const shade = flank || ledge ? (ledge ? 0.83 : 0.65) + 0.14 * cover + 0.06 * noise(key)
        : 0.37 + 0.23 * (end - j) / (end - ridge) + 0.05 * Math.sin(i / 7 + j);
      out.tri(stone, a, b, c, shade);
      out.tri(stone, a, c, d, shade * (flank ? 0.74 + 0.33 * noise(key + 4) : 0.96));
      if (!full || !trees) continue;
      const count = flank ? 1 + Math.floor(3 * noise(key + 8)) : 1;
      for (let k = 0; k < count; k++) {
        const seed = key + 49 * k;
        const base = between(a, c, noise(seed + 5));
        const [x, y, z] = between(base, k % 2 ? b : d, noise(seed + 3) * 0.79);
        if (y < 2 || y > 169 || (Math.abs(x) > 175 && Math.abs(z - 13) < 15)) continue;
        const h = Math.min(height - y, 3.1 + 7 * noise(seed + 71));
        const size = h * (0.27 + 0.38 * noise(seed + 9));
        const leaves = noise(seed + 18) > 0.58 ? "kurobeDamPine" : "kurobeDamForest";
        const branch = (q: number): Vec3 => {
          const angle = q * tau / 5 + seed;
          return [x + size * Math.cos(angle), y + h * (0.36 + 0.15 * Math.sin(3 * angle)), z + size * Math.sin(angle)];
        };
        for (let m = 0; m < 5; m++) {
          const p = branch(m);
          const q = branch(m + 1);
          out.tri(leaves, q, p, [x + size * 0.21, y + h, z], 0.79 + 0.21 * noise(seed + m));
          out.tri(leaves, p, q, [x, y - 0.45, z], 0.64);
        }
      }
    }
  }
  for (const i of [0, bank.length - 1]) {
    const center = between(point(i, 0), point(i, end), 0.5);
    for (let j = 0; j < end; j++) {
      const l = i ? j + 1 : j;
      const r = i ? j : j + 1;
      out.tri("kurobeDamRock", center, point(i, l), point(i, r), 0.61);
    }
  }
  out.quad("kurobeDamRiver", [-64, 0.08, 128], [64, 0.08, 128], [86, 0.08, -12], [-86, 0.08, -12]);
}

// Sloping retaining blocks at the foot of each wing.
function abutment(out: Builder, side: number, full: boolean): void {
  const layers = full ? 19 : 3;
  for (let i = 0; i < layers; i++) {
    const y = i * 156 / layers;
    const v = (i + 1) * 156 / layers;
    const course = (h: number, lip: number): Vec3[] => {
      const t = h / 156;
      const x = 42 + 101 * t + 29 * t * t - lip;
      const z = 61 - 18 * t - 12 * t * t + lip;
      const back = -6 + 24 * t;
      const width = 70 - 30 * t;
      return [[side * x, h, back], [side * x, h, z - 7], [side * (x + 6), h, z - 2],
        [side * (x + 15), h, z], [side * (x + width), h, z - 9], [side * (x + width), h, back]];
    };
    const row = course(y, 0.43);
    const upper = course(v, 0);
    const next = course(v, 0.43);
    for (let j = 0; j < 6; j++) {
      const l = side > 0 ? j : (j + 1) % 6;
      const r = side > 0 ? (j + 1) % 6 : j;
      out.quad(pier, row[l]!, row[r]!, upper[r]!, upper[l]!, 0.27 + 0.63 * y / 156 + 0.07 * noise(i + j));
      if (i < layers - 1) out.quad(pier, upper[l]!, upper[r]!, next[r]!, next[l]!, 0.48);
    }
    if (full) {
      out.stick(pier, between(row[1]!, upper[1]!, i ? 0 : 0.11), upper[1]!, 1.26, 0.83);
      for (let j = 1; j <= 3; j++) {
        const a = between(row[j]!, upper[j]!, 0.94);
        const b = between(row[j + 1]!, upper[j + 1]!, 0.94);
        out.rib(repair, a, b, 0.14, 0.14, [0, 0, 1]);
      }
    }
    if (i === layers - 1) {
      for (let j = 1; j < 5; j++) out.tri(pier, upper[0]!, upper[side > 0 ? j : j + 1]!, upper[side > 0 ? j + 1 : j]!, 0.96);
    }
  }
}

function station(out: Builder, full: boolean): void {
  const [x, , z] = wall(left + 8, crest, -3.9);
  out.box(pier, [x - 13, 0, z - 27], [x + 12, crest, z + 7], 0.82, "-y");
  out.box(repair, [x - 12, crest, z - 9], [x + 6, crest + 8.1, z - 3.8]);
  out.box(deck, [x - 7, crest, z - 25], [x + 4, crest + 10.5, z - 15]);
  out.box(repair, [x - 6, crest + 10.5, z - 24], [x, crest + 13.1, z - 20]);
  const [u, , v] = wall(right - 5, crest, -4);
  out.box(pier, [u - 3.5, 0, v - 6], [u + 8, crest + 6.1, v + 6], 0.94);
  out.quad(joint, [u - 3.54, crest, v - 4], [u - 3.54, crest, v + 4],
    [u - 3.54, crest + 4.7, v + 4], [u - 3.54, crest + 4.7, v - 4]);
  if (!full) return;
  for (const [a, b, w, top] of [[x - 12, z - 3.8, 18, 8.1], [x - 7, z - 15, 11, 10.5]] as const) {
    out.box(repair, [a - 0.46, crest + top, b - 5.8], [a + w + 0.46, crest + top + 0.32, b + 0.56]);
    for (let level = 0; level < 2; level++) {
      const y = crest + 1.1 + 3.54 * level;
      for (let i = 0; i < w - 1; i++) {
        out.pane("kurobeDamGlass", [a + 0.55 + i, y, b + 0.05], [0.91, 0, 0], [0, 1.94, 0], 0.68 + 0.3 * noise(i + y));
        out.pane("kurobeDamGlass", [a + 0.55 + i, y + 1.55, b + 0.07], [0.91, 0, 0], [0, 0.36, 0]);
      }
      out.block(steel, [a + 0.3, y - 0.18, b], [w - 0.6, 0, 0], [0, 0.16, 0], [0, 0, 0.24]);
      for (let i = 0; i < 4; i++) out.pane("kurobeDamGlass", [a + w + 0.04, y, b - 0.6 - i], [0, 0, -0.9], [0, 1.94, 0]);
    }
  }
  for (let i = 0; i < 10; i++) {
    for (const h of [1.4, 5.1]) {
      out.pane("kurobeDamGlass", [x + 3.54 - i, crest + h, z - 25.04], [-0.87, 0, 0], [0, 2.2, 0], 0.81);
    }
  }
  for (let i = 0; i < 4; i++) {
    const start = v - 4 + 2 * i;
    out.pane(rail, [u - 3.57, crest, start], [0, 0, 1.94], [0, 3.84, 0], 0.43);
    out.stick(steel, [u - 3.65, crest, start], [u - 3.65, crest + 4.7, start], 0.14);
  }
  out.box(deck, [u - 4.4, crest + 4.7, v - 5.4], [u, crest + 5.15, v + 5.4]);
  for (let k = 0; k < 2; k++) {
    const a = x + 4.8 + k * 3.6;
    out.block(steel, [a, crest, z - 26], [0.54, 0, 0], [0, 7, 0], [0, 0, 0.54]);
    out.block(steel, [a, crest, z - 17], [0.54, 0, 0], [0, 7, 0], [0, 0, 0.54]);
    out.block(rail, [a, crest + 7, z - 31], [0.54, 0, 0], [0, 0.7, 0], [0, 0, 15]);
    out.stick(joint, [a + 0.27, crest + 7, z - 29], [a + 0.27, lake, z - 29], 0.065);
    out.box(rail, [a - 0.4, lake - 3, z - 29.5], [a + 0.94, lake + 0.2, z - 28.5]);
  }
  out.box(repair, [x + 4.3, crest + 7.7, z - 30], [x + 9.5, crest + 9.4, z - 25.8]);
  for (let i = 0; i < 5; i++) out.pane("kurobeDamGlass", [x + 9.53, crest + 8.2, z - 26 - i * 0.75], [0, 0, -0.61], [0, 0.69, 0]);
}

// The two hollow cones open almost horizontally before the spray falls into the gorge.
function discharge(out: Builder, side: number, full: boolean): void {
  const s = side * 33.75;
  const [x, y, z] = wall(s, 77, 0.87);
  if (full) {
    out.quad(joint, wall(s - 2.42, 74, 0.16), wall(s + 2.42, 74, 0.16),
      wall(s + 2.42, 80, 0.16), wall(s - 2.42, 80, 0.16));
    out.tube(steel, wall(s, y, -0.45), wall(s, y, 0.83), 2.42);
    out.tube(joint, wall(s, y, 0.83), wall(s, y, 1.02), 1.5);
    out.stick(pier, wall(s - 2.9, 80, 0.5), wall(s + 2.9, 80, 0.5), 1.36, 0.57);
  }
  const steps = full ? 30 : 6;
  const width = full ? 28 : 8;
  const sample = (i: number, j: number, layer: number): Vec3 => {
    const t = i / steps;
    const a = j * tau / width;
    const seed = 77 * i + 13 * (j % width) + side + 301 * layer;
    const curl = 0.06 * Math.sin(5 * a + t * 19) + 0.04 * Math.sin(9 * a - t * 23);
    const swirl = full ? 1 + curl + (noise(seed) - 0.5) * (0.075 + layer * 0.07) : 1;
    const spread = (1 + layer * 0.125) * swirl * (1 - Math.exp(-5.6 * t));
    const w = 0.74 + spread * (17 + 9 * t);
    const h = 0.74 + spread * (23 + 3 * t);
    const lift = Math.cos(a) * h;
    return [
      x - side * (9 * t + 5 * t * t) + Math.sin(a) * w,
      0.08 + (y - 0.08) * (1 - t * t) + (1 - t) * (lift + 12 * t),
      z + 84 * t + lift * t * 0.93 + (full ? t * (noise(seed + 9) - 0.5) * 3.2 : 0),
    ];
  };
  const rows = Array.from({ length: steps + 1 }, (_, i) =>
    Array.from({ length: width }, (_, j) => sample(i, j, 0)));
  out.skin("kurobeDamJet", rows, {
    flip: true,
    shade: (i, j) => 0.95 + 0.05 * noise(i * 7 + j) - 0.23 * Math.max(0, -Math.cos(j * tau / width)),
  });
  if (full) {
    for (const layer of [1, 2]) {
      for (let j = 0; j < width; j++) {
        for (let i = 0; i < steps; i++) {
          const key = i * 73 + j * 121 + 37 * layer + side;
          if (layer === 2 && noise(key + 9) < 0.39) continue;
          const a = sample(i, j, layer);
          const b = sample(i + 1, j, layer);
          const c = sample(i + 1, j + 1, layer);
          const d = sample(i, j + 1, layer);
          const gap = layer === 1 ? 0.94 : 0.36 + 0.48 * noise(key);
          out.quad("kurobeDamMist", a, b, between(b, c, gap), between(a, d, gap * (0.6 + 0.4 * noise(key + 3))),
            0.92 + 0.08 * noise(key + 1));
        }
      }
    }
  }
  const clouds = full ? 92 : 5;
  const segs = full ? 9 : 6;
  for (let i = 0; i < clouds; i++) {
    const a = i * 2.4 + side;
    const distance = Math.sqrt(i / clouds);
    const cx = x - side * 14 + 32 * distance * Math.sin(a);
    const cz = z + 85 + 40 * distance * Math.cos(a);
    const r = (full ? 5 + 12 * noise(i * 0.45 + side) : 22) * (1.2 - 0.6 * distance);
    const h = r * (0.58 + 1.02 * noise(i + side)) * (1 - 0.74 * distance);
    const ring = (j: number, t: number): Vec3 => {
      const angle = j * tau / segs;
      const swell = r * (1 + 0.25 * noise(i + j % segs)) * Math.sqrt(1 - t * t);
      return [cx + swell * Math.sin(angle), 0.08 + h * t, cz + swell * Math.cos(angle) * 1.18];
    };
    if (full) {
      const cloud = [0, 0.55, 0.87, 0.99].map(t => Array.from({ length: segs }, (_, j) => ring(j, t)));
      out.skin(i % 3 ? "kurobeDamMist" : "kurobeDamJet", cloud, {
        shade: (k, j) => 0.79 + 0.055 * k + 0.04 * noise(i + j),
      });
    }
    for (let j = 0; j < segs; j++) {
      const t = full ? 0.99 : 0;
      out.tri("kurobeDamJet", ring(j, t), ring(j + 1, t), [cx, 0.08 + h, cz]);
    }
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  valley(out, full);
  for (const side of sides) {
    abutment(out, side, full);
    discharge(out, side, full);
    if (full) access(out, side);
  }
  const cuts = full ? 4 : 1;
  for (let i = -17; i < 17; i++) {
    const start = bay(i);
    const step = (bay(i + 1) - start) / cuts;
    for (let j = 0; j < cuts; j++) {
      const a = start + step * j;
      const b = a + step;
      concrete(out, a, b, j === 0, full);
      roadway(out, a, b, full);
      if (full) {
        for (const y of [86, 101, 134, 146]) {
          if (Math.abs(a + b) < (y < 110 ? 338 : 427)) gallery(out, a, b, y);
        }
      }
    }
    if (full && i % 2 === 0) {
      const foot = wall(start, crest, -7.74);
      const [x, , z] = foot;
      out.tube(rail, foot, [x, crest + 3.4, z], 0.105);
      out.stick(steel, [x, crest + 3.4, z], [x, crest + 3.63, z + 0.68], 0.09);
      out.box(repair, [x - 0.16, crest + 3.48, z + 0.4], [x + 0.16, crest + 3.68, z + 0.94]);
    }
  }
  for (const end of [left, right]) {
    const front = end === right;
    out.quad(pier, wall(end, 0, 0, !front), wall(end, 0, 0, front),
      wall(end, crest, 0, front), wall(end, crest, 0, !front));
  }
  if (full) {
    out.tube(steel, wall(0, 74, -0.2), wall(0, 74, 1.1), 2.5);
    out.tube(joint, wall(0, 74, 1.1), wall(0, 74, 1.24), 1.5);
  }
  spillway(out, full);
  station(out, full);
  return out.done();
}

export const kurobeDam: Landmark = {
  id: "kurobe-dam",
  name: { en: "Kurobe Dam", ja: "黒部ダム" },
  place: { en: "Japan", ja: "日本" },
  year: 1963,
  height,
  heights: { architectural: 186 },
  heightSource: {
    en: "Estimated from photographs above the river. English Wikipedia gives 186 m from the foundation.",
    ja: "川からの高さは写真からの推定です。ウィキペディア英語版では、土台からの高さは186mです。",
  },
  at: { lon: 137.66138889, lat: 36.56638889 },
  turn: 344,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Qurren (CC BY-SA 3.0), lumoplank (CC0), 柑橘類 (talk) (CC BY-SA 3.0), unknown (CC BY-SA 3.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのQurren（CC BY-SA 3.0）、lumoplank（CC0）、柑橘類 (talk)（CC BY-SA 3.0）、unknown（CC BY-SA 3.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "I traced the curve of the wall, the ten openings under the road and the two fans of spray from the photographs and estimated the height above the river.",
      ja: "写真を見ながら、ダムの曲がり方、道の下の10か所の開口部、扇のように広がる2本の水の形をなぞり、川からの高さを見積もりました。",
    },
  },
  tags: ["dam", "arch", "hydroelectric", "japan"],
  setting: { surroundings: "rock", light: "flood", lamp: "#ffdfad" },
  build,
};
