import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { city, readDiveMesh } from "@johnmorrisdotca/tatemono-towers/places/city";
import { build } from "esbuild";
import { houses, styleOf } from "../scripts/city/buildings.ts";
import { draw, plan } from "../scripts/city/model.ts";

test("the main entry has no place or three.js imports", async () => {
	const { metafile } = await build({ entryPoints: ["dist/index.js"], bundle: true, write: false, metafile: true, format: "esm" });
	for (const path of Object.keys(metafile.inputs)) assert.doesNotMatch(path, /places\/|node_modules\/three\//);
});

test("the two versions fit in 10 MB and have their own maps", () => {
	let bytes = 0;
	for (const detail of ["near", "far"]) {
		const geometry = readFileSync(detail === "near" ? city.geometry : city.farGeometry);
		bytes += geometry.length;
		const mesh = readDiveMesh(geometry.buffer);
		assert.equal(mesh.credit.licence, "MIT");
		assert.equal(mesh.credit.title, city.name.en);
		for (const pair of city.maps) {
			const image = readFileSync(pair[detail]);
			bytes += image.length;
			assert.equal(image.toString("ascii", 1, 4), "PNG");
			assert.ok(image.readUInt32BE(16) < 1024);
			assert.ok(image.readUInt32BE(20) < 1024);
		}
	}
	assert.ok(bytes < 10_000_000, bytes);
});

test("the plan has all eight building types, a park and a square, with different neighbours", () => {
	assert.deepEqual(new Set(plan.flat()), new Set([...houses, "park", "square"]));
	for (const [row, line] of plan.entries()) {
		for (const [col, kind] of line.entries()) {
			assert.notEqual(kind, line[col + 1]);
			assert.notEqual(kind, plan[row + 1]?.[col]);
		}
	}
});

test("the built blocks face all four streets and open shops lead into two yards", () => {
	const { designs, buildings } = draw(true);
	const streets = new Map();
	const frontages = new Set();
	let open = 0;
	let through = 0;
	for (const [name, design] of designs) {
		const { kind, key, front, turn, w, d, along } = design;
		if (kind === "station") continue;
		assert.ok(14 - front >= 3 && 14 - front <= 4, name);
		assert.ok(front - 2 * d >= 4, name);
		const sides = streets.get(key) ?? [[], [], [], []];
		sides[turn].push([along - w, along + w]);
		streets.set(key, sides);
		const house = buildings.get(name);
		const { floors, wall, roof } = styleOf(design);
		assert.ok(floors >= 2 && (kind === "office" ? floors > 6 : floors <= 6), name);
		const signature = [kind, w.toFixed(2), floors, wall, roof].join(":");
		assert.ok(!frontages.has(signature), name);
		frontages.add(signature);
		if (kind === "shop") {
			assert.ok(
				house.ways.some(({ start, end }) => start[2] > d && end[2] === 0 && start[0] > 0),
				name,
			);
			open++;
			if (house.ways.some(({ start, end }) => start[2] > d && end[2] < -d)) through++;
		}
	}
	assert.equal(streets.size, 13);
	for (const key of ["2,1", "3,2", "2,3", "1,2"]) assert.ok(streets.has(key));
	for (const [key, sides] of streets) {
		const count = sides.flat().length;
		assert.ok(count >= 4 && count <= 8, key);
		for (const side of sides) {
			assert.ok(side.length, key);
			for (let i = 1; i < side.length; i++) {
				const gap = side[i][0] - side[i - 1][1];
				assert.ok(gap >= 0 && gap <= 2, key);
			}
		}
	}
	assert.ok(open >= 12);
	assert.equal(through, 2);
});

for (const near of [true, false]) {
	const detail = near ? "near" : "far";
	const mesh = readDiveMesh(readFileSync(near ? city.geometry : city.farGeometry).buffer);
	test(`${detail} has sixteen blocks and one draw per material and block`, () => {
		const blocks = new Set();
		const parts = new Set();
		let triangles = 0;
		for (const { block, material, water, positions, normals, uv, indices } of mesh.groups) {
			blocks.add(block);
			const key = `${block}:${material}`;
			assert.ok(!parts.has(key), key);
			parts.add(key);
			assert.ok(mesh.materials[material]);
			assert.equal(water, false);
			assert.equal(normals.length, positions.length);
			assert.equal(uv.length, (positions.length / 3) * 2);
			assert.equal(indices.length % 3, 0);
			assert.ok(indices.every((index) => index < positions.length / 3));
			assert.ok(uv.every((v) => v >= 0 && v <= 1));
			triangles += indices.length / 3;
		}
		assert.equal(blocks.size, 16);
		assert.ok(triangles <= (near ? 300_000 : 60_000), triangles);
	});

	test(`${detail} has matching profiles at every edge of every block`, () => {
		const profiles = [];
		for (const { block, positions, indices, uv } of mesh.groups) {
			const [col, row] = block.split(",").map(Number);
			const centre = [col * 36 - 54, 0, row * 36 - 54];
			const edges = [[], [], [], []];
			for (let i = 0; i < indices.length; i += 3) {
				const points = [0, 1, 2].map((k) => centre.map((c, j) => positions[3 * indices[i + k] + j] - c));
				for (const point of points) assert.ok(Math.abs(point[0]) <= 18 && Math.abs(point[2]) <= 18);
				for (const [side, edge] of edges.entries()) {
					const axis = side < 2 ? 0 : 2;
					const limit = side % 2 === 0 ? -18 : 18;
					const ends = points.flatMap((point, k) => {
						if (point[axis] !== limit) return [];
						const vertex = indices[i + k];
						return [[point[2 - axis], point[1], uv[vertex * 2], uv[vertex * 2 + 1]]];
					});
					if (ends.length === 2) edge.push(ends.sort().join(":"));
				}
			}
			if (edges[0].length) profiles.push(edges.map((edge) => edge.sort()));
		}
		assert.equal(profiles.length, 16);
		for (const a of profiles)
			for (const b of profiles) {
				for (const side of [0, 1, 2, 3]) assert.deepEqual(a[side], b[side ^ 1]);
			}
	});

	test(`${detail} has collision boxes over the solid surfaces`, () => {
		const columns = new Map();
		for (const box of mesh.boxes) {
			assert.ok(box.slice(0, 3).every((low, k) => low < box[k + 3]));
			for (let x = Math.floor(box[0]); x <= Math.floor(box[3]); x++) {
				if (!columns.has(x)) columns.set(x, []);
				columns.get(x).push(box);
			}
		}
		for (const { positions, indices } of mesh.groups) {
			for (let k = 0; k < indices.length; k += 3) {
				const a = indices[k] * 3;
				const b = indices[k + 1] * 3;
				const c = indices[k + 2] * 3;
				for (let u = 0; u <= 4; u++) {
					for (let v = 0; v <= 4 - u; v++) {
						const point = (axis) => (positions[a + axis] * u + positions[b + axis] * v + positions[c + axis] * (4 - u - v)) / 4;
						const x = point(0);
						const y = point(1);
						const z = point(2);
						const covered = columns.get(Math.floor(x))?.some((box) => box[0] <= x && x <= box[3] && box[1] <= y && y <= box[4] && box[2] <= z && z <= box[5]);
						if (!covered) assert.fail(`Uncovered triangle at ${x}, ${y}, ${z}`);
					}
				}
			}
		}
	});

	test(`${detail} has clear ways for a camera of radius 0.35 m`, () => {
		assert.equal(mesh.ways.length, 63);
		for (const { start, end, radius } of mesh.ways) {
			assert.equal(radius, 0.35);
			for (const box of mesh.boxes) {
				const clear = start.some((x, k) => Math.max(x, end[k]) + radius < box[k] || Math.min(x, end[k]) - radius > box[k + 3]);
				if (!clear) assert.fail(`Blocked way from ${start} to ${end} at ${box}`);
			}
		}
	});

	test(`${detail} closes each building on every side and keeps the doors and windows to scale`, () => {
		const { buildings, designs } = draw(near);
		assert.equal(buildings.size, designs.size);
		assert.equal(buildings.size, 61);
		for (const [name, building] of buildings) {
			const [kind] = name.split("-");
			const { w, d } = designs.get(name);
			const parts = building.parts(name, [0, 0, 0]);
			const edges = new Map();
			const sides = new Set();
			for (const { positions, indices } of parts)
				for (let i = 0; i < indices.length; i += 3) {
					const points = [0, 1, 2].map((j) => positions.slice(indices[i + j] * 3, indices[i + j] * 3 + 3));
					const face = points.map((point) => point.join(","));
					assert.equal(new Set(face).size, 3, name);
					for (let j = 0; j < 3; j++) {
						const a = face[j];
						const b = face[(j + 1) % 3];
						const edge = a < b ? `${a}:${b}` : `${b}:${a}`;
						edges.set(edge, (edges.get(edge) ?? 0) + (a < b ? 1 : -1));
					}
					for (const axis of [0, 1, 2])
						for (const sign of [-1, 1]) {
							if (points.every((p) => sign * p[axis] >= [w, sign === 1 ? 3 : -0.15, d][axis] - 0.001)) sides.add(sign * (axis + 1));
						}
				}
			for (const [edge, count] of edges) assert.equal(count, 0, `${name} ${edge}`);
			assert.equal(sides.size, 6, name);
			const sizes = building.boxes.map((box) => box.slice(0, 3).map((low, k) => Math.round((box[k + 3] - low) * 100)));
			assert.ok(
				sizes.some(([x, y, z]) => y === 205 && (x === 95 || z === 95)),
				name,
			);
			assert.ok(
				sizes.some(([x, y, z]) =>
					kind === "office"
						? y === 180 && (x === Math.round(200 * w - 80) || z === Math.round(200 * d - 80))
						: y === 120 && (!near || x === 100 || z === 100 || x === 160 || z === 160),
				),
				name,
			);
		}
	});
}
