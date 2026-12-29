// What surfaces reflect and are lit by: a sky with soft cloud over a hazy city. Made in code, so nothing is fetched, and made once.
import { DataTexture, DataUtils, EquirectangularReflectionMapping, HalfFloatType, LinearFilter, LinearSRGBColorSpace, RGBAFormat } from "three";
import { hash } from "./vec.ts";

/** How far round, as a turn about the upright, the bright side of the sky stands. */
export const SUN_AZIMUTH = 0;

type Colour = [number, number, number];
const mix = (a: Colour, b: Colour, t: number): Colour => {
  const k = Math.min(1, Math.max(0, t));
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
};
const smooth = (from: number, to: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
/** Smooth noise on a lattice that joins up after `wrap` cells across. */
function noise(x: number, y: number, wrap: number): number {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [smooth(0, 1, x - i), smooth(0, 1, y - j)];
  const at = (a: number, b: number): number => hash(7, ((a % wrap) + wrap) % wrap, b);
  return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
}

let made: DataTexture | undefined;

/**
 * The sky and city that surfaces reflect, as light: set it as a scene's `environment`. It is made the first time it is asked for and handed back after that.
 *
 * @returns An equirectangular texture of radiance.
 * @example
 * ```ts
 * import { surroundings } from "@johnmorrisdotca/tatemono-towers/three";
 *
 * console.log(surroundings().image.width);
 * ```
 */
export function surroundings(): DataTexture {
  if (made) return made;
  const [width, height] = [512, 256];
  const data = new Uint16Array(width * height * 4);
  const haze: Colour = [0.62, 0.68, 0.78];
  for (let row = 0; row < height; row++) {
    // the first row of the data is the bottom of the sphere; the angle above the level, in degrees
    const up = ((row + 0.5) / height) * 180 - 90;
    for (let col = 0; col < width; col++) {
      const round = (col + 0.5) / width;
      let colour = mix(haze, mix([0.34, 0.54, 0.95], [0.09, 0.2, 0.55], smooth(30, 80, up)), smooth(-2, 34, up));
      const cloud = smooth(0.5, 0.9, 0.62 * noise(round * 12, up / 7, 12) + 0.38 * noise(round * 48, up / 2.6, 48)) * smooth(2, 12, up) * (1 - smooth(45, 70, up));
      colour = mix(colour, [1.05, 1.06, 1.08], cloud * 0.85);
      // the side of the sky the sun is in is the bright one, and the side across from it the deep one
      const turn = ((((round - 0.25 - SUN_AZIMUTH / (Math.PI * 2)) % 1) + 1.5) % 1) * 360 - 180;
      const side = 1 + 0.45 * Math.cos((turn * Math.PI) / 180);
      colour = [colour[0] * side, colour[1] * side, colour[2] * side];
      const away = Math.hypot(turn, up - 41);
      const glow = Math.exp(-away / 16) * 4 + Math.exp(-away / 4) * 9;
      colour = [colour[0] + glow, colour[1] + glow * 0.92, colour[2] + glow * 0.75];
      // the far city, two rows of roofs, each paler than the one before it
      const glare = Math.exp(-((turn / 10) ** 2)) * Math.exp(-(((up - 8) / 24) ** 2)) * 9;
      for (const [cells, top, veil, lot] of [
        [150, 7, 0.55, 11],
        [70, 4, 0.3, 23],
      ] as const) {
        const cell = Math.floor(round * cells);
        const roof = top * hash(lot, cell, 1) ** 3 + (hash(lot, cell, 2) > 0.95 ? top : 0.4);
        const tone = 0.26 + 0.3 * hash(lot, cell, 3) ** 1.5;
        const wall: Colour = mix([tone, tone * 1.02, tone * 1.07], haze, veil);
        const floors = 1 - 0.07 * (Math.floor((up + 90) * 2.2) % 2);
        colour = mix(colour, [wall[0] * floors, wall[1] * floors, wall[2] * floors], 1 - smooth(roof - 0.5, roof + 0.5, up));
      }
      // nearer, below the level: blocks and streets, darker the further down
      if (up < 1) {
        const block = hash(31, Math.floor(round * 90), Math.floor(up / 4));
        const near: Colour = mix([0.07 + block * 0.2, 0.072 + block * 0.19, 0.075 + block * 0.18], [0.14, 0.13, 0.11], smooth(-25, -60, -up > 0 ? up : -90));
        colour = mix(colour, near, smooth(0, 14, -up));
      }
      colour = [colour[0] + glare, colour[1] + glare * 0.96, colour[2] + glare * 0.9];
      // and the low sky is brighter one way than the next: what stripes a round steel face upright, as a real place does
      const stripe = (noise(round * 22, 0.5, 22) - 0.5) * 1.8 + (noise(round * 61, 3.5, 61) - 0.5) * 0.5;
      const low = 1 + stripe * smooth(-10, 0, up) * (1 - smooth(22, 42, up));
      colour = [colour[0] * low, colour[1] * low, colour[2] * low];
      data.set([colour[0], colour[1], colour[2], 1].map((v) => DataUtils.toHalfFloat(v)), (row * width + col) * 4);
    }
  }
  made = new DataTexture(data, width, height, RGBAFormat, HalfFloatType);
  made.mapping = EquirectangularReflectionMapping;
  made.colorSpace = LinearSRGBColorSpace;
  made.magFilter = made.minFilter = LinearFilter;
  made.needsUpdate = true;
  return made;
}
