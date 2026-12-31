import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";
import { add, scale, sub, unit, type Vec3 } from "../vec.ts";

const RADIUS = 75.2;
const HEIGHT = 67;
const SPLAY = (4 * Math.PI) / 180;
type Point = readonly [number, number];

interface Sail {
  tip: Point;
  back: Point;
  rim: readonly Point[];
  foot: Vec3;
  sill: number;
  fans: number;
  courses: number;
  apron: number;
}

const halls: Sail[] = [
  {
    tip: [-63.9, 45.7], back: [-34, 41.3], rim: [[-57.7, 40.7], [-52.7, 33.2]],
    foot: [-46.5, 24.5, 19], sill: 23.9, fans: 14, courses: 14, apron: 9.4,
  },
  {
    tip: [-39, 54], back: [-14.1, 45.7], rim: [[-32.1, 42], [-27.8, 25.8]],
    foot: [-24.7, 19.5, 22], sill: 18.7, fans: 12, courses: 18, apron: 3.4,
  },
  {
    tip: [-21.5, HEIGHT], back: [19.6, 33], rim: [[-17.8, 59.4], [-12.8, 46.9], [-7.8, 34.5], [-2.8, 20.8]],
    foot: [0.9, 15.8, 25], sill: 15.2, fans: 18, courses: 24, apron: 3.8,
  },
  {
    tip: [52.6, 38.2], back: [20.2, 34.2], rim: [[52, 33.2], [50.1, 24.5]],
    foot: [47, 16.8, 18], sill: 15.2, fans: 14, courses: 14, apron: 3.1,
  },
];

const restaurant: Sail[] = [
  {
    tip: [52.3, 29.2], back: [70, 24.5], rim: [[53.8, 26.6], [59.4, 19.5]],
    foot: [65, 16.4, 9], sill: 15.2, fans: 8, courses: 12, apron: 4.2,
  },
  {
    tip: [97.8, 29.2], back: [70, 24.5], rim: [[96.8, 28.3], [90.6, 19.5]],
    foot: [86.2, 13.9, 9], sill: 13.35, fans: 9, courses: 12, apron: 5.7,
  },
];

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const between = (a: Vec3, b: Vec3, t: number): Vec3 => add(a, scale(sub(b, a), t));
const lift = ([x, y, z]: Vec3, h: number): Vec3 => [x, y + h, z];

// The chord of the ridge and the springing point fix the centre of each spherical half.
function shell(sail: Sail) {
  const { tip, back, rim, foot } = sail;
  const dx = back[0] - tip[0];
  const dy = back[1] - tip[1];
  const dir = Math.sign(dx);
  const length = Math.hypot(dx, dy);
  const nx = (-dy * dir) / length;
  const ny = Math.abs(dx) / length;
  const mx = (tip[0] + back[0]) / 2;
  const my = (tip[1] + back[1]) / 2;
  const fx = foot[0] - mx;
  const fy = foot[1] - my;
  const w = foot[2];
  const a = fx * nx + fy * ny;
  const b = a * a + w * w;
  const c = (fx * fx + fy * fy + w * w - length * length / 4) / 2;
  const d = Math.sqrt((RADIUS * RADIUS - length * length / 4 - c * c / b) / b);
  const h = a * c / b - w * d;
  const centre: Vec3 = [mx + nx * h, my + ny * h, w * c / b + a * d];
  const outline: Point[] = [tip, ...rim, [foot[0], foot[1]]];
  const lip = (y: number): number => {
    let i = 0;
    while (i < outline.length - 2 && y < outline[i + 1]![1]) i++;
    const p = outline[i]!;
    const q = outline[i + 1]!;
    const before = outline[Math.max(0, i - 1)]!;
    const after = outline[Math.min(outline.length - 1, i + 2)]!;
    const span = q[1] - p[1];
    const t = (y - p[1]) / span;
    const m = span * (q[0] - before[0]) / (q[1] - before[1]);
    const n = span * (after[0] - p[0]) / (after[1] - p[1]);
    return mix(p[0], q[0], t * t * (3 - 2 * t)) + t * (1 - t) * ((1 - t) * m - t * n);
  };
  const sphere = (p: Vec3): Vec3 => add(centre, scale(unit(sub(p, centre)), RADIUS));
  const at = (u: number, t: number): Vec3 => {
    if (t === 0) return foot;
    const x = mix(tip[0], back[0], u);
    const y = centre[1] + Math.sqrt(RADIUS ** 2 - centre[2] ** 2 - (x - centre[0]) ** 2);
    const ridge: Vec3 = [x, u === 0 ? tip[1] : u === 1 ? back[1] : y, 0];
    if (t === 1) return ridge;
    const p = sphere(between(foot, ridge, t));
    const edge = sphere(between(foot, [tip[0], tip[1], 0], t));
    const bend = (lip(edge[1]) - edge[0]) * (1 - u) ** 2 * (1 - (1 - t) ** 5);
    return sphere([p[0] + bend, p[1], p[2]]);
  };
  const inside = (u: number, t: number, rib = 0): Vec3 => {
    const [x, y, z] = at(u, t);
    const depth = 0.42 + t * (0.38 + rib * 0.84);
    return [x, y - depth, z * (1 - depth / w)];
  };
  return { ...sail, at, inside, centre, dir };
}

type Shell = ReturnType<typeof shell>;

function half(out: Builder, full: boolean, axis: number, angle: number, size: number, shift: number, side: number) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const rotate = (x: number, y: number, z: number): Vec3 => [cos * x + sin * z * side, y, -sin * x + cos * z * side];
  const place = ([x, y, z]: Vec3): Vec3 => add([52.6 + shift, 16, axis], rotate(x - 52.6, (y - 16) * size, z * size));
  const face = (mat: MaterialName, sign: number, a: Vec3, b: Vec3, c: Vec3, d: Vec3, shade = 1): void => {
    if (sign * side > 0) out.quad(mat, place(a), place(b), place(c), place(d), shade);
    else out.quad(mat, place(d), place(c), place(b), place(a), shade);
  };
  const triangle = (mat: MaterialName, sign: number, a: Vec3, b: Vec3, c: Vec3, shade = 1): void => {
    if (sign * side > 0) out.tri(mat, place(a), place(b), place(c), shade);
    else out.tri(mat, place(a), place(c), place(b), shade);
  };

  function roof(s: Shell): void {
    const { fans, courses, dir, at, inside, foot } = s;
    const span = Math.hypot(s.tip[0] - s.back[0], s.tip[1] - s.back[1]);
    const rim = Math.min(1.58, span * 0.075) / span;
    const ridge = (u: number): number => {
      const [x, y] = at(u, 1);
      return 1 - 0.76 / Math.hypot(x - foot[0], y - foot[1], foot[2]);
    };
    const crest = (u: number, t: number): Vec3 => {
      const p = at(u, t);
      const rise = Math.min(1, t * 3, (1 - t + u) * 12);
      const raised = u <= rim || t >= ridge(u) - 1e-8;
      return lift(p, Math.min(HEIGHT - p[1], raised ? 0.21 * rise : u === 1 ? 0.115 : 0));
    };
    if (!full) {
      for (let i = 0; i < 5; i++) {
        const u = i === 0 ? 0 : mix(rim, 1, (i - 1) / 4);
        const v = mix(rim, 1, i / 4);
        const mat = i === 0 ? "operaMatte" : "operaTile";
        const point = (f: number, j: number): Vec3 => crest(f, ridge(f) * j / 6);
        triangle(mat, dir, foot, point(v, 1), point(u, 1));
        for (let j = 1; j < 6; j++) {
          face(mat, dir, point(u, j), point(v, j), point(v, j + 1), point(u, j + 1));
        }
        face("operaMatte", dir, point(u, 6), point(v, 6), crest(v, 1), crest(u, 1));
      }
      return;
    }

    // The tile lids fan out from the foot. Each course turns a point in the middle of each lid.
    const width = fans * 3 + 1;
    const rows = courses * 2 + 1;
    const across = (i: number): number => {
      if (i === 0) return 0;
      const k = i - 1;
      return mix(rim, 1, (Math.floor(k / 3) + (k % 3 === 1 ? 0.052 : k % 3 === 2 ? 0.526 : 0)) / fans);
    };
    const along = (i: number, j: number): number => {
      if (j === rows) return 1;
      const t = (Math.floor(j / 2) + (j % 2) * 0.932) / courses;
      const point = i > 0 && i % 3 === 0 ? 0.38 * t * Math.min(1, (1 - t) * courses / 1.5) / courses : 0;
      return (t + point) * ridge(across(i));
    };
    const grid = Array.from({ length: rows + 1 }, (_, j) => Array.from({ length: width + 1 }, (_, i) => {
      const u = across(i);
      const t = along(i, j);
      const [x, y, z] = sub(at(u, t), s.centre);
      return { p: place(crest(u, t)), n: unit(rotate(x, y / size, z / size)) };
    }));
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < width; i++) {
        const edge = i === 0 || j === rows - 1 || j < 2;
        const matte = edge || i % 3 === 1 || j % 2 === 1;
        const group = out.group(matte ? "operaMatte" : "operaTile");
        const shade = edge ? 1 : matte ? 0.885 : 1 - 0.009 * ((Math.floor(i / 3) + Math.floor(j / 2)) % 3);
        const base = group.shades.length;
        const lo = grid[j]!;
        const hi = grid[j + 1]!;
        const corners = j === 0 ? [lo[i]!, hi[i + 1]!, hi[i]!] : [lo[i]!, lo[i + 1]!, hi[i + 1]!, hi[i]!];
        if (side * dir < 0) corners.reverse();
        for (const { p, n } of corners) {
          group.positions.push(...p);
          group.normals.push(...n);
          group.shades.push(shade);
        }
        group.indices.push(base, base + 1, base + 2);
        if (j > 0) group.indices.push(base, base + 2, base + 3);
      }
    }

    // Deep folds between the precast ribs are visible above the glass.
    const soffit = (i: number, j: number): Vec3 => {
      const k = i - 1;
      const u = i === 0 ? 0 : mix(rim, 1, (Math.floor(k / 3) + (k % 3 === 1 ? 0.22 : k % 3 === 2 ? 0.78 : 0)) / fans);
      return inside(u, j === 12 ? 1 : ridge(u) * j / 11, i === 0 || k % 3 === 0 || j >= 11 ? 1 : 0);
    };
    for (let i = 0; i < width; i++) {
      const shade = i === 0 ? 0.94 : i % 3 === 2 ? 0.49 : 0.72;
      triangle("operaRib", -dir, soffit(i, 0), soffit(i + 1, 1), soffit(i, 1), shade);
      for (let j = 1; j < 12; j++) {
        face("operaRib", -dir, soffit(i, j), soffit(i + 1, j), soffit(i + 1, j + 1), soffit(i, j + 1), j === 11 ? 0.9 : shade);
      }
    }
    for (const u of [0, 1]) {
      const sign = u === 0 ? dir : -dir;
      for (let j = 0; j < rows; j++) {
        const t = along(u * width, j);
        const v = along(u * width, j + 1);
        const a = crest(u, t);
        const b = crest(u, v);
        const c = inside(u, v, 1);
        const d = inside(u, t, 1);
        const lipA = between(a, d, 0.38);
        const lipB = between(b, c, 0.38);
        face("operaMatte", sign, a, b, lipB, lipA, 1.04);
        face("operaRib", sign, lipA, lipB, c, d, j % 2 ? 0.81 : 0.93);
      }
    }
    const [x, y, z] = foot;
    out.block("operaRib", place([x - 1.25, s.sill - 0.45, z - 1.15]), rotate(2.5, 0, 0),
      [0, (y - s.sill + 0.49) * size, 0], rotate(0, 0, 1.35 * size), 0.87);
  }

  function mouth(s: Shell, nested: boolean): void {
    const { dir, foot, sill, tip, apron } = s;
    const dining = foot[2] < 10;
    const bays = full ? Math.ceil(foot[2] / 1.23) : 4;
    const setback = nested ? (foot[0] - tip[0]) * 0.66 : dining ? (dir < 0 ? 11.5 : 3.6) : 6.8;
    const projection = nested ? 0.85 : apron;
    const outward = rotate(-dir, 0, 0);
    const level = (a: Vec3, b: Vec3, y: number): Vec3 => between(a, b, (y - a[1]) / (b[1] - a[1]));
    const post = (i: number): Vec3[] => {
      const f = i / bays;
      const t = 1 - f ** 1.32;
      const top = full ? s.inside(nested ? 0.21 : 0.12, t, 0.48) : s.at(0, t);
      const spread = 1 - 0.32 * f - 0.68 * f * f;
      const x = mix(foot[0], tip[0] + dir * setback, spread);
      const z = (foot[2] - (full ? 0.42 : 0)) * f;
      const high = top[1] - sill;
      const fold = Math.min(dining ? 4.8 : dir > 0 ? 8.4 : 6.2, high * 0.54);
      const ledge = Math.min(fold * 0.41, 3.05);
      return [
        [x - dir * projection * 0.69 * spread, sill, z],
        [x - dir * projection * spread, sill + ledge, z * (1 + 0.09 * spread)],
        [x, sill + fold, z * (1 - 0.13 * spread)],
        top,
      ];
    };
    for (let i = 0; i < bays; i++) {
      const a = post(i);
      const b = post(i + 1);
      const light = nested ? 0.73 : 1.12 + 0.085 * ((i * 3) % 5);
      for (let k = 0; k < 3; k++) {
        const p = a[k]!;
        const q = b[k]!;
        const r = b[k + 1]!;
        const h = a[k + 1]!;
        face("operaGlass", dir, p, q, r, h, light * (k === 1 ? 0.72 : k === 0 ? 0.55 : 1));
        if (!full) continue;
        if (i > 0 || side > 0) out.stick("operaBronze", place(p), place(h), i % 4 ? 0.085 : 0.14, 0.2, outward);
        if (k < 2) {
          out.stick("operaBronze", place(h), place(r), k === 0 ? 0.19 : 0.12);
          continue;
        }
        for (let y = sill + (dining ? 6 : 7.5); y < h[1]; y += nested ? 4.2 : 2.7) {
          if (y <= p[1] || y <= q[1]) continue;
          const end = y < r[1] ? level(q, r, y) : level(r, h, y);
          out.rib("operaBronze", place(level(p, h, y)), place(end), 0.065, 0.085, outward);
        }
      }
    }
  }

  // The low louvres span the valleys, leaving a strip of inclined glazing below their eaves.
  function louvre(left: Shell, right: Shell): void {
    const opposed = right.dir < 0;
    const centre = opposed ? 0.5 : 0.78;
    let stop = 1;
    if (!opposed) {
      let lo = 0;
      for (let i = 0; i < 16; i++) {
        const t = (lo + stop) / 2;
        if (right.at(0, t)[1] < left.back[1]) lo = t;
        else stop = t;
      }
    }
    const small = left.foot[2] < 10;
    const columns = full ? 12 : 4;
    const steps = full ? 9 : 1;
    const bottom = (u: number): number => mix(left.sill, right.sill, u);
    const roofPoint = (u: number, t: number): Vec3 => {
      const a = left.at(1, t);
      const b = right.at(opposed ? 1 : 0, t * stop);
      const [x, y, z] = between(a, b, u);
      const eave = Math.min(1, u * 6, (1 - u) * 6);
      const crease = Math.min(u / centre, (1 - u) / (1 - centre));
      const rise = (small ? 2.35 : 4.35) * eave + (opposed ? 1.1 * Math.sin(2 * Math.PI * u) : 0.55 * eave);
      return [x, y + rise * (1 - t), z + crease * (small ? 1.3 : 3.5) * (1 - t * t)];
    };
    for (let i = 0; i < columns; i++) {
      const u = i / columns;
      const v = (i + 1) / columns;
      const a = roofPoint(u, 0);
      const b = roofPoint(v, 0);
      const base = (p: Vec3, f: number): Vec3 => [p[0], bottom(f) - 0.2, p[2] - Math.sin(Math.PI * f) * 1.45];
      const p = base(a, u);
      const q = base(b, v);
      face("operaGlass", 1, p, q, b, a, 0.58);
      if (full) {
        out.stick("operaBronze", place(p), place(a), 0.105, 0.15);
        out.stick("operaRib", place(a), place(b), 0.29, 0.37);
        out.rib("operaBronze", place(between(p, a, 0.61)), place(between(q, b, 0.61)), 0.085, 0.085, rotate(0, 0, 1));
      }
      const shade = u < centre ? 0.96 : 0.83;
      for (let j = 0; j < steps; j++) {
        const t = j / steps;
        const end = (j + 1) / steps;
        const split = full ? (j + 0.96) / steps : end;
        const c = roofPoint(v, split);
        const d = roofPoint(u, split);
        const material = i === 0 || i === columns - 1 ? "operaMatte" : "operaTile";
        if (small && split === 1) triangle(material, 1, roofPoint(u, t), roofPoint(v, t), c, shade);
        else face(material, 1, roofPoint(u, t), roofPoint(v, t), c, d, shade);
        if (full) {
          if (small && end === 1) triangle("operaMatte", 1, d, c, roofPoint(u, end), 0.74);
          else face("operaMatte", 1, d, c, roofPoint(v, end), roofPoint(u, end), 0.74);
        }
      }
    }
    if (!opposed) {
      const a = left.at(1, 1);
      const b = right.at(0, stop);
      triangle("operaRib", -1, a, b, [b[0] + 2.8, b[1] - 0.2, 0], 0.67);
    }
  }

  return (sails: Shell[]): void => {
    sails.forEach((s, i) => {
      roof(s);
      mouth(s, i > 0 && s.dir > 0);
      if (i > 0) louvre(sails[i - 1]!, s);
    });
  };
}

function quay(out: Builder, full: boolean): void {
  const n = full ? 64 : 8;
  const plan: Point[] = [[95, -60], [95, 60]];
  for (let i = 0; i <= n; i++) {
    const t = Math.PI * i / n;
    plan.push([-80 - 16 * Math.sin(t), 60 * Math.cos(t)]);
  }
  out.prism("operaQuay", plan, 0, 5.2);
  if (!full) return;
  for (let i = 0; i < plan.length; i++) {
    const [x, z] = plan[i]!;
    const [xx, zz] = plan[(i + 1) % plan.length]!;
    const count = Math.max(1, Math.round(Math.hypot(xx - x, zz - z) / 1.65));
    const dx = (xx - x) / count;
    const dz = (zz - z) / count;
    const [nx, , nz] = unit([dz, 0, -dx]);
    for (let k = 0; k < count; k++) {
      const a: Vec3 = [x + dx * k + nx * 0.025, 1.04, z + dz * k + nz * 0.025];
      out.pane("operaQuay", add(a, [dx * 0.985, 0, dz * 0.985]), [-dx * 0.97, 0, -dz * 0.97], [0, 4.1, 0], 0.97 + 0.025 * (k % 3));
      out.pane("operaQuay", lift(a, -1.04), [-nx * 0.001 - dx * 0.001 + dz * 0, 1.04, 0], [dx, 0, dz], 0.56);
    }
    out.stick("operaGranite", [x, 5.12, z], [xx, 5.12, zz], 0.18, 0.16);
  }
}

// The two curved foyers step back from the water behind projecting granite brows.
function foyer(out: Builder, full: boolean, centre: number, top: number): void {
  const n = full ? 36 : 8;
  const bow = (i: number, r: number, y: number): Vec3 => {
    const t = Math.PI * (i / n - 0.5);
    const shoulder = Math.sin(t) * Math.sign(centre);
    const reach = r + (0.8 + (r - 15) * 0.14) * shoulder - (centre < 0 ? 1.2 : 0);
    return [-60 - reach * Math.cos(t), y, centre + (23.3 + (r - 12) * 0.21) * Math.sin(t)];
  };
  const tiers: readonly (readonly [number, number, MaterialName, number])[] = full ? [
    [21.6, 5.2, "operaGranite", 0.89], [21.6, 6.55, "opening", 0.68],
    [21.4, 8.45, "operaGranite", 0.56], [23, 8.75, "operaGranite", 1],
    [19.95, 10.2, "operaGranite", 0.92], [19.95, 13.05, "opening", 0.78],
    [19.6, 14.45, "operaGranite", 0.62], [20.35, 14.68, "operaGranite", 1],
    [17.15, 15.7, "operaGranite", 0.94], [17.15, 18.1, "operaGlass", 0.68],
    [16.85, top - 3.4, "operaGranite", 0.68], [18.35, top - 3.15, "operaGranite", 1],
    [15.75, top - 2.25, "operaGlass", 0.82], [14.95, top - 0.3, "operaBronze", 0.92],
    [15.35, top, "operaGranite", 1],
  ] : [[22.8, 5.2, "operaGranite", 1], [19, 16, "operaGlass", 0.75], [15.35, top, "operaGranite", 1]];
  for (let i = 0; i < n; i++) {
    for (let j = 0; j + 1 < tiers.length; j++) {
      const [r, y, mat, shade] = tiers[j]!;
      const [rr, yy] = tiers[j + 1]!;
      const a = bow(i, r, y);
      const b = bow(i, rr, yy);
      out.quad(mat, a, bow(i + 1, r, y), bow(i + 1, rr, yy), b, shade);
      if (full && (mat === "operaGlass" || mat === "opening")) out.stick("operaBronze", a, b, 0.115, 0.165);
    }
    out.tri("operaGranite", [-60, top, centre], bow(i, 15.35, top), bow(i + 1, 15.35, top));
  }
}

function harbourStair(out: Builder, full: boolean): void {
  const count = full ? 60 : 5;
  const run = 22 / count;
  const rise = 10 / count;
  out.box("operaGranite", [-74.6, 5.2, 40], [-72, 15.2, 55.5], 0.94, "-y");
  for (let i = 1; i <= count; i++) {
    out.block("operaGranite", [-50 - i * run, 5.2, 51.9], [run, 0, 0], [0, i * rise, 0], [0, 0, 3.6], 0.94);
  }
  out.block("operaGranite", [-50, 5.2, 55.42], [-22, 10, 0], [0, 0.8, 0], [0, 0, 0.42]);
  out.box("operaGranite", [-74.6, 15.2, 55.42], [-72, 16, 55.84]);
  if (!full) return;
  out.stick("operaGranite", [-50, 6, 55.63], [-72, 16, 55.63], 0.53, 0.115, [0, 1, 0], 0.73);
  for (let x = -74; x < -50; x += 1.42) {
    const height = Math.min(10, (-50 - x) * 10 / 22);
    out.pane("operaGranite", [x, 5.2, 55.51], [0.05, 0, 0], [0, height, 0], 0.58);
  }
}

function podium(out: Builder, full: boolean): void {
  out.box("operaGranite", [-60, 5.2, -52], [55, 15.2, 52], 0.94, "-y");
  harbourStair(out, full);
  for (const side of [-1, 1]) {
    const east = side < 0;
    const high = east ? 22.478 : 23.9;
    const shoulder = east ? 18.214 : 18.7;
    const offset = east ? 4 : 0;
    foyer(out, full, side * 25.4, high);
    const profile: Point[] = [
      [-60, high], [-41 + offset, high], [-24 + offset, shoulder], [-16 + offset, shoulder], [-5 + offset, 15.2],
    ];
    for (let i = 0; i + 1 < profile.length; i++) {
      const [x, y] = profile[i]!;
      const [xx, yy] = profile[i + 1]!;
      const a: Vec3 = [x, y, side * 52];
      const b: Vec3 = [xx, yy, side * 52];
      const c: Vec3 = [xx, yy, 0];
      const d: Vec3 = [x, y, 0];
      if (east) out.quad("operaGranite", d, c, b, a);
      else out.quad("operaGranite", a, b, c, d);
      for (const edge of [0, 52]) {
        const z = edge * side;
        const l: Vec3 = [x, 15.18, z];
        const r: Vec3 = [xx, 15.18, z];
        const p: Vec3 = [xx, yy, z];
        const q: Vec3 = [x, y, z];
        if ((edge === 0) === east) out.quad("operaGranite", l, r, p, q);
        else out.quad("operaGranite", q, p, r, l);
      }
      if (full) out.stick("operaGranite", a, b, 0.32, 0.24);
    }
    out.box("operaGranite", [-62, 5.2, east ? -52 : 0], [-59.99, high - 0.01, east ? 0 : 52]);
    const z = side * 52;
    for (const [x, end] of [[-33, -24], [-22, -7], [-5, 28], [44, 54]] as const) {
      out.pane("opening", [side > 0 ? x : end, 11.45, z + side * 0.06], [(end - x) * side, 0, 0], [0, 0.76, 0], 0.67);
      if (!full) continue;
      out.stick("operaGranite", [x, 12.28, z], [end, 12.28, z], 0.77, 0.19);
      for (let j = x + 1.5; j < end; j += 1.5) {
        out.rib("operaBronze", [j, 11.45, z], [j, 12.21, z], 0.065, 0.11, [0, 0, side]);
      }
    }
    if (!full) continue;
    for (const h of [10, 15.2]) {
      out.block("operaGranite", [-62, h - 0.14, z], [117, 0, 0], [0, 0.14, 0], [0, 0, 0.32 * side], 0.76);
    }
    for (let x = -61; x < 55; x += 1.42) {
      let y = 15.2;
      if (x < -60) y = high;
      for (let i = 1; i < profile.length; i++) {
        const [a, h] = profile[i - 1]!;
        const [b, k] = profile[i]!;
        if (x >= a && x <= b) y = mix(h, k, (x - a) / (b - a));
      }
      out.pane("operaGranite", [x, 5.2, z + side * 0.022], [0.045 * side, 0, 0], [0, y - 5.24, 0], 0.53);
    }
    for (const [start, end] of [[east ? -56 : -69, east ? -52 : -65], [-13, -8], [-2, 28], [42, 47]] as const) {
      const width = end - start;
      const wall = start < -60 ? 55.5 : z;
      out.pane("opening", [side > 0 ? start : end, 5.21, wall + side * 0.1], [side * width, 0, 0], [0, 3.3, 0]);
      out.block("operaGranite", [start - 0.35, 8.45, wall], [width + 0.7, 0, 0], [0, 0.32, 0], [0, -0.52, side * 2.1]);
      for (let x = start; x <= end; x += 1.5) {
        out.stick("operaBronze", [x, 5.2, wall + side * 0.13], [x, 8.5, wall + side * 0.13], 0.12);
        if (width > 8 && (x - start) % 3 === 0) {
          out.stick("operaGranite", [x, 5.2, z + side * 1.85], [x, 8.13, z + side * 1.85], 0.18);
        }
      }
    }
    for (const h of [15.52, 16.24]) out.stick("operaBronze", [0, h, z], [55, h, z], 0.075);
    for (let x = 0; x <= 55; x += 2.5) out.stick("operaBronze", [x, 15.2, z], [x, 16.27, z], 0.065);
  }
}

function stairs(out: Builder, full: boolean): void {
  out.box("operaGranite", [55, 5.2, 45], [70, 15.2, 52], 0.94, "-y -x");
  out.box("operaGranite", [70, 5.2, 45], [92, 10, 52], 0.94, "-y -x");
  out.tri("operaGranite", [70, 10, 52], [86, 10, 52], [70, 15.2, 52], 0.94);
  out.tri("operaGranite", [70, 10, 45], [70, 15.2, 45], [86, 10, 45], 0.94);
  out.quad("operaGranite", [70, 15.2, 52], [86, 10, 52], [86, 10, 45], [70, 15.2, 45]);
  const count = full ? 64 : 6;
  const tread = 37 / count;
  for (let i = 0; i < count; i++) {
    const x = 55 + tread * i;
    const y = 15.2 - 10 * i / count;
    out.block("operaGranite", [x, 5.2, -45], [tread, 0, 0], [0, y - 5.2, 0], [0, 0, 62], 0.98);
    if (full && i < count - 1) {
      out.block("operaGranite", [x + tread - 0.01, y - 0.14, -45], [0.025, 0, 0], [0, 0.1, 0], [0, 0, 62], 0.72);
    }
  }
  // The restaurant stands on its own block of the podium, west of the steps.
  out.box("operaGranite", [55, 5.2, 17], [65, 15.2, 45], 0.96, "-y");
  out.quad("operaGranite", [65, 15.2, 45], [86.2, 13.35, 45], [86.2, 13.35, 17], [65, 15.2, 17]);
  out.quad("operaGranite", [65, 5.2, 17], [65, 15.2, 17], [86.2, 13.35, 17], [86.2, 5.2, 17], 0.92);
  out.box("operaGranite", [86.2, 5.2, 17], [92, 13.35, 45], 0.96, "-y");
  out.pane("opening", [92.05, 7.6, 43], [0, 0, -24], [0, 3.4, 0]);
  if (!full) return;
  for (let z = 19; z <= 43; z += 2) out.stick("operaBronze", [92.12, 7.6, z], [92.12, 11, z], 0.14);
  out.pane("opening", [86.25, 5.2, 52.04], [5.75, 0, 0], [0, 3.7, 0], 0.74);
  out.block("operaGranite", [86, 8.9, 52], [6, 0, 0], [0, 0.29, 0], [0, 0, 1.6]);
  out.stick("operaGranite", [55, 15.2, 52], [70, 15.2, 52], 0.38, 0.18);
  out.stick("operaGranite", [70, 15.2, 52], [86, 10, 52], 0.38, 0.18);
  for (let x = 55.44; x < 86; x += 1.42) {
    const height = 10 - Math.max(0, x - 70) * 5.2 / 16;
    out.pane("operaGranite", [x, 5.2, 52.022], [0.045, 0, 0], [0, height - 0.04, 0], 0.53);
  }
  for (const z of [-44.85, -24, -3, 16.78]) {
    for (let i = 0; i <= count; i += 4) {
      const x = 55 + i * tread;
      const y = 15.2 - 10 * i / count;
      out.stick("operaBronze", [x, y, z], [x, y + 1.04, z], 0.065);
    }
    for (const h of [0.54, 1.04]) out.stick("operaBronze", [55, 15.2 + h, z], [92, 5.2 + h, z], 0.07);
  }
}

function build(detail: Detail): Mesh {
  const full = detail === "full";
  const out = new Builder();
  quay(out, full);
  podium(out, full);
  stairs(out, full);
  const main = halls.map(shell);
  const dining = restaurant.map(shell);
  for (const side of [-1, 1]) {
    half(out, full, 22, SPLAY, 1, 0, side)(main);
    half(out, full, -24, -SPLAY, 0.82, 4, side)(main);
    half(out, full, 30, 0, 1, 0, side)(dining);
  }
  return out.done();
}

export const sydneyOperaHouse: Landmark = {
  id: "sydney-opera-house",
  name: { en: "Sydney Opera House", ja: "シドニー・オペラハウス" },
  place: { en: "Sydney, Australia", ja: "オーストラリア・シドニー" },
  year: 1973,
  height: HEIGHT,
  heightSource: { en: "English Wikipedia: highest roof point 67 m above sea level", ja: "ウィキペディア英語版：屋根の最高点は海面から67m" },
  at: { lon: 151.21514, lat: -33.85681 },
  turn: 265,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Mfield, Matthew Field (CC BY-SA 3.0), Boyd159 (CC BY-SA 4.0), Cabrils (CC BY-SA 4.0), Dietmar Rabich (CC BY-SA 4.0), James Cridland (CC BY 2.0) and Hpeterswald (CC BY-SA 3.0) and Whiteghost.ink (CC BY-SA 4.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "Mfield, Matthew Field（CC BY-SA 3.0）、Boyd159（CC BY-SA 4.0）、Cabrils（CC BY-SA 4.0）、Dietmar Rabich（CC BY-SA 4.0）、James Cridland（CC BY 2.0）、Hpeterswald（CC BY-SA 3.0）、Whiteghost.ink（CC BY-SA 4.0）の写真（ウィキメディア・コモンズ）をなぞって作成。大きさはウィキペディア英語版によります",
    },
    basedOn: {
      en: "The Concert Hall, Joan Sutherland Theatre and restaurant seen from the harbour and the southern steps, with the fan of chevron tiles on each shell",
      ja: "港と南の大階段から見たコンサートホール、ジョーン・サザーランド劇場、レストランの姿。貝のような屋根には山形のタイル模様が扇状に広がります",
    },
  },
  tags: ["monument", "opera", "australia"],
  status: "real",
  setting: { surroundings: "waterfront", light: "flood", lamp: "#fff9eb" },
  build,
};
