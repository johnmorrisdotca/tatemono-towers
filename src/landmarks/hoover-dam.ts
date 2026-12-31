import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

const face = "hooverDamFace";
const crest = "hooverDamCrest";
const pier = "hooverDamPier";
const stone = "hooverDamStone";
const roof = "hooverDamRoof";
const screen = "hooverDamScreen";
const steel = "hooverDamSteel";
const frame = "hooverDamFrame";
const glass = "hooverDamGlass";
const door = "hooverDamDoor";
const bronze = "hooverDamBronze";
const lamp = "hooverDamLamp";
const sides = [-1, 1] as const;
const radius = 210;
const half = 379 / 2;
const centre = 116.5;
const road = 180;
const water = 171;
const height = 197;
const wingSlope = 0.103;

function noise(x: number): number {
  const n = Math.sin(x * 13.137 + 9.71) * 43758.5453;
  return n - Math.floor(n);
}

function arc(s: number, y: number, offset: number): Vec3 {
  const angle = s / radius;
  return [(radius - offset) * Math.sin(angle), y, centre - (radius - offset) * Math.cos(angle)];
}

// Black Canyon from the head of the inlet to the road across the dam.
const inlet = [
  [0, -211, 0, -306, 0, -312, 171.7, 0, -363],
  [43, -196, 52, -317, 56, -321, 172.6, 73, -373],
  [73, -175, 97, -289, 104, -294, 173.3, 148, -351],
  [88, -151, 127, -249, 134, -253, 172.8, 186, -297],
  [81, -121, 148, -215, 160, -224, 174, 211, -254],
  [64, -89, 144, -157, 178, -168, 181, 236, -186],
  [44, -61, 159, -102, 194, -106, 190, 249, -122],
  [37, -38, 164, -47, 197, -52, 186, 252, -57],
] as const;

// River bank, road bench and skyline on the Nevada and Arizona sides.
const canyon = [
  // z, left foot, right foot, left road and level, right road and level, ridge levels
  [-13.7, 41, 43, 165, 180, 165, 180, 185, 183],
  [9, 49, 51, 182, 180, 184, 180, 192, 184],
  [31, 56, 57, 193, 179, 200, 179, 194, 186],
  [54, 58, 59, 195, 177, 218, 178, 187, 192],
  [77, 59, 58, 190, 175, 225, 176, 181, 189],
  [101, 62, 62, 184, 173, 219, 174, 192, 182],
  [128, 64, 65, 180, 171, 203, 171, 186, 174],
  [154, 66, 69, 181, 169, 194, 168, 181, 170],
  [183, 72, 68, 187, 167, 193, 165, 184, 179],
  [212, 72, 73, 196, 165, 203, 162, 177, 172],
  [237, 73, 76, 210, 163, 220, 159, 170, 165],
  [251, 61, 65, 202, 155, 169, 129, 150, 137],
  [268, 51, 54, 156, 123, 155, 117, 131, 123],
  [291, 50, 55, 148, 116, 141, 93, 109, 115],
  [311, 53, 55, 153, 92, 155, 99, 104, 93],
  [333, 59, 50, 135, 75, 130, 67, 82, 72],
  [352, 62, 54, 123, 44, 118, 49, 51, 47],
  [367, 58, 54, 106, 0, 109, 0, 0, 0],
] as const;

function valley(out: Builder, segments: number): void {
  function middle(a: Vec3, b: Vec3): Vec3 {
    const x = (a[0] + b[0]) / 2;
    const y = (a[1] + b[1]) / 2;
    const z = (a[2] + b[2]) / 2;
    const span = Math.min(48, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]));
    const key = x * 5 + y * 3.7 + z;
    const rough = span * (a[1] === water && b[1] === water ? 0
      : y > 165 && z < -12 ? 0.012 : y > 150 ? 0.048 : 0.137);
    return [
      x + (x === 0 ? 0 : rough * (noise(key) - 0.5)),
      y === 0 ? 0 : Math.max(0.1, Math.min(196, y + rough * (noise(key + 5) - 0.5))),
      z + (z === 367 ? 0 : rough * (noise(key + 2) - 0.5)),
    ];
  }

  function crag(a: Vec3, b: Vec3, c: Vec3, depth: number, tone: number): void {
    const key = a[2] + b[0] + c[1];
    if (depth) {
      const ab = middle(a, b);
      const bc = middle(b, c);
      const ca = middle(c, a);
      crag(a, ab, ca, depth - 1, tone + 0.1 * (noise(key) - 0.5));
      crag(ab, b, bc, depth - 1, tone + 0.12 * (noise(key + 1) - 0.5));
      crag(ca, bc, c, depth - 1, tone + 0.09 * (noise(key + 2) - 0.5));
      crag(ab, bc, ca, depth - 1, tone - 0.025);
      return;
    }
    const y = (a[1] + b[1] + c[1]) / 3;
    const z = (a[2] + b[2] + c[2]) / 3;
    const rise = Math.max(a[1], b[1], c[1]) - Math.min(a[1], b[1], c[1]);
    const run = Math.max(Math.hypot(a[0] - b[0], a[2] - b[2]), Math.hypot(a[0] - c[0], a[2] - c[2]));
    const layer = Math.sin(0.26 * y + 0.047 * z + 0.063 * a[0] + 0.58 * Math.sin(z * 0.11));
    const ledge = rise < 0.42 * run || layer > 0.91;
    const dark = tone < 0.71 || rise > 2.5 * run || layer < -0.78;
    const salt = z < -28 && y >= water - 0.1 && y < 174.7 && rise < 5;
    const m = salt ? "hooverDamLime" : dark ? "hooverDamBasalt" : ledge ? "hooverDamLedge" : "hooverDamRock";
    out.tri(m, a, b, c, Math.min(1, tone + 0.08 * noise(key) + layer * 0.056));
  }

  const lake: Vec3 = [0, water, -247];
  for (const side of sides) {
    const left = side < 0;
    const rows: Vec3[][] = [];
    let shore: Vec3 = [0, water, -306];
    for (const [x, z, u, v, r, t, h, end, back] of inlet) {
      const bank: Vec3 = [side * u, water, v];
      if (u) {
        if (left) out.tri("hooverDamLake", lake, shore, bank);
        else out.tri("hooverDamLake", lake, bank, shore);
      }
      shore = bank;
      const top = h + (left && u > 125 ? (u - 124) * 0.13 : 0);
      const row: Vec3[] = [[side * x, 0, z], [side * (x + (u - x) * 0.29), 109, z + (v - z) * 0.56], bank];
      for (const f of [0.25, 0.55, 1]) {
        row.push([side * (u + (r - u) * f), water + (top - water) * f, v + (t - v) * f]);
      }
      for (const [f, g] of [[0.19, 0.89], [0.33, 0.64], [0.52, 0.57], [0.7, 0.24], [1, 0]] as const) {
        row.push([side * (r + (end - r) * f), top * g, t + (back - t) * f]);
      }
      rows.push(row);
    }
    const abutment = arc(side * half, water, -7);
    if (left) out.tri("hooverDamLake", lake, shore, abutment);
    else out.tri("hooverDamLake", lake, abutment, shore);
    const upper = (i: number, d: number, lift: number): Vec3 => {
      const [z, , , x, y] = canyon[i]!;
      const t = (10 - i) / 7;
      return [-x - 19 - 12 * Math.sin(2.6 * t) - d, y + 8 * t + lift, z];
    };
    const roadEdge = (i: number, offset: number, lift: number): Vec3 => {
      if (!i) return arc(side * half, road + lift, -offset);
      const [z, , , lx, ly, rx, ry] = canyon[i]!;
      return [side * ((left ? lx : rx) + offset), (left ? ly : ry) + lift, z];
    };
    for (let i = 0; i < canyon.length; i++) {
      const [z, l, r, lx, ly, rx, ry, lh, rh] = canyon[i]!;
      const x = left ? l : r;
      const u = left ? lx : rx;
      const y = left ? ly : ry;
      const h = left ? lh : rh;
      const key = i + side * 37;
      const fault = 0.12 * (noise(key) - 0.5);
      const shoulder = i < 11 ? y - 2.1 : y;
      const rock = (f: number, g: number): Vec3 => [
        side * (x + (u - 11 - x) * f), shoulder * g, z + (y ? 9 * Math.sin(i * 1.7 + side) * f : 0),
      ];
      const shelf = (d: number): Vec3 => i < 11 ? roadEdge(i, d, -2.1) : [side * (u + d), shoulder, z];
      const edge = u + 54 + 13 * noise(key + 5);
      const outlet = i >= 12 && i <= 14;
      const bend = left && i >= 3 && i <= 10;
      rows.push([
        rock(0, 0), outlet ? [side * 68, 21, z] : rock(0.061 + fault * 0.55, 0.28),
        outlet ? [side * 79, 52, z] : rock(0.19 + fault, 0.56 + fault),
        rock(0.32 + fault, 0.73), rock(0.61 + 2 * fault, 0.91 + fault), shelf(-11), shelf(11),
        bend ? upper(i, -7, -1.6) : [side * (u + 22), h, z],
        bend ? upper(i, 7, -1.6) : [side * (u + 32), left && i === 11 ? 145 : h * 0.72, z],
        [side * (edge - 14), h * 0.35, z], [side * edge, 0, z],
      ]);
      if (!i || i > 10) continue;
      const p = (d: number, lift: number) => roadEdge(left ? i : i - 1, d, lift);
      const q = (d: number, lift: number) => roadEdge(left ? i - 1 : i, d, lift);
      const deck = (m: MaterialName, a: number, y0: number, b: number, y1: number) =>
        out.quad(m, p(a, y0), q(a, y0), q(b, y1), p(b, y1));
      deck(pier, -7, -4, -7, 0);
      deck(pier, 7, 0, 7, -4);
      deck(crest, -7, 0, -4.6, 0);
      deck("hooverDamRoad", -4.6, 0, 4.6, 0);
      deck(crest, 4.6, 0, 7, 0);
      for (const k of sides) {
        const d = k * 6.8;
        out.stick("hooverDamStripe", p(0.18 * k, 0.04), q(0.18 * k, 0.04), 0.13, 0.05);
        out.stick(roof, p(4.32 * k, 0.04), q(4.32 * k, 0.04), 0.13, 0.05);
        out.stick(crest, p(d, 0.39), q(d, 0.39), 0.59, 0.89);
        out.stick(steel, p(d, 1.03), q(d, 1.03), 0.15);
        for (let j = 0; j < 6; j++) {
          const a = p(d, 0);
          const b = q(d, 0);
          const x = a[0] + (b[0] - a[0]) * j / 6;
          const y = a[1] + (b[1] - a[1]) * j / 6;
          const z = a[2] + (b[2] - a[2]) * j / 6;
          out.stick(steel, [x, y + 0.79, z], [x, y + 1.1, z], 0.16);
        }
      }
      if (bend && i > 3) {
        const a = (d: number, lift = 0) => upper(i - 1, d, lift);
        const b = (d: number, lift = 0) => upper(i, d, lift);
        out.quad("hooverDamRoad", b(-6), a(-6), a(6), b(6));
        out.quad(pier, b(-6, -3), a(-6, -3), a(-6), b(-6));
        out.quad(pier, b(6), a(6), a(6, -3), b(6, -3));
        out.stick("hooverDamStripe", a(0, 0.035), b(0, 0.035), 0.27, 0.05);
        for (const k of sides) {
          out.stick(crest, a(k * 5.7, 0.35), b(k * 5.7, 0.35), 0.58, 0.8);
          out.stick(roof, a(k * 4.8, 0.04), b(k * 4.8, 0.04), 0.13, 0.06);
        }
      }
      if (i === 10 && !left) out.quad(pier, roadEdge(i, -7 * side, -4), roadEdge(i, 7 * side, -4),
        roadEdge(i, 7 * side, 0), roadEdge(i, -7 * side, 0));
    }
    for (let i = 1; i < rows.length; i++) {
      const a = rows[i - 1]!;
      const b = rows[i]!;
      const mid = a.map((v, j) => middle(v, b[j]!));
      for (let j = 1; j < a.length; j++) {
        const tone = (left && j < 5 ? 0.62 : 0.73) + 0.14 * noise(i * side + j * 3.4) + 0.012 * j;
        const strip = (p: Vec3[], q: Vec3[]) => {
          crag(p[j - 1]!, q[j - 1]!, q[j]!, 2, tone);
          crag(p[j - 1]!, q[j]!, p[j]!, 2, tone + 0.035);
        };
        const p = left ? b : a;
        const q = left ? a : b;
        strip(p, mid);
        strip(mid, q);
      }
      const first = a[0]!;
      const last = b[0]!;
      const midA: Vec3 = [0, 0, first[2]];
      const midB: Vec3 = [0, 0, last[2]];
      if (i === 1) {
        if (side > 0) out.tri("hooverDamRock", midA, midB, last, 0.55);
        else out.tri("hooverDamRock", midB, midA, last, 0.55);
      } else if (side > 0) out.quad("hooverDamRock", midA, midB, last, first, 0.55);
      else out.quad("hooverDamRock", midB, midA, first, last, 0.55);
    }
  }

  for (let i = 0; i < segments; i++) {
    const a = arc(half * (2 * i / segments - 1), water, -7);
    const b = arc(half * (2 * (i + 1) / segments - 1), water, -7);
    out.tri("hooverDamLake", lake, a, b);
  }
  for (let i = 2; i < canyon.length; i++) {
    const [a, l, r] = canyon[i - 1]!;
    const [b, u, v] = canyon[i]!;
    out.quad("hooverDamRiver", [-u - 1, 0.06, b], [v + 1, 0.06, b], [r + 1, 0.06, a], [-l - 1, 0.06, a]);
  }
}

// At the crown the face is nearly vertical. The batter increases towards the toe.
function downstream(s: number, y: number): Vec3 {
  const a = s / radius;
  const d = road - y;
  const w = 0.595 + 0.405 * (y / road) ** 2.25;
  const batter = 0.89 * (d - 28 * (1 - Math.exp(-d / 28)));
  return [203 * w * Math.sin(a), y, -86.5 + batter + 203 * w * (1 - Math.cos(a))];
}

function wall(out: Builder, segments: number): void {
  const cols = [0, 0.017, 0.14, 0.51, 0.89, 0.983];
  const courses = 118;
  const rows = Array.from({ length: courses + 1 }, (_, j) =>
    Array.from({ length: segments + 1 }, (_, i) => {
      const u = Math.floor(i / cols.length) + cols[i % cols.length]!;
      return downstream(half * (2 * u * cols.length / segments - 1), road * j / courses);
    }));
  out.skin(face, rows, {
    closed: false,
    shade: (j, i) => {
      const bay = Math.floor(i / cols.length);
      const joint = i % cols.length === 0;
      const age = 1 - j / courses;
      const seam = joint ? 0.22 + 0.22 * noise(bay) : 0;
      const runoff = Math.max(0, 1 - age / (0.06 + 0.46 * noise(i + 37)));
      const stain = runoff * noise(i + 17) ** 3 * 0.36 + age ** 3 * noise(i + 8) ** 2 * 0.21;
      const patch = noise(bay * 31 + Math.floor(j / 4)) > 0.93 ? 0.107 : 0;
      const lift = 0.042 * noise(j + bay * 77) - (j % 4 === 0 ? 0.045 : 0);
      return Math.min(1, 0.887 + 0.068 * noise(bay) + lift
        - 0.135 * age - seam - stain + patch - 0.052 * noise(j * 11));
    },
  });
  const levels = [0, water, 171.6, 173.1, 175, 176.6, 178.5, road];
  for (let i = 0; i < segments; i++) {
    const s = half * (2 * i / segments - 1);
    const t = half * (2 * (i + 1) / segments - 1);
    for (let j = 1; j < levels.length; j++) {
      const y = levels[j - 1]!;
      const h = levels[j]!;
      const shade = i % 6 === 0 ? 0.79 : 0.91 + 0.08 * noise(i + 43 * j);
      out.quad(pier, arc(t, y, -7), arc(s, y, -7), arc(s, h, -7), arc(t, h, -7), shade);
    }
  }
  for (const side of sides) {
    const s = side * half;
    for (let j = 0; j < courses; j++) {
      const y = road * j / courses;
      const h = road * (j + 1) / courses;
      const a = downstream(s, y);
      const b = downstream(s, h);
      const c = arc(s, h, -7);
      const d = arc(s, y, -7);
      if (side > 0) out.quad(pier, a, d, c, b);
      else out.quad(pier, d, a, b, c);
    }
  }
}

function roadway(out: Builder, segments: number): void {
  for (let i = 0; i < segments; i++) {
    const a = half * (2 * i / segments - 1);
    const b = half * (2 * (i + 1) / segments - 1);
    const band = (m: MaterialName, z: number, y: number, v: number, h: number, shade = 1) =>
      out.quad(m, arc(a, y, z), arc(b, y, z), arc(b, h, v), arc(a, h, v), shade);
    band("hooverDamRoad", 4.53, road, -4.53, road);
    for (const k of sides) {
      const strip = (m: MaterialName, z: number, y: number, v: number, h: number, shade = 1) => {
        if (k > 0) band(m, z, y, v, h, shade);
        else band(m, -v, h, -z, y, shade);
      };
      strip("hooverDamStripe", 0.18, 180.014, 0.06, 180.014);
      strip(roof, 4.15, 180.014, 4, 180.014);
      strip(crest, 4.53, 180.22, 4.53, 180, 0.74);
      strip(crest, 6.57, 180.22, 4.53, 180.22, i % 4 ? 0.95 : 0.9);
      strip(frame, 7.04, 178.42, 7.04, 178.74);
      strip(crest, 7.04, 178.74, 7.32, 178.94, 0.66);
      strip(crest, 7.32, 178.94, 7.32, 180.86);
      strip(crest, 7.32, 180.86, 6.57, 180.86);
      strip(crest, 6.57, 180.86, 6.57, 180.22, 0.8);
      for (const h of [181.05, 181.39]) out.beam(frame, arc(a, h, k * 6.88), arc(b, h, k * 6.88), 0.095);
      out.stick(frame, arc(a, 180.85, k * 6.88), arc(a, 181.44, k * 6.88), 0.12);
      if (i % 3 !== 1) continue;
      const p = (y: number) => arc(a, y, k * 6.2);
      out.stick(bronze, p(180.2), p(181.4), 0.45);
      out.stick(frame, p(181.4), p(182.52), 0.18);
      out.stick(bronze, p(182.51), p(182.67), 0.63);
      out.stick(lamp, p(182.66), p(183.36), 0.47);
      out.stick(bronze, p(183.35), p(183.48), 0.58);
    }
  }
}

function nevada(out: Builder): void {
  const n = 20;
  const bend = (i: number, r: number, y: number): Vec3 => {
    const a = i * Math.PI / n;
    return [-219.5 + r * Math.cos(a), y, 237 + r * Math.sin(a)];
  };
  for (let i = 0; i < n; i++) {
    out.quad("hooverDamRoad", bend(i, 15.5, 163), bend(i, 3.5, 163),
      bend(i + 1, 3.5, 163), bend(i + 1, 15.5, 163));
    out.quad(pier, bend(i + 1, 15.5, 103), bend(i, 15.5, 103), bend(i, 15.5, 163), bend(i + 1, 15.5, 163));
    out.quad(pier, bend(i, 3.5, 108), bend(i + 1, 3.5, 108), bend(i + 1, 3.5, 163), bend(i, 3.5, 163));
    out.beam("hooverDamStripe", bend(i, 9.5, 163.04), bend(i + 1, 9.5, 163.04), 0.26, 0.05);
    for (const r of [3.7, 15.2]) out.beam(crest, bend(i, r, 163.42), bend(i + 1, r, 163.42), 0.55, 0.89);
  }
  const drum = (m: MaterialName, r: number, y: number, h: number) =>
    out.prism(m, Array.from({ length: n }, (_, i): [number, number] => {
      const a = 2 * Math.PI * i / n;
      return [-158 + r * Math.sin(a), 3 + r * Math.cos(a)];
    }), y, h);
  drum(pier, 13, 119, 180.3);
  drum(glass, 6.7, 180.3, 189);
  out.turned(bronze, [[7.7, 189], [1.1, 192.8]], -158, 3, n);
  drum(crest, 1.1, 192.7, 194.1);
  drum(crest, 13.36, 179.8, 180.57);
  drum(bronze, 7.26, 183.6, 184.37);
  drum(steel, 7.64, 188.62, 189.06);
  for (let i = 0; i < n; i++) {
    const a = 2 * Math.PI * i / n;
    const x = -158 + 6.7 * Math.sin(a);
    const z = 3 + 6.7 * Math.cos(a);
    out.stick(bronze, [x, 180.5, z], [x, 189, z], 0.36);
  }
  out.box(screen, [-225, 143, 38], [-213, 183, 75]);
  for (let i = 0; i < 4; i++) {
    const y = 177 + 4.3 * i;
    out.box(screen, [-230, y, 36], [-205, y + 0.81, 77]);
    out.box(bronze, [-230, y + 0.8, 36], [-205, y + 1.43, 77]);
    if (i === 3) continue;
    for (let j = 0; j < 7; j++) {
      const z = 38 + 6 * j;
      out.stick(stone, [-207, y, z], [-207, y + 4.3, z], 0.68);
    }
  }
}

function kiosks(out: Builder, full: boolean): void {
  for (const s of [-129, -48, 48, 129]) {
    const angle = s / radius;
    const dx = Math.cos(angle);
    const dz = Math.sin(angle);
    const [x, , z] = arc(s, 0, 7);
    const p = (u: number, y: number, v: number): Vec3 => [x + dx * u - dz * v, y, z + dz * u + dx * v];
    const course = (m: MaterialName, u: number, w: number, y: number, h: number, a: number, b: number) =>
      out.block(m, p(u - w / 2, y, a), [dx * w, 0, dz * w], [0, h - y, 0], [-dz * (b - a), 0, dx * (b - a)]);
    if (!full) {
      course(crest, 0, 6.6, road, 189, -4, 2);
      continue;
    }
    course(pier, 0, 6.6, 148, 187.6, -2.3, 3.9);
    course(crest, 0, 5.3, 187.6, 189, -1.8, 3.5);
    course(roof, 0, 4.9, 189, 189.36, -1.55, 3.28);
    course(door, 0, 2.2, 180.18, 183.45, -2.36, -2.29);
    course(steel, 0, 0.09, 180.18, 183.45, -2.4, -2.32);
    course(bronze, 0, 3.1, 183.44, 183.72, -2.68, -2.29);
    for (const k of sides) {
      course(crest, k * 2.98, 0.86, 148, 188.31, -2.43, 4.31);
      course(crest, k * 1.98, 0.51, 149, 188.69, 3.8, 4.12);
      course(crest, k * 1.98, 0.51, 180, 188.55, -2.47, -2.17);
      course(glass, k * 0.84, 0.62, 181.16, 186.51, 3.88, 3.97);
      course(bronze, k * 0.84, 0.7, 184.45, 184.6, 3.96, 4.05);
      course(glass, k * 3.32, 0.08, 181.53, 186.71, -0.11, 1.44);
      course(lamp, k * 1.32, 0.42, 189.32, 189.88, 0.72, 1.14);
    }
    course(bronze, 0, 0.19, 164, 187.28, 3.85, 4.06);
    for (let j = -4; j <= 4; j++) course(frame, j * 0.31, 0.15, 184.28, 186.46, -2.37, -2.29);
  }
}

// Each pair of gatehouses shares a straight service bridge with the road.
function intake(out: Builder, x: number, z: number): void {
  const n = 16;
  const step = 2 * Math.PI / n;
  const at = (i: number, r: number, y: number): Vec3 => [x + r * Math.sin(i * step), y, z + r * Math.cos(i * step)];
  const ring = (m: MaterialName, r: number, y: number, h: number) =>
    out.prism(m, Array.from({ length: n }, (_, i): [number, number] => {
      const p = at(i, r, y);
      return [p[0], p[2]];
    }), y, h);
  ring(screen, 10.65, 0, 178.5);
  out.turned(crest, [[12.16, 180.29], [11.68, 180.52], [8.56, 180.52]], x, z, n);
  ring(crest, 12.16, 178.42, 180.3);
  ring(pier, 8.57, 180.3, 193.15);
  ring(lamp, 1.08, 194.87, 196.78);
  for (let i = 0; i < n; i++) {
    const a = i * step;
    const b = a + step / 2;
    const dx = Math.cos(b);
    const dz = -Math.sin(b);
    const panel = (m: MaterialName, u: number, w: number, y: number, h: number, r: number, shade = 1) =>
      out.pane(m, [x + r * Math.sin(b) + (u - w / 2) * dx, y, z + r * Math.cos(b) + (u - w / 2) * dz],
        [w * dx, 0, w * dz], [0, h, 0], shade);
    out.quad(bronze, at(i, 8.75, 193.15), at(i + 1, 8.75, 193.15),
      at(i + 1, 1, 195.05), at(i, 1, 195.05));
    const normal: Vec3 = [Math.sin(a), 0, Math.cos(a)];
    out.rib(crest, at(i, 10.25, 0), at(i, 10.25, 174.87), 1.63, 1.77, normal);
    out.rib(crest, at(i, 10.25, 174.87), at(i, 10.54, 178.62), 1.63, 1.77, normal);
    out.rib(crest, at(i, 8.15, 180.27), at(i, 8.15, 192.67), 0.94, 0.61, normal);
    for (let j = -5; j <= 5; j++) panel(frame, j * 0.26, 0.066, 170.98, 4.27, 10.48);
    for (const h of [171.22, 171.8, 172.4, 173, 173.6, 174.2, 174.8]) panel(steel, 0, 2.78, h, 0.09, 10.51, 0.8);
    panel(door, 0, 3.12, 175.07, 3.34, 10.55);
    panel(screen, 0, 2.82, 175.42, 1.34, 10.58);
    panel(lamp, 0, 2.48, 178.13, 0.15, 10.61);
    for (const k of sides) {
      out.beam(pier, at(i + 0.275 * k, 11.92, 175.2), at(i, 11.99, 177.93), 0.48, 0.43);
    }
    out.stick(pier, at(i, 11.44, 175.02), at(i + 1, 11.44, 175.02), 1.55, 0.86);
    out.stick(pier, at(i, 11.44, 177.21), at(i + 1, 11.44, 177.21), 1.55, 0.43);
    out.stick(frame, at(i, 12.12, 178.76), at(i + 1, 12.12, 178.76), 0.16, 0.16);
    out.stick(crest, at(i, 11.93, 180.69), at(i + 1, 11.93, 180.69), 0.49, 0.85);
    panel(frame, 0, 1.99, 180.64, 7.35, 8.43);
    panel(crest, 0, 2.17, 187.99, 0.23, 8.47);
    panel(glass, 0, 1.8, 180.92, 6.87, 8.46, 0.94);
    for (let j = 1; j <= 9; j++) panel(steel, 0, 1.63, 180.84 + j * 0.66, 0.075, 8.5);
    panel(glass, 0, 0.81, 189.1, 2.11, 8.44);
    panel(lamp, 0, 0.56, 190.87, 0.21, 8.48);
    out.stick(roof, at(i, 8.55, 192.91), at(i + 1, 8.55, 192.91), 0.56, 0.46);
    out.beam(steel, at(i, 8.72, 193.17), at(i, 1, 195.08), 0.077);
    out.stick(frame, at(i, 1.08, 195), at(i, 1.08, 196.96), 0.086);
  }
  ring(bronze, 1.28, 194.93, 195.32);
  ring(steel, 1.22, 196.78, height);
}

function upstream(out: Builder, full: boolean): void {
  for (const side of sides) {
    const x = 101 * side;
    const end = centre - Math.sqrt(217 ** 2 - x ** 2) + 4;
    for (const z of [-123, -192]) {
      if (full) intake(out, x, z);
      else {
        const plan = Array.from({ length: 6 }, (_, i): [number, number] => {
          const a = (i - 0.5) * Math.PI / 3;
          return [x + 9 * Math.sin(a), z + 9 * Math.cos(a)];
        });
        out.prism(pier, plan, water, 193.15, { flare: 1.3, top: false });
        for (const [i, [u, v]] of plan.entries()) {
          const [r, t] = plan[(i + 1) % plan.length]!;
          out.tri(bronze, [u, 193.15, v], [r, 193.15, t], [x, height, z]);
        }
      }
    }
    for (const [a, b] of [[-184, -131], [-115, end]] as const) {
      out.box(crest, [x - 3, 177.92, a], [x + 3, 180.26, b], 1, full ? "" : "-y -z +z");
      if (!full) continue;
      for (const k of sides) {
        const u = x + k * 2.77;
        out.stick(pier, [u, 180.78, a], [u, 180.78, b], 0.45, 1.06);
        out.stick(frame, [u, 181.39, a], [u, 181.39, b], 0.22, 0.16);
        out.stick(screen, [u, 177.9, a], [u, 177.9, b], 0.48, 0.27);
        for (let j = a + 2; j < b; j += 3.1) out.stick(crest, [u, 180.27, j], [u, 181.36, j], 0.54);
        out.stick(bronze, [x + k * 2.3, 180.25, a + 5], [x + k * 2.3, 182.6, a + 5], 0.21);
      }
      for (let j = 0; j <= 18; j++) {
        const u = x + (j - 9) * 0.25;
        out.stick(frame, [u, 180.27, a + 5], [u, 182.41, a + 5], 0.055);
      }
      for (const h of [180.54, 182.27]) out.stick(bronze, [x - 2.3, h, a + 5], [x + 2.3, h, a + 5], 0.105);
    }
  }
}

// The valve houses sit on shelves cut into both sides of the gorge.
function outlets(out: Builder, side: number): void {
  const start = side > 0 ? 264 : 269;
  const p = (x: number, y: number, t: number): Vec3 => [side * x, y, start + t];
  const slab = (m: MaterialName, x: number, u: number, y: number, h: number, a: number, b: number) =>
    out.block(m, p(x, y, a), [side * (u - x), 0, 0], [0, h - y, 0], [0, 0, b - a]);
  slab(pier, 66, 81, 0, 21, 0, 43);
  slab(stone, 65, 79, 21, 42, 0, 43);
  slab(roof, 64.7, 79.3, 42, 42.7, -0.25, 43.25);
  slab(crest, 64.78, 65.5, 29.7, 30.12, 0, 43);
  slab(crest, 64.66, 65.32, 41, 41.35, 0, 43);
  slab(pier, 65.1, 65.52, 42.7, 43.14, 0, 43);
  for (let i = 0; i < 6; i++) {
    const t = 4 + 7 * i;
    const at = (j: number, r: number, x: number): Vec3 => {
      const a = Math.PI * j / 8;
      return p(x, 25.6 + r * Math.sin(a), t + side * r * Math.cos(a));
    };
    for (let j = 0; j < 16; j++) {
      out.tri(door, p(64.93, 25.6, t), at(j, 1.55, 64.93), at(j + 1, 1.55, 64.93), 0.53);
      out.quad(pier, at(j, 1.55, 64.93), at(j, 1.91, 64.76), at(j + 1, 1.91, 64.76), at(j + 1, 1.55, 64.93));
    }
    slab(glass, 64.91, 65.04, 31.65, 38.75, t - 0.96, t + 0.96);
    slab(stone, 64.78, 65.09, 31.6, 38.76, t - 0.075, t + 0.075);
    for (let j = 1; j < 6; j++) {
      out.pane(steel, p(64.84, 31.65 + j * 1.18, t - side * 0.96), [0, 0, side * 1.92], [0, 0.085, 0]);
    }
  }
  for (const end of [0, 43]) {
    slab(door, 68.7, 72.5, 21, 26.6, end - 0.08, end + 0.08);
    slab(glass, 69.1, 72.1, 30.3, 36.9, end - 0.08, end + 0.08);
    for (let i = 1; i < 6; i++) {
      const y = 30.3 + 1.1 * i;
      slab(steel, 69.1, 72.1, y, y + 0.1, end - 0.11, end + 0.11);
    }
  }
}

function transmission(out: Builder): void {
  for (const side of sides) {
    const leg = (a: number, b: number, i: number): Vec3 => {
      const w = 4.7 - i * 0.51;
      return [side * 106 + a * w, i === 0 ? 93 : 131 + i * 7, 128 + b * w];
    };
    for (let i = 0; i < 6; i++) {
      for (const k of sides) {
        for (const t of sides) {
          const a = leg(k, t, i);
          out.beam(steel, a, leg(k, t, i + 1), 0.31, 0.31);
          out.beam(frame, a, leg(-t, k, i + 1), 0.14, 0.14);
          out.beam(frame, a, leg(t, -k, i + 1), 0.14, 0.14);
          out.beam(steel, leg(k, t, i + 1), leg(-t, k, i + 1), 0.2, 0.2);
        }
      }
    }
    const x = 106 * side;
    for (const y of [166, 173]) {
      out.stick(steel, [x, y, 118], [x, y, 138], 0.61, 0.45);
      for (const k of sides) {
        out.beam(steel, [x, y - 7, 128 + k * 2.5], [x, y, 128 + k * 10], 0.24, 0.24);
      }
    }
  }
  for (const z of [119, 128, 137]) {
    const cable = (t: number): Vec3 => [106 * t, 170 - 21 * (1 - t * t), z];
    for (let i = -10; i < 10; i++) out.beam(frame, cable(i / 10), cable((i + 1) / 10), 0.135, 0.135);
    for (const side of sides) {
      const x = side * 132;
      out.tube(bronze, [x, 170, z], [x, 173, z], 0.53);
      out.tube(bronze, [x, 163, z], [x, 166, z], 0.53);
      const bay = 2.5 * (side > 0 ? 176 / 8 : 183 / 9) + (z - 128) * 2.8 / 9;
      const lead = (t: number): Vec3 => [
        side * (106 + (33 + wingSlope * bay - 106) * t),
        163 - 127.4 * t - 36 * t * (1 - t), z + (65 + bay - z) * t,
      ];
      for (let i = 0; i < 8; i++) out.beam(frame, lead(i / 8), lead((i + 1) / 8), 0.11, 0.11);
    }
  }
}

function crossHouse(out: Builder): void {
  out.box(stone, [-60, 0, 14], [60, 34.7, 66]);
  out.box(roof, [-60.4, 34.7, 14], [60.4, 35.6, 66.4]);
  for (let i = -2; i <= 2; i++) {
    const x = i * 6.14;
    out.pane(glass, [x - 1.43, 14, 66.05], [2.86, 0, 0], [0, 14.6, 0]);
    out.pane(door, [x - 0.62, 8, 66.05], [1.24, 0, 0], [0, 2.26, 0]);
    for (let j = 1; j <= 10; j++) {
      out.pane(steel, [x - 1.43, 14 + j * 1.32, 66.09], [2.86, 0, 0], [0, 0.104, 0]);
    }
    for (const k of sides) {
      out.rib(crest, [x + k * 1.58, 12, 66], [x + k * 1.58, 30.6, 66], 0.34, 0.29, [0, 0, 1]);
      out.pane(frame, [x + k * 0.53, 14, 66.08], [0.085, 0, 0], [0, 14.6, 0]);
    }
  }
  for (const h of [4.4, 6.8, 11.9, 30.4, 33.7, 35.89]) {
    out.stick(crest, [-60, h, 66.12], [60, h, 66.12], 0.78, 0.5);
  }
  for (const k of sides) {
    const x = 19 * k;
    out.box(door, [x - 2.35, 5, 65.99], [x + 2.35, 10.25, 66.19]);
    out.box(pier, [x - 3, 10.25, 65.96], [x + 3, 10.72, 67]);
    for (let j = 0; j < 6; j++) {
      const u = k * (15.45 + j * 6.14);
      out.rib(pier, [u, 5, 66], [u, 31, 66], 0.72, 0.63, [0, 0, 1]);
    }
    for (let j = 0; j < 14; j++) {
      const z = 66.2 + j * 0.43;
      out.box(stone, [x - 2.55, 0, z], [x + 2.55, 5.12 - 0.27 * j, z + 0.44]);
    }
    out.box(pier, [x - 0.8, 35.6, 32], [x + 0.8, 38.2, 33.6]);
    out.box(steel, [x - 1, 38.2, 31.8], [x + 1, 38.44, 33.8]);
  }
  for (let i = -9; i <= 9; i++) {
    out.pane(stone, [i * 6, 35.62, 66.21], [0.067, 0, 0], [0, 0, -49], 0.83);
  }
}

// The generating halls splay apart to leave the river open between them.
function wing(out: Builder, side: number): void {
  const slope = wingSlope;
  const length = side > 0 ? 176 : 183;
  const count = side > 0 ? 8 : 9;
  const pitch = length / count;
  const p = (x: number, y: number, z: number): Vec3 => [side * (x + slope * z), y, 65 + z];
  const slab = (m: MaterialName, x: number, u: number, y: number, h: number, a: number, b: number, shade = 1) =>
    out.block(m, p(x, y, a), [side * (u - x), 0, 0], [0, h - y, 0], [side * slope * (b - a), 0, b - a], shade);
  const pane = (m: MaterialName, x: number, y: number, h: number, z: number, w: number, shade = 1) =>
    out.pane(m, p(x, y, z - side * w / 2), [slope * w, 0, side * w], [0, h, 0], shade);
  slab(stone, 16, 59, 0, 6.1, 0, length + 6, 0.73);
  slab(stone, 27, 59, 6.1, 30.24, 0, length);
  slab(roof, 26.72, 59.26, 30.24, 31.18, 0, length + 0.25);
  slab(crest, 15.8, 16.42, 5.85, 6.88, 0, length + 6);
  slab(screen, 16.44, 20.24, 6.1, 6.14, 0, length + 5);
  slab(crest, 26.51, 27.25, 11.2, 11.92, 0, length);
  slab(crest, 26.53, 27.22, 28.49, 28.94, 0, length);
  for (const x of [26.9, 58.88]) slab(pier, x, x + 0.4, 31.18, 31.74, 0, length);
  for (const x of [16.1, 20.5, 25.5]) {
    out.stick(steel, p(x, 6.97, 0), p(x, 6.97, length + 5), 0.14);
    for (let j = 0; j < length + 6; j += 4) out.stick(frame, p(x, 6.1, j), p(x, 7, j), 0.092);
  }
  for (let i = 0; i < count; i++) {
    const z = (i + 0.5) * pitch;
    const start = i * pitch;
    for (let j = 0; j < 4; j++) {
      const t = start + (j + 0.5) * pitch / 4;
      pane(door, 15.94, 0.07, 3.72, t, pitch / 4 - 0.78, 0.67);
      slab(pier, 15.71, 16.3, 0, 5.7, t - pitch / 8, t - pitch / 8 + 0.52);
      pane(glass, 26.94, 13, 14.62, t, pitch / 4 - 1.1, 0.8 + 0.18 * noise(t));
      const rib = t - pitch / 8;
      slab(crest, 26.2, 27.05, 11.89, 28.5, rib, rib + 0.62);
      for (let k = 1; k < 10; k++) pane(steel, 26.86, 13 + k * 1.46, 0.089, t, pitch / 4 - 1.1);
      for (const k of sides) pane(frame, 26.85, 13, 14.62, t + k * 0.67, 0.092);
      slab(stone, 27.3, 58.5, 31.18, 31.205, t, t + 0.079);
    }
    pane(door, 26.89, 6.13, 3.61, z + 7.36, 2.4);
    slab(pier, 26.31, 27.07, 9.76, 10.03, z + 6, z + 8.85);
    slab(pier, 20.72, 26.4, 6.1, 6.71, z - 5.56, z + 5.56);
    slab(steel, 21.34, 25.8, 6.71, 10.82, z - 3.8, z + 3.8, 0.86);
    slab(frame, 21.06, 26, 10.82, 11.21, z - 4.1, z + 4.1);
    for (let j = -9; j <= 9; j++) {
      out.rib(steel, p(21.38, 7.1, z + j * 0.38), p(21.38, 10.48, z + j * 0.38), 0.18, 0.49, [-side, 0, 0]);
    }
    for (const k of sides) {
      const t = z + 5.8 * k;
      out.stick(steel, p(23, 6.12, t), p(23, 34, t), 0.27);
      out.stick(frame, p(23, 21, t), p(27, 26, t), 0.18);
      out.stick(steel, p(23, 29, t), p(27, 29, t), 0.27);
      out.stick(steel, p(23, 33.8, t), p(32, 33.8, t), 0.24);
      out.stick(steel, p(32, 31.18, t), p(32, 35, t), 0.22);
      out.stick(steel, p(23, 29, t), p(32, 33.8, t), 0.14);
    }
    for (const y of [18, 27, 33.7]) {
      out.stick(steel, p(23, y, z - 5.8), p(23, y, z + 5.8), 0.21);
    }
    for (let j = -1; j <= 1; j++) {
      const t = z + j * 2.8;
      out.tube(bronze, p(23, 11.18, t), p(23, 13.98, t), 0.48);
      out.stick(frame, p(23, 13.96, t), p(23, 33.7, t), 0.094);
      for (const x of [33, 44]) {
        slab(steel, x - 0.74, x + 0.74, 31.18, 31.91, t - 0.72, t + 0.72);
        out.tube(frame, p(x, 31.87, t), p(x, 35.62, t), 0.36);
        for (let k = 0; k < 3; k++) {
          const y = 32.89 + 0.79 * k;
          out.tube(bronze, p(x, y, t), p(x, y + 0.33, t), 0.63);
        }
        out.stick(steel, p(x, 35.59, t), p(x, 35.59, t + 2.82), 0.13);
      }
      out.stick(frame, p(33, 35.58, t), p(44, 35.58, t), 0.092);
      out.stick(frame, p(23, 33.67, t), p(33, 35.58, t), 0.092);
    }
    for (const k of sides) {
      const a = z - 5.8 * k;
      const b = z + 5.8 * k;
      for (const y of [18, 23.5, 29]) {
        out.beam(frame, p(23, y, a), p(23, y === 29 ? 33.7 : y + 5.5, z), 0.108, 0.108);
      }
      out.beam(steel, p(32, 31.24, a), p(32, 37.2, z), 0.18, 0.18);
      out.beam(steel, p(32, 37.2, z), p(44, 35.59, b - 3 * k), 0.12, 0.12);
    }
    slab(steel, 51, 54, 31.18, 31.73, z - 2.24, z + 2.24);
    slab(roof, 50.85, 54.15, 31.73, 31.89, z - 2.45, z + 2.45);
  }
  slab(door, 35, 42, 6.11, 12.2, length, length + 0.08);
  slab(pier, 34.6, 42.4, 12.2, 12.74, length, length + 1.2);
  for (const y of [12.9, 23.6, 28.8]) slab(crest, 26.9, 59.12, y, y + 0.42, length, length + 0.22);
  for (let j = 0; j < 8; j++) {
    const x = 30 + 3.4 * j;
    slab(stone, x, x + 1.58, 16.54, 22.31, length, length + 0.06, 0.78);
  }
  for (const x of [36, 38.5, 41]) slab(frame, x, x + 0.14, 6.12, 12.2, length + 0.05, length + 0.16);
  slab(pier, 18, 51, 0, 4.8, length + 6, length + 11);
  for (let i = 0; i < 9; i++) {
    slab(crest, 20, 24, 4.7, 6.11 - i * 0.15, length + 6 + 0.4 * i, length + 6.41 + 0.4 * i);
  }
  for (const x of [18.7, 25, 32, 39, 46]) {
    slab(frame, x, x + 0.6, 4.8, 5.54, length + 9.61, length + 10.21);
  }
  const crane = length - 13;
  for (const x of [20.5, 25.5]) {
    for (const k of sides) out.stick(steel, p(x, 6.93, crane + k * 2.7), p(x, 13.1, crane), 0.34);
  }
  slab("hooverDamStripe", 19.91, 26, 12.94, 13.78, crane - 1, crane + 1);
  out.stick(bronze, p(23, 13.78, crane), p(19, 19.28, crane + 6), 0.42);
  out.stick(frame, p(19, 19.28, crane + 6), p(19, 10.34, crane + 6), 0.084);
}

// The exposed arch narrows to the width of the powerhouse between the cliffs.
function overview(out: Builder): void {
  const lake: Vec3 = [0, water, -205];
  const hall: Vec3 = [0, 31.18, 66];
  const head: Vec3 = [0, 0.06, 66];
  const tail: Vec3 = [0, 0.06, 245];
  const mouth: Vec3 = [0, 0.06, 367];
  for (const side of sides) {
    const p = (x: number, y: number, z: number): Vec3 => [side * x, y, z];
    const tri = (m: MaterialName, a: Vec3, b: Vec3, c: Vec3, shade = 1) =>
      side > 0 ? out.tri(m, a, b, c, shade) : out.tri(m, a, c, b, shade);
    const quad = (m: MaterialName, a: Vec3, b: Vec3, c: Vec3, d: Vec3, shade = 1) =>
      side > 0 ? out.quad(m, a, b, c, d, shade) : out.quad(m, a, d, c, b, shade);
    let toe = downstream(0, 35.6);
    let waist = downstream(0, 128);
    let rim = arc(0, road, 7);
    let back = arc(0, road, -7);
    let bank = arc(0, water, -7);
    for (let i = 1; i <= 3; i++) {
      const t = side * i / 3;
      const a = downstream(107 * t, 35.6);
      const b = downstream(146 * t, 128);
      const c = arc(half * t, road, 7);
      const d = arc(half * t, road, -7);
      const e = arc(half * t, water, -7);
      tri(roof, hall, a, toe);
      quad(face, toe, a, b, waist, 0.89);
      quad(face, waist, b, c, rim);
      quad("hooverDamRoad", rim, c, d, back);
      quad(pier, e, bank, back, d);
      tri("hooverDamLake", lake, bank, e);
      toe = a;
      waist = b;
      rim = c;
      back = d;
      bank = e;
    }

    const rock = "hooverDamRock";
    const dark = "hooverDamBasalt";
    const ledge = "hooverDamLedge";
    const shade = side < 0 ? 0.73 : 0.94;
    let shore = p(0, water, -306);
    let ridge = p(0, 171.7, -312);
    let base = p(0, 0, -363);
    for (const i of [2, 4, 6] as const) {
      const [, , u, v, r, t, h, end, z] = inlet[i];
      const a = p(u, water, v);
      const b = p(r, h, t);
      const c = p(end, 0, z);
      tri("hooverDamLake", lake, a, shore);
      quad(ledge, shore, a, b, ridge);
      quad(rock, ridge, b, c, base, 0.87);
      shore = a;
      ridge = b;
      base = c;
    }
    const peak = p(197, side < 0 ? 192 : 185, -14);
    const far = p(252, 0, -16);
    tri("hooverDamLake", lake, bank, shore);
    tri(rock, shore, bank, back);
    quad(ledge, shore, back, peak, ridge);
    quad(dark, ridge, peak, far, base);

    const corner = p(60, hall[1], 66);
    const inner = p(23, hall[1], 66);
    const sill = p(23, head[1], 66);
    const width = 23 + 179 * wingSlope;
    const end = p(width, hall[1], 245);
    const edge = p(76, hall[1], 245);
    const quay = p(width, tail[1], 245);
    const foot = p(76, tail[1], 245);
    const bend = p(54, tail[1], 291);
    const outlet = p(56, tail[1], 367);
    tri(roof, hall, corner, toe);
    quad(stone, head, sill, inner, hall);
    quad(roof, end, edge, corner, inner);
    quad(stone, sill, quay, end, inner, 0.74);
    quad(stone, quay, foot, edge, end);
    quad("hooverDamRiver", tail, quay, sill, head);
    tri("hooverDamRiver", tail, bend, quay);
    quad("hooverDamRiver", mouth, outlet, bend, tail);
    tri(dark, quay, bend, foot);
    tri(rock, foot, bend, edge, shade);

    const cliff = p(side < 0 ? 86 : 95, 120, 82);
    const spur = p(99, 103, 229);
    const shelf = p(81, 54, 302);
    const x = side < 0 ? 190 : 225;
    const turn = p(x - 7, 175, 77);
    const verge = p(x + 7, 175, 77);
    const high = p(x + 22, side < 0 ? 181 : 189, 77);
    const flank = p(x + 60, 0, 77);
    const cut = p(203, 163, 237);
    const lip = p(217, 163, 237);
    const bluff = p(236, 170, 237);
    const apron = p(275, 0, 237);
    const slope = p(146, 105, 291);
    const outer = p(208, 0, 291);
    const tip = p(161, 0, 367);
    quad(dark, toe, corner, cliff, waist, shade);
    quad(rock, waist, cliff, turn, rim, shade);
    quad("hooverDamRoad", rim, turn, verge, back);
    quad(ledge, back, verge, high, peak, shade);
    quad(rock, peak, high, flank, far);
    quad(rock, corner, edge, spur, cliff, shade);
    tri(dark, cliff, spur, turn, shade);
    tri(ledge, turn, spur, cut, shade);
    quad("hooverDamRoad", turn, cut, lip, verge);
    quad(rock, verge, lip, bluff, high, shade);
    quad(dark, high, bluff, apron, flank);
    tri(dark, edge, bend, shelf, shade);
    tri(rock, edge, shelf, spur, shade);
    quad(ledge, spur, shelf, slope, cut, shade);
    tri(rock, cut, slope, lip);
    tri(dark, lip, slope, bluff);
    quad(rock, bluff, slope, outer, apron);
    tri(rock, bend, outlet, shelf, shade);
    tri(dark, shelf, outlet, tip);
    tri(rock, shelf, tip, slope, shade);
    tri(ledge, slope, tip, outer);
  }
  for (let i = -2; i <= 2; i++) {
    out.pane(glass, [i * 6.14 - 1.43, 14, 66.05], [2.86, 0, 0], [0, 14.6, 0]);
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  if (detail !== "full") {
    overview(out);
    kiosks(out, false);
    upstream(out, false);
    return out.done();
  }
  const segments = 156;
  valley(out, segments);
  wall(out, segments);
  roadway(out, segments / 2);
  nevada(out);
  kiosks(out, true);
  upstream(out, true);
  crossHouse(out);
  for (const side of sides) {
    wing(out, side);
    outlets(out, side);
  }
  transmission(out);
  return out.done();
}

export const hooverDam: Landmark = {
  id: "hoover-dam",
  name: { en: "Hoover Dam", ja: "フーバーダム" },
  place: { en: "Nevada and Arizona, United States", ja: "アメリカ・ネバダ州とアリゾナ州" },
  year: 1936,
  status: "real",
  height,
  heights: { architectural: 221.4 },
  heightSource: { en: "English Wikipedia: 221.4 m from the foundation", ja: "ウィキペディア英語版：基礎から221.4m" },
  at: { lon: -114.73777778, lat: 36.01555556 },
  turn: 222,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Christian David (CC BY-SA 4.0), Cornflower123 (CC0), Carchiav (Public domain), Aaron Zhu (CC BY-SA 3.0), Thorbjoern (CC BY 3.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのChristian David（CC BY-SA 4.0）、Cornflower123（CC0）、Carchiav（パブリックドメイン）、Aaron Zhu（CC BY-SA 3.0）、Thorbjoern（CC BY 3.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "We followed the curve of the dam, the canyon walls, the four intake towers and the U-shaped powerhouse in the photographs and estimated the height above the river.",
      ja: "写真を見ながら、ダムのカーブ、谷の岩壁、4本の取水塔、コの字形の発電所をなぞり、川の水面からの高さを見積もりました。",
    },
  },
  tags: ["dam", "powerhouse", "colorado-river", "usa"],
  setting: { surroundings: "rock", light: "flood", lamp: "#ffd397" },
  build,
};
