import type { DiveMesh } from "../../src/places/mesh.ts";

export function pack({ credit, materials, ways, boxes, groups }: DiveMesh) {
	const parts = groups.map(({ block, material, water, positions, indices }) => ({
		// Millimetres relative to the block centre keep the full city within signed 16 bits.
		origin: [Number(block.split(",")[0]) * 36 - 54, 16, Number(block.split(",")[1]) * 36 - 54],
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
	for (const [i, { positions, normals, uv, indices }] of groups.entries()) {
		const { origin } = parts[i];
		const local = Int16Array.from(positions, (value, k) => {
			const mm = Math.round((value - origin[k % 3]) * 1000);
			if (mm < -32768 || mm > 32767) throw new Error("Block exceeds local coordinates");
			return mm;
		});
		const directions = Int8Array.from(normals, (value) => Math.round(value * 127));
		const texture = Uint16Array.from(uv, (value) => Math.round(value * 65535));
		data.push(Buffer.from(local.buffer), Buffer.from(directions.buffer));
		if (directions.length % 2) data.push(Buffer.alloc(1));
		data.push(Buffer.from(texture.buffer), Buffer.from(indices.buffer));
		if (indices.length % 2) data.push(Buffer.alloc(2));
	}
	return Buffer.concat(data);
}
