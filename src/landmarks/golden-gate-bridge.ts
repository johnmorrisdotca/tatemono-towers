// Golden Gate Bridge, traced from Frank Schulenburg's view from the south-east and Jet Lowe's photographs from the road and of the tower tops.
// The first gives the truss, arch and fender, the others the steps in the legs, the folded faces of the portal struts and the saddles.
// The middle of the main span is at x = 0, north is along +x and the heights are above the water.
import { anchorage, plates, soffit } from "./golden-gate-detail.ts";
import { Builder, type Mesh } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";
import { add, scale, sub, unit, type Vec3 } from "../vec.ts";

const HEIGHT = 227.4;
const EDGE = 13.716;
const PITCH = 15.24;
const CABLE_RADIUS = 0.462;
const PAINT = "bridgeOrange";
const SIDES = [-1, 1];

interface Draw {
  out: Builder;
  full: boolean;
}

function road(x: number): number {
  const r = Math.abs(x);
  return r <= 640 ? 81 - 6 * (r / 640) ** 2 : 75 - 6 * Math.min(1, (r - 640) / 343);
}

function cable(x: number): number {
  const r = Math.abs(x);
  if (r <= 640) return 84 + 142 * (r / 640) ** 2;
  if (r >= 983) return 72 - (x < 0 ? 17 : 27) * (r - 983) / 52;
  const t = (r - 640) / 343;
  return 226 - 154 * t - 40 * t * (1 - t);
}

function bar({ out, full }: Draw, a: Vec3, b: Vec3, width: number, shade = 1): void {
  if (full) out.stick(PAINT, a, b, width, width, undefined, shade);
  else out.beam(PAINT, a, b, width, width, undefined, shade);
}

/** At a distance only the two broad faces of each web member show. */
function web(d: Draw, a: Vec3, b: Vec3, width: number): void {
  if (d.full) {
    bar(d, a, b, width);
    return;
  }
  const along = sub(b, a);
  const across = scale(unit([-along[1], along[0], 0]), width);
  for (const s of SIDES) {
    const edge = scale(across, s);
    d.out.pane(PAINT, sub(add(a, [0, 0, s * width / 2]), scale(edge, 0.5)), along, edge);
  }
}

/** Sweep each run through common sections so the outside of a bend cannot open up. */
function suspension(d: Draw, z: number): void {
  const { out, full } = d;
  const sides = full ? 12 : 4;
  const run = (a: number, b: number, count: number): void => {
    const rows: Vec3[][] = [];
    for (let i = 0; i <= count; i++) {
      const x = a + (b - a) * i / count;
      const lo = Math.max(a, x - 0.1);
      const hi = Math.min(b, x + 0.1);
      const [dx, dy] = unit([hi - lo, cable(hi) - cable(lo), 0]);
      rows.push(Array.from({ length: sides }, (_, j): Vec3 => {
        const angle = 2 * Math.PI * j / sides;
        const h = CABLE_RADIUS * Math.sin(angle);
        return [x + dy * h, cable(x) - dx * h, z + CABLE_RADIUS * Math.cos(angle)];
      }));
    }
    out.skin(PAINT, rows);
  };
  run(-1035, -983, full ? 4 : 2);
  run(-983, -640, full ? 26 : 10);
  run(-640, 640, full ? 100 : 36);
  run(640, 983, full ? 26 : 10);
  run(983, 1035, full ? 4 : 2);

  // Each side carries 125 pairs. The tower saddles and the two
  // end pylons interrupt the 50-foot spacing.
  const n = 63;
  for (let i = -n; i <= n; i++) {
    if (Math.abs(i) === 42) continue;
    const x = i * PITCH;
    const y = cable(x);
    if (!full) {
      for (const s of SIDES) {
        const u = x + s * 0.38;
        web(d, [u, road(u) - 0.5, z], [u, cable(u), z], 0.12);
      }
      continue;
    }
    const centre: Vec3 = [x, y, z];
    const tangent = unit([2, cable(x + 1) - cable(x - 1), 0]);
    const collar = (along: number, radius: number): Vec3[] => {
      const p = add(centre, scale(tangent, along));
      return Array.from({ length: 6 }, (_, j): Vec3 => {
        const angle = j * Math.PI / 3;
        const h = radius * Math.sin(angle);
        return [p[0] + tangent[1] * h, p[1] - tangent[0] * h, z + radius * Math.cos(angle)];
      });
    };
    out.skin(PAINT, [collar(-1.12, 0.48), collar(-0.9, 0.85), collar(0.9, 0.85), collar(1.12, 0.48)], {
      shade: (row) => row === 1 || row === 2 ? 0.79 : 1,
    });
    for (const s of SIDES) {
      const head = add(centre, scale(tangent, s * 0.42));
      out.tube(PAINT, [head[0], road(head[0]) - 0.65, z], head, 0.0683);
    }
    out.box(PAINT, [x - 0.68, road(x) - 1.4, z - 0.38], [x + 0.68, road(x) + 0.35, z + 0.38], 0.88);
  }
}

function lamp(out: Builder, x: number, side: number): void {
  const point = (inset: number, h: number): Vec3 => [x, road(x) + h, side * (10.35 - inset)];
  out.stick(PAINT, point(0, 0), point(0, 1), 0.42);
  let p = point(0, 7.5);
  out.tube(PAINT, point(0, 0.8), p, 0.23);
  for (let i = 1; i <= 5; i++) {
    const angle = i * Math.PI / 10;
    const q = point(1.35 * (1 - Math.cos(angle)), 7.5 + 1.35 * Math.sin(angle));
    out.tube(PAINT, p, q, 0.22);
    p = q;
  }
  out.stick(PAINT, p, point(2.2, 8.85), 0.25);
  out.stick(PAINT, point(1.95, 8.77), point(3.1, 8.77), 0.47, 0.32);
  out.stick("steelWarm", point(2.12, 8.59), point(3, 8.59), 0.39, 0.12);
}

/** The slab and the two continuous chords follow the grade independently of the web spacing. */
function deckRun(d: Draw, a: number, b: number): void {
  const { out, full } = d;
  const grade: Vec3 = [b - a, road(b) - road(a), 0];
  const at = (z: number, h: number): Vec3 => [a, road(a) + h, z];
  out.block("roof", at(-EDGE, -1), grade, [0, 1, 0], [0, 0, EDGE * 2]);
  for (const s of SIDES) {
    const z = s * EDGE;
    for (const h of [-1, -8.6]) {
      const p = at(z, h);
      bar(d, p, add(p, grade), full ? 1.1 : 1.05, h === -1 ? 1 : 0.87);
    }
    out.block(PAINT, at(z, -1.2), grade, [0, 1.2, 0], [0, 0, s * 0.62], 0.93);
    out.block("concrete", at(s * 10.1, 0), grade, [0, 0.19, 0], [0, 0, s * 3.6]);
    out.block("concrete", at(s * 10.08, 0), grade, [0, 0.82, 0], [0, 0, s * 0.46], 0.9);
    for (const h of [0.68, 1.42]) {
      const p = at(s * 13.47, h);
      out.stick(PAINT, p, add(p, grade), 0.16, 0.14);
    }
    const spacing = full ? 1.9 : 7.62;
    for (let i = Math.ceil(a / spacing - 0.5) + 0.5; i * spacing < b; i++) {
      const foot = add(at(s * 13.47, 0.15), scale(grade, (i * spacing - a) / (b - a)));
      out.stick(PAINT, foot, add(foot, [0, 1.27, 0]), 0.09);
    }
    // Four lane dividers and a close pair down the centre. Keep the dashes in phase across grade breaks.
    const start = Math.floor((a + b) / (2 * PITCH)) * PITCH;
    const lo = Math.max(a, start + 5);
    const hi = Math.min(b, start + 10.2);
    if (hi > lo) for (const offset of [0.14, 3.35, 6.7]) {
      const p = at(s * offset, 0);
      const mark = (x: number): Vec3 => add(p, scale(grade, (x - a) / (b - a)));
      out.rib("white", mark(lo), mark(hi), 0.13, 0.018, [0, 1, 0]);
    }
  }
}

function deck(d: Draw): void {
  const { out, full } = d;
  const pitch = PITCH;
  const joints = [-1130];
  for (let i = Math.ceil(-1130 / pitch); i * pitch < 1100; i++) joints.push(i * pitch);
  joints.push(1100);
  const cuts = [...joints, -983, -640, 640, 983];
  cuts.sort((a, b) => a - b);
  for (let i = 1; i < cuts.length; i++) deckRun(d, cuts[i - 1]!, cuts[i]!);

  const top = (x: number, s: number): Vec3 => [x, road(x) - 1, s * EDGE];
  const bottom = (x: number, s: number): Vec3 => [x, road(x) - 8.6, s * EDGE];
  for (let i = 0; i < joints.length; i++) {
    const x = joints[i]!;
    const next = joints[i + 1];
    for (const s of SIDES) {
      web(d, bottom(x, s), top(x, s), full ? 0.65 : 0.75);
      if (next === undefined) continue;
      const apex = top((x + next) / 2, s);
      web(d, bottom(x, s), apex, full ? 0.65 : 0.85);
      web(d, apex, bottom(next, s), full ? 0.65 : 0.85);
      if (full) {
        const p = bottom(x, s);
        out.stick(PAINT, sub(p, [0, 0.36, 0]), add(p, [0, 0.74, 0]), 0.85, 1.2, undefined, 0.91);
      }
    }
    if (next !== undefined) soffit(out, x, next, road(x) - 8.6, road(next) - 8.6, full);
    if (!full) continue;
    out.stick(PAINT, top(x, -1), top(x, 1), 0.58, 1.1, undefined, 0.8);
    bar(d, bottom(x, -1), bottom(x, 1), 0.44, 0.83);
    if (next !== undefined && i % 3 === 0) {
      for (const s of SIDES) bar(d, bottom(x, s), bottom(next, -s), 0.27, 0.8);
    }
  }
  for (let x = -1125; x < 1100; x += 45) for (const s of SIDES) {
    if (full) lamp(out, x, s);
    else {
      const y = road(x);
      out.stick(PAINT, [x, y, s * 10.35], [x, y + 8.6, s * 10.35], 0.24);
      out.stick(PAINT, [x, y + 8.6, s * 10.35], [x, y + 8.6, s * 7.85], 0.24);
      out.stick("steelWarm", [x, y + 8.46, s * 8.3], [x, y + 8.46, s * 7.55], 0.39, 0.12);
    }
  }
}

// Bottom, top, width across the road, length along it.
const LEGS = [
  [10, 68, 10.06, 16.46], [68, 108, 7.4, 13.5], [108, 149, 6.4, 11.5], [149, 182, 5.6, 9.8], [182, 224, 4.8, 8.4],
] as const;

function saddle({ out, full }: Draw, x: number, z: number): void {
  const n = full ? 16 : 4;
  const rise = full ? 2.48 : 3;
  const rim = (i: number, s: number): Vec3 => [x + 4.2 * Math.cos(i * Math.PI / n), 224 + rise * Math.sin(i * Math.PI / n), z + s * 2.4];
  for (let i = 0; i < n; i++) {
    out.quad(PAINT, rim(i, -1), rim(i + 1, -1), rim(i + 1, 1), rim(i, 1));
    out.tri(PAINT, [x, 224, z + 2.4], rim(i, 1), rim(i + 1, 1), 0.9);
    out.tri(PAINT, [x, 224, z - 2.4], rim(i + 1, -1), rim(i, -1), 0.9);
  }
  if (!full) {
    out.box("lamp", [x - 0.54, 226.8, z - 0.54], [x + 0.54, HEIGHT, z + 0.54], 0.78);
    return;
  }
  out.box(PAINT, [x - 4.45, 223.55, z - 2.65], [x + 4.45, 224, z + 2.65]);
  for (let i = 1; i < n; i++) {
    const a = rim(i, -1), b = rim(i, 1);
    out.stick(PAINT, a, b, 0.16, 0.22, [a[0] - x, a[1] - 224, 0], 0.86);
    for (const s of SIDES) {
      const p = rim(i, s);
      out.rib(PAINT, [p[0], 224, p[2]], p, 0.14, 0.12, [0, 0, s]);
    }
  }
  out.box(PAINT, [x - 1.1, 226.25, z - 1.1], [x + 1.1, 226.62, z + 1.1], 0.83);
  out.box("lamp", [x - 0.32, 226.62, z - 0.32], [x + 0.32, 227.2, z + 0.32]);
  out.box(PAINT, [x - 0.42, 227.2, z - 0.42], [x + 0.42, 227.32, z + 0.42]);
  for (const s of SIDES) {
    for (const t of SIDES) {
      const p: Vec3 = [x + s, 226.62, z + t];
      out.stick(PAINT, p, [p[0], HEIGHT, p[2]], 0.1);
    }
    for (const y of [226.98, HEIGHT - 0.05]) {
      out.stick(PAINT, [x - 1, y, z + s], [x + 1, y, z + s], 0.1);
      out.stick(PAINT, [x + s, y, z - 1], [x + s, y, z + 1], 0.1);
    }
  }
}

function leg(d: Draw, x: number, z: number, base: number): void {
  const { out, full } = d;
  const corner = (k: number, y: number, w: number, length: number): Vec3 =>
    [x + (k === 1 || k === 2 ? length : -length) / 2, y, z + (k < 2 ? w : -w) / 2];
  for (let i = 0; i < LEGS.length; i++) {
    const [lo, b, w, length] = LEGS[i]!;
    const a = Math.max(lo, base);
    const next = LEGS[i + 1];
    const h = next ? b - 1.6 : b;
    out.box(PAINT, [x - length / 2, a, z - w / 2], [x + length / 2, h, z + w / 2], 0.96, "-y +y");
    if (next) for (let k = 0; k < 4; k++) {
      const j = (k + 1) % 4;
      out.quad(PAINT, corner(k, h, w, length), corner(j, h, w, length), corner(j, b, next[2], next[3]), corner(k, b, next[2], next[3]));
    }
    plates(out, x, z, a, h, length, w, full);
    if (!full) continue;
    // Carry the front and both flanks of each pilaster over the shoulder to the next shaft.
    const pilaster = (normal: Vec3, t: number): void => {
      const broad = normal[2] !== 0;
      const across: Vec3 = [normal[2], 0, -normal[0]];
      const depth = broad ? 0.38 : 0.44;
      const width = (broad ? length : w) * (broad ? 0.085 : 0.12);
      const centre = (y: number, widthZ: number, widthX: number): Vec3 =>
        add(add([x, y, z], scale(normal, (broad ? widthZ : widthX) / 2)), scale(across, t * (broad ? widthX : widthZ)));
      const head = centre(next ? h : 222.3, w, length);
      const top = next ? centre(b, next[2], next[3]) : centre(223.55, w, length);
      const ratio = next ? (broad ? next[3] / length : next[2] / w) : 1;
      out.rib(PAINT, centre(a, w, length), head, width, depth, normal);
      const edge = scale(across, width / 2);
      const lip = scale(edge, ratio);
      const front = add(head, scale(normal, depth));
      const crest = add(top, scale(normal, next ? depth : 0.2));
      out.quad(PAINT, sub(front, edge), add(front, edge), add(crest, lip), sub(crest, lip));
      out.quad(PAINT, sub(head, edge), sub(front, edge), sub(crest, lip), sub(top, lip), 0.87);
      out.quad(PAINT, add(front, edge), add(head, edge), add(top, lip), add(crest, lip), 0.87);
    };
    for (const s of SIDES) {
      for (const t of [-0.36, 0, 0.36]) pilaster([0, 0, s], t);
      for (const t of [-0.3, 0.3]) pilaster([s, 0, 0], t);
    }
    if (i === 1 || i === 2) {
      out.box(PAINT, [x - length / 2 - 0.68, h - 3.6, z - w / 2 - 0.68], [x + length / 2 + 0.68, h - 3.2, z + w / 2 + 0.68], 0.8);
    }
  }
  if (full) {
    out.box(PAINT, [x - 8.55, base, z - 4.8], [x + 8.55, 16, z + 4.8], 0.94);
    if (x < 0) {
      out.box("concrete", [x - 9.65, base, z - 5.85], [x + 9.65, base + 0.42, z + 5.85], 0.95);
      out.box(PAINT, [x - 9.15, base + 0.42, z - 5.35], [x + 9.15, base + 0.9, z + 5.35], 0.83);
    } else out.box(PAINT, [x - 8.8, 10, z - 5], [x + 8.8, 10.65, z + 5], 0.78);
  }
  saddle(d, x, z);
}

/** Each raised fold has a sharp vertical arris and triangular ends. */
function portal(d: Draw, x: number, a: number, b: number): void {
  const { out, full } = d;
  const [, , w, length] = LEGS.find(([lo, hi]) => lo <= a && a < hi)!;
  const half = length / 3;
  const end = EDGE - w / 2;
  out.box(PAINT, [x - half, a, -end], [x + half, b, end], 0.88);
  // stepped brackets bevel the corners of the openings, smaller as the legs narrow
  const k = w / 7.4;
  const bracket = (s: number, reach: number, low: number, high: number): void => {
    const [z0, z1] = [s * (end - reach), s * (end + 0.5)];
    out.box(PAINT, [x - half + 0.25, low, Math.min(z0, z1)], [x + half - 0.25, high, Math.max(z0, z1)], 0.83);
  };
  for (const s of SIDES) {
    if (!full) {
      bracket(s, 3 * k, a - 5 * k, a);
      continue;
    }
    bracket(s, 4.6 * k, a - 2.4 * k, a);
    bracket(s, 3.1 * k, a - 5 * k, a - 2.4 * k);
    bracket(s, 1.6 * k, a - 8 * k, a - 5 * k);
    if (b < 224) {
      bracket(s, 3.8 * k, b, b + 1.8 * k);
      bracket(s, 2.4 * k, b + 1.8 * k, b + 3.8 * k);
      bracket(s, 1.2 * k, b + 3.8 * k, b + 6 * k);
    }
  }
  if (!full) return;
  for (const s of SIDES) {
    if (b === 224) {
      const face = x + s * (half - 0.2);
      for (const y of [b + 0.52, b + 1.04]) {
        out.stick(PAINT, [face, y, -end], [face, y, end], 0.1);
      }
      for (let i = -5; i <= 5; i++) {
        const z = i * end / 6;
        out.stick(PAINT, [face, b, z], [face, b + 1.04, z], 0.09);
      }
    }
    for (const y of [a + 0.4, b - 0.45]) {
      out.stick(PAINT, [x + s * half, y, -end], [x + s * half, y, end], 0.55, 0.48);
    }
    const pitch = (end - 1.1) / 5;
    for (let i = 0; i < 10; i++) {
      const p = (u: number, y: number, depth = 0): Vec3 => [x + s * (half + depth), y, -s * (i - 4.5 + u) * pitch];
      const l = p(-0.48, a + 2), r = p(0.48, a + 2), m = p(0, a + 2.65, 0.6);
      const lt = p(-0.48, b - 2), rt = p(0.48, b - 2), mt = p(0, b - 2.2, 0.6);
      out.quad(PAINT, l, m, mt, lt);
      out.quad(PAINT, m, r, rt, mt, 0.84);
      out.tri(PAINT, l, r, m, 0.68);
      out.tri(PAINT, lt, mt, rt);
    }
  }
}

function fender({ out, full }: Draw, x: number): void {
  const n = full ? 80 : 16;
  const p = (i: number, inset: number, y: number): Vec3 => {
    const t = (i + 0.5) * 2 * Math.PI / n;
    const run = 45.72 - 23.62;
    const r = 23.62 - inset;
    const along = Math.cos(t);
    return [x + r * Math.sin(t), y, Math.sign(along) * run + r * along];
  };
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    out.quad("concrete", p(i, 0, 0), p(j, 0, 0), p(j, 0, 1.3), p(i, 0, 1.3), 0.53);
    out.quad("concrete", p(i, 0, 1.3), p(j, 0, 1.3), p(j, 0, 5), p(i, 0, 5), 0.78 + 0.04 * Math.cos(i * 1.83));
    out.quad("concrete", p(j, 3, 0), p(i, 3, 0), p(i, 3, 5), p(j, 3, 5), 0.74);
    out.quad("concrete", p(i, 0, 5), p(j, 0, 5), p(j, 3, 5), p(i, 3, 5));
    if (full) out.stick("concrete", p(i, 0, 4.65), p(j, 0, 4.65), 0.27, 0.24, undefined, 0.87);
  }
  out.box("concrete", [x - 21, 0, -2], [x + 21, 0.45, 2], 0.75);
}

function tower(d: Draw, x: number): void {
  const { out, full } = d;
  const south = x < 0;
  const base = south ? 12 : 10;
  const shaft = south ? base - 0.45 : base;
  const half = south ? 10.06 : 12;
  const end = south ? 21.34 : 22.5;
  out.box("concrete", [x - half, 0, -end], [x + half, shaft, end], 0.88, south ? "+y" : "");
  if (south) out.box("concrete", [x - 13, shaft, -23.5], [x + 13, base, 23.5], 0.95);
  if (south) fender(d, x);
  if (full) for (const s of SIDES) {
    for (let i = -8; i <= 8; i++) {
      const p: Vec3 = [x + half * s, 0, i * 2.55];
      out.rib("concrete", p, [p[0], south ? shaft : 9.85, p[2]], 1.12, south ? 0.94 : 0.62, [s, 0, 0]);
    }
    for (let i = -4; i <= 4; i++) {
      const p: Vec3 = [x + i * 2.35, 0, s * end];
      out.rib("concrete", p, [p[0], south ? shaft : 9.85, p[2]], 1.12, south ? 0.94 : 0.62, [0, 0, s]);
    }
  }
  for (const s of SIDES) leg(d, x, s * EDGE, base);
  for (const [a, b] of [[108, 121], [149, 161], [182, 193], [213, 224]] as const) portal(d, x, a, b);
  for (const [a, b] of [[18, 22], [39, 43], [61, 68]] as const) {
    out.box(PAINT, [x - 4.6, a, -10], [x + 4.6, b, 10], 0.88);
  }
  for (const [a, b] of [[22, 39], [43, 61]] as const) {
    for (const s of SIDES) out.stick(PAINT, [x, a, s * 9.6], [x, b, -s * 9.6], 5.6, 2.85, undefined, 0.92);
  }
}

function pylon({ out, full }: Draw, x: number): void {
  out.box("ivory", [x - 4, 0, -12.6], [x + 4, 60.5, 12.6], 0.82);
  for (const s of SIDES) {
    const z = 16.6 * s;
    for (const [a, b, u, v] of [[0, 77, 4.4, 3.4], [77, 82, 3.5, 2.7], [82, 85, 2.4, 2]] as const) {
      out.box("ivory", [x - u, a, z - v], [x + u, b, z + v], 0.9);
    }
    if (!full) continue;
    for (const side of SIDES) {
      for (let i = -2; i <= 2; i++) {
        const p: Vec3 = [x + i * 1.45, 6, z + side * 3.4];
        out.rib("ivory", p, [p[0], 76.8, p[2]], 1.05, 0.3, [0, 0, side]);
      }
      for (let i = -1; i <= 1; i++) {
        const p: Vec3 = [x + side * 4.4, 6, z + i * 1.8];
        out.rib("ivory", p, [p[0], 76.8, p[2]], 1.35, 0.3, [side, 0, 0]);
      }
      for (const h of [-1, 0, 1]) {
        const p: Vec3 = [x + h * 1.8, 77, z + side * 2.7];
        out.rib("ivory", p, [p[0], 82, p[2]], 1.2, 0.32, [0, 0, side]);
      }
    }
  }
}

function arch(d: Draw): void {
  const { out, full } = d;
  const baySteps = full ? 4 : 1;
  const n = 12 * baySteps;
  const at = (i: number, s: number, drop = 0): Vec3 => {
    // Nine-metre bays from the crown, with six metres left at each springing.
    const bay = (i - n / 2) * 12 / n;
    const offset = Math.sign(bay) * (9 * Math.min(5, Math.abs(bay)) + 6 * Math.max(0, Math.abs(bay) - 5));
    return [-1034 + offset, 55 - 43 * (offset / 51) ** 2 - drop, s * EDGE];
  };
  for (let i = 0; i < n; i++) {
    for (const s of SIDES) {
      for (const h of [0, 6]) bar(d, at(i, s, h), at(i + 1, s, h), full ? 1.05 : 1.4);
      const drop = i % 2 === 0 ? 0 : 6;
      web(d, at(i, s, drop), at(i + 1, s, 6 - drop), full ? 0.44 : 0.85);
      if (full && i % 2 === 0) bar(d, at(i, s), at(i, s, 6), 0.36);
      if (!full && i > 0 && i % 2 === 0) {
        const p = at(i, s);
        bar(d, p, [p[0], 60.4, p[2]], 1);
      }
      if (full && i % baySteps === 0) {
        const p = at(i, s), q = at(i + baySteps, s);
        if (i > 0) {
          // Each upright lands on its own sloping chord segment.
          let base = p[1];
          for (const side of SIDES) {
            const slope = sub(at(i + side, s), p);
            const foot = add(p, scale(slope, 1 / Math.abs(slope[0])));
            bar(d, foot, [foot[0], 60.4, foot[2]], 0.45);
            base = Math.max(base, foot[1]);
          }
          const panels = Math.ceil((60.4 - base) / 2.6);
          const level = (j: number): number => base + (60.4 - base) * j / panels;
          for (let j = 0; j < panels; j++) for (const side of SIDES) {
            bar(d, [p[0] - side, level(j), p[2]], [p[0] + side, level(j + 1), p[2]], 0.2, 0.92);
          }
        }
        const middle = (60.4 + Math.max(p[1], q[1])) / 2;
        bar(d, p, [q[0], 60.4, q[2]], 0.4, 0.9);
        bar(d, q, [p[0], 60.4, p[2]], 0.4, 0.9);
        if (60.4 - middle > 4) bar(d, [p[0], middle, p[2]], [q[0], middle, q[2]], 0.4, 0.9);
      }
    }
    if (full && i % baySteps === 0) {
      bar(d, at(i, -1, 6), at(i, 1, 6), 0.6, 0.85);
      bar(d, at(i, -1, 6), at(i + baySteps, 1, 6), 0.33, 0.8);
    }
  }
  // The south cables pass over saddles on the crown of the arch.
  for (const s of SIDES) out.box(PAINT, [-1038, 53.6, s * EDGE - 1.2], [-1032, 56.4, s * EDGE + 1.2], 0.84);
  anchorage(out, 1035, 45, full);
  // The south anchor lies landward of the arch. Keep the space over Fort Point clear.
  anchorage(out, -1086, 44, full);
  for (const s of SIDES) bar(d, [-1035, 55, s * EDGE], [-1086, 44, s * EDGE], 0.924, 0.86);
}

function bent(d: Draw, x: number): void {
  const { out, full } = d;
  for (const s of SIDES) {
    const z = s * 12;
    bar(d, [x, 0, z], [x, 60.4, z], 1.6);
    if (full) out.box("concrete", [x - 2, 0, z - 2], [x + 2, 2.2, z + 2]);
  }
  const n = full ? 3 : 1;
  for (let i = 0; i < n; i++) {
    const a = 2 + 58.4 * i / n;
    const b = 2 + 58.4 * (i + 1) / n;
    for (const s of SIDES) bar(d, [x, a, s * 12], [x, b, -s * 12], full ? 0.74 : 1);
    bar(d, [x, b, -EDGE], [x, b, EDGE], 1.4, 0.86);
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const d: Draw = { out, full: detail === "full" };
  for (const s of SIDES) {
    tower(d, s * 640);
    suspension(d, s * EDGE);
  }
  deck(d);
  for (const x of [-1085, -983, 983]) pylon(d, x);
  arch(d);
  for (const x of [-1129, -1105, 1003, 1027, 1051, 1075, 1099]) bent(d, x);
  return out.done();
}

export const goldenGateBridge: Landmark = {
  id: "golden-gate-bridge",
  name: { en: "Golden Gate Bridge", ja: "ゴールデン・ゲート・ブリッジ" },
  place: { en: "San Francisco, United States", ja: "アメリカ・サンフランシスコ" },
  year: 1937,
  height: HEIGHT,
  heightSource: { en: "Golden Gate Bridge, Highway and Transportation District: 746 ft (227.4 m) above the water", ja: "ゴールデンゲートブリッジ管理局：主塔の高さは水面から746フィート（227.4m）" },
  at: { lon: -122.4786, lat: 37.8197 },
  turn: 83,
  shape: {
    licence: { en: "Made for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Jet Lowe for the Historic American Engineering Record (public domain) and Frank Schulenburg (CC BY-SA 4.0), Wikimedia Commons; no image is included",
      ja: "Jet Lowe（アメリカ歴史的工学記録、パブリックドメイン）とFrank Schulenburg（CC BY-SA 4.0）の写真（ウィキメディア・コモンズ）をなぞって作成。画像は含まれません",
    },
    basedOn: {
      en: "The towers, deck, cables and pylons follow photographs and the bridge district’s dimensions. The south pier and fender follow the district’s section drawings. The paint is International Orange",
      ja: "主塔、橋桁、ケーブル、パイロンは写真と橋の管理局が公表した寸法に合わせました。南側の橋脚と防護壁は管理局の断面図をもとに描きました。塗装はインターナショナルオレンジです",
    },
  },
  tags: ["monument", "bridge", "steel"],
  status: "real",
  setting: { surroundings: "water", light: "lattice", lamp: "#ff8a34" },
  build,
};
