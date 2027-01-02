import {
	BufferAttribute,
	BufferGeometry,
	DoubleSide,
	Group,
	Mesh,
	MeshStandardMaterial,
	RepeatWrapping,
	SRGBColorSpace,
	type Texture,
	TextureLoader,
} from "three";
import { type DiveMesh, type DivePlace, readDiveMesh } from "./mesh.ts";

/**
 * The loaded scene, its blocks, collision data and resources to dispose of.
 *
 * @example
 * ```ts no-run
 * import { type DiveScene, loadDivePlace } from "@johnmorrisdotca/tatemono-towers/three";
 * import { city } from "@johnmorrisdotca/tatemono-towers/places/city";
 *
 * const dive: DiveScene = await loadDivePlace(city);
 * console.log(dive.blocks.size);
 * dive.dispose();
 * ```
 */
export interface DiveScene {
	group: Group;
	blocks: Map<string, Group>;
	credit: DiveMesh["credit"];
	boxes: DiveMesh["boxes"];
	ways: DiveMesh["ways"];
	dispose(): void;
}

/**
 * Load one place in metres with its own geometry, textures and materials.
 * Hide a block by setting its group's visible flag. Water surfaces start hidden.
 *
 * @param place - The place to load.
 * @param detail - Near geometry and maps for a close view or far versions for a smaller download.
 * @returns The group, its blocks, credits, collision boxes, open ways and a disposal method.
 * @example
 * ```ts no-run
 * import { city } from "@johnmorrisdotca/tatemono-towers/places/city";
 * import { loadDivePlace } from "@johnmorrisdotca/tatemono-towers/three";
 *
 * const dive = await loadDivePlace(city, "far");
 * console.log(dive.credit.maker, dive.ways.length);
 * dive.dispose();
 * ```
 */
export async function loadDivePlace(place: DivePlace, detail: "near" | "far" = "near"): Promise<DiveScene> {
	const response = await fetch(detail === "far" && place.farGeometry ? place.farGeometry : place.geometry);
	if (!response.ok) throw new Error(`Could not load ${place.id} geometry (${response.status})`);
	const data = readDiveMesh(await response.arrayBuffer());
	const loader = new TextureLoader();
	const textures: Texture[] = [];
	const materials: MeshStandardMaterial[] = [];
	const geometries: BufferGeometry[] = [];
	const group = new Group();
	group.name = place.id;
	const blocks = new Map<string, Group>();
	function dispose() {
		group.removeFromParent();
		group.clear();
		blocks.clear();
		for (const geometry of geometries) geometry.dispose();
		for (const material of materials) material.dispose();
		for (const texture of textures) texture.dispose();
		geometries.length = materials.length = textures.length = 0;
	}
	try {
		const results = await Promise.allSettled(place.maps.map((map) => loader.loadAsync(map[detail].href)));
		for (const result of results) {
			if (result.status === "fulfilled") textures.push(result.value);
		}
		for (const result of results) {
			if (result.status === "rejected") throw result.reason;
		}
		for (const texture of textures) {
			texture.colorSpace = SRGBColorSpace;
			texture.wrapS = texture.wrapT = RepeatWrapping;
			texture.flipY = false;
		}
		for (const { map, ...surface } of data.materials) {
			materials.push(new MeshStandardMaterial({ ...surface, side: DoubleSide, map: map === null ? null : textures[map] }));
		}
		for (const part of data.groups) {
			let block = blocks.get(part.block);
			if (!block) {
				block = new Group();
				block.name = part.block;
				blocks.set(part.block, block);
				group.add(block);
			}
			const geometry = new BufferGeometry();
			geometries.push(geometry);
			geometry.setAttribute("position", new BufferAttribute(part.positions, 3));
			geometry.setAttribute("normal", new BufferAttribute(part.normals, 3));
			geometry.setAttribute("uv", new BufferAttribute(part.uv, 2));
			geometry.setIndex(new BufferAttribute(part.indices, 1));
			const mesh = new Mesh(geometry, materials[part.material]);
			mesh.name = part.water ? "water" : String(part.material);
			mesh.visible = !part.water;
			block.add(mesh);
		}
		return { group, blocks, credit: data.credit, boxes: data.boxes, ways: data.ways, dispose };
	} catch (error) {
		dispose();
		throw error;
	}
}
