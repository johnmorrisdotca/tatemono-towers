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
  /** The year it was opened or finished; 0 for a thing that is not one real building. */
  year: number;
  /** Metres from the ground to its highest point. */
  height: number;
  heightSource: Words;
  /** Where the middle of its foot is on the Earth, in degrees of WGS 84. Left out for a thing that is not one real place. */
  at?: { lon: number; lat: number };
  /** Which way the model's front (+z) really looks, in degrees clockwise from north, to stand it on a map the right way round. Given wherever `at` is. */
  turn?: number;
  /** A tall building's other heights in metres, where they differ from the tip: to its architectural top, to its roof, to its highest floor. */
  heights?: { architectural?: number; roof?: number; floor?: number };
  /** What its shape is made from, and on what terms. */
  shape: { licence: Words; credit: Words; basedOn: Words };
  tags: string[];
  build: (detail: Detail) => Mesh;
}
