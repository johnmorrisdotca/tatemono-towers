// Outlines seen from above, as [x, z] corners in metres, going round so that the walls on them face outward (x to the right, z towards the viewer).
import type { Vec3 } from "../vec.ts";

export type Point = readonly [number, number];
export type Plan = readonly Point[];

/** The plan, going the way that faces its walls outward. */
export function outward(plan: Plan): Plan {
	let area = 0;
	plan.forEach(([ax, az], i) => {
		const [bx, bz] = plan[(i + 1) % plan.length]!;
		area += ax * bz - bx * az;
	});
	return area < 0 ? plan : [...plan].reverse();
}

export const rect = (width: number, depth: number, x = 0, z = 0): Plan =>
	outward([
		[x - width / 2, z - depth / 2],
		[x + width / 2, z - depth / 2],
		[x + width / 2, z + depth / 2],
		[x - width / 2, z + depth / 2],
	]);

/** A regular polygon: `turn` is the angle of its first corner from +z, in radians. */
export const ring = (sides: number, radius: number, turn = 0, x = 0, z = 0): Plan =>
	outward(
		Array.from(
			{ length: sides },
			(_, i): Point => [x + radius * Math.sin(turn + (i / sides) * Math.PI * 2), z + radius * Math.cos(turn + (i / sides) * Math.PI * 2)],
		),
	);

/** A square or a rectangle with its corners cut off, `cut` metres along each side. */
export const chamfered = (width: number, depth: number, cut: number): Plan => {
	const [w, d] = [width / 2, depth / 2];
	return outward([
		[-w + cut, d],
		[w - cut, d],
		[w, d - cut],
		[w, -d + cut],
		[w - cut, -d],
		[-w + cut, -d],
		[-w, -d + cut],
		[-w, d - cut],
	]);
};

export const scaled = (plan: Plan, by: number): Plan => plan.map(([x, z]): Point => [x * by, z * by]);

export const turned = (plan: Plan, angle: number): Plan =>
	plan.map(([x, z]): Point => [x * Math.cos(angle) + z * Math.sin(angle), z * Math.cos(angle) - x * Math.sin(angle)]);

export const at = (plan: Plan, y: number): Vec3[] => plan.map(([x, z]): Vec3 => [x, y, z]);
