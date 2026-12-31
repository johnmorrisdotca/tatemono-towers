import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import { archHead } from "../parts/arch.ts";
import { curve, dome, type Profile } from "../parts/dome.ts";
import { rect, ring, type Point } from "../parts/plan.ts";
import type { Detail, Landmark } from "../types.ts";

const PI = Math.PI;
const TAU = 2 * PI;
const pink = "hagiaPink";
const red = "hagiaRed";
const stone = "hagiaStone";
const brick = "hagiaBrick";
const lead = "hagiaLead";
const seam = "hagiaLeadDark";
const gold = "hagiaGold";
const glass = "hagiaGlass";

function face(x: number, z: number, angle: number) {
  const s = Math.sin(angle);
  const c = Math.cos(angle);
  return (u: number, y: number, depth = 0): Vec3 => [x + u * c + depth * s, y, z - u * s + depth * c];
}

type Face = ReturnType<typeof face>;

const scatter = (n: number): number => Math.abs(Math.sin(n * 91.73) * 43758.55) % 1;

// Old coats of plaster show through in patches, and rain has left streaks under the ledges.
function weather(out: Builder, at: Face, left: number, right: number, low: number, high: number, seed: number, count: number): void {
  for (let i = 0; i < count; i++) {
    const r = (k: number) => scatter(seed * 17 + i * 7 + k);
    const wide = 0.35 + r(1) * r(2) * 1.5, tall = 0.3 + r(3) * 1.3;
    const u = left + wide + r(4) * Math.max(0, right - left - 2 * wide);
    const y = low + tall + r(5) * Math.max(0, high - low - 2 * tall);
    const material = r(6) < 0.45 ? "hagiaCream" : r(6) < 0.8 ? "hagiaRose" : "hagiaWeather";
    const rim = Array.from({ length: 7 }, (_, k) => {
      const a = (k + r(7 + k) * 0.8) * PI * 2 / 7, reach = 0.55 + r(14 + k) * 0.45;
      return at(u + Math.cos(a) * wide * reach, y + Math.sin(a) * tall * reach, 0.015 + i * 0.001);
    });
    for (let k = 0; k < 7; k++) out.tri(material, at(u, y, 0.015 + i * 0.001), rim[k]!, rim[(k + 1) % 7]!);
    if (i % 3 === 0) {
      const x = left + 0.2 + r(21) * (right - left - 0.4), w = 0.07 + r(22) * 0.16, drop = 0.8 + r(23) * 3.4;
      out.quad("hagiaWeather", at(x - w * 0.4, high - drop, 0.06), at(x + w * 0.4, high - drop, 0.06), at(x + w, high, 0.06), at(x - w, high, 0.06));
    }
  }
}

// The grilles follow the round heads all the way up to the keystone.
function windowBay(out: Builder, at: Face, sill: number, width: number, height: number, trim: MaterialName = stone, bars = 4): void {
  const r = width / 2;
  const spring = sill + height - r;
  const rim = Math.min(0.19, width * 0.105);
  const front = rim + 0.08;
  const head = archHead("round", width, r, 4);
  const inner: Point[] = [[-r, sill], ...head.map(([u, h]): Point => [u, spring + h]), [r, sill]];
  const outer: Point[] = [[-r - rim, sill], ...head.map(([u, h]): Point => [u * (1 + rim / r), spring + h * (1 + rim / r)]), [r + rim, sill]];
  const p = ([u, y]: Point, d: number): Vec3 => at(u, y, d);
  for (let i = 0; i + 1 < inner.length; i++) {
    const a = inner[i]!;
    const b = inner[i + 1]!;
    const c = outer[i]!;
    const d = outer[i + 1]!;
    out.quad(trim, p(a, front), p(b, front), p(d, front), p(c, front), i % 2 ? 0.94 : 1);
    out.quad(trim, p(c, front), p(d, front), p(d, 0), p(c, 0), 0.72);
    out.quad(trim, p(a, front), p(a, 0.025), p(b, 0.025), p(b, front), 0.44);
    if (i > 0 && i < inner.length - 2) out.tri(bars ? glass : "opening", at(0, spring, 0.025), p(b, 0.025), p(a, 0.025), 0.78);
  }
  out.quad(bars ? glass : "opening", at(-r, sill, 0.025), at(r, sill, 0.025), at(r, spring, 0.025), at(-r, spring, 0.025), 0.85);
  out.stick(trim, at(-r - rim, sill, front / 2), at(r + rim, sill, front / 2), front + 0.08, rim, [0, 1, 0], 0.88);
  if (!bars) return;
  const [ax, , az] = at(1, 0);
  const [bx, , bz] = at(0, 0);
  const step = width / (bars + 1);
  const t = step * 0.18;
  const grille = trim === seam ? lead : stone;
  for (let j = 1; j <= bars; j++) {
    const u = -r + j * step;
    out.pane(grille, at(u - t / 2, sill, 0.052), [(ax - bx) * t, 0, (az - bz) * t], [0, spring - sill + Math.sqrt(r * r - u * u), 0], 0.79);
  }
  for (let y = sill + step; y < spring + r - 0.09; y += step) {
    const half = Math.sqrt(r * r - Math.max(0, y - spring) ** 2);
    out.pane(grille, at(-half, y, 0.055), [(ax - bx) * half * 2, 0, (az - bz) * half * 2], [0, t, 0], 0.82);
  }
}

function finial(out: Builder, x: number, z: number, foot: number, top: number, detail: Detail, spire = false): void {
  const h = top - foot;
  if (detail === "light") {
    out.turned(gold, [[h * 0.22, foot], [h * 0.088, foot + h * 0.32], [0, top]], x, z, 6);
    return;
  }
  const profile: Profile = [
    [spire ? 0.085 : 0.23, 0], [spire ? 0.082 : 0.22, 0.06], [0.155, 0.14], [0.072, 0.21],
    [0.044, 0.28], [0.096, 0.305], [0.098, 0.345], [0.044, 0.37], [0.043, 0.43],
    [0.12, 0.46], [0.113, 0.51], [0.064, 0.57], [0.036, 0.64], [0.074, 0.66],
    [0.078, 0.69], [0.034, 0.715], [0.032, 0.75], [0.06, 0.77], [0.027, 0.82], [0.02, 0.88],
  ];
  const points = profile.map(([r, y]): Point => [h * r * (spire ? 0.72 : 1), foot + h * y]);
  if (spire) points.push([0, top]);
  out.turned(gold, points, x, z, spire ? 10 : 16);
  if (spire) return;
  const horn = (i: number, inner: boolean, side: number): Vec3 => {
    const theta = (i - 7) * 2.48 / 7;
    const taper = 1 - (i - 7) ** 2 / 49;
    const radius = 0.078 - (inner ? 0.03 * taper : 0);
    return [x + h * radius * Math.sin(theta), top + h * (0.078 * Math.cos(2.48) - radius * Math.cos(theta)), z + side * h * 0.013 * taper];
  };
  for (let i = 0; i < 14; i++) {
    const j = i + 1;
    out.quad(gold, horn(i, false, 1), horn(j, false, 1), horn(j, true, 1), horn(i, true, 1));
    out.quad(gold, horn(i, true, -1), horn(j, true, -1), horn(j, false, -1), horn(i, false, -1));
    out.quad(gold, horn(i, false, -1), horn(j, false, -1), horn(j, false, 1), horn(i, false, 1));
    out.quad(gold, horn(i, true, 1), horn(j, true, 1), horn(j, true, -1), horn(i, true, -1));
  }
}

// Meridional standing seams and the laps between successive sheets of lead.
function roof(out: Builder, detail: Detail, x: number, z: number, profile: Profile, segs: number, ribs: number, start?: number): void {
  const from = start ?? 0;
  const half = start !== undefined;
  const count = half ? segs / 2 : segs;
  dome(out, lead, profile, x, z, detail, {
    segs,
    ...(half ? { sweep: [from, from + PI] as const } : {}),
    shade: (i, j) => detail === "light" ? 1 : 0.94 + 0.012 * ((i * 3 + j * 7) % 9),
  });
  if (half) {
    const back = face(x, z, from - PI / 2);
    for (let i = 1; i < profile.length; i++) {
      const [r, y] = profile[i - 1]!;
      const [s, h] = profile[i]!;
      out.quad(pink, back(-r, y), back(r, y), back(s, h), back(-s, h), 0.95);
    }
  }
  if (detail === "light") return;
  const great = ribs === 40;
  for (let j = 0; j < count; j++) {
    const a = from + TAU * j / segs;
    const at = face(x, z, a);
    const next = face(x, z, a + TAU / segs);
    const raised = j % (segs / ribs) === 0;
    for (let i = 1; i < profile.length; i++) {
      const [r, y] = profile[i - 1]!;
      const [s, h] = profile[i]!;
      if (raised && r > 0.35) {
        out.rib(seam, at(0, y, r), at(0, h, s), great ? 0.087 : 0.064, great ? 0.1 : 0.065, [Math.sin(a), 1, Math.cos(a)]);
      } else if (great && r > 2) {
        out.quad(seam, at(-0.016, y + 0.018, r + 0.01), at(0.016, y + 0.018, r + 0.01), at(0.016, h + 0.018, s + 0.01), at(-0.016, h + 0.018, s + 0.01));
      }
      if (segs >= 48 && i % 2 === 0 && s > 1.2) {
        const t = 0.035 / Math.hypot(s - r, h - y);
        const radius = s + (r - s) * t + 0.015;
        const level = h + (y - h) * t + 0.015;
        out.quad(seam, at(0, level, radius), next(0, level, radius), next(0, h + 0.015, s + 0.015), at(0, h + 0.015, s + 0.015));
      }
    }
  }
}

function greatDome(out: Builder, detail: Detail): void {
  const full = detail === "full";
  const cap: Profile = [[15.2, 41], [14.2, 42.7], [11.4, 46], [7.3, 48.4], [1, 49.8]];
  if (full) {
    out.turned(lead, [[19.05, 34.4], [19.2, 34.75], [18.95, 35.12], [17.88, 35.65]], 0, 0, 80);
    out.turned(seam, [[17.9, 35.55], [17.9, 39.94], [18.25, 40.03], [18.25, 40.21], [15.18, 41.02]], 0, 0, 40);
    for (let i = 0; i < 40; i++) {
      const a = TAU * i / 40;
      const at = face(0, 0, a);
      const mid = a + PI / 40;
      const r = 17.9 * Math.cos(PI / 40);
      windowBay(out, face(r * Math.sin(mid), r * Math.cos(mid), mid), 36.01, 1.35, 3.49, seam, 3);
      const cross: Vec3 = [Math.cos(a), 0, -Math.sin(a)];
      const radial = (n: number): Vec3 => [n * Math.sin(a), 0, n * Math.cos(a)];
      out.block(seam, at(-0.5, 35.02, 17.65), cross, [-0.42 * Math.sin(a), 4.76, -0.42 * Math.cos(a)], radial(1.52), 0.89 + (i % 4) * 0.035);
      out.block(lead, at(-0.63, 39.71, 17.12), [1.26 * Math.cos(a), 0, -1.26 * Math.sin(a)], [0, 0.23, 0], radial(1.84));
      out.block(seam, at(-0.44, 40.09, 14.9), [0.88 * Math.cos(a), 0, -0.88 * Math.sin(a)], [0, 0.88, 0], radial(2.18));
      out.stick(lead, at(0, 41.11, 14.98), at(0, 40.97, 17.19), 1.03, 0.17, [0, 1, 0]);
      const hood = face(0, 0, mid);
      for (let k = 0; k < 6; k++) {
        const lip = (n: number, radius: number, d: number): Vec3 => hood(-radius * Math.cos(PI * n / 6), 39.25 + radius * Math.sin(PI * n / 6), d);
        out.quad(lead, lip(k, 0.91, 18.65), lip(k + 1, 0.91, 18.65), lip(k + 1, 1.08, 18.65), lip(k, 1.08, 18.65));
        out.quad(seam, lip(k, 0.91, 18.65), lip(k, 0.91, 17.79), lip(k + 1, 0.91, 17.79), lip(k + 1, 0.91, 18.65), 0.68);
        out.quad(lead, lip(k, 1.08, 18.65), lip(k + 1, 1.08, 18.65), lip(k + 1, 1.08, 17.79), lip(k, 1.08, 17.79));
      }
    }
  } else {
    out.turned(seam, [[19.2, 34.5], [18.4, 39.8], [15.2, 41]], 0, 0, 20);
    for (let i = 0; i < 20; i++) {
      const a = (i + 0.5) * TAU / 20;
      const at = face(0, 0, a);
      out.quad(lead, at(-0.88, 35.2, 19.02), at(0.88, 35.2, 19.02), at(0.88, 39.5, 18.36), at(-0.88, 39.5, 18.36));
    }
  }
  roof(out, detail, 0, 0, full ? curve(cap, 3) : cap, 120, 40);
  finial(out, 0, 0, 49.8, 56, detail);
}

function halfDome(out: Builder, detail: Detail, side: number, x: number, z: number, r: number, spring: number, top: number): void {
  const full = detail === "full";
  const large = r > 10;
  const start = side > 0 ? 0 : PI;
  const n = full ? (large ? 16 : 8) : 6;
  const arc = (radius: number): Point[] => Array.from({ length: n + 1 }, (_, i) => {
    const a = start + i * PI / n;
    return [x + radius * Math.sin(a), z + radius * Math.cos(a)];
  });
  const plan = arc(r);
  out.prism(pink, plan, 0, spring, { shade: large ? 0.95 : 0.99 });
  const east = large && side > 0;
  if (east) {
    out.prism(pink, arc(15.5), 0, 24.4);
    out.prism(seam, arc(15.76), 24.35, 24.64, { top: lead });
    roof(out, detail, x, z, [[15.76, 24.64], [13.4, 25.14], [r - 0.15, 26.22]], 32, 16, start);
  }
  if (full) {
    out.prism(brick, arc(r + 0.1), spring - 0.62, spring - 0.41, { top: false, shade: 0.85 });
    out.prism(stone, arc(r + 0.18), spring - 0.41, spring - 0.21);
    out.prism(seam, arc(r + 0.36), spring - 0.21, spring + 0.04, { top: lead });
    for (let i = 0; i < n; i++) {
      const [ax, az] = plan[i]!;
      const [bx, bz] = plan[i + 1]!;
      const a = start + (i + 0.5) * PI / n;
      const at = face((ax + bx) / 2, (az + bz) / 2, a);
      const bottom = spring - (east ? 3.25 : large ? 4.42 : 3.86);
      windowBay(out, at, bottom, east ? 1.1 : large ? 1.4 : 1.54, spring - bottom - 0.94, i % 3 === 0 ? pink : stone, 3);
      const pier = face(ax, az, a - PI / (2 * n));
      out.rib(brick, pier(0, bottom - 0.22, -0.06), pier(0, spring - 0.42, -0.06), 0.27, 0.19, [Math.sin(a), 0, Math.cos(a)]);
      const half = r * Math.sin(PI / (2 * n)) + 0.05;
      out.stick(seam, at(-half, bottom - 0.16), at(half, bottom - 0.16), 0.42, 0.18);
      if (x === 36) {
        for (const y of [3, 11]) windowBay(out, at, y, 1.64, 4.1);
      }
    }
  }
  const h = top - spring;
  const cap: Profile = [[r + 0.22, spring], [0.92 * r, spring + h * 0.31], [0.66 * r, spring + h * 0.75], [0.34 * r, spring + h * 0.94], [0, top]];
  roof(out, detail, x, z, full ? curve(cap, 2) : cap, large ? 64 : 32, large ? 32 : 16, start);
}

// A lead barrel vault with its curved gable end facing out.
function vault(out: Builder, at: Face, r: number, foot: number, rise: number, depth: number, full: boolean): void {
  const count = full ? 20 : 6;
  const p = (i: number, d: number, lip = 0): Vec3 => at(-(r + lip) * Math.cos(i * PI / count), foot + (rise + lip) * Math.sin(i * PI / count), d);
  for (let i = 0; i < count; i++) {
    out.tri(pink, at(0, foot), p(i + 1, 0), p(i, 0));
    out.tri(pink, at(0, foot, -depth), p(i, -depth), p(i + 1, -depth));
    out.quad(lead, p(i, 0), p(i + 1, 0), p(i + 1, -depth), p(i, -depth));
    if (!full) continue;
    out.quad(seam, p(i, 0.08), p(i + 1, 0.08), p(i + 1, 0.08, 0.14), p(i, 0.08, 0.14));
    out.quad(lead, p(i, 0.08, 0.14), p(i + 1, 0.08, 0.14), p(i + 1, -0.38, 0.14), p(i, -0.38, 0.14));
    if (i > 0) out.stick(seam, p(i, -0.36, 0.02), p(i, -depth, 0.02), 0.052);
  }
}

function roundel(out: Builder, at: Face, y: number, radius: number): void {
  const p = (a: number, r: number, d: number): Vec3 => at(radius * r * Math.sin(a), y + radius * r * Math.cos(a), d);
  for (let i = 0; i < 48; i++) {
    const a = TAU * i / 48;
    const b = TAU * (i + 1) / 48;
    out.tri(pink, at(0, y, 0.026), p(b, 0.9, 0.026), p(a, 0.9, 0.026), 0.85);
    out.quad(stone, p(a, 0.9, 0.026), p(b, 0.9, 0.026), p(b, 0.95, 0.14), p(a, 0.95, 0.14), 0.82);
    out.quad(pink, p(a, 0.95, 0.14), p(b, 0.95, 0.14), p(b, 1, 0), p(a, 1, 0), 1.08);
    const petal = (k: number): Vec3 => p(TAU * k / 48, 0.47 - 0.29 * Math.cos(k * PI / 3), 0.06);
    out.tri(pink, at(0, y, 0.17), petal(i + 1), petal(i), i % 6 < 3 ? 1.11 : 0.96);
    out.stick(stone, petal(i), petal(i + 1), 0.044, 0.048, undefined, 0.79);
  }
}

function greatArch(out: Builder, side: number, detail: Detail): void {
  const full = detail === "full";
  const angle = side === 1 ? 0 : PI;
  const at = face(0, 26 * side, angle);
  const back = -3.96;
  const head = archHead("round", 23, 10, full ? 18 : 6);
  for (let i = 1; i < head.length; i++) {
    const [u, l] = head[i - 1]!;
    const [v, m] = head[i]!;
    const y = 21 + l;
    const h = 21 + m;
    out.quad(red, at(u, 20, back), at(v, 20, back), at(v, h, back), at(u, y, back), 0.86);
    out.quad(pink, at(u, y), at(v, h), at(v, 34.5), at(u, 34.5));
    out.quad(red, at(u, y), at(u, y, back), at(v, h, back), at(v, h), 0.57 + 0.12 * Math.abs(u) / 11.5);
    if (!full) continue;
    out.quad(pink, at(u, y, 0.04), at(v, h, 0.04), at(v * 1.032, h + m * 0.032, 0.04), at(u * 1.032, y + l * 0.032, 0.04), i % 3 ? 0.92 : 0.97);
  }
  out.quad(lead, at(-11.5, 34.5), at(11.5, 34.5), at(11.5, 34.5, -4), at(-11.5, 34.5, -4));
  if (full) {
    for (let i = -3; i <= 3; i++) {
      windowBay(out, face(side * i * 2.95, side * (26 + back), angle), 21.65, 1.42, 2.46, pink, 3);
    }
    for (let i = -2; i <= 2; i++) {
      windowBay(out, face(side * i * 3.05, side * (26 + back), angle), 25.35, i ? 1.38 : 1.78, 4.54 - Math.abs(i) * 0.82, pink, 3);
    }
    out.stick(brick, at(-10.2, 24.91, back), at(10.2, 24.91, back), 0.29, 0.17);
    for (const y of [33.34, 34.03]) out.stick(stone, at(-18.5, y), at(18.5, y), 0.48, 0.18, undefined, 0.88);
  }
  for (const sign of [-1, 1]) {
    const x = sign * 15;
    const end = face(x, side * 34, angle);
    out.prism(pink, rect(7, 12, x, side * 28), 0, 31.1, { top: lead });
    out.prism(pink, rect(7, 4, x, side * 24), 31.1, 34.5, { top: lead });
    out.prism(pink, rect(4, 8, x, side * 30), 31.1, 33, { top: lead });
    vault(out, end, 2, 33, 2, 8, full);
    if (!full) continue;
    weather(out, end, -3.45, 3.45, 16, 30.8, x + side * 40, 16);
    for (const flank of [-1, 1]) weather(out, face(x + flank * 3.5, side * 28, flank * PI / 2), -5.8, 5.8, 20, 30.8, x + side * 50 + flank, 9);
    roundel(out, end, 32.83, 1.5);
    for (const y of [21.2, 24.2, 27.2, 30.05]) {
      const u = y < 29 ? 0.63 * sign * side : 0;
      out.quad("opening", end(u - 0.1, y, 0.03), end(u + 0.1, y, 0.03), end(u + 0.1, y + 0.92, 0.03), end(u - 0.1, y + 0.92, 0.03));
    }
    for (const y of [24.52, 31.1]) {
      out.prism(seam, rect(7.28, 11.84, x, side * 27.96), y - 0.17, y, { top: lead });
    }
    windowBay(out, face(sign * 18.5, side * 28.6, sign * PI / 2), 21.25, 1.33, 2.98, pink);
  }
}

// The aisle roofs step down on either side of the tympanum.
function aisles(out: Builder, side: number, detail: Detail): void {
  const full = detail === "full";
  const angle = side > 0 ? 0 : PI;
  const south = side > 0;
  // Left and right edges, front, eaves, bays, vault rise and rear roof height.
  const spans = south ? [
    [-40, -34, 33.8, 14.2, 1, 0, 16.5], [-34, -24, 35.2, 14.5, 3, 2.3, 0],
    [-24, -18.5, 33.5, 14.7, 2, 0, 16.9], [-18.5, -11.5, 37, 15.1, 2, 0, 16.8],
    [-11.5, -4, 36, 16.8, 3, 2.65, 0], [-4, 3, 35.1, 17.65, 2, 0, 20.55],
    [3, 11.5, 37, 17.5, 3, 2.35, 0], [11.5, 18.5, 36.2, 16.2, 2, 0, 18.2],
    [18.5, 24, 34.6, 17.9, 2, 0, 21.15], [24, 34, 36, 18.6, 3, 2.9, 0],
  ] as const : [
    [-40, -34, 33.8, 19.58, 1, 0, 24], [-34, -23, 36, 20.15, 3, 3.42, 0],
    [-23, -12, 34.8, 21, 3, 0, 24], [-12, 12, 35.6, 19.7, 7, 0, 21.27],
    [12, 23, 34.6, 20.8, 3, 0, 24], [23, 34, 36, 20.04, 3, 3.42, 0],
  ] as const;
  for (const [left, right, z, h, bays, rise, high] of spans) {
    const x = (left + right) / 2;
    const half = (right - left) / 2;
    const gable = rise > 0;
    const at = face(x, z * side, angle);
    const plan = rect(2 * half, z - 16, x, side * (z + 16) / 2);
    out.prism(pink, plan, 0, h, { shade: gable ? 1 : 0.95 });
    const depth = z - 16;
    if (gable) {
      vault(out, at, half, h, rise, depth, full);
    } else {
      out.quad(lead, at(-half, h), at(half, h), at(half, high, -depth), at(-half, high, -depth));
      out.tri(pink, at(-half, h), at(-half, high, -depth), at(-half, h, -depth));
      out.tri(pink, at(half, h), at(half, h, -depth), at(half, high, -depth));
      out.quad(pink, at(half, h, -depth), at(-half, h, -depth), at(-half, high, -depth), at(half, high, -depth));
    }
    if (!full) continue;
    if (!gable) {
      for (let u = -half + 0.45; u < half; u += 0.87) out.rib(seam, at(u, h), at(u, high, -depth), 0.043, 0.057, [0, 1, 0]);
    }
    for (const [y, thickness, material] of [[1.15, 0.36, stone], [9.82, 0.25, brick], [10.05, 0.23, stone], [h - 0.18, 0.18, seam]] as const) {
      out.stick(material, at(-half, y), at(half, y), 0.39, thickness);
    }
    for (let i = 0; i < bays; i++) {
      const u = (i + 0.5) * half * 2 / bays - half;
      const bay = face(x + u, side * z, angle);
      const door = i === (bays - 1) / 2 && (x === 0 || gable);
      windowBay(out, bay, door ? 0.24 : 2.8, door ? 2.23 : 1.48, door ? 5.89 : 4.14, stone, door ? 0 : 4);
      if (south) {
        const centre = gable && i === 1;
        const sill = gable ? h - 2.35 : h - 3.8;
        windowBay(out, bay, sill, centre ? 1.52 : 1.14, gable ? 2.35 + rise * (centre ? 0.68 : 0.32) : 2.76, stone, 3);
        if (gable && h > 16) windowBay(out, bay, 10.94, 1.08, 2.38, pink, 3);
      } else {
        const height = gable ? (i === 1 ? 5.31 : 4.06) : 3.95;
        windowBay(out, bay, gable ? 16.5 : 13.05, gable && i === 1 ? 1.96 : 1.61, height, stone, 5);
        if (gable) windowBay(out, bay, 11.3, 1.28, 2.97, pink, 3);
      }
    }
    for (const sign of [-1, 1]) {
      const u = sign * (half - 0.38);
      out.rib(pink, at(u, 0), at(u, h - 0.28), 0.7, 0.34, [0, 0, side]);
    }
  }
  if (south) {
    for (const [x, z, r, y] of [[-0.5, 30.8, 3.12, 19.1], [21.25, 27, 2.52, 20.2]] as const) {
      out.prism(pink, ring(full ? 16 : 8, r, 0, x, z), y - 1.6, y, { top: lead });
      roof(out, detail, x, z, [[r + 0.12, y], [0.78 * r, y + 0.74], [0.43 * r, y + 1.19], [0, y + 1.36]], 16, 8);
    }
  }
  if (!full) return;
  for (const end of [-40, 34]) {
    for (let i = 0; i < 8; i++) {
      const z = side * (2 + i * 4.16);
      const bay = face(end, z, Math.sign(end) * PI / 2);
      if (end > 0 && i >= 2) windowBay(out, bay, 3.4, 1.62, 4.8);
      if (south && end < 0) windowBay(out, bay, 10.62, 1.34, 2.84, pink);
      else if (end < 0 || i >= 2) windowBay(out, bay, 14.76, 1.44, 3.62, pink);
    }
  }
}

function westEnd(out: Builder, detail: Detail): void {
  for (const [front, rear, h, width] of [[-49, -40, 14, 33], [-56, -49, 10, 31.7]] as const) {
    const at = face(front, 0, -PI / 2);
    const depth = rear - front;
    out.prism(pink, rect(depth, width * 2, (front + rear) / 2), 0, h);
    out.quad(lead, at(-width, h), at(width, h), at(width, h + 1.62, -depth), at(-width, h + 1.62, -depth));
    out.tri(pink, at(-width, h), at(-width, h + 1.62, -depth), at(-width, h, -depth));
    out.tri(pink, at(width, h), at(width, h, -depth), at(width, h + 1.62, -depth));
    if (detail === "light") continue;
    for (let i = -7; i <= 7; i++) {
      const z = i * 4.08;
      const door = i % 3 === 0 && front === -56;
      windowBay(out, face(front, z, -PI / 2), front === -49 ? 10.42 : door ? 0.12 : 3.34, door ? 2.47 : 1.58, front === -49 ? 2.79 : door ? 6.4 : 4.11, stone, door ? 0 : 4);
      if (front === -56) out.rib(stone, at(z + 2, 0), at(z + 2, 9.85), 0.49, 0.55, [-1, 0, 0]);
    }
    for (let u = -width; u < width; u += 0.87) out.rib(seam, at(u, h), at(u, h + 1.62, -depth), 0.053, 0.055, [0, 1, 0]);
    out.stick(seam, at(-width, h), at(width, h), 0.42, 0.28);
    for (const side of [-1, 1]) {
      for (const t of [0.29, 0.71]) windowBay(out, face(front + depth * t, side * width, side > 0 ? 0 : PI), 2.3, 1.82, 4.7);
    }
  }
}

// The broad battered masonry at the eastern end carries thin horizontal stone courses.
function buttress(out: Builder, x: number, z: number, angle: number, width: number, depth: number, h: number, detail: Detail): void {
  const at = face(x, z, angle);
  const full = detail === "full";
  const corners = (y: number, lip: number): Vec3[] => {
    const f = Math.max(0, (y / h - 0.12) / 0.88);
    const w = width / 2 - f * 0.54 + lip;
    const d = depth * (1 - 0.46 * f) + lip;
    return [at(-w, y, d), at(w, y, d), at(w, y, -lip), at(-w, y, -lip)];
  };
  const n = full ? 27 : 1;
  for (let k = 0; k < n; k++) {
    const a = corners(h * k / n, 0);
    const b = corners(h * (k + 1) / n, 0);
    for (let j = 0; j < 4; j++) {
      const l = (j + 1) % 4;
      out.quad(stone, a[j]!, a[l]!, b[l]!, b[j]!, full ? 0.87 + ((k * 7 + j * 3) % 11) * 0.012 : 0.95);
    }
    if (k === n - 1) out.quad(lead, b[0]!, b[1]!, b[2]!, b[3]!);
    if (!full) continue;
    const y = h * (k + 1) / n;
    const band = k === 2 || k === 12 || k === 24 || k === 26;
    const c = corners(y - (band ? 0.21 : 0.023), band ? 0.21 : 0.014);
    const d = corners(y, band ? 0.21 : 0.014);
    for (let j = 0; j < 4; j++) {
      const l = (j + 1) % 4;
      out.quad(stone, c[j]!, c[l]!, d[l]!, d[j]!, band ? 1.08 : 0.68);
      if (band) out.quad(k === 26 ? seam : stone, d[j]!, d[l]!, b[l]!, b[j]!, 0.94);
    }
  }
}

function minaret(out: Builder, detail: Detail, x: number, z: number, r: number, balcony: number, cap: number): void {
  const full = detail === "full";
  const east = x > 0;
  const russet = east && z > 0;
  const material = russet ? brick : stone;
  const base = russet ? 22 : east ? 19 : 24;
  const upper = russet ? 1.5 : r * 0.82;
  const n = full ? (russet ? 16 : 20) : 8;
  const body = (m: MaterialName, outline: Profile): void => out.turned(m, outline, x, z, n);
  if (russet) {
    const square = (w: number, cut: number, y: number): Vec3[] => {
      const a = w - cut;
      return [[-a, w], [a, w], [w, a], [w, -a], [a, -w], [-a, -w], [-w, -a], [-w, a]].map(([u, v]) => [x + u!, y, z + v!]);
    };
    const levels = [square(3.47, 0.26, 0), square(3.47, 0.26, 17.9), square(2.78, 1.63, 20), square(2.02, 1.18, base)];
    for (let i = 1; i < levels.length; i++) {
      const a = levels[i - 1]!;
      const b = levels[i]!;
      for (let j = 0; j < 8; j++) {
        const k = (j + 1) % 8;
        out.quad(stone, a[j]!, a[k]!, b[k]!, b[j]!, j % 2 ? 0.89 : 1);
      }
    }
    out.prism(stone, ring(8, 2.22, PI / 8, x, z), 21.8, 22.06);
    body(stone, [[2.03, 22], [r, 25]]);
    if (full) {
      for (const y of [22.62, 23.65, 24.68]) {
        const radius = 2.04 + (r - 2.03) * (y - 22) / 3;
        body(stone, [[radius, y], [radius, y + 0.28]]);
      }
      for (let i = 0; i < 16; i++) {
        const at = face(x, z, TAU * i / 16);
        out.tri(stone, at(-0.39, 20.35, 2.86), at(0.39, 20.35, 2.86), at(0, 22.14, 2.02), i % 2 ? 0.81 : 1.05);
      }
    }
  } else {
    const foot = east ? 3.91 : 4.97;
    out.prism(stone, rect(foot * 1.84, foot * 1.84, x, z), 0, base * 0.37);
    out.turned(stone, [[foot, base * 0.33], [foot, base * 0.48], [r + 0.07, base], [r, base + 0.1]], x, z, full ? 12 : 8);
    if (full) {
      for (const y of [1.1, base * 0.36]) out.prism(stone, rect(foot * 1.93, foot * 1.93, x, z), y, y + 0.36, { shade: 0.93 });
      for (let i = 0; i < 12; i++) {
        const a = TAU * i / 12;
        const at = face(x, z, a);
        out.rib(stone, at(0, base * 0.48, foot - 0.04), at(0, base, r + 0.03), 0.17, 0.12, [Math.sin(a), 0, Math.cos(a)]);
      }
      body(stone, [[r, base - 0.4], [r + 0.22, base - 0.18], [r + 0.22, base + 0.05], [r, base + 0.21]]);
    }
  }
  const shaft = (bottom: number, top: number, radius: number, taper: number): void => {
    if (!full) {
      body(material, [[radius, bottom], [radius - taper, top]]);
      return;
    }
    const rows = Math.ceil((top - bottom) / (russet ? 0.39 : 0.81));
    for (let i = 0; i < n; i++) {
      const angle = TAU * i / n;
      const at = face(x, z, angle);
      const next = face(x, z, angle + TAU / n);
      for (let k = 0; k < rows; k++) {
        const y = bottom + (top - bottom) * k / rows;
        const h = bottom + (top - bottom) * (k + 1) / rows;
        const a = radius - taper * k / rows;
        const b = radius - taper * (k + 1) / rows;
        const shade = 0.9 + 0.012 * ((i * 17 + k * 7 + k * i) % 12);
        out.quad(material, at(0, y, a), next(0, y, a), next(0, h, b), at(0, h, b), shade);
        out.quad(material, at(0, y, a + 0.008), next(0, y, a + 0.008), next(0, y + 0.022, a + 0.008), at(0, y + 0.022, a + 0.008), 0.76);
      }
      if (!russet) out.rib(stone, at(0, bottom, radius - 0.025), at(0, top, radius - taper - 0.025), 0.117, 0.103, [Math.sin(angle), 0, Math.cos(angle)]);
    }
  };
  shaft(russet ? 25 : base, balcony - 1.2, r, 0.14);
  shaft(balcony, cap, upper, 0.064);
  const lip = r * 1.29;
  if (full) {
    body(stone, [
      [r - 0.14, balcony - 2.72], [r + 0.03, balcony - 2.61], [r + 0.03, balcony - 2.48],
      [r - 0.1, balcony - 2.42], [r, balcony - 1.66], [r + 0.18, balcony - 1.26],
      [lip - 0.13, balcony - 0.62], [lip, balcony - 0.56], [lip, balcony - 0.36],
      [lip - 0.1, balcony - 0.28], [lip - 0.1, balcony - 0.17], [lip + 0.05, balcony], [upper, balcony],
    ]);
    for (let i = 0; i < n; i++) {
      const a = TAU * i / n;
      const at = face(x, z, a);
      const next = face(x, z, a + TAU / n);
      const mid = face(x, z, a + PI / n);
      out.stick(stone, at(0, balcony, lip - 0.11), at(0, balcony + 1.03, lip - 0.11), 0.18, 0.25);
      out.quad(stone, at(0, balcony, lip - 0.16), next(0, balcony, lip - 0.16), next(0, balcony + 0.89, lip - 0.16), at(0, balcony + 0.89, lip - 0.16), 0.86);
      out.quad(stone, next(0, balcony, lip - 0.26), at(0, balcony, lip - 0.26), at(0, balcony + 0.89, lip - 0.26), next(0, balcony + 0.89, lip - 0.26), 0.76);
      out.stick(stone, at(0, balcony + 0.94, lip - 0.1), next(0, balcony + 0.94, lip - 0.1), 0.35, 0.17);
      const d = (lip - 0.16) * Math.cos(PI / n) + 0.018;
      out.quad(stone, mid(-0.22, balcony + 0.46, d), mid(0, balcony + 0.17, d), mid(0.22, balcony + 0.46, d), mid(0, balcony + 0.74, d), 1.08);
      out.rib(stone, at(0, balcony - 1.92, r - 0.08), at(0, balcony - 0.49, lip - 0.09), 0.28, 0.17, [Math.sin(a), 0, Math.cos(a)]);
      if (!russet) {
        const u = upper * Math.cos(PI / n) - 0.04;
        out.quad(glass, mid(-0.128, cap - 0.94, u), mid(0.128, cap - 0.94, u), mid(0.128, cap - 0.49, u), mid(-0.128, cap - 0.49, u), 0.9);
      }
    }
    body(stone, [[upper - 0.067, cap - (russet ? 1.02 : 0.4)], [upper + 0.04, cap - 0.27], [upper + 0.15, cap - 0.2], [upper + 0.15, cap]]);
    body(seam, [[upper + 0.21, cap - 0.07], [upper + 0.21, cap + 0.15]]);
  } else {
    body(stone, [[r - 0.14, balcony - 1.2], [lip, balcony], [lip, balcony + 1], [upper - 0.02, balcony + 1]]);
  }
  const tip = 57.92;
  for (let i = 0; i < n; i++) {
    const a = TAU * i / n;
    const at = face(x, z, a);
    const next = face(x, z, a + TAU / n);
    out.quad(lead, at(0, cap, upper + 0.17), next(0, cap, upper + 0.17), next(0, tip, 0.106), at(0, tip, 0.106), i % 3 ? 0.92 : 1);
    if (full) out.rib(seam, at(0, cap, upper + 0.17), at(0, tip, 0.106), 0.053, 0.054, [Math.sin(a), 0, Math.cos(a)]);
  }
  finial(out, x, z, tip, 60, detail, true);
}

function tomb(out: Builder, detail: Detail, x: number, z: number, r: number, square: boolean): void {
  const full = detail === "full";
  const n = square ? 4 : 8;
  const wall = (extra: number) => ring(n, (r + extra) / Math.cos(PI / n), -PI / n, x, z);
  out.prism(stone, wall(0), 0, 8.59, { top: lead });
  out.prism(stone, ring(16, r + 0.14, 0, x, z), 8.58, 9, { top: lead });
  if (full) {
    for (const [y, w, h] of [[0.06, 0.33, 0.42], [0.49, 0.19, 0.25], [4.57, 0.11, 0.17], [8.01, 0.12, 0.21], [8.22, 0.24, 0.15], [8.38, 0.39, 0.23]] as const) {
      out.prism(stone, wall(w), y, y + h, { shade: y === 8.22 ? 0.81 : 1.02 });
    }
    out.prism(seam, wall(0.44), 8.59, 8.73, { top: lead });
    out.turned(lead, [[r + 0.32, 8.74], [r + 0.32, 8.96], [r, 9.06]], x, z, 48);
    for (let i = 0; i < n; i++) {
      const a = i * TAU / n;
      const at = face(x, z, a);
      const count = square ? 5 : 2;
      const half = r * Math.tan(PI / n);
      for (let k = 0; k < count; k++) {
        const offset = ((2 * k + 1) / count - 1) * (half - 0.41);
        const [bx, , bz] = at(offset, 0, r);
        const bay = face(bx, bz, a);
        const door = i === 0 && k === Math.floor(count / 2);
        windowBay(out, bay, door ? 0.1 : 1.16, door ? 1.89 : 1.44, door ? 4.03 : 2.86, stone, door ? 0 : 4);
        windowBay(out, bay, 5.01, 1.37, 2.49, stone, 5);
      }
      out.rib(stone, at(-half + 0.22, 0.45, r - 0.03), at(-half + 0.22, 8.29, r - 0.03), 0.44, 0.23, [Math.sin(a), 0, Math.cos(a)]);
      for (let j = 0; j < 2 * count; j++) {
        const u = (j + 0.5 - count) * half / count;
        out.stick(stone, at(u, 7.84, r), at(u, 8.18, r + 0.18), 0.21, 0.18);
      }
    }
  }
  const profile: Profile = [[r, 9], [0.95 * r, 10.73], [0.79 * r, 12.91], [0.58 * r, 14.53], [0.32 * r, 15.58], [0.62, 16]];
  roof(out, detail, x, z, full ? curve(profile, 2) : profile, 48, 24);
  finial(out, x, z, 16, 20, detail);
}

function precinct(out: Builder, detail: Detail): void {
  tomb(out, detail, -34, 58, 9, false);
  tomb(out, detail, -6, 60, 8.5, true);
  tomb(out, detail, 16, 60, 9.5, false);
  for (const [l, r, z] of [[-43, 26, 48], [-26, -14, 59], [2, 8, 60], [25, 40, 57]] as const) {
    out.prism(stone, rect(r - l, 0.88, (l + r) / 2, z), 0, 2.56, { top: lead });
    if (detail === "light") continue;
    out.prism(lead, rect(r - l, 1.12, (l + r) / 2, z), 2.55, 2.74);
    for (let u = l; u <= r; u += 4.3) out.prism(stone, rect(1.15, 1.12, u, z), 0, 2.94, { top: lead });
  }
  const x = -20;
  const z = 54;
  out.prism(stone, ring(8, 3.48, PI / 8, x, z), 0, 1.4);
  for (const [u, v] of ring(8, 3.05, PI / 8, x, z)) {
    out.turned(stone, [[0.22, 1.4], [0.19, 5.94]], u, v, detail === "full" ? 8 : 4);
    if (detail === "full") out.turned(stone, [[0.23, 5.42], [0.38, 5.77], [0.38, 5.96]], u, v, 8);
  }
  out.prism(stone, ring(8, 4.1, PI / 8, x, z), 5.9, 6.24, { top: lead });
  roof(out, detail, x, z, [[3.83, 6.23], [2.95, 6.68], [2.5, 7.7], [1.63, 8.58], [0.29, 9]], 24, 12);
  finial(out, x, z, 9, 10.62, detail);
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  out.box(pink, [-40, 0, -16.1], [-20, 20.98, 0]);
  out.prism(pink, rect(20, 16.1, -30, 8.05), 0, 16.5, { top: lead });
  out.box(pink, [-20, 0, -16.1], [34, 20.98, 16.1]);
  out.box(pink, [-20, 20, -22], [20, 34.5, 22]);
  out.box(lead, [-20.24, 34.27, -22], [20.24, 34.5, 22]);
  for (const side of [-1, 1]) {
    greatArch(out, side, detail);
    aisles(out, side, detail);
  }
  halfDome(out, detail, -1, -19, 0, 15.5, 27, 35.5);
  halfDome(out, detail, -1, -25.5, -12.85, 8, 23.6, 28);
  halfDome(out, detail, -1, -25.5, 12.85, 8, 14.4, 16.9);
  halfDome(out, detail, 1, 19, 0, 11.5, 29.7, 33.8);
  for (const side of [-1, 1]) halfDome(out, detail, 1, 25.5, 12.85 * side, 8, 21.8, 25.3);
  out.prism(pink, rect(3.6, 16, 34.3, 0), 0, 18.6, { top: lead });
  halfDome(out, detail, 1, 36, 0, 8, 18.6, 22);
  greatDome(out, detail);
  westEnd(out, detail);
  out.prism(stone, rect(16.8, 13.6, 38.15, 33.7), 0, 13.1, { top: lead });
  out.prism(stone, rect(21.5, 10.6, 44.1, -34.8), 0, 9.1, { top: lead });
  for (const [x, w, h] of [[30.7, 5.63, 17.92], [36.64, 5.52, 17.4], [43.42, 5.16, 15.8]] as const) {
    buttress(out, x, 32.43, 0, w, 11.62, h, detail);
  }
  for (const [z, w, h] of [[33, 6.55, 17.4], [24.4, 7.36, 16.8], [15.2, 6.82, 18], [8.74, 4, 16.8], [-9.6, 4.8, 17.8], [-22.1, 7.8, 15.45]] as const) {
    buttress(out, 33.4, z, PI / 2, w, z > 30 ? 14.37 : 12.5, h, detail);
  }
  for (const x of [-34, -21.6, -11.8, 12.7, 21.6, 33.1]) {
    buttress(out, x, -32.8, PI, 5.4, 9.6, 15.9, detail);
  }
  for (const x of [-22.2, -13.6, 13.6, 23.85]) buttress(out, x, 32.7, 0, 4.67, 8.7, 14.9, detail);
  for (const [x, z, r, y] of [
    [-36.74, 18.88, 2.84, 14], [-36.74, -18.88, 2.84, 25.76],
    [-43.97, -22, 3.67, 16.1], [-43.97, 22, 3.67, 13.5],
    [38.65, -31.45, 4.8, 11.3], [31.1, 40.28, 3.16, 18.4],
  ] as const) {
    if (!full && r < 4) continue;
    out.prism(pink, ring(16, r, 0, x, z), 0, y, { top: lead });
    if (full) {
      out.turned(seam, [[r, y - 0.26], [r + 0.22, y - 0.17], [r + 0.22, y]], x, z, 16);
      for (let k = 0; k < 8; k++) {
        const a = (2 * k + 0.5) * PI / 8;
        const d = r * Math.cos(PI / 16);
        windowBay(out, face(x + d * Math.sin(a), z + d * Math.cos(a), a), y - 2.56, 0.84, 1.94, pink, 2);
      }
    }
    const top = y + 0.59 * r;
    roof(out, detail, x, z, [[r + 0.22, y], [0.82 * r, y + r * 0.31], [r * 0.49, y + r * 0.51], [0.18, top]], 24, 12);
    finial(out, x, z, top, top + 1.27, detail);
  }
  minaret(out, detail, 42, 38, 1.8, 41, 47.5);
  minaret(out, detail, -53, 34, 2.4, 41.5, 50);
  minaret(out, detail, 54, -39, 2, 41, 49);
  minaret(out, detail, -49, -35, 2.4, 41.5, 50);
  precinct(out, detail);
  return out.done();
}

export const hagiaSophia: Landmark = {
  id: "hagia-sophia",
  name: { en: "Hagia Sophia", ja: "アヤソフィア" },
  place: { en: "Istanbul, Turkey", ja: "トルコ・イスタンブール" },
  year: 537,
  height: 60,
  heightSource: {
    en: "Live Science, citing Kleiner: the minarets are about 60 m tall",
    ja: "Live Science（美術史家クライナーの説明を引用）：ミナレット（尖塔）の高さは約60m",
  },
  at: { lon: 28.98, lat: 41.0085 },
  turn: 180,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Adli Wahid (CC BY-SA 3.0), Jaba1977 (CC BY-SA 4.0), Interfase (CC BY-SA 4.0) and Rabe! (CC BY-SA 4.0), Wikimedia Commons; the ground plan read from the museum's sign in a photograph by Ray Swi-hymn (CC BY-SA 2.0); sizes from English Wikipedia",
      ja: "Adli Wahid（CC BY-SA 3.0）、Jaba1977（CC BY-SA 4.0）、Interfase（CC BY-SA 4.0）、Rabe!（CC BY-SA 4.0）の写真（ウィキメディア・コモンズ）をなぞって作成。建物の平面はRay Swi-hymnの写真（CC BY-SA 2.0）に写る博物館の案内板から読み取り、大きさはウィキペディア英語版によります",
    },
    basedOn: {
      en: "Hagia Sophia from the south, with forty windows below the great dome, half domes to the east and west, four minarets and three domed tombs in front",
      ja: "南から見たアヤソフィア。大ドームの下に40の窓が並び、東西に半ドーム、四隅に4本のミナレット、手前にドーム屋根の墓廟が3つあります",
    },
  },
  tags: ["monument", "mosque", "church", "turkey"],
  status: "real",
  setting: { surroundings: "plaza", light: "flood", lamp: "#ffca83" },
  build,
};
