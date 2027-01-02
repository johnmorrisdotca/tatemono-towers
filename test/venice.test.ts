import { expect, test } from "vitest";
import { boundsOf, flatten, triangleCount } from "../src/mesh.ts";
import { drawMesh } from "../src/index.ts";
import {
	bridgeOfSighs,
	dogesPalace,
	lagoonBlocks,
	piazzettaColumns,
	ponteDellaPaglia,
	salute,
	sanGiorgioMaggiore,
	stMarksBasilica,
	stMarksCampanile,
} from "../src/places/venice.ts";

const places = [
	[dogesPalace, 27.4],
	[bridgeOfSighs, 12.3],
	[ponteDellaPaglia, 7.5],
	[stMarksBasilica, 41.34],
	[stMarksCampanile, 98.6],
	[sanGiorgioMaggiore, 75],
	[salute, 55.68],
	[piazzettaColumns, 15.45],
] as const;

test.each(places.map(([make, height]) => ({ make, height, name: make.name })))(
	"$name retains its height and outline at both detail levels",
	({ make, height }) => {
		const full = make();
		const light = make("light");
		expect(triangleCount(flatten(light))).toBeLessThan(triangleCount(flatten(full)));
		for (const mesh of [full, light]) {
			const { min, max } = boundsOf(mesh);
			expect(max[1]).toBeCloseTo(height, 0);
			expect(min[0]).toBeLessThan(0);
			expect(max[0]).toBeGreaterThan(0);
			expect(min[2]).toBeLessThan(0);
			expect(max[2]).toBeGreaterThan(0);
			for (const part of mesh.groups) {
				expect(part.positions.every(Number.isFinite)).toBe(true);
				expect(part.normals.every(Number.isFinite)).toBe(true);
				expect(part.copies?.every(Number.isFinite) ?? true).toBe(true);
			}
			expect(drawMesh(mesh, { x: 300, y: 300, unit: 3 }).svg.length).toBeGreaterThan(100);
		}
	},
);

test("a concave block keeps its courtyard and its mapped roof height", () => {
	const building = lagoonBlocks([
		[
			1,
			13,
			null,
			[
				[0, 0],
				[12, 0],
				[12, 8],
				[6, 8],
				[6, 5],
				[0, 5],
			],
		],
	]);
	expect(boundsOf(building).max[1]).toBeCloseTo(13);
	const roof = building.groups.find((g) => g.material === "tile" && !g.copies)!;
	expect(roof.indices.length / 3).toBe(4);
});

test("blocks with missing heights, different windings and an arcade fit together", () => {
	const row = lagoonBlocks([
		[
			12,
			null,
			3,
			[
				[-15, -50],
				[-15, -41],
				[-1, -41],
				[-1, -50],
			],
		],
		[
			13,
			null,
			null,
			[
				[40, 0],
				[60, 0],
				[60, 9],
				[40, 9],
			],
		],
		[
			138803888,
			18,
			null,
			[
				[-200, 0],
				[-180, 0],
				[-180, 30],
				[-200, 30],
			],
		],
		[
			9,
			9,
			null,
			[
				[2, 55],
				[4, 55],
				[4, 55.4],
				[2, 55.4],
			],
		],
	]);
	expect(boundsOf(row).max[1]).toBe(18);
	expect(row.groups.some((g) => g.material === "enamelGreen")).toBe(true);
	expect(row.groups.some((g) => g.material === "marbleWall")).toBe(true);
});
