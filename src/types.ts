import type { Mesh } from "./mesh.ts";

/**
 * `light` for a line-up, where the thing is small on screen; `full` for a close look.
 *
 * @example
 * ```ts
 * import { type Detail, meshOf, triangleCount } from "@johnmorrisdotca/tatemono-towers";
 *
 * const detail: Detail = "light";
 * console.log(triangleCount(meshOf("eiffel-tower", detail)));
 * ```
 */
export type Detail = "light" | "full";

/**
 * A line of text in English and in Japanese.
 *
 * @example
 * ```ts
 * import { LANDMARKS, type Words } from "@johnmorrisdotca/tatemono-towers";
 *
 * const name: Words = LANDMARKS[2]!.name;
 * console.log(name.en, name.ja);
 * ```
 */
export interface Words {
  en: string;
  ja: string;
}

/**
 * What stands around a landmark: a city, a city by the water, a paved square, a garden with a pool, lawn and trees, sand, rock or open water.
 *
 * @example
 * ```ts
 * import type { Surroundings } from "@johnmorrisdotca/tatemono-towers";
 *
 * const around: Surroundings = "desert";
 * ```
 */
export type Surroundings = "city" | "waterfront" | "plaza" | "garden" | "grass" | "desert" | "rock" | "water";

/**
 * How a landmark is shown around and after dark, as photographs of it have it.
 *
 * @example
 * ```ts
 * import { landmarkOf, type Setting } from "@johnmorrisdotca/tatemono-towers";
 *
 * const tower: Setting | undefined = landmarkOf("tokyo-tower").setting;
 * console.log(tower?.lamp);
 * ```
 */
export interface Setting {
  surroundings: Surroundings;
  /** Lit office windows; stone floodlit from below, with no windows; an open frame that glows all over; or windows under a lit crown or mast. */
  light: "offices" | "flood" | "lattice" | "crown";
  /** The colour of that light, `#rrggbb`. */
  lamp: string;
  /** For a crown, the height in metres it starts at; left out, the top tenth. */
  from?: number;
  /** Heights of rings of red warning lamps, one on each of four sides. */
  rings?: readonly number[];
  /** The lamp at the tip, where it is white rather than red. */
  tip?: "white";
  /** A light shining straight up after dark, from this height in metres. */
  beam?: { from: number; radius: number; colour: string };
  /** How many times the usual share of offices are lit: unset, 1. */
  offices?: number;
  /** `false` for a holy place that never wears a light show, only its own real lighting. */
  show?: false;
}

/**
 * One thing that can be built: what it is, how tall, what its shape is made from and on what terms.
 *
 * @example
 * ```ts
 * import { type Landmark, LANDMARKS } from "@johnmorrisdotca/tatemono-towers";
 *
 * const tallest: Landmark = LANDMARKS.at(-1)!;
 * console.log(tallest.id, tallest.height, tallest.shape.credit.en);
 * ```
 */
export interface Landmark {
  id: string;
  name: Words;
  place: Words;
  /** The year it was opened or finished; 0 for one never finished, or not one real building. */
  year: number;
  /** Metres from the ground to its highest point. */
  height: number;
  heightSource: Words;
  /** Where the middle of its foot is on the Earth, in degrees of WGS 84. Left out for a thing that is not one real place. */
  at?: { lon: number; lat: number };
  /** Which way the model's front (+z) really looks, in degrees clockwise from north, to stand it on a map the right way round. Given wherever `at` is. */
  turn?: number;
  /** Whether it stands or stood, is to be built, was cancelled, or is from a story. */
  status: "real" | "future" | "cancelled" | "fictional";
  /** One plain sentence on its state, for all that is not plainly real. */
  statusNote?: Words;
  /** For a fictional one, the work it is from and its year. */
  from?: Words;
  /** For one that stood and is gone, the year it was gone. */
  lost?: number;
  /** A tall building's other heights in metres, where they differ from the tip: to its architectural top, to its roof, to its highest floor. */
  heights?: { architectural?: number; roof?: number; floor?: number };
  /** What its shape is made from, and on what terms. */
  shape: { licence: Words; credit: Words; basedOn: Words };
  tags: string[];
  /** What stands around it and how it is lit after dark. Left out, it stands in a city with office lights. */
  setting?: Setting;
  build: (detail: Detail) => Mesh;
}
