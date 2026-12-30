// What the sky tells everything else about the hour. The sky sets these and every shader that cares reads them, so one change of hour reaches all of them.
import { Color, Vector3 } from "three";

/**
 * The hour as every shader sees it: the sun, its light, how dark it is and whether the lamps are on. A sky sets these.
 *
 * @example
 * ```ts no-run
 * import { HOUR } from "@johnmorrisdotca/tatemono-towers/three";
 *
 * declare const material: import("three").Material;
 *
 * material.onBeforeCompile = (shader) => {
 *   shader.uniforms.lamps = HOUR.lamps;
 * };
 * ```
 */
export const HOUR = {
  /** Toward the sun (at night, the moon), in the world, of length 1. */
  sun: { value: new Vector3(-0.45, 0.66, 0.6).normalize() },
  /** Its light, linear. */
  light: { value: new Color(1, 0.9, 0.76) },
  /** How dark it is: 0 by day, about 0.6 at dusk, 1 at night. */
  night: { value: 0 },
  /** Whether the lamps are on: 0 off, 1 on. Lit rooms, crowns and warning lamps go by this, and may be on by day. */
  lamps: { value: 0 },
  /** Whether warning lamps are in the lit half of their blink: 1 always, unless something that is drawing anyway says otherwise. */
  blink: { value: 1 },
};
