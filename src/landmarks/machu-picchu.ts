import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

type Plan = [number, number];
type Face = (fraction: number, y: number, relief: number) => Vec3;
type Opening = [centre: number, foot: number, head: number];
type Wall = "end" | "lights" | "entry" | "plain";

const height = 16.8;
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

const point = (x: number, y: number, z: number): Vec3 => [x + 14, y, z + 12.5];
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

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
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
    out.quad(full ? joint : granite, p(0, low, 0), p(1, low, 0), p(1, high, 0), p(0, high, 0), shade);
    if (!full) return;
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
        const n = full ? Math.ceil(span / 1.43) : 1;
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
      courses(p, span, bottom, top, dressed ? 0.59 : front ? 0.33 : 0.41,
        dressed ? 1.16 : front ? 0.56 : 0.74, front || dressed, dressed ? 1 : 0.86, dressed);
      if (!full) continue;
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
    clump(x, y, z, size, size * 1.18, size * 0.82, scrub, full ? 8 : 5);
    if (!full) return;
    for (let j = 0; j < 23; j++) {
      const a = j * 2.4;
      const radius = Math.sqrt(j / 23);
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
    if (full) {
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
    } else {
      out.quad(grey, point(x - halfWidth, y, z), point(x + halfWidth, y, z),
        point(u + halfWidth, top, back), point(u - halfWidth, top, back), 0.67);
    }
    if (i > 0) {
      const ridge = -11.8 + 0.31 * z;
      const foot = z - 3.48;
      clump(ridge, y, foot, 2.26, top - y + (i === 3 ? 3.4 : 2.12), 2.72, rock, full ? 9 : 5);
      if (i === 3 || i === 4) thicket(ridge + 0.88, top, foot, i === 3 ? 2.35 : 1.96);
      if (full) {
        for (let j = 0; j < 17; j++) {
          const w = 0.43 + random() * 0.97;
          clump(ridge + random() * 4.5 - 2.25, y, foot + random() * 3.5 - 1.5,
            w, top - y + w * (0.7 + random()), w * 0.84, j % 3 ? rock : grey, 6);
        }
        if (i >= 2) thicket(ridge - 0.86, top, foot - 0.9, 0.64 + random() * 0.93);
        thicket(x + 1.88, top, z - 1.49, 0.54 + random() * 0.51);
      }
    }
    if (!full) continue;
    for (let k = 0; k < plan.length; k++) {
      if (k >= left.length + 2 && k <= left.length + 6) continue;
      const a = plan[k]!;
      const b = plan[(k + 1) % plan.length]!;
      const span = length(a, b);
      const dx = (b[0] - a[0]) / span;
      const dz = (b[1] - a[1]) / span;
      for (let j = 0; j < span * (k >= cliff ? 0.56 : 1.52); j++) {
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
      const n = full && up ? Math.ceil((r - l) / 0.66) : 1;
      for (let j = 0; j < n; j++) {
        const u = mix(l, r, j / n);
        const v = mix(l, r, (j + 1) / n);
        const s = up ? 1 : -1;
        if (full && up && y === peak && rise === 0) {
          const lift = 0.024 + random() * (h < 2 ? 0.18 : 0.081);
          const width = breadth(y) + 0.026;
          out.block(stone(), at(u, y, 1, 0.013), [dx * (v - u), 0, dz * (v - u)],
            [0, lift, 0], [dz * width, 0, -dx * width], 0.85 + random() * 0.15);
        } else {
          out.quad(up && full ? stone() : granite, at(u, y, s), at(v, y, s), at(v, y, -s), at(u, y, -s),
            up ? full ? 0.77 + random() * 0.23 : 1 : 0.53);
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
      const count = full ? Math.max(1, Math.round((high - low) / (rake ? 0.28 : 0.4))) : 1;
      for (let j = 0; j < count; j++) {
        const l = mix(u, v, j / count);
        const r = mix(u, v, (j + 1) / count);
        const y = mix(low, high, j / count);
        const top = mix(low, high, (j + 1) / count);
        if (full && rake) {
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
          out.quad(full ? stone() : grey, at(l, y, s), at(l, y, -s), at(r, top, -s), at(r, top, s),
            rake ? 0.95 : full ? 0.43 + random() * 0.25 : 0.65);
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
          courses(p, (r - l + n - m) / 2, low, high, exposed ? 0.284 : 0.36,
            exposed ? 0.48 : 0.62, exposed, s > 0 ? 1 : 0.66);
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
    if (full && kind === "lights") {
      const sill = base + h * 0.34;
      const lintel = base + h * 0.79;
      band(base, sill);
      band(sill, lintel, [0.225, 0.501, 0.774].map(t => [span * t, 0.64, 0.45]));
      band(lintel, eaves);
    } else if (full && kind === "entry") {
      const lintel = base + Math.min(2.05, h * 0.82);
      band(base, lintel, [[half, 1.26, 0.97]]);
      band(lintel, eaves);
    } else {
      band(base, eaves);
      if (!full && kind === "lights") {
        for (const t of [0.225, 0.501, 0.774]) {
          const u = span * t;
          out.quad(joint, at(u - 0.32, base + h * 0.34, 1, 0.01), at(u + 0.32, base + h * 0.34, 1, 0.01),
            at(u + 0.225, base + h * 0.79, 1, 0.01), at(u - 0.225, base + h * 0.79, 1, 0.01), 0.55);
        }
      }
    }
    if (rise > 0) {
      if (full && rise > 1.75) {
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
  house(-4.98, 0.96, -0.41, -10.83, east, 2.85, height - (east + 2.85), 3.21);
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

  if (full) {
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
  return out.done();
}

export const machuPicchu: Landmark = {
  id: "machu-picchu",
  name: { en: "Machu Picchu", ja: "マチュ・ピチュ" },
  place: { en: "Peru", ja: "ペルー" },
  year: 1450,
  height,
  heights: { architectural: height },
  heightSource: { en: "estimated from photographs", ja: "写真からの推定" },
  at: { lon: -72.54555556, lat: -13.16333333 },
  turn: 165,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Diego Delso (CC BY-SA 4.0), you f- XtoF (CC BY-SA 3.0), Martin St-Amant (S23678) (CC BY-SA 3.0), WMrapids (CC0), McKay Savage from London, UK (CC BY 2.0), H. L. Tucker (Public domain), unknown (Public domain), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのDiego Delso（CC BY-SA 4.0）、you f- XtoF（CC BY-SA 3.0）、Martin St-Amant (S23678)（CC BY-SA 3.0）、WMrapids（CC0）、McKay Savage from London, UK（CC BY 2.0）、H. L. Tucker（パブリックドメイン）、unknown（パブリックドメイン）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "I followed the grassy terraces, long stone stair and rows of roofless houses with pointed end walls in the photographs.",
      ja: "写真を見ながら、草の生えた段々畑、長い石段、両端に三角の壁が残る屋根のない家並みをなぞりました。",
    },
  },
  tags: ["inca", "ruins", "terraces", "peru"],
  setting: { surroundings: "grass", light: "flood", lamp: "#ffd395" },
  build,
};
