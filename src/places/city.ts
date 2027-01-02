import type { DivePlace } from "./mesh.ts";

export * from "./mesh.ts";

/**
 * The Sunken City, sixteen 36 m blocks centred on the origin. The road surface is at y = 0.
 *
 * @example
 * ```ts no-run
 * import { city, readDiveMesh } from "@johnmorrisdotca/tatemono-towers/places/city";
 *
 * const mesh = readDiveMesh(await (await fetch(city.geometry)).arrayBuffer());
 * console.log(city.name.en, mesh.ways.length);
 * ```
 */
export const city = {
	id: "city",
	name: { en: "The Sunken City", ja: "沈んだ街" },
	geometry: new URL("./assets/city.bin", import.meta.url),
	farGeometry: new URL("./assets/city-far.bin", import.meta.url),
	maps: [
		{ near: new URL("./assets/paint.png", import.meta.url), far: new URL("./assets/paint-far.png", import.meta.url) },
		{ near: new URL("./assets/signs.png", import.meta.url), far: new URL("./assets/signs-far.png", import.meta.url) },
	],
} satisfies DivePlace;
