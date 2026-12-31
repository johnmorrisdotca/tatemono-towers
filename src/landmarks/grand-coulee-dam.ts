import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

const face = "grandCouleeDamFace";
const crest = "grandCouleeDamCrest";
const pier = "grandCouleeDamPier";
const arch = "grandCouleeDamArch";
const gate = "grandCouleeDamGate";
const rail = "grandCouleeDamRail";
const crane = "grandCouleeDamCrane";
const hall = "grandCouleeDamHall";
const roof = "grandCouleeDamRoof";
const glass = "grandCouleeDamGlass";
const rock = "grandCouleeDamRock";
const ledge = "grandCouleeDamLedge";
const water = "grandCouleeDamWater";
const wake = "grandCouleeDamWake";
const foam = "grandCouleeDamFoam";
const river = "grandCouleeDamRiver";
const gravel = "grandCouleeDamGravel";
const road = "grandCouleeDamRoad";
const sides = [-1, 1];
const pitch = 45.6;
const edge = 5.5 * pitch;
const height = 140;

function noise(seed: number): number {
  const v = Math.sin(77.13 * seed + 1.52) * 43758.5453;
  return v - Math.floor(v);
}

// The third powerplant follows the bend at the east end of the original dam.
const cosine = Math.sqrt(0.75);
function wing(d: number, y: number, s: number): Vec3 {
  return [-610 + cosine * d - s / 2, y, -60 + d / 2 + cosine * s];
}

function along(d: number, y: number, s: number): Vec3 {
  return [cosine * d - s / 2, y, d / 2 + cosine * s];
}

// The high banks run round the head of the pool and taper into gravel bars below the dam.
function valley(out: Builder, full: boolean): void {
  type Bank = [x: number, y: number, z: number, dx: number, dz: number, summit: number];
  const end = (d: number, y: number, h: number): Bank => {
    const [x, , z] = wing(d, y, 456);
    return [x, y, z, -83, 144, h];
  };
  const east: Bank[] = [
    [-324, 0, 540, -146, 0, 0], [-438, 0, 509, -70, 96, 13],
    [-573, 0, 487, -69, 130, 21], end(264, 0, 23), end(200, 0, 37),
    end(94, 0, 86), end(42, 61, 116), end(9, 115, 125),
  ];
  const lake: Bank[] = [
    end(0, 116, 126), [-960, 116, 286, -162, 67, 123],
    [-928, 116, 124, -218, -6, 132], [-939, 116, 16, -188, -47, 123],
    [-852, 116, -211, -173, -82, 128], [-690, 116, -402, -161, -130, 121],
    [-421, 116, -476, -79, -181, 125], [-259, 116, -428, -42, -203, 128],
    [32, 116, -492, 0, -154, 120], [236, 116, -414, 67, -193, 123],
    [391, 116, -362, 140, -158, 121], [546, 116, -248, 154, -80, 126],
    [503, 116, -132, 172, -31, 131], [510, 116, -60, 168, 0, 125],
  ];
  const west: Bank[] = [
    [510, 116, -51, 168, 0, 125], [487, 66, -23, 202, 0, 114],
    [472, 15, 22, 225, 0, 92], [470, 0, 35, 231, 0, 81],
    [460, 0, 56, 241, 0, 70], [414, 0, 82, 279, 0, 54],
    [337, 0, 110, 328, 0, 41], [240, 0, 145, 401, 0, 34],
    [182, 0, 193, 440, 0, 29], [162, 0, 251, 445, 0, 26],
    [171, 0, 312, 425, 0, 34], [158, 0, 391, 419, 0, 38],
    [136, 0, 485, 418, 0, 19], [126, 0, 540, 398, 0, 0],
  ];
  const rim = [...east, ...lake, ...west];
  const pool: Vec3[] = lake.map(([x, y, z]) => [x, y, z]);
  pool.push(wing(0, 116, 0));
  for (let i = 0; i < pool.length; i++) {
    out.tri("grandCouleeDamLake", [-630, 116, -103], pool[(i + 1) % pool.length]!, pool[i]!);
  }
  const banks: Vec3[] = [...east.slice(0, 6), ...west.slice(3)].map(([x, , z]) => [x, 0.1, z]);
  banks.splice(6, 0, wing(93.5, 0.1, 54), [-529, 0.1, 33]);
  for (let i = 0; i < banks.length; i++) out.tri(river, [-88, 0.1, 111], banks[(i + 1) % banks.length]!, banks[i]!);
  const cuts = full ? [0, 0.027, 0.08, 0.14, 0.21, 0.25, 0.276, 0.32, 0.4, 0.47, 0.57, 0.69, 0.82, 0.91, 1] : [0, 0.35, 0.58, 1];
  let previous: Vec3[] = [];
  for (let i = 1; i < rim.length; i++) {
    const a = rim[i - 1]!;
    const b = rim[i]!;
    const steps = full ? Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 15) : 1;
    for (let j = i === 1 ? 0 : 1; j <= steps; j++) {
      const t = j / steps;
      const [x, base, z, dx, dz, summit] = a.map((v, k) => v + t * (b[k]! - v)) as Bank;
      const beach = z >= 56 && x > 0;
      const bench = full && x > 0 && z >= 35;
      const ridge = 0.38 + 0.075 * Math.sin(x / 77 + z / 49);
      const row = cuts.map((u, k): Vec3 => {
        const seed = 317 * i + 13 * j + k;
        const lane = bench && (k === 5 || k === 6);
        const f = lane ? 0.25 + (k - 5) * 9 / dx : u === 0 || u === 1 ? u : u + (noise(seed) - 0.5) * 0.023;
        const rise = beach ? (f < 0.31 ? f * 0.92 : Math.min(1, 0.29 + (f - 0.31) * 3.2)) : Math.min(1, f / ridge);
        const fall = Math.min(1, (1 - f) / (0.87 - ridge));
        const h = base + rise * (summit - base);
        const relief = (noise(seed + 89) - 0.52) * Math.min(14, h * 0.32);
        const y = lane ? summit * 0.24 : Math.min(133, (h + relief * rise) * fall);
        return [x + dx * f, y, z + dz * f];
      });
      for (let k = 1; k < previous.length; k++) {
        const p = previous[k - 1]!;
        const q = row[k - 1]!;
        const r = row[k]!;
        const s = previous[k]!;
        const seed = 291 * i + 23 * j + k;
        const slope = (r[1] - q[1]) / Math.hypot(r[0] - q[0], r[2] - q[2]);
        const m = bench && k === 6 ? road : beach && k <= (full ? 4 : 1) ? gravel :
          Math.abs(slope) > 0.76 ? rock : k > cuts.length * 0.42 ? "grandCouleeDamGrass" : ledge;
        const tone = m === road ? 0.8 : 0.78 + 0.16 * noise(seed + 11);
        out.tri(m, p, q, r, tone);
        out.tri(m, p, r, s, m === road ? tone : tone - 0.11 + 0.17 * noise(seed + 23));
        if (m === road && p[2] >= 35) {
          for (const offset of [0.35, 8.5]) {
            out.pane(roof, [q[0] + offset, q[1] + 0.06, z], [0.14, 0, 0], [p[0] - q[0], p[1] - q[1], p[2] - z], 0.82);
          }
        }
        if (!full || k > 5 || z < -49 || z > 494) continue;
        const point = (u: number, v: number): Vec3 => [
          p[0] + u * (q[0] - p[0]) + v * (r[0] - p[0]),
          p[1] + u * (q[1] - p[1]) + v * (r[1] - p[1]),
          p[2] + u * (q[2] - p[2]) + v * (r[2] - p[2]),
        ];
        const top = point(0.32, 0.32);
        top[1] += (beach ? 0.24 : 1) * (0.6 + 3.7 * noise(seed));
        const foot = [point(0.04, 0.06), point(0.75, 0.12), point(0.08, 0.8)];
        for (let n = 0; n < 3; n++) out.tri(beach ? gravel : n === 2 ? ledge : rock, foot[n]!, foot[(n + 1) % 3]!, top, 0.67 + n * 0.14);
      }
      previous = row;
    }
  }
}

// The shoulders have a vertical parapet above the long, straight batter.
function shoulder(out: Builder, full: boolean, side: number): void {
  const left = side < 0 ? -610 : edge;
  const right = side < 0 ? -edge : 555;
  const count = full ? (side < 0 ? 24 : 20) : 1;
  const dx = (right - left) / count;
  const levels = [[0, 35], [99, -47], [108, -51], [118.5, -51]] as const;
  out.quad(pier, [right, 0, -60], [left, 0, -60], [left, 118.5, -60], [right, 118.5, -60]);
  for (let i = 0; i < count; i++) {
    const x = left + i * dx;
    const tone = full ? 0.57 + 0.14 * noise(x) : 0.68;
    for (let j = 1; j < levels.length; j++) {
      const [y, z] = levels[j - 1]!;
      const [h, d] = levels[j]!;
      out.quad(j === 3 ? crest : face, [x, y, z], [x + dx, y, z], [x + dx, h, d], [x, h, d], j === 3 ? 0.89 : tone);
      if (full) out.pane(face, [x, y, z + 0.04], [0.17, 0, 0], [0, h - y, d - z], 0.42);
    }
    if (!full) continue;
    const patch = (u: number, y: number, w: number, h: number, shade: number, lift: number): void => {
      out.pane(face, [x + u, y, 35 - y * 82 / 99 + lift], [w, 0, 0], [0, h, -h * 82 / 99], shade);
    };
    for (let j = 0; j < 16; j++) {
      const seed = i * 183 + j + side * 51;
      const y = 32 + 4 * j;
      patch(0.2, y, dx - 0.22, 0.07, tone * 0.77, 0.045);
      if (noise(seed) < 0.57) patch(1 + 7 * noise(seed + 2), y + 0.1, 2 + 5 * noise(seed + 9), 3.85, 0.87 + 0.13 * noise(seed), 0.06);
    }
    patch(0.18, 85 + noise(x), dx - 0.19, 14 - noise(x), tone * 0.61, 0.08);
    patch(0.21, 35.3, dx - 0.24, 1.35, 0.34, 0.09);
    patch(0.25, 36.7, 0.37, 61.9, 0.94, 0.1);
    for (let j = 0; j < 4; j++) {
      const h = 8 + 28 * noise(x + j);
      patch(1 + 3.3 * j, 85 - h, 0.5 + noise(x - j), h, 0.39 + 0.16 * noise(x + j), 0.095);
    }
    for (let j = 0; j < 22; j++) {
      const seed = 31 * x + j;
      const u = noise(seed) * (dx - 1.5);
      const y = j < 10 ? 99 : 46 + noise(seed + 67) * 48;
      const h = 2 + 29 * noise(seed + 91);
      const w = 0.09 + 1.22 * noise(seed + 28);
      const z = 35 - y * 82 / 99 + 0.1 + 0.006 * j;
      out.tri(face, [x + u, y, z], [x + u + w * 0.28, y - h, z + h * 82 / 99], [x + u + w, y, z], j < 10 ? 0.53 : 0.92);
    }
  }
  for (const x of [left, right]) {
    const p: Vec3 = [x, 0, -60];
    const profile = [...levels, [118.5, -60] as const];
    for (let i = 1; i < profile.length; i++) {
      const [y, z] = profile[i - 1]!;
      const [h, d] = profile[i]!;
      const a: Vec3 = [x, y, z];
      const b: Vec3 = [x, h, d];
      out.tri(pier, p, x === left ? a : b, x === left ? b : a, 0.79);
    }
  }

  const x = side * (edge + 3.5);
  const wall = [[-53, 117], [-42, 111], [-28, 92], [26, 27], [43, 10], [54, 6]] as const;
  for (let j = 1; j < wall.length; j++) {
    const [z, y] = wall[j - 1]!;
    const [d, h] = wall[j]!;
    out.quad(pier, [x - 3.5, h, d], [x + 3.5, h, d], [x + 3.5, y, z], [x - 3.5, y, z]);
    out.quad(pier, [x - 3.5, 0, z], [x - 3.5, 0, d], [x - 3.5, h, d], [x - 3.5, y, z], 0.81);
    out.quad(pier, [x + 3.5, 0, d], [x + 3.5, 0, z], [x + 3.5, y, z], [x + 3.5, h, d], 0.81);
    if (full) for (const s of sides) out.stick(crest, [x + 3.1 * s, y, z], [x + 3.1 * s, h, d], 0.65, 0.38);
  }
  out.quad(pier, [x - 3.5, 0, 54], [x + 3.5, 0, 54], [x + 3.5, 6, 54], [x - 3.5, 6, 54]);
  for (const [cx, top] of [[x, 130], [side * 453, 126]] as const) {
    out.box(pier, [cx - 3.8, 88, -51.5], [cx + 3.8, top, -41]);
    if (!full) continue;
    out.block(pier, [cx - 3.8, 84, -46], [7.6, 0, 0], [0, 18, -8], [0, 0, 13], 0.84);
    out.box(crest, [cx - 4.1, 118.2, -52], [cx + 4.1, 119.4, -40.7]);
    out.box(crest, [cx - 4, top - 0.48, -51.7], [cx + 4, top, -40.8]);
    for (let i = -1; i <= 1; i++) out.pane(glass, [cx + 1.55 * i - 0.57, top - 2.6, -40.96], [1.14, 0, 0], [0, 1.26, 0]);
    out.pane(gate, [cx + 0.75, 120, -51.54], [-1.5, 0, 0], [0, 2.6, 0]);
  }
}

function thirdPowerhouse(out: Builder, full: boolean): void {
  const courses = [[0, 0], [0, 120], [9, 120], [9, 107], [16, 93], [94, 0]] as const;
  const spans = full ? 30 : 1;
  for (let n = 0; n < spans; n++) {
    const s = n * 456 / spans;
    const length = 456 / spans;
    for (let j = 1; j < courses.length; j++) {
      const [d, y] = courses[j - 1]!;
      const [e, h] = courses[j]!;
      out.pane(j === 2 || j === 3 ? crest : j === 1 ? pier : face, wing(d, y, s), along(0, 0, length),
        along(e - d, h - y, 0), j === 5 ? 0.49 + noise(n) * 0.15 : 0.91);
    }
    if (!full) continue;
    out.pane(face, wing(94.09, 0, s), along(-78, 93, 0), along(0, 0, 0.24), 0.35);
    for (let i = 0; i < 8; i++) {
      const h = 12 + noise(81 * n + i) * 46;
      out.pane(face, wing(16.14, 93, s + i * 1.86), along(0, 0, 0.52), along(78 * h / 93, -h, 0), 0.38 + noise(n + i) * 0.39);
    }
  }
  for (const s of [0, 456]) {
    for (let i = 2; i < courses.length; i++) {
      const [a, y] = courses[i - 1]!;
      const [b, h] = courses[i]!;
      const p = wing(a, y, s);
      const q = wing(b, h, s);
      out.tri(pier, wing(0, 0, s), s === 0 ? p : q, s === 0 ? q : p);
    }
  }
  out.block(pier, wing(-2, 0, -4), along(15, 0, 0), [0, 126, 0], along(0, 0, 13));
  out.block(pier, wing(6, 85, 142), along(13, 0, 0), [0, 41, 0], along(0, 0, 9));
  if (full) {
    out.pane(road, wing(1.5, 120.04, 456), along(6, 0, 0), along(0, 0, -456));
    for (const d of [0.5, 8.5]) {
      out.stick(crest, wing(d, 120.18, 0), wing(d, 120.18, 456), 0.92, 0.39);
      for (const y of [120.84, 121.4]) out.stick(rail, wing(d, y, 0), wing(d, y, 456), 0.12);
      for (let i = 0; i <= 114; i++) out.stick(rail, wing(d, 120.3, i * 4), wing(d, 121.4, i * 4), 0.12);
    }
    for (let i = 1; i < 18; i++) {
      const s = 25 * i;
      out.tube(arch, wing(0.5, 120, s), wing(0.5, 125, s), 0.18);
      out.stick(arch, wing(0.5, 125, s), wing(2.6, 125.6, s), 0.14);
      out.box("grandCouleeDamLamp", wing(2.1, 125.36, s), wing(3.1, 125.7, s));
    }
  }

  // Six large penstocks curve over the rock shelf to the back of the turbine hall.
  const back = (s: number): number => 144 + (s - 56) * 0.14;
  out.block(rock, wing(18, 0, 56), along(126, 0, 0), [0, 21, 0], along(56, 0, 400), 0.84);
  for (let i = 0; i < 6; i++) {
    const s = 111 + 55 * i;
    const run = back(s);
    const pipe = [[28, 69], [48, 56], [68, 48], [run - 53, 45], [run - 37, 42], [run - 21, 35], [run + 3, 15]] as const;
    if (!full) {
      out.stick(pier, wing(28, 69, s), wing(run - 35, 42, s), 14);
      out.stick(pier, wing(run - 35, 42, s), wing(run, 18, s), 14);
      continue;
    }
    const rings: Vec3[][] = [];
    for (let j = 0; j < pipe.length; j++) {
      const [d, y] = pipe[j]!;
      const [a, b] = pipe[Math.max(0, j - 1)]!;
      const [c, e] = pipe[Math.min(j + 1, pipe.length - 1)]!;
      const angle = Math.atan2(e - b, c - a);
      const ring = (r: number, offset: number): Vec3[] => Array.from({ length: 24 }, (_, k) => {
        const t = k * Math.PI / 12;
        const h = r * Math.cos(t);
        return wing(d - h * Math.sin(angle) + offset * Math.cos(angle),
          y + h * Math.cos(angle) + offset * Math.sin(angle), s + r * Math.sin(t));
      });
      rings.push(ring(7.65, 0));
      if (j === 0 || j === pipe.length - 1) continue;
      out.skin(hall, [ring(7.56, -0.77), ring(8.05, -0.59), ring(8.05, 0.59), ring(7.56, 0.77)], { shade: () => 0.76 });
      out.block(pier, wing(d - 3, 18, s - 6), along(6, 0, 0), [0, y - 21, 0], along(0, 0, 12), 0.75);
    }
    out.skin(pier, rings, { shade: (_, k) => 0.78 + 0.2 * Math.cos(k * Math.PI / 12) });
    for (const offset of [-18, 18]) {
      const a = s + offset;
      for (let j = 0; j < 10; j++) {
        const d = 58 + (run - 69) * noise(31 * a + j);
        const tip = wing(d, 26 + 16 * noise(a + j), a);
        const base = [wing(d - 14, 21, a - 8), wing(d - 14, 21, a + 8), wing(d + 14, 21, a + 8), wing(d + 14, 21, a - 8)];
        for (let k = 0; k < 4; k++) out.tri(k === 1 ? ledge : rock, base[k]!, base[(k + 1) % 4]!, tip, 0.69 + noise(d + k) * 0.26);
      }
    }
  }

  const front = (s: number, y: number, offset = 0): Vec3 => wing(back(s) + 64 + offset, y, s);
  for (const [y, h, offset, material] of [[0, 3.4, 0, gate], [3.4, 15, 2, hall], [15, 42, 0, pier], [42, 43.2, 1, roof]] as const) {
    out.block(material, wing(back(56) - 1, y, 56), along(65 + offset, 0, 0), [0, h - y, 0], along(56, 0, 400), y === 3.4 ? 0.68 : 1);
  }
  if (!full) return;
  out.block(crest, front(56, 14, -1), along(4.5, 0, 0), [0, 1.4, 0], along(56, 0, 400));
  for (let i = 0; i < 20; i++) {
    const s = 56 + i * 20;
    const shade = 0.71 + 0.16 * noise(i);
    out.pane(hall, front(s, 16, 0.08), [0, 25.8, 0], along(2.8, 0, 20), shade);
    for (const t of [s, s + 20]) out.stick(crest, front(s + 10, 15.3, 0.48), front(t, 41.9, 0.48), 1.54, 1.69);
    out.pane(arch, front(s, 4, 2.04), [0, 9.96, 0], along(0.05, 0, 0.36), 0.74);
    out.block(roof, front(s + 1, 43.2, -60), along(56, 0, 0), [0, 0.52, 0], along(2.52, 0, 18));
    for (const offset of [-56, -5]) out.block(arch, front(s + 4, 43.72, offset), along(1.5, 0, 0), [0, 0.8, 0], along(0.77, 0, 5.5));
    for (let k = 0; k < 5; k++) {
      const a = s + k * 4;
      out.stick(rail, front(a, 15.4, 3.3), front(a, 16.5, 3.3), 0.12);
    }
  }
  out.stick(rail, front(56, 16.5, 3.3), front(456, 16.5, 3.3), 0.13);
  for (const s of [164, 320]) {
    out.block(gate, front(s - 10, 15.4, 0.23), along(2.8, 0, 20), [0, 15, 0], along(0.45, 0, 0));
    out.block(crest, front(s - 12, 30.4), along(3.36, 0, 24), [0, 1.8, 0], along(6, 0, 0));
    for (const side of sides) out.stick(crane, front(s + side * 5, 15.4, 3), front(s + side * 3.8, 29.2, 3), 0.8);
    out.stick(crane, front(s - 4.5, 29.2, 3), front(s + 4.5, 29.2, 3), 1.28);
  }
  out.pane(glass, wing(217, 17.5, 456.1), along(33, 0, 0), [0, 21, 0]);
  for (let i = 0; i < 12; i++) {
    const d = 217 + i * 3;
    out.rib(rail, wing(d, 17.5, 456.12), wing(d, 38.5, 456.12), 0.24, 0.22, along(0, 0, 1));
  }
}

function bridge(out: Builder, full: boolean): void {
  for (let i = 0; i <= 11; i++) {
    const x = i * pitch - edge;
    out.box(pier, [x - 2.25, 98, -60.5], [x + 2.25, 118.5, -46.5], 0.84, "-y +y");
    if (!full) continue;
    out.box(arch, [x - 2.36, 110.1, -60.6], [x + 2.36, 111, -46.3]);
    out.box(crest, [x - 2.48, 117.5, -60.65], [x + 2.48, 118.5, -47.1]);
    for (const s of sides) {
      out.rib(arch, [x + 1.68 * s, 111, -46.5], [x + 1.68 * s, 117.5, -46.5], 0.31, 0.23, [0, 0, 1]);
      out.stick(rail, [x + 1.72 * s, 111, -46.35], [x + 1.72 * s, 118.5, -50.9], 0.22);
    }
  }
  for (let i = -5; i <= 5; i++) {
    const x = pitch * i;
    const half = pitch / 2 - 2.25;
    const steps = full ? 18 : 3;
    for (const z of full ? [-51.2, -58.6] : [-51.2]) {
      const back = full ? z - 1.15 : -59.8;
      const spring = (j: number): Vec3 => {
        const u = 2 * j / steps - 1;
        return [x + u * half, 109.5 + 7.5 * (1 - u * u), z];
      };
      for (let j = 0; j < steps; j++) {
        const a = spring(j);
        const b = spring(j + 1);
        const c: Vec3 = [b[0], b[1], back];
        const d: Vec3 = [a[0], a[1], back];
        const h = full ? a[1] + 1.48 : 118.5;
        const k = full ? b[1] + 1.48 : 118.5;
        out.quad(arch, a, b, [b[0], k, z], [a[0], h, z]);
        out.quad(arch, c, d, [a[0], h, back], [b[0], k, back]);
        out.quad(arch, a, d, c, b, 0.63);
        if (!full) continue;
        out.quad(arch, [a[0], h, z], [b[0], k, z], [b[0], k, back], [a[0], h, back]);
        out.rib(rail, a, b, 0.15, 0.11, [0, 0, 1]);
        if (j > 0 && h < 118.1) out.block(arch, [a[0] - 0.13, h - 0.12, z - 0.93], [0.26, 0, 0], [0, 118.62 - h, 0], [0, 0, 0.8]);
      }
    }
    if (full) for (let j = -4; j <= 4; j++) {
      const u = x + j * half / 4.5;
      const y = 110.2 + 7.5 * (1 - (j / 4.5) ** 2);
      out.stick(arch, [u, y, -59], [u, y, -51.8], 0.39);
    }
  }
}

function roadway(out: Builder, full: boolean): void {
  out.box(crest, [-610, 118.5, -60], [555, 120, -51]);
  if (!full) return;
  out.pane(road, [-605, 120.03, -52.6], [1143, 0, 0], [0, 0, -5.8]);
  for (const z of [-59.6, -51.4]) {
    out.box(crest, [-605, 120, z - 0.4], [536, 120.36, z + 0.4]);
    for (let i = -189; i <= 167; i++) {
      out.block(rail, [i * 3.2 - 0.06, 120.35, z - 0.07], [0.12, 0, 0], [0, 1.02, 0], [0, 0, 0.14]);
    }
    for (const y of [120.82, 121.36]) out.stick(rail, [-605, y, z], [535, y, z], 0.13);
    out.stick(arch, [-605, 120.11, z < -55 ? -59 : -52], [528, 120.11, z < -55 ? -59 : -52], 0.24);
  }
  for (let i = -23; i <= 20; i++) {
    const x = i * 25.6;
    const z = i % 2 === 0 ? -59.6 : -51.4;
    const tip = z < -55 ? z + 1.48 : z - 1.48;
    out.tube(arch, [x, 120.3, z], [x, 125.1, z], 0.16);
    out.tube(arch, [x, 124.98, z], [x, 125.57, tip], 0.13);
    out.block("grandCouleeDamLamp", [x - 0.22, 125.32, tip - 0.42], [0.44, 0, 0], [0, 0.3, 0], [0, 0, 0.84]);
  }
}

function gantry(out: Builder, full: boolean, x: number): void {
  for (const z of [-59, -52]) {
    for (const s of sides) {
      out.stick(crane, [x + s * 5, 120.2, z], [x + s * 3, 139.1, z], 1.22, 1.48);
      if (!full) continue;
      out.block(arch, [x + s * 5 - 1.9, 120.15, z - 0.68], [3.8, 0, 0], [0, 0.86, 0], [0, 0, 1.36]);
      out.block(crane, [x + s * 5 - 1.55, 120.96, z - 0.73], [3.1, 0, 0], [0, 0.8, 0], [0, 0, 1.46]);
    }
    for (const y of full ? [124.5, 131.4, 138.8] : [131.4]) {
      const w = 5 - (y - 120) / 9.5;
      out.stick(crane, [x - w, y, z], [x + w, y, z], 1, 1.1);
      if (full) for (const s of sides) out.stick(crane, [x + s * (w - 1.6), y, z], [x + s * (w + 0.2), y - 1.9, z], 0.48);
    }
  }
  out.box(crane, [x - 3.86, 138.5, -60.2], [x + 3.86, height, -50.7]);
  if (!full) return;
  for (const s of sides) {
    out.stick(crane, [x + s * 3.8, 131.4, -59], [x + s * 3.8, 131.4, -52], 0.92);
    out.stick(gate, [x + s * 0.6, 129, -55.5], [x + s * 0.6, 137.5, -55.5], 0.09);
  }
  out.box(arch, [x - 1.8, 136.7, -57.5], [x + 1.8, 138.5, -53.5]);
  out.box(crane, [x - 0.88, 128.4, -56], [x + 0.88, 129.5, -55]);
  out.box(crane, [x + 1.7, 131.4, -54.5], [x + 4.33, 134.5, -51.1]);
  out.pane(glass, [x + 2, 132.6, -51.06], [2.05, 0, 0], [0, 1.56, 0]);
}

// Each of the original powerhouses has a continuous machine hall above the draft tubes.
function powerhouse(out: Builder, full: boolean, side: number): void {
  const left = side < 0 ? -478 : 260;
  const right = left + 218;
  out.box(gate, [left, 0, 4], [right, 6, 48], 0.68, "-y");
  out.box(hall, [left, 6, 4], [right, 16.6, 51.5], 0.58);
  out.box(hall, [left, 16.6, 4], [right, 34.5, 51], 0.81);
  out.box(roof, [left - 0.35, 34.5, 3.8], [right + 0.35, 35.2, 51.5]);
  for (let i = 0; i < 10; i++) {
    const x = left + 10.9 + 21.8 * i;
    out.pane(glass, [x - 2.94, 18.1, 51.07], [5.88, 0, 0], [0, 14.8, 0], 0.78);
    if (!full) continue;
    for (const s of sides) {
      const start = s < 0 ? x - 10.9 : x + 3.4;
      for (let j = 0; j < 3; j++) {
        out.pane(hall, [start + j * 2.5, 17, 51.02], [2.45, 0, 0], [0, 17.45, 0], 0.66 + noise(x + j * s) * 0.18);
      }
      out.block(hall, [x - 0.56 + s * 9.6, 35.2, 25], [1.12, 0, 0], [0, 0.38, 0], [0, 0, 1.36]);
    }
    for (let j = -1; j <= 1; j++) {
      const u = x + j * 1.86;
      for (let k = 0; k < 9; k++) {
        out.pane(glass, [u - 0.88, 18.32 + 1.6 * k, 51.12], [1.76, 0, 0], [0, 1.51, 0], 0.75 + 0.25 * noise(x + k * 9 + j));
      }
    }
    for (let j = 0; j <= 3; j++) {
      const u = x - 2.79 + j * 1.86;
      out.rib(rail, [u, 18.22, 51.1], [u, 32.8, 51.1], 0.14, 0.17, [0, 0, 1]);
    }
    for (let k = 0; k <= 9; k++) {
      const y = 18.27 + 1.6 * k;
      out.rib(rail, [x - 2.84, y, 51.1], [x + 2.84, y, 51.1], 0.095, 0.09, [0, 0, 1]);
    }
    for (const s of sides) {
      out.block(hall, [x + s * 3.18 - 0.23, 17, 50.97], [0.46, 0, 0], [0, 17.5, 0], [0, 0, 0.47]);
      out.block(arch, [x + s * 5 - 0.38, 35.2, 46], [0.76, 0, 0], [0, 0.43, 0], [0, 0, 1.14]);
    }
    out.block(crest, [x - 3.14, 17.84, 51], [6.28, 0, 0], [0, 0.29, 0], [0, 0, 0.55]);
    for (let j = -3; j <= 3; j++) {
      const u = x + j * 3.1;
      if (Math.abs(j) >= 2) out.pane(hall, [u, 17, 51.04], [0.09, 0, 0], [0, 17.5, 0], 0.54);
      out.pane(hall, [u, 7, 51.53], [0.11, 0, 0], [0, 9.5, 0], 0.49);
    }
    for (let j = 0; j < 6; j++) {
      const y = 18.2 + j * 2.97;
      for (const u of [x - 10.9, x + 3.4]) out.pane(hall, [u, y, 51.05], [7.5, 0, 0], [0, 0.07, 0], 0.68);
    }
    out.pane(hall, [x - 10.9, 35.23, 51], [0.11, 0, 0], [0, 0, -46]);
    for (let j = -1; j <= 1; j++) {
      const u = x + j * 2.8;
      out.stick(arch, [u, 35.2, 8], [u, 38.1, 8], 0.22);
      out.stick(rail, [u, 36.2, 8], [u, 38.1, 5.4], 0.15);
      out.tube(gate, [u, 38, 8], [u, 39.6, 8], 0.34);
    }
    out.stick(arch, [x - 3.8, 38.1, 8], [x + 3.8, 38.1, 8], 0.21);
  }
  if (!full) return;
  out.box(crest, [left - 0.2, 5.6, 47.9], [right + 0.2, 6.65, 54.5]);
  out.box(hall, [left - 0.15, 16.25, 50.8], [right + 0.15, 16.98, 52.2], 0.9);
  for (let i = 0; i < 37; i++) {
    const x = left + 1 + i * 6;
    out.block(hall, [x - 0.9, 0, 46.9], [1.8, 0, 0], [0, 5.7, 3.33], [0, 0, 3.66], 0.82);
    out.block(pier, [x - 0.76, 5.08, 48], [1.52, 0, 0], [0, 0.58, 0], [0, 0, 6.24]);
    out.stick(rail, [x, 6.65, 54.26], [x, 7.82, 54.26], 0.11);
  }
  for (const y of [7.22, 7.8]) out.stick(rail, [left, y, 54.26], [right, y, 54.26], 0.1);
  for (const x of [left + 6, left + 109, right - 6]) {
    out.pane(gate, [x - 1.68, 6.65, 51.6], [3.36, 0, 0], [0, 4.82, 0]);
    for (let j = 1; j < 12; j++) out.pane(rail, [x - 1.6, 6.66 + j * 0.39, 51.65], [3.2, 0, 0], [0, 0.055, 0]);
    out.box(crest, [x - 2.2, 11.53, 51.4], [x + 2.2, 11.87, 53]);
  }
  const hoist = side * 347;
  for (const s of sides) {
    out.stick(crane, [hoist + s * 2.5, 6.65, 53.2], [hoist + s * 1.8, 15.2, 53.2], 0.42);
    out.stick(crane, [hoist + s * 1.8, 15.2, 51.5], [hoist + s * 1.8, 15.2, 53.2], 0.48);
  }
  out.box(crane, [hoist - 2.35, 14.76, 52.67], [hoist + 2.35, 15.51, 53.73]);
  out.box(arch, [hoist - 1.45, 12, 52], [hoist + 1.45, 14.78, 53.4]);
  for (const s of sides) {
    const x = s < 0 ? left : right;
    for (let i = 0; i < 7; i++) {
      const z = 8 + 6 * i;
      out.pane(hall, [x + s * 0.04, 7, z], [0, 0, -s * 0.13], [0, 27.45, 0], 0.55);
    }
    out.pane(gate, [x + s * 0.05, 6.65, 47 + s * 1.4], [0, 0, -s * 2.8], [0, 3.42, 0]);
    out.box(hall, [x - 1.7, 0, 44], [x + 1.7, 6.65, 52.5]);
    for (let j = 0; j < 34; j++) {
      out.block(crest, [x + 1.44 * s - 1.2, 0, 33.8 + 0.3 * j], [2.4, 0, 0], [0, (j + 1) * 6.65 / 34, 0], [0, 0, 0.3]);
    }
    const u = x + 2.58 * s;
    out.stick(rail, [u, 1.17, 33.8], [u, 7.82, 44], 0.12);
    for (let j = 0; j <= 5; j++) {
      const y = 1.33 * j;
      out.stick(rail, [u, y, 33.8 + 2.04 * j], [u, y + 1.18, 33.8 + 2.04 * j], 0.12);
    }
  }
}

// Downstream distance, concrete, surface of the nappe, half width, and tone under the bridge.
const chute = [
  [-60, 102, 116, 20.55, 0.33], [-56, 103, 113.5, 20.55, 0.24],
  [-53, 103.1, 111.1, 20.55, 0.18], [-50, 102.6, 109.2, 20.55, 0.17],
  [-46.5, 101, 106, 20.55, 0.22], [-43, 98, 101.8, 21.5, 0.32],
  [-37, 91, 94, 22.35, 0.53], [-30, 82.5, 85.3, 22.68, 0.81],
  [-18, 68.1, 70.7, 22.79, 0.93], [-4, 51.3, 53.7, 22.8, 0.96],
  [8, 36.9, 39.2, 22.8, 0.97], [21, 21.3, 23.5, 22.8, 1],
  [30, 11, 13.3, 22.8, 1], [37, 5, 7.4, 22.8, 1],
  [44, 1.6, 3.8, 22.8, 1], [52, 0.2, 2, 22.8, 1], [62, 0, 0.1, 22.8, 1],
] as const;

function spillway(out: Builder, full: boolean): void {
  const section = full ? chute : [chute[0], chute[4], chute[6], chute[12], chute[14], chute[16]];
  out.quad(face, [edge, 0, -60], [-edge, 0, -60], [-edge, 102, -60], [edge, 102, -60]);
  for (let j = 1; j < section.length; j++) {
    const [z, y] = section[j - 1]!;
    const [d, h] = section[j]!;
    out.quad(face, [-edge, h, d], [edge, h, d], [edge, y, z], [-edge, y, z], 0.37);
    if (j < section.length - 1) {
      out.quad(face, [-edge, 0, z], [-edge, 0, d], [-edge, h, d], [-edge, y, z]);
      out.quad(face, [edge, 0, d], [edge, 0, z], [edge, y, z], [edge, h, d]);
    } else {
      out.tri(face, [-edge, 0, z], [-edge, 0, d], [-edge, y, z]);
      out.tri(face, [edge, 0, d], [edge, 0, z], [edge, y, z]);
    }
  }
  for (let bay = -5; bay <= 5; bay++) {
    const x = pitch * bay;
    const drum = [[-60, 115.9], [-56, 113.1], [-52, 110], [-49.4, 107], [-48.6, 102]] as const;
    if (full) {
      out.block(gate, [x - 20.55, 105.7, -49.2], [41.1, 0, 0], [0, 4.65, 0], [0, 0, 1.96], 0.72);
      out.stick(arch, [x - 20.55, 110.32, -47.23], [x + 20.55, 110.32, -47.23], 0.46);
      for (let n = -12; n <= 12; n++) {
        const u = x + n * 1.64;
        out.rib(arch, [u, 106.8, -47.25], [u, 110.3, -47.25], 0.21, 0.38, [0, 0, 1]);
      }
    }
    for (let j = 1; j < drum.length; j++) {
      const [z, y] = drum[j - 1]!;
      const [d, h] = drum[j]!;
      out.quad(gate, [x - 20.56, h, d], [x + 20.56, h, d], [x + 20.56, y, z], [x - 20.56, y, z]);
      if (full) for (let i = -10; i <= 10; i++) {
        out.rib(arch, [x + i * 2, h, d], [x + i * 2, y, z], 0.14, 0.17, [0, 0, 1]);
      }
    }
    const cols = full ? 32 : 1;
    const rows = section.map(([z, , y, w], j) => Array.from({ length: cols + 1 }, (_, k): Vec3 => {
      const u = 2 * k / cols - 1;
      const ripple = full && j > 0 && j < section.length - 1 ? 0.13 * Math.sin(k * 7 + bay + j * 0.61) : 0;
      const seam = full && j >= 4 && j < 10 ? Math.abs(u) ** 9 * (10 - j) * 0.28 : 0;
      return [x + u * w, y + ripple * (1 - u * u) + seam, z];
    }));
    const tone = (j: number, k: number): number => {
      const rim = k === 0 || k === cols;
      const shadow = rim && full && j < 9 ? 0.49 : 1;
      return section[j]![4] * shadow * (full ? 0.945 + 0.055 * noise(bay * 51 + k) : 1);
    };
    if (!full) out.skin(water, rows, { closed: false, flip: true, shade: tone });
    else {
      // Concrete shows through the sheet in two rows of narrow, grouped streaks.
      for (const [a, b] of [[0, 12], [13, 15], [16, 18], [19, 32]] as const) {
        out.skin(water, rows.map(row => row.slice(a, b + 1)), {
          closed: false, flip: true, shade: (j, k) => tone(j, a + k),
        });
      }
      for (const k of [12, 15, 18]) {
        for (let j = 0; j < rows.length - 1; j++) {
          if (j === 9 || j === 12 || j === 13) continue;
          const fade = j === 8 || j === 11 ? 0.7 : j === 10 || j === 14 ? 0.8 : 1;
          out.quad(water, rows[j]![k]!, rows[j + 1]![k]!, rows[j + 1]![k + 1]!, rows[j]![k + 1]!, tone(j, k) * fade);
        }
      }
    }
    if (!full) continue;
    for (let k = 0; k < 32; k++) {
      const seed = bay * 137 + k;
      const u = (k - 15.5) / 16.5;
      const start = 2 + Math.floor(noise(seed) * 9);
      const end = Math.min(16, start + 3 + Math.floor(10 * noise(seed + 49)));
      const ribbon: Vec3[][] = [];
      for (let j = start; j <= end; j++) {
        const [z, , y, w] = chute[j]!;
        const spread = Math.sin(Math.PI * (j - start) / (end - start));
        const half = 0.025 + spread * (0.1 + noise(seed + 17) * 0.64);
        const mid = x + w * u + 0.22 * Math.sin(j * 0.84 + seed);
        const h = y + (j === 16 ? 0 : 0.21 + spread * 0.21);
        ribbon.push([[mid - half, h, z], [mid + half, h, z]]);
      }
      out.skin(k % 13 === 0 ? wake : foam, ribbon, {
        closed: false, flip: true, shade: (j) => chute[start + j]![4] * (0.94 + 0.06 * noise(seed)),
      });
    }
  }
}

function tailwater(out: Builder, full: boolean): void {
  const steps = full ? 154 : 8;
  const bands: Vec3[][] = [[], [], [], [], []];
  for (let i = 0; i <= steps; i++) {
    const u = 2 * i / steps - 1;
    const swell = 1 - u * u;
    bands[0]!.push([edge * u, 0.1, 47]);
    bands[1]!.push([edge * u, 2.6 + 3.2 * noise(i), 54 + 5 * noise(i + 92)]);
    bands[2]!.push([256 * u, 0.36, 65 + swell * (8 + 20 * noise(i + 53))]);
    bands[3]!.push([268 * u, 0.21, 73 + swell * (28 + 34 * noise(i + 37))]);
    bands[4]!.push([266 * u - 28 * swell, 0.12, 92 + swell * (60 + 71 * noise(i + 63))]);
  }
  out.skin(foam, bands.slice(0, 3), { closed: false, flip: true, shade: (j, i) => 0.88 + 0.12 * noise(i + 11 * j) });
  out.skin(wake, bands.slice(2), { closed: false, flip: true, shade: (j, i) => 1 - j * 0.21 - noise(i) * 0.12 });
  if (!full) return;
  for (let i = 0; i < 136; i++) {
    const x = (i / 135 - 0.5) * 494;
    const z = 55 + 13 * noise(i + 646);
    const r = 3 + noise(i + 407) * 6;
    const h = 2.4 + noise(i + 348) * 4.3;
    const rows = [0, 0.55, 0.87, 0.99].map((t, j) =>
      Array.from({ length: 10 }, (_, k): Vec3 => {
        const a = k * Math.PI / 5;
        const w = r * (0.84 + 0.32 * noise(59 * i + j * 10 + k)) * Math.sqrt(1 - t * t);
        return [x + w * Math.sin(a), t * h, z + 0.78 * w * Math.cos(a)];
      }));
    out.skin(foam, rows, { shade: (j, k) => 0.78 + 0.05 * j + 0.07 * noise(k + i) });
    for (let k = 0; k < 10; k++) out.tri(foam, rows[3]![k]!, rows[3]![(k + 1) % 10]!, [x, h, z]);
  }
  for (let i = 0; i < 1600; i++) {
    const u = 2 * noise(3 * i) - 1;
    const t = noise(3 * i + 1);
    const x = u * (258 + 49 * t) - 116 * t;
    const z = 68 + t * (85 + 186 * (1 - u * u));
    if (x > 158 && z > 175) continue;
    const w = 1.3 + 8 * noise(i + 713);
    const d = 0.42 + 2.8 * (1 - t);
    const y = 0.13 + 0.29 * (1 - t) + 0.04 * noise(i + 19);
    const m: MaterialName = t < 0.42 && noise(i + 73) > t ? foam : wake;
    out.quad(m, [x - w, y, z], [x - 0.2 * w, y, z + d], [x + w, y, z + d * u], [x + 0.1 * w, y, z - d * 0.5], 1 - 0.42 * t);
  }
  for (let i = 0; i < 116; i++) {
    const fromPlant = i < 41;
    const x = fromPlant ? -461 - 122 * noise(i) : -330 + 453 * noise(i);
    const z = fromPlant ? 127 + 275 * noise(i + 90) : 103 + 182 * noise(i + 21);
    const length = 57 + 173 * noise(i + 70);
    const drift = fromPlant ? 1.4 : -0.34 + 0.19 * Math.sin(i);
    let previous: Vec3[] = [];
    for (let j = 0; j <= 22; j++) {
      const t = j / 22;
      const seed = 112 * i + j;
      const d = z + t * length * (fromPlant ? 0.36 : 1);
      const u = x + drift * length * t + 11 * Math.sin(5 * t + i) + 2 * noise(seed);
      const w = (0.4 + 4.4 * noise(seed + 3)) * (1 - t * 0.85);
      const h = 0.17 + 0.12 * noise(seed + 7);
      const next: Vec3[] = [[u - w, h, d + w * drift], [u + w, h, d - w * drift]];
      if (j && noise(seed + 24) > t * 0.62) {
        out.quad(noise(seed) > 0.73 ? foam : wake, previous[0]!, next[0]!, next[1]!, previous[1]!, 0.91 - 0.52 * t);
      }
      previous = next;
    }
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  valley(out, full);
  thirdPowerhouse(out, full);
  for (const side of sides) {
    shoulder(out, full, side);
    powerhouse(out, full, side);
    gantry(out, full, side < 0 ? -491 : 421);
  }
  spillway(out, full);
  bridge(out, full);
  roadway(out, full);
  tailwater(out, full);
  return out.done();
}

export const grandCouleeDam: Landmark = {
  id: "grand-coulee-dam",
  name: { en: "Grand Coulee Dam", ja: "グランドクーリーダム" },
  place: { en: "Washington, United States", ja: "アメリカ・ワシントン州" },
  year: 1942,
  status: "real",
  height,
  heights: { architectural: 167.6 },
  heightSource: {
    en: "English Wikipedia gives 167.6 m from the foundation. The height above the river is estimated from photographs.",
    ja: "ウィキペディア英語版によると、基礎からの高さは167.6mです。川の水面からの高さは写真から推定しました。",
  },
  at: { lon: -118.9785, lat: 47.9572 },
  turn: 337,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Ken Lund (CC BY-SA 2.0), Chris Light (CC BY-SA 4.0), U.S. Bureau of Reclamation (Public domain), Steven Pavlov (CC BY-SA 3.0), Miranda.Kopetzky (CC BY-SA 4.0), Farwestern Photo by Gregg M. Erickson (CC BY 3.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのKen Lund（CC BY-SA 2.0）、Chris Light（CC BY-SA 4.0）、U.S. Bureau of Reclamation（パブリックドメイン）、Steven Pavlov（CC BY-SA 3.0）、Miranda.Kopetzky（CC BY-SA 4.0）、Farwestern Photo by Gregg M. Erickson（CC BY 3.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "We traced the eleven arches, the spillway and the two powerhouses from downstream and aerial photographs, and estimated the height above the river.",
      ja: "下流からの写真と空からの写真を見て、11のアーチと放水路、両側の発電所の形をなぞり、川の水面からの高さを推定しました。",
    },
  },
  tags: ["dam", "hydropower", "washington", "usa"],
  setting: { surroundings: "rock", light: "flood", lamp: "#ffbf73" },
  build,
};
