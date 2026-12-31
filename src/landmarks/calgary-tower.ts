import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

const tau = 2 * Math.PI;
const bay = tau / 48;
const height = 190.8;
type Profile = readonly (readonly [number, number])[];

function point(a: number, r: number, y: number, across = 0): Vec3 {
  return [r * Math.sin(a) + across * Math.cos(a), y, r * Math.cos(a) - across * Math.sin(a)];
}

function shaft(out: Builder, full: boolean, sides: number): void {
  const radius = (y: number): number => 6.25 - 1.12 * (y / 135.1);
  const podium: Profile = full
    ? [[8.3, 0], [8.3, 0.28], [8.1, 0.36], [8.1, 1.86], [8.24, 1.86], [8.24, 2.06], [8.1, 2.16], [radius(2.16), 2.16]]
    : [[8.3, 0], [8.3, 2.16], [radius(2.16), 2.16]];
  out.turned("cgyConcrete", podium, 0, 0, sides);
  for (let i = 0; i < sides; i++) {
    out.tri("cgyConcrete", [0, 0, 0], point((i + 1) * tau / sides, 8.3, 0), point(i * tau / sides, 8.3, 0), 0.65);
  }
  if (!full) {
    out.turned("cgyConcrete", [[radius(2.16), 2.16], [5.13, 135.1]], 0, 0, sides);
    return;
  }

  // The faint horizontal lifts cross the long marks of the concrete forms.
  for (let i = 0; i < 55; i++) {
    const y = 2.16 + (132.94 * i) / 55;
    const top = 2.16 + (132.94 * (i + 1)) / 55;
    const rows = [y, top - 0.042, top];
    out.skin("cgyConcrete", rows.map(h => Array.from({ length: sides }, (_, j) => point(j * tau / sides, radius(h), h))), {
      shade: (row, col) => {
        const form = Math.floor(col / 2);
        const tint = 0.93 + 0.033 * Math.cos(form * 4.7) + 0.015 * Math.sin(i * 2.73)
          + 0.021 * Math.cos(col * 3.1 + i * 0.62);
        const reach = 5.8 - 2.4 * Math.sin(col * tau / sides);
        const shadow = Math.max(0, 1 - (135.1 - rows[row]!) / reach);
        return (row === 2 ? tint * 0.84 : tint) * (1 - 0.62 * shadow * shadow);
      },
    });
  }
  for (let i = 0; i < 48; i++) {
    const a = i * bay;
    const rise = point(a, 5.13 - radius(2.16), 132.94);
    out.pane("cgyJoint", point(a, radius(2.16) + 0.006, 2.16, -0.018), point(a, 0, 0, 0.036), rise, 0.9);
    out.pane("cgyConcrete", point(a, radius(2.16) + 0.006, 2.16, 0.018), point(a, 0, 0, 0.028), rise);
  }
  const strip = 1.42;
  out.block("cgyConcrete", point(strip, radius(2) - 0.16, 2, -0.73), point(strip, 0, 0, 1.46),
    point(strip, 5.13 - radius(2), 133.1), point(strip, 0.3, 0), 0.96);
  for (const [y, offset] of [[38.4, -0.49], [79.6, 0.2]] as const) {
    for (let i = 0; i < 4; i++) {
      const a = offset + (i * tau) / 4;
      const r = radius(y);
      out.block("cgyReveal", point(a, r - 0.06, y, -0.59), point(a, 0, 0, 1.18),
        point(a, -0.021, 2.54), point(a, 0.09, 0), 0.62);
      out.pane("cgyReveal", point(a, r + 0.034, y + 0.1, -0.49), point(a, 0, 0, 0.98), point(a, -0.02, 2.34));
      out.stick("cgyConcrete", point(a, r + 0.036, y, -0.63), point(a, r + 0.036, y, 0.63), 0.14, 0.085);
      for (let k = 1; k < 16; k++) {
        const h = y + k * 0.15;
        out.stick("cgyReveal", point(a, radius(h) + 0.05, h, -0.49), point(a, radius(h) + 0.05, h, 0.49), 0.058, 0.035);
      }
    }
  }
}

function underside(out: Builder, full: boolean, sides: number): void {
  const flare: Profile = full
    ? [[7.18, 135.1], [7.24, 135.32], [7.35, 135.7], [7.51, 136.12], [7.73, 136.58],
      [8, 137.04], [8.33, 137.5], [8.72, 137.96], [9.16, 138.37], [9.66, 138.76],
      [10.21, 139.12], [10.78, 139.43], [11.37, 139.69], [11.92, 139.88], [12.38, 140]]
    : [[7.18, 135.1], [8.72, 137.96], [12.38, 140]];
  out.turned("cgySoffit", [[5.13, 135.1], [7.18, 135.1]], 0, 0, sides, () => 0.71);
  out.skin("cgyEnamel", flare.map(([r, y]) => Array.from({ length: sides }, (_, i) => point((tau * i) / sides, r, y))),
    { shade: (row, i) => 0.87 + 0.11 * Math.sin((Math.PI * row) / (flare.length - 1))
      + (full ? 0.02 * Math.cos(Math.floor(i / 2) * 2.41) : 0) });
  if (!full) return;

  // The seams radiate across the flat collar and follow the bell out to the red skirt.
  for (let i = 0; i < 48; i++) {
    const a = i * bay;
    let start = point(a, 5.12, 135.08);
    for (const [r, y] of flare) {
      const end = point(a, r + 0.014, y - 0.024);
      out.stick("cgyFrame", start, end, 0.052, 0.042, point(a, 0, 0, 1), 0.94);
      start = end;
    }
    out.stick("cgyFrame", point(a, 12.29, 139.18), point(a, 12.43, 140.06), 0.087, 0.104, point(a, 1, 0));
    out.stick("cgyFrame", point(a, 7.09, 134.72), point(a, 7.21, 135.19), 0.07, 0.085, point(a, 1, 0));
    const lamp = a + bay / 2;
    if (i % 2 === 0) {
      out.tube("cgySteel", point(lamp, 7.24, 135.66), point(lamp, 7.43, 135.6), 0.32);
      out.tube("cgyFrame", point(lamp, 7.42, 135.6), point(lamp, 7.47, 135.58), 0.24);
      out.tube("cgyGlass", point(lamp, 7.46, 135.58), point(lamp, 7.48, 135.57), 0.16);
    }
  }
}

function drum(out: Builder, full: boolean, sides: number): void {
  const bands = [
    ["cgyRed", 12.38, 140, 13.34, 146.15],
    ["cgyGlass", 13.34, 146.15, 13.72, 148.45],
    ["cgyRed", 13.72, 148.45, 14.12, 150.78],
    ["cgyGlass", 14.12, 150.78, 14.41, 152.35],
  ] as const;
  for (const [material, r, y, topR, top] of bands) {
    const glass = material === "cgyGlass";
    if (!full) {
      out.turned(material, [[r, y], [topR, top]], 0, 0, sides);
      continue;
    }
    for (let i = 0; i < 48; i++) {
      const a = i * bay;
      const b = a + bay;
      out.stick(glass ? "cgyFrame" : "cgyFold", point(a, r + 0.045, y), point(a, topR + 0.045, top),
        glass ? 0.078 : 0.104, glass ? 0.14 : 0.22, point(a, 1, 0));
      if (glass) {
        const tint = 0.85 + 0.13 * Math.cos(i * 4.63 + y);
        const sky = Math.cos(3 * a - 0.8) < -0.63 || i % 13 === 11;
        out.skin(sky ? "cgySmoke" : material, [0, 0.72, 1].map(t => {
          const d = r + t * (topR - r);
          const h = y + t * (top - y);
          return [point(a, d, h), point(b, d, h)];
        }), { closed: false, shade: (row, col) => tint * (row === 2 ? 0.57 : 1 - row * 0.1 - col * 0.08) });
        out.rib("cgyBronze", point(a, r + 0.11, y), point(a, topR + 0.11, top), 0.042, 0.018, point(a, 1, 0));
      } else {
        // Four folded sheets fill the space between each pair of window posts.
        for (let k = 0; k < 4; k++) {
          const seam = a + k * bay / 4;
          const folds: Profile = [[0, 0.044], [0.1, 0.012], [0.87, 0.012], [0.96, 0.044], [1, 0.044]];
          for (let j = 0; j < 4; j++) {
            const [u, d] = folds[j]!;
            const [v, e] = folds[j + 1]!;
            const left = seam + u * bay / 4;
            const right = seam + v * bay / 4;
            out.quad(j === 0 ? material : "cgyCrimson", point(left, r + d, y), point(right, r + e, y),
              point(right, topR + e, top), point(left, topR + d, top),
              j === 0 ? 0.89 : 0.95 + 0.035 * Math.sin(i * 2.8) + 0.015 * Math.cos(k * 2));
          }
        }
      }
    }
  }
  if (!full) return;
  for (const [r, y] of [[12.38, 140], [13.34, 146.15], [13.72, 148.45], [14.12, 150.78], [14.41, 152.35]] as const) {
    out.turned(y === 140 ? "cgyRed" : "cgyFrame", [[r - 0.04, y - 0.05], [r + 0.14, y - 0.05],
      [r + 0.14, y + 0.043], [r - 0.02, y + 0.065]], 0, 0, sides);
  }
  out.turned("cgySilver", [[13.46, 146.14], [13.5, 146.15], [13.5, 146.21], [13.33, 146.22]], 0, 0, sides, () => 0.78);
  for (const i of [-4, -3, 4, 10, 18, 26, 34, 40]) {
    const a = (i + 0.5) * bay;
    out.block("cgyFold", point(a, 12.64, 141.84, -0.65), point(a, 0, 0, 1.3),
      point(a, 0.36, 2.3), point(a, 0.15, 0), 0.6);
    for (let k = 0; k < 18; k++) {
      const r = 12.81 + k * 0.02;
      const y = 141.91 + k * 0.127;
      out.stick("cgyRed", point(a, r, y, -0.62), point(a, r, y, 0.62), 0.11, 0.065, [0, 1, 0], 0.84);
    }
    for (const x of [-0.65, 0, 0.65]) {
      out.stick("cgyRed", point(a, 12.83, 141.84, x), point(a, 13.19, 144.14, x), 0.048, 0.105, point(a, 1, 0));
    }
  }
}

// The projecting glass floor has four panes across its face and glazed returns.
function lookout(out: Builder): void {
  const a = 2.22;
  const p = (x: number, y: number, r: number): Vec3 => point(a, r, y, x);
  for (let i = 0; i < 4; i++) {
    const x = (i - 2) * 1.92;
    out.block("cgyBay", p(x, 149.72, 15.89), point(a, 0, 0, 1.92), [0, 2.73, 0], point(a, 0.09, 0), 1 - i * 0.05);
    out.block("cgyFloor", p(x, 149.62, 13.35), point(a, 0, 0, 1.92), [0, 0.12, 0], point(a, 2.63, 0), 0.97 - 0.04 * i);
    out.stick("cgyFrame", p(x, 149.59, 14.74), p(x + 1.92, 149.59, 14.74), 0.09, 0.12);
    out.stick("cgySteel", p(x, 149.61, 15.99), p(x + 1.92, 149.61, 15.99), 0.22, 0.16);
  }
  for (let i = -2; i <= 2; i++) {
    const x = i * 1.92;
    out.stick("cgySilver", p(x, 149.57, 16), p(x, 152.55, 16), 0.12, 0.15, point(a, 1, 0));
    out.stick("cgyFrame", p(x, 149.61, 13.33), p(x, 149.61, 16.06), 0.14, 0.17);
  }
  for (const x of [-3.84, 3.84]) {
    out.block("cgyBay", p(x - 0.04, 149.72, 13.35), point(a, 0, 0, 0.08), [0, 2.73, 0], point(a, 2.6, 0));
    out.stick("cgySilver", p(x, 149.6, 13.53), p(x, 152.4, 13.98), 0.18, 0.21);
    out.stick("cgySilver", p(x, 149.57, 13.42), p(x, 149.57, 16.07), 0.2, 0.17);
    out.stick("cgySteel", p(x, 149.55, 14.91), p(x, 152.52, 14.91), 0.09, 0.12);
  }
  for (const y of [149.65, 151, 152.45]) {
    const w = y === 151 ? 0.085 : 0.17;
    out.stick(y === 151 ? "cgySteel" : "cgySilver", p(-3.91, y, 16), p(3.91, y, 16), w, w);
    for (const x of [-3.84, 3.84]) out.stick("cgySilver", p(x, y, 13.35), p(x, y, 16), w, w);
  }
}

function cradle(out: Builder): void {
  const a = -1.5 * bay;
  const p = (x: number, y: number, r: number): Vec3 => point(a, r, y, x);
  for (const x of [-0.93, 0.93]) {
    out.stick("cgySteel", p(x, 139.16, 12.69), p(x, 152.55, 14.9), 0.115, 0.15, point(a, 1, 0));
    out.tube("cgySilver", p(x, 142.55, 13.52), p(x, 152.54, 15.1), 0.039);
    out.tube("cgyFrame", p(x + 0.12, 142.55, 13.52), p(x + 0.12, 152.54, 15.1), 0.032);
    for (const y of [142.1, 143.18]) {
      out.tube("cgySteel", p(x - 0.22, y, 13.4), p(x + 0.22, y, 13.4), 0.33);
      out.stick("cgyFrame", p(x, y, 13.4), p(x, y - 0.14, 14.32), 0.12);
    }
    for (const y of [139.98, 143.65, 146.15, 148.45, 150.78, 152.32]) {
      const r = 12.69 + (y - 139.16) * 0.165;
      out.stick("cgyFrame", p(x, y, r - 0.68), p(x, y, r + 0.08), 0.105);
    }
    out.block("cgyFrame", p(x - 0.21, 141.96, 13.08), point(a, 0, 0, 0.42), [0, 1.07, 0], point(a, 1.13, 0));
    out.tube("cgySteel", p(x, 142.48, 14.14), p(x, 142.48, 14.54), 0.53);
    out.tube("cgyFrame", p(x, 142.48, 14.52), p(x, 142.48, 14.69), 0.46);
    out.tube("cgySteel", p(x, 142.48, 14.68), p(x, 142.48, 14.76), 0.19);
    out.stick("cgySteel", p(x, 142.32, 14.64), p(x, 142.64, 14.64), 0.16);
    out.stick("cgySteel", p(x, 141.8, 14.3), p(x, 141.16, 12.57), 0.092);
  }
  for (const y of [139.2, 144.5, 145.86, 148.37]) {
    const r = 12.69 + (y - 139.16) * 0.165;
    out.stick("cgySteel", p(-0.93, y, r), p(0.93, y, r), 0.085, 0.08);
  }
  out.block("cgySteel", p(-2.25, 141.76, 13.02), point(a, 0, 0, 4.5), [0, 0.2, 0], point(a, 1.39, 0));
  for (const y of [142.02, 142.53, 143.02]) {
    out.stick("cgySilver", p(-2.25, y, 14.4), p(2.25, y, 14.4), 0.07);
    for (const x of [-2.22, 2.22]) out.stick("cgySilver", p(x, y, 13.04), p(x, y, 14.4), 0.074);
  }
  for (let i = -4; i <= 4; i++) {
    const x = i * 0.555;
    out.stick("cgySilver", p(x, 141.94, 14.4), p(x, 143.05, 14.4), 0.06);
    if (Math.abs(i) === 4) out.stick("cgySilver", p(x, 141.94, 13.04), p(x, 143.05, 13.04), 0.07);
  }
  for (const x of [-2.21, -0.62, 1.36]) {
    const w = x === -0.62 ? 1.24 : 0.85;
    out.block("cgySteel", p(x, 141.95, 14.34), point(a, 0, 0, w), [0, 0.72, 0], point(a, 0.11, 0));
    for (let i = 1; i < 8; i++) out.stick("cgySilver", p(x, 141.94 + i * 0.09, 14.46), p(x + w, 141.94 + i * 0.09, 14.46), 0.046);
    for (let i = 1; i < 5; i++) out.stick("cgySilver", p(x + w * i / 5, 141.95, 14.46), p(x + w * i / 5, 142.67, 14.46), 0.026);
  }
}

function gallery(out: Builder, full: boolean, sides: number): void {
  if (!full) {
    out.turned("cgyBrown", [[14.41, 152.35], [16.14, 152.48], [16.5, 153.54], [12.87, 153.54]], 0, 0, sides);
    return;
  }
  out.turned("cgyFrame", [[14.41, 152.35], [14.82, 152.36], [14.9, 152.5], [16.06, 152.5]], 0, 0, sides, () => 0.71);
  out.turned("cgyBronze", [[16.06, 152.5], [16.14, 152.53], [16.5, 153.43], [16.5, 153.62], [16.29, 153.62],
    [16.29, 153.54], [12.87, 153.54]], 0, 0, sides, (row, i) => row === 5 ? 0.72 : 0.96 + 0.04 * Math.cos(i * 2.4));
  for (let i = 0; i < 48; i++) {
    const a = i * bay;
    out.stick("cgyFrame", point(a, 16.35, 153.54), point(a, 16.44, 154.48), 0.054, 0.059, point(a, 1, 0));
    out.stick("cgyFrame", point(a, 16.12, 153.52), point(a, 16.39, 153.98), 0.044);
    out.stick("cgyBrown", point(a, 16.14, 152.53), point(a, 16.5, 153.43), 0.026, 0.034, point(a, 1, 0), 0.66);
    if (i % 6 === 0) {
      out.stick("cgySilver", point(a, 16.25, 153.54), point(a, 16.25, 154.3), 0.17);
      out.tube("cgyWhite", point(a, 16.25, 154.28), point(a, 16.25, 154.69), 0.24);
      out.tube("cgySilver", point(a, 16.25, 154.68), point(a, 16.25, 154.78), 0.13);
    }
    for (const [r, y] of [[16.39, 153.98], [16.42, 154.22], [16.44, 154.46]] as const) {
      for (const angle of [a, a + bay / 2]) {
        out.tube("cgyFrame", point(angle, r, y), point(angle + bay / 2, r, y), y === 154.46 ? 0.055 : 0.032);
      }
    }
  }
  lookout(out);
  cradle(out);
}

function roof(out: Builder, full: boolean, sides: number): void {
  const steps = full ? 24 : 3;
  const start = 0.32;
  const shell = (a: number, t: number, lift = 0): Vec3 =>
    point(a, 5.07 + (7.8 / Math.cos(start) + lift) * Math.cos(t),
      153.54 + 5.36 * (Math.sin(t) - Math.sin(start)) / (1 - Math.sin(start)) + lift * Math.sin(t));
  out.skin("cgyWhite", Array.from({ length: steps + 1 }, (_, j) =>
    Array.from({ length: sides }, (_, i) => shell((i * tau) / sides, start + (Math.PI / 2 - start) * j / steps))),
    { shade: (_, i) => full ? 0.98 + 0.02 * Math.cos(i * Math.PI) : 1 });
  if (!full) return;

  // The oval roof lights and their raised metal surrounds lie on the curve of the dome.
  for (let i = 0; i < 16; i++) {
    const a = i * tau / 16 + 0.045;
    const oval = (j: number, size: number, lift: number): Vec3 => {
      const b = (j * tau) / 32;
      return shell(a + 0.116 * size * Math.cos(b), 0.965 + 0.16 * size * Math.sin(b), lift);
    };
    for (let j = 0; j < 32; j++) {
      const k = j + 1;
      out.quad("cgySteel", oval(j, 1, -0.03), oval(k, 1, -0.03), oval(k, 1, 0.11), oval(j, 1, 0.11));
      out.quad("cgySilver", oval(j, 1, 0.11), oval(k, 1, 0.11), oval(k, 0.92, 0.11), oval(j, 0.92, 0.11));
      out.quad("cgyFrame", oval(j, 0.92, 0.11), oval(k, 0.92, 0.11), oval(k, 0.87, 0.066), oval(j, 0.87, 0.066));
      out.quad("cgyBay", oval(j, 0.87, 0.066), oval(k, 0.87, 0.066), oval(k, 0.44, 0.083), oval(j, 0.44, 0.083), 0.83);
      out.tri("cgyBay", oval(j, 0.44, 0.083), oval(k, 0.44, 0.083), shell(a, 0.965, 0.09), 0.83);
    }
  }

  // A short arc of upright windows breaks through the front left of the roof.
  for (let i = 0; i < 10; i++) {
    const a = -1.45 + i * bay;
    const b = a + bay;
    out.quad("cgyBay", point(a, 13.4, 153.54), point(b, 13.4, 153.54), point(b, 13.4, 155.82), point(a, 13.4, 155.82), 0.8 + 0.19 * Math.sin(i * 2));
    out.quad("cgyWhite", point(a, 13.55, 155.95), point(b, 13.55, 155.95), point(b, 11.24, 156.12), point(a, 11.24, 156.12));
    for (const y of [153.68, 155.82]) {
      out.stick("cgyWhite", point(a, 13.4, y), point(b, 13.4, y), 0.33, 0.28);
    }
    out.stick("cgyWhite", point(a, 13.4, 153.54), point(a, 13.4, 155.95), 0.32, 0.37, point(a, 1, 0));
    if (i === 9) out.stick("cgyWhite", point(b, 13.4, 153.54), point(b, 13.4, 155.95), 0.32, 0.37, point(b, 1, 0));
    if (i === 0) out.quad("cgyWhite", point(a, 11.24, 153.54), point(a, 13.4, 153.54), point(a, 13.4, 155.95), point(a, 11.24, 156.12));
    if (i === 9) out.quad("cgyWhite", point(b, 13.4, 153.54), point(b, 11.24, 153.54), point(b, 11.24, 156.12), point(b, 13.4, 155.95));
  }
}

function torch(out: Builder, full: boolean, sides: number): void {
  out.turned("cgyBrown", [[5.07, 158.9], [5.8, 162.38], [0.82, 162.38]], 0, 0, sides, (row) => row ? 0.72 : 1);
  if (full) {
    for (let i = 0; i < 192; i++) {
      const a = (tau * i) / 192;
      out.rib("cgyBronze", point(a, 5.05, 158.9), point(a, 5.78, 162.38), 0.052, 0.079, point(a, 1, 0));
      if (i % 4 === 0) out.tube("cgySilver", point(a, 5.87, 162.41), point(a, 5.87, 162.51), 0.087);
    }
    out.turned("cgyFrame", [[5.21, 158.9], [5.2, 159.03], [5.08, 159.03]], 0, 0, sides);
    out.turned("cgyBrown", [[5.75, 162.24], [5.94, 162.24], [5.94, 162.42], [5.7, 162.42], [5.7, 162.38]], 0, 0, sides);
    for (let i = 0; i < 12; i++) {
      const a = (tau * i) / 12 - 0.28 + (i === 1 ? 0.54 : i === 2 ? -0.5 : 0);
      const high = i % 2 === 1;
      const y = high ? 160.89 : 159.47;
      const r = 5.07 + (y - 158.9) * 0.21;
      const w = high ? (i === 11 ? 0.34 : 0.57) : 0.31;
      out.block("cgyFrame", point(a, r - 0.04, y, -w), point(a, 0, 0, 2 * w), point(a, 0.2, 0.95), point(a, 0.18, 0), 0.58);
      if (high) {
        out.block("cgyGlass", point(a, r + 0.13, y, -w), point(a, 0, 0, 2 * w), point(a, 0.2, 0.95), point(a, 0.15, 0));
        out.stick("cgySteel", point(a, r + 0.24, y, -w), point(a, r + 0.24, y, w), 0.52, 0.12);
      } else {
        for (let j = 0; j < 8; j++) {
          const h = y + 0.06 + j * 0.116;
          const d = r + 0.16 + (h - y) * 0.21;
          out.stick("cgyBrown", point(a, d, h, -w), point(a, d, h, w), 0.115, 0.06);
        }
      }
      out.stick("cgyBrown", point(a, r + 0.34, y + 0.95, -w), point(a, r + 0.34, y + 0.95, w), 0.44, 0.092);
    }
    for (const a of [0.245, -1.06, 2.4, 3.65]) {
      out.tube("cgySteel", point(a, 5.43, 159.04), point(a, 6.12, 162.38), 0.069);
      out.tube("cgySilver", point(a, 6.12, 162.38), point(a, 6.12, 163.2), 0.048);
      for (const y of [160, 161.55]) {
        const r = 5.07 + (y - 158.9) * 0.21;
        out.stick("cgySteel", point(a, r, y), point(a, r + 0.42, y), 0.14);
        out.tube("cgyWhite", point(a, r + 0.39, y - 0.18), point(a, r + 0.39, y + 0.18), 0.29);
      }
    }
  }

  const round = (material: MaterialName, profile: Profile): void => out.turned(material, profile, 0, 0, full ? 64 : 8);
  round("cgyWhite", [[0.82, 162.38], [0.82, 165.02]]);
  round("cgySilver", full
    ? [[0.82, 165.02], [2.38, 165.55], [2.43, 165.62], [2.43, 166.38], [2.38, 166.5], [2.25, 166.57], [0.42, 166.57]]
    : [[0.82, 165.02], [2.43, 165.6], [2.43, 166.57], [0.42, 166.57]]);
  if (full) {
    round("cgySteel", [[0.81, 162.38], [0.96, 162.38], [0.96, 162.54], [0.81, 162.54]]);
    round("cgySteel", [[2.37, 165.56], [2.46, 165.56], [2.46, 165.66], [2.39, 165.66]]);
    round("cgySilver", [[0.41, 166.57], [0.74, 166.58], [0.74, 166.69], [0.52, 166.73], [0.41, 167.18]]);
    for (const x of [-0.93, 0.93]) {
      out.tube("cgySteel", [x, 162.39, 0], [x, 165.09, 0], 0.056);
      for (let j = 0; j < 7; j++) {
        const y = 162.66 + j * 0.36;
        out.stick("cgySteel", [x * 0.85, y, 0], [x, y, 0], 0.046);
      }
    }
    for (let i = 0; i < 8; i++) {
      const a = i * tau / 8;
      out.stick("cgySteel", point(a, 0.72, 166.68), point(a, 0.4, 167.18), 0.078);
    }
  }
  const mastSides = full ? 32 : 6;
  out.turned("cgySilver", full
    ? [[0.42, 166.57], [0.33, 169.82], [0.28, 169.82], [0.213, 181.52], [0.115, 181.52], [0.1, height]]
    : [[0.42, 166.57], [0.21, 181.52], [0.1, height]], 0, 0, mastSides);
  for (let i = 0; i < mastSides; i++) {
    out.tri("cgySilver", [0, height, 0], point(i * tau / mastSides, 0.1, height), point((i + 1) * tau / mastSides, 0.1, height));
  }
  if (!full) return;
  for (const [r, y] of [[0.44, 168.03], [0.39, 169.72], [0.33, 180.08], [0.36, 181.39]] as const) {
    out.turned("cgySteel", [[r - 0.13, y], [r, y], [r, y + 0.15], [r - 0.13, y + 0.15]], 0, 0, mastSides);
  }
  out.turned("cgyFold", [[0.1, 181.54], [0.29, 181.54], [0.29, 181.69], [0.1, 181.69]], 0, 0, mastSides);
  for (const side of [-1, 1]) {
    const y = side > 0 ? 183.46 : 187.05;
    for (const h of [y, y + 1.45, y + 2.9]) out.tube("cgySteel", [0, h, 0], [0.4 * side, h + 0.14, 0], 0.036);
    out.tube("cgySteel", [0.4 * side, y - 0.32, 0], [0.4 * side, y + 3.39, 0], 0.044);
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  const sides = full ? 96 : 12;
  shaft(out, full, sides);
  underside(out, full, sides);
  drum(out, full, sides);
  gallery(out, full, sides);
  roof(out, full, sides);
  torch(out, full, sides);
  return out.done();
}

export const calgaryTower: Landmark = {
  id: "calgary-tower",
  name: { en: "Calgary Tower", ja: "カルガリータワー" },
  place: { en: "Calgary, Canada", ja: "カナダ・カルガリー" },
  year: 1968,
  status: "real",
  height,
  heights: { architectural: height },
  heightSource: { en: "English Wikipedia: 190.8 m", ja: "ウィキペディア英語版：190.8m" },
  at: { lon: -114.0631, lat: 51.0443 },
  turn: 0,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Tony Hisgett from Birmingham, UK (CC BY 2.0), Oddbodz (CC BY 3.0), User:HordeFTL (Public domain), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのTony Hisgett from Birmingham, UK（CC BY 2.0）、Oddbodz（CC BY 3.0）、User:HordeFTL（パブリックドメイン）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "We followed the curved underside, red walls, two rows of windows and white dome in photos taken from the front and below.",
      ja: "正面と下から撮った写真に合わせて、展望台の下のカーブ、赤い壁、上下に並ぶ窓の列、白いドームを描きました。",
    },
  },
  tags: ["tower", "observation-tower", "calgary", "canada"],
  setting: { surroundings: "city", light: "crown", lamp: "#ffd9c0", from: 141 },
  build,
};
