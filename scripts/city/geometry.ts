import { Builder, flatten, type Group } from "../../src/mesh.ts";
import type { DiveBox, DivePart, DiveWay } from "../../src/places/mesh.ts";
import { add, scale, type Vec3 } from "../../src/vec.ts";

export const paint = {
	plaster: "#ffefc9",
	tile: "#cf5341",
	copper: "#59bb9c",
	copperDark: "#247c72",
	gilt: "#ffba32",
	granite: "#dbc4a9",
	opening: "#273343",
	fort: "#bf8458",
	paving: "#e3b997",
	lawn: "#9abf49",
	iron: "#bc6441",
	ironDeck: "#764433",
	concrete: "#f3dfb8",
	roof: "#80394b",
	frame: "#214455",
	glass: "#467790",
	glassLit: "#ffc968",
	rail: "#badcce",
	door: "#963f38",
	leaf: "#4b984f",
	white: "#fff9df",
	glassPale: "#a0e7da",
	glassDeep: "#29546e",
	glassBlue: "#5899ac",
	glassAmber: "#e29243",
	glassBronze: "#eb7962",
	graniteRough: "#d49372",
	cladding: "#ffda70",
	steel: "#536a70",
	anodized: "#384454",
	person: "#ffae83",
	ironHigh: "#ef9d51",
	ironLow: "#a04634",
	lamps: "#fff4ac",
	glassGreen: "#378569",
	glassJade: "#78bb67",
	glassSilver: "#dae2cc",
	red: "#c74952",
	glassDeck: "#467790",
	glassSmoke: "#467790",
} as const;

export type Paint = keyof typeof paint;
const colours = Object.keys(paint);

export class Drawing {
	private placed: Group[] = [];
	readonly builder = new Builder();
	readonly boxes: DiveBox[] = [];
	readonly ways: DiveWay[] = [];
	readonly near: boolean;
	constructor(near: boolean) {
		this.near = near;
	}

	box(m: Paint, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) {
		this.builder.block(m, [x0, y0, z0], [x1 - x0, 0, 0], [0, y1 - y0, 0], [0, 0, z1 - z0]);
		this.boxes.push([x0, y0, z0, x1, y1, z1]);
	}

	stick(m: Paint, a: Vec3, b: Vec3, width: number) {
		this.builder.stick(m, a, b, width);
		const r = width * 0.71;
		this.boxes.push([
			Math.min(a[0], b[0]) - r,
			Math.min(a[1], b[1]) - r,
			Math.min(a[2], b[2]) - r,
			Math.max(a[0], b[0]) + r,
			Math.max(a[1], b[1]) + r,
			Math.max(a[2], b[2]) + r,
		]);
	}

	// A closed solid between two matching rings, with a fan at each end.
	solid(m: Paint, bottom: Vec3[], top: Vec3[]) {
		const centre = (ring: Vec3[]) => scale(ring.reduce(add), 1 / ring.length);
		const a = centre(bottom);
		const b = centre(top);
		for (let i = 0; i < bottom.length; i++) {
			const j = (i + 1) % bottom.length;
			this.builder.quad(m, bottom[i], bottom[j], top[j], top[i]);
			this.builder.tri(m, a, bottom[j], bottom[i]);
			this.builder.tri(m, b, top[i], top[j]);
		}
		const points = bottom.concat(top);
		const bounds = (axis: number) => points.map((p) => p[axis]);
		this.boxes.push([
			Math.min(...bounds(0)),
			Math.min(...bounds(1)),
			Math.min(...bounds(2)),
			Math.max(...bounds(0)),
			Math.max(...bounds(1)),
			Math.max(...bounds(2)),
		]);
	}

	round(m: Paint, x: number, z: number, y0: number, y1: number, r0: number, r1 = r0, sides = this.near ? 12 : 6) {
		const ring = (y: number, r: number) =>
			Array.from({ length: sides }, (_, i): Vec3 => {
				const a = (i * 2 * Math.PI) / sides;
				return [x + r * Math.sin(a), y, z + r * Math.cos(a)];
			});
		this.solid(m, ring(y0, r0), ring(y1, r1));
	}

	sign(id: number, x: number, y: number, z: number, width: number, height: number) {
		this.builder.block("letter", [x - width / 2, y, z - 0.01], [width, 0, 0], [0, height, 0], [0, 0, 0.01], id);
		this.boxes.push([x - width / 2, y, z - 0.01, x + width / 2, y + height, z + 0.01]);
	}

	// Turn a local front towards a street, keeping the standalone drawing intact.
	place(x: number, z: number, turn: number) {
		const rotate = ([a, y, b]: Vec3): Vec3 => {
			switch (turn) {
				case 1:
					return [b, y, -a];
				case 2:
					return [-a, y, -b];
				case 3:
					return [-b, y, a];
				default:
					return [a, y, b];
			}
		};
		const point = (p: Vec3) => add(rotate(p), [x, 0, z]);
		const result = new Drawing(this.near);
		result.placed = flatten(this.builder.done()).groups.map((group) => {
			const transform = (values: number[], fn: (p: Vec3) => Vec3) => {
				const output: number[] = [];
				for (let i = 0; i < values.length; i += 3) output.push(...fn([values[i], values[i + 1], values[i + 2]]));
				return output;
			};
			return { ...group, positions: transform(group.positions, point), normals: transform(group.normals, rotate) };
		});
		for (const box of this.boxes) {
			const a = point(box.slice(0, 3) as Vec3);
			const b = point(box.slice(3) as Vec3);
			result.boxes.push([Math.min(a[0], b[0]), a[1], Math.min(a[2], b[2]), Math.max(a[0], b[0]), b[1], Math.max(a[2], b[2])]);
		}
		for (const way of this.ways) result.way(point(way.start), point(way.end));
		return result;
	}

	way(start: Vec3, end: Vec3) {
		this.ways.push({ start, end, radius: 0.35 });
	}

	parts(block: string, offset: Vec3, additions: Drawing[] = []): DivePart[] {
		const groups = flatten({ groups: [...this.builder.done().groups, ...additions.flatMap((item) => item.placed.concat(item.builder.done().groups))] }).groups;
		return [0, 1].flatMap((material) => {
			const positions: number[] = [];
			const normals: number[] = [];
			const uv: number[] = [];
			const indices: number[] = [];
			for (const group of groups) {
				if (Number(group.material === "letter") !== material) continue;
				const first = positions.length / 3;
				for (const i of group.indices) indices.push(first + i);
				for (let k = 0; k < group.positions.length; k += 3) {
					const point: Vec3 = [group.positions[k], group.positions[k + 1], group.positions[k + 2]];
					const normal: Vec3 = [group.normals[k], group.normals[k + 1], group.normals[k + 2]];
					positions.push(...add(point, offset));
					normals.push(...normal);
					const tile = material ? group.shades[k / 3] : colours.indexOf(group.material);
					if (tile < 0) throw new Error(group.material);
					// Match the paint on opposite road edges as well as their geometry.
					const road = group.material === "anodized" || group.material === "white" || group.material === "opening";
					const u = road ? Math.abs(point[0]) : Math.abs(normal[0]) > 0.5 ? -point[2] : point[0];
					const v = road ? Math.abs(point[2]) : Math.abs(normal[1]) > 0.5 ? point[2] : -point[1];
					const span = material ? 4 : 8;
					const corner = (k / 3) % 4;
					const sash = group.material === "glass" || group.material === "glassLit" || group.material === "glassDeck" || group.material === "glassSmoke";
					const right = corner === 1 || corner === 2;
					const lettering = material && (k / 3) % 24 < 4;
					const s = material ? (lettering && right ? 0.99 : 0.01) : sash ? (right ? 0.9 : 0.1) : 0.5 + 0.36 * Math.sin(u * 0.72 + v * 0.33);
					const t = material ? (lettering && corner < 2 ? 0.99 : 0.01) : sash ? (corner < 2 ? 0.9 : 0.1) : 0.5 + 0.36 * Math.sin(v * 0.74 - u * 0.15);
					uv.push(((tile % span) + s) / span, (Math.floor(tile / span) + t) / (material ? 2 : span));
				}
			}
			if (!indices.length) return [];
			if (positions.length > 65535 * 3) throw new Error(`Too many vertices in ${block}`);
			return [
				{
					block,
					material,
					water: false,
					positions: Float32Array.from(positions),
					normals: Float32Array.from(normals),
					uv: Float32Array.from(uv),
					indices: Uint16Array.from(indices),
				},
			];
		});
	}
}
