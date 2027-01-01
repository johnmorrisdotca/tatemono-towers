import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";
import { add, cross, mix, scale, sub, unit } from "../vec.ts";

const steel = "parisLasVegasEiffelTowerSteel";
const lace = "parisLasVegasEiffelTowerLace";
const plate = "parisLasVegasEiffelTowerPlate";
const glass = "parisLasVegasEiffelTowerGlass";
const bronze = "parisLasVegasEiffelTowerBronze";
const stone = "parisLasVegasEiffelTowerStone";
const trim = "parisLasVegasEiffelTowerTrim";
const copper = "parisLasVegasEiffelTowerCopper";
const blue = "parisLasVegasEiffelTowerBlue";
const red = "parisLasVegasEiffelTowerRed";
const height = 164.592;
const deck = 140.208;
const pi = Math.PI;
const signs = [-1, 1];
type Face = (x: number, y: number, z: number) => Vec3;
type Station = readonly [y: number, outer: number, inner: number];
type Profile = readonly (readonly [number, number])[];

// The Strip runs across the front. The nearest leg stands clear of the casino.
const faces = Array.from({ length: 4 }, (_, i): Face => {
  const a = (i * 90 - 31) * pi / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return (x, y, z) => [x * c + z * s, y, z * c - x * s];
});

const base: readonly Station[] = [
  [1, 29.2, 21.8], [6.4, 26.5, 19.1], [11.8, 23.8, 16.4],
  [17.2, 21.1, 13.7], [22.6, 18.4, 11], [26.9, 16.55, 9.15],
];
const waist: readonly Station[] = [
  [35.4, 13.64, 6.91], [41.1, 12.05, 5.78], [46.6, 10.63, 4.79], [52, 9.4, 3.95],
];
const shaft: readonly Station[] = [
  [61.45, 7.66, 2.47], [66.8, 6.91, 2.01], [72.1, 6.26, 1.56],
  [77.4, 5.74, 1.1], [82.6, 5.29, 0.67], [87.7, 4.93, 0.29],
  [92.7, 4.59, 0], [97.6, 4.32, 0], [102.25, 4.06, 0],
  [106.7, 3.85, 0], [111, 3.65, 0], [115.1, 3.46, 0],
  [118.95, 3.29, 0], [122.55, 3.14, 0], [125.95, 3.01, 0],
  [129.16, 2.93, 0], [132.24, 2.91, 0], [135.1, 2.91, 0],
];

function band(out: Builder, material: MaterialName, profile: Profile, shade = 1): void {
  for (const p of faces) {
    for (let i = 1; i < profile.length; i++) {
      const [a, y] = profile[i - 1]!;
      const [b, h] = profile[i]!;
      out.quad(material, p(-a, y, a), p(a, y, a), p(b, h, b), p(-b, h, b), shade);
    }
  }
  const p = faces[0]!;
  const [a, y] = profile[0]!;
  const [b, h] = profile[profile.length - 1]!;
  out.quad(material, p(-a, y, -a), p(a, y, -a), p(a, y, a), p(-a, y, a), shade * 0.74);
  out.quad(material, p(-b, h, b), p(b, h, b), p(b, h, -b), p(-b, h, -b), shade);
}

function strip(out: Builder, material: MaterialName, a: Vec3, b: Vec3, width: number, normal: Vec3): void {
  const axis = sub(b, a);
  const across = scale(unit(cross(axis, normal)), width);
  out.pane(material, sub(a, scale(across, 0.5)), across, axis);
}

// Each diagonal has two flanges and a zigzag web between them.
function girder(out: Builder, a: Vec3, b: Vec3, normal: Vec3, width: number, teeth: number): void {
  const edge = scale(unit(cross(sub(b, a), normal)), width * 0.4);
  for (const k of signs) {
    const offset = scale(edge, k);
    out.stick(steel, add(a, offset), add(b, offset), width * 0.24, width * 0.46, normal);
  }
  let last = add(a, edge);
  for (let j = 1; j <= teeth; j++) {
    const end = add(mix(a, b, j / teeth), scale(edge, j % 2 ? -1 : 1));
    out.stick(lace, last, end, width * 0.145, width * 0.22, normal);
    last = end;
  }
}

function legs(out: Builder, full: boolean, p: Face, levels: readonly Station[]): void {
  const ring = ([y, r, g]: Station) => [p(g, y, r), p(r, y, r), p(r, y, g), p(g, y, g)];
  for (let i = 1; i < levels.length; i++) {
    const low = ring(levels[i - 1]!);
    const high = ring(levels[i]!);
    const lower = levels === base;
    const width = lower ? 0.68 : 0.49;
    for (let j = 0; j < (full ? 4 : 2); j++) {
      const k = (j + 1) % 4;
      const a = low[j]!, b = low[k]!, c = high[k]!, d = high[j]!;
      const normal = unit(cross(sub(b, a), sub(d, a)));
      if (!full) {
        strip(out, steel, a, d, width * 1.6, normal);
        strip(out, steel, b, c, width * 1.6, normal);
        strip(out, lace, a, c, width, normal);
        strip(out, lace, b, d, width, normal);
        strip(out, steel, d, c, width * 0.83, normal);
        continue;
      }
      out.stick(steel, a, d, width, width, normal);
      out.stick(lace, d, c, width * 0.54, width * 0.52, normal);
      girder(out, a, c, normal, width * 0.79, 8);
      girder(out, b, d, normal, width * 0.79, 8);
      const centre = mix(mix(a, b, 0.5), mix(d, c, 0.5), 0.5);
      out.stick(steel, mix(centre, a, 0.09), mix(centre, c, 0.09), width, width * 0.44, normal);
      if (j < 2) {
        out.stick(plate, mix(a, d, 0.87), d, width * 1.43, width * 1.06, normal);
        out.stick(lace, mix(a, d, 0.5), mix(b, c, 0.5), 0.12, 0.14, normal);
      }
    }
    if (full) {
      out.stick("ironDeck", high[0]!, high[2]!, 0.17);
      out.stick("ironDeck", high[1]!, high[3]!, 0.17);
    }
  }
}

function upper(out: Builder, full: boolean, p: Face): void {
  const n = p(0, 0, 1);
  for (let i = 1; i < shaft.length; i++) {
    const [y, r, g] = shaft[i - 1]!;
    const [h, s, f] = shaft[i]!;
    const w = 0.48 - i * 0.011;
    const post = (x: number, u: number, width: number) => {
      const a = p(x, y, r), b = p(u, h, s);
      if (full) {
        out.stick(steel, a, b, width, width, n);
        out.stick(plate, mix(a, b, 1 - w * 1.32 / (h - y)), mix(a, b, 1 + w * 1.32 / (h - y)), w * 2.68, width + 0.09, n);
      } else strip(out, steel, a, b, width * 1.52, n);
    };
    post(r, s, w * 1.13);
    if (!full) post(-r, -s, w * 1.13);
    post(g, f, w * 0.88);
    if (g > 0) post(-g, -f, w * 0.88);
    for (const k of signs) {
      const a = p(k * g, y, r), b = p(k * r, y, r);
      const c = p(k * s, h, s), d = p(k * f, h, s);
      if (full) {
        girder(out, a, c, n, w * 0.72, 5);
        girder(out, b, d, n, w * 0.72, 5);
        const centre = mix(mix(a, b, 0.5), mix(c, d, 0.5), 0.5);
        out.stick(steel, mix(centre, a, 0.06), mix(centre, c, 0.06), w * 0.9, w * 0.48, n);
      } else {
        strip(out, lace, a, c, w * 0.9, n);
        strip(out, lace, b, d, w * 0.9, n);
      }
    }
    if (full) {
      out.stick(lace, p(-s, h, s), p(s, h, s), w * 0.48, w * 0.5, n);
      out.stick("ironDeck", p(s, h, s), p(1.3, h, 1.3), 0.15);
    } else strip(out, steel, p(-s, h, s), p(s, h, s), 0.27, n);
  }
}

function arch(out: Builder, full: boolean, p: Face): void {
  const n = p(0, 0, 1);
  const face = (x: number, y: number, inset = 0) => p(x, y, 29.83 - y * 0.5 - inset);
  const steps = full ? 40 : 12;
  const [footY, , footX] = base[0]!;
  const point = (i: number, outer: boolean, inset = 0) => {
    const a = pi * i / steps;
    const rise = Math.sin(a);
    const r = outer ? 21.54 - 0.82 * rise : 19.05;
    // The arch flares into the inner post of each splayed leg.
    const flare = (1 - rise) ** 4;
    const x = (r + (footX - 19.05) * flare) * -Math.cos(a);
    return face(x, 1.45 + r * rise + (footY - 1.45) * flare, inset);
  };
  for (let i = 0; i < steps; i++) {
    const a = point(i, false), b = point(i + 1, false);
    const c = point(i + 1, true), d = point(i, true);
    if (!full) {
      out.quad(lace, a, b, c, d);
      continue;
    }
    out.stick(plate, a, b, 0.38, 0.91, n);
    out.stick(steel, d, c, 0.31, 0.69, n);
    out.stick(lace, a, c, 0.13, 0.19, n);
    out.stick(lace, b, d, 0.13, 0.19, n);
    out.stick(steel, a, d, 0.115, 0.35, n);
    out.stick("ironDeck", point(i, false, 0.65), point(i + 1, false, 0.65), 0.24, 0.5, n);
  }
  if (!full) return;
  // Pierced spandrels between the arch and the straight truss.
  for (const k of signs) {
    for (let j = 0; j < 7; j++) {
      const at = (i: number, hole: boolean, inset = 0) => {
        const t = (i / 6 - 0.25) * pi;
        const u = Math.cos(t), v = Math.sin(t);
        const r = hole ? 0.74 : 1 / Math.max(Math.abs(u), Math.abs(v));
        const x = k * (3.85 + j * 1.1) + 0.55 * r * u;
        const low = 1.37 + Math.sqrt(20.72 ** 2 - x * x);
        return face(x, low + (22.65 - low) * (1 + v * r) / 2, inset);
      };
      for (let i = 0; i < 12; i++) {
        out.quad(steel, at(i, false), at(i + 1, false), at(i + 1, true), at(i, true));
        out.quad(lace, at(i, true), at(i + 1, true), at(i + 1, true, 0.24), at(i, true, 0.24), 0.76);
      }
    }
  }
}

function truss(out: Builder, full: boolean, p: Face, y: number, r: number, h: number, s: number, cells: number): void {
  const n = p(0, 0, 1);
  const count = full ? cells : 6;
  const at = (i: number, top: boolean) => {
    const radius = top ? s : r;
    return p(radius * (2 * i / count - 1), top ? h : y, radius);
  };
  for (let i = 0; i < count; i++) {
    const a = at(i, false), b = at(i + 1, false), c = at(i + 1, true), d = at(i, true);
    if (full) {
      out.stick(steel, a, c, 0.16, 0.21, n);
      out.stick(steel, b, d, 0.16, 0.21, n);
      if (i % 2 === 0) out.stick(plate, a, d, 0.19, 0.25, n);
    } else {
      strip(out, lace, a, c, 0.39, n);
      strip(out, lace, b, d, 0.39, n);
    }
  }
  if (full) {
    for (const top of [false, true]) out.stick(steel, at(0, top), at(count, top), 0.28, 0.34, n);
  }
}

function railing(out: Builder, p: Face, y: number, radius: number, rise: number, count: number): void {
  const n = p(0, 0, 1);
  for (const h of [rise * 0.68, rise]) out.stick(plate, p(-radius, y + h, radius), p(radius, y + h, radius), 0.065);
  for (let i = 0; i < count; i++) {
    const x = radius * (2 * i / count - 1);
    out.rib(steel, p(x, y, radius), p(x, y + rise, radius), i % 4 ? 0.043 : 0.081, 0.06, n);
  }
}

function corbels(out: Builder, p: Face, y: number, r: number, h: number, s: number, count: number): void {
  for (let i = 0; i <= count; i++) {
    const t = (i / count - 0.5) * 1.96;
    const at = (radius: number, u: number) => p(t * radius, y + (h - y) * u, radius);
    const a = at(r, 0), b = at(r + 0.18, 0.58), c = at(s - 0.55, 0.88), d = at(s, 1);
    out.stick(steel, a, b, 0.26, 0.32, p(0, 0, 1));
    out.stick(steel, b, c, 0.24, 0.31, p(0, 0, 1));
    out.stick(plate, c, d, 0.31, 0.32, p(0, 0, 1));
    out.stick(plate, a, at(r, 0.15), 0.46, 0.49, p(0, 0, 1));
    out.tube(plate, add(c, p(-0.21, 0, 0)), add(c, p(0.21, 0, 0)), 0.42);
  }
}

function galleries(out: Builder, full: boolean): void {
  band(out, steel, [[16.8, 26.73], [16.8, 27.36], [16.25, 27.65], [16.5, 30.3]], 0.86);
  band(out, plate, [[18.05, 30.28], [18.05, 30.91]]);
  band(out, glass, [[17.09, 30.9], [17.09, 34.58]]);
  band(out, bronze, [[17.87, 34.57], [17.87, 35.47], [14.1, 35.72]]);
  band(out, steel, [[8.53, 57.12], [8.34, 57.64], [8.54, 59.46]], 0.89);
  band(out, plate, [[9.43, 59.45], [9.43, 59.98]]);
  band(out, bronze, [[7.39, 59.97], [7.39, 61.47]], 0.67);
  band(out, steel, [[8.41, 61.45], [8.41, 61.85]]);
  if (full) {
    band(out, lace, [[17, 27.04], [17, 27.23]]);
    band(out, plate, [[16.71, 27.6], [16.71, 27.88]]);
    band(out, steel, [[8.72, 57], [8.72, 57.34]]);
  }
  for (const p of faces) {
    truss(out, full, p, 22.6, 18.42, 26.81, 16.64, 20);
    truss(out, full, p, 52, 9.44, 54.26, 8.96, 17);
    truss(out, full, p, 54.26, 8.96, 57.14, 8.37, 8);
    if (!full) continue;
    corbels(out, p, 27.48, 16.53, 30.35, 17.89, 18);
    corbels(out, p, 57.27, 8.49, 59.53, 9.36, 10);
    railing(out, p, 30.9, 17.92, 0.89, 88);
    railing(out, p, 59.97, 9.3, 0.91, 44);
    railing(out, p, 61.84, 8.29, 0.96, 40);
    for (let j = 0; j < 22; j++) {
      const x = (j / 11 - 1) * 17.09;
      out.pane(glass, p(x, 30.93, 17.102), p(34.18 / 22, 0, 0), [0, 3.6, 0], 0.91 + 0.08 * ((j * 7) % 4));
      out.stick(steel, p(x, 30.88, 17.13), p(x, 34.59, 17.13), 0.091, 0.11, p(0, 0, 1));
    }
    for (let j = 0; j < 10; j++) {
      const x = (j / 5 - 1) * 7.5;
      out.stick(steel, p(x, 59.96, 7.5), p(x, 61.49, 7.5), 0.23);
    }
    for (const k of signs) {
      out.block(lace, p(k * 4 - 0.82, 35.51, 12.4), p(1.64, 0, 0), [0, 0.56, 0], p(0, 0, 1.27));
      out.block(plate, p(k * 4 - 0.95, 36.06, 12.3), p(1.9, 0, 0), [0, 0.14, 0], p(0, 0, 1.47));
    }
  }
}

function lift(out: Builder, full: boolean): void {
  band(out, "ironDeck", [[2.69, 0], [2.69, 52.2]], 0.58);
  band(out, "ironDeck", [[1.46, 52.1], [1.46, deck]], 0.52);
  if (!full) return;
  for (const p of faces) {
    for (const x of [-2.72, 0, 2.72]) out.stick("ironLow", p(x, 0, 2.72), p(x, 52, 2.72), 0.23);
    for (const x of [-1.48, 0, 1.48]) out.stick("iron", p(x, 52, 1.48), p(x, deck, 1.48), 0.13);
    for (let i = 0; i < 33; i++) {
      const r = i < 12 ? 2.75 : 1.52;
      const h = i < 12 ? i * 4.33 : 52 + (i - 12) * 4.18;
      out.stick("ironDeck", p(-r, h + 0.1, r), p(r, h + 0.1, r), 0.18);
      out.stick(lace, p(-r, h + (i % 2 ? 4.25 : 0.1), r), p(r, h + (i % 2 ? 0.1 : 4.25), r), 0.14);
    }
  }
}

function summit(out: Builder, full: boolean): void {
  band(out, lace, [[2.91, 135], [3.04, 136.61], [3.12, deck - 0.5]], 0.7);
  // Clipped corners and an inward-curving cage above the lookout.
  const edge = (p: Face, r: number, y: number) => [p(-0.65 * r, y, r), p(0.65 * r, y, r), p(r, y, r * 0.65)];
  for (const p of faces) {
    const ledge = (mat: MaterialName, r: number, y: number, s: number, h: number, shade: number) => {
      const a = edge(p, r, y), b = edge(p, s, h);
      for (let j = 0; j < 2; j++) out.quad(mat, a[j]!, a[j + 1]!, b[j + 1]!, b[j]!, shade);
    };
    ledge(bronze, 2.95, deck - 0.69, 4.59, deck - 0.62, 0.86);
    ledge(plate, 4.59, deck - 0.62, 4.59, deck, 1);
    ledge(plate, 4.59, deck, 4.54, deck, 1);
    ledge(glass, 4.54, deck, 4.54, 142.71, 1.28);
    ledge(steel, 4.54, 142.71, 3.99, 143.39, 1);
    ledge(plate, 3.99, 143.39, 3.08, 143.84, 1);
    if (full) {
      for (const t of [-1, -0.5, 0, 0.5, 1]) {
        out.stick(steel, p(t * 2.96, 135.18, 2.96), p(t * 3, deck - 0.58, 4.52), 0.21);
        out.stick(plate, p(t * 2.97, 135.12, 2.97), p(t * 3.15, deck - 0.52, 3.15), 0.18);
      }
      const a = edge(p, 4.58, deck), b = edge(p, 4.58, 142.71), c = edge(p, 4.02, 143.42);
      for (let j = 0; j < 2; j++) {
        const count = j ? 2 : 5;
        for (let i = 0; i < count; i++) {
          const pos = (row: Vec3[]) => mix(row[j]!, row[j + 1]!, i / count);
          out.stick(plate, pos(a), pos(b), 0.14);
          out.stick(plate, pos(b), pos(c), 0.13);
          out.stick(steel, pos(c), scaleToRoof(pos(c)), 0.11);
        }
        for (const t of [0.3, 0.94]) out.stick(plate, mix(a[j]!, b[j]!, t), mix(a[j + 1]!, b[j + 1]!, t), 0.095);
      }
      truss(out, true, p, 135.22, 3, 136.57, 3.07, 6);
      for (let i = 0; i < 9; i++) {
        const x = -2.94 + i * 5.88 / 9;
        for (const k of signs) {
          out.stick(steel, p(k * x, 143.86, 3), p(k * Math.min(2.97, x + 2.3), 147.16, 3), 0.085);
        }
      }
    }
    const steps = full ? 10 : 3;
    const rib = (i: number) => {
      const t = i * pi / (2 * steps);
      const r = 1.09 + 1.86 * Math.cos(t);
      return p(r, 147.16 + 3.19 * Math.sin(t), r);
    };
    for (let i = 0; i < steps; i++) {
      if (full) out.stick(plate, rib(i), rib(i + 1), 0.24);
      else strip(out, steel, rib(i), rib(i + 1), 0.44, p(0, 0, 1));
    }
  }
  band(out, bronze, [[3.09, 143.78], [3.09, 144.05], [2.93, 144.07], [2.93, 147.22]], 0.63);
  band(out, plate, [[3.05, 147.14], [3.05, 147.42]]);
  const segs = full ? 24 : 6;
  out.turned(steel, [[1.12, 147.4], [1.12, 150.19], [2.25, 150.27], [2.25, 150.68], [1.61, 150.78], [1.61, 152.95]], 0, 0, segs);
  out.turned(glass, [[1.63, 150.92], [1.63, 152.77]], 0, 0, segs);
  out.turned(plate, [[1.63, 152.9], [1.97, 153.07], [1.97, 153.4], [1.37, 153.64], [1.29, 156.49], [1.06, 157.5], [0.46, 158.74], [0.24, 159.13]], 0, 0, segs);
  if (full) {
    out.turned(bronze, [[1.42, 154.75], [1.42, 155.73]], 0, 0, 24);
    for (let i = 0; i < 12; i++) {
      const a = i * pi / 6;
      const at = (r: number, y: number): Vec3 => [r * Math.sin(a), y, r * Math.cos(a)];
      out.stick(plate, at(1.65, 150.73), at(1.65, 153), 0.11);
      out.stick(steel, at(1.41, 153.59), at(1.4, 156.46), 0.13);
    }
  }
  out.turned("antenna", [[0.26, 159], [0.26, 159.85], [0.135, 160.13], [0.135, height - 0.21]], 0, 0, segs);
  out.box(red, [-0.15, height - 0.22, -0.15], [0.15, height, 0.15]);
}

function scaleToRoof([x, , z]: Vec3): Vec3 {
  return [x * 0.77, 143.86, z * 0.77];
}

function cappedTurn(out: Builder, material: MaterialName, profile: Profile, x: number, z: number, segs: number): void {
  out.turned(material, profile, x, z, segs);
  const [r, y] = profile[profile.length - 1]!;
  const rim = (i: number): Vec3 => {
    const a = (i / segs) * pi * 2;
    return [x + r * Math.sin(a), y, z + r * Math.cos(a)];
  };
  for (let i = 0; i < segs; i++) out.tri(material, rim(i), rim((i + 1) % segs), [x, y, z]);
}

function casino(out: Builder, full: boolean): void {
  out.box(stone, [-45, 0, -44], [45, 11.5, 13]);
  out.box(trim, [-45.38, 11.4, -44.38], [45.38, 12, 13.38]);
  out.box("granite", [-45.06, 12, -44.06], [45.06, 12.23, 13.06]);
  for (const [x, z, width, h, bays] of [[-29, 27, 38, 17.5, 9], [30.5, 20, 31, 15.7, 7]] as const) {
    const l = x - width / 2, r = x + width / 2;
    const pitch = width / bays;
    out.box(stone, [l, 0, 5], [r, h, z]);
    out.box(trim, [l - 0.52, h - 0.26, 4.5], [r + 0.52, h + 0.44, z + 0.52]);
    out.box(bronze, [l + 0.3, h + 0.43, 5.3], [r - 0.3, h + 0.6, z - 0.3]);
    if (!full) {
      out.quad(glass, [l, 1, z + 0.01], [r, 1, z + 0.01], [r, 7, z + 0.01], [l, 7, z + 0.01]);
      continue;
    }
    for (const y of [0.5, 7.6, 8.17, h - 2.23, h - 0.75]) {
      out.box(trim, [l - 0.31, y, 4.73], [r + 0.31, y + 0.32, z + 0.31]);
    }
    for (let i = 0; i < bays; i++) {
      const cx = l + (i + 0.5) * pitch;
      const window = (baseY: number, spring: number, radius: number) => {
        out.pane(glass, [cx - radius, baseY, z + 0.04], [radius * 2, 0, 0], [0, spring - baseY, 0]);
        const at = (k: number): Vec3 => [cx + radius * Math.cos(k * pi / 10), spring + radius * Math.sin(k * pi / 10), z + 0.04];
        for (let j = 0; j < 10; j++) {
          out.tri(glass, [cx, spring, z + 0.04], at(j), at(j + 1));
          out.rib(trim, at(j), at(j + 1), 0.21, 0.21, [0, 0, 1]);
        }
        for (const t of [-1, -0.33, 0.33, 1]) {
          const px = cx + radius * t;
          out.rib(Math.abs(t) === 1 ? trim : bronze, [px, baseY, z + 0.05], [px, spring, z + 0.05], Math.abs(t) === 1 ? 0.21 : 0.087, 0.19, [0, 0, 1]);
        }
        out.rib(bronze, at(10), at(0), 0.13, 0.23, [0, 0, 1]);
      };
      window(0.24, 5.12, 1.58);
      window(8.67, h - 3.78, 0.86);
      const px = cx - pitch * 0.5;
      out.block(stone, [px - 0.31, 0, z - 0.12], [0.62, 0, 0], [0, h - 0.7, 0], [0, 0, 0.58]);
      for (const y of [0.35, 7.25, 8.5, h - 2.64, h - 1.1]) {
        out.block(trim, [px - 0.51, y, z - 0.1], [1.02, 0, 0], [0, 0.42, 0], [0, 0, 0.77]);
      }
      for (let j = 0; j < 5; j++) {
        const u = px + pitch * j / 5;
        out.block(stone, [u, h + 0.4, z - 0.4], [0.32, 0, 0], [0, 1.04, 0], [0, 0, 0.4]);
      }
    }
    out.box(trim, [l, h + 1.4, z - 0.52], [r, h + 1.65, z + 0.12]);
    for (const k of signs) {
      const cx = x + k * (width / 2 - 3.4);
      out.box(stone, [cx - 3.3, h, z - 7], [cx + 3.3, h + 2.55, z + 0.1]);
      out.box(trim, [cx - 3.53, h + 2.49, z - 7.23], [cx + 3.53, h + 2.92, z + 0.33]);
      if (x < 0) {
        out.prism(bronze, [[cx - 2.1, z - 5.4], [cx - 2.1, z - 1.6], [cx + 2.1, z - 1.6], [cx + 2.1, z - 5.4]], h + 2.9, h + 7.2, { flare: 1.54 });
        cappedTurn(out, trim, [[0.69, h + 7.2], [0.56, h + 7.8], [0.18, h + 8.45]], cx, z - 3.5, 8);
      }
    }
  }
  // The rounded entrance on the south side of the street leg.
  const segs = full ? 32 : 10;
  out.turned(stone, [[8.48, 0], [8.48, 14.6], [8.97, 14.84], [8.97, 15.5], [7.96, 15.88], [7.96, 17.4]], 30, 17, segs);
  out.turned(trim, [[8.04, 17.35], [8.38, 17.78], [8.38, 18.08], [7.82, 18.17]], 30, 17, segs);
  const cap: Profile = [[7.83, 18.16], [7.47, 19.46], [6.54, 20.54], [4.89, 21.63], [2.21, 22.54], [1.25, 22.66]];
  out.turned(stone, cap, 30, 17, segs);
  cappedTurn(out, copper, [[1.4, 22.62], [1.4, 23.32], [0.82, 23.62], [0.22, 24.54]], 30, 17, segs);
  if (!full) return;
  for (let j = 0; j < 16; j++) {
    const a = 2 * pi * j / 16;
    const point = (r: number, y: number): Vec3 => [30 + r * Math.sin(a), y, 17 + r * Math.cos(a)];
    for (let i = 1; i < cap.length; i++) out.stick("ironHigh", point(...cap[i - 1]!), point(...cap[i]!), 0.11);
    if (Math.cos(a) > 0.35) {
      out.tube(trim, point(8.54, 0.48), point(8.54, 14.64), 0.67);
      for (const y of [0.2, 5.7, 13.95]) out.tube(stone, point(8.54, y), point(8.54, y + 0.56), 1.03);
      const angle = a + pi / 16;
      const dx = Math.cos(angle), dz = -Math.sin(angle);
      const start: Vec3 = [30 - 8.48 * dz - dx, 0.46, 17 + 8.48 * dx - dz];
      out.pane(glass, start, [2 * dx, 0, 2 * dz], [0, 12.97, 0]);
    }
  }
  out.box(copper, [-35, 3.2, 27], [-11, 3.57, 31.1]);
  out.box(red, [-35, 3.52, 27], [-11, 4.08, 31.12]);
  for (let x = -35; x <= -11; x += 3) out.tube(copper, [x, 0, 30.95], [x, 3.24, 30.95], 0.19);
}

function balloon(out: Builder, full: boolean): void {
  const x = 115, z = 32;
  const segs = full ? 48 : 12;
  const profile: Profile = [[3.82, 23.86], [3.98, 25.36], [6.53, 26.82], [9.15, 29.28],
    [10.62, 31.58], [11.32, 33.72], [11.44, 35.73], [11.16, 38.31],
    [10.21, 40.75], [8.47, 42.97], [5.92, 44.68], [2.7, 45.68], [0.21, 45.94]];
  cappedTurn(out, stone, [[3.44, 0], [3.1, 1.2], [3.1, 12], [4.2, 13], [4.67, 13.7]], x, z, segs);
  out.box(bronze, [x - 6, 13.5, z - 4], [x + 6, 24.05, z + 4]);
  out.box(glass, [x - 5.72, 13.83, z - 4.06], [x + 5.72, 23.72, z + 4.06]);
  const shade = (_: number, j: number) => j % 4 < 2 ? 1 : 0.87;
  out.turned(blue, profile.slice(0, 5), x, z, segs, shade);
  out.turned(red, profile.slice(4, 6), x, z, segs);
  out.turned(blue, profile.slice(5, 10), x, z, segs, shade);
  out.turned("gilt", profile.slice(9), x, z, segs);
  const at = (j: number, r: number, y: number): Vec3 => [x + r * Math.sin(j * pi / 12), y, z + r * Math.cos(j * pi / 12)];
  const crown = profile[profile.length - 1]!;
  for (let j = 0; j < segs; j++) {
    out.tri("gilt", at(24 * j / segs, ...crown), at(24 * (j + 1) / segs, ...crown), [x, 46, z]);
  }
  if (!full) return;
  for (let j = 0; j < 24; j++) {
    for (let i = 1; i < profile.length; i++) {
      out.stick("gilt", at(j, ...profile[i - 1]!), at(j, ...profile[i]!), 0.11);
    }
    for (const i of [1, 4, 5, 8, 9, 10]) {
      const [r, y] = profile[i]!;
      for (const t of [j, j + 0.5]) out.stick("gilt", at(t, r + 0.04, y), at(t + 0.5, r + 0.04, y), 0.14);
    }
    out.stick("gilt", at(j, 10.71, 31.58), at(j + 1, 11.41, 33.72), 0.09);
    out.stick("gilt", at(j + 1, 10.71, 31.58), at(j, 11.41, 33.72), 0.09);
    if (j % 3 === 0) {
      const centre = at(j, 11.5, 36.98);
      const rim = (i: number): Vec3 => {
        const t = pi * i / 10;
        const y = 36.98 + 2.67 * Math.sin(t);
        const row = y < 35.73 ? 5 : y < 38.31 ? 6 : 7;
        const [r, low] = profile[row]!, [s, high] = profile[row + 1]!;
        return at(j + 0.76 * Math.cos(t), r + (s - r) * (y - low) / (high - low) + 0.04, y);
      };
      for (let i = 0; i < 20; i++) {
        out.tri("gilt", centre, rim(i), rim(i + 1), i % 2 ? 0.85 : 1);
        out.stick("gilt", rim(i), rim(i + 1), 0.13);
      }
      for (let i = 0; i < 12; i++) {
        const swag = (k: number) => {
          const drop = 1.29 * Math.sin(pi * k / 12);
          return at(j + k / 4, 10.43 - 0.65 * drop, 31.11 - drop);
        };
        out.stick(red, swag(i), swag(i + 1), 0.27);
      }
    }
  }
  for (const k of signs) {
    for (const y of [13.67, 23.88]) out.tube("gilt", [x - 6, y, z + k * 4.06], [x + 6, y, z + k * 4.06], 0.34);
    for (const u of signs) out.tube("gilt", [x + u * 5.88, 13.5, z + k * 4.06], [x + u * 5.88, 24.05, z + k * 4.06], 0.35);
  }
}

function build(detail: Detail): Mesh {
  const full = detail === "full";
  const out = new Builder();
  casino(out, full);
  for (const p of faces) {
    out.block("granite", p(21, 0, 21), p(9, 0, 0), [0, 1.16, 0], p(0, 0, 9));
    legs(out, full, p, base);
    legs(out, full, p, waist);
    arch(out, full, p);
    upper(out, full, p);
  }
  lift(out, full);
  galleries(out, full);
  summit(out, full);
  balloon(out, full);
  return out.done();
}

export const parisLasVegasEiffelTower: Landmark = {
  id: "paris-las-vegas-eiffel-tower",
  name: { en: "Eiffel Tower, Paris Las Vegas", ja: "パリス・ラスベガスのエッフェル塔" },
  place: { en: "Paradise, Nevada, United States", ja: "アメリカ・ネバダ州パラダイス" },
  year: 1999,
  height,
  heights: { architectural: height, floor: deck },
  heightSource: {
    en: "English Wikipedia gives 540 ft for the tower and 460 ft for the observation deck.",
    ja: "ウィキペディア英語版では、塔の高さは540フィート、展望台の高さは460フィートです。",
  },
  at: { lon: -115.1722, lat: 36.1125 },
  turn: 270,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Isaac868 (CC BY-SA 4.0), Jürgen Matern (CC BY-SA 3.0), Antoine Taveneaux (CC BY-SA 3.0), Serge Melki from Indianapolis, USA (CC BY 2.0), APK (CC BY-SA 4.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのIsaac868（CC BY-SA 4.0）、Jürgen Matern（CC BY-SA 3.0）、Antoine Taveneaux（CC BY-SA 3.0）、Serge Melki from Indianapolis, USA（CC BY 2.0）、APK（CC BY-SA 4.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "The Las Vegas photographs guided the placement of the legs through the casino roof and the shapes of the arches, glass restaurant, steel lattice, lookout and balloon.",
      ja: "ラスベガスの写真を見て、カジノの屋根から伸びる脚、アーチ、ガラス張りのレストラン、鉄骨の組み方、展望台、気球の形をなぞりました。",
    },
  },
  tags: ["tower", "lattice", "las-vegas", "replica"],
  status: "real",
  setting: { surroundings: "city", light: "lattice", lamp: "#ff983e" },
  build,
};
