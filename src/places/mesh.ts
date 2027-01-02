import type { Material } from "../materials.ts";
import type { Triangles, Vec3 } from "../mesh.ts";
import type { Words } from "../types.ts";

/**
 * A place's name, its geometry URLs and two sizes of each map.
 *
 * @example
 * ```ts
 * import { type DivePlace, city } from "@johnmorrisdotca/tatemono-towers/places/city";
 *
 * const place: DivePlace = city;
 * console.log(place.name.en, place.geometry.href);
 * ```
 */
export interface DivePlace {
	id: string;
	name: Words;
	geometry: URL;
	farGeometry?: URL;
	maps: { near: URL; far: URL }[];
}

/**
 * The maker, title, source, licence and description of a place.
 *
 * @example
 * ```ts no-run
 * import { type DiveCredit, city, readDiveMesh } from "@johnmorrisdotca/tatemono-towers/places/city";
 *
 * const mesh = readDiveMesh(await (await fetch(city.geometry)).arrayBuffer());
 * const credit: DiveCredit = mesh.credit;
 * console.log(credit.maker, credit.page, credit.licenceUrl);
 * ```
 */
export interface DiveCredit {
	maker: string;
	title: string;
	page: string;
	licence: string;
	licenceUrl: string;
	changes: string;
}

/**
 * The low and high corners in metres, in x, y, z order.
 *
 * @example
 * ```ts
 * import { type DiveBox } from "@johnmorrisdotca/tatemono-towers/places/city";
 *
 * const wall: DiveBox = [0, 0, 0, 2, 3, 0.2];
 * console.log(wall[4] - wall[1]);
 * ```
 */
export type DiveBox = [number, number, number, number, number, number];

/**
 * A straight passage with room for a sphere of this radius along its length.
 *
 * @example
 * ```ts
 * import { type DiveWay } from "@johnmorrisdotca/tatemono-towers/places/city";
 *
 * const way: DiveWay = { start: [0, 1, 0], end: [4, 1, 0], radius: 0.5 };
 * console.log(way.radius);
 * ```
 */
export interface DiveWay {
	start: Vec3;
	end: Vec3;
	radius: number;
}

/**
 * Indexed triangles sharing one block, material and water flag.
 *
 * @example
 * ```ts no-run
 * import { type DivePart, city, readDiveMesh } from "@johnmorrisdotca/tatemono-towers/places/city";
 *
 * const mesh = readDiveMesh(await (await fetch(city.geometry)).arrayBuffer());
 * const part: DivePart = mesh.groups[0];
 * console.log(part.block, part.indices.length / 3);
 * ```
 */
export interface DivePart extends Triangles<Float32Array, Uint16Array> {
	block: string;
	material: number;
	water: boolean;
	uv: Float32Array;
}

/**
 * One place's geometry, surfaces, attribution, collision boxes and ways.
 *
 * @example
 * ```ts no-run
 * import { type DiveMesh, city, readDiveMesh } from "@johnmorrisdotca/tatemono-towers/places/city";
 *
 * const buffer = await (await fetch(city.geometry)).arrayBuffer();
 * const mesh: DiveMesh = readDiveMesh(buffer);
 * console.log(mesh.groups.length);
 * ```
 */
export interface DiveMesh {
	credit: DiveCredit;
	materials: (Material & { map: number | null })[];
	groups: DivePart[];
	boxes: DiveBox[];
	ways: DiveWay[];
}

interface Header {
	credit: DiveCredit;
	materials: DiveMesh["materials"];
	ways: DiveWay[];
	boxes: number;
	parts: { block: string; material: number; water: boolean; vertices: number; indices: number; origin?: Vec3 }[];
}

/**
 * Read a place's geometry in memory. Compact parts expand to floating-point attributes. The indices share the supplied buffer.
 *
 * @param buffer - The complete geometry file.
 * @returns The mesh, collision boxes, ways and credits.
 * @example
 * ```ts no-run
 * import { city, readDiveMesh } from "@johnmorrisdotca/tatemono-towers/places/city";
 *
 * const response = await fetch(city.geometry);
 * const mesh = readDiveMesh(await response.arrayBuffer());
 * console.log(mesh.credit, mesh.ways);
 * ```
 */
export function readDiveMesh(buffer: ArrayBuffer): DiveMesh {
	// A little-endian byte count precedes the UTF-8 header, padded to four bytes.
	const size = new DataView(buffer).getUint32(0, true);
	const header: Header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size)));
	let offset = 4 + size;
	const boxes: DiveBox[] = [];
	const corners = new Int16Array(buffer, offset, header.boxes * 6);
	offset += corners.byteLength;
	for (let i = 0; i < corners.length; i += 6) {
		boxes.push([corners[i] / 100, corners[i + 1] / 100, corners[i + 2] / 100, corners[i + 3] / 100, corners[i + 4] / 100, corners[i + 5] / 100]);
	}
	const floats = (count: number) => {
		const values = new Float32Array(buffer, offset, count);
		offset += values.byteLength;
		return values;
	};
	const groups = header.parts.map(({ block, material, water, vertices, indices: count, origin }) => {
		let positions: Float32Array;
		let normals: Float32Array;
		let uv: Float32Array;
		if (origin) {
			const local = new Int16Array(buffer, offset, vertices * 3);
			offset += local.byteLength;
			positions = Float32Array.from(local, (value, i) => origin[i % 3] + value / 1000);
			const directions = new Int8Array(buffer, offset, vertices * 3);
			offset += directions.byteLength + (directions.byteLength % 2);
			normals = Float32Array.from(directions, (value) => value / 127);
			const texture = new Uint16Array(buffer, offset, vertices * 2);
			offset += texture.byteLength;
			uv = Float32Array.from(texture, (value) => value / 65535);
		} else {
			positions = floats(vertices * 3);
			normals = floats(vertices * 3);
			uv = floats(vertices * 2);
		}
		const indices = new Uint16Array(buffer, offset, count);
		offset += indices.byteLength + (count % 2) * 2;
		return { block, material, water, positions, normals, uv, indices };
	});
	if (offset !== buffer.byteLength) throw new Error("Unexpected bytes after the place geometry");
	return { credit: header.credit, materials: header.materials, groups, boxes, ways: header.ways };
}
