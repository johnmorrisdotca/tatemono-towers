import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import { archHead, archWall } from "../parts/arch.ts";
import { curve, dome, type Profile } from "../parts/dome.ts";
import type { Detail, Landmark } from "../types.ts";

const brick = "basilBrick", white = "basilWhite", roof = "basilRoof", gold = "basilGold";
const green = "basilGreen", cream = "basilCream", red = "basilRed", dark = "basilDark";
const blue = "basilBlue", hole = "opening";
const tau = Math.PI * 2;
const west = -27 * Math.PI / 180;
const corner = west - tau / 16;
const apothem = Math.cos(tau / 16);
type Centre = readonly [number, number];
type Face = (u: number, y: number, r: number) => Vec3;
type Course = readonly [radius: number, height: number, material: MaterialName, shade?: number];
const middle: Centre = [0, 0];

function face([x, z]: Centre, angle: number): Face {
  const s = Math.sin(angle), c = Math.cos(angle);
  return (u, y, r) => [x + u * c + r * s, y, z - u * s + r * c];
}

function radial([x, z]: Centre, a: number, r: number, y: number): Vec3 {
  return [x + r * Math.sin(a), y, z + r * Math.cos(a)];
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";

  function courses(p: Centre, r: number, y: number, rows: readonly Course[], sides = 8, start = corner): void {
    dome(out, brick, [[r, y], ...rows.map(([v, h]): [number, number] => [v, h])], p[0], p[1], detail, {
      segs: sides, sweep: [start, start + tau],
      paint: i => rows[i]![2], shade: i => rows[i]![3] ?? 1,
    });
  }

  function panel(f: Face, m: MaterialName, u: number, r: number, y: number, w: number, h: number, shade = 1): void {
    const a = u - w / 2, b = u + w / 2;
    out.quad(m, f(a, y, r), f(b, y, r), f(b, y + h, r), f(a, y + h, r), shade);
  }

  function diamond(f: Face, m: MaterialName, u: number, r: number, y: number, w: number, h: number, shade = 1): void {
    out.quad(m, f(u, y - h, r), f(u + w, y, r), f(u, y + h, r), f(u - w, y, r), shade);
  }

  function star(f: Face, u: number, r: number, y: number, size: number, m: MaterialName): void {
    for (let k = 0; k < 8; k++) {
      const a = k * tau / 8;
      const point = (t: number, s: number) => f(u + Math.sin(t) * s, y + Math.cos(t) * s, r);
      out.tri(m, point(a - tau / 16, size * 0.28), point(a + tau / 16, size * 0.28), point(a, size));
    }
    diamond(f, gold, u, r + 0.012, y, size * 0.29, size * 0.29);
  }

  function slit(f: Face, u: number, r: number, sill: number, head: number, w: number, blind = false): void {
    const trim = w * 0.38;
    const inner = blind ? cream : hole;
    const [x, , z] = f(0, 0, 0), front = f(0, 0, 1);
    const normal: Vec3 = [front[0] - x, 0, front[2] - z];
    panel(f, inner, u, r + 0.018, sill, w, head - sill, blind ? 0.91 : 0.65);
    for (const side of [-1, 1]) {
      const a = u + side * (w + trim) / 2;
      out.rib(white, f(a, sill, r - 0.01), f(a, head, r - 0.01), trim, 0.13, normal);
    }
    panel(f, white, u, r + 0.13, sill - 0.025, w + 2.8 * trim, 0.085);
    const arc = (k: number, radius: number, depth: number) =>
      f(u - radius * Math.cos(k * Math.PI / 6), head + radius * Math.sin(k * Math.PI / 6), r + depth);
    for (let k = 0; k < 6; k++) {
      const a = w / 2, b = a + trim;
      out.tri(inner, f(u, head, r + 0.018), arc(k + 1, a, 0.018), arc(k, a, 0.018), 0.78);
      out.quad(white, arc(k, a, 0.12), arc(k + 1, a, 0.12), arc(k + 1, b, 0.12), arc(k, b, 0.12));
      out.quad(white, arc(k, a, 0.12), arc(k, a, 0.018), arc(k + 1, a, 0.018), arc(k + 1, a, 0.12), 0.55);
      out.quad(white, arc(k, b, 0.12), arc(k + 1, b, 0.12), arc(k + 1, b, 0), arc(k, b, 0), 0.86);
    }
    if (!blind) {
      panel(f, dark, u, r + 0.03, sill, 0.032, head - sill, 1.36);
      for (let y = sill + 0.42; y < head; y += 0.43) panel(f, cream, u, r + 0.04, y, w, 0.025, 0.48);
    }
  }

  function pediment(f: Face, u: number, r: number, y: number, half: number, h: number): void {
    const peak = f(u, y + h, r);
    out.tri(brick, f(u - half, y, r), f(u + half, y, r), peak, 0.95);
    for (const side of [-1, 1]) {
      const a = f(u + side * half, y, r);
      out.stick(white, a, peak, 0.105, 0.14);
      out.stick(brick, f(u + side * (half - 0.13), y, r + 0.04), f(u, y + h * (1 - 0.13 / half), r + 0.04), 0.11);
    }
  }

  // The green barrel roofs run back from the stepped rims of the kokoshniks.
  function gable(f: Face, u: number, r: number, y: number, w: number, h: number, field: MaterialName, keel = false, deep = 0.85, pale = false): void {
    const path = archHead(keel ? "keel" : "round", 2, 1, pale ? 6 : w > 1.4 ? 7 : 4);
    const pt = (k: number, scale: number, lift: number) => {
      const [a, b] = path[k]!;
      return f(u + w * a * scale, y + h * b * scale, r + lift);
    };
    const big = w > 1.4;
    const rim = big ? 0.19 : 0.1;
    for (let k = 0; k + 1 < path.length; k++) {
      const band = (m: MaterialName, a: number, b: number, d: number, e: number, shade: number) =>
        out.quad(m, pt(k, a, d), pt(k + 1, a, d), pt(k + 1, b, e), pt(k, b, e), shade);
      const open = pale ? 0.6 : 0.69;
      out.tri(field, f(u, y, r), pt(k + 1, open, 0), pt(k, open, 0), field === brick ? 0.84 : 0.96);
      if (pale) {
        band("basilTent", 0.6, 0.66, 0, rim * 0.5, 0.8);
        band(white, 0.66, 0.69, rim * 0.5, rim * 0.66, 1);
        band("basilTent", 0.69, 0.94, rim * 0.66, rim, 1.04);
        band(white, 0.94, 0.975, rim, rim * 0.88, 0.92);
        band("basilTent", 0.975, 1, rim * 0.88, rim * 0.76, 0.85);
        out.quad(roof, pt(k, 1, rim * 0.76), pt(k + 1, 1, rim * 0.76), pt(k + 1, 1, -deep), pt(k, 1, -deep));
        continue;
      }
      band(brick, 0.69, 0.72, 0, rim * 0.66, 0.64);
      band(white, 0.72, 0.8, rim * 0.66, rim * 0.77, 1);
      band(brick, 0.8, 0.94, rim * 0.77, rim, 1.04);
      band(big ? brick : white, 0.94, 1, rim, rim * 0.76, 0.88);
      out.quad(roof, pt(k, 1, rim * 0.76), pt(k + 1, 1, rim * 0.76), pt(k + 1, 1, -deep), pt(k, 1, -deep));
    }
  }

  function cross(p: Centre, ball: number, top: number, size: number, span: number): void {
    const f = face(p, west);
    const a = size * 0.39;
    dome(out, gold, full ? curve([[0.11 * size, ball - a], [a * 0.8, ball - a * 0.62], [a, ball],
      [a * 0.8, ball + a * 0.62], [0.07 * size, ball + a]], 2) :
      [[0.08, ball - a], [a, ball], [0.07, ball + a]], p[0], p[1], detail, { segs: full ? 14 : 5 });
    const thick = (full ? 0.09 : 0.17) * size;
    const y = top - size * 0.62;
    out.stick(gold, f(0, ball - a, 0), f(0, top, 0), thick);
    out.stick(gold, f(-0.71 * size, y, 0), f(0.71 * size, y, 0), thick);
    if (!full) return;
    out.stick(gold, f(-0.27 * size, y - 0.91 * size, 0), f(0.27 * size, y - 0.91 * size, 0), thick * 0.8);
    for (const s of [-1, 1]) {
      out.stick(gold, f(0.58 * size * s, y, 0), f(span * s, ball - 3 * size, 0), 0.016);
      out.stick(gold, f(0, y, 0), f(0, ball - 3 * size, span * s), 0.016);
    }
  }

  // The blue flutes stand upright. The north cupola winds to the right as it rises.
  function flutes(p: Centre, profile: Profile, count: number, twist: number, m: MaterialName, n: MaterialName): void {
    const first = profile[0]![1], height = profile.at(-1)![1] - first;
    const steps = count >= 20 ? 6 : 5;
    for (let i = 0; i < count; i++) {
      const rows = profile.map(([r, y]) => {
        const t = (y - first) / height;
        return Array.from({ length: steps + 1 }, (_, j) => {
          const u = j / steps;
          const a = (i + u) * tau / count + twist * (0.85 * t + 0.15 * t * t);
          return radial(p, a, r * (0.895 + 0.105 * Math.sin(Math.PI * u) ** 0.72), y);
        });
      });
      out.skin(i % 2 ? n : m, rows, {
        closed: false, shade: (iRow, j) => (j === 0 || j === steps ? 0.7 : 1) * (iRow === 0 ? 0.79 : 1),
      });
    }
  }

  function tiles(p: Centre, profile: Profile, kind: number): void {
    const zigzag = kind === 4, lattice = kind === 1;
    const count = zigzag ? 48 : lattice ? 32 : kind === 2 ? 22 : 28;
    const last = profile.length - 1;
    const point = (i: number, j: number): Vec3 => {
      const [r, y] = profile[i]!;
      const offset = zigzag || lattice ? 0 : i * (kind === 2 ? -0.46 : 0.5);
      const wave = zigzag && i > 0 && i < last ? (j % 2 ? 1 : -1) * 0.043 * r : 0;
      return radial(p, (j + offset) * tau / count, r, y + wave);
    };
    if (lattice) {
      // Diamonds between alternate courses meet at the corners of the raised green straps.
      for (let i = 1; i < last; i++) {
        for (let j = i % 2; j < count; j += 2) {
          const corners = [point(i - 1, j), point(i, j + 1), point(i + 1, j), point(i, j - 1)];
          const [r, y] = profile[i]!;
          const centre = radial(p, j * tau / count, r + 0.025, y);
          const inset = corners.map(([x, h, z]): Vec3 => [x * 0.78 + centre[0] * 0.22 - (x - p[0]) * 0.021,
            h * 0.78 + y * 0.22, z * 0.78 + centre[2] * 0.22 - (z - p[1]) * 0.021]);
          for (let k = 0; k < 4; k++) {
            const l = (k + 1) % 4;
            out.quad(green, corners[k]!, corners[l]!, inset[l]!, inset[k]!);
            out.tri(gold, inset[k]!, inset[l]!, centre);
          }
          if (i === 1) out.tri(green, point(0, j - 2), point(0, j), point(1, j - 1));
          if (i === last - 1) out.tri(green, point(last, j), point(last, j - 2), point(i, j - 1));
        }
      }
      return;
    }
    for (let i = 0; i < last; i++) {
      const [r, y] = profile[i]!, [s, h] = profile[i + 1]!;
      for (let j = 0; j < count; j++) {
        const a = point(i, j), b = point(i, j + 1), c = point(i + 1, j + 1), d = point(i + 1, j);
        if (zigzag) {
          const lip = (v: Vec3): Vec3 => [v[0] + (v[0] - p[0]) * 0.018, v[1] - 0.04, v[2] + (v[2] - p[1]) * 0.018];
          const m = i % 2 ? white : red;
          out.quad(m, lip(a), lip(b), c, d);
          out.quad(m, a, b, lip(b), lip(a), 0.65);
        } else {
          const south = kind === 2;
          const turn = (j + 0.5 + (i + 0.5) * (south ? -0.46 : 0.5)) * tau / count;
          const tip = radial(p, turn, (r + s) * 0.55, y + (h - y) * 0.63);
          const m: MaterialName = south ? (j % 2 ? "basilTeal" : "basilRose") : j % 2 ? green : gold;
          out.tri(m, a, b, tip, 0.76);
          out.tri(south ? m : gold, b, c, tip);
          out.tri(m, c, d, tip, 1.09);
          out.tri(south ? m : green, d, a, tip, 0.93);
        }
      }
    }
  }

  function onion(p: Centre, kind: number, radius: number, m: MaterialName, n: MaterialName): void {
    const large = kind % 2 === 0;
    const foot = large ? 29 : 23, neck = large ? 38.2 : kind === 1 ? 30 : 29.25;
    const ball = large ? 39.8 : 30.85;
    const studded = kind === 2 || kind === 3;
    const r = radius / (full && studded ? 1.1 : 1);
    const base = Math.min(r * 0.92, large ? 3.34 : 2.33);
    const height = neck - foot;
    const outline: Profile = [[base, foot - 0.08], [r * 0.946, foot + height * 0.12],
      [r, foot + height * 0.27], [r * 0.963, foot + height * 0.4], [r * 0.83, foot + height * 0.53],
      [r * 0.59, foot + height * 0.65], [r * 0.36, foot + height * 0.77], [r * 0.2, foot + height * 0.9],
      [r * 0.135, neck]];
    if (!full) {
      dome(out, m, outline.filter((_, i) => i !== 1 && i !== 3 && i !== 7), p[0], p[1], detail, {
        segs: 12, paint: (i, j) => (kind === 4 ? i : j + (kind === 0 || kind === 6 ? 0 : i)) % 2 ? n : m,
      });
    } else if (kind >= 5 || kind === 0) {
      flutes(p, curve(outline, large ? 3 : 2), kind === 6 ? 16 : 20,
        kind === 0 ? 0 : kind === 6 ? 1.08 : kind === 7 ? 1.68 : -1.32, m, n);
    } else {
      tiles(p, kind === 2 ? outline : curve(outline, 2), kind);
    }
    courses(p, r * 0.14, neck - 0.07, [[0.17, ball - 0.18, gold]], full ? 16 : 6);
    cross(p, ball, large ? 43.8 : 33.5, large ? 1 : 0.7, r * 0.31);
  }

  function cornice(p: Centre, y: number, r: number, projection: number): void {
    const e = r + projection;
    courses(p, r, y - 0.76, [[r + 0.09, y - 0.65, white], [r + 0.09, y - 0.53, white],
      [e - 0.12, y - 0.25, brick, 0.77], [e, y - 0.18, white, 0.87],
      [e, y - 0.04, white], [e + 0.05, y, roof], [r - 0.28, y + 0.11, roof]]);
    const count = Math.round(r * 1.65);
    const pitch = 2 * (r + 0.09) * Math.sin(tau / 16) / count;
    const back = (r + 0.09) * apothem, front = (e - 0.12) * apothem;
    for (let i = 0; i < 8; i++) {
      const f = face(p, west + i * tau / 8);
      for (let j = 0; j < count; j++) {
        const u = (j + 0.5 - count / 2) * pitch;
        const a = u - pitch * 0.24, b = u + pitch * 0.24;
        const l = f(a, y - 0.53, back), h = f(b, y - 0.53, back);
        const bl = f(a, y - 0.46, front), br = f(b, y - 0.46, front);
        const tl = f(a, y - 0.25, front), tr = f(b, y - 0.25, front);
        out.quad(white, l, h, br, bl, 0.72);
        out.quad(white, bl, br, tr, tl);
        out.tri(white, l, bl, tl, 0.85);
        out.tri(white, br, h, tr, 0.85);
      }
    }
  }

  function drum(p: Centre, kind: number): void {
    const large = kind % 2 === 0;
    const y = large ? 23.35 : 19.55, top = large ? 29 : 23;
    const r = large ? 3 : 2.2, sides = large ? 8 : 16;
    const start = west - Math.PI / sides;
    const band = large ? 27.04 : 22.35;
    courses(p, r, y - 0.65, [[r, y, brick], [r + 0.13, y + 0.06, white], [r + 0.13, y + 0.2, white],
      [r, y + 0.27, brick], [r, band, brick], [r + 0.12, band + 0.08, white],
      [r + 0.12, band + 0.21, white], [r + 0.04, band + 0.26, brick],
      [r + 0.18, top - 0.28, brick, 0.89], [r + 0.36, top - 0.19, white],
      [r + 0.37, top + 0.03, gold], [r - 0.5, top + 0.07, dark]], sides, start);
    if (large) courses(p, 3.08, 27.94, [[3.25, 28, white], [3.25, 28.12, white], [3.13, 28.19, brick]]);
    for (let i = 0; i < sides; i++) {
      const f = face(p, west + tau * i / sides);
      if (large || i % 2 === 0) slit(f, 0, r * Math.cos(Math.PI / sides), y + 0.25, band - 0.39, large ? 0.31 : 0.23);
      if (large) {
        for (const s of [-1, 1]) {
          const u = s * 1.06;
          out.stick(brick, f(u, y, 2.79), f(u, band, 2.79), 0.13);
        }
        if (kind === 4) {
          diamond(f, brick, 0, 2.91, 27.61, 0.99, 0.35, 0.56);
          diamond(f, white, 0, 2.93, 27.58, 0.67, 0.27);
        } else {
          for (let k = -1; k <= 1; k++) {
            const u = k * 0.76;
            if (kind === 2) panel(f, white, u, 2.93, 27.27, 0.62, 0.64);
            diamond(f, kind === 6 ? cream : dark, u, 2.96, 27.6, 0.19, 0.18, 0.73);
            if (kind === 2) out.tri(cream, f(u - 0.3, 28.14, 2.98), f(u + 0.3, 28.14, 2.98), f(u, 28.62, 2.98));
            else gable(f, u, 2.98, 28.16, 0.38, 0.43, cream, kind === 6, 0.22);
          }
        }
      }
      const teeth = large ? 7 : 3;
      for (let k = 0; k < teeth; k++) {
        const r0 = (r + 0.36) * Math.cos(Math.PI / sides);
        const half = (r + 0.36) * Math.sin(Math.PI / sides) / teeth;
        const u = (2 * k + 1 - teeth) * half;
        out.tri(gold, f(u - half, top - 0.18, r0), f(u, top - 0.36, r0 + 0.015), f(u + half, top - 0.18, r0));
        diamond(f, dark, u, r0 + 0.022, top - 0.14, half * 0.37, 0.068, 0.63);
      }
    }
  }

  function largeChapel(p: Centre, kind: number): void {
    courses(p, 4.3, 5, [[4.3, 19.82, brick], [4.43, 20.65, brick], [4.15, 21, roof],
      [3.7, 22.35, roof], [2.94, 23.63, roof]]);
    cornice(p, 12.8, 4.3, 0.68);
    cornice(p, 20.6, 4.3, 0.48);
    courses(p, 4.3, 11.3, [[4.55, 11.46, white], [4.55, 11.58, white], [4.31, 11.66, brick]]);
    courses(p, 4.3, 18.73, [[4.45, 18.81, white], [4.45, 18.97, white], [4.3, 19.08, brick]]);
    for (let i = 0; i < 8; i++) {
      const a = west + i * tau / 8, f = face(p, a);
      const r = 4.3 * apothem;
      pediment(f, 0, r + 0.019, 12.84, 1.56, kind === 2 ? 5.55 : 6.62);
      slit(f, 0, r + 0.05, 12.92, 15.63, 0.48, i % 2 === 1);
      panel(f, white, 0, r + 0.19, 16.07, 1.18, 0.13);
      for (const s of [-1, 1]) {
        out.rib(white, f(s * 0.54, 12.84, r), f(s * 0.54, 16.2, r), 0.1, 0.18, [Math.sin(a), 0, Math.cos(a)]);
        panel(f, white, s * 0.54, r + 0.19, 12.87, 0.19, 0.16);
        const u = s * 1.48;
        out.stick(white, f(u, kind === 2 ? 15.6 : 13.32, r + 0.06), f(u, 18.77, r + 0.06), kind === 2 ? 0.34 : 0.13, 0.14);
        if (kind !== 2) out.stick(white, f(s * 1.18, 15.21, r + 0.06), f(s * 1.18, 18.77, r + 0.06), 0.105);
        panel(f, white, u, r + 0.15, 18.53, 0.53, 0.16);
      }
      for (const u of [-1.12, 0, 1.12]) {
        if (kind === 2) gable(f, u, 4.09, 19.15, 0.54, 0.64, brick, false, 0.27);
        else if (kind === 4) {
          panel(f, white, u, 4.05, 19.16, 0.12, 0.53);
          panel(f, white, u, 4.06, 19.4, 0.42, 0.11);
        } else {
          const head = archHead("round", 1, 0.5, 3);
          const pt = (j: number, scale: number, d: number) => {
            const [x, h] = head[j]!;
            return f(u + x * scale, 19.18 + h * scale, d);
          };
          for (let j = 0; j < head.length - 1; j++) {
            out.tri(brick, f(u, 19.18, 4.03), pt(j + 1, 0.83, 4.03), pt(j, 0.83, 4.03), 0.67);
            out.quad(white, pt(j, 0.83, 4.03), pt(j + 1, 0.83, 4.03), pt(j + 1, 1.05, 4.13), pt(j, 1.05, 4.13));
          }
          diamond(f, cream, u, 4.06, 19.34, 0.13, 0.13);
        }
      }
      gable(f, 0, 4.34, 20.7, 1.82, 1.96, kind === 0 || kind === 6 ? cream : brick, false, 1.38);
      const g = face(p, a + tau / 16);
      if (kind === 2) {
        gable(g, 0, 3.72, 22.06, 1.32, 1.58, cream, true, 1.1);
        for (let j = 0; j < 13; j++) {
          const t = (j + 0.5) * Math.PI / 13;
          diamond(f, dark, 1.35 * Math.cos(t), 4.51, 20.7 + 1.48 * Math.sin(t), 0.065, 0.065);
        }
        for (let j = 0; j < 16; j++) {
          const pt = (k: number, d: number) => f(Math.cos(k * tau / 16) * d, 21.36 + Math.sin(k * tau / 16) * d, 4.38);
          out.tri(hole, f(0, 21.36, 4.38), pt(j, 0.28), pt(j + 1, 0.28));
          out.quad(white, pt(j, 0.28), pt(j, 0.45), pt(j + 1, 0.45), pt(j + 1, 0.28));
        }
      } else {
        pediment(g, 0, 3.62, 21.94, 1.22, 2.47);
        out.tri(roof, g(0, 24.41, 3.62), g(1.22, 21.94, 3.62), g(0, 23.42, 2.54));
        out.tri(roof, g(-1.22, 21.94, 3.62), g(0, 24.41, 3.62), g(0, 23.42, 2.54));
        if (kind === 0) {
          panel(f, brick, 0, 4.37, 20.72, 0.83, 0.82);
          diamond(f, cream, 0, 4.39, 21.13, 0.38, 0.38);
          diamond(f, dark, 0, 4.41, 21.13, 0.24, 0.24);
        }
      }
    }
  }

  function smallChapel(p: Centre): void {
    courses(p, 3.11, 5, [[3.11, 13.65, brick], [3.57, 13.95, roof], [3.3, 15.64, roof],
      [3.04, 17.2, roof], [2.73, 18.88, roof], [2.13, 19.77, roof]], 16);
    cornice(p, 13.85, 3.12, 0.62);
    for (let tier = 0; tier < 3; tier++) {
      const r = 3.51 - 0.31 * tier, y = 13.92 + 1.65 * tier;
      courses(p, r + 0.15, y, [[r + 0.14, y + 0.16, roof], [r - 0.39, y + 1.68, roof]], 16);
      for (let j = 0; j < 8; j++) {
        const f = face(p, west + (j + tier / 2) * tau / 8);
        gable(f, 0, r, y, r * 0.412, 1.73, brick);
        if (tier === 0 && j % 2 === 0) slit(f, 0, r, y, y + 0.82, 0.27);
      }
    }
  }

  function chapel(kind: number, w: number, m: MaterialName, n: MaterialName): void {
    const angle = west + kind * tau / 8, large = kind % 2 === 0;
    const distance = large ? 16.5 : 15;
    const p: Centre = kind === 4 ? [2, -16.8] : [distance * Math.sin(angle), distance * Math.cos(angle)];
    if (full) {
      if (large) largeChapel(p, kind);
      else smallChapel(p);
      drum(p, kind);
    } else if (large) {
      courses(p, 4.3, 5, [[4.3, 12.5, brick], [4.5, 13, white], [4.35, 20.15, brick], [4.6, 20.7, white],
        [3, 23.6, roof], [3, 28.6, brick], [3.4, 29, gold]]);
    } else {
      courses(p, 3.1, 5, [[3.4, 13.8, brick], [3.65, 14.15, white], [2.32, 19.6, roof],
        [2.2, 22.66, brick], [2.5, 23, gold]]);
    }
    onion(p, kind, w, m, n);
  }

  function tent(p: Centre, bell: boolean): void {
    const y = bell ? 17.6 : 41.9, h = bell ? 14.8 : 8.9;
    const base = bell ? 3.6 : 3.9, end = bell ? 0.75 : 1.5;
    const radius = (t: number) => base + (end - base) * t;
    courses(p, base, y, [[end, y + h, bell ? dark : "basilTent"]]);
    if (!full) return;
    for (let i = 0; i < 8; i++) {
      const a = corner + i * tau / 8;
      const f = face(p, a + tau / 16);
      const edge = (t: number) => radial(p, a, radius(t) + 0.055, y + h * t);
      const count = bell ? 42 : 14;
      for (let k = 0; k < count; k++) {
        const t = k / count;
        if (bell) out.beam(k % 2 ? cream : gold, edge(t), edge((k + 1) / count), 0.14);
        else out.stick(red, edge(t), edge((k + 1) / count), 0.14);
        if (!bell) {
          const g = face(p, a), r = radius(t), v = y + t * h;
          const apex = g(0, v + 0.26, r + 0.26);
          const pts = [g(0, v, r), g(0.23, v + 0.25, r - 0.14), g(0, v + 0.53, r - 0.15), g(-0.23, v + 0.25, r - 0.14)];
          for (let j = 0; j < 4; j++) out.tri(k % 3 ? gold : green, pts[j]!, pts[(j + 1) % 4]!, apex);
          const d = r * apothem + 0.045;
          diamond(f, k % 2 ? gold : roof, 0, d, v + 0.25, 0.14, 0.21);
          for (const s of [-1, 1]) diamond(f, gold, s * r * 0.21, d, v + 0.36, 0.055, 0.095);
        }
      }
      if (bell) {
        for (let k = 0; k < 3; k++) {
          const v = 18.82 + k * 2.68, r = radius((v - y) / h) * apothem + 0.08;
          const w = 0.61 - k * 0.064;
          panel(f, brick, 0, r, v, w * 2, 1.43);
          slit(f, 0, r, v + 0.13, v + 1.06, 0.39);
          pediment(f, 0, r + 0.045, v + 1.38, w, 0.61);
          for (const s of [-1, 1]) {
            const l = f(s * w, v, r), h = f(s * w, v, r - 0.11);
            const t = f(s * w, v + 1.38, r), b0 = f(s * w, v + 1.38, r - 0.38);
            if (s > 0) out.quad(brick, l, h, b0, t);
            else out.quad(brick, h, l, t, b0);
            const a0 = f(s * w, v + 1.38, r), b = f(0, v + 1.99, r);
            out.quad(roof, s > 0 ? b : a0, s > 0 ? a0 : b, s > 0 ? f(w, v + 1.38, r - 0.6) : f(0, v + 1.99, r - 0.6),
              s > 0 ? f(0, v + 1.99, r - 0.6) : f(-w, v + 1.38, r - 0.6));
          }
        }
      }
    }
  }

  function central(): void {
    if (full) {
      courses(middle, 5.16, 5, [[5.16, 29.3, brick], [5.38, 30.05, roof], [4.64, 36.43, roof],
        [4.93, 36.58, brick], [4.93, 39.25, brick], [4.3, 39.6, roof], [3.82, 42.1, roof]]);
      for (const y of [19.2, 23.54, 29.72]) cornice(middle, y, 5.16, y > 29 ? 0.91 : 0.42);
      cornice(middle, 39.24, 4.93, 0.65);
      for (let tier = 0; tier < 4; tier++) {
        const y = 29.84 + tier * 1.54, d = 5.56 - tier * 0.24;
        const w = d * Math.tan(tau / 24);
        for (let j = 0; j < 12; j++) {
          const a = west + (j + (tier % 2) * 0.5) * tau / 12;
          const f = face(middle, a);
          gable(f, 0, d, y, w, 1.59, white, false, 1.38, true);
          const pt = (k: number, s: number) => f(w * s * Math.cos(k * tau / 12),
            y + w * (0.32 + s * Math.sin(k * tau / 12)), d + 0.018);
          for (let k = 0; k < 12; k++) {
            out.quad(brick, pt(k, 0.26), pt(k, 0.312), pt(k + 1, 0.312), pt(k + 1, 0.26), 0.83);
          }
          star(f, 0, d + 0.035, y + w * 0.32, w * 0.28, dark);
          const joint = face(middle, a + tau / 24);
          const r = Math.hypot(d, w) + 0.15;
          const rim = (k: number, s: number, depth = 0) => joint(-s * Math.cos(k * Math.PI / 6),
            y + s * Math.sin(k * Math.PI / 6), r - depth);
          for (let k = 0; k < 6; k++) {
            out.tri("basilTent", joint(0, y, r), rim(k + 1, 0.41), rim(k, 0.41));
            out.quad(white, rim(k, 0.41), rim(k + 1, 0.41), rim(k + 1, 0.45), rim(k, 0.45));
            out.quad(roof, rim(k, 0.45), rim(k + 1, 0.45), rim(k + 1, 0.45, 0.73), rim(k, 0.45, 0.73));
          }
          diamond(joint, cream, 0, r + 0.02, y + 0.14, 0.1, 0.1);
        }
      }
      for (let i = 0; i < 8; i++) {
        const a = west + i * tau / 8, f = face(middle, a), g = face(middle, a + tau / 16);
        const r = 5.16 * apothem;
        archWall(out, brick, f(-2.26, 13, r + 0.57), f(2.26, 13, r + 0.57),
          { width: 2.86, spring: 3.76, top: 5.75, depth: 0.49, reveal: white, back: dark }, detail);
        slit(f, 0, r + 0.14, 13.42, 16.55, 0.6);
        slit(f, 0, r, 23.66, 25.75, 0.56);
        for (const s of [-1, 1]) {
          out.rib(white, f(s * 0.63, 23.63, r), f(s * 0.63, 26.26, r), 0.11, 0.15, [Math.sin(a), 0, Math.cos(a)]);
        }
        panel(f, white, 0, r + 0.17, 26.21, 1.51, 0.11);
        pediment(f, 0, r + 0.16, 26.22, 0.91, 0.95);
        for (const u of [-1.38, 0, 1.38]) {
          pediment(f, u, r + 0.08, 19.38, 0.66, 1.04);
          panel(f, white, u, r + 0.04, 20.98, 0.56, 0.56);
          panel(f, brick, u, r + 0.06, 21.08, 0.36, 0.36, 0.58);
          panel(f, brick, u, r + 0.03, 26.92, 0.45, 1.25, 0.71);
          out.tri(brick, f(u - 0.225, 28.17, r + 0.03), f(u + 0.225, 28.17, r + 0.03), f(u, 28.51, r + 0.03), 0.6);
        }
        for (let k = 0; k < 9; k++) {
          const v = 23.55 + k * 0.59;
          out.stick(k % 2 ? brick : white, g(0, v, 5.13), g(0, v + 0.59, 5.13), k % 2 ? 0.64 : 0.79);
        }
        for (const u of [-0.99, 0.99]) {
          gable(f, u, 4.99, 35.97, 0.97, 1.97, white, true);
          diamond(f, dark, u, 5.02, 36.63, 0.13, 0.18);
        }
        gable(g, 0, 4.75, 36.49, 0.83, 1.78, cream, true);
        gable(f, 0, 3.94, 40.43, 1.04, 2.34, brick, true);
        for (let k = 0; k < 2; k++) {
          for (let j = 0; j < 3 - k; j++) {
            gable(f, (j - 1 + k * 0.5) * 1.09, 4.13 - k * 0.14, 39.55 + k * 0.67, 0.56, 0.88, brick);
          }
        }
      }
    } else {
      courses(middle, 5.16, 5, [[5.16, 29, brick], [6.07, 29.9, white], [5.74, 31.22, brick],
        [5.72, 31.5, white], [5.48, 32.76, brick], [5.46, 33.04, white], [5.24, 34.3, brick],
        [5.22, 34.58, white], [5.04, 35.84, brick], [5.02, 36.12, white], [4.95, 38.7, brick],
        [5.5, 39.3, white], [4.18, 39.65, roof], [3.9, 41.9, brick]]);
    }
    tent(middle, false);
    courses(middle, 1.5, 50.8, [[1.25, 51.05, gold], [1.29, 51.69, brick], [1.5, 52.04, white],
      [1.2, 52.27, roof], [1.14, 54.14, brick], [1.48, 54.68, white], [1.58, 55, brick]]);
    if (full) {
      for (let i = 0; i < 8; i++) {
        const f = face(middle, west + i * tau / 8);
        gable(f, 0, 1.36, 52.11, 0.56, 0.99, hole, false, 0.6);
        for (const u of [-0.32, 0, 0.32]) panel(f, dark, u, 1.08, 53.05, 0.11, 1, 0.78);
      }
      for (const y of [53.01, 53.98, 54.32]) courses(middle, 1.13, y, [[1.32, y + 0.06, white], [1.32, y + 0.17, white], [1.14, y + 0.2, brick]]);
    }
    const cap: Profile = [[1.53, 54.92], [1.9, 55.69], [2, 56.66], [1.89, 57.6],
      [1.56, 58.18], [0.86, 58.93], [0.43, 59.87], [0.21, 60.92], [0.14, 62]];
    dome(out, gold, full ? curve(cap, 3) : cap, 0, 0, detail, { segs: full ? 48 : 12 });
    cross(middle, 62, 65, 0.91, 0.79);
  }

  function gallery(): void {
    const plan: Centre[] = [];
    for (let i = 0; i < 4; i++) {
      const f = face(middle, west + i * tau / 4);
      for (const [u, r] of [[-2.52, 22.52], [2.52, 22.52], [5.6, 20.05], [12.08, 15.73],
        [15.73, 12.08], [20.05, 5.6]] as const) {
        const [x, , z] = f(u, 0, r);
        plan.push([x, z]);
      }
    }
    if (!full) {
      out.prism(brick, plan, 0, 5, { top: false });
      out.prism(white, plan, 5, 8.95, { top: false });
      out.prism(roof, plan.map(([x, z]) => [x * 0.85, z * 0.85]), 8.95, 11.6, { flare: 1.2 });
      return;
    }
    out.prism(brick, plan.map(([x, z]) => [x * 0.83, z * 0.83]), 0, 11.3, { shade: 0.48, top: roof });
    for (let i = 0; i < plan.length; i++) {
      const a = plan[i]!, b = plan[(i + 1) % plan.length]!;
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const f = face(a, Math.atan2(a[1] - b[1], b[0] - a[0]));
      const band = (m: MaterialName, r: number, y: number, s: number, h: number, shade = 1) =>
        out.quad(m, [r * a[0], y, r * a[1]], [r * b[0], y, r * b[1]], [s * b[0], h, s * b[1]], [s * a[0], h, s * a[1]], shade);
      band(white, 1.01, 0, 1.01, 0.32);
      band(white, 1.01, 0.32, 1, 0.51);
      const bays = length > 6 ? 2 : 1, width = length / bays;
      for (let j = 0; j < bays; j++) {
        const u = (j + 0.5) * width;
        if (i % 3 === 0 || bays === 2) {
          archWall(out, brick, f(j * width, 0.38, 0), f((j + 1) * width, 0.38, 0),
            { width: width * 0.71, spring: 2.36, top: 4.53, depth: 0.98, reveal: brick, back: hole }, detail);
          for (const s of [-1, 1]) panel(f, white, u + s * width * 0.42, 0.04, 2.64, width * 0.16, 0.18);
        } else {
          panel(f, brick, u, 0, 0.38, width, 4.53);
          slit(f, u, 0, 1.56, 2.84, 0.24);
        }
        out.stick(brick, f(j * width, 0.39, 0), f(j * width, 4.89, 0), 0.4);
      }
      band(brick, 1, 4.54, 1.021, 4.92, 0.74);
      band(white, 1.021, 4.92, 1.021, 5.16);
      band(white, 1.021, 5.16, 0.82, 5.17);
      band(white, 1, 5.14, 1, 6.67);
      band(brick, 1, 6.59, 1.009, 6.74);
      band(white, 1.009, 6.74, 1, 6.87);
      const openings = Math.round(length / 1.85), w = length / openings;
      for (let k = 0; k < openings; k++) {
        const u = k * w;
        archWall(out, white, f(u, 6.84, 0), f(u + w, 6.84, 0),
          { width: w * 0.68, spring: 1.15, top: 2.24, depth: 0.5, reveal: white, revealShade: 0.74, shade: 1.11 }, detail);
        for (const y of [6.92, 7.78, 8.03]) panel(f, brick, u + w * 0.08, 0.025, y, w * 0.16, 0.09);
        for (let j = 0; j < 2; j++) {
          const v = u + w * (0.25 + j * 0.5);
          panel(f, brick, v, 0.027, 5.38, w * 0.43, 1.02);
          panel(f, white, v, 0.052, 5.48, w * 0.35, 0.82);
          star(f, v, 0.072, 5.89, 0.32, brick);
        }
        diamond(f, brick, u + w * 0.14, 0.048, 8.59, 0.18, 0.24);
        diamond(f, blue, u + w * 0.14, 0.06, 8.59, 0.092, 0.13);
        out.stick(white, f(u, 6.78, -0.18), f(u, 8.09, -0.18), 0.32, 0.46);
        const seam = (r: number, y: number): Vec3 => {
          const [x, , z] = f(u, 0, 0);
          return [x * r, y, z * r];
        };
        out.stick(roof, seam(1.036, 9.35), seam(0.825, 11.5), 0.047);
      }
      band(brick, 0.83, 9.03, 1.035, 9.05, 0.54);
      band(gold, 1.035, 9.05, 1.035, 9.15);
      band(roof, 1.035, 9.15, 1.036, 9.36);
      band(roof, 1.036, 9.36, 0.825, 11.51);
      band(roof, 0.825, 11.51, 0.24, 12.49, 0.9);
    }
  }

  function sideSpire(): void {
    const p: Centre = [-20.35, -4];
    courses(p, 2.44, 0, [[2.44, 0.39, white], [2.32, 0.58, brick], [2.32, 11.6, brick],
      [2.48, 11.87, white], [2.28, 12.07, roof], [2.28, 15.46, brick], [2.48, 15.78, white],
      [2.23, 16.86, brick], [2.58, 17, roof], [0.38, 26.42, dark, 0.65],
      [0.43, 26.51, white], [0.29, 26.68, brick], [0.15, 27.14, gold]]);
    if (full) {
      cornice(p, 15.77, 2.28, 0.31);
      for (let j = 0; j < 8; j++) {
        const a = west + j * tau / 8, f = face(p, a);
        slit(f, 0, 2.28 * apothem, 12.18, 14.37, 0.38);
        gable(f, 0, 2.39, 15.85, 0.94, 1.66, white, true, 0.8);
        diamond(f, brick, 0, 2.41, 16.33, 0.23, 0.32);
        out.stick(cream, radial(p, a - tau / 16, 2.59, 17), radial(p, a - tau / 16, 0.39, 26.42), 0.075);
      }
    }
    cross(p, 27.16, 28, 0.46, 0.28);
  }

  function porch(): void {
    if (full) {
      const head = archHead("round", 2, 1, 8);
      function archivolt(f: Face, u: number, spring: number, radius: number, step: number): void {
        for (let j = 0; j < 3; j++) {
          const r = radius + j * step, d = 0.03 + j * 0.025;
          const pt = (k: number, w: number, depth: number) => {
            const [x, y] = head[k]!;
            return f(u + x * w, spring + y * w, depth);
          };
          for (let k = 0; k < head.length - 1; k++) {
            const mid = r + step * 0.49;
            out.quad(brick, pt(k, r, d), pt(k + 1, r, d), pt(k + 1, mid, d + 0.055), pt(k, mid, d + 0.055), 0.88);
            out.quad(white, pt(k, mid, d + 0.055), pt(k + 1, mid, d + 0.055), pt(k + 1, r + step, d + 0.025), pt(k, r + step, d + 0.025));
          }
        }
      }
      for (let k = 0; k < 26; k++) {
        out.box(k % 3 ? cream : white, [5.07, 0, 18.3], [10.93, (k + 1) * 0.19, 27.55 - k * 0.35], 0.82);
      }
      for (const s of [-1, 1]) {
        const x = 8 + s * 3.31;
        out.box(white, [x - 0.41, 0, 17.68], [x + 0.41, 4.45, 26.08]);
        for (const y of [0.38, 1.86, 3.82, 4.29]) {
          out.box(brick, [x - 0.48, y, 17.66], [x + 0.48, y + 0.13, 26.12]);
          out.box(white, [x - 0.53, y + 0.13, 17.63], [x + 0.53, y + 0.27, 26.15]);
        }
        const f = face([x + s * 0.41, 21.88], s * Math.PI / 2);
        for (let i = -1; i <= 1; i++) {
          const u = 2.8 * i;
          archWall(out, white, f(u - 1.4, 4.45, 0), f(u + 1.4, 4.45, 0),
            { width: 1.87, spring: 0.94, top: 2.63, depth: 0.6, reveal: brick }, detail);
          archivolt(f, u, 5.39, 0.935, 0.095);
          for (const y of [1.24, 2.92]) {
            panel(f, brick, u, 0.02, y - 0.53, 1.14, 1.06);
            panel(f, white, u, 0.045, y - 0.43, 0.94, 0.86);
            star(f, u, 0.06, y, 0.39, brick);
          }
          for (const side of [-1, 1]) {
            panel(f, brick, u + side * 1.22, 0.03, 4.56, 0.09, 0.81);
            diamond(f, brick, u + side, 0.06, 6.42, 0.18, 0.22);
          }
        }
      }
      const f = face([8, 26.1], 0);
      for (const u of [-1.86, 1.86]) {
        archWall(out, white, f(u - 1.86, 0, 0), f(u + 1.86, 0, 0),
          { width: 2.72, spring: 4.59, top: 7.08, depth: 0.76, reveal: brick }, detail);
        archivolt(f, u, 4.59, 1.36, 0.15);
        for (const side of [-1, 1]) {
          const v = u + side * 1.32;
          diamond(f, brick, v, 0.03, 6.36, 0.44, 0.39);
          diamond(f, white, v, 0.05, 6.36, 0.34, 0.3);
          star(f, v, 0.07, 6.36, 0.22, red);
        }
        for (let j = -2; j <= 2; j++) star(f, u + j * 0.37, 0.06, 6.59, 0.15, brick);
      }
      for (const u of [-3.43, 0, 3.43]) {
        out.box(white, f(u - 0.49, 0, -0.81), f(u + 0.49, 4.6, 0.15));
        for (const y of [0.27, 1.61, 3.08, 4.12, 4.45]) {
          out.box(brick, f(u - 0.56, y, -0.86), f(u + 0.56, y + 0.12, 0.22));
          out.box(white, f(u - 0.63, y + 0.12, -0.89), f(u + 0.63, y + 0.23, 0.27));
        }
        for (const y of [1.05, 2.46, 3.72]) {
          const h = y > 3 ? 0.33 : 0.48;
          panel(f, brick, u, 0.17, y - h, 0.81, h * 2);
          panel(f, white, u, 0.19, y - h + 0.08, 0.66, h * 2 - 0.16);
          star(f, u, 0.21, y, h * 0.6, brick);
        }
      }
      out.box(brick, [4.17, 6.83, 17.57], [11.83, 6.96, 26.2]);
      out.box(white, [4.06, 6.96, 17.46], [11.94, 7.13, 26.31]);
      out.box(gold, [3.98, 7.13, 17.38], [12.02, 7.21, 26.39]);
    } else out.box(white, [4.28, 0, 17.68], [11.72, 7.21, 26.1]);
    out.box(roof, [3.76, 7.21, 17.17], [12.24, 7.48, 26.67], 0.74);
    for (const p of [[6.61, 23.93], [9.39, 19.83]] as const) {
      courses(p, 2.76, 7.47, [[2.48, 7.86, dark, 0.62], [0.22, 14.86, dark, 0.54],
        [0.24, 15.02, gold], [0.1, 15.38, gold]]);
      if (full) {
        for (let j = 0; j < 8; j++) {
          const a = corner + j * tau / 8;
          out.stick(cream, radial(p, a, 2.49, 7.85), radial(p, a, 0.23, 14.86), 0.073);
        }
      }
      cross(p, 15.39, 16.88, 0.45, 0.34);
    }
  }

  function belfry(): void {
    const p: Centre = [23, -15];
    courses(p, 4.56, 0, [[4.56, 5.2, brick], [4.56, 10.64, full ? brick : white],
      [4.89, 11.01, white], [3.4, 12.16, roof]], 4, west - tau / 8);
    courses(p, 3.29, 11.79, [[3.29, 12.92, brick], [3.54, 13.19, white], [0.05, 13.2, dark]]);
    if (full) {
      for (let k = 0; k < 4; k++) {
        const f = face(p, west + k * tau / 4);
        panel(f, white, 0, 3.24, 0.52, 5.28, 9.63);
        panel(f, brick, 0, 3.27, 5.18, 6.56, 0.46);
        for (const u of [-1.16, 1.16]) {
          panel(f, brick, u, 3.31, 6.4, 1.42, 2.71);
          slit(f, u, 3.31, 6.6, 8.48, 0.55);
          pediment(f, u, 3.37, 9, 0.83, 0.88);
        }
        for (const u of [-2.81, 2.81]) {
          out.stick(brick, f(u, 0, 3.22), f(u, 10.8, 3.22), 0.71);
          for (const y of [0.56, 4.95, 5.51, 9.93]) out.stick(white, f(u, y, 3.22), f(u, y + 0.23, 3.22), 0.82);
        }
        archWall(out, brick, f(-2.21, 0.06, 3.37), f(2.21, 0.06, 3.37),
          { width: 3.56, spring: 2.31, top: 4.99, depth: 0.08, back: k % 2 ? cream : dark }, detail);
      }
      for (let k = 0; k < 8; k++) {
        const a = west + k * tau / 8, f = face(p, a);
        const w = 3.45 * Math.sin(tau / 16), r = 3.45 * apothem;
        archWall(out, brick, f(-w, 13.16, r), f(w, 13.16, r),
          { width: 1.92, spring: 3.01, top: 4.5, depth: 0.64, reveal: white }, detail);
        for (const u of [-1.17, 1.17]) {
          for (let j = 0; j < 7; j++) {
            const y = 13.23 + j * 0.42;
            out.stick(j % 2 ? white : brick, f(u, y, r), f(u, y + 0.42, r), j % 2 ? 0.36 : 0.31);
          }
        }
        for (let j = 0; j < 12; j++) {
          const pt = (i: number, d: number) => f(-d * Math.cos(Math.PI * i / 12), 16.17 + d * Math.sin(Math.PI * i / 12), r + 0.033);
          out.quad(j % 2 ? white : cream, pt(j, 0.96), pt(j + 1, 0.96), pt(j + 1, 1.21), pt(j, 1.21));
        }
        for (const u of [-0.59, 0.59]) {
          panel(f, white, u, 3.06, 12.26, 0.91, 0.56);
          panel(f, brick, u, 3.08, 12.35, 0.68, 0.38);
        }
        const [x, , z] = f(0, 0, 2.68);
        out.stick(dark, f(-1.08, 16.08, 2.68), f(1.08, 16.08, 2.68), 0.14);
        dome(out, gold, [[0.54, 14.89], [0.57, 14.98], [0.42, 15.08], [0.29, 15.74], [0.1, 15.89], [0.08, 16.15]],
          x, z, detail, { segs: 12, shade: () => 0.61 });
        out.stick(dark, [x, 14.7, z], [x, 15.1, z], 0.14);
      }
    } else courses(p, 3.27, 13.16, [[3.27, 17.28, dark], [3.6, 17.6, white]]);
    tent(p, true);
    courses(p, 0.75, 32.4, [[0.58, 32.79, white], [0.58, 33.54, brick], [0.71, 33.74, white]]);
    dome(out, green, [[0.65, 33.7], [0.8, 34.06], [0.76, 34.48], [0.31, 34.96], [0.08, 35.47]],
      p[0], p[1], detail, { segs: full ? 24 : 8 });
    cross(p, 35.5, 38, 0.6, 0.49);
  }

  gallery();
  central();
  chapel(0, 4.5, blue, white);
  chapel(1, 3.8, gold, green);
  chapel(2, 3.8, red, green);
  chapel(3, 2.8, gold, green);
  chapel(4, 4.3, red, white);
  chapel(5, 2.8, dark, green);
  chapel(6, 4.9, green, cream);
  chapel(7, 2.7, "basilSage", "basilSlate");
  sideSpire();
  porch();
  belfry();
  return out.done();
}

export const saintBasilsCathedral: Landmark = {
  id: "saint-basils-cathedral",
  name: { en: "Saint Basil's Cathedral", ja: "聖ワシリイ大聖堂" },
  place: { en: "Moscow, Russia", ja: "ロシア・モスクワ" },
  year: 1561,
  height: 65,
  heightSource: {
    en: "Russian Wikipedia, from the cathedral's own site: 65 m from the ground to the top",
    ja: "ロシア語版ウィキペディア（大聖堂の公式サイトより）：地上から頂まで65m",
  },
  at: { lon: 37.623056, lat: 55.7525 },
  turn: 297,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Tsy1980 (CC BY-SA 4.0), Anton Zelenov (CC BY-SA 3.0), Safa.daneshvar (CC BY 4.0) and Petar Milošević (CC BY-SA 4.0), Wikimedia Commons; heights from Russian Wikipedia",
      ja: "Tsy1980（CC BY-SA 4.0）、Anton Zelenov（CC BY-SA 3.0）、Safa.daneshvar（CC BY 4.0）、Petar Milošević（CC BY-SA 4.0）の写真（ウィキメディア・コモンズ）をなぞって作成。高さはロシア語版ウィキペディアによります",
    },
    basedOn: {
      en: "The view from Red Square, with the central tent roof, eight chapels with patterned onion domes, covered stairs and the bell tower",
      ja: "赤の広場から見た大聖堂。中央のとがった屋根を、模様の違う玉ねぎ形のドームを持つ8つの礼拝堂が囲みます。屋根付きの階段と鐘楼もあります",
    },
  },
  tags: ["monument", "church", "russia"],
  status: "real",
  setting: { surroundings: "plaza", light: "flood", lamp: "#fff9ec" },
  build,
};
