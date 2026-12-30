// Domes of any outline, turned round an upright axis: shallow, pointed, ribbed, lobed or twisted like an onion, patterned in two materials, or a part turn only.
import type { MaterialName } from "../materials.ts";
import type { Builder } from "../mesh.ts";
import type { Detail } from "../types.ts";
import type { Vec3 } from "../vec.ts";

/** An outline as [radius, height] going up. */
export type Profile = readonly (readonly [number, number])[];

/** A smooth curve through a few measured points of an outline, `steps` pieces to each gap. */
export function curve(points: Profile, steps = 4): [number, number][] {
	const at = (i: number): readonly [number, number] => points[Math.max(0, Math.min(points.length - 1, i))]!;
	const out: [number, number][] = [];
	for (let i = 0; i + 1 < points.length; i++)
		for (let k = 0; k < steps; k++) {
			const t = k / steps;
			const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
			const spline = (j: 0 | 1): number => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
			out.push([Math.max(0, spline(0)), spline(1)]);
		}
	const [r, y] = at(points.length - 1);
	out.push([r, y]);
	return out;
}

export interface Dome {
	/** How many pieces round the whole turn, in the full model. */
	segs?: number;
	/** The part of the turn that is built, in radians from +z towards +x: left out, all of it. */
	sweep?: readonly [number, number];
	/** Ribs running up the outline, evenly round. */
	ribs?: { material: MaterialName; count: number; width: number; depth: number; turn?: number };
	/** Swellings round the dome, as on an onion: how many, how deep as a share of the radius, and how far they wind from foot to head, in radians. */
	lobes?: { count: number; depth: number; twist?: number };
	/** A material for each cell, by its row and column, in place of the one material: stripes, checks, zigzags. */
	paint?: (row: number, col: number) => MaterialName;
	shade?: (row: number, col: number) => number;
}

/** A dome or any turned body with its outline given, standing on the axis at (x, z). */
export function dome(out: Builder, material: MaterialName, profile: Profile, x: number, z: number, detail: Detail, options: Dome = {}): void {
	const full = detail === "full";
	const { sweep, ribs, lobes, paint, shade } = options;
	const [from, to] = sweep ?? [0, Math.PI * 2];
	const turn = (to - from) / (Math.PI * 2);
	const wanted = full ? (options.segs ?? 48) : Math.min(12, options.segs ?? 12);
	const round = Math.max(3, Math.round((lobes && full ? Math.max(wanted, lobes.count * 8) : wanted) * turn));
	const rise = profile.at(-1)![1] - profile[0]![1] || 1;
	const point = (r: number, y: number, a: number): Vec3 => {
		let far = r;
		if (lobes) {
			const wind = ((lobes.twist ?? 0) * (y - profile[0]![1])) / rise;
			far *= 1 + lobes.depth * (Math.abs(Math.sin((lobes.count * (a + wind)) / 2)) - 0.6);
		}
		return [x + far * Math.sin(a), y, z + far * Math.cos(a)];
	};
	const rows = profile.map(([r, y]) => Array.from({ length: round + (sweep ? 1 : 0) }, (_, c): Vec3 => point(r, y, from + ((to - from) * c) / round)));
	if (paint)
		for (let i = 0; i + 1 < rows.length; i++)
			for (let c = 0; c < round; c++) {
				const next = sweep ? c + 1 : (c + 1) % round;
				out.quad(paint(i, c), rows[i]![c]!, rows[i]![next]!, rows[i + 1]![next]!, rows[i + 1]![c]!, shade?.(i, c) ?? 1);
			}
	else out.skin(material, rows, { closed: !sweep, ...(shade ? { shade } : {}) });
	if (!ribs) return;
	const count = full ? ribs.count : Math.min(ribs.count, 8);
	for (let k = 0; k < count; k++) {
		const a = (ribs.turn ?? 0) + (k / count) * Math.PI * 2;
		if (sweep && (a < from - 1e-6 || a > to + 1e-6)) continue;
		const step = full ? 1 : 2;
		for (let i = 0; i + 1 < profile.length; i += step) {
			const [p, q] = [profile[i]!, profile[Math.min(profile.length - 1, i + step)]!];
			const lift = ribs.depth * 0.35;
			out.stick(ribs.material, point(p[0] + lift, p[1], a), point(q[0] + lift, q[1], a), ribs.width, ribs.depth, [Math.cos(a), 0, -Math.sin(a)]);
		}
	}
}
