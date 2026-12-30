import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";
import { add, cross as normal, hash, mix as between, scale, sub, unit } from "../vec.ts";

type Plan = [number, number];
type Face = (fraction: number, y: number, relief: number) => Vec3;
type Opening = [centre: number, foot: number, head: number];
type Wall = "end" | "lights" | "entry" | "plain";

const height = 333;
const granite = "machuPicchuGranite";
const quartz = "machuPicchuQuartz";
const grey = "machuPicchuGrey";
const joint = "machuPicchuJoint";
const rock = "machuPicchuRock";
const earth = "machuPicchuEarth";
const turf = "machuPicchuTurf";
const grass = "machuPicchuGrass";
const moss = "machuPicchuMoss";
const scrub = "machuPicchuScrub";
const lichen = "machuPicchuLichen";
const foliage = "machuPicchuFoliage";
const darkRock = "machuPicchuDarkRock";
const forest = "machuPicchuForest";
const canopy = "machuPicchuCanopy";
const crag = "machuPicchuCrag";
const thatch = "machuPicchuThatch";

const point = (x: number, y: number, z: number): Vec3 => [x + 67, y + 54, z + 103];
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const length = (a: Plan, b: Plan) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const cross = (a: Plan, b: Plan, c: Plan) =>
  (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

// The houses stand at an angle to the flight of steps down to the lawns.
function court(u: number, v: number): Plan {
  return [Math.sqrt(0.75) * u - 0.5 * v, 0.5 * u + Math.sqrt(0.75) * v - 2];
}

function paving(out: Builder, plan: Plan[], y: number, material: MaterialName, shade = 1): void {
  const ring = plan.slice();
  while (ring.length > 2) {
    const i = ring.findIndex((b, k) => {
      const a = ring[(k + ring.length - 1) % ring.length]!;
      const c = ring[(k + 1) % ring.length]!;
      return cross(a, b, c) < -1e-8 && !ring.some(p =>
        p !== a && p !== b && p !== c &&
        cross(a, b, p) <= 0 && cross(b, c, p) <= 0 && cross(c, a, p) <= 0);
    });
    if (i < 0) break;
    const at = (k: number) => {
      const [x, z] = ring[(i + k + ring.length) % ring.length]!;
      return point(x, y, z);
    };
    out.tri(material, at(-1), at(0), at(1), shade);
    ring.splice(i, 1);
  }
}

function royalHouses(out: Builder): void {
  let seed = 1450;
  function random(): number {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function stone(): MaterialName {
    const r = random();
    return r < 0.09 ? lichen : r < 0.31 ? grey : r < 0.49 ? quartz : granite;
  }

  // Joints wander along the beds of the rougher stones. The foot of the houses
  // has much larger, closely fitted blocks.
  function courses(p: Face, span: number, low: number, high: number, pitch: number,
    width: number, relief: boolean, shade: number, dressed = false): void {
    out.quad(joint, p(0, low, 0), p(1, low, 0), p(1, high, 0), p(0, high, 0), shade);
    const rows = Math.max(1, Math.round((high - low) / pitch));
    const dy = (high - low) / rows;
    const phase = random() * 6;
    const edge = (j: number, t: number) => low + dy * (j + (j === 0 || j === rows ? 0 :
      (dressed ? 0.105 : 0.22) * Math.sin(phase + j * 4.3 + t * span * 1.85) +
      0.086 * Math.sin(phase + j * 2.1 - t * span * 0.86)));
    for (let row = 0; row < rows; row++) {
      const count = Math.max(1, Math.round(span / (width * (0.78 + random() * 0.46))));
      let left = 0;
      let upper = 0;
      for (let k = 1; k <= count; k++) {
        const right = k === count ? 1 : (k + (random() - 0.5) * 0.65) / count;
        const upperRight = k === count ? 1 : Math.max(k - 0.417, Math.min(k + 0.417,
          right * count + (random() - 0.5) * (dressed ? 0.32 : 0.49))) / count;
        const gap = (dressed ? 0.003 : 0.006) / span;
        const bed = dressed ? 0.003 : 0.006;
        const face = (s: number, h: number, d: number) => {
          const t = mix(mix(left, right, s), mix(upper, upperRight, s), h) + (1 - 2 * s) * gap;
          const y = mix(edge(row, t) + bed, edge(row + 1, t) - bed, h);
          return p(t, y, d);
        };
        const colour = dressed && random() < 0.46 ? quartz : stone();
        const tint = shade * (0.77 + 0.23 * random()) * (row === 0 && low < 9 ? 0.83 : 1);
        const depth = (dressed ? 0.024 : 0.038) * (0.53 + random());
        if (relief) {
          const cut = (dressed ? 0.084 : 0.2) * (0.32 + random());
          const reverse = random() < 0.5;
          const a = face(reverse ? 0 : cut, 0, 0.003);
          const b = face(reverse ? 1 - cut : 1, 0, 0.003);
          const c = face(1, reverse ? cut : 1 - cut, depth * 0.49);
          const d = face(reverse ? 1 : 1 - cut * 0.7, 1, 0.002);
          const e = face(reverse ? cut : 0, 1, 0.002);
          const f = face(0, reverse ? 1 - cut : cut, depth * 0.42);
          const peak = face(0.3 + random() * 0.4, 0.41 + random() * 0.28, depth);
          out.tri(colour, a, b, peak, tint * 0.84);
          out.tri(colour, b, c, peak, tint);
          out.tri(colour, c, d, peak, tint * 0.92);
          out.tri(colour, d, e, peak, tint);
          out.tri(colour, e, f, peak, tint * 0.96);
          out.tri(colour, f, a, peak, tint * 0.78);
        } else {
          out.quad(colour, face(0, 0, 0.003), face(1, 0, 0.004), face(1, 1, depth * 0.4), face(0, 1, 0.004), tint);
        }
        left = right;
        upper = upperRight;
      }
    }
  }

  function level(plan: Plan[], bottom: number, top: number, surface: MaterialName,
    dressed = false, cliff = plan.length): void {
    paving(out, plan, top, surface);
    for (let i = 0; i < plan.length; i++) {
      const a = plan[i]!;
      const b = plan[(i + 1) % plan.length]!;
      const span = length(a, b);
      const nx = (a[1] - b[1]) / span;
      const nz = (b[0] - a[0]) / span;
      const p: Face = (s, y, d) => point(mix(a[0], b[0], s) + d * nx, y, mix(a[1], b[1], s) + d * nz);
      if (i >= cliff) {
        const n = Math.ceil(span / 1.43);
        let foot = p(0, bottom, 0);
        let lip = p(0, top, 0);
        for (let j = 1; j <= n; j++) {
          const next = p(j / n, bottom, j === n ? 0 : random() * 0.58);
          const high = p((j === n ? j : j - random() * 0.46) / n, top, 0);
          const colour = random() < 0.44 ? darkRock : rock;
          out.tri(colour, foot, next, lip, 0.54 + random() * 0.29);
          out.tri(colour, next, high, lip, 0.68 + random() * 0.3);
          foot = next;
          lip = high;
        }
        continue;
      }
      const front = nz > 0.06 || nx > 0.76;
      courses(p, span, bottom, top, dressed ? 0.59 : front ? 0.39 : 0.46,
        dressed ? 1.16 : front ? 0.69 : 0.86, front || dressed, dressed ? 1 : 0.86, dressed);
      if (bottom > 0 && front && span > 2.2 && !dressed && (i < cliff - 7 || i >= cliff - 3)) {
        const w = Math.min(0.68, span * 0.12);
        out.quad(grass, p(0.074, bottom + 0.007, w), p(0.96, bottom + 0.007, w * 0.65),
          p(1, bottom + 0.012, 0), p(0, bottom + 0.012, 0), 0.69);
      }
      const n = Math.ceil(span / (dressed ? 1.12 : 0.67));
      for (let j = 0; j < n; j++) {
        const w = (dressed ? 0.31 : 0.16) + random() * 0.14;
        const l = j / n;
        const r = (j + 1) / n;
        const y = top + 0.009 + random() * 0.016;
        out.quad(!dressed && random() < 0.29 ? moss : stone(), p(l, top, 0), p(r, top, 0),
          p(r, y, -w), p(l, y, -w * 0.85), 0.77 + random() * 0.22);
      }
    }
  }

  function clump(x: number, y: number, z: number, rx: number, h: number, rz: number,
    material: MaterialName, sides: number): void {
    const rim: Vec3[] = [];
    const crown: Vec3[] = [];
    for (let i = 0; i < sides; i++) {
      const a = 2 * Math.PI * (i + 0.26 * random()) / sides;
      const dx = rx * Math.sin(a);
      const dz = rz * Math.cos(a);
      rim.push(point(x + dx, y, z + dz));
      crown.push(point(x + dx * (0.48 + 0.42 * random()), y + h * (0.43 + 0.49 * random()), z + dz * 0.63));
    }
    const tip = point(x - rx * 0.17, y + h, z + rz * 0.1);
    for (let i = 0; i < sides; i++) {
      const k = (i + 1) % sides;
      out.quad(material, rim[i]!, rim[k]!, crown[k]!, crown[i]!, 0.6 + random() * 0.35);
      out.tri(material, crown[i]!, crown[k]!, tip, 0.79 + random() * 0.21);
    }
  }

  function thicket(x: number, y: number, z: number, size: number): void {
    clump(x, y, z, size, size * 1.18, size * 0.82, scrub, 8);
    for (let j = 0; j < 7; j++) {
      const a = j * 2.4;
      const radius = Math.sqrt(j / 7);
      const w = size * (0.19 + random() * 0.28);
      const u = x + size * radius * Math.cos(a);
      const v = z + size * radius * Math.sin(a) * 0.84;
      const h = size * (1.24 - radius * 0.8);
      clump(u, y, v, w, h + w * (0.57 + random()), w * 0.89,
        random() < 0.43 ? scrub : random() < 0.8 ? foliage : moss, 6);
    }
  }

  // The broad lawn stops at a spine of exposed rock. Only the short fields
  // between that spine and the long stair descend in regular flights.
  const rises = [0, 1.49, 2.8, 4.43, 5.56, 7.14, 8.4];
  const runs = [19, 15.45, 12.28, 8.65, 6.1, 2.74, 0];
  const lawns: Plan[][] = [
    [[-44, -11], [-42, 0.3], [-39, 7.4], [-24.6, 13.2], [-20.8, 12.3], [-8.8, 16.5]],
    [[-42.9, -13], [-41.5, -3.2], [-38, 3.9], [-24.4, 9.8], [-20, 8.6], [-9.7, 12.5]],
    [[-41.5, -15], [-39, -8.4], [-35.3, -4.9], [-29.4, -3.1], [-28.1, -0.9],
      [-23, 0.6], [-23.6, 2.6], [-17.7, 4.1], [-17.8, 6.3], [-10.4, 9.3]],
    [[-40.7, -17.3], [-38.6, -11.9], [-33.5, -10.6], [-33, -7.1], [-26.7, -5.4],
      [-25.8, -3.2], [-19.6, -2.3], [-20, 0.6], [-14, 2.3], [-14.2, 4.6], [-10.3, 5.3]],
    [[-40.1, -19.4], [-37.8, -16.2], [-35, -15.5], [-34.8, -12.9], [-28.5, -11.4],
      [-27.8, -8.8], [-22.2, -7.6], [-21.3, -5.6], [-16.7, -4.3], [-16.9, -1.2], [-11.1, 2]],
    [[-39.4, -21.3], [-37.1, -20], [-35.6, -17.6], [-30, -15.7], [-29.7, -13.8],
      [-23.6, -11.3], [-22.6, -11.8], [-16.9, -8.3], [-16, -5.8], [-11.6, -3.3]],
  ];
  const stair = (z: number) => 0.59 * z - 0.18;
  const halfWidth = 1.09;
  for (let i = 0; i < 6; i++) {
    const y = rises[i]!;
    const top = rises[i + 1]!;
    const z = runs[i]!;
    const back = runs[i + 1]!;
    const t = z / 19;
    const left = lawns[i]!;
    const corner = [-0.6, -1.9, -2.1, -3.8, -4.3, -5.9][i]!;
    const x = stair(z);
    const u = stair(back);
    const plan: Plan[] = [
      ...left, [-8.9 + 3.1 * t, z - 1.82], [corner, z + 0.33],
      [x - halfWidth, z], [u - halfWidth, back], [u + halfWidth, back], [x + halfWidth, z],
      [x + 1.82, z - 0.23], [6.9 + 8.2 * t, z - 4.3], [8.5 + 7.9 * t, z - 8.6],
      [11.5 + 5.4 * t, -11.6 + 10 * t], [14.1 + 3.1 * t, -21.7 + 5.3 * t],
      [9.6 + 1.3 * t, -25.1 - 2.2 * t], [-9.5 + t, -35.5 - 2.3 * t],
      [-12.6, -35.8 - 3.1 * t], [-26.7 - t, -43.6 - 2.6 * t],
      [-30.4 - 1.8 * t, -42.3 - 2.6 * t], [-37.2 - 2.6 * t, -34.7 - 1.3 * t],
      [-40.1 - 3.9 * t, -26.8],
    ];
    const cliff = left.length + 9;
    level(plan, y, top, i === 2 || i === 4 ? grass : turf, false, cliff);
    const steps = Math.round((top - y) / 0.19);
    for (let j = 0; j < steps; j++) {
      const front = mix(z, back, j / steps);
      const rear = mix(z, back, (j + 1) / steps);
      const h = mix(y, top, (j + 1) / steps);
      const cut = 0.85 * (random() - 0.5);
      for (const [l, r] of [[-halfWidth, cut], [cut, halfWidth]] as const) {
        const fall = 0.012 * random();
        out.block(stone(), point(stair(rear) + l, y + fall, rear), [r - l, 0, 0], [0, h - y - fall, 0],
          [stair(front) - stair(rear), -fall, front - rear], 0.65 + 0.29 * random());
      }
      const slope: Vec3 = [stair(front) - stair(rear), (y - top) / steps, front - rear];
      out.block(stone(), point(stair(rear) + halfWidth, h, rear), [0.46, 0, 0],
        [0, 0.29 + 0.13 * random(), 0], slope, 0.82);
    }
    if (i > 0) {
      const ridge = -11.8 + 0.31 * z;
      const foot = z - 3.48;
      clump(ridge, y, foot, 2.26, top - y + (i === 3 ? 3.4 : 2.12), 2.72, rock, 9);
      if (i === 3 || i === 4) thicket(ridge + 0.88, top, foot, i === 3 ? 2.35 : 1.96);
      for (let j = 0; j < 9; j++) {
        const w = 0.43 + random() * 0.97;
        clump(ridge + random() * 4.5 - 2.25, y, foot + random() * 3.5 - 1.5,
          w, top - y + w * (0.7 + random()), w * 0.84, j % 3 ? rock : grey, 6);
      }
      if (i >= 2) thicket(ridge - 0.86, top, foot - 0.9, 0.64 + random() * 0.93);
      thicket(x + 1.88, top, z - 1.49, 0.54 + random() * 0.51);
    }
    for (let k = 0; k < plan.length; k++) {
      if (k >= left.length + 2 && k <= left.length + 6) continue;
      const a = plan[k]!;
      const b = plan[(k + 1) % plan.length]!;
      const span = length(a, b);
      const dx = (b[0] - a[0]) / span;
      const dz = (b[1] - a[1]) / span;
      for (let j = 0; j < span * (k >= cliff ? 0.22 : 0.57); j++) {
        const s = 0.06 + random() * 0.88;
        const w = 0.26 + random() * 0.48;
        const x = mix(a[0], b[0], s) + dz * w;
        const v = mix(a[1], b[1], s) - dx * w;
        if (k >= cliff) {
          const size = w * (1.26 + random());
          clump(x, y, v, size, top - y + random() * 1.29, size,
            random() < 0.52 ? rock : scrub, 5);
        } else {
          for (let blade = 0; blade < 4; blade++) {
            const u = x + random() * 0.24;
            const h = 0.048 + random() * 0.12;
            const tip = point(u + random() * 0.17 - 0.08, top + h, v + random() * 0.1);
            out.tri(blade % 2 ? moss : grass, point(u, top, v), point(u + 0.056, top, v), tip);
          }
        }
      }
    }
  }

  const east = 10.65;
  const west = 9.55;
  const yard = (l: number, r: number, f: number, b: number) =>
    [court(l, f), court(r, f), court(r, b), court(l, b)];
  level(yard(-43, -24, -0.9, -21.2), 8.4, west, grass, true);
  level(yard(-24, 1, 0, -23), 8.4, east, earth, true);

  function wall(a: Plan, b: Plan, base: number, h: number, thick: number, kind: Wall,
    rise = 0, ridgeWidth = 0.58, offset = 0): void {
    const span = length(a, b);
    const dx = (b[0] - a[0]) / span;
    const dz = (b[1] - a[1]) / span;
    const breadth = (y: number) => thick - 2 * Math.min(0.157, (y - base) * 0.046);
    const at = (u: number, y: number, side: number, d = 0) => {
      const n = side * (breadth(y) / 2 + d);
      return point(a[0] + dx * u - dz * n, y, a[1] + dz * u + dx * n);
    };
    function cap(l: number, r: number, y: number, up: boolean): void {
      const n = up ? Math.ceil((r - l) / 0.66) : 1;
      for (let j = 0; j < n; j++) {
        const u = mix(l, r, j / n);
        const v = mix(l, r, (j + 1) / n);
        const s = up ? 1 : -1;
        if (up && y === peak && rise === 0) {
          const lift = 0.024 + random() * (h < 2 ? 0.18 : 0.081);
          const width = breadth(y) + 0.026;
          out.block(stone(), at(u, y, 1, 0.013), [dx * (v - u), 0, dz * (v - u)],
            [0, lift, 0], [dz * width, 0, -dx * width], 0.85 + random() * 0.15);
        } else {
          out.quad(up ? stone() : granite, at(u, y, s), at(v, y, s), at(v, y, -s), at(u, y, -s),
            up ? 0.77 + random() * 0.23 : 0.53);
        }
      }
    }
    const eaves = base + h;
    const peak = eaves + rise;
    const half = span / 2;
    const margin = (y: number, side: number) => rise > 0 ?
      (half - ridgeWidth / 2 - side * offset) * Math.max(0, y - eaves) / rise : 0;
    const end = (u: number, v: number, low: number, high: number, s: number) => {
      const rake = low >= eaves && s * (v - u) < 0;
      const count = Math.max(1, Math.round((high - low) / (rake ? 0.28 : 0.4)));
      for (let j = 0; j < count; j++) {
        const l = mix(u, v, j / count);
        const r = mix(u, v, (j + 1) / count);
        const y = mix(low, high, j / count);
        const top = mix(low, high, (j + 1) / count);
        if (rake) {
          const ledge = mix(l, r, 0.21 + 0.48 * random());
          out.quad(stone(), at(l, y, s), at(l, y, -s), at(ledge, top, -s), at(ledge, top, s), 0.87);
          out.quad(stone(), at(ledge, top, s), at(ledge, top, -s), at(r, top, -s), at(r, top, s), 0.95);
          for (const side of [1, -1]) {
            const a = at(l, y, side);
            const b = at(ledge, top, side);
            const c = at(r, top, side);
            out.tri(stone(), a, side === s ? b : c, side === s ? c : b, 0.89);
          }
        } else {
          out.quad(stone(), at(l, y, s), at(l, y, -s), at(r, top, -s), at(r, top, s),
            rake ? 0.95 : 0.43 + random() * 0.25);
        }
      }
    };
    function band(low: number, high: number, holes: Opening[] = []): void {
      let l = margin(low, -1);
      let m = margin(high, -1);
      for (let j = 0; j <= holes.length; j++) {
        const hole = holes[j];
        const r = hole ? hole[0] - hole[1] / 2 : span - margin(low, 1);
        const n = hole ? hole[0] - hole[2] / 2 : span - margin(high, 1);
        for (const s of [1, -1]) {
          const p: Face = (t, y, d) => {
            const f = (y - low) / (high - low);
            return at(mix(mix(l, m, f), mix(r, n, f), s === 1 ? t : 1 - t), y, s, d);
          };
          const exposed = s > 0 && (dz < 0.25 || dx > 0.4);
          courses(p, (r - l + n - m) / 2, low, high, exposed ? 0.36 : 0.45,
            exposed ? 0.63 : 0.78, exposed, s > 0 ? 1 : 0.66);
        }
        end(l, m, low, high, -1);
        end(r, n, low, high, 1);
        if (hole) {
          l = hole[0] + hole[1] / 2;
          m = hole[0] + hole[2] / 2;
          if (low > base) cap(r, l, low, true);
          cap(n, m, high, false);
          const over = low === base ? 0.28 : 0.18;
          out.block(stone(), at(n - over, high, 1, 0.068),
            [dx * (m - n + over * 2), 0, dz * (m - n + over * 2)],
            [0, low === base ? 0.29 : 0.21, 0], [dz * 0.14, 0, -dx * 0.14], 0.94);
        }
      }
    }
    if (kind === "lights") {
      const sill = base + h * 0.34;
      const lintel = base + h * 0.79;
      band(base, sill);
      band(sill, lintel, [0.225, 0.501, 0.774].map(t => [span * t, 0.64, 0.45]));
      band(lintel, eaves);
    } else if (kind === "entry") {
      const lintel = base + Math.min(2.05, h * 0.82);
      band(base, lintel, [[half, 1.26, 0.97]]);
      band(lintel, eaves);
    } else {
      band(base, eaves);
    }
    if (rise > 0) {
      if (rise > 1.75) {
        const sill = eaves + rise * 0.14;
        const head = eaves + rise * 0.43;
        band(eaves, sill);
        band(sill, head, [[half + offset * 0.45, 0.41, 0.295]]);
        const rows = Math.round((peak - head) / 0.29);
        for (let j = 0; j < rows; j++) {
          band(mix(head, peak, j / rows), mix(head, peak, (j + 1) / rows));
        }
      } else band(eaves, peak);
    }
    cap(margin(peak, -1), span - margin(peak, 1), peak, true);
  }

  function house(l: number, r: number, f: number, b: number, base: number, h: number,
    front: number, rear: number, reverse = false, across = false, crest = 0.58): void {
    const t = 0.78;
    const [a, c, d, e] = [court(l, f), court(r, f), court(r, b), court(l, b)];
    paving(out, [a, c, d, e], base + 0.012, earth, 0.58);
    if (across) {
      wall(c, d, base, h, t, "end", front, crest, -0.08);
      wall(e, a, base, h, t, "end", rear, crest * 0.83, 0.09);
      wall(court(l + 0.21, f - t / 2), court(r - 0.21, f - t / 2), base, h - 0.06, t, "lights");
      wall(court(r - 0.21, b + t / 2), court(l + 0.21, b + t / 2), base, h - 0.12, t, "entry");
    } else {
      wall(a, c, base, h, t, "end", front, crest, reverse ? -0.19 : 0.08);
      wall(d, e, base, h, t, "end", rear, crest * 0.76, -0.11);
      wall(court(r - t / 2, f - 0.24), court(r - t / 2, b + 0.24), base, h - 0.04, t, reverse ? "entry" : "lights");
      wall(court(l + t / 2, b + 0.24), court(l + t / 2, f - 0.24), base, h - 0.09, t, reverse ? "lights" : "entry");
    }
  }

  // The two tallest gables flank the row of three narrow windows above the stair.
  house(-4.98, 0.96, -0.41, -10.83, east, 2.85, 3.3, 3.21);
  house(-14.62, -9.31, -1.13, -10.94, east, 2.79, 2.64, 1.93, true, false, 1.07);
  house(-22.98, -17.65, -0.54, -10.38, east, 2.62, 2.92, 2.59, false, false, 1.58);
  house(-33.65, -24.73, -1.39, -6.66, west, 2.74, 2.96, 2.49, false, true, 0.49);
  house(-42.34, -34.81, -1.92, -6.95, west, 2.45, 2.72, 2.33, false, true, 0.76);
  house(-41.65, -32.3, -8.58, -13.17, west, 2.24, 2.68, 1.72, false, true);
  house(-30.47, -25.23, -8.46, -16.28, west, 2.53, 2.89, 2.08);
  house(-6.13, -0.72, -13.04, -21.69, east, 2.16, 1.31, 0.46, false, false, 1.47);
  house(-20.31, -14.81, -13.56, -22.02, east, 2.31, 2.23, 1.04, true);

  for (const [l, r, v, h] of [
    [-9.33, -4.96, -0.49, 2.62], [-17.68, -14.59, -1.16, 1.61],
    [-14.89, -6.02, -13.18, 2.33], [-14.94, -6.08, -21.63, 1.18],
    [-23.61, -20.28, -15.75, 1.34], [-42.2, -36.1, -14.56, 1.53],
    [-42.19, -34.74, -20.24, 0.93], [-34.74, -29.49, -20.24, 0.54],
    [-29.49, -24.57, -19.8, 1.37], [-34.52, -31.68, -15.9, 1.06],
  ] as const) {
    wall(court(l, v), court(r, v), l < -24 ? west : east, h, 0.69, h > 2 ? "entry" : "plain");
  }
  for (const [u, f, b, h] of [
    [-23.49, -11.98, -21.61, 0.92], [-10.49, -13.19, -21.57, 1.28],
    [-41.96, -14.32, -20.27, 1.23], [-36.45, -14.47, -20.22, 0.83],
    [-25.29, -16.23, -20.09, 1.61], [-31.74, -15.87, -20.27, 0.86],
  ] as const) wall(court(u, f), court(u, b), u < -24 ? west : east, h, 0.68, "plain");

  for (const [u, v, base, top, steps] of [[-7.15, 0, 8.4, east, 12], [-33.54, -0.9, 8.4, west, 6]] as const) {
    for (let j = 0; j < steps; j++) {
      const [x, z] = court(u - 0.81, v + j * 0.34);
      out.block(stone(), point(x, base, z), [1.62 * Math.sqrt(0.75), 0, 0.81],
        [0, (top - base) * (1 - j / steps), 0], [-0.17, 0, 0.34 * Math.sqrt(0.75)], 0.89);
    }
  }
  for (let j = 0; j < 6; j++) {
    const [x, z] = court(-24 - (j + 1) * 0.35, -13.64);
    out.block(grey, point(x, west, z), [0.35 * Math.sqrt(0.75), 0, 0.175],
      [0, (east - west) * (1 - j / 6), 0], [-0.83, 0, 1.66 * Math.sqrt(0.75)], 0.95);
  }
  for (const [u, v, base] of [[-39, -17, west], [-27, -18, west], [-12, -19, east], [-8.7, -15, east]] as const) {
    for (let j = 0; j < 16; j++) {
      const [x, z] = court(u + random() * 1.5 - 0.75, v + random() * 2 - 1);
      const w = 0.14 + random() * 0.37;
      clump(x, base, z, w, w * (0.54 + random()), w * 0.72, stone(), 5);
    }
  }
}

type Contour = [number, ...Plan[]];
const huayna: Contour[] = [
  [0, [-186, 0], [-154, 61], [-107, 100], [-51, 110], [-7, 152], [50, 119], [119, 89], [161, 62], [203, 0]],
  [63, [-151, 0], [-136, 48], [-91, 85], [-54, 98], [-16, 135], [27, 90], [101, 82], [146, 39], [168, 0]],
  [119, [-117, 0], [-111, 52], [-81, 72], [-59, 76], [-14, 114], [21, 80], [88, 77], [119, 43], [149, 0]],
  [157, [-103, 0], [-95, 46], [-74, 66], [-52, 63], [-11, 110], [18, 68], [79, 68], [110, 34], [133, 0]],
  [177, [-100, 0], [-90, 44], [-70, 62], [-54, 58], [-10, 101], [20, 58], [70, 61], [96, 27], [117, 0]],
  [196, [-96, 0], [-87, 37], [-69, 54], [-45, 54], [-8, 94], [19, 51], [52, 48], [67, 23], [79, 0]],
  [237, [-87, 0], [-82, 35], [-66, 47], [-43, 43], [-5, 83], [17, 48], [40, 42], [56, 22], [62, 0]],
  [251, [-84, 0], [-81, 31], [-65, 41], [-43, 40], [-6, 78], [15, 46], [33, 39], [43, 18], [49, 0]],
  [276, [-80, 0], [-76, 26], [-61, 40], [-43, 38], [-5, 62], [12, 42], [29, 32], [36, 14], [40, 0]],
  [301, [-71, 0], [-66, 23], [-55, 33], [-40, 32], [-8, 46], [8, 33], [20, 27], [27, 13], [30, 0]],
  [317, [-55, 0], [-52, 16], [-45, 24], [-35, 26], [-12, 32], [3, 25], [13, 20], [19, 9], [21, 0]],
  [327, [-45, 0], [-42, 9], [-37, 14], [-29, 17], [-17, 19], [-3, 17], [5, 12], [9, 7], [11, 0]],
  [331, [-36, 0], [-33, 4], [-30, 7], [-26, 8], [-19, 10], [-11, 8], [-6, 6], [-2, 4], [1, 0]],
];
const una: Contour[] = [
  [0, [-151, 0], [-122, 56], [-72, 70], [-22, 47], [9, 0]],
  [54, [-133, 0], [-111, 41], [-79, 48], [-40, 35], [-17, 0]],
  [98, [-121, 0], [-109, 31], [-89, 36], [-59, 26], [-33, 0]],
  [128, [-112, 0], [-105, 23], [-91, 26], [-72, 19], [-55, 0]],
  [141, [-104, 0], [-99, 12], [-91, 15], [-82, 12], [-72, 0]],
  [145, [-99, 0], [-96, 5], [-91, 7], [-87, 6], [-82, 0]],
];

const swell = (x: number) => Math.exp(-x * x);

function mountain(out: Builder, full: boolean, contours: Contour[], centre: number, top: number): void {
  const large = contours === huayna;
  const along = full ? 5 : 1;
  const up = full ? 2 : 1;
  const half = (contours[0].length - 2) * along;
  const width = 2 * half;
  const rings = contours.map(([y, ...front]) => {
    const rear: Plan[] = front.slice(1, -1).reverse().map(([x, z]) =>
      [x, -z * (large ? 0.93 + 0.12 * Math.sin(x / 31) : 1.74)]);
    return [...front, ...rear].map(([x, z]): Vec3 => [x, y, centre + z]);
  });
  const rows: Vec3[][] = [];
  const last = (rings.length - 1) * up;
  for (let j = 0; j <= last; j++) {
    const row = Math.min(Math.floor(j / up), rings.length - 2);
    const edge = (k: number) => between(rings[row][k], rings[row + 1][k], j / up - row);
    rows.push(Array.from({ length: width }, (_, i): Vec3 => {
      const k = Math.floor(i / along);
      const [x, y, z] = between(edge(k), edge((k + 1) % rings[0].length), i / along - k);
      const t = y / top;
      const u = (i <= half ? i : width - i) / half;
      const front = i < half;
      const extent = Math.sin(Math.PI * u);
      const depth = large ? 1 : 0.46;
      const cut = 23 * swell((u - 0.31 - 0.04 * t) / 0.046) * swell((t - 0.64) / 0.28)
        + 28 * swell((u - 0.51 + 0.08 * t) / 0.034) * swell((t - 0.39) / 0.19)
        + 19 * swell((u - 0.57 - 0.03 * t) / 0.039) * swell((t - 0.72) / 0.2)
        + 16 * swell((u - 0.79 + 0.09 * t) / 0.055) * swell((t - 0.34) / 0.23);
      const ledge = 9 * swell((t - 0.54 + 0.066 * u) / 0.037) * swell((u - 0.27) / 0.22)
        + 6 * swell((t - 0.82 - 0.03 * u) / 0.024) * swell((u - 0.54) / 0.18);
      const relief = Math.min(1, 6 * (1 - t)) * depth;
      const rough = 3.4 * Math.sin(x / 6 + y / 28) * Math.cos(y / 33 - z / 19)
        + 1.7 * Math.cos(z / 5 - x / 3 + y / 12);
      const lift = j === 0 ? 0 : relief * (3.7 * Math.sin(x / 18 + z / 25 + y / 39) + rough * 0.36);
      return [x + relief * 2.6 * Math.cos(z / 18 + y / 13) * (1 - extent), y + lift,
        z + extent * relief * (front ? ledge - cut + rough : 0.57 * cut - rough)];
    }));
  }
  const at = (j: number, i: number) => rows[Math.max(0, Math.min(last, j))][(i + width) % width];
  const slope = (j: number, i: number) => unit(normal(sub(at(j, i + 1), at(j, i - 1)), sub(at(j + 1, i), at(j - 1, i))));
  for (let j = 0; j < last; j++) {
    for (let i = 0; i < width; i++) {
      const a = at(j, i);
      const b = at(j, i + 1);
      const c = at(j + 1, i + 1);
      const d = at(j + 1, i);
      const n = unit(normal(sub(c, a), sub(d, b)));
      const corners = [slope(j, i), slope(j, i + 1), slope(j + 1, i + 1), slope(j + 1, i)];
      const [x, y, z] = between(a, c, 0.5);
      const t = y / top;
      const u = (i + 0.5) / half;
      const grain = Math.sin(x / 27 + z / 51) * Math.cos(y / 59) + 0.45 * Math.sin(x / 13 - y / 47 + z / 33);
      const ribs = swell((u - 0.19 - 0.045 * t) / 0.068) * swell((t - 0.65) / 0.31)
        + swell((u - 0.54 + 0.05 * t) / 0.061) * swell((t - 0.61) / 0.36)
        + swell((u - 0.68) / 0.045) * swell((t - 0.42) / 0.22);
      const steep = 1 - Math.abs(n[1]) * 0.37 - corners.reduce((s, v) => s + Math.abs(v[1]), 0) * 0.1575;
      const exposure = steep * 0.34 + 0.68 * ribs + grain * 0.052;
      const colour = exposure < 0.16 ? canopy : exposure < 0.39 ? forest :
        exposure < 0.55 ? "machuPicchuHeath" : exposure < 0.69 ? "machuPicchuOutcrop" : crag;
      out.quad(colour, a, b, c, d, 0.91 + 0.045 * grain);
      if (full) {
        const normals = out.group(colour).normals;
        corners.forEach((v, k) => {
          const smooth = unit(add(scale(v, 0.85), scale(n, 0.15)));
          const index = normals.length - 12 + k * 3;
          [normals[index], normals[index + 1], normals[index + 2]] = smooth;
        });
      }
    }
  }

  const crest = (i: number): Vec3 => {
    const [x, y, z] = between(at(last, i), at(last, -i), 0.5);
    return [x, mix(y, top, 1 - (2 * i / half - 1) ** 2), z];
  };
  for (const side of [1, -1]) {
    for (let k = 0; k < half; k++) {
      const i = side === 1 ? k : half - k;
      const a = at(last, side * i);
      const b = at(last, side * (i + side));
      if (k === 0) out.tri(canopy, a, b, crest(i + side));
      else if (k === half - 1) out.tri(canopy, a, b, crest(i));
      else out.quad(canopy, a, b, crest(i + side), crest(i));
    }
  }
  if (!large) return;
  for (const [y, start, end] of [[303, 2, 4], [308, 2, 5], [312, 3, 5], [318, 2, 4], [322, 3, 5]]) {
    if (!full && (y === 308 || y === 318)) continue;
    const lip = (i: number): Vec3 => {
      const j = rows.findIndex(row => row[i][1] >= y);
      const a = at(j - 1, i);
      const b = at(j, i);
      const [x, , z] = between(a, b, (y - a[1]) / (b[1] - a[1]));
      return [x, y, z + 1.8 + 0.5 * Math.cos(i / along * 3 + y)];
    };
    for (let i = start * along; i < end * along; i++) {
      const a = lip(i);
      const b = lip(i + 1);
      const toe: Vec3 = [0, -2.5, -1.2];
      const back: Vec3 = [0, 0, -3];
      out.quad(rock, add(a, toe), add(b, toe), b, a);
      out.quad(moss, a, b, add(b, back), add(a, back));
    }
  }
}

function outcrop(out: Builder, x: number, y: number, z: number, w: number, h: number,
  d: number, material: MaterialName): void {
  const base: Vec3[] = [];
  const rim: Vec3[] = [];
  for (const [u, v] of [[-1, 0.34], [-0.42, 1], [0.7, 0.74], [1, -0.19], [0.32, -1], [-0.73, -0.59]]) {
    base.push([x + u * w, y, z + d * v]);
    rim.push([x + (u * 0.61 - 0.15) * w, y + h * (0.69 + 0.31 * hash(x, v)), z + v * d * 0.68]);
  }
  for (let i = 0; i < rim.length; i++) {
    const k = (i + 1) % rim.length;
    out.quad(material, base[i], base[k], rim[k], rim[i], 0.84);
    if (i && k) out.tri(material, rim[0], rim[i], rim[k]);
  }
}

function fields(out: Builder, full: boolean): void {
  const tiers = full ? 28 : 10;
  const divisions = full ? 10 : 3;
  const path = (t: number) => 7 + 10 * t - 6 * Math.sin(4 * t) + 1.5 * Math.sin(15 * t) - 0.7 * Math.sin(27 * t);
  const run = (t: number) => t + 0.012 * Math.sin(16 * t) * Math.sin(Math.PI * t);
  const bank = (t: number, side: number, u: number): Vec3 => {
    const bend = Math.sin(t * Math.PI);
    const width = 84 + bend * (12 + 6 * side + 6 * Math.cos(13 * t + side)
      - 16 * swell((t - (side > 0 ? 0.34 : 0.6)) / 0.095)) - 37 * t ** 3;
    const x = mix(path(t) + side * 1.05, side * width, u);
    const z = 170 + run(t) * 245 - (bend * (24 + side * 9) + 23 * t) * u ** 2
      + bend * u * (9 * Math.sin(7 * u + side * 2 + t * 4) + 4 * Math.sin(12 * t + side) + 2.3 * Math.sin(15 * u - t * 5));
    return [x, 64 * (1 - t), z];
  };
  for (let j = 0; j < tiers; j++) {
    const t = j / tiers;
    const next = (j + 1) / tiers;
    const y = 64 * (1 - t);
    const low = 64 * (1 - next);
    for (const side of [-1, 1]) {
      for (let i = 0; i < divisions; i++) {
        const u = (side > 0 ? i : divisions - i) / divisions;
        const v = u + side / divisions;
        const a = bank(next, side, u);
        const b = bank(next, side, v);
        const l: Vec3 = [a[0], y, a[2]];
        const r: Vec3 = [b[0], y, b[2]];
        out.quad(j % 3 === 1 ? grass : turf, l, r, bank(t, side, v), bank(t, side, u),
          0.92 + 0.06 * Math.cos(u * 4 + t * 9 + side));
        out.quad(j % 3 ? grey : granite, a, b, r, l, 0.85 + 0.08 * Math.sin(7 * u + t * 8));
        if (full) {
          const edge = sub(r, l);
          out.pane(moss, l, edge, [0, 0.03, -0.46], 0.8);
          if (j < tiers - 1) out.pane(moss, [a[0], low + 0.03, a[2]], [0, 0, 0.65], edge, 0.78);
          for (let k = 0; k < 3; k++) {
            const p = between(l, r, hash(k, i, j) * 0.85);
            out.pane(lichen, [p[0], y - 0.28, p[2] + 0.02], scale(edge, 0.13), [0, 0.29, 0], 0.94);
          }
        }
      }
      const a = bank(t, side, 0);
      const b = bank(next, side, 0);
      const lip: Vec3 = [b[0], y, b[2]];
      out.tri(grey, a, side > 0 ? b : lip, side > 0 ? lip : b, 0.74);
    }
    const steps = full ? 12 : 1;
    for (let i = 0; i < steps; i++) {
      const a = mix(t, next, i / steps);
      const b = mix(t, next, (i + 1) / steps);
      const h = 64 * (1 - a);
      const front = bank(b, -1, 0);
      const rear = bank(a, -1, 0);
      const edge: Vec3 = [2.1, 0, 0];
      const tread: Vec3 = [front[0], full ? h : front[1], front[2]];
      if (full) out.pane(grey, front, edge, [0, h - front[1], 0], 0.63);
      out.pane(i % 3 ? granite : grey, tread, edge, sub(rear, tread), 0.85);
    }
  }

  for (const side of [-1, 1]) {
    const rim: Vec3[] = [];
    const count = full ? 32 : 5;
    for (let j = 0; j < count; j++) rim.push([side * 84, 52, -115 + 285 * j / count]);
    for (let j = 0; j <= tiers; j++) {
      const [x, , z] = bank(j / tiers, side, 1);
      rim.push([x, 52 * (1 - j / tiers), z]);
    }
    const ledges = full ? 6 : 2;
    const rows = full ? 6 : 1;
    const sections = rim.map(([x, y, z]) => {
      const gully = Math.sin(z / 24 + side) + 0.53 * Math.cos(z / 10) - 0.26 * Math.sin(z / 5);
      const spread = 21 + 6 * gully * Math.min(1, (z + 115) / 31);
      const section: Vec3[] = [];
      for (let i = 0; i <= ledges; i++) {
        const t = i / ledges;
        section.push([x + side * t * spread, y * (1 - 0.42 * t), z]);
      }
      for (let i = 1; i <= rows; i++) {
        const t = i / rows;
        const drift = Math.min(1, (z + 115) / 32);
        const run = 20 + drift * (7 * gully + 3 * Math.sin(z / 4 + side + t) + 4 * Math.sin(z / 36 + 3 * t));
        section.push([x + side * (spread + run * t), y * 0.58 * (1 - t), z]);
      }
      return section;
    });
    for (let j = 0; j < rim.length - 1; j++) {
      const l = side > 0 ? j + 1 : j;
      const r = side > 0 ? j : j + 1;
      const a = sections[l];
      const b = sections[r];
      if (j >= count) {
        const y = 64 * (1 - (j - count) / tiers);
        out.quad(rock, a[0], b[0], [b[0][0], y, b[0][2]], [a[0][0], y, a[0][2]]);
      }
      for (let i = 0; i < ledges; i++) {
        const c: Vec3 = [a[i + 1][0], a[i][1], a[i][2]];
        const d: Vec3 = [b[i + 1][0], b[i][1], b[i][2]];
        out.quad(i % 3 ? grass : turf, c, d, b[i], a[i]);
        if (a[i][1] === 0) out.tri(grey, a[i + 1], b[i + 1], d);
        else if (b[i][1] === 0) out.tri(grey, a[i + 1], b[i + 1], c);
        else out.quad(grey, a[i + 1], b[i + 1], d, c, 0.87);
      }
      for (let i = ledges; i < ledges + rows; i++) {
        const shade = Math.sin(rim[j][2] / 25 + side) + 0.45 * Math.sin(rim[j][2] / 9 + i / rows);
        out.quad(shade > 0.62 ? canopy : forest, a[i + 1], b[i + 1], b[i], a[i], 0.9 + 0.06 * shade);
      }
    }
    if (full) {
      for (const [t, w, h] of [[side > 0 ? 0.34 : 0.6, 16, 17], [0.79, 10, 12], [0.16, 7, 9]]) {
        const [x, y, z] = bank(t, side, 1);
        outcrop(out, x, y - 9, z, w, h + 3, w * 1.45, rock);
        outcrop(out, x - side * w * 0.64, y - 7, z + w * 0.55, w * 0.66, h, w, darkRock);
        outcrop(out, x - side * w * 0.33, y + h - 9, z, w * 0.49, 4, w * 0.6, scrub);
      }
    }
  }
}

function dwelling(out: Builder, full: boolean, x: number, y: number, z: number,
  angle: number, restored = false, w = 3.2, d = 5.2): void {
  const h = 2.2 + 0.95 * hash(x, y);
  const rise = restored ? 3.2 : 1.6 + 1.45 * hash(z, y);
  const dx = Math.cos(angle);
  const dz = Math.sin(angle);
  const p = (u: number, v: number, a: number): Vec3 => [x + u * dx - v * dz, y + a, z + v * dx + u * dz];
  const colour = hash(z, x) < 0.35 ? grey : granite;
  out.quad(restored ? earth : grass, p(-w, d, 0.03), p(w, d, 0.03), p(w, -d, 0.03), p(-w, -d, 0.03), 0.84);
  for (const s of [-1, 1]) {
    const v = s * d;
    const a = p(-s * w, v, h);
    const b = p(s * w, v, h);
    const peak = p(0, v, h + rise);
    out.tri(colour, a, b, peak);
    if (full) {
      const inner = v - s * 0.63;
      const l = p(-s * w, inner, h);
      const r = p(s * w, inner, h);
      const top = p(0, inner, h + rise);
      out.tri(grey, r, l, top, 0.86);
      out.quad(quartz, a, peak, top, l);
      out.quad(granite, peak, b, r, top);
      out.quad(colour, p(-s * w, v, 0), p(s * w, v, 0), b, a);
      out.quad(grey, p(s * w, inner, 0), p(-s * w, inner, 0), l, r, 0.76);
      const wall = (start: number, end: number, bottom: number) => {
        const u = s * w;
        const inside = u - s * 0.62;
        const near = s > 0 ? end : start;
        const far = s > 0 ? start : end;
        out.quad(colour, p(u, near, bottom), p(u, far, bottom), p(u, far, h), p(u, near, h), 0.92);
        out.quad(grey, p(inside, far, bottom), p(inside, near, bottom), p(inside, near, h), p(inside, far, h), 0.74);
        out.quad(granite, p(u, near, h), p(u, far, h), p(inside, far, h), p(inside, near, h));
      };
      if (s > 0) {
        wall(-d + 0.63, -0.69, 0);
        wall(0.69, d - 0.63, 0);
        wall(-0.69, 0.69, 1.93);
        for (const k of [-1, 1]) {
          const u = k < 0 ? w - 0.62 : w;
          const r = k < 0 ? w : w - 0.62;
          out.quad(grey, p(u, k * 0.69, 0), p(r, k * 0.69, 0), p(r, k * 0.69, 1.93), p(u, k * 0.69, 1.93), 0.68);
        }
      } else {
        wall(-d + 0.63, d - 0.63, 0);
        for (const t of [-0.54, 0, 0.54]) {
          const u = -w - 0.018;
          out.quad(joint, p(u, d * t - 0.36, 1), p(u, d * t + 0.36, 1),
            p(u, d * t + 0.23, h - 0.4), p(u, d * t - 0.23, h - 0.4), 0.55);
        }
      }
    } else {
      out.quad(colour, p(-s * w, v, 0), p(s * w, v, 0), b, a);
      out.quad(grey, p(s * w, v, 0), p(s * w, -v, 0), p(s * w, -v, h), b);
      out.quad(grey, p(s * w, -v, 0), p(s * w, v, 0), b, p(s * w, -v, h), 0.76);
    }
    if (restored) {
      const eave = s * (w + 0.7);
      out.quad(thatch, p(eave, v + s * 0.65, h - 0.42), p(eave, -v - s * 0.65, h - 0.42),
        p(0, -v - s * 0.65, h + rise + 0.28), p(0, v + s * 0.65, h + rise + 0.28));
    }
  }
}

function stairs(out: Builder, x: number, z: number, y: number, run: number, rise: number, width: number): void {
  const count = Math.ceil(rise / 0.21);
  const edge: Vec3 = [Math.sign(run) * width, 0, 0];
  for (let i = 0; i < count; i++) {
    const tread: Vec3 = [x - edge[0] / 2, y + rise * (i + 1) / count, z + run * i / count];
    out.pane(granite, tread, [0, 0, run / count], edge, 0.88);
    out.pane(grey, tread, edge, [0, -rise / count, 0], 0.77);
    for (const side of [-1, 1]) {
      const a = side === 1 ? add(tread, edge) : tread;
      const b = add(a, [0, 0, run / count]);
      const l = side === 1 ? b : a;
      const r = side === 1 ? a : b;
      out.quad(grey, [l[0], y, l[2]], [r[0], y, r[2]], r, l, 0.74);
    }
  }
}

function temples(out: Builder, full: boolean): void {
  const foot: Plan[] = [[-82, -34], [-69, -22], [-71, -16], [-58, -13], [-49, -13], [-35, -21],
    [-31, -38], [-24, -44], [-30, -61], [-46, -89], [-60, -81], [-65, -64], [-78, -57]];
  const shoulder: Plan[] = [[-69, -39], [-63, -34], [-64, -28], [-58, -27], [-50, -27], [-43, -30],
    [-42, -41], [-36, -45], [-38, -56], [-50, -74], [-60, -68], [-59, -57], [-68, -50]];
  const crown: Plan[] = [[-58, -44], [-56, -41], [-56, -38], [-55, -37], [-50, -37], [-44, -40],
    [-44, -45], [-41, -47], [-43, -55], [-49, -62], [-53, -59], [-54, -55], [-57, -54]];
  const levels = full ? [70, 72.7, 75, 78.3, 80.5, 83, 85.6, 89.1, 91.7, 93.9, 97] : [70, 77, 83, 90, 97];
  const rim = (y: number) => foot.map(([x, z], i): Plan => {
    const [u, v] = shoulder[i];
    const [a, b] = crown[i];
    if (y <= 83) return [mix(x, u, (y - 70) / 13), mix(z, v, (y - 70) / 13)];
    return [mix(u, a, (y - 83) / 14), mix(v, b, (y - 83) / 14)];
  });
  for (let j = 1; j < levels.length; j++) {
    const y = levels[j - 1];
    const top = levels[j];
    const ring = rim(y);

    for (let i = 0; i < ring.length; i++) {
      const [x, z] = ring[i];
      const [u, v] = ring[(i + 1) % ring.length];
      const cliff = i === 0 || i === 6 || i === 9 || (i === 5 && j < 5);
      out.quad(cliff ? rock : j % 3 ? grey : granite, [x, y, z], [u, y, v], [u, top, v], [x, top, z], 0.87);
      const material = j === levels.length - 1 ? earth : cliff ? lichen : grass;
      out.tri(material, [x, top, z], [u, top, v], [-51, top, -48]);
    }
    if (full) {
      const start = j === 1 ? -10.3 : rim(levels[j - 2])[3][1];
      stairs(out, -53, start, y, ring[3][1] - start, top - y, 2.1);
    }
  }
  if (full) {
    outcrop(out, -35, 70, -44, 10, 18, 12, rock);
    outcrop(out, -68, 70, -38, 12, 15, 14, darkRock);
    outcrop(out, -59, 70, -66, 8, 20, 13, rock);
    outcrop(out, -46, 82, -57, 6, 14, 10, grey);
  }
  for (const [x, z, w, d] of [[-54, -55, 1, 10], [-54, -55, 8, 1], [-49, -42, 5, 0.9], [-45, -49, 1, 7]]) {
    out.box(granite, [x, 97, z], [x + w, 98.3, z + d], 1, "-y");
  }
  out.box(rock, [-52, 97, -51], [-45, 98.4, -46], 1, "-y");
  out.box(grey, [-50, 98.4, -50], [-47, 99, -47], 1, "-y");
  out.box(granite, [-49, 99, -49], [-47.6, 100, -47.8], 1, "-y");

  // Three trapezoidal openings look east over the lawns.
  out.box(earth, [-74, 70, -10], [-28, 70.4, 34], 1, "-y");
  out.box(granite, [-32, 70.4, -5], [-30.6, 71.8, 19], 1, "-y");
  out.box(quartz, [-32, 74.1, -5], [-30.6, 74.9, 19], 1, "-y");
  for (let j = 0; j < 4; j++) {
    const z = -5 + j * 6.6;
    const a = z - (j ? 0.32 : 0);
    const b = z + 4.2 + (j === 3 ? 0 : 0.32);
    for (const x of [-32, -30.6]) {
      const l = x === -32;
      out.quad(granite, [x, 71.8, l ? z : z + 4.2], [x, 71.8, l ? z + 4.2 : z],
        [x, 74.1, l ? b : a], [x, 74.1, l ? a : b]);
    }
    out.quad(grey, [-32, 71.8, z + 4.2], [-30.6, 71.8, z + 4.2], [-30.6, 74.1, b], [-32, 74.1, b]);
    out.quad(grey, [-30.6, 71.8, z], [-32, 71.8, z], [-32, 74.1, a], [-30.6, 74.1, a]);
  }
  for (const [x, z, w, d, h] of [[-52, -5, 21, 1.2, 3.4], [-52, 18, 21, 1.2, 2.4],
    [-70, -9, 19, 1.3, 4], [-70, -8, 1.3, 14, 3.3], [-52, -8, 1.3, 14, 3.7],
    [-72, 21, 1.2, 12, 2.3], [-72, 32, 29, 1.2, 2.6]]) {
    out.block(granite, [x, 70.4, z], [w, 0, 0], [0, h, 0], [0, 0, d]);
  }

  // The Sun Temple wraps a granite outcrop with a semicircle of fitted stone.
  const arc = (i: number, r: number, h: number): Vec3 =>
    [-37 + r * Math.cos(i), h, 90 + r * Math.sin(i)];
  const count = full ? 24 : 8;
  for (let i = 0; i < count; i++) {
    const a = Math.PI * (i / count - 0.5);
    const b = Math.PI * ((i + 1) / count - 0.5);
    out.quad(rock, arc(b, 9, 70), arc(a, 9, 70), arc(a, 8, 73), arc(b, 8, 73));
    out.tri(earth, arc(b, 8, 73), arc(a, 8, 73), [-37, 73, 90]);
    const courses = full ? 7 : 1;
    for (let k = 0; k < courses; k++) {
      if (full && (i === 7 || i === 16) && k >= 2 && k <= 5) continue;
      const y = 73 + 3.85 * k / courses;
      const top = 73 + 3.85 * (k + 1) / courses;
      out.quad((k + i) % 3 ? granite : quartz, arc(b, 8, y), arc(a, 8, y), arc(a, 8, top), arc(b, 8, top));
      out.quad(grey, arc(a, 7, y), arc(b, 7, y), arc(b, 7, top), arc(a, 7, top), 0.71);
    }
    out.quad(quartz, arc(b, 8, 76.85), arc(a, 8, 76.85), arc(a, 7, 76.85), arc(b, 7, 76.85));
  }
  out.box(rock, [-47, 70, 82], [-37, 73, 98], 1, "-y");
  out.box(granite, [-47, 73, 82], [-46, 76.85, 98], 1, "-y");
  for (const z of [82, 97]) out.box(granite, [-46, 73, z], [-37, 76.85, z + 1], 1, "-y");
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  mountain(out, full, huayna, -282, height);
  mountain(out, full, una, -173, 146);

  const neck: Vec3[][] = [];
  const sections = full ? 10 : 1;
  for (let i = 0; i <= sections; i++) {
    const t = i / sections;
    const z = -115 - 135 * t;
    const w = full ? 84 - 39 * Math.sin(Math.PI * t) : 84;
    const y = full ? 52 + t * 29 : 52;
    const ridge = (u: number): Vec3 => [w * u, y + (full ? t * (hash(u, i) - 0.5) * 22 : 0), z];
    neck.push([[-w - 41, 0, z], [-w - 21, y * 0.58, z], ridge(-1), ridge(-0.4), ridge(0.16),
      ridge(0.61), ridge(1), [w + 21, y * 0.58, z], [w + 41, 0, z]]);
  }
  out.skin(forest, neck, { closed: false, shade: (j, i) => 0.74 + 0.26 * hash(i, j) });
  fields(out, full);

  function terrace(plan: Plan[], low: number, high: number, cover: MaterialName): void {
    const at = (i: number, y: number): Vec3 => [plan[i][0], y, plan[i][1]];
    for (let i = 0; i < plan.length; i++) {
      const k = (i + 1) % plan.length;
      out.quad(grey, at(i, low), at(k, low), at(k, high), at(i, high), 0.86);
      if (i && k) out.tri(cover, at(0, high), at(i, high), at(k, high));
    }
  }
  out.pane(grass, [-84, 52, 170], [168, 0, 0], [0, 0, -285]);
  terrace([[-84, -94], [-84, 35], [-25, 35], [-25, -94]], 52, 70, grass);
  terrace([[-84, 35], [-84, 125], [-25, 125], [-25, 35]], 52, 65, grass);
  terrace([[23, 50], [23, 125], [84, 125], [84, 50]], 52, 54, grass);
  terrace([[-84, 125], [-84, 170], [84, 170], [84, 125]], 52, 64, turf);

  const lawns = [
    [[-18, -94], [-15, -65], [-19, -41], [-17, -24]],
    [[-17, -24], [-20, 3], [-16, 29], [-19, 54]],
    [[-19, 54], [-16, 81], [-20, 106], [-17, 125]],
  ];
  const east = [
    [[15, -94], [20, -71], [18, -46], [20, -18]],
    [[20, -18], [17, 6], [21, 33], [16, 50]],
    [[16, 50], [19, 77], [15, 100], [19, 125]],
  ];
  for (let j = 0; j < lawns.length; j++) {
    const y = 54 + 4 * j;
    const left = lawns[j];
    const right = east[j];
    const flights = full ? 5 : 2;
    for (let i = 1; i < left.length; i++) {
      const [x, z] = left[i - 1];
      const [u, v] = left[i];
      const [a, b] = right[i - 1];
      const [c, d] = right[i];
      terrace([[x, z], [u, v], [c, d], [a, b]], 52, y, j === 1 ? grass : turf);
      for (let k = 0; k < flights; k++) {
        const t = k / flights;
        const next = (k + 1) / flights;
        const high = mix(y, 70 - 2 * j, next);
        terrace([[mix(x, -25, next), z], [mix(u, -25, next), v],
          [mix(u, -25, t), v], [mix(x, -25, t), z]], 52, high, grass);
      }
      terrace([[a, b], [c, d], [23, d], [23, b]], 52, y + 0.87, grass);
    }
    if (full) {
      const [l, r] = [left[3], right[3]];
      const x = j === 1 ? 10 : -6;
      const z = mix(l[1], r[1], (x - l[0]) / (r[0] - l[0]));
      stairs(out, x, z - 7, y, 7.3, j === 2 ? 2 : 4, 2.6);
    }
  }
  outcrop(out, -10, 58, 18, 3.1, 2.3, 3.9, rock);
  out.stick(darkRock, [8, 58, 32], [7.6, 63.3, 32], 0.56);
  outcrop(out, 7.6, 61.9, 32, 3.7, 4.8, 3.2, canopy);
  if (full) {
    for (let i = 0; i < 7; i++) {
      const x = 7.6 + 2.4 * Math.cos(2.4 * i);
      const z = 32 + 2.1 * Math.sin(2.4 * i);
      out.stick(darkRock, [7.8, 60.7, 32], [x, 63.8, z], 0.19);
      outcrop(out, x, 62.7, z, 1.8, 2.6 + hash(x, z), 1.9, i % 3 ? canopy : scrub);
    }
  }
  temples(out, full);

  // The last terrace turns with the back walls of the two royal courts.
  terrace([[23, 50], [23, 78], [40, 61], [40, 50]], 54, 62.38, grass);
  terrace([[40, 50], [40, 61], [84, 86.4], [84, 50]], 54, 62.38, grass);
  if (full) {
    royalHouses(out);
    stairs(out, 24.6, 107, 54, 18, 10, 1.9);
  } else {
    terrace([[25, 74], [25, 103], [78, 119], [84, 85], [40, 60]], 54, 62.4, grass);
    for (const x of [36, 47, 59, 69]) dwelling(out, false, x, 62.4, 86 + (x - 47) * 0.51, 0.49);
  }

  // A row ends at the next retaining wall. Its two ends can turn independently.
  type Row = [westZ: number, eastZ: number, level: number, rooms: number, yard?: number];
  function quarter(left: number, right: number, start: number, floor: number, rows: Row[]): void {
    let back = start;
    let far = start;
    let previous = floor;
    rows.forEach(([front, near, y, rooms, yard], j) => {
      const span = right - left;
      const west = left + 1.1 + 1.1 * Math.sin(j * 1.31 + start);
      const east = right - 1.3 - 1.2 * Math.cos(j * 1.67 + start);
      terrace([[left, back], [left, front], [right, near], [right, far]], floor, y, j % 3 === 1 ? grass : turf);
      const angle = Math.atan2(near - front + far - back, 2 * span);
      const end = left < 0 && back >= 62 && front <= 110 ? -48 : east;
      const division = (i: number) => mix(west, end, (i + (i && i < rooms ? 0.135 * Math.sin(i * 4 + j + start) : 0)) / rooms);
      for (let i = 0; i < rooms; i++) {
        if (i === yard || (!full && (i + 2 * j) % 5 !== 0)) continue;
        const l = division(i);
        const r = division(i + 1);
        const x = (l + r) / 2;
        const t = (x - left) / span;
        const a = mix(back, far, t);
        const b = mix(front, near, t);
        const z = mix(a, b, 0.5 + 0.08 * Math.sin(j + i * 0.7));
        const across = (j + 3 * i) % 7 === 2 && r - l > 8;
        const w = Math.min((r - l) * 0.4, 2.7 + hash(x, z) * 1.12);
        const d = Math.min((b - a) * 0.38, 4.2 + hash(z, x) * 1.39);
        dwelling(out, full, x, y, z, angle + 0.095 * Math.sin(j + i * 0.4)
          + (across ? Math.PI / 2 : i % 2 ? Math.PI : 0), false, w, across ? (r - l) * 0.41 : d);
      }
      if (full) {
        const path = yard ?? (j % 2 ? 2 : rooms - 2);
        const x = division(path);
        const edge = (u: number) => mix(front, near, (u - left) / span) - 0.48;
        for (const [l, r] of [[west, x - 1.25], [x + 1.25, end]]) {
          out.block(granite, [l, y, edge(l)], [r - l, 0, edge(r) - edge(l)],
            [0, 0.87 + hash(l, y), 0], [0, 0, 0.51], 0.92);
        }
        const step = j === 0 && start !== -94 ? 0 : y - previous;
        if (step) {
          const z = mix(back, far, (x - left) / span);
          const run = Math.sign(step) * Math.min(4, Math.abs(step) * 1.8);
          stairs(out, x, z - run, Math.min(previous, y), run, Math.abs(step), 1.6);
        }
      }
      previous = y;
      back = front;
      far = near;
    });
  }
  quarter(23, 84, -94, 52, [
    [-82, -78, 55, 5], [-70, -62, 56.7, 6, 2], [-53, -49, 58, 6], [-38, -36, 59.6, 5],
    [-24, -23, 58.5, 7, 4], [-8, -11, 60.2, 6], [8, 2, 61.8, 6, 1], [22, 17, 63, 6],
    [36, 32, 64.4, 6, 3], [50, 50, 63.55, 6],
  ]);
  quarter(-84, -25, 35, 65, [
    [48, 52, 70, 6], [62, 68, 70, 6, 3], [77, 82, 70, 4], [94, 96, 70, 4],
    [110, 109, 68, 4, 2], [125, 125, 66, 6],
  ]);
  quarter(22, 84, 125, 64, [[139, 143, 65, 6], [155, 157, 66.5, 6, 1], [170, 170, 65.1, 6]]);
  quarter(-84, -18, 125, 64, [[142, 138, 66, 6, 4], [155, 152, 65, 6], [166, 169, 64.6, 5, 2]]);
  for (const x of [-13, 14]) dwelling(out, full, x, 52, -105, Math.PI / 2, true);
  terrace([[-68, 164], [-68, 178], [-47, 177], [-47, 164]], 64, 67.4, grass);
  dwelling(out, full, -57, 67.4, 171, 1.48, true, 3.6, 6.6);
  return out.done();
}

export const machuPicchu: Landmark = {
  id: "machu-picchu",
  name: { en: "Machu Picchu", ja: "マチュ・ピチュ" },
  place: { en: "Cusco Region, Peru", ja: "ペルー・クスコ県" },
  status: "real",
  year: 1450,
  height,
  heights: { architectural: height },
  heightSource: {
    en: "from the lowest terraces to the top of Huayna Picchu, from the heights in English Wikipedia",
    ja: "いちばん低い段々畑からワイナ・ピチュの山頂までの高さ（ウィキペディア英語版の標高から計算）",
  },
  at: { lon: -72.54555556, lat: -13.16333333 },
  turn: 157.5,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Diego Delso (CC BY-SA 4.0), you f- XtoF (CC BY-SA 3.0), Martin St-Amant (S23678) (CC BY-SA 3.0), WMrapids (CC0), McKay Savage from London, UK (CC BY 2.0), H. L. Tucker (Public domain), unknown (Public domain), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのDiego Delso（CC BY-SA 4.0）、you f- XtoF（CC BY-SA 3.0）、Martin St-Amant (S23678)（CC BY-SA 3.0）、WMrapids（CC0）、McKay Savage from London, UK（CC BY 2.0）、H. L. Tucker（パブリックドメイン）、unknown（パブリックドメイン）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "The photographs show stepped fields and rows of roofless stone houses on the ridge below Huayna Picchu.",
      ja: "写真には、ワイナ・ピチュのふもとの尾根に段々畑と屋根のない石の家が並ぶ様子が写っています。",
    },
  },
  tags: ["monument", "inca", "ruins", "terraces", "peru"],
  setting: { surroundings: "grass", light: "flood", lamp: "#ffd395" },
  build,
};
