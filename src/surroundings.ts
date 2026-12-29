// What surfaces reflect and are lit by, as a texture three.js can use. It is drawn in code, so nothing is fetched, and made once.
import { DataTexture, DataUtils, EquirectangularReflectionMapping, HalfFloatType, LinearFilter, LinearSRGBColorSpace, RGBAFormat } from "three";
import { sky } from "./sky.ts";

export { SUN_AZIMUTH } from "./sky.ts";

/** How {@link surroundings} is to be made. */
export type Surroundings = {
  /** Leave the clouds out and draw it small, for a first picture or a slow machine. */
  plain?: boolean;
  /** Radiance already drawn by `sky`, in a worker say, at twice as wide as it is high. */
  radiance?: Float32Array;
};

const made = new Map<boolean, DataTexture>();

/**
 * The sky and city that surfaces reflect, as light: set it as a scene's `environment`. It is made the first time it is asked for and handed back after that.
 *
 * @param options - Plain or cloudy, and radiance drawn elsewhere.
 * @returns An equirectangular texture of radiance.
 * @example
 * ```ts
 * import { surroundings } from "@johnmorrisdotca/tatemono-towers/three";
 *
 * console.log(surroundings({ plain: true }).image.width);
 * ```
 */
export function surroundings({ plain = false, radiance }: Surroundings = {}): DataTexture {
  const kept = made.get(plain);
  if (kept) return kept;
  const height = radiance ? Math.sqrt(radiance.length / 8) : plain ? 128 : 512;
  const drawn = radiance ?? sky(height * 2, height, !plain);
  const data = new Uint16Array(drawn.length);
  for (let i = 0; i < drawn.length; i++) data[i] = DataUtils.toHalfFloat(drawn[i] as number);
  const texture = new DataTexture(data, height * 2, height, RGBAFormat, HalfFloatType);
  texture.mapping = EquirectangularReflectionMapping;
  texture.colorSpace = LinearSRGBColorSpace;
  texture.magFilter = texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  made.set(plain, texture);
  return texture;
}
