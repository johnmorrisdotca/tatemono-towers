import type { DiveBox, DiveMesh } from "../../src/places/mesh.ts";
import { add, type Vec3 } from "../../src/vec.ts";
import { building, type House } from "./buildings.ts";
import { Drawing } from "./geometry.ts";
import { park, square, streets } from "./streets.ts";

export const plan = [
	["row", "shop", "school", "flats"],
	["market", "park", "office", "cinema"],
	["shop", "flats", "square", "station"],
	["school", "row", "market", "shop"],
] as const;

export const materials: DiveMesh["materials"] = [
	{ color: "#ffffff", roughness: 0.84, metalness: 0, map: 0 },
	{ color: "#ffffff", roughness: 0.72, metalness: 0, map: 1 },
];
export const credit = {
	maker: "Tatemono Towers",
	title: "The Sunken City",
	page: "https://github.com/johnmorrisdotca/tatemono-towers",
	licence: "MIT",
	licenceUrl: "https://github.com/johnmorrisdotca/tatemono-towers/blob/main/LICENSE",
	changes: "Original design, built in metres with two levels of detail.",
};

export function draw(near: boolean) {
	const mesh: DiveMesh = { groups: [], boxes: [], ways: [], materials, credit };
	const buildings = new Map<string, Drawing>();
	const seen = new Map<House, number>();
	for (const [row, line] of plan.entries())
		for (const [col, kind] of line.entries()) {
			const key = `${col},${row}`;
			const offset: Vec3 = [col * 36 - 54, 0, row * 36 - 54];
			const ground = new Drawing(near);
			streets(ground);
			const lot = new Drawing(near);
			if (kind === "park") park(lot);
			else if (kind === "square") square(lot);
			else {
				const variant = seen.get(kind) ?? 0;
				building(lot, kind, variant);
				seen.set(kind, variant + 1);
				buildings.set(`${kind}-${col}-${row}`, lot);
			}
			for (const part of [ground, lot]) {
				for (const box of part.boxes) mesh.boxes.push(box.map((x, i) => x + offset[i % 3]) as DiveBox);
				for (const { start, end, radius } of part.ways) mesh.ways.push({ start: add(start, offset), end: add(end, offset), radius });
			}
			mesh.groups.push(...lot.parts(key, offset, ground));
		}
	for (let x = -72; x <= 72; x += 36) {
		const edge = Math.abs(x) === 72 ? Math.sign(x) * 70 : x;
		mesh.ways.push({ start: [edge, 1.4, -72], end: [edge, 1.4, 72], radius: 0.35 });
		mesh.ways.push({ start: [-72, 1.4, edge], end: [72, 1.4, edge], radius: 0.35 });
	}
	return { mesh, buildings };
}
