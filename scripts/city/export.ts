import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Box3, Matrix4, Quaternion, Vector3 } from "three";
import type { DivePart } from "../../src/places/mesh.ts";
import { draw } from "./model.ts";
import { signs, surfaces } from "./paint.ts";

const output = process.argv[2];
if (!output) throw new Error("Usage: node scripts/city/export.ts <models folder>");
mkdirSync(output, { recursive: true });
const images = [surfaces(true), signs(true)];
const { mesh, buildings } = draw(true);

function exportModel(name: string, parts: DivePart[]) {
	const chunks: Buffer[] = [];
	const bufferViews: { buffer: number; byteOffset: number; byteLength: number }[] = [];
	let length = 0;
	function view(data: Buffer) {
		bufferViews.push({ buffer: 0, byteOffset: length, byteLength: data.length });
		const pad = (4 - (data.length % 4)) % 4;
		chunks.push(data, Buffer.alloc(pad));
		length += data.length + pad;
		return bufferViews.length - 1;
	}
	const accessors: object[] = [];
	function accessor(data: Float32Array | Uint16Array, type: "VEC3" | "VEC2" | "SCALAR", bounds?: Box3) {
		const range = bounds ? { min: bounds.min.toArray(), max: bounds.max.toArray() } : {};
		const count = data.length / (type === "VEC3" ? 3 : type === "VEC2" ? 2 : 1);
		accessors.push({
			bufferView: view(Buffer.from(data.buffer, data.byteOffset, data.byteLength)),
			componentType: data instanceof Float32Array ? 5126 : 5123,
			count,
			type,
			...range,
		});
		return accessors.length - 1;
	}
	const extent = new Box3();
	const primitives = parts.map(({ positions, normals, uv, indices, material }) => {
		const bounds = new Box3().setFromArray(Array.from(positions));
		extent.union(bounds);
		return {
			attributes: {
				POSITION: accessor(positions, "VEC3", bounds),
				NORMAL: accessor(normals, "VEC3"),
				TEXCOORD_0: accessor(uv, "VEC2"),
			},
			indices: accessor(indices, "SCALAR"),
			material,
		};
	});
	const centre = extent.getCenter(new Vector3());
	const radius = extent.getSize(new Vector3()).length() / 2;
	const nodes: object[] = [{ name, mesh: 0 }];
	const cameras: object[] = [];
	function camera(label: string, x: number, y: number, z: number, scale = 1.05) {
		const eye = new Vector3(x, y, z)
			.normalize()
			.multiplyScalar(radius * 3)
			.add(centre);
		const up = new Vector3(0, 1, 0);
		if (x === 0 && z === 0) up.set(0, 0, -Math.sign(y));
		const rotation = new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(eye, centre, up));
		const mag = radius * scale;
		nodes.push({ name: label, camera: cameras.length, translation: eye.toArray(), rotation: rotation.toArray() });
		cameras.push({ name: label, type: "orthographic", orthographic: { xmag: mag, ymag: mag, znear: 0.01, zfar: radius * 6 } });
	}
	camera("Front", 0, 0, 1);
	camera("Right", 1, 0, 0);
	camera("Back", 0, 0, -1);
	camera("Left", -1, 0, 0);
	camera("Above", 0, 1, 0);
	camera("Below", 0, -1, 0);
	camera("Upper corner", 1, 1, 1);
	camera("Lower corner", -1, -1, -1);
	const gltf = {
		asset: { version: "2.0", copyright: "Copyright (c) 2026 John Morris. MIT" },
		scene: 0,
		scenes: [{ nodes: nodes.map((_, i) => i) }],
		nodes,
		cameras,
		meshes: [{ name, primitives }],
		accessors,
		bufferViews,
		images: images.map((image) => ({ mimeType: "image/png", bufferView: view(image) })),
		textures: images.map((_, source) => ({ source })),
		materials: mesh.materials.map(({ map, roughness, metalness }) => ({
			pbrMetallicRoughness: { baseColorTexture: { index: map }, roughnessFactor: roughness, metallicFactor: metalness },
		})),
		buffers: [{ byteLength: length }],
	};
	const json = Buffer.from(JSON.stringify(gltf));
	const pad = Buffer.alloc((4 - (json.length % 4)) % 4, 32);
	const header = Buffer.alloc(20);
	header.write("glTF");
	header.writeUInt32LE(2, 4);
	header.writeUInt32LE(28 + json.length + pad.length + length, 8);
	header.writeUInt32LE(json.length + pad.length, 12);
	header.write("JSON", 16);
	const bin = Buffer.alloc(8);
	bin.writeUInt32LE(length);
	bin.write("BIN", 4);
	writeFileSync(join(output, `${name}.glb`), Buffer.concat([header, json, pad, bin, ...chunks]));
}

exportModel("city", mesh.groups);
for (const [name, building] of buildings) exportModel(name, building.parts(name, [0, 0, 0]));
