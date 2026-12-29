// The sky and city that surfaces reflect, as linear radiance: heaped cloud over a hazy skyline. Plain numbers, so a worker can draw it.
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

/** Heaped cloud as a thickness at a bearing (a turn, 0 to 1) and a height above the level (degrees), in billows of every size. */
function heaped(round: number, up: number): number {
  const [x, y] = [round * 18, up / 10];
  const [wx, wy] = [x + 0.4 * noise(x * 2, y * 2, 36), y + 0.4 * noise(x * 2 + 11, y * 2 + 5, 36)];
  let sum = 0;
  let all = 0;
  for (let k = 0, size = 1, weight = 1; k < 6; k++, size *= 2, weight *= 0.55) {
    sum += weight * noise(wx * size + 7 * k, wy * size + 3 * k, 18 * size);
    all += weight;
  }
  return sum / all;
}

/**
 * Draws the surroundings: rows of red, green, blue and one, the first row looking straight down.
 *
 * @param width - Pixels round the whole turn.
 * @param height - Pixels from straight down to straight up.
 * @param clouds - Whether to draw the clouds, which take most of the time.
 * @returns `width * height * 4` linear values.
 */
export function sky(width: number, height: number, clouds: boolean): Float32Array {
  const data = new Float32Array(width * height * 4);
  const haze: Colour = [0.62, 0.68, 0.78];
  for (let row = 0; row < height; row++) {
    // the first row of the data is the bottom of the sphere; the angle above the level, in degrees
    const up = ((row + 0.5) / height) * 180 - 90;
    for (let col = 0; col < width; col++) {
      const round = (col + 0.5) / width;
      let colour = mix(haze, mix([0.2, 0.4, 0.86], [0.07, 0.17, 0.5], smooth(20, 75, up)), smooth(-1, clouds ? 17 : 34, up));
      // the side of the sky the sun is in is the bright one, and the side across from it the deep one
      const turn = ((((round - 0.25 - SUN_AZIMUTH / (Math.PI * 2)) % 1) + 1.5) % 1) * 360 - 180;
      const side = Math.cos((turn * Math.PI) / 180);
      colour = [colour[0] * (1 + 0.45 * side), colour[1] * (1 + 0.45 * side), colour[2] * (1 + 0.45 * side)];
      if (clouds && up > 0) {
        const here = heaped(round, up);
        const cover = smooth(0.495, 0.545, here) * smooth(0, 7, up);
        if (cover > 0) {
          // where the cloud thins upwards it is a lit top, and where it thickens upwards a shaded underside
          const lit = Math.min(1, Math.max(0, 0.5 + (here - heaped(round, up + 3.2)) * 7 - (here - 0.56) * 1.2));
          const white = 1 + 0.2 * side;
          const cloud = mix([0.36, 0.43, 0.6], [1.35, 1.31, 1.25], lit);
          colour = mix(colour, [cloud[0] * white, cloud[1] * white, cloud[2] * white], cover * 0.96);
        }
      }
      const away = Math.hypot(turn, up - 41);
      const glow = Math.exp(-away / 16) * 2.2 + Math.exp(-away / 4) * 7;
      colour = [colour[0] + glow, colour[1] + glow * 0.92, colour[2] + glow * 0.75];
      // the far city, two rows of roofs, each paler than the one before it
      const glare = Math.exp(-((turn / 7) ** 2)) * Math.exp(-(((up - 8) / 24) ** 2)) * 1.3;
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
      // here and there a taller neighbour, its floors showing, for a glass wall to hold
      const slot = Math.floor(round * 40);
      if (hash(41, slot, 1) > 0.6) {
        const across = round * 40 - slot;
        const [left, wide] = [0.1 + 0.3 * hash(41, slot, 2), 0.25 + 0.3 * hash(41, slot, 3)];
        const roof = 7 + 14 * hash(41, slot, 4) ** 2;
        const within = smooth(left - 0.03, left, across) * (1 - smooth(left + wide, left + wide + 0.03, across)) * (1 - smooth(roof - 0.4, roof + 0.4, up));
        const tone = 0.16 + 0.34 * hash(41, slot, 5);
        const lines = (1 - 0.22 * (Math.floor((up + 90) * 1.7) % 2)) * (1 - 0.14 * (Math.floor(across * 40) % 2));
        colour = mix(colour, mix([tone * lines * 0.92, tone * lines, tone * lines * 1.14], haze, 0.18), within);
      }
      // nearer, below the level: blocks and streets, darker the further down
      if (up < 1) {
        const block = hash(31, Math.floor(round * 160), Math.floor(up / 2.5));
        const near: Colour = mix([0.11 + block * 0.11, 0.112 + block * 0.105, 0.115 + block * 0.1], [0.14, 0.13, 0.11], smooth(-25, -60, -up > 0 ? up : -90));
        colour = mix(colour, near, smooth(0, 14, -up));
      }
      colour = [colour[0] + glare, colour[1] + glare * 0.96, colour[2] + glare * 0.9];
      // and the low sky is brighter one way than the next: what stripes a round steel face upright, as a real place does
      const stripe = (noise(round * 22, 0.5, 22) - 0.5) * 1.8 + (noise(round * 61, 3.5, 61) - 0.5) * 0.5;
      const low = 1 + stripe * smooth(-10, 0, up) * (1 - smooth(22, 42, up));
      colour = [colour[0] * low, colour[1] * low, colour[2] * low];
      data.set([colour[0], colour[1], colour[2], 1], (row * width + col) * 4);
    }
  }
  return data;
}
