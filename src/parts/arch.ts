// A bay of wall with an arched opening in it, and an arcade of such bays along a line of points.
import type { MaterialName } from "../materials.ts";
import type { Builder } from "../mesh.ts";
import type { Detail } from "../types.ts";
import { add, cross, scale, sub, unit, type Vec3 } from "../vec.ts";

/** `keel` is the pointed arch of Persia and India, whose flanks leave the spring rounded and run nearly straight to the point. */
export type ArchKind = "round" | "pointed" | "keel" | "horseshoe" | "ogee";

/** The head of an arch, from its left spring to its right: [across, up] from the middle of the springing line. A round arch rises half its width, whatever `rise` says. */
export function archHead(kind: ArchKind, width: number, rise: number, steps = 12): [number, number][] {
	const half = width / 2;
	const side = (t: number): [number, number] => {
		// t runs from the spring (0) to the crown (1) on the left
		if (kind === "round") return [-half * Math.cos((t * Math.PI) / 2), half * Math.sin((t * Math.PI) / 2)];
		if (kind === "horseshoe") {
			const a = -0.35 + t * (Math.PI / 2 + 0.35);
			return [-half * Math.cos(a) * 1.06, ((Math.sin(a) + 0.34) / 1.34) * rise];
		}
		const bend = (p0: [number, number], p1: [number, number], p2: [number, number], p3: [number, number]): [number, number] => {
			const u = 1 - t;
			return [0, 1].map((k) => u * u * u * p0[k]! + 3 * u * u * t * p1[k]! + 3 * u * t * t * p2[k]! + t * t * t * p3[k]!) as [number, number];
		};
		if (kind === "keel") return bend([-half, 0], [-half, rise * 0.55], [-half * 0.6, rise * 0.7], [0, rise]);
		if (kind === "ogee") return bend([-half, 0], [-half, rise * 0.8], [-half * 0.05, rise * 0.5], [0, rise]);
		return bend([-half, 0], [-half, rise * 0.55], [-half * 0.55, rise * 0.85], [0, rise]);
	};
	const left = Array.from({ length: steps + 1 }, (_, i) => side(i / steps));
	return [...left, ...left.slice(0, -1).reverse().map(([u, v]): [number, number] => [-u, v])];
}

export interface Arch {
	kind?: ArchKind;
	/** The opening's width; its sill and its spring above the foot of the wall; how far its head rises above the spring. */
	width: number;
	sill?: number;
	spring: number;
	rise?: number;
	/** How high the wall goes above the foot. */
	top: number;
	/** How far back the opening goes. */
	depth: number;
	/** What closes the back of the opening: left out, you see through. */
	back?: MaterialName;
	/** The material of the sides of the opening, and how dark they are. */
	reveal?: MaterialName;
	revealShade?: number;
	/** A raised band round the head and down the sides of the opening. */
	moulding?: { material: MaterialName; width: number; depth: number };
	shade?: number;
}

/**
 * A wall from foot point `a` to foot point `b` with one arched opening in its middle. It faces the side that `a` to `b` has on the viewer's left and right:
 * with `a` at the left and `b` at the right, it faces the viewer.
 */
export function archWall(out: Builder, material: MaterialName, a: Vec3, b: Vec3, arch: Arch, detail: Detail): void {
	const full = detail === "full";
	const { kind = "round", width, sill = 0, spring, top, depth, back, reveal = material, revealShade = 0.8, moulding, shade = 1 } = arch;
	const rise = kind === "round" ? width / 2 : (arch.rise ?? width / 2);
	const along = sub(b, a);
	const long = Math.hypot(...along);
	const u = unit(along);
	const front = unit(cross(u, [0, 1, 0]));
	const at = (s: number, h: number, inward = 0): Vec3 => add(add(add(a, scale(u, s)), [0, h, 0]), scale(front, -inward));
	const face = (s0: number, s1: number, h0: number, h1: number, h2 = h1, h3 = h0): void => {
		if (s1 - s0 > 1e-4) out.quad(material, at(s0, h0), at(s1, h3), at(s1, h2), at(s0, h1), shade);
	};
	const mid = long / 2;
	const head = archHead(kind, width, rise, full ? 8 : 3).map(([x, v]): [number, number] => [mid + x, spring + v]);
	const [left, right] = [mid - width / 2, mid + width / 2];
	face(0, left, 0, top);
	face(right, long, 0, top);
	if (sill > 0) face(left, right, 0, sill);
	for (let i = 0; i + 1 < head.length; i++) {
		const [p, q] = [head[i]!, head[i + 1]!];
		if (q[0] - p[0] > 1e-4) out.quad(material, at(p[0], p[1]), at(q[0], q[1]), at(q[0], top), at(p[0], top), shade);
	}
	// the edge of the opening, going up the left side, over and down the right
	const edge: [number, number][] = [[left, sill], ...head, [right, sill]];
	for (let i = 0; i + 1 < edge.length; i++) {
		const [p, q] = [edge[i]!, edge[i + 1]!];
		if (depth > 0) out.quad(reveal, at(p[0], p[1]), at(p[0], p[1], depth), at(q[0], q[1], depth), at(q[0], q[1]), revealShade);
		if (moulding && full) out.stick(moulding.material, add(at(p[0], p[1]), scale(front, moulding.depth / 2)), add(at(q[0], q[1]), scale(front, moulding.depth / 2)), moulding.width, moulding.depth, cross(front, unit(sub(at(q[0], q[1]), at(p[0], p[1])))));
	}
	if (depth > 0) out.quad(reveal, at(left, sill), at(right, sill), at(right, sill, depth), at(left, sill, depth), 1);
	if (!back) return;
	for (let i = 0; i + 1 < head.length; i++) {
		const [p, q] = [head[i]!, head[i + 1]!];
		if (q[0] - p[0] > 1e-4) out.quad(back, at(p[0], sill, depth), at(q[0], sill, depth), at(q[0], q[1], depth), at(p[0], p[1], depth), shade);
	}
}

/** One arched bay between each two points that follow, as along a straight front or round an ellipse. Give the points going left to right as seen from outside. */
export function arcade(out: Builder, material: MaterialName, points: readonly Vec3[], arch: Omit<Arch, "width"> & { width: number | ((bay: number, long: number) => number) }, detail: Detail): void {
	for (let i = 0; i + 1 < points.length; i++) {
		const [a, b] = [points[i]!, points[i + 1]!];
		const width = typeof arch.width === "number" ? arch.width : arch.width(i, Math.hypot(...sub(b, a)));
		archWall(out, material, a, b, { ...arch, width }, detail);
	}
}
