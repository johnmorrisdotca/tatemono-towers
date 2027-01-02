import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { MaterialName } from "../materials.ts";
import { hash } from "../vec.ts";

type Point = [number, number];
type Plan = [number, number | null, number | null, Point[]];

const turn = (a: Point, b: Point, c: Point) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

// Put the outside of each wall to the right of the walk around the footprint.
function outline(points: Point[]): Point[] {
	const kept = points.filter((p, i) => {
		const next = points[(i + 1) % points.length]!;
		return Math.hypot(next[0] - p[0], next[1] - p[1]) > 0.08;
	});
	const signed = kept.reduce((sum, p, i) => sum + turn([0, 0], p, kept[(i + 1) % kept.length]!), 0);
	return signed > 0 ? kept : kept.reverse();
}

function roof(b: Builder, plan: Point[], height: number) {
	const ring = [...plan];
	const at = (p: Point, y: number): Vec3 => [p[0], y, p[1]];
	while (ring.length >= 3) {
		const i = ring.findIndex((p, j) => {
			const a = ring[(j + ring.length - 1) % ring.length]!;
			const c = ring[(j + 1) % ring.length]!;
			return turn(a, p, c) > 0.0001 && !ring.some((q) => q !== p && q !== a && q !== c && turn(a, p, q) >= 0 && turn(p, c, q) >= 0 && turn(c, a, q) >= 0);
		});
		if (i < 0) break;
		const a = ring[(i + ring.length - 1) % ring.length]!;
		const p = ring[i]!;
		const c = ring[(i + 1) % ring.length]!;
		b.tri("tile", at(a, height), at(c, height), at(p, height));
		b.tri("graniteDark", at(a, -2), at(p, -2), at(c, -2));
		ring.splice(i, 1);
	}
}

const walls: MaterialName[] = ["plaster", "veniceOchre", "veniceRose", "veniceCream"];

function front(b: Builder, a: Point, c: Point, height: number, levels: number, seed: number, arcade: boolean) {
	const length = Math.hypot(c[0] - a[0], c[1] - a[1]);
	const x = (c[0] - a[0]) / length,
		z = (c[1] - a[1]) / length;
	const at = (u: number, y: number, d: number): Vec3 => [a[0] + u * x + d * z, y, a[1] + u * z - d * x];
	const across = (u: number): Vec3 => [u * x, 0, u * z];
	const block = (m: MaterialName, u: number, y: number, d: number, width: number, h: number, deep: number) =>
		b.block(m, at(u, y, d), across(width), [0, h, 0], [z * deep, 0, -x * deep]);
	const close = Math.hypot((a[0] + c[0]) / 2 + 20, (a[1] + c[1]) / 2 + 48) < 42;
	const wall = arcade ? "marbleShade" : walls[seed % walls.length]!;
	b.pane(wall, at(length, -2, 0), across(-length), [0, height + 2, 0]);
	if (length < 1.5) return;
	if (close || arcade || length > 6) block("tile", 0, height - 0.24, 0, length, 0.24, 0.26);

	const columns = Math.max(1, Math.round(length / (arcade ? 3.4 : close ? 3.25 : 5)));
	const gap = length / columns;
	const rise = height / levels;
	if (close || arcade) block("limestone", 0, 0, 0, length, 0.28, 0.14);
	for (let col = 0; col < columns; col++) {
		const u = gap * (col + 0.5);
		const width = Math.min(arcade ? 2.3 : 1.08, gap * 0.66);
		for (let row = 0; row < levels; row++) {
			const y = rise * row + (row ? 0.72 : 0.13);
			const h = Math.max(0.25, rise - (row ? 1.39 : 0.8));
			const door = row === 0 && col === 0 && !arcade;
			const left = u - width / 2;
			const light = hash(seed, col, row) > 0.86;
			const glass = door ? "door" : light ? "glassLit" : "opening";
			b.pane(glass, at(left + width, y, 0.023), across(-width), [0, h, 0]);
			if (!close && !arcade) continue;
			const stone = arcade ? "marbleWall" : "limestone";
			if (close || row === 0) block(stone, left - 0.1, y - 0.09, 0, width + 0.2, 0.12, 0.18);
			for (const side of [-1, 1]) {
				const edge = u + side * (width / 2 + 0.06);
				if (row === 0 || close) block(stone, edge - 0.06, y, 0, 0.12, h, 0.16);
				if (close && row && !arcade && gap > 2.35) {
					block("enamelGreen", edge + side * 0.31 - 0.25, y, 0.04, 0.5, h, 0.09);
				}
			}
			if ((arcade && row === 0) || (close && row === 1)) {
				const crown = y + h + 0.48;
				for (const side of [-1, 1]) {
					const edge = u + (side * width) / 2;
					const spring = at(edge, y + h, 0.11);
					const knee = at(u + side * width * 0.29, y + h + 0.32, 0.11);
					const top = at(u, crown, 0.11);
					const corner = at(edge, y + h, 0.022);
					const mid = at(u, y + h, 0.022);
					const peak = at(u, crown, 0.022);
					b.tri(glass, side < 0 ? mid : corner, side < 0 ? corner : mid, peak);
					const bend = at(u + side * width * 0.29, y + h + 0.32, 0.022);
					b.tri(glass, corner, side < 0 ? peak : bend, side < 0 ? bend : peak);
					b.stick(stone, spring, knee, 0.16, 0.15);
					b.stick(stone, knee, top, 0.16, 0.15);
				}
			} else if (close) block(stone, left - 0.1, y + h, 0, width + 0.2, 0.14, 0.17);
			if (close && row === 1 && col % 4 === 0 && !arcade) {
				block(stone, left - 0.44, y - 0.2, 0, width + 0.88, 0.18, 0.84);
				block("blackMetal", left - 0.44, y + 0.85, 0.79, width + 0.88, 0.06, 0.07);
				for (let j = 0; j <= 7; j++) block("blackMetal", left - 0.44 + ((width + 0.88) * j) / 7, y, 0.79, 0.04, 0.85, 0.05);
			}
		}
	}
	if (close && length > 6 && !arcade) {
		block("tile", length * 0.46, height, -0.64, 0.55, 1.2, 0.5);
		block("limestone", length * 0.46 - 0.1, height + 1.2, -0.74, 0.75, 0.11, 0.7);
	}
}

/**
 * A district in metres. Each row gives the way number, mapped height, storeys
 * and an outline in metres east and south. Missing heights are estimates.
 *
 * @param blocks - The plans, each with its way number, height, storeys and footprint.
 * @returns The district as a mesh in metres.
 * @example
 * ```ts
 * import { lagoonBlocks } from "@johnmorrisdotca/tatemono-towers/places/venice";
 * const district = lagoonBlocks([[1, 12, 3, [[0, 0], [8, 0], [8, 6], [0, 6]]]]);
 * console.log(district.groups.length);
 * ```
 */
export function lagoonBlocks(blocks: Plan[]): Mesh {
	const b = new Builder();
	for (const [id, height, floors, points] of blocks) {
		const plan = outline(points);
		const levels = floors ?? (height ? Math.max(1, Math.round(height / 3.6)) : 3 + (id % 2));
		const top = height ?? levels * 3.6 + 0.6;
		const arcade = id === 138803888 || id === 410344923 || id === 206333242;
		roof(b, plan, top);
		for (let i = 0; i < plan.length; i++) {
			front(b, plan[i]!, plan[(i + 1) % plan.length]!, top, levels, id, arcade);
		}
	}
	return b.done();
}
