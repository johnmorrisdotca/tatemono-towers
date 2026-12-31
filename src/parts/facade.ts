// The parts of a tall building's face: a curtain wall of panes, mullions and floor lines, the recessed floors where the plant is, roofs, and masts.
import type { MaterialName } from "../materials.ts";
import type { Builder } from "../mesh.ts";
import type { Detail } from "../types.ts";
import { add, cross, dot, hash, scale, sub, unit, type Vec3 } from "../vec.ts";
import { outward, type Plan } from "./plan.ts";

export interface Wall {
	/** The outline at the foot of the wall. */
	plan: Plan;
	/** The outline at its head, with as many corners: left out, the wall is upright. */
	top?: Plan;
	from: number;
	to: number;
	/** How high a floor is, and how wide a pane, in metres. The floors are fitted exactly between `from` and `to`. */
	floor: number;
	bay: number;
	glass: MaterialName;
	/** The upright ribs between panes: their width and how far they stand out. */
	mullion?: { material: MaterialName; width: number; depth: number; every?: number };
	/** The line at each floor: its height and how far it stands out. */
	band?: { material: MaterialName; height: number; depth: number };
	/** Ribs standing further out, every so many bays. */
	fin?: { material: MaterialName; width: number; depth: number; every: number };
	/** Which edges to leave bare, by their number in the plan. */
	skip?: (edge: number) => boolean;
	/** How much the panes differ in tone, and which lot of differences. */
	vary?: number;
	seed?: number;
	/** How light each side stands, by its number in the plan: a side down in a hollow of the building sees less of the sky. */
	tint?: (edge: number) => number;
	/** The light form alone, as flat stripes: floor lines `rows` metres apart and ribs `columns` metres apart. */
	far?: Far & { rows?: number; columns?: number };
	detail: Detail;
}

/** How a wall looks from far off: two flat colours, the line taking `share` of each repeat. */
export interface Far {
	glass: MaterialName;
	line: MaterialName;
	share?: number;
}

const between = (a: Vec3, b: Vec3, t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/**
 * A flat face, from its two corners at the foot to its two at the head, cut into so many floor lines and ribs that lie in it and never over it, so that a flat
 * drawing sorts them without a slip.
 */
export function striped(out: Builder, [a, b, c, d]: readonly [Vec3, Vec3, Vec3, Vec3], far: Far, rows: number, columns = 0, shade = 1): void {
	const { glass, line, share = 0.3 } = far;
	const at = (u: number, v: number): Vec3 => between(between(a, b, u), between(d, c, u), v);
	const piece = (material: MaterialName, u0: number, u1: number, v0: number, v1: number): void => out.quad(material, at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1), shade);
	const [tall, wide] = [rows || 1, columns || 1];
	for (let r = 0; r < tall; r++) {
		const sill = rows ? (r + share) / tall : 0;
		if (rows) piece(line, 0, 1, r / tall, sill);
		for (let k = 0; k < wide; k++) {
			const jamb = columns ? (k + 1 - share) / wide : 1;
			piece(glass, k / wide, jamb, sill, (r + 1) / tall);
			if (columns) piece(line, jamb, (k + 1) / wide, sill, (r + 1) / tall);
		}
	}
}

/**
 * Panes, ribs and floor lines over every side of an outline. In the light form the panes are a few tall sheets to each side and the floor lines one in many,
 * so that it reads the same from far off.
 */
export function curtainWall(out: Builder, wall: Wall): void {
	const { from, to, detail, glass, mullion, band, fin, vary = 0.04, seed = 1 } = wall;
	const full = detail === "full";
	const low = outward(wall.plan);
	const high = wall.top ? outward(wall.top) : low;
	const floors = Math.max(1, Math.round((to - from) / wall.floor));
	const step = full ? 1 : Math.max(1, Math.round(floors / Math.max(1, Math.round((to - from) / 55))));
	const lines = full ? 1 : Math.max(1, Math.round(90 / wall.floor));
	for (let edge = 0; edge < low.length; edge++) {
		if (wall.skip?.(edge)) continue;
		const next = (edge + 1) % low.length;
		const a0: Vec3 = [low[edge]![0], from, low[edge]![1]];
		const b0: Vec3 = [low[next]![0], from, low[next]![1]];
		const a1: Vec3 = [high[edge]![0], to, high[edge]![1]];
		const b1: Vec3 = [high[next]![0], to, high[next]![1]];
		const long = Math.max(Math.hypot(b0[0] - a0[0], b0[2] - a0[2]), Math.hypot(b1[0] - a1[0], b1[2] - a1[2]));
		// a sliver of a side is not seen from far off
		if (long < (full ? 0.05 : 5)) continue;
		const bays = full ? Math.max(1, Math.round(long / wall.bay)) : 1;
		const corner = (t: number, u: number): Vec3 => between(between(a0, a1, t), between(b0, b1, t), u);
		const faceOut = unit(cross(sub(b0, a0), sub(a1, a0)));
		if (!full && wall.far) {
			const { rows, columns } = wall.far;
			const count = (size: number, apart?: number): number => (apart ? Math.max(1, Math.round(size / apart)) : 0);
			striped(out, [a0, b0, b1, a1], wall.far, count(to - from, rows), count(long, columns), wall.tint?.(edge) ?? 1);
			continue;
		}
		for (let f = 0; f < floors; f += step) {
			const [t0, t1] = [f / floors, Math.min(1, (f + step) / floors)];
			for (let j = 0; j < bays; j++) {
				const p = corner(t0, j / bays);
				const tone = (1 - vary / 2 + vary * hash(seed + edge * 37, j, f)) * (wall.tint?.(edge) ?? 1);
				const across = sub(corner(t0, (j + 1) / bays), p);
				const up = sub(corner(t1, j / bays), p);
				if (full) out.pane(glass, p, across, up, tone);
				else out.sheet(glass, p, across, up, tone);
			}
		}
		if (band)
			for (let f = 0; f <= floors; f += lines) {
				const t = f / floors;
				if (band.depth < 0.15) {
					// a line that hardly stands out is a strip, not a box
					const lift = scale(faceOut, band.depth);
					const rise: Vec3 = [0, band.height, 0];
					const a = sub(add(corner(t, 0), lift), scale(rise, from === 0 && f === 0 ? 0 : 0.5));
					out.pane(band.material, a, sub(corner(t, 1), corner(t, 0)), rise);
					continue;
				}
				// the lowest line of a wall that stands on the ground sits on it, not half in it
				const lift = add(scale(faceOut, band.depth / 2), [0, from === 0 && f === 0 ? band.height / 2 : 0, 0]);
				out.stick(band.material, add(corner(t, 0), lift), add(corner(t, 1), lift), band.depth, band.height);
			}
		const rib = (u: number, kind: { material: MaterialName; width: number; depth: number }): void => {
			out.rib(kind.material, corner(0, u), corner(1, u), kind.width, kind.depth, faceOut);
		};
		// the rib at the far end of a side is the first of the next
		if (mullion && full) for (let j = 0; j < bays; j += mullion.every ?? 1) rib(j / bays, mullion);
		// far off, one rib at a corner keeps the edge
		else if (mullion) rib(0, mullion);
		if (fin && full) for (let j = fin.every / 2; j < bays; j += fin.every) rib(j / bays, fin);
	}
}

/** A flat roof or floor over an outline that can be seen whole from its middle, `thick` metres down from `y`. */
export function deck(out: Builder, material: MaterialName, plan: Plan, y: number, thick = 0.5, shade = 1): void {
	out.prism(material, plan, y - thick, y, { shade });
}

/** A band of floors set back and louvred, where a tall building keeps its plant: the dark wall behind, and the blades across it. */
export function louvres(
	out: Builder,
	plan: Plan,
	from: number,
	to: number,
	detail: Detail,
	materials: { back: MaterialName; blade: MaterialName },
	recess = 0.7,
	/** Upright ribs carried across the blades, so many metres apart. */
	ribs?: { material: MaterialName; width: number; depth: number; bay: number },
): void {
	const round = outward(plan);
	const cx = round.reduce((sum, p) => sum + p[0], 0) / round.length;
	const cz = round.reduce((sum, p) => sum + p[1], 0) / round.length;
	const inner = round.map(([x, z]) => {
		const far = Math.hypot(x - cx, z - cz) || 1;
		return [x - ((x - cx) / far) * recess, z - ((z - cz) / far) * recess] as const;
	});
	out.prism(materials.back, detail === "full" ? inner : round, from, to, { top: false });
	if (detail !== "full") return;
	const blades = Math.max(3, Math.round((to - from) / 1.1));
	for (let k = 0; k <= blades; k++) {
		const y = from + ((to - from) * k) / blades;
		for (let i = 0; i < round.length; i++) {
			const [a, b] = [round[i]!, round[(i + 1) % round.length]!];
			out.stick(materials.blade, [a[0], y, a[1]], [b[0], y, b[1]], 0.6, 0.45);
		}
	}
	if (!ribs) return;
	for (let i = 0; i < round.length; i++) {
		const [a, b] = [round[i]!, round[(i + 1) % round.length]!];
		const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
		const bays = Math.max(1, Math.round(long / ribs.bay));
		const faceOut = unit([b[1] - a[1], 0, a[0] - b[0]]);
		const way: Vec3 = dot(faceOut, [a[0] - cx, 0, a[1] - cz]) < 0 ? scale(faceOut, -1) : faceOut;
		for (let j = 0; j < bays; j++) {
			const [x, z] = [a[0] + ((b[0] - a[0]) * j) / bays, a[1] + ((b[1] - a[1]) * j) / bays];
			out.rib(ribs.material, [x, from, z], [x, to, z], ribs.width, ribs.depth, way);
		}
	}
}

/** A mast or a spire: [radius, height] going up, round, with a ring at each step of its width. */
export function mast(
	out: Builder,
	material: MaterialName,
	profile: readonly (readonly [number, number])[],
	x: number,
	z: number,
	detail: Detail,
	sides = 16,
): void {
	out.turned(material, profile, x, z, detail === "full" ? sides : 6);
	if (detail !== "full") return;
	for (let i = 1; i + 1 < profile.length; i++) {
		const [radius, y] = profile[i]!;
		if (profile[i - 1]![0] > radius + 0.05)
			out.turned(
				material,
				[
					[radius, y],
					[radius * 1.35, y + 0.15],
					[radius, y + 0.3],
				],
				x,
				z,
				sides,
			);
	}
}

/**
 * A round lattice: posts from level to level round a changing circle, rings, and diagonals both ways. `radius` gives the circle at a height and `turn` where
 * its first post stands.
 */
export function roundLattice(
	out: Builder,
	material: MaterialName,
	options: {
		radius: (y: number) => number;
		levels: readonly number[];
		posts: number;
		thick: (y: number) => number;
		turn?: number;
		x?: number;
		z?: number;
		diagonals?: boolean;
		rings?: boolean;
	},
): void {
	const { radius, levels, posts, thick, turn = 0, x = 0, z = 0, diagonals = true, rings = true } = options;
	const point = (y: number, i: number): Vec3 => {
		const a = turn + (i / posts) * Math.PI * 2;
		return [x + radius(y) * Math.sin(a), y, z + radius(y) * Math.cos(a)];
	};
	for (let k = 0; k + 1 < levels.length; k++) {
		const [y0, y1] = [levels[k]!, levels[k + 1]!];
		for (let i = 0; i < posts; i++) {
			out.stick(material, point(y0, i), point(y1, i), thick(y0));
			if (rings) out.stick(material, point(y1, i), point(y1, i + 1), thick(y1) * 0.7);
			if (!diagonals) continue;
			out.stick(material, point(y0, i), point(y1, i + 1), thick(y0) * 0.55);
			out.stick(material, point(y0, i + 1), point(y1, i), thick(y0) * 0.55);
		}
	}
}
