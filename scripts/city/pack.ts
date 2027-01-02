import type { DiveMesh } from "../../src/places/mesh.ts";

export function pack({ credit, materials, ways, boxes, groups }: DiveMesh) {
	const parts = groups.map(({ block, material, water, positions, indices }) => ({
		block,
		material,
		water,
		vertices: positions.length / 3,
		indices: indices.length,
	}));
	const header = Buffer.from(JSON.stringify({ credit, materials, ways, boxes: boxes.length, parts }));
	const size = Buffer.alloc(4);
	const padding = Buffer.alloc((4 - (header.length % 4)) % 4, 32);
	size.writeUInt32LE(header.length + padding.length);
	const corners = Int16Array.from(boxes.flat(), (n, i) => (i % 6 < 3 ? Math.floor(n * 100) - 1 : Math.ceil(n * 100) + 1));
	const data: Buffer[] = [size, header, padding, Buffer.from(corners.buffer)];
	for (const { positions, normals, uv, indices } of groups) {
		for (const array of [positions, normals, uv, indices]) data.push(Buffer.from(array.buffer));
		if (indices.length % 2) data.push(Buffer.alloc(2));
	}
	return Buffer.concat(data);
}
