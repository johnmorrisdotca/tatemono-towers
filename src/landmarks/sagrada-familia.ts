import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import { archHead, archWall } from "../parts/arch.ts";
import { dome, type Profile } from "../parts/dome.ts";
import { figure } from "../parts/monument.ts";
import type { Detail, Landmark } from "../types.ts";
import { add, cross, dot, hash, scale, sub, unit } from "../vec.ts";

const old = "gaudiOld";
const deep = "gaudiDeep";
const stone = "gaudiStone";
const pale = "gaudiPale";
const red = "gaudiRed";
const gold = "gaudiGold";
const white = "gaudiWhite";
const green = "gaudiGreen";
const cypress = "gaudiCypress";
const glass = "gaudiStar";
const dark = "opening";
const tau = 2 * Math.PI;
const sides = [-1, 1] as const;
const up: Vec3 = [0, 1, 0];

type Face = (u: number, y: number, depth?: number) => Vec3;

function face(x: number, z: number, angle: number): Face {
  const s = Math.sin(angle);
  const c = Math.cos(angle);
  return (u, y, depth = 0) => [x + u * c + depth * s, y, z - u * s + depth * c];
}

function radius(profile: Profile, y: number): number {
  for (let i = 1; i < profile.length; i++) {
    const [r, h] = profile[i]!;
    if (h >= y) {
      const [r0, h0] = profile[i - 1]!;
      return r0 + (r - r0) * (y - h0) / (h - h0);
    }
  }
  return profile[profile.length - 1]![0];
}

function chip(out: Builder, m: MaterialName, [x, y, z]: Vec3, w: number, h: number, d: number, shade = 1): void {
  const edge: Vec3[] = [[x, y, z + d], [x + w, y, z], [x, y, z - d], [x - w, y, z]];
  for (let i = 0; i < 4; i++) {
    const a = edge[i]!;
    const b = edge[(i + 1) % 4]!;
    out.tri(m, a, b, [x + w * 0.12, y + h, z], shade);
    out.tri(m, b, a, [x, y - h, z + d * 0.12], shade * 0.76);
  }
}

function gable(out: Builder, m: MaterialName, p: Face, half: number, foot: number, peak: number, depth: number, shade = 1): void {
  const a = p(-half, foot);
  const b = p(half, foot);
  const c = p(0, peak);
  const l = p(-half, foot, -depth);
  const r = p(half, foot, -depth);
  const t = p(0, peak, -depth);
  out.tri(m, a, b, c, shade);
  out.tri(m, r, l, t, shade);
  out.quad(m, b, r, t, c, 0.87);
  out.quad(m, c, t, l, a, 0.94);
  out.quad(m, a, l, r, b, 0.65);
}

function lancet(out: Builder, p: Face, x: number, y: number, w: number, h: number, d: number): void {
  const l = p(x - w, y + h * 0.79, d);
  const r = p(x + w, y + h * 0.79, d);
  out.quad(dark, p(x - w, y, d), p(x + w, y, d), r, l, 0.78);
  out.tri(dark, l, r, p(x, y + h, d));
}

function rose(out: Builder, p: Face, y: number, r: number, d: number, m: MaterialName, petals: number): void {
  const at = (i: number, k: number, lift = 0): Vec3 => {
    const a = tau * i / petals;
    return p(Math.cos(a) * r * k, y + Math.sin(a) * r * k, d + lift);
  };
  for (let i = 0; i < petals; i++) {
    out.tri(dark, p(0, y, d), at(i, 0.2), at(i + 1, 0.2));
    out.quad(m, at(i, 0.25), at(i + 1, 0.25), at(i + 1, 0.2), at(i, 0.2), 1.1);
    const a = at(i + 0.41, 0.28);
    const b = at(i + 0.14, 0.79);
    const c = at(i + 0.86, 0.79);
    out.quad(dark, a, b, c, at(i + 0.59, 0.28), 0.83);
    out.quad(dark, b, at(i + 0.29, 0.93), at(i + 0.71, 0.93), c);
    out.quad(m, at(i, 1.04, 0.09), at(i + 1, 1.04, 0.09), at(i + 1, 0.96), at(i, 0.96), 1.07);
    out.tri(m, at(i - 0.14, 0.8), at(i + 0.14, 0.8), at(i, 0.28, 0.11), 1.08);
  }
}

const christ: Profile = [[8.6, 45], [8.3, 70], [7.9, 83], [6.8, 110], [5, 137], [3, 150], [1.6, 158]];
const evangelist: Profile = [[4.8, 45], [4.5, 70], [3.6, 95], [2.7, 109], [1.7, 122], [1.05, 126.5]];
const virgin: Profile = [[8.85, 30], [8.02, 65], [5.55, 90], [3.35, 110], [1.6, 120], [0.8, 128]];

function lantern(out: Builder, detail: Detail, x: number, z: number, profile: Profile): void {
  const full = detail === "full";
  const round = profile === virgin;
  const main = profile === christ;
  const cut = main ? 0.65 : 0.47;
  const outline = full ? profile : profile.filter((_, i) => i === 0 || i === 2 || i >= profile.length - 2);
  const corners: Vec3[] = [];
  for (let j = 0; j < 4; j++) {
    const p = face(0, 0, j * tau / 4);
    if (round) {
      const n = full ? 3 : 2;
      for (let k = 0; k < n; k++) {
        const a = (j + k / n) * tau / 4;
        corners.push([Math.sin(a), 0, Math.cos(a)]);
      }
    } else {
      corners.push(p(-cut, 0, 1));
      if (full) corners.push(p(0, 0, 1));
      corners.push(p(cut, 0, 1));
    }
  }
  for (let j = 0; j < corners.length; j++) {
    const a = corners[j]!;
    const b = corners[(j + 1) % corners.length]!;
    const normal = unit(cross(sub(b, a), up));
    const point = (u: number, y: number, lift = 0): Vec3 => {
      const r = radius(outline, y);
      return [x + r * (a[0] + u * (b[0] - a[0])) + lift * normal[0], y,
        z + r * (a[2] + u * (b[2] - a[2])) + lift * normal[2]];
    };
    const cap = outline[outline.length - 1]![1];
    out.tri(pale, point(0, cap), point(1, cap), [x, cap, z]);
    for (let k = 1; k < outline.length; k++) {
      const bottom = outline[k - 1]![1];
      const top = outline[k]![1];
      const m = bottom < 83 ? stone : pale;
      const rows = full ? Math.ceil((top - bottom) / (5.4 - (bottom - 30) * 0.026)) : 1;
      const pitch = (top - bottom) / rows;
      if (full) {
        const w = Math.min(main ? 0.48 : 0.29, outline[k]![0] * 0.13);
        out.rib(m, point(0, bottom, -0.055), point(0, top, -0.055), w, w * 1.12, normal);
      }
      for (let row = 0; row < rows; row++) {
        const y = bottom + row * pitch;
        const at = (u: number, v: number, lift = 0): Vec3 => point(u, y + pitch * v, lift);
        out.quad(m, at(0, 0), at(1, 0), at(1, 1), at(0, 1), 0.84 + hash(k, j, row) * 0.16);
        if (!full) continue;
        const relief = Math.min(main ? 0.31 : 0.19, radius(profile, y) * 0.085);
        const w = 0.112 - 0.032 * (y - 45) / (cap - 45);
        const crown = 0.82 + 0.07 * hash(j, row, k);
        out.tri(deep, at(0.5 - w, crown, 0.015), at(0.5, 0.24, 0.015), at(0.5 + w, crown, 0.015), 0.81);
        for (const s of sides) {
          const u = 0.5 + s * 0.217;
          out.tri(deep, at(u - w, 0.09, 0.015), at(u + w, 0.09, 0.015), at(u, crown - 0.13, 0.015), 0.91);
          const lo = 0.5 + s * 0.056;
          const hi = 0.5 + s * 0.195;
          const foot = at(lo, 0.02, relief);
          const tip = at(hi, 0.94, relief * 0.7);
          out.quad(m, at(lo - 0.065, 0.02), foot, tip, at(hi - 0.061, 0.94), 1.06);
          out.quad(m, foot, at(lo + 0.065, 0.02), at(hi + 0.061, 0.94), tip, 0.84);
        }
        out.quad(m, at(0.18, 0.91), at(0.82, 0.91), at(0.82, 1, relief * 0.6), at(0.18, 1, relief * 0.6), 0.81);
      }
    }
  }
}

function summit(out: Builder, full: boolean): void {
  const limb = (origin: Vec3, axis: Vec3, side: Vec3, sections: Profile): void => {
    const front = cross(side, axis);
    const n = full ? 8 : 4;
    const at = (i: number, [r, h]: readonly [number, number]): Vec3 => {
      const a = (i + (full ? 0 : 0.5)) * tau / n;
      const w = full ? r * (i % 2 ? 1.13 : 1) : r * Math.SQRT2;
      return add(add(origin, scale(axis, h)), add(scale(side, w * Math.sin(a)), scale(front, w * Math.cos(a))));
    };
    for (let j = 1; j < sections.length; j++) {
      const low = sections[j - 1]!;
      const high = sections[j]!;
      for (let i = 0; i < n; i++) {
        const a = at(i, low);
        const b = at(i + 1, low);
        const shade = full && i % 2 ? 0.84 : 1.08;
        if (!high[0]) out.tri(white, a, b, at(i, high), shade);
        else out.quad(white, a, b, at(i + 1, high), at(i, high), shade);
      }
    }
  };
  limb([0, 0, 0], up, [1, 0, 0], [[1.85, 157.8], [1.26, 162.7], [1.54, 164.7], [1.31, 167.3], [1.93, 170.8], [0, 172.5]]);
  for (let i = 0; i < 4; i++) {
    const a = i * tau / 4;
    limb([0, 164.7, 0], [Math.sin(a), 0, Math.cos(a)], up, [[1.6, 0], [1.32, 3.4], [1.84, 6.05], [0, 6.9]]);
  }
}

function symbol(out: Builder, detail: Detail, x: number, z: number): void {
  const full = detail === "full";
  const angle = Math.atan2(x, z);
  const p = face(x, z, angle);
  dome(out, white, [[1.08, 126.4], [1.46, 127.9], [0.82, 129.1], [1.05, 131.5]], x, z, detail,
    { segs: full ? 8 : 4, paint: i => i < 2 ? gold : white });
  for (const s of sides) {
    const feathers = full ? 7 : 1;
    const root = p(s * 0.42, 128.6, -0.24);
    const edge = (t: number): Vec3 => p(s * (2.6 + 0.7 * Math.sin(t * 2.36)), 129.8 + 5.2 * t, -1.22 - t * 0.6);
    for (let i = 0; i < feathers; i++) {
      const f = i / feathers;
      const b = edge(f);
      const c = edge((i + 1) / feathers);
      const rim = s > 0 ? [root, b, c] : [root, c, b];
      const mid = scale(add(root, add(b, c)), 1 / 3);
      const offset = scale(unit(cross(sub(b, root), sub(c, root))), 0.24 * s);
      const ridge = add(mid, offset);
      const back = sub(mid, offset);
      for (let j = 0; j < 3; j++) {
        const l = rim[j]!;
        const r = rim[(j + 1) % 3]!;
        out.tri(white, l, r, ridge, j === 2 ? 0.91 : 1.18);
        out.tri(white, r, l, back, 1.07);
      }
    }
  }
  if (!full) {
    chip(out, white, p(0, 132), 1.04, 1.83, 1.04);
    return;
  }
  if (x < 0 && z > 0) {
    figure(out, white, p(0, 129.1, 0.6), 4.72, angle, detail, "out");
    return;
  }
  chip(out, white, p(0, 131.39, 0.24), 1.22, 2.14, 1.19);
  chip(out, white, p(0, 133.03, 0.75), 0.84, 0.86, 0.92);
  if (z > 0) {
    out.stick(gold, p(0, 133.18, 1.1), p(0, 132.94, 2.12), 0.45);
    chip(out, gold, p(0, 132.87, 2.07), 0.21, 0.41, 0.21);
  } else if (x < 0) {
    chip(out, white, p(0, 132.72, 1.43), 0.68, 0.47, 0.63);
    for (const s of sides) out.stick(white, p(s * 0.42, 133, 0.56), p(s * 1.47, 134.16, 0.68), 0.31);
  } else {
    for (let i = 0; i < 9; i++) chip(out, white, p(0.73 * Math.sin(tau * i / 9), 133 + 0.67 * Math.cos(tau * i / 9), 0.24), 0.3, 0.47, 0.31);
  }
}

// The star has a pair of polar points and two staggered rings of five.
function star(out: Builder, detail: Detail): void {
  dome(out, white, [[0.8, 127.8], [0.56, 130], [0.33, 134.5]], 26, 0, detail,
    { segs: 8, paint: (_, j) => j % 2 ? glass : white });
  const centre: Vec3 = [26, 134.5, 0];
  const directions: Vec3[] = [up, [0, -1, 0]];
  for (const s of sides) {
    for (let i = 0; i < 5; i++) {
      const a = (i + (s > 0 ? 0 : 0.5)) * tau / 5 + 0.2;
      directions.push(unit([Math.sin(a), 0.5 * s, Math.cos(a)]));
    }
  }
  for (const v of directions) {
    const tip = add(centre, scale(v, 3.5));
    const neighbours = directions.filter(w => dot(w, v) > 0.4 && dot(w, v) < 0.5);
    for (const a of neighbours) {
      const edge = neighbours.filter(w => dot(a, w) > 0.4 && dot(a, w) < 0.5);
      const corner = (w: Vec3): Vec3 => add(centre, scale(unit(add(add(a, v), w)), 1.18));
      const l = corner(edge[0]!);
      const r = corner(edge[1]!);
      const normal = cross(sub(r, l), sub(tip, l));
      const shade = 0.74 + 0.44 * Math.abs(a[0]);
      if (dot(normal, v) > 0) out.tri(glass, l, r, tip, shade);
      else out.tri(glass, r, l, tip, shade);
      if (detail === "full") out.stick(deep, l, tip, 0.047);
    }
  }
}

const bellProfile: Profile = [[3.4, 0], [3.4, 55], [3.21, 65], [2.72, 75], [2.12, 83], [1.68, 87], [1.25, 94], [0.8, 101]];

function pinnacle(out: Builder, detail: Detail, x: number, z: number, size: number, height: number): void {
  const full = detail === "full";
  const h = height / 107;
  const ring: Profile = full
    ? [[1.86, 86], [2.02, 88], [1.18, 90.3], [1.33, 92.7], [0.99, 94.2], [1.55, 96], [0.94, 97.7], [0.73, 101.2], [0.97, 102.1], [0.56, 103.7]]
    : [[1.9, 86], [1.16, 95], [0.6, 104]];
  if (!full) {
    dome(out, red, ring.map(([r, y]) => [r * size, y * h]), x, z, detail, { segs: 4, paint: i => i ? gold : red });
  } else {
    for (let j = 1; j < ring.length; j++) {
      const at = (i: number, k: number): Vec3 => {
        const [r, y] = ring[k]!;
        const a = (i + (k % 2) * 0.5) * tau / 8;
        return [x + r * size * Math.sin(a), y * h, z + r * size * Math.cos(a)];
      };
      for (let i = 0; i < 8; i++) {
        const a = at(i, j - 1);
        const b = at(i + 1, j - 1);
        const c = at(i + 1, j);
        const d = at(i, j);
        const centre = scale(add(add(a, b), add(c, d)), 0.25);
        const peak: Vec3 = [x + (centre[0] - x) * 1.24, centre[1], z + (centre[2] - z) * 1.24];
        const m = j < 3 ? pale : j < 5 || j > 7 ? red : gold;
        out.tri(m, a, b, peak, 0.86);
        out.tri(i % 2 ? white : m, b, c, peak);
        out.tri(m, c, d, peak, 1.12);
        out.tri(i % 2 ? m : j < 3 ? stone : white, d, a, peak);
      }
    }
    for (let i = 0; i < 4; i++) {
      const p = face(x, z, i * tau / 4);
      chip(out, gold, p(0, 96 * h, 1.34 * size), 0.65, 0.92, 0.65);
      const disk = (j: number): Vec3 => p(0.4 * Math.cos(j * tau / 8), 96 * h + 0.46 * Math.sin(j * tau / 8), 1.34 * size + 0.56);
      for (let j = 0; j < 8; j++) out.tri(dark, p(0, 96 * h, 1.34 * size + 0.67), disk(j), disk(j + 1));
      for (let k = 0; k < 8; k++) {
        const y = 81.8 + 0.94 * k;
        chip(out, white, p(0, y * h, radius(bellProfile, y) * size + 0.22), 0.28, 0.48, 0.37, 0.97);
      }
    }
  }
  const centre = height - 2.03 * size;
  if (!full) {
    for (const s of sides) {
      const p = face(x, z, s > 0 ? 0 : Math.PI);
      const edge = (i: number): Vec3 => p(size * 1.85 * Math.sin(i * tau / 6), centre + size * 2.03 * Math.cos(i * tau / 6));
      for (let i = 0; i < 6; i++) out.tri(i % 2 ? red : gold, p(0, centre, 0.58 * size), edge(i + 1), edge(i));
    }
    return;
  }
  const n = 16;
  for (const s of sides) {
    const p = face(x, z, s > 0 ? 0 : Math.PI);
    const at = (i: number, r: number, d: number): Vec3 => p(size * r * Math.cos(tau * i / n), centre + size * r * Math.sin(tau * i / n), d * size);
    for (let i = 0; i < n; i++) {
      out.tri(i % 2 ? gold : red, p(0, centre, 0.61 * size), at(i, 1.7, 0.32), at(i + 1, 1.7, 0.32), i % 2 ? 0.87 : 1.03);
      out.quad(gold, at(i, 1.7, 0.32), at(i, 1.7, 0), at(i + 1, 1.7, 0), at(i + 1, 1.7, 0.32));
      if (s > 0 && !(i % 2)) {
        const [bx, by, bz] = at(i, 1.7, 0);
        const r = 0.33 * size;
        dome(out, white, [[0, by - r], [0.86 * r, by - r / 2], [0.86 * r, by + r / 2], [0, by + r]], bx, bz, detail, { segs: 6 });
      }
    }
    for (let i = 0; i < 4; i++) {
      const j = i * 4;
      out.quad(gold, at(j - 1, 0.24, 0.69), at(j - 0.55, 1.42, 0.5), at(j + 0.55, 1.42, 0.5), at(j + 1, 0.24, 0.69), 1.13);
    }
    chip(out, white, p(0, centre, 0.66 * size), 0.24, 0.24, 0.15);
  }
}

function belfry(out: Builder, detail: Detail, x: number, z: number, height: number): void {
  const full = detail === "full";
  const m = z > 0 ? old : stone;
  const size = Math.abs(x) > 10 ? 0.92 : 1;
  const h = height / 107;
  const r = (y: number): number => radius(bellProfile, y) * size;
  const drum = (material: MaterialName, outline: Profile, segs: number, shade = 1): void => {
    dome(out, material, outline.map(([w, y]) => [w * size, y * h]), x, z, detail, { segs, shade: () => shade });
  };
  if (!full) {
    drum(m, [[3.4, 0], [3.4, 55], [2.72, 75], [1.68, 87]], 6);
    for (let i = 0; i < 6; i++) {
      const p = face(x, z, (i + 0.5) * tau / 6);
      const edge = (s: number, y: number): Vec3 => p(s * 0.19 * r(y), h * y, 0.866 * r(y) + 0.025);
      for (const [a, b] of [[38, 51], [55, 75], [75, 85]] as const) {
        out.quad(dark, edge(-1, a), edge(1, a), edge(1, b), edge(-1, b), 0.75);
      }
    }
    pinnacle(out, detail, x, z, size, height);
    return;
  }
  const rib = z > 0 ? old : stone;
  drum(m, [[3.53, 0], [3.53, 3.4], [3.4, 4.2], [3.4, 36.8], [3.53, 37.6], [3.4, 38], [0, 38]], 16, 1.13);
  drum(dark, [[1.23, 38], [1.23, 51]], 12, 0.45);
  drum(m, [[0, 51], [3.4, 51], [3.56, 51.4], [3.4, 51.6], [3.52, 53], [3.4, 53.22], [3.48, 54.8], [3.4, 55], [2.05, 55]], 16, 1.21);
  drum(dark, [[2.1, 55], [2, 65], [1.74, 75], [1.34, 83], [1.1, 87]], 12, 0.31);
  const step = tau / 12;
  for (let i = 0; i < 12; i++) {
    const angle = i * step;
    const axis: Vec3 = [Math.sin(angle), 0, Math.cos(angle)];
    const pier = face(x, z, angle);
    const p = face(x, z, angle + step / 2);
    const shaft = (y: number, offset = 0): Vec3 => pier(0, y * h, r(y) + offset);
    out.stick(rib, shaft(37.8, -0.35), shaft(51.15, -0.35), 0.77 * size, 1.12 * size, axis, 1.02);
    const crown = archHead("round", 1.12 * size, 0.56, 2);
    for (let j = 0; j < 4; j++) {
      const [u, a] = crown[j]!;
      const [v, b] = crown[j + 1]!;
      const front = 3.29 * size;
      const l = p(u, 50.28 * h + a, front);
      const q = p(v, 50.28 * h + b, front);
      out.quad(m, l, q, p(v, 51.1 * h, front), p(u, 51.1 * h, front));
      out.quad(deep, l, p(u, l[1], front - 0.7), p(v, q[1], front - 0.7), q, 0.68);
    }
    for (const y of [38, 50.38]) chip(out, rib, shaft(y, -0.13), 0.52, 0.75, 0.55);
    for (let row = 0; row < 2; row++) {
      for (let j = 0; j < 6; j++) {
        const t = face(x, z, angle + step * (j + 0.5) / 6);
        const y = (51.76 + row * 1.58 + (i % 3) * 0.18 + j * 0.026) * h;
        const d = 3.37 * size;
        const high = y + 0.36 + hash(i, j, row) * 0.24;
        out.quad(pale, t(-0.08, y, d), t(0.08, y, d), t(0.07, high, d + 0.29), t(-0.06, high, d + 0.29), 1.09);
      }
    }
    chip(out, rib, shaft(53.03, 0.09), 0.29, 0.34, 0.33);
    // The ribs run down to the shadowed core. Each shelf spans just the opening between them.
    for (const [a, b] of [[54.7, 65], [65, 75], [75, 83], [83, 87]] as const) {
      const at = (s: number, y: number, front: boolean): Vec3 =>
        pier(s * r(y) * 0.096, y * h, front ? r(y) + 0.31 * size : r(y) * 0.57);
      out.quad(rib, at(-1, a, true), at(1, a, true), at(1, b, true), at(-1, b, true), 1.2);
      for (const s of sides) {
        const l = s < 0;
        out.quad(m, at(s, a, !l), at(s, a, l), at(s, b, l), at(s, b, !l), 0.72);
      }
    }
    for (let j = 0; j < 29; j++) {
      const t = (j + i / 12) / 29;
      const y = 55.08 + 31.2 * t * (1.21 - 0.21 * t);
      const at = (s: number, v: number, lift: number): Vec3 =>
        p(s * 0.194 * r(y), (y + v) * h, 0.966 * r(y) + lift * size);
      const left = at(-1, 0.46, 0.27);
      const right = at(1, 0.46, 0.27);
      out.quad(m, at(-1, 0, 0.2), at(1, 0, 0.2), right, left, 0.9);
      out.quad(rib, left, right, at(1, 0.66, -0.45), at(-1, 0.66, -0.45), 1.24);
    }
    for (let j = 0; j < 5; j++) {
      const y = 5.5 + j * 6.35;
      if ((i + j) % 3 === 0) lancet(out, p, 0, y * h, 0.24, 3.6 * h, 3.43 * size);
      const d = 3.41 * size;
      out.quad(m, p(-0.44, y * h, d), p(0.44, y * h, d), p(0.44, y * h + 0.1, d), p(-0.44, y * h + 0.1, d), 0.68);
    }
    if (Math.cos(angle) * z > 3) {
      for (let j = 0; j < 30; j++) {
        const y = 55.36 + j * 1.01;
        const w = 0.092 * r(y);
        const d = r(y) + 0.342 * size;
        const low = y * h;
        const high = low + 0.21 + hash(j, i, 6) * 0.34;
        const inset = r(high / h) + 0.294 * size;
        out.quad(rib, pier(-w, low, d), pier(w, low, d), pier(w, high, inset), pier(-w, high, inset), 0.73 + hash(j, i, 9) * 0.22);
      }
      out.rib(m, shaft(3.4, -0.03), shaft(36.5, -0.03), 0.37, 0.37, axis);
      for (let k = 0; k < 17; k++) {
        const y = 6 + 1.87 * k;
        const u = hash(i, k, 3) - 0.5;
        chip(out, k % 4 ? m : rib, pier(u, y * h, r(y) + 0.21), 0.31, 0.41 + hash(i, k, 1) * 0.78, 0.43, 0.91 + hash(i, k, 7) * 0.29);
      }
    }
  }
  const angle = z > 0 ? 0 : Math.PI;
  const p = face(x, z, angle);
  const ledge = 30.8 * h;
  chip(out, m, p(0, ledge - 0.44, r(30) + 0.28), 1.06, 1.45, 0.91);
  figure(out, z > 0 ? old : pale, p(0, ledge, r(30) + 0.63), 4.17, angle, detail, x > 0 ? "out" : "down");
  chip(out, m, p(0, ledge + 4.45, r(30) + 0.32), 1.17, 1.56, 1.09);
  pinnacle(out, detail, x, z, size, height);
}

function drip(out: Builder, p: Face, u: number, y: number, d: number, w: number, length: number, seed: number): void {
  const a = p(u - w, y, d);
  const b = p(u + w, y, d);
  const c = p(u, y + w * 1.7, d);
  const crest = p(u + w * (seed - 0.5), y, d + w * 1.85);
  const tip = p(u + w * (0.7 - seed), y - length, d + w * 1.2);
  const m = seed > 0.76 ? stone : old;
  out.tri(m, a, crest, c, 1.13);
  out.tri(m, crest, b, c, 0.93);
  out.tri(m, a, tip, crest, 1.04);
  out.tri(m, tip, b, crest, 0.85);
  out.tri(deep, b, tip, a, 0.75);
}

function nativity(out: Builder, detail: Detail): void {
  const full = detail === "full";
  for (const x of [-12, 0, 12]) {
    const main = x === 0;
    const w = main ? 5 : 3.21;
    const half = main ? 7.7 : 4.3;
    const spring = main ? 12 : 9.4;
    const apex = main ? 30 : 22;
    const peak = main ? 42 : 31;
    const front = main ? 37.55 : 36.32;
    const p = face(x, front, 0);
    const depth = front - 32.7;
    if (!full) {
      out.box(old, p(-half, 0, -7), p(half, apex));
      lancet(out, p, 0, 0.1, w, apex - 1, 0.04);
    } else {
      archWall(out, old, p(-half, 0), p(half, 0), {
        kind: "keel", width: w * 2, spring, rise: apex - spring, top: apex + 0.15,
        depth, back: deep, reveal: deep, revealShade: 0.66, moulding: { material: old, width: 0.82, depth: 0.68 },
      }, detail);
      for (const s of sides) {
        const u = s * half;
        const left = s > 0 ? 0 : -7;
        const right = s > 0 ? -7 : 0;
        out.quad(old, p(u, 0, left), p(u, 0, right), p(u, apex, right), p(u, apex, left), 0.82);
      }
      const back = -depth + 0.09;
      for (const s of sides) {
        const u = s * w * 0.46;
        archWall(out, deep, p(u - w * 0.45, 0, back), p(u + w * 0.45, 0, back), {
          kind: "pointed", width: w * 0.78, spring: 5.1, rise: 3, top: 8.5, depth: 0.07,
          back: dark, moulding: { material: old, width: 0.33, depth: 0.42 },
        }, detail);
        out.tube(old, p(s * w * 0.93, 0, -0.64), p(s * w * 0.93, spring, -0.64), 0.85, 0.83);
      }
      rose(out, p, spring + 0.58, w * 0.48, back + 0.11, old, 9);
      for (let k = 0; k < 3; k++) {
        const base = k === 0 ? 8.48 : k === 1 ? apex * 0.54 : apex * 0.79;
        const count = k === 2 ? 1 : main ? 5 : 3;
        const span = w * (k === 2 ? 0.35 : 0.84);
        const d = -depth + 1.83 + k * 0.62;
        out.box(old, p(-span, base - 0.47, -depth), p(span, base, d + 0.58), 1.02);
        for (let j = -7; j <= 7; j++) {
          const t = hash(j, x, k);
          drip(out, p, span * j / 7.5, base - 0.23, d + 0.54, 0.17 + t * 0.29, 0.36 + t * 1.19, t);
        }
        for (let i = 0; i < count; i++) {
          const u = ((i + 0.5) / count - 0.5) * span * 1.85;
          figure(out, i % 2 ? old : stone, p(u, base, d), (main ? 2.8 : 2.24) + hash(i, x, k) * 0.62, -u * 0.25, detail,
            i % 3 === 1 ? "raised" : i % 3 ? "out" : "down");
        }
      }
      const head = archHead("keel", w * 2, apex - spring, 18);
      for (let j = 0; j < head.length; j++) {
        const [u, v] = head[j]!;
        const h = 0.5 + 1.64 * hash(x, j, 1);
        chip(out, old, p(u, spring + v - h * 0.32, 0.35), 0.43, h, 0.61, 1.17);
        chip(out, deep, p(u, spring + v - 0.15, -0.82), 0.53, h * 0.93, 0.64, 1.05);
        for (let k = 0; k < 3; k++) {
          const t = hash(j, k, x);
          drip(out, p, u + (t - 0.5) * 0.56, spring + v + t * 0.47, 0.29 - k * 0.62,
            0.21 + t * 0.37, 0.67 + h * (0.35 + t), t);
        }
      }
    }
    gable(out, old, p, half, apex, peak, front - 29.5, 0.88);
    if (!full) continue;
    const head = archHead("keel", w * 2, apex - spring, 32);
    for (const s of sides) {
      for (let j = 0; j < 18; j++) {
        const t = (j + 0.4) / 18;
        const a = hash(j, x, s);
        const u = s * half * (1 - t);
        chip(out, a > 0.85 ? stone : old, p(u, apex + t * (peak - apex), -a * 0.63),
          0.29 + a * 0.53, 0.53 + a * 1.24, 0.82, 1.16);
      }
      for (let k = 0; k < 2; k++) {
        const foot = s * (half - 0.38 - 0.76 * k);
        let last = p(foot, 0.21, 0.22 + k * 0.32);
        for (let j = 0; j <= 8; j++) {
          const t = j / 8;
          const y = 10 + (peak - 10) * t;
          const noise = hash(j + x, k, s) - 0.5;
          const next = p(foot * (1 - t) + noise * 0.66, y, 0.33 + k * 0.31 + noise * 0.45);
          out.stick(old, last, next, 0.81 - k * 0.17, 0.93, [0, 0, 1], 1.14 + noise * 0.27);
          last = next;
        }
      }
      for (let j = 0; j < 61; j++) {
        const y = 1.8 + (peak - 2.25) * j / 61;
        const slope = Math.min(1, (peak - y) / (peak - 10));
        const outside = y <= apex ? half : half * (peak - y) / (peak - apex);
        const index = head.findIndex(([, v]) => spring + v >= y);
        const inside = index < 0 ? 0 : Math.abs(head[Math.max(0, index - 1)]![0]);
        for (let k = 0; k < 6; k++) {
          const a = hash(j + x, k, s);
          const b = hash(k, s, j - x);
          const u = k < 2 ? (half - 0.38 - k * 0.76) * slope : inside + (outside - inside) * (k - 2 + a) / 4;
          if (k < 2) {
            chip(out, a < 0.18 ? stone : old, p(s * u, y + 0.31 * b, 0.55 + k * 0.35),
              0.28 + a * 0.42, 0.46 + b * 1.17, 0.45 + a * 0.62, 0.98 + b * 0.34);
          }
          drip(out, p, s * u, y + 0.2 * b, k < 2 ? 0.72 + k * 0.31 : -0.04,
            0.15 + a * 0.39, 0.29 + b * 1.46, a);
        }
      }
      for (const y of [4, 10, 15, 20, 25]) {
        const u = s * (half - 0.68) * Math.min(1, (peak - y) / (peak - 10));
        chip(out, old, p(u, y - 0.38, 1.06), 0.82, 1.31, 0.96, 1.16);
        figure(out, stone, p(u, y, 1.51), 2.56 + 0.62 * hash(x, y, s), -s * 0.48, detail, y % 2 ? "out" : "down");
      }
    }
    for (let j = 0; j < 5; j++) {
      const u = (j - 2) * 0.68;
      chip(out, old, p(u, peak - 2.7 - Math.abs(u), 0), 0.78, 4.2 - Math.abs(u), 0.95);
    }
  }
  dome(out, old, [[2.03, 39.9], [2.47, 41.4], [1.14, 43.2], [1.03, 46.5], [1.45, 48.4]], 0, 36.9, detail, { segs: 8 });
  const tree: Profile = [[1.15, 48.2], [2.05, 49.9], [1.8, 51.7], [1.27, 53.6], [1.14, 56.5], [0.88, 59], [0.14, 60.9]];
  dome(out, cypress, tree, 0, 36.9, detail, { segs: 8 });
  if (full) {
    for (let i = 0; i < 8; i++) {
      const p = face(0, 36.9, i * tau / 8);
      out.stick(stone, p(0, 41.5, 1.92), p(0, 48.6, 1.2), 0.4);
      chip(out, old, p(0, 42, 1.89), 0.75, 1.62, 0.83, 1.24);
      if (i % 2 === 0) figure(out, stone, p(0, 41.2, 2.05), 3.3, i * tau / 8, detail, "raised");
      for (let k = 0; k < 5; k++) drip(out, p, 0, 40.4 + k * 0.69, 1.82, 0.53, 1.32, hash(i, k, 1));
    }
    for (let i = 0; i < 330; i++) {
      const y = 48.4 + i * 0.0368;
      const r = radius(tree, y) - 0.08;
      const p = face(0, 36.9, i * 2.4);
      chip(out, cypress, p(0, y, r), 0.24, 0.38 + hash(i, 2, 6) * 0.34, 0.27, 0.8 + hash(i, 3, 4) * 0.4);
      if (i % 14 === 3) {
        chip(out, white, p(0, y, r + 0.48), 0.34, 0.26, 0.36, 1.2);
        for (const s of sides) out.stick(white, p(0, y + 0.1, r + 0.48), p(0.6 * s, y + 0.38, r + 0.6), 0.2);
      }
    }
    out.stick(white, [0, 60.4, 36.9], [0, 63, 36.9], 0.4);
    out.stick(red, [-0.92, 62.15, 36.9], [0.92, 62.15, 36.9], 0.4);
    out.stick(red, [0, 61.1, 37.12], [0, 63, 37.12], 0.24);
  }
}

function passion(out: Builder, detail: Detail): void {
  const p = face(0, -37.8, Math.PI);
  const full = detail === "full";
  out.box(stone, [-18, 0, -33.55], [18, 22, -26.9], 0.79);
  for (let i = -1; i <= 1; i++) {
    const x = i * 10;
    if (full) {
      archWall(out, stone, p(x - 5, 0, -3.4), p(x + 5, 0, -3.4), {
        kind: "pointed", width: 8.1, spring: 9, rise: 7.5, top: 19, depth: 0.78, reveal: deep, back: dark,
      }, detail);
      for (let j = -2; j <= 2; j++) {
        const u = x + j * 1.7;
        chip(out, stone, p(u, 8.9, -2.85), 1.39, 0.76, 1.15);
        figure(out, pale, p(u, 9.14, -2.7), 3.1 + hash(i, j, 2), Math.PI - j * 0.13, detail, j === 0 ? "raised" : "down");
      }
    } else lancet(out, p, x, 0, 4, 16, -4.18);
  }
  for (const s of sides) {
    const roof = (u: number): Vec3 => p(s * u, 29 - u * 0.54);
    const crest = (u: number): Vec3 => p(s * u, 41.5 - u * 0.92, -0.38);
    const l = s > 0 ? 0 : 20;
    const r = s > 0 ? 20 : 0;
    const back: Vec3 = [0, 0, 9];
    out.quad(stone, roof(l), roof(r), add(roof(r), back), add(roof(l), back), 0.82);
    const down: Vec3 = [0, -0.55, 0];
    const a = add(roof(l), down);
    const b = add(roof(r), down);
    out.quad(deep, add(a, back), add(b, back), b, a, 0.69);
    out.stick(pale, roof(0), roof(20), 3, 1.18);
    out.stick(white, crest(0), crest(20), 2.1, 1.32);
    for (let i = 0; i < 3; i++) {
      const u = 3.6 + i * 7.25;
      const foot = p(s * u, 0.36, 1.4);
      out.box(stone, [foot[0] - 1.17, 0, foot[2] - 1.17], [foot[0] + 1.17, 0.64, foot[2] + 1.17]);
      const a = roof(u * 0.79);
      out.tube(pale, foot, a, 1.62);
      if (full) {
        chip(out, stone, p(s * u, 1.46, 1.4), 1.51, 1.45, 1.46);
        out.stick(pale, p(s * u * 0.86, a[1] * 0.73, 0.43), roof(u * 0.79 + 2.6), 0.83);
      }
    }
    const count = full ? 9 : 3;
    for (let j = 0; j < count; j++) {
      const u = (j + 0.5) * 20 / count;
      out.tube(white, roof(u), crest(u), 0.72);
      if (full) {
        chip(out, white, crest(u), 1.13, 1.15, 1.52);
        for (const f of sides) out.stick(white, p(u * s, crest(u)[1] - 2.04, -0.31), crest(u + f), 0.47);
      }
    }
  }
  out.stick(white, p(0, 40), p(0, 50), 0.76);
  out.stick(white, p(-3.5, 47), p(3.5, 47), 0.66);
  if (full) {
    for (let j = -2; j <= 2; j++) {
      chip(out, pale, p(j, 41.77 - Math.abs(j) * 0.74), 0.94, 1.3, 0.92);
      figure(out, white, p(j, 42.15 - Math.abs(j) * 0.85), 2.47, Math.PI, detail);
    }
  }
}

function transept(out: Builder, detail: Detail): void {
  const full = detail === "full";
  out.box(stone, [-20, 0, -24], [20, 45, 24], 0.93);
  for (const s of sides) {
    const m = s > 0 ? old : stone;
    const angle = s > 0 ? 0 : Math.PI;
    const p = face(0, 30 * s, angle);
    const wall = face(0, 27 * s, angle);
    out.box(m, [-19, 0, s > 0 ? 23.8 : -27], [19, 44.8, s > 0 ? 27 : -23.8], 0.81);
    const peak = s > 0 ? 85 : 70.6;
    const sill = s > 0 ? 61.8 : 46;
    const opening = s > 0 ? 3.72 : 6.2;
    const bridge = s > 0 ? 62.4 : 63.45;
    gable(out, pale, wall, 9.3, 44.8, peak, 10, s > 0 ? 1.07 : 0.81);
    out.tri(deep, wall(-opening, sill, 0.09), wall(opening, sill, 0.09), wall(0, peak - 4.1, 0.09));
    for (const f of sides) {
      const axis: Vec3 = [0, 0, s];
      const start = p(f * 6.6, bridge - 1.15);
      out.stick(stone, start, p(0, bridge), 0.58, 1.32, axis);
      if (!full) continue;
      out.stick(pale, wall(f * 9.12, 44.8, 0.26), wall(0, peak, 0.26), 1.14, 1.26, axis);
      out.stick(pale, wall(f * opening, sill, 0.22), wall(0, peak - 4.1, 0.22), 0.4, 0.53, axis);
      out.stick(stone, p(f * 6.6, bridge - 2.68), p(f * 3.2, bridge - 0.62), 0.49, 1.16, axis);
      out.stick(pale, p(f * 6.6, bridge - 0.14, 0.52), p(0, bridge + 1.01, 0.52), 0.17);
      for (let j = 0; j < 7; j++) {
        const u = f * j;
        const y = bridge - j * 1.15 / 6.6;
        out.stick(stone, p(u, y, 0.52), p(u, y + 1.05, 0.52), 0.13);
      }
      out.stick(m, p(f * 9.8, 57), p(f * 14.9, 55.2), 0.73, 1.37, axis);
      for (let j = 0; j < 4; j++) {
        const u = f * opening * (j + 0.5) / 4;
        out.rib(stone, wall(u, sill, 0.08), wall(u * 0.78, peak - 4.1 - (peak - 4.1 - sill) * 0.78 * Math.abs(u) / opening, 0.08), 0.21, 0.39, axis);
      }
      for (let j = 0; j < 4; j++) {
        const u = f * (2.6 + j * 4.8);
        lancet(out, wall, u, 26, 1.14, 16, 0.07);
        out.rib(m, wall(u + 1.72, 1.2), wall(u + 1.72, 44.8), 0.65, 0.71, [0, 0, s]);
      }
      const flank = face(20 * s, f * 20, s * tau / 4);
      gable(out, pale, flank, 4.2, 45, 56, 3.6);
      for (let j = -1; j <= 1; j++) lancet(out, flank, j * 2.05, 10, 0.78, 24, 0.05);
      rose(out, flank, 39.6, 3.1, 0.09, pale, 12);
    }
    if (full && s < 0) figure(out, gold, p(0, bridge + 0.23, 0.38), 3.48, angle, detail, "out");
    for (const f of sides) {
      belfry(out, detail, f * 8.2, s * 30, s > 0 ? 107 : 112);
      belfry(out, detail, f * 15.8, s * 30, s > 0 ? 98 : 107);
    }
  }
  nativity(out, detail);
  passion(out, detail);
}

function fruit(out: Builder, detail: Detail, p: Face, y: number, m: MaterialName): void {
  const [x, , z] = p(0, y);
  dome(out, m, [[0.27, y - 0.7], [0.76, y + 0.27], [0.56, y + 1.29], [0, y + 1.74]], x, z, detail, { segs: 7 });
  for (let i = 0; i < 16; i++) {
    const a = tau * i / 8 + (i >= 8 ? 0.32 : 0);
    const h = y + (i >= 8 ? 0.99 : 0.32);
    chip(out, i % 5 === 1 ? gold : m, [x + 0.66 * Math.sin(a), h, z + 0.66 * Math.cos(a)], 0.24, m === gold ? 0.71 : 0.36, 0.24);
  }
  chip(out, white, p(0, y + 1.76), 0.41, 0.55, 0.41);
}

function nave(out: Builder, detail: Detail): void {
  const full = detail === "full";
  out.box(stone, [-52, 0, -22], [-20, 30, 22]);
  out.box(pale, [-52, 30, -19], [-20, 40, 19], 0.92);
  gable(out, stone, face(-52, 0, -tau / 4), 19, 40, 55.6, 32, 0.82);
  for (const s of sides) {
    const angle = s > 0 ? 0 : Math.PI;
    const normal: Vec3 = [0, 0, s];
    out.box(stone, [-52, 0, s > 0 ? 22 : -25], [-20, 7.2, s > 0 ? 25 : -22], 0.91);
    for (let i = 0; i < 4; i++) {
      const x = -48 + i * 8;
      const p = face(x, s * 22, angle);
      const q = face(x, s * 19, angle);
      const porch = face(x, s * 25, angle);
      gable(out, stone, p, 4, 30, 44, 5, 0.94);
      gable(out, pale, q, 4, 40, 57, 8);
      gable(out, stone, porch, 4, 7.2, 12, 3.4);
      out.tri(dark, q(-2.8, 40, 0.05), q(2.8, 40, 0.05), q(0, 53.25, 0.05), 0.86);
      if (!full) {
        lancet(out, p, 0, 11.8, 1.96, 10, 0.07);
        continue;
      }
      const m = i === 1 ? red : i === 3 ? green : gold;
      fruit(out, detail, q, 57, m);
      fruit(out, detail, p, 44, i % 2 ? gold : red);
      rose(out, p, 18.3, 2.89, 0.12, pale, 12);
      rose(out, porch, 8.41, 1.28, 0.1, pale, 6);
      for (let j = -2; j <= 2; j++) {
        lancet(out, p, j * 1.14, 9.5, 0.36, 4.95 - 0.34 * Math.abs(j), 0.05);
        lancet(out, p, j * 1.13, 23.15, 0.32, 4.7 + (j % 2 ? 0 : 0.6), 0.06);
        chip(out, pale, p(j * 1.19, 28.12, 0.32), 0.68, 1.54, 0.81, 0.95);
        chip(out, pale, q(j * 1.11, 42.32, 0.39), 0.57, 2.2 - Math.abs(j) * 0.41, 0.69);
      }
      for (const f of sides) {
        out.stick(pale, p(f * 3.74, 29.76, 0.16), p(0, 44, 0.16), 0.51, 0.88);
        out.stick(pale, q(f * 3.71, 39.7, 0.15), q(0, 57, 0.15), 0.61, 0.87);
        out.stick(pale, porch(f * 3.99, 7.14, 0.17), porch(0, 12, 0.17), 0.34);
        out.stick(pale, p(f * 3.28, 18.4, 0.12), p(0, 22.53, 0.14), 0.34);
        out.stick(pale, p(f * 3.32, 8.2, 0.12), p(f * 3.28, 18.4, 0.12), 0.35);
        archWall(out, stone, porch(f * 1.96 - 1.93, 0, 0.17), porch(f * 1.96 + 1.93, 0, 0.17),
          { kind: "round", width: 3.12, spring: 4.78, depth: 0.12, top: 7.14, back: dark }, detail);
        for (let j = 0; j < 5; j++) {
          const u = f * (3.6 - 0.53 * j);
          const y = 30.6 + j * 2.1;
          chip(out, pale, p(u, y, 0.45), 0.49, 0.91, 0.68);
          chip(out, stone, p(u - f * 0.3, y + 0.42, 0.62), 0.28, 0.61, 0.39);
          chip(out, pale, q(f * (3 - 0.46 * j), 41.9 + j * 0.7, 0.35), 0.56, 1.69, 0.65);
          chip(out, pale, q(f * (3.47 - 0.42 * j), 41.1 + j * 1.96, 0.46), 0.32, 0.83, 0.41);
        }
        for (let j = 0; j < 3; j++) {
          const u = f * (1.32 + 0.64 * j);
          const y = 14.45 + (j % 2) * 0.78;
          const at = (k: number): Vec3 => p(u + 0.38 * Math.cos(k * tau / 6), y + 0.42 * Math.sin(k * tau / 6), 0.12);
          for (let k = 0; k < 6; k++) out.tri(deep, p(u, y, 0.12), at(k), at(k + 1));
        }
        out.rib(pale, p(f * 0.67, 14.1), p(f * 2.93, 15.86), 0.21, 0.33, normal);
        out.rib(pale, p(f * 2.93, 15.86), p(f * 3.23, 18.41), 0.24, 0.34, normal);
        chip(out, pale, p(f * 2.84, 22.85, 0.32), 0.46, 0.76, 0.56);
      }
      chip(out, stone, p(0, 23.03, 0.37), 0.58, 0.86, 0.69);
      figure(out, pale, p(0, 23.28, 0.69), 3.87, angle, detail, "down");
      for (const [window, y, w, h] of [[p, 31.8, 1.04, 2], [q, 44.51, 1.29, 2.34]] as const) {
        const at = (k: number, f: number, d: number): Vec3 => window(Math.cos(k * tau / 12) * w * f, y + Math.sin(k * tau / 12) * h * f, d);
        for (let k = 0; k < 12; k++) {
          out.tri(dark, window(0, y, 0.21), at(k, 1, 0.21), at(k + 1, 1, 0.21));
          out.quad(pale, at(k, 1.4, 0.55), at(k + 1, 1.4, 0.55), at(k + 1, 1, 0.22), at(k, 1, 0.22), k % 2 ? 1 : 0.81);
        }
        out.rib(pale, window(0, y - h, 0.21), window(0, y + h, 0.21), 0.12, 0.17, normal);
        out.rib(stone, window(-w, y, 0.21), window(w, y, 0.21), 0.11, 0.16, normal);
        for (const f of sides) {
          out.rib(pale, window(f * w * 0.5, y - h * 0.88, 0.21), window(f * w * 0.5, y + h * 0.4, 0.21), 0.09, 0.14, normal);
          out.rib(pale, window(f * w * 0.5, y + h * 0.4, 0.21), window(0, y + h * 0.8, 0.21), 0.1, 0.16, normal);
          for (let k = 0; k < 4; k++) {
            const u = f * (1.33 - k * 0.32) * w;
            const v = y + h * (0.29 + k * 0.31);
            chip(out, pale, window(u, v, 0.46), 0.41, 0.69 + k * 0.13, 0.65);
          }
        }
      }
    }
    if (!full) continue;
    for (let i = 0; i <= 4; i++) {
      const x = -52 + i * 8;
      const p = face(x, 22 * s, angle);
      out.rib(stone, p(0, 0), p(0, 30), 1.06, 1.25, normal);
      out.stick(pale, p(0, 24, 0.71), p(0, 38.6, -2.67), 0.72, 0.86);
      chip(out, stone, p(0, 30.2, 0.66), 0.91, 3.91, 0.96);
      chip(out, pale, p(0, 34, 0.66), 0.48, 1.1, 0.55);
      chip(out, pale, p(0, 22.14, 1.12), 0.73, 0.81, 0.76);
      figure(out, pale, p(0, 22.34, 1.42), 3.1, angle, detail);
      chip(out, pale, p(0, 36.59, -1.87), 0.57, 2.84, 0.64);
    }
  }
  for (let i = 0; i < 3; i++) {
    const w = 22 - 3.5 * i;
    out.box(stone, [-55 + i * 0.48, i * 15, -w], [-51.96, (i + 1) * 15, w], 0.96 - i * 0.05);
    if (full) {
      for (let j = -3; j <= 3; j++) {
        const p = face(-55 + i * 0.48, j * w * 0.29, -tau / 4);
        out.rib(stone, p(0, i * 15), p(0, (i + 1) * 15), 0.77, 0.43, [-1, 0, 0]);
      }
    }
  }
}

function apse(out: Builder, detail: Detail): void {
  const full = detail === "full";
  const n = full ? 12 : 6;
  const edge = (i: number, y: number, f = 1): Vec3 => [20 + 25 * f * Math.sin(Math.PI * i / n), y, 20 * f * Math.cos(Math.PI * i / n)];
  for (let i = 0; i < n; i++) {
    const a = edge(i, 0);
    const b = edge(i + 1, 0);
    const top = edge(i, 35);
    const next = edge(i + 1, 35);
    const mid = scale(add(a, b), 0.5);
    const width = Math.hypot(...sub(b, a));
    const angle = Math.atan2(a[2] - b[2], b[0] - a[0]);
    const p = face(mid[0], mid[2], angle);
    const r = edge(i, 46, 0.48);
    const t = edge(i + 1, 46, 0.48);
    out.quad(stone, top, next, t, r, 0.78);
    out.tri(stone, r, t, [20, 46, 0]);
    gable(out, stone, p, width / 2, 35, 43, 4.3);
    if (full) {
      archWall(out, stone, a, b, {
        kind: "pointed", width: width * 0.69, sill: 6, spring: 22, rise: 7.45, depth: 1.21, top: 35,
        reveal: deep, back: dark, moulding: { material: pale, width: 0.28, depth: 0.28 },
      }, detail);
      for (const s of sides) {
        out.stick(stone, p(s * 0.62, 6, -0.34), p(s * 0.62, 24, -0.34), 0.21, 0.47);
        out.stick(stone, p(s * 0.62, 24, -0.34), p(0, 28.8, -0.34), 0.22);
        out.stick(pale, p(s * width / 2, 35), p(0, 43), 0.35);
      }
      rose(out, p, 32.13, 1.74, 0.08, pale, 8);
      lancet(out, p, 0, 35.4, 0.72, 4.62, 0.08);
    } else {
      out.quad(stone, a, b, next, top);
      lancet(out, p, 0, 6, 1.8, 23, 0.06);
    }
    const h = 56 - 3 * (i % 2);
    const [x, , z] = a;
    const shape: Profile = full
      ? [[1.74, 0], [1.65, 27], [1.42, 35], [1.42, 41], [1.91, 41.42], [1.19, 44.22], [0.59, h - 3.2], [0.82, h - 2.8], [0.43, h - 2.45], [0.29, h]]
      : [[1.55, 0], [1.46, 41], [0.32, h]];
    const turn = angle - Math.PI / (2 * n);
    dome(out, stone, shape, x, z, detail, { segs: 4, sweep: [turn - tau / 8, turn + 7 * tau / 8],
      paint: j => j === 3 || j === 6 ? pale : stone, shade: () => 0.92 });
    if (full) {
      for (let k = 0; k < 4; k++) {
        const direction = turn + k * tau / 4;
        const q = face(x, z, direction);
        const [gx, , gz] = q(0, 0, 1.33);
        const g = face(gx, gz, direction);
        gable(out, stone, g, 0.87, 41.32, 43.87, 0.71);
        lancet(out, g, 0, 41.49, 0.26, 1.39, 0.04);
        for (let j = 0; j < 6; j++) {
          const y = 42.04 + (h - 45.62) * j / 5;
          const w = radius(shape, y) * Math.SQRT1_2;
          chip(out, j % 2 ? stone : pale, q(w, y, w), 0.32, 0.51, 0.32);
        }
      }
      for (let j = 0; j < 4; j++) chip(out, stone, [x, h - 2.23 + 0.61 * j, z], 0.49, 0.4, 0.51, 0.83);
      const front = face(x, z, turn);
      chip(out, stone, front(0, 33.7, 1.27), 0.83, 1.16, 0.87);
      figure(out, stone, front(0, 34.14, 1.54), 4.06, turn, detail, "out");
      chip(out, stone, front(0, 39.14, 1.13), 0.92, 1.65, 0.88);
    }
  }
  out.quad(stone, edge(n, 35), edge(0, 35), edge(0, 46, 0.48), edge(n, 46, 0.48));
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  nave(out, detail);
  apse(out, detail);
  transept(out, detail);
  lantern(out, detail, 0, 0, christ);
  summit(out, detail === "full");
  for (const x of [-12, 12]) {
    for (const z of [-12, 12]) {
      lantern(out, detail, x, z, evangelist);
      symbol(out, detail, x, z);
    }
  }
  lantern(out, detail, 26, 0, virgin);
  star(out, detail);
  return out.done();
}

export const sagradaFamilia: Landmark = {
  id: "sagrada-familia",
  name: { en: "Sagrada Família", ja: "サグラダ・ファミリア" },
  place: { en: "Barcelona, Spain", ja: "スペイン・バルセロナ" },
  year: 2026,
  height: 172.5,
  heightSource: { en: "English Wikipedia: Tower of Jesus Christ 172.5 m", ja: "ウィキペディア英語版：イエス・キリストの塔172.5m" },
  at: { lon: 2.17433, lat: 41.40369 },
  turn: 45,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by ほっきー (CC0), Canaan (CC BY-SA 4.0), ProtoplasmaKid (CC BY 4.0), Txllxt TxllxT (CC BY-SA 4.0) and Blablabalooo (CC BY-SA 4.0), Wikimedia Commons; tower heights from English Wikipedia",
      ja: "ほっきー（CC0）、Canaan（CC BY-SA 4.0）、ProtoplasmaKid（CC BY 4.0）、Txllxt TxllxT（CC BY-SA 4.0）、Blablabalooo（CC BY-SA 4.0）の写真（ウィキメディア・コモンズ）をなぞって作成。塔の高さはウィキペディア英語版によります",
    },
    basedOn: {
      en: "The basilica as photographed on 9 August 2026, facing the Nativity façade, with the cross on the central tower and the Glory façade still unfinished; cranes and netting are left out",
      ja: "2026年8月9日に撮った写真の姿で、生誕のファサードを正面にしています。中央の塔には十字架が立ち、栄光のファサードはまだ工事中です。クレーンと足場の網は省いています",
    },
  },
  tags: ["monument", "church", "gaudi", "spain"],
  status: "real",
  setting: { surroundings: "city", light: "flood", lamp: "#dceaff" },
  build,
};
