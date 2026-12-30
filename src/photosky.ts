// Photographed skies in place of the drawn one: a sharp picture to stand behind the scene and a high-range one to light it and be mirrored in it. Nothing is
// loaded until one is asked for, and the drawn sky shows until it arrives.
import { ClampToEdgeWrapping, DataTexture, DataUtils, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, SRGBColorSpace, Texture } from "three";
import type { Weather } from "./weather.ts";

/**
 * Which of the six photographed skies.
 *
 * @example
 * ```ts
 * import type { PhotoName } from "@johnmorrisdotca/tatemono-towers/three";
 *
 * const name: PhotoName = "overcast";
 * ```
 */
export type PhotoName = "clear" | "clouds" | "overcast" | "golden" | "dusk" | "night";


/**
 * How one photograph is to be used. Colours are linear.
 *
 * @example
 * ```ts
 * import { PHOTO_SKIES, type PhotoSkyKind } from "@johnmorrisdotca/tatemono-towers/three";
 *
 * const dusk: PhotoSkyKind = PHOTO_SKIES.dusk;
 * ```
 */
export interface PhotoSkyKind {
  /** Where the sun (or the brightest thing) stands across the high-range picture, 0 to 1, and how high, in degrees. */
  sunAt: number;
  sunElevation: number;
  /** What the high-range picture is multiplied by as light, and the brightest it may be: the sun itself is the directional light's to give. */
  light: number;
  /** The directional light beside it. */
  sun: number;
  sunColour: readonly [number, number, number];
  /** What the background picture is multiplied by. */
  tint: readonly [number, number, number];
  /** The far haze and what stands below the picture's lowest good line. */
  horizon: readonly [number, number, number];
  /** A warm band laid along the horizon, fading within a few degrees. */
  glow: readonly [number, number, number];
  /** Degrees the background is slid down, so that a long lens near the horizon still finds blue between the clouds. */
  lift: number;
  /** Below this many degrees the background fades into the horizon colour: under it the photograph has ground or nothing. */
  floor: number;
  night: number;
  lamps: boolean;
}


/**
 * The six skies, from Poly Haven (CC0); NOTICE.md names each and its author.
 *
 * @example
 * ```ts
 * import { PHOTO_SKIES } from "@johnmorrisdotca/tatemono-towers/three";
 *
 * console.log(Object.keys(PHOTO_SKIES).join(" "));
 * ```
 */
export const PHOTO_SKIES: Readonly<Record<PhotoName, PhotoSkyKind>> = {
  clear: { sunAt: 0.6, sunElevation: 43, light: 0.9, sun: 3.4, sunColour: [1, 0.95, 0.86], tint: [1.24, 1.64, 1.42], horizon: [0.56, 0.76, 0.9], glow: [0, 0, 0], lift: 6, floor: 0, night: 0, lamps: false },
  clouds: { sunAt: 0.595, sunElevation: 48, light: 0.9, sun: 3.3, sunColour: [1, 0.95, 0.87], tint: [1.26, 1.68, 1.48], horizon: [0.53, 0.73, 0.89], glow: [0, 0, 0], lift: 12, floor: 0, night: 0, lamps: false },
  overcast: { sunAt: 0.58, sunElevation: 35, light: 0.75, sun: 0.3, sunColour: [0.9, 0.93, 1], tint: [0.92, 0.94, 0.98], horizon: [0.5, 0.54, 0.62], glow: [0, 0, 0], lift: 0, floor: 0, night: 0, lamps: false },
  golden: { sunAt: 0.6, sunElevation: 9, light: 0.85, sun: 2.8, sunColour: [1, 0.62, 0.32], tint: [1, 0.96, 0.92], horizon: [0.75, 0.52, 0.36], glow: [0, 0, 0], lift: 0, floor: 0, night: 0.12, lamps: false },
  dusk: { sunAt: 0.594, sunElevation: 6, light: 0.2, sun: 0.25, sunColour: [1, 0.6, 0.42], tint: [0.2, 0.32, 0.62], horizon: [0.1, 0.11, 0.18], glow: [0.34, 0.12, 0.015], lift: 0, floor: 0, night: 0.55, lamps: true },
  night: { sunAt: 0.093, sunElevation: 38, light: 0.22, sun: 0.08, sunColour: [0.55, 0.68, 1], tint: [0.16, 0.22, 0.45], horizon: [0.008, 0.017, 0.055], glow: [0.02, 0.012, 0.01], lift: 0, floor: 26, night: 1, lamps: true },
};


/**
 * One sky's two pictures, loaded.
 *
 * @example
 * ```ts no-run
 * import { loadPhotoSky, type PhotoSky } from "@johnmorrisdotca/tatemono-towers/three";
 *
 * const photo: PhotoSky = await loadPhotoSky("/skies", "clear");
 * ```
 */
export interface PhotoSky {
  name: PhotoName;
  back: Texture;
  light: DataTexture;
  /** The share of the whole turn from top to bottom that the background picture holds, from the top. */
  held: number;
}


/**
 * Reads a Radiance `.hdr` picture (run-length lines, the kind every exporter writes) into linear half floats, bottom row first.
 *
 * @param bytes - The whole file.
 * @returns A texture of it.
 * @example
 * ```ts no-run
 * import { readHdr } from "@johnmorrisdotca/tatemono-towers/three";
 *
 * const map = readHdr(new Uint8Array(await (await fetch("/skies/clear.hdr")).arrayBuffer()));
 * console.log(map.image.width);
 * ```
 */
export function readHdr(bytes: Uint8Array): DataTexture {
  let at = 0;
  const line = (): string => {
    let text = "";
    while (at < bytes.length && bytes[at] !== 10) text += String.fromCharCode(bytes[at++]!);
    at++;
    return text;
  };
  while (line() !== "" && at < bytes.length);
  const size = /^-Y (\d+) \+X (\d+)$/.exec(line());
  if (!size) throw new Error("not a top-down Radiance picture");
  const [height, width] = [Number(size[1]), Number(size[2])];
  const data = new Uint16Array(width * height * 4);
  const row = new Uint8Array(width * 4);
  for (let y = 0; y < height; y++) {
    if (bytes[at] !== 2 || bytes[at + 1] !== 2) throw new Error("an old kind of Radiance picture");
    at += 4;
    for (let channel = 0; channel < 4; channel++)
      for (let x = 0; x < width; ) {
        let count = bytes[at++]!;
        const run = count > 128;
        if (run) count -= 128;
        for (let i = 0; i < count; i++) row[channel * width + x++] = bytes[run ? at : at++]!;
        if (run) at++;
      }
    for (let x = 0; x < width; x++) {
      const power = row[3 * width + x]! ? 2 ** (row[3 * width + x]! - 136) : 0;
      const to = ((height - 1 - y) * width + x) * 4;
      for (let c = 0; c < 3; c++) data[to + c] = DataUtils.toHalfFloat(Math.min(60_000, row[c * width + x]! * power));
      data[to + 3] = DataUtils.toHalfFloat(1);
    }
  }
  const map = new DataTexture(data, width, height, RGBAFormat, HalfFloatType);
  map.wrapS = RepeatWrapping;
  map.magFilter = map.minFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}

/**
 * Fetches one sky: `<folder>/<name>.jpg` to stand behind and `<folder>/<name>.hdr` to light with.
 *
 * @param folder - Where the pictures are served from, without a closing slash.
 * @param name - Which of the six.
 * @returns The two pictures, ready for `sky.set({ photo })`.
 * @example
 * ```ts no-run
 * import { createSky, loadPhotoSky } from "@johnmorrisdotca/tatemono-towers/three";
 *
 * declare const renderer: import("three").WebGLRenderer;
 *
 * const sky = createSky(renderer);
 * sky.set({ photo: await loadPhotoSky("/skies", "clouds") });
 * ```
 */
export async function loadPhotoSky(folder: string, name: PhotoName): Promise<PhotoSky> {
  const fetched = async (ending: string): Promise<Response> => {
    const response = await fetch(`${folder}/${name}.${ending}`);
    if (!response.ok) throw new Error(`${folder}/${name}.${ending}: ${response.status}`);
    return response;
  };
  const [picture, range] = await Promise.all([fetched("jpg").then((r) => r.blob()), fetched("hdr").then((r) => r.arrayBuffer())]);
  const bitmap = await createImageBitmap(picture, { imageOrientation: "flipY" });
  const back = new Texture(bitmap);
  back.flipY = false;
  back.colorSpace = SRGBColorSpace;
  back.wrapS = RepeatWrapping;
  back.wrapT = ClampToEdgeWrapping;
  back.magFilter = LinearFilter;
  back.minFilter = LinearMipmapLinearFilter;
  back.anisotropy = 8;
  back.needsUpdate = true;
  return { name, back, light: readHdr(new Uint8Array(range)), held: bitmap.height / (bitmap.width / 2) };
}

/**
 * The photograph that fits a weather and an hour of the day.
 *
 * @param weather - The sky asked for.
 * @param hour - The hour of the day, 0 to 24.
 * @returns Which of the six to load.
 * @example
 * ```ts no-run
 * import { HOURS, loadPhotoSky, photoFor } from "@johnmorrisdotca/tatemono-towers/three";
 *
 * const photo = await loadPhotoSky("/skies", photoFor("clouds", HOURS.dusk));
 * ```
 */
export function photoFor(weather: Weather, hour: number): PhotoName {
  if (hour < 5.5 || hour >= 19.25) return "night";
  if (hour < 6.5 || hour >= 17.9) return "dusk";
  if (hour < 7.75 || hour >= 16.5) return "golden";
  if (weather === "clear") return "clear";
  return weather === "overcast" ? "overcast" : "clouds";
}
