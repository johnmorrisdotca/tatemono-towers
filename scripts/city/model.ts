import type { DiveBox, DiveMesh } from "../../src/places/mesh.ts";
import { add, type Vec3 } from "../../src/vec.ts";
import { building, type Design, type House } from "./buildings.ts";
import { Drawing } from "./geometry.ts";
import { furniture, park, square, streets, yard } from "./streets.ts";

export const plan = [
	["row", "shop", "school", "flats"],
	["market", "park", "office", "cinema"],
	["shop", "flats", "square", "shop"],
	["school", "row", "market", "station"],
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

// The four sides run clockwise from +z. A pair shares the street frontage.
type Side = House | [House, House];
const blocks: Record<string, [Side, Side, Side, Side]> = {
	"0,0": [["row", "shop"], "flats", "school", "row"],
	"1,0": ["shop", "row", ["row", "flats"], "shop"],
	"2,0": ["school", "shop", "flats", "row"],
	"3,0": ["flats", "row", ["shop", "row"], "flats"],
	"0,1": ["market", "flats", ["row", "row"], "shop"],
	"2,1": ["office", "row", ["flats", "shop"], "flats"],
	"3,1": ["cinema", "shop", "school", "row"],
	"0,2": ["shop", "row", "flats", "flats"],
	"1,2": ["flats", "shop", ["row", "shop"], "row"],
	"0,3": ["school", "flats", "shop", "row"],
	"1,3": [["row", "flats"], "shop", "office", "flats"],
	"2,3": ["market", "row", "flats", "shop"],
	"3,2": ["shop", "flats", ["row", "shop"], "row"],
};

export function draw(near: boolean) {
	const mesh: DiveMesh = { groups: [], boxes: [], ways: [], materials, credit };
	const buildings = new Map<string, Drawing>();
	const designs = new Map<string, Design>();
	for (const [row, line] of plan.entries())
		for (const [col, kind] of line.entries()) {
			const key = `${col},${row}`;
			const offset: Vec3 = [col * 36 - 54, 0, row * 36 - 54];
			const ground = new Drawing(near);
			streets(ground);
			const lot = new Drawing(near);
			const parts = [lot];
			const index = row * 4 + col;
			parts.push(...furniture(near, index, kind));
			const seen = new Set<House>();
			function addHouse(kind: House, turn: number, along: number, w: number, d: number, front: number) {
				const serial = buildings.size;
				const suffix = seen.has(kind) ? `-${turn}` : "";
				const name = `${kind}-${col}-${row}${suffix}`;
				seen.add(kind);
				const through = kind === "shop" && (key === "1,0" || key === "0,2") && turn === 0;
				const design = { kind, w, d, serial, through, turn, key, front, along };
				const house = new Drawing(near);
				building(house, design);
				buildings.set(name, house);
				designs.set(name, design);
				const distance = front - d;
				const x = [along, distance, -along, -distance][turn];
				const z = [distance, -along, -distance, along][turn];
				parts.push(house.place(x, z, turn));
			}
			if (kind === "park") park(lot);
			else if (kind === "square") square(lot);
			else if (kind === "station") addHouse(kind, 0, 0, 5, 3, 3);
			else {
				yard(lot, index);
				for (const [turn, side] of blocks[key].entries()) {
					const narrow = turn % 2 === 1;
					const front = 10.25 + ((index + turn) % 4) * 0.25;
					const d = (front - (narrow ? 4.15 : 4.25)) / 2;
					if (Array.isArray(side)) {
						const gap = 0.65 + 0.15 * (index % 3);
						const mid = index % 2 ? -0.4 : 0.4;
						const edge = 9.8;
						for (const [i, type] of side.entries()) {
							const a = i === 0 ? -edge : mid + gap;
							const b = i === 0 ? mid - gap : edge;
							addHouse(type, turn, (a + b) / 2, (b - a) / 2, d, front);
						}
					} else {
						const w = narrow ? 3.25 + (index % 3) * 0.15 : 8.7 + ((index + turn) % 4) * 0.35;
						addHouse(side, turn, 0, w, d, front);
					}
				}
			}
			for (const part of [ground, ...parts]) {
				for (const box of part.boxes) mesh.boxes.push(box.map((x, i) => x + offset[i % 3]) as DiveBox);
				for (const { start, end, radius } of part.ways) mesh.ways.push({ start: add(start, offset), end: add(end, offset), radius });
			}
			mesh.groups.push(...ground.parts(key, offset, parts));
		}
	for (let x = -72; x <= 72; x += 36) {
		const edge = Math.abs(x) === 72 ? Math.sign(x) * 70 : x;
		mesh.ways.push({ start: [edge, 1.4, -72], end: [edge, 1.4, 72], radius: 0.35 });
		mesh.ways.push({ start: [-72, 1.4, edge], end: [72, 1.4, edge], radius: 0.35 });
	}
	return { mesh, buildings, designs };
}
