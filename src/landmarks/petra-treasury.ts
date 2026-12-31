import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";
import { cross, hash, sub, unit } from "../vec.ts";

const stone = "petraStone";
const pale = "petraPale";
const deep = "petraDeep";
const rock = "petraRock";
const band = "petraBand";
const dark = "petraShadow";
const height = 39.1;
const { sin, cos, PI, abs } = Math;
const tau = 2 * PI;
const sides = [-1, 1];
type Pair = readonly [number, number];
type Triple = readonly [number, number, number];
interface Draw {
  out: Builder;
  full: boolean;
}

const bell = (x: number): number => Math.exp(-x * x);
const clamp = (x: number): number => Math.max(0, Math.min(1, x));
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

function grain(x: number, y: number, salt: number): number {
  const i = Math.floor(x), j = Math.floor(y);
  const u = x - i, v = y - j;
  const row = (k: number): number => mix(hash(i, k, salt), hash(i + 1, k, salt), u * u * (3 - 2 * u));
  return 2 * mix(row(j), row(j + 1), v * v * (3 - 2 * v)) - 1;
}

type Vein = readonly [number, number, MaterialName];

// The red and cream seams are flush with the sandstone. Their thickness changes across the cut.
function sandstone(out: Builder, ground: MaterialName, width: number, low: number, high: number, spacing: number,
  veins: readonly Vein[], point: (j: number, h: number) => Vec3, tone: (j: number, p: Vec3) => number, flip = false): void {
  const line = (h: number, thickness = 0): Vec3[] => Array.from({ length: width + 1 }, (_, j) => {
    const taper = clamp(0.55 + 0.47 * sin(j * 0.31 + h * 2) + 0.46 * grain(j * 0.45, h, 31));
    return point(j, h + thickness * (0.045 + 0.955 * taper));
  });
  let edge = line(low);
  let start = low;
  const seams: Vein[] = [...veins, [high, 0, ground]];
  for (const [h, thickness, m] of seams) {
    const count = Math.max(1, Math.ceil((h - start) / spacing));
    const rows = [edge];
    for (let i = 1; i <= count; i++) rows.push(line(mix(start, h, i / count)));
    out.skin(ground, rows, { closed: false, flip, shade: (i, j) => tone(j, rows[i]![j]!) });
    for (let i = 0; i < count; i++) {
      for (let j = 0; j < width; j++) {
        const seed = Math.round(h * 17) + i;
        if (hash(j, seed, 5) > 0.19) continue;
        const a = rows[i]![j]!, b = rows[i]![j + 1]!, c = rows[i + 1]![j + 1]!;
        const normal = unit(cross(sub(b, a), sub(c, a)));
        const u = 0.12 + 0.42 * hash(j, seed, 7);
        const v = 0.07 + 0.21 * hash(seed, j, 3);
        const spot = (p: number, q: number): Vec3 => {
          const axis = (k: number): number => a[k]! * (1 - p - q) + b[k]! * p + c[k]! * q
            + normal[k]! * (flip ? -0.006 : 0.006);
          return [axis(0), axis(1), axis(2)];
        };
        const l = spot(u, v), r = spot(u + 0.05 + 0.11 * hash(i, j, 4), v);
        out.tri(seed % 3 ? ground : pale, flip ? r : l, flip ? l : r, spot(u - 0.04, v + 0.049),
          tone(j, a) * (seed % 3 ? 0.71 : 0.89));
      }
    }
    edge = rows[count]!;
    if (thickness) {
      const next = line(h, thickness);
      out.skin(m, [edge, next], { closed: false, flip, shade: (_, j) =>
        tone(j, edge[j]!) * (m === pale ? 0.88 : m === band ? 1.16 : 1.08) });
      edge = next;
    }
    start = h + thickness;
  }
}

function noise(x: number, y: number, z: number): number {
  const k = Math.floor(z), t = z - k;
  return mix(grain(x, y, k), grain(x, y, k + 1), t * t * (3 - 2 * t));
}

// The softer beds recede under a projecting edge of harder sandstone.
function beds(low: number, high: number, spacing: number, breaks: number[]): Pair[] {
  const rows: Pair[] = [[low, 0]];
  let start = low;
  for (const h of [...breaks, high]) {
    const end = h === high ? high : h - 0.12;
    const n = Math.ceil((end - start) / spacing);
    for (let i = 1; i < n; i++) rows.push([mix(start, end, i / n), 0]);
    rows.push([end, 0]);
    if (h !== high) rows.push([h, -0.3], [h + 0.048, 0.2], [h + 0.17, 0.08]);
    start = h + 0.17;
  }
  return rows;
}

function fold(x: number, h: number, z: number): number {
  return 0.34 * sin(0.36 * x + 0.17 * z - 0.073 * h)
    + 0.31 * noise(x * 0.32, h * 0.107, z * 0.23)
    + 0.15 * noise(x * 0.91, h * 0.21, z * 0.64)
    + 0.087 * noise(x * 2.41, h * 0.54, z * 1.44);
}

function ledge(x: number, h: number, z: number): number {
  return 0.036 + 0.38 * clamp(0.38 + noise(x * 0.41, h * 0.83, z * 0.35)
    + 0.29 * noise(x * 1.7, h * 0.53, z * 1.45));
}

// The iron bands follow the folded beds. Rain cuts across them in long dark runs from the rim.
function rockSheet(out: Builder, rows: Vec3[][], levels: Pair[] | undefined,
  face: "cliff" | "niche" | "roof" | "soffit", flip = false): void {
  const niche = face === "niche";
  const grid = rows.map((row, i) => row.map((p, j) => {
    const [x, y, z] = p;
    const h = levels?.[i]?.[0] ?? y;
    const across = sub(row[j + 1] ?? p, row[j - 1] ?? p);
    const up = sub(rows[i + 1]?.[j] ?? p, rows[i - 1]?.[j] ?? p);
    const normal = unit(flip ? cross(up, across) : cross(across, up));
    const curl = noise(x * 0.42, y * 0.28, z * 0.36);
    // the back of the niche was dressed flat, so its bands lie level there
    const bed = niche ? h : h + 0.035 * x + 0.14 * curl;
    const [east, south] = niche ? [0, 0] : [x, z];
    const mineral = noise(east * 0.017, bed * 1.45, south * 0.022)
      + 0.45 * noise(east * 0.04, bed * 3.1, south * 0.05) + (niche ? 0 : 0.08 * curl);
    const run = noise(x * 1.52 + 0.33 * curl, y * 0.099, z * 1.38)
      + 0.52 * noise(x * 4.7 + curl, y * 0.21, z * 3.9);
    const stain = clamp((y - 23) / 14 + 0.39 * curl) * clamp(0.38 + run);
    const grit = noise(x * 5.7, y * 7.4, z * 5.3);
    const recess = niche ? 1.7 - 0.55 * clamp((y - 31.6 + 0.43 * curl) / 3.55)
      : face === "soffit" ? 0.93 + 0.13 * clamp((z + 2) / 7)
      : 1.02 - 0.17 * clamp(5.9 - z) * clamp((abs(x) - 13.65) * 2) * clamp(z - 3.4);
    const shade = recess * (1 + (niche ? 0.03 : 0.065) * curl + 0.095 * grit + 0.05 * noise(x * 1.82, y * 2.73, z * 1.65)
      - 0.22 * stain + 0.2 * (levels?.[i]?.[1] ?? 0));
    return { p, normal, mineral, stain, shade };
  }));
  type Point = (typeof grid)[number][number];
  const triangle = (a: Point, b: Point, c: Point, ore: number): void => {
    const wet = (a.stain + b.stain + c.stain) / 3;
    const m = wet > 0.82 ? "petraRockUmber" : wet > 0.62 && !niche ? "petraRockViolet"
      : ore < -0.66 ? (niche ? "petraRockRose" : "petraRockViolet")
      : ore < -0.31 ? (niche ? "petraRockSalmon" : "petraRockMauve")
      : ore < 0.05 ? (niche ? "petraRockBlush" : "petraRockRose")
      : ore < 0.29 ? (niche ? "petraRockBlush" : rock)
      : ore < 0.53 ? "petraRockSalmon" : ore < 0.82 ? "petraRockCream" : "petraRockSalmon";
    const group = out.group(m);
    const first = group.shades.length;
    const flat = unit(cross(sub(b.p, a.p), sub(c.p, a.p)));
    for (const { p, normal, shade } of [a, b, c]) {
      const dot = flat[0] * normal[0] + flat[1] * normal[1] + flat[2] * normal[2];
      const w = dot < 0.68 ? 0 : niche ? 0.84 : 0.61;
      group.positions.push(...p);
      group.normals.push(...unit([mix(flat[0], normal[0], w), mix(flat[1], normal[1], w), mix(flat[2], normal[2], w)]));
      group.shades.push(shade);
    }
    group.indices.push(first, first + 1, first + 2);
  };
  for (let i = 1; i < grid.length; i++) {
    const lower = grid[i - 1]!, upper = grid[i]!;
    for (let j = 1; j < lower.length; j++) {
      const a = lower[j - 1]!, b = lower[j]!, c = upper[j]!, d = upper[j - 1]!;
      const forward = abs(a.mineral - c.mineral) <= abs(b.mineral - d.mineral);
      const l = forward ? a : b, r = forward ? c : d;
      const u = forward ? b : c, v = forward ? d : a;
      // one colour to a four-cornered face, or the bands come out saw-toothed
      const ore = (a.mineral + b.mineral + c.mineral + d.mineral) / 4;
      triangle(l, flip ? r : u, flip ? u : r, ore);
      triangle(l, flip ? v : r, flip ? r : v, ore);
    }
  }
}

function distantCliff(out: Builder): void {
  const edges: Vec3[][] = [];
  for (const s of sides) {
    const plan: Pair[] = [[13.55, -6], [13.55, 5.6], [15.27, 6.45], [17.6, 6.9], [19.2, 5.08], [18.9, -6]];
    const rows = [0, 34.35, 38.5].map((h, i) => plan.map(([x, z], j): Vec3 => [
      s * (x + (j > 1 ? 0.51 * sin(j + i * 1.68 + s) : 0)),
      h + (i ? 0.46 * sin(i + j * 1.5 + s) : 0),
      z + (z > 0 ? 0.53 * sin(i + j * 2.1 + s) : 0),
    ]));
    for (let i = 1; i < rows.length; i++) {
      for (let j = 1; j < plan.length; j++) {
        const [low, high] = [rows[i - 1]!, rows[i]!];
        const [l, r] = s > 0 ? [j - 1, j] : [j, j - 1];
        out.quad(rock, low[l]!, low[r]!, high[r]!, high[l]!);
      }
    }
    const row = rows[2]!;
    for (let j = 0; j < row.length; j++) {
      const a = row[j]!, b = row[(j + 1) % row.length]!;
      out.tri(rock, [s * 15.9, 38.56, -1], s > 0 ? a : b, s > 0 ? b : a);
    }
    edges.push([rows[1]![0]!, rows[1]![1]!, row[1]!, row[0]!]);
  }
  out.quad(rock, [-13.64, 25.8, -5.2], [13.64, 25.8, -5.2], [13.64, 35, -5.2], [-13.64, 35, -5.2], 0.85);
  const arch = [edges[0]!, ...[-6, 3].map((x): Vec3[] => [
    [x, 34.62, -8], [x, 34.33 + 0.37 * sin(x * 0.5), 5.85 + 0.32 * cos(x)],
    [x, x === 3 ? height : 38.52 + 0.37 * sin(x), 5.88], [x, 38.4, -8],
  ]), edges[1]!];
  for (let i = 1; i < arch.length; i++) {
    for (let j = 0; j < 4; j++) {
      const a = arch[i - 1]!, b = arch[i]!, k = (j + 1) % 4;
      out.quad(rock, a[j]!, b[j]!, b[k]!, a[k]!, j === 0 ? 0.74 : 1);
    }
  }
}

function cliff({ out, full }: Draw): void {
  if (!full) {
    distantCliff(out);
    return;
  }
  const lip = 34.4;
  const cut = [-8, -5.1, -3, -1.46, -0.72, 0.17, 1.04, 1.76, 2.58, 3.28, 4.25, 4.98, 5.39, 5.65];
  const corner = cut.length - 1;
  const front = [13.68, 13.76, 13.89, 14.06, 14.32, 14.57, 14.85, 15.09, 15.32, 15.51, 15.64,
    15.72, 15.81, 15.95, 16.11, 16.34, 16.62, 16.94, 17.31, 17.65, 17.92, 18.15, 18.31,
    18.44, 18.65, 18.9, 19.24, 19.55, 19.93, 20.26, 20.56, 20.91, 21.23, 21.51, 21.75, 21.92];
  const flank = [4.43, 3.82, 2.9, 1.54, 0.95, 0.42, 0.03, -0.51, -1.7, -3.1, -4.8, -6.6, -8];
  const turn = corner + front.length - 1;
  const end = turn + flank.length;
  const hollow = (z: number): number => 1.17 * bell((z - 1.45) / 3.61) + 0.68 * bell((z + 4.15) / 3.15);
  const crown = (x: number, z: number): number =>
    Math.min(height, 38.26 + 0.54 * grain(x * 0.27, z * 0.18, 61) + 0.33 * grain(x * 1.46, z * 0.41, 8)
      + 0.98 * bell((x - 3.6) / 1.45) * bell((z - 3) / 3));
  const lower = beds(0, lip, 0.41, [2.24, 5.43, 9.51, 12.9, 16.7, 20.1, 24.63, 28.49, 31.65]);
  const upper = beds(lip, height, 0.4, [36.09]);
  const cheek = (s: number, j: number, h: number, step = 0): Vec3 => {
    const side = j > turn;
    const u = front[Math.max(0, Math.min(turn, j) - corner)]!;
    const v = side ? flank[j - turn - 1]! : cut[Math.min(corner, j)]!;
    const around = s * (u + 5.65 - v);
    const t = clamp((h - lip) / (height - lip));
    const arc = 0.45 * sin(around * 0.35 + h * 0.08) + 0.26 * grain(around * 0.67, h * 0.16, 7);
    const bedding = fold(s * u, h, v);
    const y = mix(Math.min(h, lip) + (arc + hollow(v)) * clamp((h - 27) / 7.4)
      + bedding * Math.min(1, h / 6, Math.max(0, (lip - h) / 6)), crown(s * u, v), t)
      + 0.19 * bedding * 4 * t * (1 - t);
    const fine = noise(s * u * 4.3, y * 3.97, v * 2.6);
    const coarse = grain(around * 0.84, y * 0.35, 5);
    const breakage = j === 0 ? 0 : step * ledge(s * u, h, v);
    const bend = 0.46 * sin(y * 0.17 + s * 2.2) + 0.23 * grain(y * 0.22, s, 13);
    const edge = 0.23 * sin(y * 0.36 + s * 1.8) + 0.18 * grain(y * 0.5, s, 4);
    const nose = 0.46 * (1 - Math.exp(-t * 12)) - 0.18 * t;
    const cutX = 13.52 + (j === 0 || j === end ? 0 : 0.049 * sin(y * 0.9 + s) + 0.052 * fine + 0.072 * coarse);
    if (j <= corner) {
      const round = Math.max(0, (v - 3.2) / 2.45);
      return [s * (cutX + round * round * (0.16 + 0.22 * bend) - breakage * (1 - round)),
        y, v + round * (edge + nose + breakage + 0.064 * fine)];
    }
    const rim = clamp((u - 13.68) / 0.79);
    const reach = clamp((u - 13.68) / 2.05);
    const x = cutX + u - 13.52 + mix(0.22 * bend, bend, reach);
    const split = s > 0 ? 15.72 : 18.37;
    const channel = u - split + 0.058 * sin(y * 0.54 + s);
    const groove = (0.53 + 1.18 * bell((y - (s > 0 ? 23 : 12)) / 11)) * bell(channel / 0.136)
      + 0.52 * bell(channel / 0.41);
    const flute = 0.57 * bell((u - (s < 0 ? 15.45 : 18.23) + 0.22 * sin(y * 0.28)) / 0.36);
    const shelf = 0.73 * bell((y - (s > 0 ? 15.7 : 6.4) + 0.42 * (u - 15) + 0.18 * sin(u * 3)) / 0.53)
      * bell((u - 14.9) / 1.73);
    const mass = 0.94 * bell((u - (s > 0 ? 17.4 : 16.1)) / 1.6) * bell((y - (s > 0 ? 8 : 28)) / 8.6)
      + 0.67 * bell((u - 19.92) / 1.3) * bell((y - (s > 0 ? 26 : 4)) / 6.8)
      - 0.64 * bell((y - 20 + 1.4 * (u - 19)) / 2.14);
    const fissure = Math.max(0, 1 - abs(u - (s > 0 ? 14.32 : 14.85) + 0.087 * sin(y * 0.72)) / 0.19)
      * (0.09 + 0.36 * clamp(coarse + 0.5));
    const rough = 0.29 * coarse + 0.119 * fine + 0.41 * grain(around * 0.37, y * 0.14, 9)
      + 0.095 * noise(s * u * 1.72, y * 2.42, v * 1.42);
    if (side) {
      const f = clamp((5.65 - v) / 2);
      return [s * (x + f * (rough + breakage - 0.67 * bell((v - 0.45 + bend) / 0.51) - 0.52 * bell((v + 8) / 2.3))),
        y, v + clamp((v - 2.9) / 1.53) * 0.21 * edge];
    }
    const z = mix(5.65 + edge + nose + breakage + 0.76 * Math.sqrt(rim) + rim * (rough + mass - groove - flute - shelf - fissure),
      5.12 + 0.28 * edge, bell((u - 21.92) / 0.68));
    return [s * x, y, Math.min(8, z)];
  };
  for (const s of sides) {
    const surface = (j: number, h: number): Vec3 => cheek(s, j, h);
    for (const levels of [lower, upper]) {
      const first = levels === lower ? 0 : corner;
      const rows = levels.map(([h, step]) => Array.from({ length: end - first + 1 }, (_, j) => cheek(s, first + j, h, step)));
      rockSheet(out, rows, levels, "cliff", s < 0);
    }
    for (const h of [0, height]) {
      const centre: Vec3 = [s * 17.18, h ? 38.25 : 0, -2.42];
      for (let j = 0; j <= end; j++) {
        const a = surface(j, h), b = surface((j + 1) % (end + 1), h);
        const up = (a[2] - centre[2]) * (b[0] - centre[0]) > (a[0] - centre[0]) * (b[2] - centre[2]);
        if (up === (h > 0)) out.tri(rock, centre, a, b);
        else out.tri(rock, centre, b, a);
      }
    }
    const back = [...lower, ...upper.slice(1)].map(([h, step]) => [cheek(s, end, h, step), cheek(s, 0, h, step)]);
    out.skin(rock, back, { closed: false, flip: s < 0 });
  }

  // The vault scoops up behind the rounded lip, with a deeper hollow over the tholos.
  const n = 76;
  const vault = (k: number, j: number, h: number, step = 0): Vec3 => {
    const a = cheek(-1, j, h, step), b = cheek(1, j, h, step);
    if (!k || k === n) return k ? b : a;
    const t = (h - lip) / (height - lip);
    const x = mix(a[0], b[0], k / n);
    const w = Math.min(1, k / 5, (n - k) / 5);
    const v = cut[j]!;
    const split = Math.max(0, 1 - abs(x - 10.48 + 0.19 * sin(h * 1.85)) / 0.4);
    const z = mix(a[2], b[2], k / n) + w * clamp((v - 2) / 3.65) *
      (0.34 * sin(0.67 * x) + 0.21 * grain(x * 1.26, t * 2, 6) + 0.16 * grain(x * 0.38, t * 7, 37)
        + 0.124 * noise(x * 3.74, h * 3.1, v) + step * ledge(x, h, v) - 0.49 * split);
    const scoop = lip + hollow(v) + 0.036 * x + 0.57 * bell((x + 1.5) / 4.5)
      + 0.28 * grain(x * 0.68, v * 0.54, 1) + 0.13 * grain(x * 2.26, v * 1.7, 8);
    const top = k === 48 && j === 9 ? height : crown(x, v);
    const rise = mix(scoop, top, t) + 0.18 * fold(x, h, v) * 4 * t * (1 - t);
    return [x, Math.min(height, mix(mix(a[1], b[1], k / n), rise, w)), z];
  };
  for (const h of [lip, height]) {
    const rows = cut.map((_, j) => Array.from({ length: n + 1 }, (__, k) => vault(k, j, h)));
    rockSheet(out, rows, undefined, h === height ? "roof" : "soffit", h === height);
  }
  rockSheet(out, upper.map(([h, step]) => Array.from({ length: n + 1 }, (_, k) => vault(k, corner, h, step))),
    upper, "cliff");
  for (let k = 0; k < n; k++) {
    const a = vault(k, 0, height), b = vault(k + 1, 0, height);
    out.quad(rock, [b[0], 0, -8], [a[0], 0, -8], a, b, 0.91);
  }
  out.box(rock, [-13.65, 0, -7.99], [13.65, 34.1, -6.32], 0.85);
  out.box(stone, [-13.63, 13.8, -6.4], [13.63, 35.9, -5.09], 1.13);
  const recess = beds(25.65, 36.8, 0.37, [29.73, 33.51]);
  const wall = recess.map(([h, step]) => Array.from({ length: n + 1 }, (_, k): Vec3 => {
    const x = 27.44 * (k / n - 0.5);
    const y = h + 0.69 * fold(x, h, -4.82) * Math.min(1, (h - 25.65) / 3.8, (36.8 - h) / 3.8);
    const z = -4.79 + 0.094 * noise(x * 0.56, y * 0.52, -4.82) + 0.029 * noise(x * 2.1, y * 4, -2.41)
      + 0.29 * step * ledge(x, h, -4.82);
    return [x, y, z];
  }));
  rockSheet(out, wall, recess, "niche");
}

// Two files of sockets flank the carving, with broken and partly filled rungs.
function sockets({ out, full }: Draw, s: number): void {
  const x = s * 12.89;
  out.box(rock, [x - 1.03, 0, -5.18], [x + 1.03, 29.1, full ? -1.94 : -1.38], 0.96, full ? "" : "-z -y");
  if (!full) return;
  for (let j = 0; j < 2; j++) {
    const cx = x + (j - 0.5) * 1.03;
    const point = (u: number, y: number, r: number): Vec3 => [cx + u, y, -1.34 + 0.07 * sin(2 * y + cx + u) - r];
    for (let i = 0; i < 50; i++) {
      const y = i * 0.58;
      const y0 = y + 0.12 + hash(i, j, s + 2) * 0.13;
      const y1 = y0 + 0.19 + 0.12 * hash(i, s + 4, j);
      const a = (0.26 - j * 0.52) + 0.09 * sin(i * 0.34 + s) - 0.14;
      const b = a + 0.23 + hash(j, i, 6) * 0.09;
      const edge = [point(-0.515, y, 0), point(0.515, y, 0), point(0.515, y + 0.58, 0), point(-0.515, y + 0.58, 0)];
      if (i < 8 || (i > 24 && i < 30) || hash(i, j + 3, s + 2) < 0.13) {
        out.quad(stone, edge[0]!, edge[1]!, edge[2]!, edge[3]!, 0.85);
        continue;
      }
      const mouth = [point(a, y0, 0), point(b, y0 + 0.018, 0), point(b - 0.02, y1, 0), point(a + 0.025, y1 - 0.03, 0)];
      const inside = mouth.map(([u, h, z]): Vec3 => [0.84 * u + 0.16 * (cx + (a + b) / 2), h + 0.01, z - 0.23]);
      for (let k = 0; k < 4; k++) {
        const l = (k + 1) % 4;
        out.quad(stone, edge[k]!, edge[l]!, mouth[l]!, mouth[k]!, 0.85);
        out.quad(deep, mouth[k]!, mouth[l]!, inside[l]!, inside[k]!, k === 0 ? 0.95 : 0.73);
      }
      out.quad(rock, inside[0]!, inside[1]!, inside[2]!, inside[3]!, 0.77 + 0.17 * hash(i, j, s + 6));
    }
  }
}

// Worn projecting forms, fuller at the shoulder than at the trailing end.
function carving(out: Builder, a: Vec3, b: Vec3, radius: number, depth: number, m: MaterialName = stone, shade = 1, n = 7): void {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const length = Math.hypot(dx, dy, dz);
  const span = Math.hypot(dx, dy);
  const ux = span ? dy / span : 1;
  const uy = span ? -dx / span : 0;
  const ring = (t: number, scale: number): Vec3[] => Array.from({ length: n }, (_, k): Vec3 => {
    const angle = k * tau / n;
    const r = scale * (0.88 + 0.19 * hash(k, Math.round(100 * t), Math.round(39 * length)));
    const u = r * radius * sin(angle);
    const v = r * depth * cos(angle) / length;
    return [a[0] + t * dx + u * ux + v * uy * dz, a[1] + t * dy + u * uy - v * ux * dz, a[2] + t * dz + v * span];
  });
  const rows = [ring(0.19, 0.74), ring(0.53, 1), ring(0.83, 0.61)];
  out.skin(m, rows, { shade: (i, j) => shade * (0.92 + hash(i, j, 4) * 0.08) });
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    out.tri(m, a, rows[0]![j]!, rows[0]![i]!, shade * 0.91);
    out.tri(m, rows[2]![i]!, rows[2]![j]!, b, shade);
  }
}

// Raised fillets twist into the eyes of the volutes.
function scroll(out: Builder, point: (u: number, v: number, w: number) => Vec3, size: number, s: number, turns = 17): void {
  const ridge = (k: number): Vec3[] => {
    const t = k / turns;
    const angle = 3.35 * PI * t;
    const r = size * (1 - 0.91 * t);
    return [-1, 0, 1].map((edge): Vec3 => {
      const radius = r + size * 0.135 * edge * (1 - t * 0.55);
      return point(-s * radius * cos(angle), radius * sin(angle), edge === 0 ? size * (0.52 - 0.2 * t) : 0);
    });
  };
  let a = ridge(0);
  for (let k = 1; k <= turns; k++) {
    const b = ridge(k);
    for (let j = 0; j < 2; j++) {
      if (s > 0) out.quad(pale, a[j]!, b[j]!, b[j + 1]!, a[j + 1]!, 0.97);
      else out.quad(pale, a[j + 1]!, b[j + 1]!, b[j]!, a[j]!, 0.97);
    }
    a = b;
  }
}

function capital(out: Builder, x: number, y: number, z: number, r: number, rich: boolean): void {
  const at = (a: number, u: number, h: number, w: number): Vec3 =>
    [x + r * (u * cos(a) + w * sin(a)), y + r * h, z + r * (w * cos(a) - u * sin(a))];
  const mould: Pair[] = [[0.84, 0], [0.94, 0.04], [0.95, 0.12], [0.88, 0.15], [0.98, 0.61], [1.1, 1.11], [1.26, 1.52], [1.24, 1.63]];
  out.turned(stone, mould.map(([u, v]) => [r * u, y + r * v] as const), x, z, rich ? 24 : 12, (i) => i === 2 ? 0.76 : i > 3 ? 0.87 : 0.99);
  if (!rich) {
    out.box(stone, [x - r * 1.34, y + 1.48 * r, z - r * 1.34], [x + r * 1.34, y + 1.81 * r, z + r * 1.34]);
    return;
  }
  for (let tier = 0; tier < 2; tier++) {
    for (let i = 0; i < 8; i++) {
      const angle = (i + tier * 0.5) * PI / 4;
      const reach = 0.89 + 0.14 * hash(i, tier, Math.round(10 * abs(x)));
      const leaf: Triple[] = [[0.16, 0.13, 0.86], [0.26, 0.42, 1.02], [0.36, 0.68, 1.21], [0.32, 0.76, 1.34], [0.21, 0.64, 1.48], [0.06, 0.54, 1.44]];
      const rows = leaf.map(([width, h, w], k) => [-1, -0.63, -0.25, 0, 0.25, 0.63, 1].map((t, j) =>
        at(angle, width * t, 0.46 * tier + h * reach + (k > 2 && j % 2 ? 0.065 : 0), w + 0.14 * tier - 0.15 * t * t + (j % 2 ? 0.075 : 0))));
      out.skin(i % 3 === 0 ? pale : stone, rows, { closed: false, shade: (k, j) => (j % 2 ? 1 : 0.88) * (k === 5 ? 0.75 : 1) });
    }
  }
  for (let i = 0; i < 4; i++) {
    const a = i * PI / 2;
    const edge = (k: number, h: number, extra: number): Vec3 => {
      const t = k / 4 - 1;
      return at(a, t * (1.54 + extra), h + 0.11 * t * t, 1.15 + 0.39 * t * t + extra);
    };
    const rim: Pair[] = [[1.42, -0.09], [1.5, 0.01], [1.58, -0.015], [1.7, 0.05], [1.74, 0.095], [1.8, 0.095]];
    for (let j = 0; j < 8; j++) {
      for (let k = 1; k < rim.length; k++) {
        const [h, u] = rim[k - 1]!;
        const [top, v] = rim[k]!;
        out.quad(k === 4 ? pale : stone, edge(j, h, u), edge(j + 1, h, u), edge(j + 1, top, v), edge(j, top, v), k === 2 ? 0.79 : 0.99);
      }
      out.tri(stone, [x, y + r * 1.8, z], edge(j, 1.8, 0.095), edge(j + 1, 1.8, 0.095));
      out.tri(deep, [x, y + r * 1.42, z], edge(j + 1, 1.42, -0.09), edge(j, 1.42, -0.09), 0.76);
    }
    carving(out, at(a, 0, 1.29, 1.21), at(a, 0, 1.91, 1.27), 0.19 * r, 0.17 * r, stone, 1, 5);
    for (const s of sides) {
      carving(out, at(a, 0.51 * s, 0.59, 0.8), at(a, 1.32 * s, 1.56, 1.31), 0.24 * r, 0.23 * r, stone, 0.95, 6);
      scroll(out, (u, h, w) => at(a, 1.13 * s + u, 1.27 + h, 1.34 + w), 0.245, s);
      scroll(out, (u, h, w) => at(a, 0.29 * s + u, 1.19 + h, 1.12 + w), 0.23, -s, 12);
    }
  }
}

function column({ out, full }: Draw, x: number, z: number, r: number, lower: boolean, engaged = false): void {
  const foot = lower ? 1.25 : 18.8;
  const neck = (lower ? 13.85 : 25.8) - r * 1.8;
  if (!full) {
    if (engaged) {
      out.quad(stone, [x - r, foot, z + r], [x + r, foot, z + r], [x + r, 25.8, z + r], [x - r, 25.8, z + r], 0.8);
    } else {
      out.turned(stone, [[r, foot], [r * 0.84, neck], [r * 1.43, neck + 1.8 * r]], x, z, 4);
    }
    return;
  }
  const base: Pair[] = [[1.34, 0], [1.34, 0.12], [1.23, 0.18], [1.16, 0.19], [1.24, 0.27], [1.23, 0.34], [1.05, 0.4], [1.03, 0.47], [1.12, 0.51], [1.11, 0.59], [1, 0.68]];
  const n = engaged ? 14 : 26;
  out.turned(stone, base.map(([u, h]) => [u * r, foot + h * r] as const), x, z, n, (i) => i === 3 || i === 7 ? 0.73 : i === 1 ? 1.05 : 0.99);
  const start = foot + 0.68 * r;
  const vein = 0.23 + 0.071 * sin(x * 1.17);
  const sections = lower ? [0, 0.009, 0.021, 0.047, 0.076, 0.111, vein - 0.041, vein - 0.023, vein,
    vein + 0.027, vein + 0.052, 0.37, 0.412, 0.46, 0.55, 0.68, 0.729, 0.83, 0.94, 0.99, 1] : [0, 0.13, 0.44, 0.82, 1];
  const erosion = (a: number, t: number): number => {
    const u = cos(a) + 0.8 * x, v = sin(a) + x;
    const salt = grain(3.5 * u, 3.7 * v + t * 41, 18);
    return (0.18 + 0.83 * bell(t / 0.098) + 0.61 * bell((t - vein) / 0.048))
      * clamp(0.22 + 0.76 * salt + 0.48 * grain(v * 7, u * 6 + t * 125, 12));
  };
  const rings = sections.map((t, j) => Array.from({ length: n }, (_, k): Vec3 => {
    const a = k * tau / n;
    const chip = lower && t < 1 ? erosion(a, t) : 0;
    const radius = r * (1 - 0.16 * t + 0.028 * sin(PI * t) - 0.007 * hash(j, k, 4) - 0.096 * chip);
    const wear = j && t < 1 ? (0.1 * sin(a * 2 + x) + 0.074 * hash(k, j, 8) + 0.05 * sin(5 * a + 3 * t))
      * Math.min(1, 36 * t, 32 * (1 - t)) : 0;
    return [x + radius * sin(a), start + (neck - start) * t + wear, z + radius * cos(a)];
  }));
  if (lower) {
    const shade = (i: number, k: number): number => {
      const t = sections[i]!, a = k * tau / n;
      const patch = grain(sin(a) * 2.4 + x, 21 * t + 0.8 * cos(a), 15);
      return 0.974 + 0.069 * patch - 0.21 * erosion(a, t) - 0.118 * bell((t - vein) / 0.038);
    };
    out.skin(stone, rings.slice(0, 8), { shade });
    out.skin(x < -1 || x > 10 ? band : stone, rings.slice(7, 9), { shade: (i, k) => shade(i + 7, k) * 1.16 });
    out.skin(stone, rings.slice(8), { shade: (i, k) => shade(i + 8, k) });
  } else {
    out.skin(stone, rings, { shade: (j) => engaged ? 0.79 : 0.955 + 0.055 * hash(j, Math.round(x * 3), 6) });
  }
  capital(out, x, neck, z, r, !engaged);
}

function rosette(out: Builder, x: number, y: number, z: number, r: number): void {
  const petal = (i: number): Vec3 => {
    const a = i * PI / 7;
    const u = i % 2 ? 0.71 : 1;
    return [x + r * u * cos(a), y + r * u * sin(a), z + r * (i % 2 ? 0.1 : 0.35)];
  };
  for (let i = 0; i < 14; i++) {
    const a = petal(i), b = petal(i + 1);
    out.tri(pale, [x, y, z + 0.62 * r], a, b, i % 2 ? 0.87 : 1);
    out.quad(stone, [a[0], a[1], z - 0.04], [b[0], b[1], z - 0.04], b, a, 0.82);
  }
}

// The horizontal courses return along the sides of each projecting bay.
function cornice({ out, full }: Draw, x: number, width: number, front: number, lower: boolean, shade = 1): void {
  const y = lower ? 13.85 : 25.8;
  const h = lower ? 2.55 : 1.8;
  if (!full) {
    const l = x - width / 2, r = x + width / 2;
    out.box(stone, [l, y, -5.19], [r, y + h, front + 0.14], shade * 0.88, "-z +y");
    out.quad(pale, [l - 0.44, y + h * 0.79, front + 0.15], [r + 0.44, y + h * 0.79, front + 0.15],
      [r + 0.44, y + h, front + 0.65], [l - 0.44, y + h, front + 0.65], shade);
    return;
  }
  const courses: Triple[] = [
    [0.061, 0.02, 0.89], [0.087, 0.075, 1], [0.226, 0.1, 1], [0.25, 0.16, 0.81],
    [0.27, 0.215, 1], [0.297, 0.19, 0.9], [0.323, 0.255, 1], [0.61, 0.13, 0.91],
    [0.656, 0.23, 0.99], [0.703, 0.26, 0.79], [0.79, 0.29, 0.74], [0.831, 0.42, 0.91],
    [0.877, 0.55, 0.79], [0.939, 0.68, 1], [0.961, 0.62, 0.86], [1, 0.73, 1],
  ];
  let low = y;
  for (const [t, u, tone] of courses) {
    const half = width / 2 + u * 0.79;
    const high = y + h * t;
    out.box(t === 1 || t === 0.323 ? pale : stone, [x - half, low, -5.19], [x + half, high, front + u], shade * tone, "-z");
    low = high;
  }
  const teeth = Math.round(width / 0.214);
  for (let i = 0; i < teeth; i++) {
    const u = x + width * ((i + 0.5) / teeth - 0.5);
    const chip = hash(i, Math.round(x), 2);
    out.block(stone, [u - 0.073, y + h * 0.697 + 0.021 * chip, front + 0.27], [0.14, 0, 0], [0, h * 0.1, 0], [0, 0, 0.23 - 0.04 * chip], shade);
  }
  if (front < -1) return;
  for (const s of sides) {
    for (let i = 0; i < 13; i++) {
      out.block(stone, [x + s * (width / 2 + 0.2), y + h * 0.7, front + 0.19 - 0.22 * i], [s * 0.18, 0, 0], [0, h * 0.1, 0], [0, 0, 0.139], shade * 0.93);
    }
  }
}

function garland(out: Builder, along: (u: number, y: number, z: number) => Vec3, width: number): void {
  const n = Math.round(width / 0.34);
  for (let i = 0; i < n; i++) {
    const u = width * ((i + 0.5) / n - 0.5);
    const h = 0.06 * cos(u * tau * 2 / width);
    const s = u > 0 ? 1 : -1;
    const leaf = 0.11 + 0.06 * hash(i, n, 4);
    out.tube(stone, along(u - 0.2, h, 0.035), along(u + 0.2, h, 0.03), 0.078);
    for (const j of sides) {
      carving(out, along(u - s * 0.22, h, 0.025), along(u + s * 0.17, h + j * leaf, 0.057), 0.083, 0.086, i % 4 ? stone : pale, 1, 5);
    }
  }
}

function frieze(out: Builder): void {
  for (let i = -4; i <= 4; i++) {
    const x = i * 1.68 + 0.06;
    if (i % 2) {
      out.turned(pale, [[0.17, 14.7], [0.056, 14.77], [0.07, 14.88], [0.18, 15], [0.16, 15.13], [0.09, 15.21], [0.18, 15.29]], x, 0.96, 9);
      for (const s of sides) scroll(out, (u, v, w) => [x + s * 0.18 + u, 15.13 + v, 1.003 + w], 0.095, s, 11);
    } else {
      for (const s of sides) {
        scroll(out, (u, v, w) => [x + s * 0.235 + u, 15.02 + v, 0.995 + w], 0.3, s);
        carving(out, [x, 14.83, 0.985], [x + s * 0.64, 14.95, 1.02], 0.084, 0.104, stone);
        carving(out, [x + s * 0.39, 15.26, 0.98], [x + s * 0.73, 15.05, 1.014], 0.095, 0.095, pale);
      }
    }
  }
}

// The lower gable has two rakes. Each upper pavilion keeps just the outer slope.
function rake({ out, full }: Draw, outer: number, inner: number, y: number, z: number, upper: boolean): void {
  const dx = inner - outer;
  const rise = upper ? 1.8 : 2;
  const a: Vec3 = [outer, y, z], b: Vec3 = [inner, y, z], c: Vec3 = [inner, y + rise, z];
  const back = -4.95;
  const p: Vec3 = [outer, y, back], q: Vec3 = [inner, y, back], t: Vec3 = [inner, y + rise, back];
  if (dx > 0) {
    out.tri(stone, a, b, c, 0.89);
    if (full) out.tri(rock, q, p, t);
    out.quad(stone, a, c, t, p);
    if (upper) out.quad(stone, b, q, t, c, 0.83);
  } else {
    out.tri(stone, b, a, c, 0.89);
    if (full) out.tri(rock, p, q, t);
    out.quad(stone, c, a, p, t);
    if (upper) out.quad(stone, q, b, c, t, 0.83);
  }
  if (!full) return;
  const layers: Triple[] = [[-0.74, 0.072, 0.1], [-0.49, 0.09, 0.16], [-0.36, 0.17, 0.23], [-0.21, 0.13, 0.34], [-0.102, 0.105, 0.29], [-0.02, 0.091, 0.435]];
  for (const [offset, h, depth] of layers) {
    const start = Math.max(0, -offset / rise - 0.03);
    const end = upper ? 1 + offset * 0.11 : 1;
    out.block(offset === -0.102 ? deep : pale, [outer + dx * start, y + rise * start + offset - h / 2, z - 0.03], [dx * (end - start), rise * (end - start), 0], [0, h, 0], [0, 0, depth + 0.03], offset < -0.25 ? 0.91 : 1);
    if (upper) {
      out.block(stone, [outer + dx * end, y - 0.015, z - 0.03], [-Math.sign(dx) * h, 0, 0], [0, rise * end + offset, 0], [0, 0, depth + 0.025], 0.95);
    }
  }
  const n = Math.round(abs(dx) / 0.209);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    if (rise * u < 0.73 || (upper && u > 0.917)) continue;
    out.block(stone, [outer + u * dx - 0.07, y + u * rise - 0.7, z - 0.01], [0.14, 0.14 * rise / dx, 0], [0, 0.16, 0], [0, 0, 0.19], 0.94);
  }
  if (upper) {
    for (let i = 0; i < 4; i++) out.block(stone, [inner - 0.62 * Math.sign(dx), y + i * 0.21, z], [Math.sign(dx) * 0.16, 0, 0], [0, 0.142, 0], [0, 0, 0.17]);
  } else {
    const s = Math.sign(dx);
    for (let i = 0; i < 5; i++) {
      const size = 0.376 - i * 0.059;
      const x = inner - s * (0.7 + i * 0.66);
      scroll(out, (u, v, w) => [x + u, y + size + 0.06 + v, z - 0.009 + w], size, s);
      carving(out, [x + 0.27 * s, y + 0.019, z], [x - 0.42 * s, y + size, z + 0.016], size * 0.32, 0.11, pale);
    }
  }
}

// The broken surfaces run back into the relief at the shoulders and knees.
function remnant(out: Builder, at: (u: number, h: number, w: number) => Vec3, s: number,
  sections: readonly (readonly [number, number, number, number, number])[], salt: number, tone = 1, n = 13): void {
  const rows = sections.map(([u, h, w, r, d], i) => Array.from({ length: n }, (_, j): Vec3 => {
    const a = j * tau / n * s;
    const bite = hash(i, j, salt) ** 4;
    const rough = 1.02 - 0.27 * bite + 0.068 * sin(a * 3 + i * 0.63);
    return at(u + r * rough * sin(a), h + 0.069 * (hash(j, i, salt + 8) - 0.5), w + d * rough * cos(a));
  }));
  out.skin(stone, rows, { shade: (i, j) => tone * (0.83 + 0.21 * hash(i, j, salt + 1)) });
  for (const i of [0, rows.length - 1]) {
    const [u, h, w] = sections[i]!;
    for (let j = 0; j < n; j++) {
      const a = rows[i]![j]!, b = rows[i]![(j + 1) % n]!;
      out.tri(i ? stone : deep, at(u, h + (i ? 0.027 : -0.019), w), i ? a : b, i ? b : a, tone);
    }
  }
}

function eagle({ out, full }: Draw, x: number, y: number, z: number, s: number): void {
  if (!full) {
    out.turned(stone, [[0.83, y], [0.56, y + 1.04], [0, y + 1.35]], x, z, 4);
    return;
  }
  out.box(pale, [x - 0.87, y, z - 0.89], [x + 0.87, y + 0.16, z + 0.59]);
  const at = (u: number, h: number, w: number): Vec3 => [x + s * u, y + h, z + w];
  const seed = 14 + 3 * s;
  remnant(out, at, s, [
    [0.06, 0.13, -0.19, 0.67, 0.46], [0.09, 0.34, -0.14, 0.75, 0.55],
    [0, 0.59, -0.11, 0.69, 0.58], [-0.13, 0.82, -0.04, 0.61, 0.55],
    [-0.21, 1.02, 0, 0.49, 0.45], [-0.3, 1.16, 0.06, 0.34, 0.34],
    [-0.36, 1.26, 0.08, 0.29, 0.31], [-0.44, 1.36 + 0.05 * s, 0.11, 0.23, 0.2],
  ], seed, 1, 20);
  for (const side of sides) {
    const wing = (u: number, h: number, w: number): Vec3 => at(u, h, w * side);
    remnant(out, wing, s * side, [
      [0.68, 0.14, 0.38, 0.23, 0.16], [0.49, 0.32, 0.42, 0.37, 0.21],
      [0.29, 0.57, 0.48, 0.48, 0.23], [0.12, 0.79, 0.45, 0.46, 0.24],
      [0.02, 0.98, 0.39, 0.37, 0.2], [-0.09, 1.12, 0.31, 0.21, 0.15],
    ], seed + side, 0.96);
    for (let i = 0; i < 3; i++) {
      const u = i * 0.18;
      carving(out, wing(u - 0.25, 0.89 + 0.07 * i, 0.59), wing(0.45 + u, 0.17 + 0.09 * i, 0.55),
        0.09, 0.085, stone, 0.94, 5);
    }
    carving(out, wing(-0.39, 0.58, 0.13), wing(-0.58, 0.12, 0.31), 0.19, 0.22, stone, 0.93);
  }
}

// The torsos and the ridges in the skirts survive more clearly than the faces.
function relief({ out, full }: Draw, x: number, foot: number, z: number, scale: number, kind: "wing" | "dance" | "isis" | "rider", s: number): void {
  const wing = kind === "wing", dance = kind === "dance", rider = kind === "rider";
  const at = (u: number, h: number, w: number): Vec3 => [x + scale * u * s, foot + h * scale, z + w * scale];
  const tone = wing ? 0.77 : 0.98;
  const lump = (a: Triple, b: Triple, r: number, d: number, m: MaterialName = stone): void =>
    carving(out, at(...a), at(...b), r * scale, d * scale, m, tone, 8);
  if (!full) {
    const a = at(-0.39, 0, 0.08), b = at(0.39, 0, 0.08), c = at(0.46, 1.86, 0.19), e = at(-0.43, 1.86, 0.19);
    out.quad(stone, s > 0 ? a : b, s > 0 ? b : a, s > 0 ? c : e, s > 0 ? e : c, 1.09);
    out.tri(stone, s > 0 ? e : c, s > 0 ? c : e, at(0.04, 2.43, 0.09), 1.09);
    return;
  }
  if (rider) {
    remnant(out, at, s, [
      [0.08, 0, 0, 0.26, 0.08], [0.11, 0.32, -0.02, 0.41, 0.1], [0.13, 0.59, 0, 0.39, 0.12],
      [0.12, 0.83, 0.04, 0.42, 0.21], [-0.04, 1.07, 0.08, 0.45, 0.27], [-0.12, 1.24, 0.13, 0.43, 0.35],
      [-0.08, 1.47, 0.19, 0.41, 0.41], [-0.18, 1.72, 0.17, 0.39, 0.43], [-0.15, 1.92, 0.14, 0.46, 0.41],
      [-0.09, 2.14, 0.13, 0.36, 0.37], [-0.16, 2.27, 0.09, 0.27, 0.28],
      [-0.19, 2.42 + s * 0.11, 0.08, 0.17, 0.22],
    ], 39 + s, 0.97, 19);
    remnant(out, at, s, [
      [0.38, 0.58, 0, 0.37, 0.09], [0.39, 0.94, 0.04, 0.51, 0.23],
      [0.31, 1.07, 0.14, 0.74, 0.36], [0.46, 1.29, 0.12, 0.76, 0.47],
      [0.58, 1.46, 0.14, 0.62, 0.45], [0.71, 1.68, 0.15, 0.48, 0.42],
      [0.72, 1.86, 0.18, 0.39, 0.44], [0.74, 2.09, 0.16, 0.35, 0.39],
      [0.84, 2.23, 0.14, 0.33, 0.27], [0.89, 2.34 - s * 0.08, 0.12, 0.18, 0.21],
    ], 21 + s, 0.99, 18);
    lump([0.78, 2.19, 0.12], [1.29, 1.84 + 0.09 * s, 0.2], 0.24, 0.27);
    lump([-0.27, 1.84, 0.34], [0.06, 1.15, 0.41], 0.19, 0.18);
    for (let j = 0; j < 6; j++) {
      lump([0.88, 2.21 - j * 0.104, 0.38], [0.42 + 0.055 * sin(j), 1.98 - j * 0.12, 0.52], 0.087, 0.094);
    }
    return;
  }
  if (dance || wing) {
    const d = wing ? 0.64 : 1;
    remnant(out, at, s, [
      [0.12, 0, 0, 0.16, 0.08], [0.16, 0.27, 0.009, 0.09, 0.091], [0.14, 0.51, 0.02, 0.13, 0.11],
      [0.19, 0.74, 0.06, 0.21, 0.16], [0.12, 0.94, 0.1, 0.29, 0.22],
      [0, 1.06, 0.12, 0.43, 0.26], [-0.01, 1.18, 0.16, 0.55, 0.32 * d],
      [-0.05, 1.34, 0.14, 0.49, 0.39 * d], [-0.02, 1.53, 0.11, 0.42, 0.35 * d],
      [0.07, 1.67, 0.08, 0.34, 0.32 * d], [0.13, 1.86, 0.06, 0.28, 0.24 * d],
      [0.08, 2.03, 0.03, 0.27, 0.15], [0.12, 2.18 + s * 0.08, 0.01, 0.12, 0.11],
    ], 54 + s + (wing ? 4 : 0), tone, 18);
    for (const side of sides) {
      for (let k = 0; k < 4; k++) {
        const tip = wing ? 2.41 - k * 0.19 : 1.62 - k * 0.095 + side * 0.07;
        lump([side * 0.24, 1.67 - 0.11 * k, 0.04],
          [side * (0.95 + 0.14 * sin(k * 1.4 + s)), tip, 0.007], 0.081, 0.103);
      }
    }
    if (dance) {
      lump([-0.72, 2.71, 0], [0.76, 2.67, 0.03], 0.085, 0.16);
      lump([0.31, 2.69, 0.08], [0.19, 2.15, 0.03], 0.14, 0.13);
      lump([-0.32, 1.66, 0.19], [-0.53, 1.28, 0.26], 0.126, 0.13);
    }
    return;
  }
  const pose: Triple[] = [
    [0.03, 0, 0.45], [0.12, 0.19, 0.39], [0.11, 0.68, 0.34],
    [0.05, 1.03, 0.39], [-0.08, 1.39, 0.4], [-0.04, 1.69, 0.32],
    [0.05, 2.02, 0.43], [0.07, 2.21, 0.39], [0.05, 2.31, 0.18], [0.09, 2.56, 0.21], [0.1, 2.72, 0.04],
  ];
  const rows = pose.map(([u, h, w], i) => Array.from({ length: 20 }, (_, j): Vec3 => {
    const a = j * tau / 20 * s;
    const fold = 1 + 0.13 * sin(7 * a + h * 2) + 0.11 * hash(i, j, 3);
    const depth = 0.23;
    return at(u + w * fold * sin(a), h + 0.073 * sin(3 * a + h), depth * (0.61 + fold * cos(a)));
  }));
  out.skin(stone, rows, { shade: (i, j) => tone * (0.91 + 0.09 * hash(i, j, 7)) });
  lump([-0.05, 2.23, 0.02], [0.13, 2.82, 0.03], 0.21, 0.22);
  for (let j = -3; j <= 3; j++) {
    lump([j * 0.087 - 0.06, 1.59, 0.29], [j * 0.126 + 0.12, 0.07, 0.31 - 0.013 * j * j], 0.076, 0.103);
  }
  for (const side of sides) {
    const elbow = side > 0 ? 1.79 : 1.58;
    lump([0.28 * side, 2.18, 0.09], [0.62 * side, elbow, 0.23], 0.145, 0.14);
    lump([0.59 * side, elbow + 0.11, 0.17], [(side > 0 ? 0.71 : 0.86) * side, side > 0 ? 2.31 : 1.27, 0.13], 0.112, 0.12);
  }
}

function pedestal({ out, full }: Draw, x: number, z: number, half: number, bottom: number, h: number): void {
  const steps: Pair[] = full ? [[0.36, 0.96], [0.45, 0.89], [0.76, 0.78], [0.81, 0.87], [0.86, 0.94], [0.9, 0.91], [0.95, 0.98], [1, 1.03]] : [[1, 0.91]];
  let low = bottom;
  for (const [t, w] of steps) {
    out.box(t === 1 ? pale : stone, [x - half * w, low, z - 1.05], [x + half * w, bottom + t * h, z + 0.81 * w],
      t === 0.81 ? 0.74 : 0.95, full ? "" : "-z -y");
    low = bottom + t * h;
  }
}

function plinth(out: Builder, s: number): void {
  const profile: Pair[] = [[0.6, 2.19], [0.83, 2.19], [0.87, 2.22], [0.93, 2.18], [0.93, 1.69],
    [1.09, 1.69], [1.12, 1.83], [1.21, 1.84], [1.25, 1.78], [1.25, -0.36]];
  const rows = profile.map(([y, z], i) => Array.from({ length: 38 }, (_, k): Vec3 => {
    const x = 1.96 + k * 12.04 / 37;
    const scar = clamp(0.77 * grain(s * x * 1.62, z * 4, 6) + 0.49 * hash(i, k, s + 3));
    return [s * x, y - (i && i < 9 ? 0.038 * scar : 0), z - (i === 9 ? 0 : 0.149 * scar)];
  }));
  for (let i = 1; i < rows.length; i++) {
    out.skin(i === 3 ? deep : i > 6 ? pale : stone, [rows[i - 1]!, rows[i]!],
      { closed: false, flip: s < 0, shade: (_, k) => 0.9 + 0.13 * grain(k * 0.58, i, s + 4) });
  }
  for (const k of [0, 37]) {
    const centre: Vec3 = [rows[0]![k]![0], 0.85, -0.36];
    for (let i = 1; i < rows.length; i++) {
      const a = rows[i - 1]![k]!, b = rows[i]![k]!;
      if ((s > 0) === (k === 0)) out.tri(stone, centre, a, b);
      else out.tri(stone, centre, b, a);
    }
    const a = rows[0]![k]!;
    const b: Vec3 = [a[0], 0.6, -0.36];
    if ((s > 0) === (k === 0)) out.tri(stone, centre, b, a);
    else out.tri(stone, centre, a, b);
  }
}

function porchWall(out: Builder, s: number): void {
  const inner = 0.1 + s * 2.3;
  const outer = 7.65 * s;
  const left = Math.min(inner, outer), right = Math.max(inner, outer);
  out.box(stone, [left, 1.25, -6.35], [right, 13.88, -4.17], 0.51);
  const reveal = inner + 0.095 * s;
  out.box(stone, [reveal - 0.095, 1.25, -4.2], [reveal + 0.095, 9.61, -3.98], 0.59);
  const point = (j: number, h: number): Vec3 => {
    const x = mix(left, right, j / 10);
    const y = h + Math.min(1, h - 1.25, 13.88 - h) * (0.17 * sin(x + h * 0.4) + 0.066 * sin(x * 4 - h));
    const pit = clamp((grain(x * 4, y * 5, 9) - 0.38) * 2);
    return [x, y, -4 + 0.038 * grain(x * 2, y, 4) - 0.113 * pit];
  };
  sandstone(out, stone, 10, 1.25, 13.88, 0.49, [[2.88, 0.11, deep], [3.13, 0.052, rock],
    [5.02, 0.19, rock], [8.71, 0.09, deep], [9.17, 0.057, pale], [11.72, 0.14, rock]],
    point, (_, [x, y]) => 0.76 - 0.19 * clamp((y - 7.2) / 6) + 0.1 * grain(2.67 * x, 2.1 * y, 16));
  for (const [y, top, front] of [[1.25, 1.57, -3.71], [1.57, 1.75, -3.79], [1.75, 2.14, -3.91],
    [2.14, 2.21, -3.83], [2.21, 2.27, -3.88]] as const) {
    out.box(stone, [left, y, -4.2], [right, top, front], y === 1.57 ? 0.56 : 0.73, "-z");
  }
  for (let i = 0; i < 73; i++) {
    const x = s * (3.29 + 3.83 * hash(i, 4, s + 3));
    const y = 2.39 + 8.45 * hash(i, s + 5, 3) ** 1.6;
    const r = 0.014 + 0.061 * hash(i, 25, 2);
    const z = -3.961;
    const a: Vec3 = [x - r, y, z], b: Vec3 = [x + r, y + 0.21 * r, z];
    out.tri(deep, a, b, [x - 0.3 * r, y + r, z - 0.034], 0.41);
    out.tri(stone, b, a, [x, y - r * 0.54, z - 0.045], 0.91);
  }
  const jamb = s * 7.54;
  for (const [z, depth] of [[-3.96, 0.27], [-1.12, 0.32]] as const) {
    out.box(stone, [jamb - 0.28, 1.25, z], [jamb + 0.28, 7.82, z + depth], 0.73);
    for (const offset of [0.03, depth - 0.08])
      out.box(stone, [jamb - 0.33, 1.25, z + offset], [jamb + 0.33, 7.81, z + offset + 0.05], 0.83);
  }
  for (const [y, h, width] of [[7.48, 0.28, 0.23], [7.76, 0.07, 0.34], [7.83, 0.2, 0.29], [8.03, 0.14, 0.42]] as const)
    out.box(stone, [jamb - width, y, -3.99], [jamb + width, y + h, -0.74], 0.69);
}

function porch(d: Draw): void {
  const { out, full } = d;
  const hidden = full ? "" : "-z -y -x +x";
  out.box(rock, [-15, 0, -6.4], [15, 0.35, 6.7], 1, hidden);
  out.box(stone, [-14.65, 0.35, -6.35], [14.65, 0.6, 5.85], 0.94, hidden);
  out.box(stone, [-14, 0.6, -6.35], [14, 1.25, -0.35], 0.72, hidden);
  for (const s of sides) {
    if (full) plinth(out, s);
    else {
      const x = s * 7.98;
      out.box(stone, [x - 6.02, 0.6, -0.36], [x + 6.02, 1.25, 1.91], 1, "-y -z");
    }
  }
  for (let i = 0; i < 5; i++) {
    out.box(stone, [-1.97, 0.6, -0.36], [1.97, 0.73 + 0.13 * i, 2.6 - 0.51 * i], 0.88 + 0.025 * i, full ? "" : "-y -z -x +x");
  }
  if (full) {
    for (let i = 0; i < 32; i++) {
      out.block(i % 7 ? stone : rock, [-14.4 + i * 0.9, 0.28, 5.84], [0.896, 0, 0], [0, 0.31, 0], [0, 0, 0.29 + 0.08 * hash(i, 5, 4)], 0.89 + 0.1 * hash(i, 4, 3));
    }
  }
  const inset = full ? "" : "-z -y +y -x +x";
  out.box(dark, [-2.24, 1.25, -6.35], [2.44, 9.64, -6.17], 0.31, inset);
  out.box(stone, [-2.2, 9.6, -6.35], [2.4, 13.88, -4], 0.48, inset);
  out.box(dark, [-0.6, 11.19, -4.02], [0.8, 12.46, -3.95], 0.69, inset);
  for (const s of sides) {
    if (full) porchWall(out, s);
    else {
      const centre = 0.1 + s * 4.99;
      out.box(stone, [centre - 2.69, 1.25, -6.35], [centre + 2.69, 13.88, -4], 0.62, "-z +y -y");
    }
    const u = 0.1 + 2.67 * s;
    out.box(stone, [u - 0.37, 1.25, -4.05], [u + 0.37, 10.31, -3.68], 0.65, full ? "" : "-z -y +y");
    if (full) {
      for (let j = 0; j < 3; j++) {
        const x = u + s * (0.08 + 0.14 * j);
        out.stick(stone, [x, 1.25, -3.66], [x, 10.3, -3.66], 0.09, 0.12 + 0.04 * j, [1, 0, 0], 0.77);
      }
    }
    const wall = 10.56 * s;
    const jamb = 7.54 * s;
    if (full) {
      const pier = (a: number, b: number, y: number, top: number, back: number, front: number): void =>
        out.box(stone, [s > 0 ? a : -b, y, back], [s > 0 ? b : -a, top, front], 0.91);
      pier(8.84, 13.55, 1.25, 7.52, -5.04, -0.5);
      pier(7.57, 8.84, 1.25, 7.52, -5.04, -3.69);
      pier(7.57, 8.84, 1.25, 7.52, -1.12, -0.5);
      pier(7.57, 13.55, 7.52, 13.85, -5.04, -0.5);
      out.box(dark, [jamb + s * 1.3 - 0.06, 1.25, -3.7], [jamb + s * 1.3 + 0.06, 7.52, -1.11], 0.43);
    } else {
      out.box(stone, [wall - 2.99, 1.25, -5.04], [wall + 2.99, 13.85, -0.5], 0.91, "-z +y -y");
    }
    pedestal(d, 10.18 * s, -0.47, 1.66, 2.83, 0.7);
    relief(d, s * 10.85, 3.52, -0.45, 1.49, "rider", -s);
  }
  out.box(stone, [-2.95, 9.6, -4.03], [3.15, 10.34, -3.65], 0.63, full ? "" : "-z +y");
  out.box(stone, [-3.21, 10.34, -4.07], [3.41, 11.21, -3.45], 0.69, full ? "" : "-z");
  if (full) {
    for (const [y, w] of [[9.71, 3.08], [10.13, 3.21], [10.29, 3.28], [10.9, 3.4], [11.14, 3.56]] as const)
      out.box(stone, [0.1 - w, y, -3.85], [0.1 + w, y + 0.117, -3.23], 0.75);
    for (let i = -14; i <= 14; i++) out.block(stone, [i * 0.22, 10.76, -3.5], [0.15, 0, 0], [0, 0.16, 0], [0, 0, 0.21], 0.74);
    for (let i = -2; i <= 2; i++) out.box(deep, [i * 2.8 - 1.33, 13.62, -4.1], [i * 2.8 + 1.33, 13.86, -0.69], 0.61);
  }
  for (const x of [-12.6, -8, -3.2, 3.5, 7.8, 12.5]) column(d, x, 0, 0.775, true);
}

function attic(d: Draw): void {
  const { out, full } = d;
  cornice(d, 0, 25.47, -0.22, true, 0.85);
  cornice(d, 0.06, 15.97, 0.86, true);
  out.box(stone, [-12.85, 16.4, -5.23], [12.85, 18.8, -0.35], 0.92, full ? "" : "-z +y -y");
  out.box(pale, [-13.08, 18.61, -5.24], [13.08, 18.8, 0.9], 1, full ? "" : "-z");
  if (full) {
    frieze(out);
    out.box(stone, [-12.95, 18.33, -4.99], [12.95, 18.61, 0.56], 0.93);
    out.box(stone, [-12.9, 17.87, -0.49], [12.9, 17.94, -0.16], 0.98);
    for (let i = -18; i <= 18; i++) rosette(out, i * 0.689, 18.13 + 0.016 * sin(i), -0.338, 0.13 + hash(i, 3, 4) * 0.028);
  }
  for (const s of sides) {
    const x = s === 1 ? 12.5 : -12.6;
    cornice(d, x, 1.53, 0.78, true);
    rake(d, 0.06 + 9.07 * s, 0.06, 16.4, 1.09, false);
    pedestal(d, x - 0.37 * s, 0.28, 0.92, 16.4, 0.29);
    if (full) {
      const u = x - 0.39 * s;
      carving(out, [u - 1.01, 16.78, 0.34], [u + 0.93, 17.07, 0.36], 0.42, 0.42, stone);
      carving(out, [u + 0.48 * s, 16.6, 0.45], [u + 0.73 * s, 17.61, 0.35], 0.26, 0.3, pale);
      for (let j = 0; j < 3; j++) {
        carving(out, [u - 0.84 * s, 17.47 - 0.13 * j, 0.48], [u + 0.33 * s, 17.12 - 0.11 * j, 0.57], 0.14, 0.19);
        scroll(out, (a, b, w) => [s * (8.19 + j * 0.34) + a, 16.78 + 0.09 * j + b, 0.68 + w], 0.17, s, 12);
      }
      carving(out, [7.8 * s, 16.39, 0.31], [9.21 * s, 17.18, 0.42], 0.33, 0.39);
      carving(out, [0.07, 16.47, 1.08], [0.53 * s, 17.38, 1.17], 0.28, 0.28, pale);
    }
  }
  if (full) {
    carving(out, [0.06, 16.36, 1.18], [0.04, 17.86, 1.24], 0.4, 0.38);
    out.box(stone, [-0.85, 18.29, -0.54], [0.94, 18.76, 1.41]);
    for (let j = -3; j <= 3; j++) carving(out, [0.04, 18.58, 1.21], [j * 0.29, 19.55 - abs(j) * 0.19, 1.3], 0.141, 0.19, stone);
  }
}

// The two dressed shoulders narrow towards their broken tops. A deep joint crosses each above the rake.
function shoulder(out: Builder, x: number, s: number): void {
  const n = 24;
  const tiers: Pair[] = [[27.6, 0], [28.41, 0], [29.21, 0], [29.58, 0.018], [29.64, -0.12],
    [29.69, 0.045], [30.28, 0.018], [30.94, 0], [31.38, -0.022], [31.46, 0.035],
    [32.03, 0], [32.61, -0.016], [32.89, -0.031], [33.11, -0.11]];
  const front = tiers.map(([h, offset], i) => Array.from({ length: n + 1 }, (_, k): Vec3 => {
    const u = 2 * k / n - 1;
    const t = (h - 27.6) / 5.51;
    const edge = clamp((h - 32.58) / 0.53);
    const chip = 0.14 * grain(k * 0.46, s, 23) - 0.26 * hash(k, 8, s + 3) ** 4;
    const a = x + 2.84 * u - t * (0.42 * s + 0.49 * u) + edge * chip * u * 0.31;
    const y = h + clamp(h - 27.6) * (0.13 * u * s + 0.063 * grain(a * 0.93, h * 0.52, 11)
      + 0.021 * grain(k, s, 9)) + edge * chip;
    const z = -1.67 - 0.31 * t + offset * (0.73 + 0.38 * grain(a, h, 12))
      + 0.012 * grain(a * 1.17, h * 1.24, 3) - edge * 0.15 * hash(k, i, s + 2);
    return [a, y, z];
  }));
  const back = ([a, y]: Vec3): Vec3 => [a, y, -5.15];
  for (let i = 1; i < front.length; i++) {
    const low = front[i - 1]!, high = front[i]!;
    out.skin(i === 4 || i === 5 ? "petraRockRose" : "petraRockSalmon", [low, high], {
      closed: false,
      shade: (r, k) => {
        const [a, y] = (r ? high : low)[k]!;
        const wash = grain(a * 0.54, y * 1.25, 23) + 0.41 * grain(a * 1.18, y * 2.73, 34);
        return (i === 5 ? 0.82 : i === 4 ? 0.96 : 1.02 + 0.1 * clamp(y - 29.1)) + 0.15 * wash;
      },
    });
    for (const k of [0, n]) {
      const a = k ? low[k]! : high[k]!, b = k ? high[k]! : low[k]!;
      out.quad(stone, a, back(a), back(b), b, 1.11);
    }
    if (i !== 3 && i !== 6 && i !== 10) continue;
    for (const start of [2, 13, 19]) {
      const k = start + Math.floor(2.9 * hash(start, i, s + 5));
      const a = low[k]!, b = low[k + 1]!, c = high[k + 1]!, d = high[k]!;
      const mark = (u: number, v: number): Vec3 => {
        const axis = (j: number): number => u > v ? (1 - u) * a[j]! + (u - v) * b[j]! + v * c[j]!
          : (1 - v) * a[j]! + u * c[j]! + (v - u) * d[j]!;
        return [axis(0), axis(1), axis(2) + 0.003];
      };
      for (let l = 0; l < 5; l++) {
        const u = 0.06 + l * 0.142, v = 0.13 + 0.19 * hash(k, l, i);
        const rise = 0.24 + 0.23 * hash(i, k, l);
        out.quad(stone, mark(u, v), mark(u + 0.035, v), mark(u + 0.24, v + rise), mark(u + 0.22, v + rise), 1.17);
      }
    }
  }
  const top = front[front.length - 1]!;
  for (let k = 0; k < n; k++) {
    const a = top[k]!, b = top[k + 1]!;
    out.quad(stone, a, b, back(b), back(a), 1.08);
  }
}

function pavilion(d: Draw, s: number): void {
  const { out, full } = d;
  const inner = s < 0 ? -6.6 : 6.4;
  const outer = s < 0 ? -11.2 : 10.6;
  const x = (outer + inner) / 2;
  const width = abs(outer - inner) + 1.05;
  const hidden = full ? "" : "-z +y -y";
  out.box(stone, [x - width / 2, 18.8, -4.98], [x + width / 2, 25.8, -0.98], 0.92, hidden);
  out.box(stone, [4.23 * s - 1.98, 18.8, -5.16], [4.23 * s + 1.98, 25.8, -3.46], 0.69, hidden);
  cornice(d, 4.14 * s, 3.84, -2.66, false, 0.69);
  for (const u of [2.88, 5.68]) column(d, u * s, -3.04, 0.439, false, true);
  relief(d, s * 4.21, 19.24, -3.45, 1.13, "wing", -s);
  for (const u of [inner, outer]) column(d, u, -0.29, 0.533, false);
  pedestal(d, x, -0.38, 1.17, 18.8, 1.66);
  relief(d, x, 20.46, -0.955, 1.11, "dance", s);
  cornice(d, x, width, 0.32, false);
  const peak = inner - s * 1.21;
  const end = outer + s * 1.22;
  rake(d, end, peak, 27.6, 0.69, true);
  eagle(d, peak + 0.37 * s, 29.37, 0.21, s);
  if (!full) out.box("petraRockBlush", [x - 2.68, 27.6, -5.15], [x + 2.68, 33.11, -1.92], 1, "-z -y");
  if (full) {
    shoulder(out, x, s);
    garland(out, (u, h, w) => [x + u, 26.64 + h, 0.45 + w], width - 0.3);
    rosette(out, x, 26.64, 0.52, 0.24);
    const u = end - s * 0.49;
    out.box(stone, [u - 0.68, 27.68, -1.9], [u + 0.68, 28.04, 0.88]);
    carving(out, [u - 0.65, 27.98, 0.01], [u + 0.64, 28.58, 0.03], 0.61, 0.67, stone, 0.96, 10);
    for (let j = 0; j < 4; j++) carving(out, [u + j * 0.22 - 0.5, 27.94, 0.57], [u + j * 0.19 - 0.31, 28.71, 0.19], 0.19, 0.19);
  }
}

// The round entablature and the fluted cone share the centre of the tholos.
function tholos(d: Draw): void {
  const { out, full } = d;
  const x = -0.2, z = -2.39;
  const polar = (a: number, r: number, h: number): Vec3 => [x + r * sin(a), h, z + r * cos(a)];
  const n = full ? 56 : 8;
  out.turned(stone, [[2.37, 18.8], [2.34, 25.8]], x, z, n, () => 0.93);
  for (const s of sides) {
    column(d, x + s * 1.6, 0, 0.501, false);
    column(d, x + s * 2.74, -1.86, 0.47, false, true);
  }
  pedestal(d, x, 0.29, 0.92, 18.8, 1.66);
  relief(d, x, 20.45, 0.007, 1.095, "isis", 1);
  const profile: Pair[] = full ? [
    [0, 25.8], [3.25, 25.8], [3.25, 25.94], [3.33, 25.97], [3.33, 26.19],
    [3.38, 26.23], [3.38, 26.31], [3.46, 26.35], [3.46, 26.41], [3.35, 26.45],
    [3.35, 26.88], [3.48, 26.94], [3.49, 27.05], [3.55, 27.09], [3.55, 27.31],
    [3.77, 27.36], [3.79, 27.45], [3.7, 27.48], [3.9, 27.56], [3.9, 27.66],
  ] : [[0, 25.8], [3.32, 25.8], [3.4, 27.23], [3.9, 27.66]];
  out.turned(stone, profile, x, z, n, (i) => i === 0 ? 0.67 : i === 9 || i === 13 ? 0.82 : i % 3 === 0 ? 0.93 : 1);
  if (full) {
    garland(out, (u, h, w) => polar(u / 3.35, 3.35 + w, 26.66 + h), 11.8);
    for (let i = 0; i < 84; i++) {
      const a = i * tau / 84;
      out.block(pale, polar(a, 3.52, 27.094), [0.153 * cos(a), 0, -0.153 * sin(a)], [0, 0.219, 0], [0.19 * sin(a), 0, 0.19 * cos(a)], 0.94);
    }
    const courses: Triple[] = [[3.9, 27.66, 0], [3.76, 27.72, 0.16], [3.34, 27.78, 0.13], [1.32, 28.02, 0.065], [0.73, 28.09, 0.012], [0.46, 28.13, 0]];
    const roof = courses.map(([r, h, lift]) => Array.from({ length: 168 }, (_, j): Vec3 => {
      const v = (1 + cos(j * tau / 6)) / 2;
      return polar(j * tau / 168, r + lift * v, h + lift * v * 0.64);
    }));
    out.skin(stone, roof, { shade: (_, k) => 0.91 + 0.08 * cos(k * tau / 6) });
    for (let j = 0; j < 28; j++) {
      const a = j * tau / 28;
      carving(out, polar(a, 3.37, 27.78), polar(a, 4.105, 27.73 + 0.06 * sin(j)), 0.199, 0.174, pale, 0.96, 6);
      out.tube(pale, polar(a, 3.69, 27.82), polar(a, 0.69, 28.14), 0.092, 0.96);
    }
    capital(out, x, 28.06, z, 0.35, true);
  } else {
    out.turned(stone, [[3.9, 27.66], [0.47, 28.13], [0.66, 28.65]], x, z, n);
  }
  const urn: Pair[] = full ? [
    [0.53, 28.58], [0.74, 28.62], [0.75, 28.69], [0.61, 28.74], [0.64, 28.82],
    [0.84, 28.89], [1.07, 29.01], [1.24, 29.19], [1.3, 29.38], [1.27, 29.57],
    [1.16, 29.76], [0.95, 29.92], [0.69, 30.01], [0.59, 30.07], [0.61, 30.12],
    [0.76, 30.15], [0.79, 30.21], [0.71, 30.26], [0.51, 30.34], [0.24, 30.38],
    [0.18, 30.46], [0, 30.5],
  ] : [[0.63, 28.58], [1.3, 29.34], [0.83, 30.09], [0, 30.5]];
  out.turned(stone, urn, x, z, full ? 32 : 6, full ? (i, k) =>
    (i === 3 || i === 13 ? 0.84 : 1.1) + 0.15 * grain(k * 0.7, i * 0.61, 3) : undefined);
}

// Damp rises into the foot of the front, and the rain never washes under the cornices.
function weather(mesh: Mesh): Mesh {
  const red = (x: number, y: number): number => Math.max(
    clamp((5.8 + 2.2 * grain(x * 0.7, y * 0.6, 71) - y) / 4.6),
    0.55 * clamp(1 - abs(y - 12.4) / 1.3), 0.45 * clamp(1 - abs(y - 25.1) / 1.2));
  const steps: [number, Mesh["groups"][number]][] = [0.75, 0.48, 0.22].map((from, i) =>
    [from, { material: ["petraFoot", "petraFootMid", "petraFootFaint"][i] as MaterialName, positions: [], normals: [], shades: [], indices: [] }]);
  const out: Mesh = { groups: [] };
  for (const group of mesh.groups) {
    if (group.material !== stone && group.material !== pale) {
      out.groups.push(group);
      continue;
    }
    if (group.copies) {
      for (let i = 0; i < group.copies.length; i += 13) group.copies[i + 12]! *= 1 - 0.1 * red(group.copies[i + 9]!, group.copies[i + 10]!);
      out.groups.push(group);
      continue;
    }
    const kept: number[] = [];
    for (let t = 0; t < group.indices.length; t += 3) {
      const three = group.indices.slice(t, t + 3);
      const x = three.reduce((sum, i) => sum + group.positions[i * 3]!, 0) / 3;
      const y = three.reduce((sum, i) => sum + group.positions[i * 3 + 1]!, 0) / 3;
      const amount = abs(x) < 13.5 ? red(x, y) + 0.16 * grain(x * 2.3, y * 1.7, 72) : 0;
      const into = steps.find(([from]) => amount > from)?.[1];
      if (!into) {
        kept.push(...three);
        continue;
      }
      for (const i of three) {
        into.indices.push(into.shades.length);
        into.positions.push(...group.positions.slice(i * 3, i * 3 + 3));
        into.normals.push(...group.normals.slice(i * 3, i * 3 + 3));
        into.shades.push(group.shades[i]!);
      }
    }
    out.groups.push({ ...group, indices: kept });
  }
  out.groups.push(...steps.map(([, group]) => group).filter((group) => group.indices.length));
  return out;
}

function build(detail: Detail): Mesh {
  const d: Draw = { out: new Builder(), full: detail === "full" };
  cliff(d);
  porch(d);
  attic(d);
  for (const s of sides) {
    sockets(d, s);
    pavilion(d, s);
  }
  tholos(d);
  const mesh = d.out.done();
  if (!d.full) {
    for (const group of mesh.groups) {
      group.shades = group.shades.map((shade) => shade < 0.73 ? 0.62 : shade < 0.92 ? 0.85 : 1);
    }
  }
  return d.full ? weather(mesh) : mesh;
}

export const petraTreasury: Landmark = {
  id: "petra-treasury",
  name: { en: "The Treasury at Petra", ja: "ペトラの宝物殿" },
  place: { en: "Petra, Jordan", ja: "ヨルダン・ペトラ" },
  year: 40,
  height,
  heightSource: { en: "English Wikipedia: 39.1 m high and 25.3 m wide", ja: "ウィキペディア英語版：高さ39.1m、幅25.3m" },
  at: { lon: 35.45154, lat: 30.32208 },
  turn: 285,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Susanahajer, Azurfrog and Kfoulk (CC BY-SA 3.0), Bernard Gagnon (CC BY-SA 4.0 and CC BY-SA 3.0), Daniel Case (CC BY-SA 3.0), Dosseman (CC BY-SA 4.0) and Graham Racher (CC BY-SA 2.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "Susanahajer、Azurfrog、Kfoulk（CC BY-SA 3.0）、Bernard Gagnon（CC BY-SA 4.0、CC BY-SA 3.0）、Daniel Case（CC BY-SA 3.0）、Dosseman（CC BY-SA 4.0）、Graham Racher（CC BY-SA 2.0）の写真（ウィキメディア・コモンズ）をなぞって作成。大きさはウィキペディア英語版によります",
    },
    basedOn: {
      en: "Al-Khazneh as seen from the Siq, with six columns below, two half pediments flanking the round shrine and its urn above, and rows of footholds in the sandstone",
      ja: "シーク（細い谷）から見たエル・ハズネ。下には6本の柱が並び、上には壺をのせた円形のお堂があり、その両側に半分の形の破風があります。砂岩の崖には足をかける穴が並んでいます",
    },
  },
  tags: ["monument", "temple", "tomb", "jordan"],
  status: "real",
  setting: { surroundings: "rock", light: "flood", lamp: "#d8813a" },
  build,
};
