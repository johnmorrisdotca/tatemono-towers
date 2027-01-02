import type { Builder } from "../mesh.ts";
import type { Vec3 } from "../vec.ts";

const sides = [-1, 1];
const orange = "bridgeOrange";

// The rolled edges of a leg catch sunlight. A narrower panel runs between
// them, with the bolt heads set back from the seam.
export function plates(out: Builder, x: number, z: number, a: number, b: number, length: number, width: number, full: boolean) {
  for (const s of sides) {
    for (const face of [0, 1]) {
      const end = face ? length / 2 : width / 2;
      const broad = face ? width : length;
      const p = (u: number, y: number, inset: number): Vec3 => face
        ? [x + s * (end + inset), y, z - s * u]
        : [x + s * u, y, z + s * (end + inset)];
      const across: Vec3 = face ? [0, 0, -s] : [s, 0, 0];
      const normal: Vec3 = face ? [s, 0, 0] : [0, 0, s];
      const levels = Math.ceil((b - a) / 4.7);
      const step = (b - a) / levels;
      const rails = face ? [-0.31, 0.31] : [-0.36, 0, 0.36];
      for (const u of rails) {
        const at = u * broad;
        if (!full) {
          out.rib(orange, p(at, a, 0), p(at, b, 0), broad * 0.095, 0.36, normal);
          continue;
        }
        for (const t of sides) {
          const side = at + t * broad * 0.055;
          out.stick(orange, p(side, a, 0.043), p(side, b, 0.043), 0.095, 0.09, normal, 0.79);
          for (let i = 0; i < levels; i++) {
            const h = a + step * (i + 0.5);
            out.rib(orange, p(side, h - 0.06, 0.092), p(side, h + 0.06, 0.092), 0.12, 0.052, normal);
          }
        }
      }
      if (!full) continue;
      for (let i = 1; i < levels; i++) {
        const h = a + step * i;
        out.pane(orange, p(-broad / 2, h - 0.058, 0.011),
          [broad * across[0], 0, broad * across[2]], [0, 0.116, 0], 0.74);
      }
    }
  }
}

// Paired bottom chords, struts between them and a diagonal in each bay.
// Both sides of the deck can be seen from the water.
export function soffit(out: Builder, start: number, end: number, low: number, high: number, full: boolean) {
  for (const s of sides) {
    const y = (u: number) => low + (high - low) * u;
    const p = (u: number, z: number): Vec3 => [start + (end - start) * u, y(u), z];
    const a = p(0, 12.9 * s), b = p(1, 12.9 * s);
    const target = p(1, 0);
    if (full) {
      out.stick(orange, a, target, 0.39, 0.44, undefined, 0.76);
      out.stick(orange, b, p(0, 0), 0.39, 0.44, undefined, 0.84);
      for (const z of [3.8, 8.2]) out.stick(orange, p(0, s * z), p(1, s * z), 0.51, 0.77, undefined, 0.81);
    } else {
      out.beam(orange, a, target, 0.42, 0.42, undefined, 0.83);
    }
  }
}

export function anchorage(out: Builder, x: number, high: number, full: boolean) {
  const dir = Math.sign(x);
  const length = 27;
  const at = (u: number, y: number, z: number): Vec3 => [x + dir * u, y, z];
  out.block("concrete", at(0, 0, -18), [dir * length, 0, 0], [0, high, 0], [0, 0, 36], 0.82);
  for (const s of sides) {
    const z = s * 13.7;
    out.block("concrete", at(-4, high - 6, z - 3.4), [dir * 13, 0, 0], [0, 7, 0], [0, 0, 6.8], 0.89);
    out.stick(orange, at(-2, high, z), at(5, high - 2.9, z), 1.35, 1.35, undefined, 0.79);
    if (!full) continue;
    for (let j = 0; j < 5; j++) {
      const y = 2 + j * (high - 4) / 5;
      out.rib("concrete", at(0, y, s * 16), at(length, y, s * 16), 0.2, 0.31, [0, 0, s]);
    }
  }
}
