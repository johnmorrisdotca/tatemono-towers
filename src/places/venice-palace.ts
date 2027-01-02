// The Doge's Palace, the Bridge of Sighs and the Ponte della Paglia in Venice. Metres, y up, the front (the lagoon side) towards +z. Measurements not mapped are approximate.
import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail } from "../types.ts";

/** [x, z] on a plan, or [u, y] on a wall. */
type Point = readonly [number, number];

/** A wall seen from outside: `u` runs to the viewer's right from its start, `y` goes up and `d` stands out of it. */
interface Wall {
	length: number;
	out: Vec3;
	at: (u: number, y: number, d?: number) => Vec3;
}

function wall([ax, az]: Point, [bx, bz]: Point): Wall {
	const length = Math.hypot(bx - ax, bz - az);
	const tx = (bx - ax) / length;
	const tz = (bz - az) / length;
	return { length, out: [-tz, 0, tx], at: (u, y, d = 0) => [ax + tx * u - tz * d, y, az + tz * u + tx * d] };
}

const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const clamp = (v: number, low: number, high: number): number => Math.max(low, Math.min(high, v));

// ---------------------------------------------------------------------------------------------------------------- parts on walls

/** A flat face looking out of the wall. */
function face(b: Builder, w: Wall, m: MaterialName, u0: number, u1: number, y0: number, y1: number, d = 0, shade = 1): void {
	b.quad(m, w.at(u0, y0, d), w.at(u1, y0, d), w.at(u1, y1, d), w.at(u0, y1, d), shade);
}

/** A box standing on the wall, from depth d0 to d1. */
function slab(b: Builder, w: Wall, m: MaterialName, u0: number, u1: number, y0: number, y1: number, d0: number, d1: number, shade = 1): void {
	const o = w.at(u0, y0, d0);
	b.block(m, o, minus(w.at(u1, y0, d0), o), [0, y1 - y0, 0], minus(w.at(u0, y0, d1), o), shade);
}

/** The two faces of a strip of wall between openings. */
function pier(b: Builder, w: Wall, m: MaterialName, u0: number, u1: number, y0: number, y1: number, thick: number): void {
	face(b, w, m, u0, u1, y0, y1);
	b.quad(m, w.at(u1, y0, -thick), w.at(u0, y0, -thick), w.at(u0, y1, -thick), w.at(u1, y1, -thick));
}

/** A raised moulding along points on the wall. */
function moulding(b: Builder, w: Wall, m: MaterialName, points: readonly Point[], width: number, depth: number, d = 0, closed = false): void {
	const last = closed ? points.length : points.length - 1;
	for (let i = 0; i < last; i++) {
		const [p, q] = [points[i]!, points[(i + 1) % points.length]!];
		b.rib(m, w.at(p[0], p[1], d), w.at(q[0], q[1], d), width, depth, w.out);
	}
}

/** A convex shape on the wall, corners counter-clockwise, given thickness from d0 to d1. */
function plate(b: Builder, w: Wall, m: MaterialName, shape: readonly Point[], d0: number, d1: number, shade = 1): void {
	const at = (i: number, d: number): Vec3 => w.at(shape[i]![0], shape[i]![1], d);
	for (let i = 1; i + 1 < shape.length; i++) {
		b.tri(m, at(0, d1), at(i, d1), at(i + 1, d1), shade);
		b.tri(m, at(0, d0), at(i + 1, d0), at(i, d0), shade);
	}
	for (let i = 0; i < shape.length; i++) {
		const j = (i + 1) % shape.length;
		b.quad(m, at(i, d1), at(i, d0), at(j, d0), at(j, d1), shade);
	}
}

const circle = (u: number, y: number, r: number, n: number): Point[] =>
	Array.from({ length: n }, (_, k): Point => [u + r * Math.cos((k / n) * Math.PI * 2), y + r * Math.sin((k / n) * Math.PI * 2)]);

/** The curve of a pointed (or, with rise equal to half, round) arch from its left springing to its right, `n` steps a side. */
function archPoints(u: number, half: number, spring: number, apex: number, n: number): Point[] {
	const rise = apex - spring;
	const off = (rise * rise - half * half) / (2 * half);
	const radius = half + off;
	const end = Math.acos(off / radius);
	const right = Array.from({ length: n + 1 }, (_, k): Point => [u - off + radius * Math.cos((end * k) / n), spring + radius * Math.sin((end * k) / n)]);
	return [...right.map(([x, y]): Point => [2 * u - x, y]), ...right.slice(0, n).reverse()];
}

/** The stone between an arch and the line `top`: front, back and underside. */
function archFill(b: Builder, w: Wall, m: MaterialName, points: readonly Point[], top: number, thick: number, back = true): void {
	for (let i = 0; i + 1 < points.length; i++) {
		const [[pu, py], [qu, qy]] = [points[i]!, points[i + 1]!];
		b.quad(m, w.at(pu, py), w.at(qu, qy), w.at(qu, top), w.at(pu, top));
		if (back) b.quad(m, w.at(qu, qy, -thick), w.at(pu, py, -thick), w.at(pu, top, -thick), w.at(qu, top, -thick));
		b.quad("marbleShade", w.at(pu, py), w.at(pu, py, -thick), w.at(qu, qy, -thick), w.at(qu, qy));
	}
}

/** A dark doorway or window shaped by an arch, down to `foot`. */
function panel(b: Builder, w: Wall, m: MaterialName, points: readonly Point[], foot: number, d: number): void {
	for (let i = 0; i + 1 < points.length; i++) {
		const [[pu, py], [qu, qy]] = [points[i]!, points[i + 1]!];
		b.quad(m, w.at(pu, foot, d), w.at(qu, foot, d), w.at(qu, qy, d), w.at(pu, py, d));
	}
}

/** The sides, sill and head of a hole in a wall. */
function reveal(b: Builder, w: Wall, m: MaterialName, u0: number, u1: number, y0: number, y1: number, depth: number): void {
	b.quad(m, w.at(u0, y0), w.at(u0, y0, -depth), w.at(u0, y1, -depth), w.at(u0, y1));
	b.quad(m, w.at(u1, y0, -depth), w.at(u1, y0), w.at(u1, y1), w.at(u1, y1, -depth));
	b.quad(m, w.at(u0, y0), w.at(u1, y0), w.at(u1, y0, -depth), w.at(u0, y0, -depth));
	b.quad(m, w.at(u0, y1), w.at(u0, y1, -depth), w.at(u1, y1, -depth), w.at(u1, y1));
}

// ---------------------------------------------------------------------------------------------------------------- sculpture

/** A column with a base, a tapered shaft and a flaring capital; `leaves` carved crockets round the capital. */
function column(b: Builder, [x, y, z]: Vec3, height: number, r: number, segs: number, full: boolean, leaves = 0): void {
	const top = y + height - 0.16;
	const profile: Point[] = full
		? [
				[r * 1.3, y],
				[r * 1.3, y + 0.15],
				[r * 1.05, y + 0.28],
				[r * 0.92, y + height * 0.72],
				[r * 1.18, y + height * 0.75],
				[r, y + height * 0.78],
				[r * 1.35, y + height * 0.87],
				[r * 1.7, top],
			]
		: [
				[r * 1.25, y],
				[r, y + 0.25],
				[r * 0.94, y + height * 0.75],
				[r * 1.7, top],
			];
	b.turned("marbleColumn", profile, x, z, segs);
	const s = r * 1.75;
	b.box("marble", [x - s, top, z - s], [x + s, y + height, z + s]);
	for (let k = 0; k < leaves; k++) {
		const a = (k / leaves) * Math.PI * 2;
		const ring = (radius: number, up: number): Vec3 => [x + Math.sin(a) * radius, up, z + Math.cos(a) * radius];
		b.stick("marbleShade", ring(r * 1.05, y + height * 0.79), ring(r * 1.72, top - 0.08), r * 0.38, r * 0.25);
		if (r > 0.3) b.box("marbleWall", minus(ring(r * 1.65, top - 0.13), [0.08, 0.08, 0.08]), minus(ring(r * 1.65, top - 0.13), [-0.08, -0.08, -0.08]));
	}
}

/** A robed figure standing at `foot`. */
function statue(b: Builder, m: MaterialName, [x, y, z]: Vec3, height: number, segs: number): void {
	const h = height;
	b.turned(
		m,
		[
			[h * 0.17, y],
			[h * 0.12, y + h * 0.28],
			[h * 0.14, y + h * 0.6],
			[h * 0.1, y + h * 0.73],
			[h * 0.04, y + h * 0.77],
		],
		x,
		z,
		segs,
	);
	b.turned(
		m,
		[
			[h * 0.04, y + h * 0.77],
			[h * 0.085, y + h * 0.84],
			[h * 0.075, y + h * 0.93],
			[0.02, y + h],
		],
		x,
		z,
		segs,
	);
	for (const side of [-1, 1]) b.stick(m, [x + side * h * 0.11, y + h * 0.68, z], [x + side * h * 0.21, y + h * 0.46, z + h * 0.07], h * 0.06);
}

/** The winged lion of Saint Mark in relief. */
function lion(b: Builder, w: Wall, u: number, y: number, d: number): void {
	slab(b, w, "marbleShade", u - 0.65, u + 0.4, y + 0.35, y + 0.82, d, d + 0.3);
	slab(b, w, "marbleShade", u + 0.3, u + 0.8, y + 0.62, y + 1.18, d, d + 0.45);
	slab(b, w, "marble", u + 0.72, u + 0.94, y + 0.66, y + 0.92, d + 0.1, d + 0.4);
	for (const at of [-0.58, -0.3, 0.12, 0.42]) slab(b, w, "marbleShade", u + at, u + at + 0.15, y, y + 0.4, d, d + 0.22);
	plate(
		b,
		w,
		"marbleWall",
		[
			[u - 0.35, y + 0.8],
			[u + 0.25, y + 0.8],
			[u - 0.15, y + 1.45],
			[u - 0.8, y + 1.65],
		],
		d + 0.05,
		d + 0.18,
	);
	moulding(
		b,
		w,
		"marbleShade",
		[
			[u - 0.6, y + 0.65],
			[u - 0.95, y + 0.55],
			[u - 1, y + 1.05],
			[u - 0.8, y + 1.2],
		],
		0.09,
		0.12,
		d,
	);
	for (const k of [0, 1, 2]) b.stick("marble", w.at(u - 0.1 - k * 0.14, y + 0.86, d + 0.2), w.at(u - 0.25 - k * 0.2, y + 1.35 + k * 0.08, d + 0.2), 0.05);
}

/** A four-sided point. */
function pyramid(b: Builder, m: MaterialName, x: number, y0: number, z: number, half: number, y1: number): void {
	const corners: Point[] = [
		[x - half, z + half],
		[x + half, z + half],
		[x + half, z - half],
		[x - half, z - half],
	];
	for (let i = 0; i < 4; i++) {
		const [p, q] = [corners[i]!, corners[(i + 1) % 4]!];
		b.tri(m, [p[0], y0, p[1]], [q[0], y0, q[1]], [x, y1, z]);
	}
}

/** A small Gothic tabernacle with its spire. */
function pinnacle(b: Builder, [x, y, z]: Vec3, size: number, height: number, full: boolean): void {
	const s = size / 2;
	const neck = y + height * 0.52;
	b.box("marbleWall", [x - s, y, z - s], [x + s, neck, z + s]);
	if (full) {
		for (const dx of [-s, s])
			for (const dz of [-s, s]) {
				b.stick("marble", [x + dx, y, z + dz], [x + dx, neck + 0.2, z + dz], size * 0.18);
				pyramid(b, "marble", x + dx, neck + 0.2, z + dz, size * 0.12, neck + size * 0.9);
			}
		const [lo, up] = [y + height * 0.14, [0, height * 0.28, 0] as Vec3];
		b.pane("opening", [x - s / 2, lo, z + s + 0.01], [s, 0, 0], up);
		b.pane("opening", [x + s / 2, lo, z - s - 0.01], [-s, 0, 0], up);
		b.pane("opening", [x + s + 0.01, lo, z + s / 2], [0, 0, -s], up);
		b.pane("opening", [x - s - 0.01, lo, z - s / 2], [0, 0, s], up);
		b.box("marble", [x - s * 1.25, neck, z - s * 1.25], [x + s * 1.25, neck + 0.1, z + s * 1.25]);
	}
	pyramid(b, "marble", x, neck + 0.1, z, s * 0.9, y + height * 0.92);
	b.turned(
		"marbleWall",
		[
			[0.04, y + height * 0.89],
			[size * 0.18, y + height * 0.94],
			[0.02, y + height],
		],
		x,
		z,
		full ? 6 : 4,
	);
}

// ---------------------------------------------------------------------------------------------------------------- the palace

const PALACE: readonly Point[] = [
	[-36.2, 35.3],
	[37.4, 35.3],
	[37.4, 15],
	[39.35, -8],
	[42.3, -84],
	[42, -106.9],
	[28, -106.9],
	[28, -94],
	[20, -94],
	[20, -78],
	[16, -78],
	[16, -45],
	[-34, -45],
	[-34, -41.2],
	[-36.2, -41.2],
];

/** Where the canal side stands at each z. */
function eastX(z: number): number {
	if (z >= 15) return 37.4;
	if (z >= -8) return 37.4 + (1.95 * (15 - z)) / 23;
	if (z >= -84) return 39.35 + (2.95 * (-8 - z)) / 76;
	return 42.3 - (0.3 * (-84 - z)) / 22.9;
}

/** A level face from x0 to x1 (the canal side when left out), between two lines of z, looking up or down. */
function level(b: Builder, m: MaterialName, y: number, x0: number, south: number, north: number, x1?: number, down = false): void {
	const a: Vec3 = [x0, y, south];
	const c: Vec3 = [x1 ?? eastX(north), y, north];
	const e: Vec3 = [x1 ?? eastX(south), y, south];
	const f: Vec3 = [x0, y, north];
	if (down) b.quad(m, a, f, c, e);
	else b.quad(m, a, e, c, f);
}

/** The four-petalled opening of the fretwork above the loggia, filling a panel of half width `hw` and half height `hh`. */
function quatrefoil(b: Builder, w: Wall, u: number, y: number, hw: number, hh: number, full: boolean): void {
	const n = full ? 24 : 16;
	const inner: Point[] = [];
	const outer: Point[] = [];
	for (let k = 0; k < n; k++) {
		const a = (k / n) * Math.PI * 2;
		const [c, s] = [Math.cos(a), Math.sin(a)];
		let reach = 0;
		for (let petal = 0; petal < 4; petal++) {
			const turn = a - (petal * Math.PI) / 2;
			const disc = 0.34 ** 2 - (0.36 * Math.sin(turn)) ** 2;
			if (disc >= 0) reach = Math.max(reach, 0.36 * Math.cos(turn) + Math.sqrt(disc));
		}
		const m = Math.max(Math.abs(c), Math.abs(s));
		inner.push([u + reach * c, y + reach * s]);
		outer.push([u + (hw * c) / m, y + (hh * s) / m]);
	}
	const at = (p: Point, d = 0): Vec3 => w.at(p[0], p[1], d);
	for (let k = 0; k < n; k++) {
		const j = (k + 1) % n;
		b.quad("marbleWall", at(inner[k]!), at(outer[k]!), at(outer[j]!), at(inner[j]!));
		if (full) b.quad("marble", at(inner[j]!, -0.35), at(outer[j]!, -0.35), at(outer[k]!, -0.35), at(inner[k]!, -0.35));
		b.quad("marbleShade", at(inner[k]!), at(inner[j]!), at(inner[j]!, -0.35), at(inner[k]!, -0.35));
	}
	if (full) moulding(b, w, "marble", circle(u, y, 0.88, 12), 0.15, 0.13, 0, true);
}

/** Cuts a shape to one side of a line u = limit (axis 0) or y = limit (axis 1). */
function clip(shape: readonly Point[], axis: 0 | 1, limit: number, sign: 1 | -1): Point[] {
	const out: Point[] = [];
	for (let i = 0; i < shape.length; i++) {
		const [p, q] = [shape[i]!, shape[(i + 1) % shape.length]!];
		const keeps = (p[axis] - limit) * sign >= 0;
		if (keeps) out.push(p);
		if (keeps !== (q[axis] - limit) * sign >= 0) {
			const t = (limit - p[axis]) / (q[axis] - p[axis]);
			out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
		}
	}
	return out;
}

/** Pink lozenges in a white lattice over one rectangle of wall. The pattern carries on across neighbouring rectangles. */
function lozenges(b: Builder, w: Wall, u0: number, u1: number, y0: number, y1: number, full: boolean): void {
	if (u1 - u0 < 0.01 || y1 - y0 < 0.01) return;
	const [hw, hh] = full ? [0.52, 0.72] : [1.15, 1.55];
	for (let i = Math.floor(u0 / hw); i <= Math.ceil(u1 / hw); i++)
		for (let j = Math.floor(y0 / hh); j <= Math.ceil(y1 / hh); j++) {
			if ((i + j) % 2 !== 0) continue;
			const [u, y] = [i * hw, j * hh];
			let shape: Point[] = [
				[u + hw, y],
				[u, y + hh],
				[u - hw, y],
				[u, y - hh],
			];
			shape = clip(clip(clip(clip(shape, 0, u0, 1), 0, u1, -1), 1, y0, 1), 1, y1, -1);
			const white = ((i + j) / 2) % 3 === 0 || ((i - j) / 2) % 3 === 0;
			const shade = 1 - (Math.abs(i * 7 + j * 3) % 5) * 0.015;
			for (let k = 1; k + 1 < shape.length; k++) {
				const [p, q, r] = [shape[0]!, shape[k]!, shape[k + 1]!];
				if ((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]) < 1e-5) continue;
				b.tri(white ? "marbleWall" : "hagiaPink", w.at(p[0], p[1]), w.at(q[0], q[1]), w.at(r[0], r[1]), shade);
			}
		}
}

/** A deep pointed window of the upper hall, with its tracery; a `triple` one has three arched lights. */
function gothicWindow(b: Builder, w: Wall, u: number, half: number, y0: number, y1: number, triple: boolean, full: boolean): void {
	const [u0, u1] = [u - half, u + half];
	reveal(b, w, "marbleShade", u0, u1, y0, y1, 0.65);
	face(b, w, "ndmGlass", u0, u1, y0, y1, -0.65);
	slab(b, w, "marble", u0 - 0.3, u1 + 0.3, y0 - 0.22, y0, -0.1, 0.35);
	if (triple) {
		const third = (half * 2) / 3;
		const spring = y1 - 1.55;
		for (let k = 0; k < 3; k++) {
			const points = archPoints(u0 + third * (k + 0.5), third / 2 - 0.07, spring, y1 - 0.4, full ? 5 : 2);
			archFill(b, w, "marbleWall", points, y1, 0.4);
			moulding(b, w, "marble", points, 0.16, 0.16);
		}
		for (let k = 0; k <= 3; k++) {
			const at = clamp(u0 + third * k, u0 + 0.09, u1 - 0.09);
			pier(b, w, "marbleWall", at - 0.09, at + 0.09, spring, y1, 0.4);
			column(b, w.at(at, y0, -0.18), spring - y0, 0.09, full ? 8 : 4, full);
		}
		moulding(
			b,
			w,
			"marble",
			[
				[u0, y0],
				[u0, y1],
				[u1, y1],
				[u1, y0],
			],
			0.25,
			0.22,
		);
		return;
	}
	const rise = half * 1.12;
	const spring = y1 - 0.15 - rise;
	const points = archPoints(u, half, spring, y1 - 0.15, full ? 7 : 3);
	archFill(b, w, "marbleWall", points, y1, 0.6);
	moulding(b, w, "marble", [[u0, y0], ...points, [u1, y0]], 0.3, 0.24);
	slab(b, w, "marbleColumn", u - 0.09, u + 0.09, y0, spring + rise * 0.35, -0.5, -0.3);
	if (!full) return;
	for (const side of [-1, 1]) {
		const light = archPoints(u + (side * half) / 2, half / 2 - 0.04, spring - 0.35, spring + half * 0.45, 5);
		moulding(b, w, "marble", light, 0.12, 0.14, -0.45);
	}
	moulding(b, w, "marble", circle(u, spring + rise * 0.57, half * 0.25, 12), 0.1, 0.14, -0.45, true);
	slab(b, w, "marbleShade", u0, u1, spring - 0.5, spring - 0.38, -0.55, -0.35);
	pyramid(b, "marble", w.at(u, 0, 0.1)[0], y1 - 0.05, w.at(u, 0, 0.1)[2], 0.14, y1 + 0.75);
}

/** A great balcony on brackets, with its balusters. */
function balcony(b: Builder, w: Wall, u: number, half: number, y: number, full: boolean): void {
	slab(b, w, "marbleWall", u - half, u + half, y - 0.32, y, 0, 1.45);
	slab(b, w, "marble", u - half - 0.1, u + half + 0.1, y - 0.14, y - 0.02, 0, 1.55);
	for (let k = 0; k <= 5; k++) {
		const at = u - half + 0.3 + (k * (half * 2 - 0.6)) / 5;
		b.stick("marbleShade", w.at(at, y - 1.35, 0.05), w.at(at, y - 0.4, 1.15), 0.28, 0.35);
		if (full) slab(b, w, "marble", at - 0.18, at + 0.18, y - 1.65, y - 1.2, 0, 0.3);
	}
	const baluster = (at: number, d: number): void => {
		const p = w.at(at, y, d);
		if (full)
			b.turned(
				"marble",
				[
					[0.065, y],
					[0.11, y + 0.25],
					[0.045, y + 0.75],
					[0.085, y + 0.95],
				],
				p[0],
				p[2],
				6,
			);
		else b.stick("marble", p, w.at(at, y + 0.95, d), 0.14);
	};
	const step = full ? 0.38 : 0.8;
	for (let at = u - half + 0.15; at <= u + half - 0.14; at += step) baluster(at, 1.3);
	for (const side of [-1, 1]) {
		for (let d = 0.35; d < 1.2; d += step) baluster(u + side * (half - 0.15), d);
		slab(b, w, "marbleWall", u + side * (half - 0.15) - 0.13, u + side * (half - 0.15) + 0.13, y + 0.95, y + 1.1, 0, 1.43);
	}
	slab(b, w, "marbleWall", u - half, u + half, y + 0.95, y + 1.1, 1.17, 1.43);
}

/** The tall carved frame over a central window, rising past the roof to a figure. */
function aedicule(b: Builder, w: Wall, u: number, sea: boolean, full: boolean): void {
	for (const side of [-1, 1]) {
		const at = u + side * 2.9;
		slab(b, w, "marbleWall", at - 0.34, at + 0.34, 14, 22.7, 0, 0.42);
		for (const y of [15.6, 17.7, 19.8]) {
			slab(b, w, "marble", at - 0.44, at + 0.44, y - 0.25, y - 0.08, 0, 0.75);
			if (full) {
				statue(b, "marble", w.at(at, y - 0.08, 0.6), 1.35, 8);
				plate(
					b,
					w,
					"marble",
					[
						[at - 0.42, y + 1.38],
						[at + 0.42, y + 1.38],
						[at, y + 1.85],
					],
					0.4,
					0.75,
				);
			}
		}
		pinnacle(b, w.at(at, 22.7, 0), 0.7, 3, full);
	}
	slab(b, w, "marbleWall", u - 1.55, u + 1.55, 22, 24.25, -0.35, 0.25);
	for (const side of [-1.65, 1.35]) slab(b, w, "marble", u + side, u + side + 0.3, 22, 24.35, -0.4, 0.5);
	panel(b, w, "marbleShade", archPoints(u, 1.05, 23, 24.15, full ? 6 : 2), 22.15, 0.27);
	if (sea) statue(b, "marble", w.at(u, 22.15, 0.48), 1.9, full ? 10 : 4);
	else lion(b, w, u, 22.2, 0.28);
	plate(
		b,
		w,
		"marbleWall",
		[
			[u - 1.75, 24.25],
			[u + 1.75, 24.25],
			[u, 25.85],
		],
		-0.25,
		0.3,
	);
	moulding(
		b,
		w,
		"marble",
		[
			[u - 1.75, 24.25],
			[u, 25.85],
			[u + 1.75, 24.25],
		],
		0.24,
		0.18,
		0.3,
	);
	moulding(b, w, "marbleShade", circle(u, 24.75, 0.36, full ? 12 : 6), 0.12, 0.12, 0.3, true);
	if (full)
		for (let k = 1; k < 5; k++)
			for (const side of [-1, 1])
				slab(b, w, "marble", u + side * (1.75 - k * 0.35) - 0.1, u + side * (1.75 - k * 0.35) + 0.1, 24.3 + k * 0.32, 24.62 + k * 0.32, 0, 0.3);
	statue(b, "marbleWall", w.at(u, 25.75, 0), 1.65, full ? 10 : 4);
}

/** One of the two show fronts: arcade, loggia, fretwork, patterned upper wall and cresting. The sea front also draws the corner it shares with the west. */
function showFront(b: Builder, w: Wall, bays: number, sea: boolean, full: boolean): void {
	const L = w.length;
	const bay = L / bays;
	const half = bay / 2;
	// the stretch of inner wall that does not run into the other front
	const inner = (depth: number): Point => (sea ? [depth, L] : [0, L - depth]);

	// ground arcade
	for (let i = 0; i <= bays; i++) {
		const u = i * bay;
		if (sea || i < bays) column(b, w.at(clamp(u, 0.55, L - 0.55), 0, -0.48), 3.6, 0.43, full ? 10 : 6, full, full ? 8 : 0);
		pier(b, w, "marbleWall", Math.max(0, u - 0.32), Math.min(L, u + 0.32), 3.6, 7.2, 0.9);
		if (full && i > 0 && i < bays) {
			moulding(b, w, "marble", circle(u, 6.25, 0.34, 10), 0.13, 0.12, 0, true);
			slab(b, w, "marbleShade", u - 0.12, u + 0.12, 6.12, 6.38, 0, 0.16);
		}
	}
	for (let i = 0; i < bays; i++) {
		const u = (i + 0.5) * bay;
		const points = archPoints(u, half - 0.32, 3.6, 6.6, full ? 7 : 3);
		archFill(b, w, "marbleWall", points, 7.2, 0.9);
		moulding(b, w, "marble", points, 0.28, 0.16);
		if (full) slab(b, w, "marbleShade", u - 0.16, u + 0.16, 6.4, 6.95, 0, 0.3);
	}
	const [g0, g1] = inner(4.5);
	face(b, w, "marbleShade", g0, g1, 0, 7.2, -4.5);
	for (let i = 1; i < bays; i += 2) {
		const u = (i + 0.5) * bay;
		if (u < g0 + 1.2 || u > g1 - 1.2) continue;
		const door = archPoints(u, 1.05, 2.8, 4.25, full ? 5 : 2);
		panel(b, w, "door", door, 0, -4.46);
		moulding(b, w, "marble", [[u - 1.05, 0], ...door, [u + 1.05, 0]], 0.22, 0.16, -4.46);
	}
	slab(b, w, "marbleShade", 0, L, 7.2, 7.68, -4.5, 0.3);
	slab(b, w, "marbleWall", -0.35, L + 0.35, 7.5, 7.7, -0.1, 0.48);
	if (full)
		for (let i = 0; i <= bays; i++)
			b.stick("marble", w.at(clamp(i * bay, 0.6, L - 0.6), 7.05, -0.8), w.at(clamp(i * bay, 0.6, L - 0.6), 7.05, -4.5), 0.26, 0.3);

	// loggia: two pointed arches over each one below
	const count = bays * 2;
	for (let j = 0; j <= count; j++) {
		const u = j * half;
		if (sea || j < count) column(b, w.at(clamp(u, 0.4, L - 0.4), 7.7, -0.35), 2.5, 0.15, full ? 6 : 4, full, full ? 4 : 0);
		pier(b, w, "marbleWall", Math.max(0, u - 0.1), Math.min(L, u + 0.1), 10.2, 11.4, 0.7);
	}
	for (let j = 0; j < count; j++) {
		const u = (j + 0.5) * half;
		const points = archPoints(u, half / 2 - 0.1, 10.2, 11.35, full ? 5 : 2);
		archFill(b, w, "marbleWall", points, 11.4, 0.7);
		if (!full) continue;
		moulding(b, w, "marble", points, 0.16, 0.14);
		for (const side of [-1, 1]) b.rib("marble", w.at(u + side * (half / 2 - 0.16), 10.62, -0.1), w.at(u + side * 0.48, 10.73, -0.1), 0.11, 0.16, w.out);
		b.rib("marble", w.at(u, 11.32, 0), w.at(u, 11.85, 0), 0.12, 0.2, w.out);
	}
	for (let j = 1; j < count; j++) quatrefoil(b, w, j * half, 12.5, half / 2, 1.1, full);
	for (const u of [0, L - half / 2]) slab(b, w, "marbleWall", u, u + half / 2, 11.4, 13.6, -0.7, 0);
	slab(b, w, "marble", 0, L, 8.55, 8.72, -0.5, -0.2);
	if (full) for (let u = 0.3; u < L - 0.2; u += 0.44) slab(b, w, "marbleColumn", u - 0.055, u + 0.055, 7.68, 8.56, -0.41, -0.29);
	const [l0, l1] = inner(3.5);
	face(b, w, "marbleShade", l0, l1, 7.68, 13.6, -3.5);
	for (let i = 0; i < bays; i++) {
		const u = (i + 0.5) * bay;
		if (u < l0 + 1 || u > l1 - 1) continue;
		const light = archPoints(u, 0.75, 10.5, 11.65, full ? 4 : 2);
		panel(b, w, "ndmGlass", light, 8.3, -3.46);
		if (full) moulding(b, w, "marble", [[u - 0.75, 8.3], ...light, [u + 0.75, 8.3]], 0.18, 0.12, -3.46);
	}
	slab(b, w, "marble", 0, L, 13.6, 14, -3.5, 0.38);

	// upper wall
	const windows = [0.085, 0.215, 0.345, 0.5, 0.655, 0.785, 0.915].map((f) => {
		const central = f === 0.5;
		const triple = sea && (f === 0.345 || f === 0.655);
		return {
			u: f * L,
			half: central ? 2.25 : triple ? 1.85 : 1.3,
			y0: central ? 14.45 : triple ? 16.2 : 15.25,
			y1: central ? 20.6 : triple ? 20.55 : 19.5,
			triple,
		};
	});
	let from = 0;
	for (const { u, half: wide, y0, y1, triple } of windows) {
		lozenges(b, w, from, u - wide, 14, 21.4, full);
		lozenges(b, w, u - wide, u + wide, 14, y0, full);
		lozenges(b, w, u - wide, u + wide, y1, 21.4, full);
		gothicWindow(b, w, u, wide, y0, y1, triple, full);
		from = u + wide;
	}
	lozenges(b, w, from, L, 14, 21.4, full);
	for (const f of [0.15, 0.28, 0.72, 0.85]) {
		const points = circle(f * L, 20.35, 0.58, full ? 16 : 8);
		plate(b, w, "ndmGlass", points, 0, 0.04);
		moulding(b, w, "marbleWall", points, 0.22, 0.18, 0, true);
		if (full)
			for (const [x, y] of [
				[0.22, 0],
				[-0.22, 0],
				[0, 0.22],
				[0, -0.22],
			] as const)
				moulding(b, w, "marble", circle(f * L + x, 20.35 + y, 0.2, 8), 0.07, 0.08, 0.04, true);
	}
	balcony(b, w, L / 2, 3.5, 14.35, full);
	aedicule(b, w, L / 2, sea, full);

	// cornice and cresting
	slab(b, w, "marble", -0.4, L + 0.4, 21.4, 21.75, -0.8, 0.48);
	slab(b, w, "marbleWall", -0.55, L + 0.55, 21.75, 22, -0.8, 0.65);
	if (full)
		for (let u = 0.3; u < L; u += 0.75)
			for (const [y, d] of [
				[7.22, 0],
				[13.34, 0],
				[21.14, 0],
			] as const)
				b.rib("marbleShade", w.at(u, y, d), w.at(u, y + 0.28, d), 0.24, 0.3, w.out);
	const step = full ? 1.5 : 2.6;
	for (let u = 1.2; u < L - 0.9; u += step) {
		if (Math.abs(u - L / 2) < 3.6) continue;
		const shape = (points: readonly Point[]): Point[] => points.map(([x, y]): Point => [u + x, 22 + y]);
		if (full) {
			plate(
				b,
				w,
				"marbleWall",
				shape([
					[-0.46, 0],
					[0.46, 0],
					[0.15, 0.48],
					[-0.15, 0.48],
				]),
				-0.08,
				0.18,
			);
			plate(
				b,
				w,
				"marbleWall",
				shape([
					[-0.15, 0.48],
					[0.15, 0.48],
					[0.37, 0.95],
					[0, 1.68],
					[-0.37, 0.95],
				]),
				-0.08,
				0.18,
			);
		} else
			plate(
				b,
				w,
				"marbleWall",
				shape([
					[-0.48, 0],
					[0.48, 0],
					[0.32, 0.8],
					[0, 1.68],
					[-0.32, 0.8],
				]),
				-0.08,
				0.18,
			);
	}
	for (const f of [0.25, 0.75]) pinnacle(b, w.at(f * L, 22, -0.2), 0.55, 3, full);
}

/** The twisted corner shaft, the carved group at its foot and the turret on top. */
function corner(b: Builder, x: number, z: number, dx: number, dz: number, full: boolean): void {
	b.turned(
		"marbleColumn",
		[
			[0.25, 7.7],
			[0.25, 21.4],
		],
		x,
		z,
		full ? 10 : 5,
	);
	if (full)
		for (let k = 0; k < 72; k++) {
			const at = (i: number): Vec3 => [x + 0.27 * Math.sin(i * 0.65), 7.7 + (i * 13.7) / 72, z + 0.27 * Math.cos(i * 0.65)];
			b.stick("marbleWall", at(k), at(k + 1), 0.1);
		}
	const [cx, cz] = [x + dx * 0.25, z + dz * 0.25];
	b.box("marble", [cx - 0.75, 3.62, cz - 0.75], [cx + 0.75, 3.88, cz + 0.75]);
	statue(b, "marble", [cx + dx * 0.25, 3.88, cz - dz * 0.35], 1.9, full ? 10 : 4);
	statue(b, "marble", [cx - dx * 0.35, 3.88, cz + dz * 0.25], 1.9, full ? 10 : 4);
	if (full) {
		b.turned(
			"marbleShade",
			[
				[0.09, 3.88],
				[0.16, 5],
				[0.65, 5.5],
				[0.5, 5.85],
				[0.05, 6],
			],
			cx + dx * 0.2,
			cz + dz * 0.2,
			10,
		);
		statue(b, "marble", [x + dx * 0.25, 14, z + dz * 0.25], 2, 10);
	}
	pinnacle(b, [x - dx * 0.5, 22, z - dz * 0.5], 1.15, 5, full);
}

type Row = { y0: number; y1: number; half: number; kind: "square" | "arched" | "passage" };

/** One upright run of a plainer wall, with its framed openings one above another. */
function windowBay(b: Builder, w: Wall, u0: number, u1: number, rows: readonly Row[], foot: number, full: boolean): void {
	const u = (u0 + u1) / 2;
	let low = foot;
	for (const { y0, y1, half: wide, kind } of rows) {
		const half = Math.min(wide, (u1 - u0) / 2 - 0.15);
		const [a, c] = [u - half, u + half];
		const deep = kind === "passage" ? 3 : 0.45;
		face(b, w, "marble", u0, u1, low, y0);
		face(b, w, "marble", u0, a, y0, y1);
		face(b, w, "marble", c, u1, y0, y1);
		reveal(b, w, "marbleShade", a, c, y0, y1, deep);
		face(b, w, kind === "passage" ? "opening" : "ndmGlass", a, c, y0, y1, -deep);
		low = y1;
		if (kind === "arched") {
			const points = archPoints(u, half, y1 - half - 0.12, y1 - 0.12, full ? 4 : 2);
			archFill(b, w, "marble", points, y1, 0.25, false);
			if (full) moulding(b, w, "marbleWall", points, 0.2, 0.16);
		}
		if (kind === "passage") {
			moulding(
				b,
				w,
				"marbleWall",
				[
					[a, y0],
					[a, y1],
					[c, y1],
					[c, y0],
				],
				0.28,
				0.22,
			);
			continue;
		}
		if (!full) continue;
		slab(b, w, "marbleWall", a - 0.18, c + 0.18, y0 - 0.18, y0, -0.05, 0.22);
		slab(b, w, "marbleShade", u - 0.13, u + 0.13, y1 - 0.18, y1 + 0.24, 0, 0.24);
		for (const side of [a, c]) b.rib("marbleWall", w.at(side, y0), w.at(side, y1), 0.18, 0.14, w.out);
		if (kind === "arched") {
			slab(b, w, "marbleColumn", u - 0.05, u + 0.05, y0, y1 - half * 0.5, -0.38, -0.28);
			slab(b, w, "marbleColumn", a, c, y1 - half - 0.18, y1 - half - 0.08, -0.38, -0.28);
		} else {
			b.rib("marbleWall", w.at(a, y1), w.at(c, y1), 0.2, 0.18, w.out);
			for (const x of [-0.4, 0, 0.4]) slab(b, w, "ndmIron", u + x * half - 0.03, u + x * half + 0.03, y0, y1, -0.15, -0.09);
		}
	}
	face(b, w, "marble", u0, u1, low, 21.4);
}

const ROWS: readonly Row[] = [
	{ y0: 1.1, y1: 3.1, half: 0.72, kind: "square" },
	{ y0: 4.3, y1: 5.8, half: 0.72, kind: "square" },
	{ y0: 8.4, y1: 11.8, half: 0.9, kind: "arched" },
	{ y0: 13.5, y1: 16.8, half: 0.9, kind: "arched" },
	{ y0: 18.4, y1: 20.3, half: 0.68, kind: "square" },
];

/** The canal and north sides: rows of framed windows between string courses. */
function plainSide(b: Builder, w: Wall, full: boolean): void {
	const L = w.length;
	const bays = Math.max(1, Math.round(L / (full ? 4.2 : 5.2)));
	const bay = L / bays;
	const rows = full ? ROWS : [ROWS[0]!, ROWS[2]!, ROWS[3]!];
	for (let i = 0; i < bays; i++) windowBay(b, w, i * bay, (i + 1) * bay, rows, 0, full);
	for (const [y, deep] of [
		[0.15, 0.22],
		[7.3, 0.35],
		[12.6, 0.2],
		[17.7, 0.25],
	] as const)
		slab(b, w, "marbleWall", 0, L, y, y + 0.22, -0.05, deep);
	slab(b, w, "marbleWall", -0.3, L + 0.3, 21.4, 21.75, -0.6, 0.45);
	slab(b, w, "marble", 0, L, 21.75, 22.35, -0.35, 0);
	if (!full) return;
	for (let i = 0; i <= bays; i++) {
		const u = clamp(i * bay, 0.34, L - 0.34);
		for (let y = 0.7; y < 7; y += 0.78) b.rib("marbleWall", w.at(u - 0.32, y), w.at(u + 0.32, y), 0.55, 0.1, w.out);
		for (const [y0, y1] of [
			[7.52, 12.6],
			[12.82, 17.7],
		] as const) {
			b.rib("marbleColumn", w.at(u, y0), w.at(u, y1), 0.38, 0.15, w.out);
			slab(b, w, "marbleShade", u - 0.28, u + 0.28, y1 - 0.4, y1 - 0.08, 0, 0.23);
		}
		const p = w.at(u, 0, -0.18);
		pyramid(b, "marbleWall", p[0], 22.35, p[2], 0.17, 23.05);
	}
	for (let u = 0.35; u < L; u += 0.65) b.rib("marbleShade", w.at(u, 21.12), w.at(u, 21.4), 0.25, 0.28, w.out);
}

/** The bay of the canal side where the covered bridge comes in. */
function bridgeDoor(b: Builder, w: Wall, full: boolean): void {
	const passage: Row = { y0: 6.3, y1: 9.4, half: 1.8, kind: "passage" };
	const rows = full ? [ROWS[0]!, ROWS[1]!, passage, ROWS[3]!, ROWS[4]!] : [ROWS[0]!, passage, ROWS[3]!];
	windowBay(b, w, 0, w.length, rows, 0, full);
	for (const y of [0.15, 12.6, 17.7]) slab(b, w, "marbleWall", 0, w.length, y, y + 0.22, -0.05, 0.25);
	slab(b, w, "marbleWall", 0, w.length, 21.4, 21.75, -0.6, 0.45);
	slab(b, w, "marble", 0, w.length, 21.75, 22.35, -0.35, 0);
}

/** One side of the courtyard: round arches below, a pointed loggia and two floors of windows. */
function courtSide(b: Builder, w: Wall, full: boolean): void {
	const L = w.length;
	const bays = Math.round(L / (full ? 4 : 5.6));
	const bay = L / bays;
	const at = (i: number, step: number, last: number): number => (i === 0 ? -0.45 : i === last ? L + 0.45 : i * step);
	for (let i = 0; i <= bays; i++) {
		if (i < bays) column(b, w.at(at(i, bay, bays), 0, -0.45), 4.4, 0.3, full ? 8 : 6, full);
		pier(b, w, "marble", Math.max(0, i * bay - 0.28), Math.min(L, i * bay + 0.28), 4.4, 7.2, 0.8);
	}
	const upper: Row[] = [
		{ y0: 14.9, y1: 17.8, half: 0.75, kind: "arched" },
		{ y0: 18.8, y1: 20.4, half: 0.65, kind: "square" },
	];
	for (let i = 0; i < bays; i++) {
		const points = archPoints((i + 0.5) * bay, bay / 2 - 0.28, 4.4, 4.4 + bay / 2 - 0.28, full ? 5 : 3);
		archFill(b, w, "marble", points, 7.2, 0.8);
		if (full) moulding(b, w, "marbleWall", points, 0.24, 0.14);
		windowBay(b, w, i * bay, (i + 1) * bay, upper, 14, full);
	}
	const half = bay / 2;
	for (let j = 0; j <= bays * 2; j++) {
		if (j < bays * 2) column(b, w.at(at(j, half, bays * 2), 7.7, -0.4), 2.5, 0.14, full ? 6 : 4, full);
		pier(b, w, "marbleWall", Math.max(0, j * half - 0.1), Math.min(L, j * half + 0.1), 10.2, 13.6, 0.6);
	}
	for (let j = 0; j < bays * 2; j++) {
		const points = archPoints((j + 0.5) * half, half / 2 - 0.1, 10.2, 11.7, full ? 4 : 2);
		archFill(b, w, "marbleWall", points, 13.6, 0.6, full);
		if (full) moulding(b, w, "marble", points, 0.14, 0.12);
	}
	face(b, w, "marbleShade", -2.5, L + 2.5, 0, 7.2, -2.5);
	face(b, w, "marbleShade", -2.5, L + 2.5, 7.7, 13.6, -2.5);
	for (let i = 0; i < bays; i++) {
		const u = (i + 0.5) * bay;
		panel(b, w, "opening", archPoints(u, 0.8, 2.6, 3.6, 2), 0, -2.46);
		panel(b, w, "ndmGlass", archPoints(u, 0.7, 10.4, 11.4, 2), 8.2, -2.46);
	}
	slab(b, w, "marbleShade", -2.5, L + 2.5, 7.2, 7.68, -2.5, 0.22);
	slab(b, w, "marbleWall", 0, L, 13.6, 14, -2.5, 0.28);
	slab(b, w, "marble", 0, L, 8.55, 8.7, -0.52, -0.28);
	if (full) for (let u = 0.3; u < L - 0.2; u += 0.6) slab(b, w, "marbleColumn", u - 0.06, u + 0.06, 7.68, 8.56, -0.46, -0.34);
	slab(b, w, "marbleWall", -0.4, L + 0.4, 21.4, 21.9, -0.6, 0.4);
	if (full) for (let u = 0.3; u < L; u += 0.7) b.rib("marbleShade", w.at(u, 21.1), w.at(u, 21.4), 0.25, 0.28, w.out);
}

/** A pitched lead roof with hipped ends over a rectangle. */
function roof(b: Builder, x0: number, x1: number, z0: number, z1: number, rise: number, full: boolean): void {
	const y = 21.45;
	const alongX = x1 - x0 >= z1 - z0;
	const run = Math.min(x1 - x0, z1 - z0) / 2;
	const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2];
	const a: Vec3 = alongX ? [x0 + run, y + rise, mz] : [mx, y + rise, z0 + run];
	const c: Vec3 = alongX ? [x1 - run, y + rise, mz] : [mx, y + rise, z1 - run];
	const [nw, ne, se, sw]: [Vec3, Vec3, Vec3, Vec3] = [
		[x0, y, z0],
		[x1, y, z0],
		[x1, y, z1],
		[x0, y, z1],
	];
	if (alongX) {
		b.quad("pntLead", sw, se, c, a);
		b.quad("pntLead", ne, nw, a, c);
		b.tri("pntLead", nw, sw, a);
		b.tri("pntLead", se, ne, c);
	} else {
		b.quad("pntLead", se, ne, a, c);
		b.quad("pntLead", nw, sw, c, a);
		b.tri("pntLead", sw, se, c);
		b.tri("pntLead", ne, nw, a);
	}
	b.stick("pntSeam", a, c, 0.25);
	for (const [eave, ridge] of [
		[sw, a],
		[nw, a],
		[se, c],
		[ne, c],
	] as const)
		b.stick("pntSeam", eave, ridge, 0.18);
	if (!full) return;
	const length = alongX ? c[0] - a[0] : c[2] - a[2];
	for (let s = 0.8; s < length; s += 1.7)
		for (const side of [0, 1]) {
			const top: Vec3 = alongX ? [a[0] + s, y + rise, mz] : [mx, y + rise, a[2] + s];
			const eave: Vec3 = alongX ? [a[0] + s, y, side ? z1 : z0] : [side ? x1 : x0, y, a[2] + s];
			b.rib("pntSeam", eave, top, 0.11, 0.08, [0, 1, 0]);
		}
}

/** The great stair in the courtyard, with the two giants at its head. */
function giantsStair(b: Builder, full: boolean): void {
	const steps = full ? 30 : 12;
	const [start, end, rise] = [5.5, 14.4, 7.68];
	for (let i = 0; i < steps; i++)
		b.box("marbleWall", [start + (i * (end - start)) / steps, 0, -29], [start + ((i + 1) * (end - start)) / steps, ((i + 1) * rise) / steps, -23]);
	b.box("marble", [end, 7.2, -29], [16, rise, -23]);
	for (const z of [-29, -23]) {
		b.stick("marble", [start, 1.1, z], [end, rise + 1.1, z], 0.3, 0.22);
		for (let i = 0; i <= (full ? 20 : 5); i++) {
			const t = i / (full ? 20 : 5);
			b.stick("marbleColumn", [start + t * (end - start), t * rise, z], [start + t * (end - start), t * rise + 1.1, z], 0.16);
		}
		b.box("marble", [14.5, rise, z - 0.55], [15.5, rise + 0.6, z + 0.55]);
		statue(b, "marbleWall", [15, rise + 0.6, z], 3.4, full ? 12 : 5);
	}
}

/**
 * The Doge's Palace: the two arcaded fronts with their loggia, fretwork and lozenge walls, the canal and north sides, the courtyard and the lead roofs.
 * The sea front looks towards +z from x -36.2 to 37.4 at z 35.3; the canal side is at +x. Its footings go down to y -2.
 *
 * @param detail - `full` for a close look, `light` for a line-up.
 * @returns The mesh, in metres.
 * @example
 * ```ts
 * import { flatten, triangleCount } from "@johnmorrisdotca/tatemono-towers";
 * import { dogesPalace } from "@johnmorrisdotca/tatemono-towers/places/venice";
 *
 * console.log(triangleCount(flatten(dogesPalace("light"))));
 * ```
 */
export function dogesPalace(detail: Detail = "full"): Mesh {
	const b = new Builder();
	const full = detail === "full";

	// footings, paving and underside
	PALACE.forEach((p, i) => {
		const w = wall(p, PALACE[(i + 1) % PALACE.length]!);
		face(b, w, "marbleShade", 0, w.length, -2, 0, 0, 0.85);
	});
	for (const [x0, south, north] of [
		[-36.2, 35.3, 15],
		[-36.2, 15, -8],
		[-36.2, -8, -41.2],
		[-34, -41.2, -45],
		[16, -45, -78],
		[20, -78, -84],
		[20, -84, -94],
		[28, -94, -106.9],
	] as const) {
		level(b, "paving", 0, x0, south, north);
		level(b, "marbleShade", -2, x0, south, north, undefined, true);
	}

	showFront(b, wall(PALACE[0]!, PALACE[1]!), 17, true, full);
	showFront(b, wall(PALACE[14]!, PALACE[0]!), 18, false, full);
	corner(b, -36.2, 35.3, -1, 1, full);
	corner(b, 37.4, 35.3, 1, 1, full);
	corner(b, -36.2, -41.2, -1, -1, full);
	// the ends of the two arcades
	b.box("marbleShade", [-36.15, 0, -41.15], [-31.7, 13.6, -40.6]);
	b.box("marbleShade", [36.9, 0, 30.8], [37.35, 13.6, 35.25]);

	// canal side, split where the bridge comes in
	const door: Point = [39, -3.87];
	plainSide(b, wall(PALACE[1]!, PALACE[2]!), full);
	plainSide(b, wall(PALACE[2]!, door), full);
	bridgeDoor(b, wall(door, PALACE[3]!), full);
	for (let i = 3; i < 14; i++) plainSide(b, wall(PALACE[i]!, PALACE[i + 1]!), full);

	const court: readonly Point[] = [
		[16, 9],
		[-18, 9],
		[-18, -40],
		[16, -40],
	];
	court.forEach((p, i) => {
		courtSide(b, wall(p, court[(i + 1) % 4]!), full);
	});

	// wing tops and roofs
	const tops: readonly (readonly [number, number, number, number?])[] = [
		[-36.2, 35.3, 15],
		[-36.2, 15, 9],
		[-36.2, 9, -41.2, -18],
		[16, 9, -8],
		[16, -8, -40],
		[-34, -40, -45],
		[16, -45, -78],
		[20, -78, -84],
		[20, -84, -94],
		[28, -94, -106.9],
	];
	for (const [x0, south, north, x1] of tops) level(b, "pntLead", 21.4, x0, south, north, x1);
	roof(b, -35.4, 36.6, 9.6, 34.4, 2.7, full);
	roof(b, -35.4, -18.6, -40.4, 13, 2.4, full);
	roof(b, 16.6, 37.8, -58, 13, 2.4, full);
	roof(b, -33.2, 18, -44.4, -40.6, 1.1, full);
	roof(b, 16.6, 40.3, -78, -45, 2.3, full);
	roof(b, 20.6, 41.3, -93.5, -70, 2, full);
	roof(b, 28.6, 41.2, -106.3, -86, 1.8, full);
	for (const [x, z] of [
		[-27, 18],
		[-8, 16],
		[19, 18],
		[-29, -20],
		[33, -25],
		[33, -65],
		[36, -95],
	] as const) {
		b.turned(
			"marbleShade",
			[
				[0.45, 21.4],
				[0.4, 24.4],
				[0.8, 25.2],
				[0.7, 25.4],
			],
			x,
			z,
			full ? 10 : 5,
		);
		b.turned(
			"opening",
			[
				[0.7, 25.4],
				[0.05, 25.42],
			],
			x,
			z,
			full ? 10 : 5,
		);
	}

	for (const z of [-6, -18]) {
		b.turned(
			"buckinghamPalaceBronze",
			[
				[1.35, 0],
				[1.25, 0.25],
				[0.95, 0.4],
				[1.15, 0.9],
				[1.05, 1.2],
				[1.2, 1.35],
			],
			-3,
			z,
			full ? 16 : 6,
		);
		b.turned(
			"opening",
			[
				[1.2, 1.35],
				[0.05, 1.36],
			],
			-3,
			z,
			full ? 16 : 6,
		);
		if (full) for (let k = 0; k < 8; k++) statue(b, "buckinghamPalaceBronze", [-3 + Math.sin(k * 0.785) * 1.18, 0.4, z + Math.cos(k * 0.785) * 1.18], 0.7, 6);
	}
	giantsStair(b, full);
	return b.done();
}

// ---------------------------------------------------------------------------------------------------------------- Bridge of Sighs

/** A carved head: face, brow, eyes, nose and beard. */
function mask(b: Builder, w: Wall, u: number, y: number, size: number, full: boolean): void {
	const s = size / 2;
	plate(
		b,
		w,
		"ndmCarving",
		[
			[u - s * 0.5, y - s],
			[u + s * 0.5, y - s],
			[u + s * 0.9, y],
			[u + s * 0.6, y + s],
			[u - s * 0.6, y + s],
			[u - s * 0.9, y],
		],
		0,
		0.22,
	);
	slab(b, w, "ndmEdge", u - s * 0.12, u + s * 0.12, y - s * 0.25, y + s * 0.3, 0.2, 0.34);
	slab(b, w, "ndmEdge", u - s * 0.75, u + s * 0.75, y + s * 0.32, y + s * 0.5, 0.18, 0.3);
	if (!full) return;
	for (const side of [-1, 1]) {
		slab(b, w, "opening", u + side * s * 0.38 - s * 0.13, u + side * s * 0.38 + s * 0.13, y + s * 0.08, y + s * 0.27, 0.2, 0.235);
		b.stick("ndmCarving", w.at(u + side * s * 0.6, y + s, 0.15), w.at(u + side * s * 1.25, y + s * 0.35, 0.1), s * 0.25);
		b.stick("ndmCarving", w.at(u + side * s * 0.3, y - s * 0.4, 0.2), w.at(u + side * s * 0.1, y - s * 1.35, 0.15), s * 0.22);
	}
	slab(b, w, "opening", u - s * 0.3, u + s * 0.3, y - s * 0.55, y - s * 0.42, 0.2, 0.235);
}

/** A scroll wound in from `radius`, turning towards `turn`. */
function scroll(b: Builder, w: Wall, u: number, y: number, radius: number, turn: 1 | -1, n: number): void {
	const points = Array.from({ length: n + 1 }, (_, k): Point => {
		const t = k / n;
		const a = -Math.PI / 2 + t * Math.PI * 3;
		return [u + turn * Math.cos(a) * radius * (1 - t * 0.75), y + Math.sin(a) * radius * (1 - t * 0.75)];
	});
	moulding(b, w, "ndmEdge", points, radius * 0.25, 0.2);
}

/** A stone grille across a window: a lattice of slanting bars and small rings. */
function grille(b: Builder, w: Wall, u0: number, u1: number, y0: number, y1: number, full: boolean): void {
	const step = full ? 0.34 : 0.9;
	for (const s of [1, -1]) {
		const [first, last] = s === 1 ? [u0 + y0, u1 + y1] : [u0 - y1, u1 - y0];
		for (let c = first + step / 2; c < last; c += step) {
			const a = Math.max(u0, s === 1 ? c - y1 : c + y0);
			const z = Math.min(u1, s === 1 ? c - y0 : c + y1);
			if (z - a > 0.08) b.stick("ndmEdge", w.at(a, s * (c - a), -0.16), w.at(z, s * (c - z), -0.16), 0.065);
		}
	}
	if (!full) return;
	for (const x of [0.27, 0.73])
		for (const y of [0.27, 0.73]) moulding(b, w, "ndmEdge", circle(u0 + (u1 - u0) * x, y0 + (y1 - y0) * y, 0.18, 10), 0.065, 0.08, -0.15, true);
}

/** One of the two faces of the covered bridge, above its arch. */
function sighsFace(b: Builder, w: Wall, arch: readonly Point[], full: boolean): void {
	// the arch: two mouldings, the joints of its stones and the carved heads on them
	const lifted = (by: number): Point[] =>
		arch.map(([u, y]): Point => {
			const [dx, dy] = [u - 4.75, y + 0.72];
			const r = Math.hypot(dx, dy);
			return [clamp(4.75 + (dx * (r + by)) / r, 0.06, 9.44), y + (dy * by) / r];
		});
	moulding(b, w, "ndmEdge", lifted(0.1), 0.2, 0.2);
	moulding(b, w, "ndmEdge", lifted(0.62), 0.18, 0.16);
	if (full) {
		const [low, high] = [lifted(0.18), lifted(0.54)];
		for (let i = 1; i < arch.length - 1; i += 1) b.rib("ndmCarving", w.at(low[i]![0], low[i]![1]), w.at(high[i]![0], high[i]![1]), 0.04, 0.06, w.out);
	}
	const heads = full ? [-3.8, -3, -2.2, -1.5, -0.75, 0.75, 1.5, 2.2, 3, 3.8] : [-2.6, 2.6];
	for (const x of heads) mask(b, w, 4.75 + x, -0.72 + Math.sqrt(5.97 ** 2 - x * x) + 0.36, 0.42, full);
	mask(b, w, 4.75, 5.68, 0.62, full);
	for (const u of [0.95, 8.55]) {
		plate(b, w, "ndmCarving", circle(u, 5.2, 0.48, full ? 12 : 6), 0, 0.08);
		statue(b, "ndmEdge", w.at(u, 4.78, 0.2), 0.95, full ? 8 : 4);
		if (full) {
			moulding(b, w, "ndmEdge", circle(u, 5.2, 0.56, 16), 0.1, 0.14, 0, true);
			for (const side of [-1, 1]) scroll(b, w, u + side * 0.65, 5.45, 0.26, side === 1 ? 1 : -1, 14);
		}
	}
	slab(b, w, "ndmEdge", 0, 9.5, 5.98, 6.16, 0, 0.16);
	slab(b, w, "ndmStone", 0, 9.5, 6.16, 6.34, 0, 0.28);

	// the gallery wall with its two windows
	const holes = [3.15, 6.35];
	let from = 0;
	for (const u of holes) {
		const [u0, u1, y0, y1] = [u - 0.62, u + 0.62, 6.95, 8.3];
		for (const [a, c, low, high] of [
			[from, u0, 6.3, 9.3],
			[u0, u1, 6.3, y0],
			[u0, u1, y1, 9.3],
		] as const)
			pier(b, w, "ndmStone", a, c, low, high, 0.35);
		reveal(b, w, "ndmCarving", u0, u1, y0, y1, 0.35);
		grille(b, w, u0, u1, y0, y1, full);
		moulding(
			b,
			w,
			"ndmEdge",
			[
				[u0, y0],
				[u1, y0],
				[u1, y1],
				[u0, y1],
			],
			0.16,
			0.16,
			0,
			true,
		);
		slab(b, w, "ndmEdge", u0 - 0.22, u1 + 0.22, y0 - 0.25, y0 - 0.1, 0, 0.22);
		moulding(
			b,
			w,
			"ndmEdge",
			archPoints(u, 0.86, 8.5, 8.5 + 0.86, full ? 6 : 2).map(([x, y]): Point => [x, 8.5 + (y - 8.5) * 0.65]),
			0.14,
			0.2,
		);
		mask(b, w, u, 8.68, 0.34, full);
		if (full) for (const side of [-1, 1]) scroll(b, w, u + side * 0.88, 7.2, 0.18, side === 1 ? 1 : -1, 12);
		from = u1;
	}
	pier(b, w, "ndmStone", from, 9.5, 6.3, 9.3, 0.35);

	for (const u of [0.24, 1.9, 4.75, 7.6, 9.26]) {
		slab(b, w, "ndmEdge", u - 0.2, u + 0.2, 6.34, 9.3, 0, 0.13);
		slab(b, w, "ndmEdge", u - 0.24, u + 0.24, 6.34, 6.62, 0, 0.2);
		slab(b, w, "ndmCarving", u - 0.24, u + 0.24, 9.02, 9.3, 0, 0.22);
		if (full) {
			for (const x of [-0.1, 0, 0.1]) b.rib("ndmCarving", w.at(u + x, 6.75, 0.13), w.at(u + x, 8.9, 0.13), 0.035, 0.035, w.out);
			for (const side of [-1, 1]) scroll(b, w, u + side * 0.13, 9.14, 0.1, side === 1 ? 1 : -1, 10);
		}
	}
	for (const u of [1.07, 8.43]) {
		moulding(
			b,
			w,
			"ndmCarving",
			[
				[u - 0.5, 6.85],
				[u + 0.5, 6.85],
				[u + 0.5, 8.75],
				[u - 0.5, 8.75],
			],
			0.09,
			0.09,
			0,
			true,
		);
		statue(b, "ndmEdge", w.at(u, 6.95, 0.12), 1.55, full ? 8 : 4);
	}

	// entablature, curved pediment and its arms
	slab(b, w, "ndmStone", 0, 9.5, 9.3, 9.55, -0.35, 0.2);
	slab(b, w, "ndmEdge", 0, 9.5, 9.58, 9.8, -0.4, 0.34);
	if (full) for (let u = 0.15; u < 9.5; u += 0.28) slab(b, w, "ndmCarving", u - 0.07, u + 0.07, 9.43, 9.6, 0.18, 0.29);
	const n = full ? 20 : 8;
	const crown = Array.from({ length: n + 1 }, (_, k): Point => [7.65 - (5.8 * k) / n, 9.85 + Math.sin((Math.PI * k) / n) * 1.45]);
	plate(b, w, "ndmStone", [[1.85, 9.8], [7.65, 9.8], ...crown.slice(1, -1)], -0.32, 0.04);
	moulding(b, w, "ndmEdge", crown, 0.22, 0.24);
	scroll(b, w, 1.25, 10.3, 0.48, 1, full ? 28 : 10);
	scroll(b, w, 8.25, 10.3, 0.48, -1, full ? 28 : 10);
	plate(b, w, "ndmEdge", circle(4.75, 10.47, 0.46, full ? 14 : 6), 0, 0.17);
	mask(b, w, 4.75, 10.5, 0.48, full);
	statue(b, "ndmEdge", w.at(4.75, 11.25, -0.08), 1.05, full ? 10 : 4);
	for (const u of [0.3, 9.2]) statue(b, "ndmEdge", w.at(u, 9.8, 0), 0.9, full ? 8 : 4);
}

/**
 * The Bridge of Sighs: a covered limestone bridge on one arch, spanning x -4.75 to 4.75 and z -2.1 to 2.1, with two passages inside under a curved lead roof.
 * The ground or water is at y 0, the arch clears 5.25 m in the middle and the floor is at 6.3. The walls it joins carry it.
 *
 * @param detail - `full` for a close look, `light` for a line-up.
 * @returns The mesh, in metres.
 * @example
 * ```ts
 * import { boundsOf } from "@johnmorrisdotca/tatemono-towers";
 * import { bridgeOfSighs } from "@johnmorrisdotca/tatemono-towers/places/venice";
 *
 * console.log(boundsOf(bridgeOfSighs()).max[1]);
 * ```
 */
export function bridgeOfSighs(detail: Detail = "full"): Mesh {
	const b = new Builder();
	const full = detail === "full";
	const front = wall([-4.75, 2.1], [4.75, 2.1]);
	const back = wall([4.75, -2.1], [-4.75, -2.1]);
	const n = full ? 24 : 10;
	const arch = Array.from({ length: n + 1 }, (_, k): Point => {
		const x = (9.5 * k) / n - 4.75;
		return [x + 4.75, -0.72 + Math.sqrt(5.97 ** 2 - x * x)];
	});
	archFill(b, front, "ndmStone", arch, 6.1, 4.2);
	slab(b, front, "ndmStone", 0, 9.5, 6.1, 6.3, -4.2, 0);
	slab(b, front, "ndmStone", 0, 9.5, 9.3, 9.55, -4.2, 0);
	face(b, wall([4.75, 2.1], [4.75, -2.1]), "ndmStone", 0, 4.2, 2.9, 6.1);
	face(b, wall([-4.75, -2.1], [-4.75, 2.1]), "ndmStone", 0, 4.2, 2.9, 6.1);
	for (const u of [0, 9.15]) {
		slab(b, front, "ndmEdge", u, u + 0.35, 2.68, 2.92, -4.2, 0.18);
		slab(b, front, "ndmCarving", u, u + 0.35, 2.4, 2.68, -4.2, 0.04);
	}
	sighsFace(b, front, arch, full);
	sighsFace(b, back, arch, full);

	// the wall between the two passages, their floors and the framed doorways at each end
	b.box("ndmCarving", [-4.75, 6.3, -0.13], [4.75, 9.3, 0.13]);
	for (const z of [-0.94, 0.94]) b.quad("paving", [-4.75, 6.31, z + 0.8], [4.75, 6.31, z + 0.8], [4.75, 6.31, z - 0.8], [-4.75, 6.31, z - 0.8]);
	for (const x of [-4.75, 4.55]) {
		for (const z of [-2.1, -0.17, 1.75]) b.box("ndmEdge", [x, 6.3, z], [x + 0.2, 9.3, z + 0.35]);
		b.box("ndmEdge", [x, 8.85, -1.75], [x + 0.2, 9.3, 1.75]);
	}
	if (full) for (let x = -3.6; x < 4; x += 1.2) for (const z of [-0.94, 0.94]) b.stick("ndmStone", [x, 9.24, z - 0.81], [x, 9.24, z + 0.81], 0.16, 0.12);

	// lead roof
	const m = full ? 20 : 8;
	const curve = Array.from({ length: m + 1 }, (_, k): Point => [1.85 * Math.cos((Math.PI * k) / m), 9.8 + 1.15 * Math.sin((Math.PI * k) / m)]);
	for (let k = 0; k < m; k++) {
		const [[z0, y0], [z1, y1]] = [curve[k]!, curve[k + 1]!];
		b.quad("hagiaLead", [-4.75, y0, z0], [4.75, y0, z0], [4.75, y1, z1], [-4.75, y1, z1]);
		b.tri("ndmStone", [4.75, 9.8, 0], [4.75, y1, z1], [4.75, y0, z0]);
		b.tri("ndmStone", [-4.75, 9.8, 0], [-4.75, y0, z0], [-4.75, y1, z1]);
		for (let x = -4.68; x < 4.75; x += full ? 0.78 : 3.12) b.stick("pntSeam", [x, y0 + 0.03, z0], [x, y1 + 0.03, z1], 0.07);
	}
	b.stick("pntSeam", [-4.75, 10.97, 0], [4.75, 10.97, 0], 0.16);
	return b.done();
}

// ---------------------------------------------------------------------------------------------------------------- Ponte della Paglia

/** How high the flat top and the stairs of the Ponte della Paglia stand at x. */
const treadY = (x: number): number => Math.min(4.6, Math.max(1, Math.ceil((17.1 - Math.abs(x)) / (14.1 / 28) - 1e-6)) * (4.6 / 28));

/** The smooth line its balustrades follow. */
function gradeY(x: number): number {
	const s = Math.abs(x);
	if (s < 1) return 4.6;
	if (s < 5) return 4.6 - 0.0408 * (s - 1) ** 2;
	return 0.326 * (17.1 - s);
}

/** The underside of its arch. */
const vaultY = (x: number): number => -3.96 + Math.sqrt(7.66 ** 2 - x * x);

/** One curving balustrade: kerb, turned balusters, rail, posts and end scrolls. */
function balustrade(b: Builder, side: 1 | -1, full: boolean): void {
	const line = (x: number): number => side * (3.38 + 0.2 * Math.max(0, (Math.abs(x) - 12) / 5) ** 2);
	const n = full ? 68 : 24;
	const point = (x: number, y: number, off = 0): Vec3 => [x, y, line(x) + side * off];
	for (let i = 0; i < n; i++) {
		const [p, q] = [-16.9 + (33.8 * i) / n, -16.9 + (33.8 * (i + 1)) / n];
		const [l, r] = side === 1 ? [p, q] : [q, p];
		const low = (x: number): number => treadY(x) - 0.3;
		b.quad("marble", point(l, low(l), 0.11), point(r, low(r), 0.11), point(r, gradeY(r) + 0.35, 0.11), point(l, gradeY(l) + 0.35, 0.11));
		b.quad("marble", point(r, low(r), -0.11), point(l, low(l), -0.11), point(l, gradeY(l) + 0.35, -0.11), point(r, gradeY(r) + 0.35, -0.11));
		b.quad(
			"marbleWall",
			point(l, gradeY(l) + 0.35, 0.11),
			point(r, gradeY(r) + 0.35, 0.11),
			point(r, gradeY(r) + 0.35, -0.11),
			point(l, gradeY(l) + 0.35, -0.11),
		);
		b.stick("marbleWall", point(p, gradeY(p) + 1.15), point(q, gradeY(q) + 1.15), 0.18, 0.24);
		if (full) b.stick("marbleShade", point(p, gradeY(p) + 0.08, 0.1), point(q, gradeY(q) + 0.08, 0.1), 0.12, 0.08);
	}
	const posts = [-16.9, -11.4, -6, -1.8, 1.8, 6, 11.4, 16.9];
	const step = full ? 0.4 : 0.86;
	for (let x = -16.5; x < 16.6; x += step) {
		if (posts.some((post) => Math.abs(x - post) < 0.3) || (side === 1 && Math.abs(x) < 0.85)) continue;
		const [y0, y1] = [gradeY(x) + 0.34, gradeY(x) + 1.08];
		if (full)
			b.turned(
				"marble",
				[
					[0.07, y0],
					[0.12, y0 + 0.2],
					[0.045, y0 + 0.55],
					[0.085, y1],
				],
				x,
				line(x),
				6,
			);
		else b.stick("marble", point(x, y0), point(x, y1), 0.14);
	}
	for (const x of posts) {
		const [y, z] = [gradeY(x), line(x)];
		b.box("marble", [x - 0.18, treadY(x) - 0.2, z - 0.12], [x + 0.18, y + 1.22, z + 0.12]);
		b.box("marbleWall", [x - 0.2, y + 1.22, z - 0.12], [x + 0.2, y + 1.32, z + 0.12]);
		b.turned(
			"marbleWall",
			[
				[0.06, y + 1.32],
				[0.115, y + 1.44],
				[0.02, y + 1.56],
			],
			x,
			z,
			full ? 10 : 5,
		);
	}
	const w = side === 1 ? wall([-17.1, 3.47], [17.1, 3.47]) : wall([17.1, -3.47], [-17.1, -3.47]);
	for (const [u, turn] of [
		[0.46, -1],
		[33.74, 1],
	] as const) {
		const points = Array.from({ length: full ? 21 : 9 }, (_, k): Point => {
			const t = k / (full ? 20 : 8);
			return [
				u + turn * Math.cos(Math.PI / 2 - t * Math.PI * 2.6) * 0.38 * (1 - t * 0.7),
				0.55 + Math.sin(Math.PI / 2 - t * Math.PI * 2.6) * 0.38 * (1 - t * 0.7),
			];
		});
		moulding(b, w, "marbleWall", points, 0.13, 0.22);
	}
}

/** The stone and stairs of the bridge: both faces, every tread and riser, the vault and the footings. */
function pagliaBody(b: Builder, full: boolean): void {
	const deep = 3.55;
	const tread = 14.1 / 28;
	const parts = full ? 32 : 12;
	const cuts = [-6, 6, -3, 3];
	for (let i = 0; i < 28; i++) cuts.push(-17.1 + i * tread, 17.1 - i * tread);
	for (let k = 1; k < parts; k++) cuts.push(-6 + (12 * k) / parts);
	cuts.sort((p, q) => p - q);
	for (let i = 0; i + 1 < cuts.length; i++) {
		const [p, q] = [cuts[i]!, cuts[i + 1]!];
		if (q - p < 0.001) continue;
		const mid = (p + q) / 2;
		const over = Math.abs(mid) < 6;
		const top = treadY(mid);
		const [lp, lq] = over ? [vaultY(p), vaultY(q)] : [-2, -2];
		b.quad("marbleWall", [p, lp, deep], [q, lq, deep], [q, top, deep], [p, top, deep]);
		b.quad("marbleWall", [q, lq, -deep], [p, lp, -deep], [p, top, -deep], [q, top, -deep]);
		b.quad("greatWallAtMutianyuPaving", [p, top, deep], [q, top, deep], [q, top, -deep], [p, top, -deep]);
		b.quad("marbleShade", [p, lp, deep], [p, lp, -deep], [q, lq, -deep], [q, lq, deep]);
	}
	const rise = 4.6 / 28;
	for (let i = 0; i < 28; i++) {
		const x = 17.1 - i * tread;
		const [low, high] = [i === 0 ? -2 : i * rise, (i + 1) * rise];
		b.quad("marble", [x, low, deep], [x, low, -deep], [x, high, -deep], [x, high, deep]);
		b.quad("marble", [-x, low, -deep], [-x, low, deep], [-x, high, deep], [-x, high, -deep]);
		// nosings, but for the lowest step, which ends the bridge
		if (full && i > 0) for (const side of [-1, 1]) b.box("marbleWall", [side * x - 0.05, high - 0.045, -3.26], [side * x + 0.05, high + 0.012, 3.26]);
	}
	const spring = vaultY(6);
	b.quad("marbleShade", [6, -2, -deep], [6, -2, deep], [6, spring, deep], [6, spring, -deep]);
	b.quad("marbleShade", [-6, -2, deep], [-6, -2, -deep], [-6, spring, -deep], [-6, spring, deep]);
}

/** The arch stones, spandrel carving and coursed abutments of one face. */
function pagliaFace(b: Builder, w: Wall, full: boolean): void {
	const stones = full ? 25 : 11;
	const reach = Math.asin(6 / 7.66);
	const at = (r: number, a: number): Point => [17.1 + r * Math.sin(a), -3.96 + r * Math.cos(a)];
	for (let k = 0; k < stones; k++) {
		const a = -reach + (2 * reach * k) / stones + 0.003;
		const c = -reach + (2 * reach * (k + 1)) / stones - 0.003;
		const key = k === (stones - 1) / 2;
		plate(b, w, k % 2 ? "marble" : "marbleWall", [at(7.66, a), at(7.66, c), at(key ? 8.5 : 8.3, c), at(key ? 8.5 : 8.3, a)], 0, key ? 0.15 : 0.08);
	}
	const ring = (r: number): Point[] => Array.from({ length: (full ? 32 : 10) + 1 }, (_, k) => at(r, -reach + (2 * reach * k) / (full ? 32 : 10)));
	moulding(b, w, "marbleShade", ring(8.35), 0.11, 0.12);
	if (full) moulding(b, w, "marbleShade", ring(7.74), 0.07, 0.11);
	mask(b, w, 17.1, 4.02, 0.52, full);
	for (const x of [-5.2, 5.2]) {
		const u = 17.1 + x;
		moulding(b, w, "marbleShade", circle(u, 3.32, 0.42, full ? 18 : 8), 0.12, 0.12, 0, true);
		if (full) {
			for (let k = 0; k < 8; k++) b.rib("marble", w.at(u, 3.32), w.at(u + 0.33 * Math.cos(k * 0.785), 3.32 + 0.33 * Math.sin(k * 0.785)), 0.1, 0.08, w.out);
			slab(b, w, "marbleShade", u - 0.09, u + 0.09, 3.23, 3.41, 0, 0.14);
		}
	}
	for (let y = -1.45; y < 3; y += full ? 0.45 : 0.9) {
		const end = 17.1 - (y + 0.3) / 0.326;
		const start = y > 1.2 ? 6.7 + (y - 1.2) * 0.2 : 6.65;
		if (end - start < 0.5) continue;
		for (const side of [-1, 1]) {
			const far = Math.min(16.9, end);
			b.rib("marbleShade", w.at(17.1 + side * start, y), w.at(17.1 + side * far, y), 0.045, 0.025, w.out);
			if (full)
				for (let x = start + ((y + 2) % 0.9) + 0.3; x < far; x += 1.35)
					b.rib("marbleShade", w.at(17.1 + side * x, y), w.at(17.1 + side * x, y + 0.44), 0.035, 0.022, w.out);
		}
	}
}

/** The little carved shrine on the parapet facing the lagoon. */
function shrine(b: Builder, full: boolean): void {
	const w = wall([-1, 3.4], [1, 3.4]);
	slab(b, w, "marble", 0.22, 1.78, 4.62, 4.98, -0.14, 0.23);
	slab(b, w, "marbleWall", 0.35, 1.65, 4.98, 6.35, -0.12, 0.12);
	panel(b, w, "marbleShade", archPoints(1, 0.42, 5.65, 6.18, full ? 6 : 2), 5.08, 0.13);
	statue(b, "marbleWall", w.at(1, 5.08, 0.18), 0.95, full ? 10 : 4);
	for (const u of [0.43, 1.57]) column(b, w.at(u, 4.98, 0.17), 1.37, 0.07, full ? 8 : 4, full);
	slab(b, w, "marble", 0.25, 1.75, 6.35, 6.5, -0.18, 0.28);
	plate(
		b,
		w,
		"marbleWall",
		[
			[0.3, 6.5],
			[1.7, 6.5],
			[1, 7.05],
		],
		-0.12,
		0.2,
	);
	moulding(
		b,
		w,
		"marble",
		[
			[0.3, 6.5],
			[1, 7.05],
			[1.7, 6.5],
		],
		0.11,
		0.09,
		0.2,
	);
	statue(b, "marble", w.at(1, 7, 0.02), 0.5, full ? 8 : 4);
}

/**
 * The Ponte della Paglia: a white stone bridge 34.2 m along x and 7.4 m along z, with stepped approaches, one arch between abutments at x -6 and 6
 * and curving balustrades. The water or quay is at y 0, the arch clears 3.7 m in the middle and the footings go down to y -2.
 *
 * @param detail - `full` for a close look, `light` for a line-up.
 * @returns The mesh, in metres.
 * @example
 * ```ts
 * import { boundsOf } from "@johnmorrisdotca/tatemono-towers";
 * import { ponteDellaPaglia } from "@johnmorrisdotca/tatemono-towers/places/venice";
 *
 * console.log(boundsOf(ponteDellaPaglia()).min[1]);
 * ```
 */
export function ponteDellaPaglia(detail: Detail = "full"): Mesh {
	const b = new Builder();
	const full = detail === "full";
	pagliaBody(b, full);
	pagliaFace(b, wall([-17.1, 3.55], [17.1, 3.55]), full);
	pagliaFace(b, wall([17.1, -3.55], [-17.1, -3.55]), full);
	balustrade(b, 1, full);
	balustrade(b, -1, full);
	shrine(b, full);
	return b.done();
}
