// Five Venetian churches and monuments, each standing on its own origin: metres, y up, the ground at 0, the front towards +z.
// The forms are original and simplified. Sizes not fixed by the survey are estimates.
import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail } from "../types.ts";
import { add, cross, scale, sub, unit } from "../vec.ts";

type Pt = [number, number];

/** An upright wall to draw on: `a` runs to the right along `u`, `d` runs out of the wall along `n`, and y stays the height above the ground. */
interface Frame {
	x: number;
	z: number;
	u: Vec3;
	n: Vec3;
}

const TURN = Math.PI * 2;
const SIDES = [0, Math.PI / 2, Math.PI, -Math.PI / 2] as const;

const frame = (x: number, z: number, angle: number): Frame => ({ x, z, u: [Math.cos(angle), 0, -Math.sin(angle)], n: [Math.sin(angle), 0, Math.cos(angle)] });
const flipped = (f: Frame): Frame => ({ x: f.x, z: f.z, u: scale(f.u, -1), n: scale(f.n, -1) });
const at = (f: Frame, a: number, y: number, d = 0): Vec3 => [f.x + f.u[0] * a + f.n[0] * d, y, f.z + f.u[2] * a + f.n[2] * d];
/** The frame of one face of something `half` deep round (x, z). */
const face = (x: number, z: number, half: number, angle: number): Frame => frame(x + Math.sin(angle) * half, z + Math.cos(angle) * half, angle);

function box(b: Builder, material: MaterialName, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): void {
	b.block(material, [x0, y0, z0], [x1 - x0, 0, 0], [0, y1 - y0, 0], [0, 0, z1 - z0]);
}

/** A square box centred on (x, z). */
function square(b: Builder, material: MaterialName, x: number, z: number, half: number, y0: number, y1: number): void {
	box(b, material, x - half, y0, z - half, x + half, y1, z + half);
}

function slab(b: Builder, material: MaterialName, f: Frame, a0: number, a1: number, y0: number, y1: number, d0: number, d1: number): void {
	b.block(material, at(f, a0, y0, d0), scale(f.u, a1 - a0), [0, y1 - y0, 0], scale(f.n, d1 - d0));
}

const arc = (cx: number, spring: number, r: number, segs: number, rise = 1): Pt[] =>
	Array.from({ length: segs + 1 }, (_, i): Pt => [cx + r * Math.cos((i / segs) * Math.PI), spring + r * rise * Math.sin((i / segs) * Math.PI)]);

/** A flat arched face: a rectangle from y0 to the springing and a half circle above it. */
function panel(b: Builder, material: MaterialName, f: Frame, cx: number, y0: number, spring: number, r: number, d: number, segs: number): void {
	if (spring > y0 + 0.01) b.quad(material, at(f, cx - r, y0, d), at(f, cx + r, y0, d), at(f, cx + r, spring, d), at(f, cx - r, spring, d));
	const p = arc(cx, spring, r, segs);
	for (let i = 0; i < segs; i++) b.tri(material, at(f, cx, spring, d), at(f, p[i]![0], p[i]![1], d), at(f, p[i + 1]![0], p[i + 1]![1], d));
}

/** A moulded arch standing out of a wall: its front, underside and back of the ring. */
function band(b: Builder, material: MaterialName, f: Frame, cx: number, spring: number, r0: number, r1: number, d0: number, d1: number, segs: number): void {
	const inner = arc(cx, spring, r0, segs);
	const outer = arc(cx, spring, r1, segs);
	for (let i = 0; i < segs; i++) {
		const [p, q, s, t] = [inner[i]!, inner[i + 1]!, outer[i]!, outer[i + 1]!];
		b.quad(material, at(f, p[0], p[1], d1), at(f, s[0], s[1], d1), at(f, t[0], t[1], d1), at(f, q[0], q[1], d1));
		b.quad(material, at(f, p[0], p[1], d0), at(f, p[0], p[1], d1), at(f, q[0], q[1], d1), at(f, q[0], q[1], d0));
		b.quad(material, at(f, s[0], s[1], d1), at(f, s[0], s[1], d0), at(f, t[0], t[1], d0), at(f, t[0], t[1], d1));
	}
}

function spandrelFace(
	b: Builder,
	material: MaterialName,
	f: Frame,
	a0: number,
	a1: number,
	cx: number,
	spring: number,
	r: number,
	y1: number,
	d: number,
	segs: number,
): void {
	if (cx - r > a0 + 0.01) b.quad(material, at(f, a0, spring, d), at(f, cx - r, spring, d), at(f, cx - r, y1, d), at(f, a0, y1, d));
	if (a1 > cx + r + 0.01) b.quad(material, at(f, cx + r, spring, d), at(f, a1, spring, d), at(f, a1, y1, d), at(f, cx + r, y1, d));
	const p = arc(cx, spring, r, segs);
	for (let i = 0; i < segs; i++) {
		const [s, t] = [p[i]!, p[i + 1]!];
		b.quad(material, at(f, s[0], s[1], d), at(f, s[0], y1, d), at(f, t[0], y1, d), at(f, t[0], t[1], d));
	}
}

/** The wall over one arched opening, from its springing up to y1, with the underside of the arch and, if asked, the inner face. */
function spandrel(
	b: Builder,
	material: MaterialName,
	f: Frame,
	a0: number,
	a1: number,
	cx: number,
	spring: number,
	r: number,
	y1: number,
	d0: number,
	d1: number,
	segs: number,
	back = false,
): void {
	spandrelFace(b, material, f, a0, a1, cx, spring, r, y1, d1, segs);
	if (back) spandrelFace(b, material, flipped(f), -a1, -a0, -cx, spring, r, y1, -d0, segs);
	const p = arc(cx, spring, r, segs);
	for (let i = 0; i < segs; i++) {
		const [s, t] = [p[i]!, p[i + 1]!];
		b.quad(material, at(f, s[0], s[1], d0), at(f, s[0], s[1], d1), at(f, t[0], t[1], d1), at(f, t[0], t[1], d0));
	}
}

/** A solid with a round head: front, back, flanks and the curved roof. */
function archBlock(
	b: Builder,
	material: MaterialName,
	roof: MaterialName,
	f: Frame,
	cx: number,
	y0: number,
	spring: number,
	r: number,
	d0: number,
	d1: number,
	segs: number,
): void {
	panel(b, material, f, cx, y0, spring, r, d1, segs);
	panel(b, material, flipped(f), -cx, y0, spring, r, -d0, segs);
	const p = arc(cx, spring, r, segs);
	for (let i = 0; i < segs; i++) {
		const [s, t] = [p[i]!, p[i + 1]!];
		b.quad(roof, at(f, s[0], s[1], d1), at(f, s[0], s[1], d0), at(f, t[0], t[1], d0), at(f, t[0], t[1], d1));
	}
	if (spring <= y0 + 0.01) return;
	b.quad(material, at(f, cx + r, y0, d1), at(f, cx + r, y0, d0), at(f, cx + r, spring, d0), at(f, cx + r, spring, d1));
	b.quad(material, at(f, cx - r, y0, d0), at(f, cx - r, y0, d1), at(f, cx - r, spring, d1), at(f, cx - r, spring, d0));
}

/** A convex outline in (a, y), going counter-clockwise, given a thickness: a pediment, a wing, a shield. */
function extrude(b: Builder, material: MaterialName, f: Frame, outline: readonly Pt[], d0: number, d1: number): void {
	const ca = outline.reduce((sum, p) => sum + p[0], 0) / outline.length;
	const cy = outline.reduce((sum, p) => sum + p[1], 0) / outline.length;
	outline.forEach((p, i) => {
		const q = outline[(i + 1) % outline.length]!;
		b.tri(material, at(f, ca, cy, d1), at(f, p[0], p[1], d1), at(f, q[0], q[1], d1));
		b.tri(material, at(f, ca, cy, d0), at(f, q[0], q[1], d0), at(f, p[0], p[1], d0));
		b.quad(material, at(f, p[0], p[1], d1), at(f, p[0], p[1], d0), at(f, q[0], q[1], d0), at(f, q[0], q[1], d1));
	});
}

/** A barrel roof running along the frame's `n` from d0 to d1, closed at both ends. */
function vault(b: Builder, roof: MaterialName, end: MaterialName, f: Frame, half: number, rise: number, y: number, d0: number, d1: number, segs: number): void {
	const p = arc(0, y, half, segs, rise / half);
	b.skin(roof, [p.map(([a, h]) => at(f, a, h, d0)), p.map(([a, h]) => at(f, a, h, d1))], { closed: false });
	for (let i = 0; i < segs; i++) {
		const [s, t] = [p[i]!, p[i + 1]!];
		b.tri(end, at(f, 0, y, d1), at(f, s[0], s[1], d1), at(f, t[0], t[1], d1));
		b.tri(end, at(f, 0, y, d0), at(f, t[0], t[1], d0), at(f, s[0], s[1], d0));
	}
}

/** A body turned round an upright axis, or part of one. `smooth` rounds it from foot to head; otherwise each step of the profile keeps its edge. */
function revolve(
	b: Builder,
	material: MaterialName,
	x: number,
	z: number,
	profile: readonly Pt[],
	segs: number,
	smooth = false,
	from = 0,
	sweep = TURN,
	ribbed = false,
): void {
	const closed = sweep > TURN - 0.001;
	const ring = ([r, y]: Pt): Vec3[] =>
		Array.from({ length: closed ? segs : segs + 1 }, (_, c): Vec3 => {
			const a = from + (c / segs) * sweep;
			return [x + r * Math.sin(a), y, z + r * Math.cos(a)];
		});
	const options = ribbed ? { closed, shade: (_: number, c: number) => (c % 2 ? 0.87 : 1) } : { closed };
	if (smooth) b.skin(material, profile.map(ring), options);
	else for (let i = 0; i + 1 < profile.length; i++) b.skin(material, [ring(profile[i]!), ring(profile[i + 1]!)], options);
}

/** A raised dome, a little swollen above its foot, ribbed by its lead sheets. */
function dome(
	b: Builder,
	material: MaterialName,
	x: number,
	z: number,
	y: number,
	radius: number,
	height: number,
	top: number,
	rows: number,
	segs: number,
): void {
	const end = Math.acos(top / radius);
	const profile = Array.from({ length: rows + 1 }, (_, i): Pt => {
		const t = (i / rows) * end;
		return [radius * Math.cos(t) * (1 + 0.07 * Math.sin(2 * t)), y + (height * Math.sin(t)) / Math.sin(end)];
	});
	revolve(b, material, x, z, profile, segs, true, 0, TURN, true);
}

function blob(b: Builder, material: MaterialName, c: Vec3, rx: number, ry: number, rz: number, segs: number, rows: number): void {
	b.skin(
		material,
		Array.from({ length: rows + 1 }, (_, i) => {
			const t = (i / rows - 0.5) * Math.PI;
			return Array.from({ length: segs }, (_, k): Vec3 => {
				const a = (k / segs) * TURN;
				return [c[0] + rx * Math.cos(t) * Math.sin(a), c[1] + ry * Math.sin(t), c[2] + rz * Math.cos(t) * Math.cos(a)];
			});
		}),
	);
}

/** A tapered round member from p to q. */
function limb(b: Builder, material: MaterialName, p: Vec3, q: Vec3, r0: number, r1: number, segs: number): void {
	const w = unit(sub(q, p));
	const u = unit(cross(Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], w));
	const v = cross(w, u);
	const ring = (centre: Vec3, r: number): Vec3[] =>
		Array.from({ length: segs }, (_, i): Vec3 => add(centre, add(scale(u, r * Math.cos((i / segs) * TURN)), scale(v, r * Math.sin((i / segs) * TURN)))));
	b.skin(material, [ring(p, r0), ring(q, r1)]);
}

const ngon = (x: number, z: number, apothem: number, sides: number): Pt[] =>
	Array.from({ length: sides }, (_, i): Pt => {
		const a = Math.PI / sides + (i / sides) * TURN;
		const r = apothem / Math.cos(Math.PI / sides);
		return [x + r * Math.sin(a), z + r * Math.cos(a)];
	});

/** A flat-sided block on a many-cornered plan, closed above and below. */
function solid(b: Builder, material: MaterialName, plan: readonly Pt[], y0: number, y1: number): void {
	b.prism(material, plan, y0, y1);
	const cx = plan.reduce((sum, p) => sum + p[0], 0) / plan.length;
	const cz = plan.reduce((sum, p) => sum + p[1], 0) / plan.length;
	plan.forEach((p, i) => {
		const q = plan[(i + 1) % plan.length]!;
		// `ngon` goes counter-clockwise seen from above, so the underside takes its corners the other way
		b.tri(material, [cx, y0, cz], [q[0], y0, q[1]], [p[0], y0, p[1]]);
	});
}

/** A column with base and capital; far off, a plain round shaft. */
function column(b: Builder, material: MaterialName, x: number, y: number, z: number, height: number, r: number, full: boolean): void {
	if (!full) {
		b.tube(material, [x, y, z], [x, y + height, z], r * 2);
		return;
	}
	revolve(
		b,
		"marble",
		x,
		z,
		[
			[r * 1.5, y],
			[r * 1.5, y + height * 0.04],
			[r, y + height * 0.08],
		],
		10,
	);
	revolve(
		b,
		material,
		x,
		z,
		[
			[r, y + height * 0.08],
			[r * 0.96, y + height * 0.4],
			[r * 0.82, y + height * 0.89],
		],
		10,
		true,
	);
	revolve(
		b,
		"marble",
		x,
		z,
		[
			[r * 0.82, y + height * 0.89],
			[r * 1.05, y + height * 0.91],
			[r * 1.45, y + height * 0.98],
			[r * 1.45, y + height],
			[0.01, y + height],
		],
		10,
	);
}

/** A robed figure standing on `p`, `height` tall. */
function statue(b: Builder, material: MaterialName, p: Vec3, height: number, full: boolean): void {
	const [x, y, z] = p;
	if (!full) {
		b.tube(material, p, [x, y + height, z], height * 0.22);
		return;
	}
	revolve(
		b,
		material,
		x,
		z,
		[
			[height * 0.19, y],
			[height * 0.12, y + height * 0.42],
			[height * 0.17, y + height * 0.67],
			[height * 0.05, y + height * 0.79],
		],
		8,
		true,
	);
	blob(b, material, [x, y + height * 0.88, z], height * 0.1, height * 0.12, height * 0.1, 8, 4);
}

function crossFinial(b: Builder, x: number, y: number, z: number, height: number): void {
	b.stick("gilt", [x, y, z], [x, y + height, z], height * 0.09);
	b.stick("gilt", [x - height * 0.25, y + height * 0.7, z], [x + height * 0.25, y + height * 0.7, z], height * 0.09);
}

/** The open turret that crowns a dome. It stands about 4.9 radii high. */
function lantern(b: Builder, x: number, z: number, y: number, r: number, full: boolean): void {
	const segs = full ? 16 : 8;
	revolve(
		b,
		"marble",
		x,
		z,
		[
			[r * 1.3, y - 0.3],
			[r * 1.3, y + 0.4],
			[r * 0.6, y + 0.4],
		],
		segs,
	);
	revolve(
		b,
		"opening",
		x,
		z,
		[
			[r * 0.62, y + 0.4],
			[r * 0.62, y + r * 1.9],
		],
		segs,
		true,
	);
	if (full)
		for (let k = 0; k < 8; k++) {
			const a = (k / 8) * TURN;
			column(b, "marbleColumn", x + Math.sin(a) * r * 0.9, y + 0.4, z + Math.cos(a) * r * 0.9, r * 1.9 - 0.4, r * 0.11, true);
		}
	else
		for (const a of SIDES)
			b.tube(
				"marble",
				[x + Math.sin(a) * r * 0.75, y, z + Math.cos(a) * r * 0.75],
				[x + Math.sin(a) * r * 0.75, y + r * 1.9, z + Math.cos(a) * r * 0.75],
				r * 0.3,
			);
	revolve(
		b,
		"marble",
		x,
		z,
		[
			[r * 0.6, y + r * 1.9],
			[r * 1.18, y + r * 1.9],
			[r * 1.18, y + r * 2.2],
			[r, y + r * 2.2],
		],
		segs,
	);
	dome(b, "hagiaLead", x, z, y + r * 2.2, r, r * 1.2, r * 0.12, full ? 6 : 3, segs);
	if (full) blob(b, "gilt", [x, y + r * 3.5, z], r * 0.22, r * 0.22, r * 0.22, 8, 4);
	crossFinial(b, x, y + r * 3.3, z, r * 1.6);
}

/** A half-round apse facing `angle`, with its plinth, cornice, windows and half dome. */
function apse(b: Builder, x: number, z: number, angle: number, r: number, height: number, full: boolean): void {
	const segs = full ? 20 : 8;
	const from = angle - Math.PI / 2;
	revolve(
		b,
		"marbleWall",
		x,
		z,
		[
			[r, 0],
			[r, height],
		],
		segs,
		true,
		from,
		Math.PI,
	);
	revolve(
		b,
		"marbleShade",
		x,
		z,
		[
			[r + 0.3, 0],
			[r + 0.3, 0.7],
			[r, 0.7],
		],
		segs,
		false,
		from,
		Math.PI,
	);
	revolve(
		b,
		"marble",
		x,
		z,
		[
			[r, height - 0.6],
			[r + 0.4, height - 0.6],
			[r + 0.4, height],
			[r, height],
		],
		segs,
		false,
		from,
		Math.PI,
	);
	const rows = full ? 7 : 4;
	const cap = Array.from({ length: rows + 1 }, (_, i): Pt => {
		const t = ((i / rows) * Math.PI) / 2;
		return [Math.max(0.02, r * Math.cos(t)), height + r * 0.55 * Math.sin(t)];
	});
	revolve(b, "hagiaLead", x, z, cap, segs, true, from, Math.PI, true);
	for (const k of [-1, 0, 1]) {
		const a = angle + k * 0.82;
		const f = face(x, z, r, a);
		const w = Math.min(1.3, r * 0.17);
		panel(b, "opening", f, 0, height * 0.3, height * 0.66, w, 0.08, full ? 8 : 4);
		band(b, "marble", f, 0, height * 0.66, w, w * 1.3, -0.1, 0.25, full ? 8 : 4);
		if (full) slab(b, "marble", f, -w * 1.3, w * 1.3, height * 0.3 - 0.3, height * 0.3, -0.1, 0.35);
	}
}

/** An open bell stage: corner piers and, on each side, a row of arches on columns, seen through from both sides. */
function belfry(b: Builder, x: number, z: number, half: number, pier: number, y0: number, spring: number, y1: number, bays: number, full: boolean): void {
	for (const sx of [-1, 1]) for (const sz of [-1, 1]) square(b, "marble", x + sx * (half - pier / 2), z + sz * (half - pier / 2), pier / 2, y0, y1);
	const width = 2 * (half - pier);
	const bay = width / bays;
	for (const angle of SIDES) {
		const f = face(x, z, half, angle);
		for (let k = 0; k < bays; k++) {
			const a0 = -width / 2 + bay * k;
			const cx = a0 + bay / 2;
			spandrel(b, "marble", f, a0, a0 + bay, cx, spring, bay * 0.4, y1, -0.8, -0.1, full ? 10 : 5, true);
			if (full) band(b, "marbleShade", f, cx, spring, bay * 0.4, bay * 0.48, -0.1, 0.08, 10);
			if (k > 0) {
				const p = at(f, a0, y0, -0.45);
				column(b, "marbleColumn", p[0], y0, p[2], spring - y0, bay * 0.09, full);
			}
		}
		if (full) slab(b, "marble", f, -width / 2, width / 2, y0 + 1.05, y0 + 1.25, -0.5, -0.3);
	}
	if (!full) return;
	for (const s of [-1, 1]) {
		const bx = x + s * half * 0.28;
		revolve(
			b,
			"hassanIiMosqueBronze",
			bx,
			z,
			[
				[half * 0.18, y0 + 2],
				[half * 0.13, y0 + 2.4],
				[half * 0.09, y0 + 3.2],
				[0.02, y0 + 3.4],
			],
			12,
			true,
		);
		b.stick("door", [bx, y0 + 3.4, z], [bx, y1, z], 0.18);
	}
	b.stick("door", [x - half + pier, y1 - 0.4, z], [x + half - pier, y1 - 0.4, z], 0.3);
}

/** A winged lion seen side on, in relief on a wall. */
function reliefLion(b: Builder, f: Frame, y: number, size: number, full: boolean): void {
	const segs = full ? 10 : 6;
	const body = at(f, 0, y + size * 0.9, 0.25);
	const along = Math.abs(f.u[0]);
	blob(b, "white", body, size * (0.25 + 1.05 * along), size * 0.48, size * (1.3 - 1.05 * along), segs, 4);
	const head = at(f, -size * 1.35, y + size * 1.4, 0.4);
	blob(b, "white", head, size * 0.45, size * 0.48, size * 0.45, segs, 4);
	for (const a of [-1, -0.6, 0.6, 1]) b.stick("white", at(f, a * size, y + size * 0.9, 0.3), at(f, a * size * 1.15, y, 0.3), size * 0.22);
	extrude(
		b,
		"white",
		f,
		[
			[-size * 0.5, y + size * 1.15],
			[size * 0.5, y + size * 1.15],
			[size * 1.5, y + size * 2.4],
		],
		0.2,
		0.4,
	);
	b.stick("white", at(f, size, y + size, 0.25), at(f, size * 1.75, y + size * 1.7, 0.25), size * 0.14);
}

/** One of the four gilded horses over the great door. */
function horse(b: Builder, f: Frame, a: number, y: number, full: boolean): void {
	const p = (da: number, dy: number, d: number): Vec3 => at(f, a + da, y + dy, d);
	b.stick("giltOld", p(0, 1.45, 1.5), p(0, 1.6, 3), 0.65, 0.75);
	b.stick("giltOld", p(0, 1.6, 2.8), p(0, 2.65, 3.35), 0.38, 0.48);
	if (!full) return;
	b.stick("giltOld", p(0, 2.65, 3.3), p(0, 2.3, 3.95), 0.3, 0.34);
	for (const s of [-0.22, 0.22]) {
		b.stick("giltOld", p(s, 0, 1.65), p(s, 1.5, 1.6), 0.17);
		b.stick("giltOld", p(s, s > 0 ? 0.55 : 0, s > 0 ? 3.45 : 2.85), p(s, 1.5, 2.9), 0.17);
		b.stick("giltOld", p(s * 0.7, 2.7, 3.25), p(s, 3.05, 3.2), 0.1);
	}
	b.stick("giltOld", p(0, 1.6, 1.5), p(0, 0.6, 1.1), 0.2);
}

/**
 * Saint Mark's Basilica: five arched portals in two tiers of marble columns with gold mosaics, Gothic gables and pinnacles,
 * and five lead domes with lanterns over a Greek cross, with apses at the back and sides.
 * About 65 m wide and 89 m deep, the body 13 m high, the front towards +z.
 *
 * @param detail - `light` for the silhouette far off, `full` for a close look.
 * @returns The mesh.
 * @example
 * ```ts
 * import { stMarksBasilica } from "@johnmorrisdotca/tatemono-towers/places/venice";
 *
 * const mesh = stMarksBasilica("light");
 * ```
 */
export function stMarksBasilica(detail: Detail = "full"): Mesh {
	const b = new Builder();
	const full = detail === "full";
	const segs = full ? 16 : 6;

	// the body: x0, z0, x1, z1, height
	const blocks: [number, number, number, number, number][] = [
		[-32, 26, 32, 37, 13],
		[-18, -36.5, 18, 26, 13],
		[18, -18, 32.5, 8, 13],
		[-32.5, -18, -18, 8, 13],
		[18, 8, 25, 26, 9],
		[-25, 8, -18, 26, 9],
		[18, -36, 23, -18, 9],
		[-23, -36, -18, -18, 9],
	];
	for (const [x0, z0, x1, z1, h] of blocks) {
		box(b, "marbleShade", x0 - 0.3, 0, z0 - 0.3, x1 + 0.3, 0.6, z1 + 0.3);
		box(b, "marbleWall", x0, 0.6, z0, x1, h, z1);
		box(b, "marble", x0 - 0.35, h - 0.6, z0 - 0.35, x1 + 0.35, h + 0.15, z1 + 0.35);
		box(b, "hagiaLead", x0 + 0.4, h + 0.15, z0 + 0.4, x1 - 0.4, h + 0.35, z1 - 0.4);
	}

	// blind arcades round the flanks: frame, length, bays, wall height
	const walls: [Frame, number, number, number][] = [];
	for (const s of [-1, 1]) {
		const out = (s * Math.PI) / 2;
		walls.push([frame(s * 32.5, -5, out), 24, 3, 13], [frame(s * 32, 31.5, out), 10, 2, 13], [frame(s * 25, 17, out), 17, 3, 9]);
		walls.push([frame(s * 23, -21.2, out), 4, 1, 9], [frame(s * 23, -33.8, out), 4, 1, 9]);
		walls.push([frame(s * 28.7, 8, 0), 6.5, 1, 13], [frame(s * 28, -18, Math.PI), 8, 1, 13]);
	}
	for (const [f, length, bays, h] of walls) {
		const bay = length / bays;
		for (let k = 0; k < bays; k++) {
			const cx = -length / 2 + bay * (k + 0.5);
			const r = Math.min(bay * 0.36, 2.9);
			const spring = h - 1.4 - r * 1.2;
			panel(b, "marbleShade", f, cx, 0.6, spring, r, 0.06, segs);
			band(b, "marble", f, cx, spring, r, r * 1.18, 0, 0.35, segs);
			panel(b, "opening", f, cx, spring - 2.2, spring, r * 0.5, 0.12, full ? 8 : 3);
			if (!full) continue;
			band(b, "veniceRose", f, cx, spring, r * 0.5, r * 0.66, 0, 0.22, 10);
			slab(b, "marble", f, cx - r, cx + r, spring - 2.5, spring - 2.2, 0, 0.4);
			for (const side of [-1, 1]) {
				const p = at(f, cx + side * r * 1.08, 0, 0.42);
				column(b, side < 0 ? "veniceRose" : "marbleColumn", p[0], 0.6, p[2], spring - 0.6, 0.24, true);
			}
		}
	}

	// apses: three at the back, one on each side of the sanctuary
	apse(b, 0, -36.5, Math.PI, 11.2, 12.4, full);
	for (const s of [-1, 1]) {
		apse(b, s * 14.8, -36, Math.PI, 3.2, 9, full);
		apse(b, s * 23, -27.5, (s * Math.PI) / 2, 4.2, 9, full);
	}

	// the arms of the cross
	vault(b, "hagiaLead", "marbleWall", frame(0, 0, 0), 9.5, 3.4, 13.2, -36.5, 37, full ? 16 : 6);
	vault(b, "hagiaLead", "marbleWall", frame(0, -5, Math.PI / 2), 8.5, 3.2, 13.2, -32.5, 32.5, full ? 16 : 6);

	// the west front: the wall at z = 37, its piers and arches standing 3 m before it
	const front = frame(0, 37, 0);
	const spring = 6;
	const portals: [number, number][] = [
		[-25.5, 4.8],
		[-13.5, 4.8],
		[0, 6.2],
		[13.5, 4.8],
		[25.5, 4.8],
	];
	const piers: Pt[] = [
		[-32, -30.3],
		[-20.7, -18.3],
		[-8.7, -6.2],
		[6.2, 8.7],
		[18.3, 20.7],
		[30.3, 32],
	];
	for (const [a0, a1] of piers) {
		slab(b, "marbleWall", front, a0, a1, 0, 12.7, 0, 3);
		slab(b, "marbleShade", front, a0 - 0.2, a1 + 0.2, 0, 0.9, 0, 3.4);
		slab(b, "marble", front, a0 - 0.1, a1 + 0.1, 4.8, 5.3, 0, 3.75);
		slab(b, "marble", front, a0 - 0.1, a1 + 0.1, 8.9, 9.4, 0, 3.6);
		const centres = full ? [a0 + (a1 - a0) * 0.27, a0 + (a1 - a0) * 0.73] : [(a0 + a1) / 2];
		centres.forEach((a, i) => {
			column(b, i ? "marbleColumn" : "veniceRose", a, 0.9, 40.35, 3.9, 0.28, full);
			column(b, i ? "marbleGrey" : "marbleColumn", a, 5.3, 40.3, 3.6, 0.25, full);
		});
	}
	for (const [cx, r] of portals) {
		spandrel(b, "marbleWall", front, cx - r, cx + r, cx, spring, r, 12.7, 0, 3, segs);
		const door = r * 0.46;
		slab(b, "door", front, cx - door, cx + door, 0, 4.8, 0, 0.14);
		slab(b, "marble", front, cx - r * 0.93, cx + r * 0.93, 4.8, 5.9, 0, 0.55);
		panel(b, "giltOld", front, cx, 5.9, spring, r * 0.8, 0.12, segs);
		band(b, "marble", front, cx, spring, r * 0.8, r * 0.9, 0, 0.8, segs);
		band(b, "marble", front, cx, spring, r, r + 0.55, 2.9, 3.4, segs);
		if (full) {
			band(b, "marbleShade", front, cx, spring, r * 0.9, r * 0.95, 0, 1.6, segs);
			band(b, "veniceRose", front, cx, spring, r * 0.95, r, 0, 2.4, segs);
			band(b, "giltOld", front, cx, spring, r + 0.55, r + 0.8, 2.9, 3.25, segs);
			b.stick("opening", at(front, cx, 0, 0.18), at(front, cx, 4.8, 0.18), 0.12);
			for (let k = -4; k <= 4; k++) b.stick("marbleShade", at(front, cx + k * r * 0.19, 5.05, 0.6), at(front, cx + k * r * 0.19, 5.65, 0.6), 0.25, 0.12);
			for (let k = -2; k <= 2; k++) {
				const fx = cx + k * r * 0.24;
				const h = r * (0.34 - Math.abs(k) * 0.06);
				const colour: MaterialName = k === 0 ? "basilBlue" : k % 2 ? "veniceRose" : "basilGreen";
				panel(b, colour, front, fx, 6.1, 6.1 + h, r * 0.07, 0.18, 6);
				panel(b, "ivory", front, fx, 6.35 + h + r * 0.07, 6.35 + h + r * 0.07, r * 0.045, 0.2, 6);
			}
		}
		for (const side of [-1, 1]) {
			const jambs: Pt[] = full
				? [
						[0.4, 2.1],
						[0.95, 0.75],
					]
				: [[0.5, 1.6]];
			for (const [inset, d] of jambs) {
				const a = cx + side * (r - inset);
				column(b, side < 0 ? "marbleColumn" : "veniceRose", a, 0, 37 + d, 2.9, 0.22, full);
				column(b, "marbleColumn", a, 3.25, 37 + d, 2.75, 0.2, full);
				if (full) slab(b, "marble", front, a - 0.35, a + 0.35, 2.9, 3.25, 0, d + 0.35);
			}
		}
	}

	// the loggia floor, its parapet and the horses
	slab(b, "marble", front, -32.5, 32.5, 12.7, 13.4, 0, 3.6);
	b.stick("marble", at(front, -32.3, 14.35, 3.35), at(front, 32.3, 14.35, 3.35), 0.22);
	for (let a = -32; a <= 32; a += full ? 0.8 : 8) b.stick("marbleColumn", at(front, a, 13.4, 3.35), at(front, a, 14.3, 3.35), 0.18);
	for (const a of [-3.6, -1.3, 1.3, 3.6]) horse(b, front, a, 13.4, full);

	// the upper tier: five lunettes under ogee gables
	for (const [cx, portal] of portals) {
		const r = portal === 6.2 ? 6.4 : 4.9;
		const head = 15.6;
		archBlock(b, "marbleWall", "hagiaLead", front, cx, 13.4, head, r, -3, 0.5, segs);
		panel(b, cx === 0 ? "opening" : "giltOld", front, cx, 13.4, head, r * 0.72, 0.56, segs);
		band(b, "marble", front, cx, head, r * 0.72, r, 0.4, 0.95, segs);
		if (full) {
			band(b, "giltOld", front, cx, head, r * 0.8, r * 0.87, 0.9, 1.05, segs);
			if (cx === 0) {
				for (const k of [-0.48, -0.24, 0, 0.24, 0.48])
					b.stick("marble", at(front, k * r, 13.4, 0.62), at(front, k * r, head + r * 0.72 * Math.sqrt(1 - (k / 0.72) ** 2), 0.62), 0.16);
				b.stick("marble", at(front, -r * 0.72, head, 0.64), at(front, r * 0.72, head, 0.64), 0.2);
			} else
				for (const k of [-2, -1, 0, 1, 2]) {
					const fx = cx + k * r * 0.22;
					const top = head + (k === 0 ? 1.3 : 0.5 - Math.abs(k) * 0.2);
					panel(b, k === 0 ? "veniceRose" : "basilBlue", front, fx, 13.8, top, r * 0.07, 0.62, 6);
				}
		}
		const crest = head + r;
		const peak = crest + (cx === 0 ? 4.6 : 3.4);
		for (const s of [-1, 1]) {
			const line: Pt[] = [0, 20, 40, 58].map(
				(deg): Pt => [cx + s * (r + 0.25) * Math.cos((deg * Math.PI) / 180), head + (r + 0.25) * Math.sin((deg * Math.PI) / 180)],
			);
			line.push([cx + s * r * 0.27, crest + 0.9], [cx + s * r * 0.09, crest + 1.9], [cx, peak]);
			for (let i = 0; i + 1 < line.length; i++) {
				const [p, q] = [line[i]!, line[i + 1]!];
				b.stick("marble", at(front, p[0], p[1], 0.75), at(front, q[0], q[1], 0.75), 0.36, 0.5);
				// the gable's field, given both windings so that it closes from either side of the front
				if (i >= 3) {
					b.tri("marbleWall", at(front, cx, crest - 0.2, 0.7), at(front, p[0], p[1], 0.7), at(front, q[0], q[1], 0.7));
					b.tri("marbleWall", at(front, cx, crest - 0.2, 0.7), at(front, q[0], q[1], 0.7), at(front, p[0], p[1], 0.7));
				}
				// saints and crockets climbing the crest, short of the peak
				if (full && i > 0 && i < line.length - 2) statue(b, i % 2 ? "marble" : "ivory", at(front, q[0], q[1], 0.75), i % 2 ? 1.25 : 0.75, i % 2 === 1);
			}
		}
		statue(b, cx === 0 ? "gilt" : "marble", at(front, cx, peak, 0.75), cx === 0 ? 2.6 : 2, full);
		if (cx === 0) {
			panel(b, "basilBlue", front, 0, crest + 0.4, crest + 1, 1.3, 0.8, segs);
			extrude(
				b,
				"gilt",
				front,
				[
					[-1, crest + 0.65],
					[0.8, crest + 0.65],
					[1.1, crest + 1.9],
					[-0.7, crest + 1.35],
				],
				0.8,
				0.95,
			);
		}
	}

	// tabernacles and pinnacles between the gables
	for (const x of [-31.4, -19.5, -7.9, 7.9, 19.5, 31.4]) {
		const z = 37.8;
		square(b, "marble", x, z, 1.15, 13.4, 14.4);
		if (full) {
			for (const sx of [-0.8, 0.8]) for (const sz of [-0.8, 0.8]) column(b, "marbleColumn", x + sx, 14.4, z + sz, 4.2, 0.17, true);
			statue(b, "marble", [x, 14.4, z], 2.8, true);
		} else square(b, "marbleWall", x, z, 0.85, 14.4, 18.6);
		square(b, "marble", x, z, 1.25, 18.6, 19.3);
		if (full)
			for (const angle of SIDES) {
				const f = face(x, z, 1.15, angle);
				extrude(
					b,
					"marbleWall",
					f,
					[
						[-1.1, 19.3],
						[1.1, 19.3],
						[0, 21.3],
					],
					-0.2,
					0,
				);
				for (const s of [-1, 1]) b.stick("marble", at(f, s * 1.15, 19.3, 0), at(f, 0, 21.4, 0), 0.18);
				statue(b, "ivory", at(f, 1.05, 19.3, 0), 1.3, false);
			}
		b.prism("marble", ngon(x, z, 0.07, 4), 19.3, 25, { flare: 13, top: false });
		if (full) blob(b, "giltOld", [x, 25, z], 0.25, 0.25, 0.25, 8, 4);
		crossFinial(b, x, 24.9, z, 1.5);
	}

	// five domes on windowed drums: x, z, radius, height. The windows stand clear of the barrel roofs.
	const domes: [number, number, number, number][] = [
		[0, -5, 9.4, 13],
		[0, 17, 8.3, 11.2],
		[0, -27, 8.1, 11],
		[-22, -5, 7.7, 10.5],
		[22, -5, 7.7, 10.5],
	];
	for (const [x, z, r, h] of domes) {
		const round = full ? 40 : 12;
		revolve(
			b,
			"marbleWall",
			x,
			z,
			[
				[r * 0.97, 13.2],
				[r * 0.97, 19.8],
			],
			round,
			true,
		);
		revolve(
			b,
			"marble",
			x,
			z,
			[
				[r * 0.97, 19.8],
				[r + 0.4, 19.8],
				[r + 0.4, 20.4],
				[r * 0.98, 20.6],
			],
			round,
		);
		const windows = full ? 16 : 8;
		for (let k = 0; k < windows; k++) {
			const f = face(x, z, r * 0.97, ((k + 0.5) / windows) * TURN);
			panel(b, "opening", f, 0, 17, 18.4, r * 0.09, 0.08, full ? 6 : 3);
			if (full) band(b, "marble", f, 0, 18.4, r * 0.09, r * 0.13, -0.1, 0.25, 6);
		}
		dome(b, "hagiaLead", x, z, 20.5, r, h, 1.4, full ? 12 : 5, full ? 40 : 14);
		lantern(b, x, z, 20.5 + h, 1.6, full);
	}
	return b.done();
}

/** The little marble loggia before the bell tower: three arches, paired columns and a carved attic, 9 m high and 8 m deep. */
function loggetta(b: Builder, full: boolean): void {
	const front = frame(0, 14, 0);
	const segs = full ? 14 : 6;
	box(b, "marbleShade", -7.8, 0, 6, 7.8, 0.25, 15);
	box(b, "marble", -7.4, 0.25, 6, 7.4, 0.5, 14.5);
	for (const [a0, a1] of [
		[-7, -5.9],
		[-2.9, -1.5],
		[1.5, 2.9],
		[5.9, 7],
	] as Pt[]) {
		slab(b, "marble", front, a0, a1, 0.5, 6.4, -1, 0);
		slab(b, "marbleShade", front, a0 - 0.1, a1 + 0.1, 0.5, 1.6, -1.1, 0.65);
	}
	for (const cx of [-4.4, 0, 4.4]) {
		spandrel(b, "marble", front, cx - 1.5, cx + 1.5, cx, 4.3, 1.5, 6.4, -1, 0, segs, true);
		band(b, "veniceRose", front, cx, 4.3, 1.5, 1.8, -0.05, 0.15, segs);
	}
	for (const a of [-6.45, -2.55, -1.85, 1.85, 2.55, 6.45]) column(b, "veniceRose", a, 1.6, 14.35, 4.8, 0.23, full);
	for (const s of [-1, 1]) {
		box(b, "marble", s * 7 - 0.5 - s * 0.5, 0.5, 6, s * 7 + 0.5 - s * 0.5, 6.4, 13);
		const side = frame(s * 7, 10, (s * Math.PI) / 2);
		panel(b, "marbleShade", side, 0, 1.6, 4.2, 1.6, 0.06, segs);
		if (full) band(b, "veniceRose", side, 0, 4.2, 1.6, 1.9, 0, 0.18, segs);
		if (full) statue(b, "kmkCast", [s * 2.2, 1.8, 14.15], 2.5, true);
	}
	box(b, "marble", -7.3, 6.4, 6, 7.3, 7.1, 14.4);
	box(b, "marbleWall", -7, 7.1, 6, 7, 8.6, 13.8);
	box(b, "marble", -7.2, 8.6, 6, 7.2, 9, 14.1);
	for (const cx of [-4.4, 0, 4.4]) {
		slab(b, "veniceRose", front, cx - 1.6, cx + 1.6, 7.3, 8.4, -0.2, -0.14);
		for (const k of full ? [-0.9, 0, 0.9] : [0]) statue(b, "white", [cx + k, 7.3, 13.95], 1.1, full);
	}
	// the door into the tower, seen through the arches
	const back = frame(0, 6, 0);
	panel(b, "door", back, 0, 0.5, 3.6, 1.2, 0.06, segs);
	band(b, "marble", back, 0, 3.6, 1.2, 1.6, 0, 0.3, segs);
}

/**
 * Saint Mark's Campanile: a 12 m square brick shaft, an arched belfry, an upper stage with white reliefs, a green copper
 * pyramid and a golden angel at 98.6 m, with the marble loggetta at its foot towards +z.
 *
 * @param detail - `light` for the silhouette far off, `full` for a close look.
 * @returns The mesh.
 * @example
 * ```ts
 * import { stMarksCampanile } from "@johnmorrisdotca/tatemono-towers/places/venice";
 *
 * const mesh = stMarksCampanile("light");
 * ```
 */
export function stMarksCampanile(detail: Detail = "full"): Mesh {
	const b = new Builder();
	const full = detail === "full";

	square(b, "marbleShade", 0, 0, 6.5, 0, 0.5);
	square(b, "romanBrick", 0, 0, 6, 0.5, 53.75);
	for (const angle of SIDES) {
		const f = face(0, 0, 6, angle);
		for (const a of [-5.4, -1.9, 1.9, 5.4]) slab(b, "romanBrick", f, a - 0.55, a + 0.55, 9.2, 53.75, 0, 0.35);
		slab(b, "romanBrick", f, -6, 6, 8.5, 9.4, 0, 0.45);
		for (const [cx, r] of [
			[-3.65, 1.2],
			[0, 1.35],
			[3.65, 1.2],
		] as Pt[])
			spandrel(b, "romanBrick", f, cx - r, cx + r, cx, 51.2, r, 53.75, 0, 0.35, full ? 10 : 4);
		for (const y of full ? [13, 20.5, 28, 35.5, 43] : [17, 31, 45]) {
			slab(b, "opening", f, -0.32, 0.32, y, y + 1.7, 0, 0.07);
			if (!full) continue;
			slab(b, "marble", f, -0.55, 0.55, y - 0.25, y, 0, 0.22);
			slab(b, "marble", f, -0.5, 0.5, y + 1.7, y + 1.92, 0, 0.18);
		}
	}

	square(b, "marble", 0, 0, 6.5, 53.75, 54.35);
	square(b, "marble", 0, 0, 6.85, 54.35, 55);
	belfry(b, 0, 0, 6.1, 1.5, 55, 60.5, 63.2, 4, full);
	square(b, "marble", 0, 0, 6.45, 63.2, 63.8);
	square(b, "marble", 0, 0, 6.8, 63.8, 64.5);

	square(b, "romanBrick", 0, 0, 5.4, 64.5, 74);
	for (const [i, angle] of SIDES.entries()) {
		const f = face(0, 0, 5.4, angle);
		for (const a of [-4.95, 4.95]) slab(b, "marble", f, a - 0.45, a + 0.45, 64.5, 74, 0, 0.25);
		slab(b, "veniceRose", f, -3.9, 3.9, 66, 72.8, 0, 0.12);
		for (const a of [-4.05, 4.05]) slab(b, "marble", f, a - 0.18, a + 0.18, 65.8, 73, 0, 0.3);
		for (const y of [65.8, 73]) slab(b, "marble", f, -4.25, 4.25, y - 0.18, y + 0.18, 0, 0.35);
		if (i % 2) reliefLion(b, f, 67.4, 2, full);
		else {
			// Venice as Justice, enthroned between two small lions
			slab(b, "white", f, -1.4, 1.4, 66.2, 67.4, 0, 0.5);
			const seat = at(f, 0, 67.4, 0.5);
			statue(b, "white", seat, 4.8, full);
			for (const s of [-1, 1]) {
				blob(b, "white", at(f, s * 2.4, 67, 0.4), 0.7, 0.65, 0.5, full ? 10 : 6, 4);
				b.stick("white", at(f, s * 0.6, 70.4, 0.6), at(f, s * 2.1, 70 + s * 0.7, 0.5), 0.28);
			}
		}
		// the gallery rail
		const rail = face(0, 0, 6.5, angle);
		b.stick("marble", at(rail, -6.5, 65.55, 0), at(rail, 6.5, 65.55, 0), 0.2);
		for (let a = -6.5; a < 6.4; a += full ? 0.65 : 3.25) b.stick("marbleColumn", at(rail, a, 64.5, 0), at(rail, a, 65.5, 0), 0.18);
	}
	square(b, "marble", 0, 0, 5.75, 74, 74.6);
	square(b, "marble", 0, 0, 6, 74.6, 75.2);

	b.prism("copper", ngon(0, 0, 0.5, 4), 75.2, 93.2, { flare: 11.2 });
	if (full)
		for (const angle of SIDES) {
			const f = frame(0, 0, angle);
			b.stick("copperDark", at(f, -5.6, 75.2, 5.6), at(f, -0.5, 93.2, 0.5), 0.28);
			for (const k of [-0.5, 0, 0.5]) b.stick("copperDark", at(f, k * 5.6, 75.2, 5.62), at(f, k * 0.5, 93.2, 0.52), 0.14);
		}

	square(b, "marble", 0, 0, 0.65, 93.2, 93.7);
	blob(b, "gilt", [0, 94, 0], 0.4, 0.4, 0.4, full ? 12 : 6, 4);
	revolve(
		b,
		"gilt",
		0,
		0,
		[
			[0.62, 94.3],
			[0.3, 95.8],
			[0.45, 96.8],
			[0.14, 97.25],
		],
		full ? 12 : 6,
		true,
	);
	blob(b, "gilt", [0, 97.55, 0], 0.3, 0.36, 0.3, full ? 10 : 6, 4);
	b.stick("gilt", [0.35, 96.7, 0], [0.75, 98.55, 0.15], 0.14);
	b.stick("gilt", [-0.35, 96.7, 0], [-0.9, 96.3, 0.5], 0.14);
	for (const s of [-1, 1]) {
		const wing: [Vec3, Vec3, Vec3] = [
			[s * 0.25, 96.8, -0.15],
			[s * 1.9, 98.3, -0.5],
			[s * 1.1, 95.5, -0.4],
		];
		b.tri("gilt", wing[0], wing[1], wing[2]);
		b.tri("gilt", wing[0], wing[2], wing[1]);
	}

	loggetta(b, full);
	return b.done();
}

/** A half-round thermal window with its two mullions and moulding. */
function thermal(b: Builder, f: Frame, cx: number, spring: number, r: number, d: number, full: boolean): void {
	const segs = full ? 14 : 5;
	panel(b, "opening", f, cx, spring, spring, r, d + 0.06, segs);
	band(b, "marble", f, cx, spring, r, r * 1.16, d - 0.1, d + 0.25, segs);
	slab(b, "marble", f, cx - r * 1.16, cx + r * 1.16, spring - 0.3, spring, d - 0.1, d + 0.35);
	if (!full) return;
	for (const k of [-0.34, 0.34]) b.stick("marble", at(f, cx + k * r, spring, d + 0.1), at(f, cx + k * r, spring + r * 0.94, d + 0.1), 0.22);
}

/** A triangular pediment with raking cornices. */
function pediment(b: Builder, f: Frame, half: number, y: number, rise: number, d0: number, d1: number): void {
	extrude(
		b,
		"marbleWall",
		f,
		[
			[-half, y],
			[half, y],
			[0, y + rise],
		],
		d0,
		d1,
	);
	for (const s of [-1, 1]) b.stick("marble", at(f, s * (half + 0.3), y, d1), at(f, 0, y + rise + 0.15, d1), 0.45, 0.6);
	slab(b, "marble", f, -half - 0.35, half + 0.35, y - 0.15, y + 0.25, d0, d1 + 0.3);
}

/** San Giorgio's bell tower: brick shaft, marble belfry, drum, pointed lead cap and angel, 75 m in all. */
function giorgioTower(b: Builder, x: number, z: number, full: boolean): void {
	square(b, "marble", x, z, 3.9, 0, 3);
	square(b, "romanBrick", x, z, 3.5, 3, 44);
	for (const angle of SIDES) {
		const f = face(x, z, 3.5, angle);
		for (const a of [-3.1, 0, 3.1]) slab(b, "romanBrick", f, a - 0.4, a + 0.4, 3, 42, 0, 0.25);
		slab(b, "romanBrick", f, -3.5, 3.5, 42, 44, 0, 0.25);
		for (const y of full ? [12, 22, 32] : [22]) slab(b, "opening", f, 1.25, 1.85, y, y + 1.8, 0, 0.07);
	}
	square(b, "marble", x, z, 4.1, 44, 45.2);
	belfry(b, x, z, 3.5, 1, 45.2, 50.2, 53, 2, full);
	square(b, "marble", x, z, 4, 53, 53.7);
	square(b, "marble", x, z, 4.2, 53.7, 54.4);
	if (full)
		for (const angle of SIDES) {
			const rail = face(x, z, 3.9, angle);
			b.stick("marble", at(rail, -3.9, 55.4, 0), at(rail, 3.9, 55.4, 0), 0.18);
			for (let a = -3.9; a < 3.8; a += 0.65) b.stick("marbleColumn", at(rail, a, 54.4, 0), at(rail, a, 55.4, 0), 0.16);
		}
	solid(b, "marbleWall", ngon(x, z, 3, 8), 54.4, 58.8);
	for (let k = 0; k < 8; k++) panel(b, "opening", face(x, z, 3, (k / 8) * TURN), 0, 55.6, 57.2, 0.6, 0.06, full ? 8 : 3);
	solid(b, "marble", ngon(x, z, 3.35, 8), 58.8, 59.6);
	revolve(
		b,
		"hagiaLead",
		x,
		z,
		[
			[3.15, 59.6],
			[2.75, 61.4],
			[1.75, 64.6],
			[0.9, 68.2],
			[0.35, 71],
		],
		full ? 24 : 10,
		true,
		0,
		TURN,
		true,
	);
	blob(b, "gilt", [x, 71.3, z], 0.45, 0.45, 0.45, full ? 10 : 6, 4);
	statue(b, "gilt", [x, 71.6, z], 3.4, full);
}

/**
 * San Giorgio Maggiore: a white Palladian front of four giant columns and a pediment over a lower, wider one, a long
 * barrel-roofed nave, one lead dome at the crossing, a choir, and a 75 m bell tower behind at x = -24, z = -24.
 * The church is 75 m long, the front towards +z.
 *
 * @param detail - `light` for the silhouette far off, `full` for a close look.
 * @returns The mesh.
 * @example
 * ```ts
 * import { sanGiorgioMaggiore } from "@johnmorrisdotca/tatemono-towers/places/venice";
 *
 * const mesh = sanGiorgioMaggiore("light");
 * ```
 */
export function sanGiorgioMaggiore(detail: Detail = "full"): Mesh {
	const b = new Builder();
	const full = detail === "full";
	const segs = full ? 18 : 7;

	const blocks: [number, number, number, number, number, MaterialName][] = [
		[-8.5, -8, 8.5, 35.4, 20, "romanBrick"],
		[-15, 8, 15, 35.4, 11, "romanBrick"],
		[-19, -7, 19, 8, 20, "romanBrick"],
		[-8, -30, 8, -7, 17, "romanBrick"],
		[-14, -18, 14, -7, 10, "romanBrick"],
		[-20.5, -27, -7.5, -21, 8, "veniceCream"],
	];
	for (const [x0, z0, x1, z1, h, material] of blocks) {
		box(b, "marbleShade", x0 - 0.25, 0, z0 - 0.25, x1 + 0.25, 1, z1 + 0.25);
		box(b, material, x0, 1, z0, x1, h, z1);
		box(b, "marble", x0 - 0.35, h - 0.55, z0 - 0.35, x1 + 0.35, h + 0.1, z1 + 0.35);
	}
	vault(b, "hagiaLead", "marbleWall", frame(0, 0, 0), 8.5, 5, 20.1, 0.5, 35.4, segs);
	vault(b, "hagiaLead", "marbleWall", frame(0, 0.5, Math.PI / 2), 7.5, 5, 20.1, -19, 19, segs);
	vault(b, "hagiaLead", "marbleWall", frame(0, 0, 0), 8, 4.2, 17.1, -30, -7, segs);
	vault(b, "tile", "veniceCream", frame(0, -24, Math.PI / 2), 3, 1.6, 8.1, -20.5, -8, full ? 8 : 4);

	// lean-to roofs over the aisles
	for (const s of [-1, 1]) {
		const a: Vec3 = [s * 15.3, 11.1, 35.4];
		const c: Vec3 = [s * 15.3, 11.1, 8];
		const d: Vec3 = [s * 8.5, 14.8, 8];
		const e: Vec3 = [s * 8.5, 14.8, 35.4];
		if (s > 0) {
			b.quad("tile", a, c, d, e);
			b.tri("romanBrick", [8.5, 11.1, 8], d, c);
			b.tri("romanBrick", [8.5, 11.1, 35.4], a, e);
		} else {
			b.quad("tile", e, d, c, a);
			b.tri("romanBrick", [-8.5, 11.1, 8], c, d);
			b.tri("romanBrick", [-8.5, 11.1, 35.4], e, a);
		}
		for (const z of [13, 21.5, 30]) {
			thermal(b, frame(s * 8.5, z, (s * Math.PI) / 2), 0, 16, 2.6, 0, full);
			thermal(b, frame(s * 15, z, (s * Math.PI) / 2), 0, 6, 2.5, 0, full);
		}
		for (const z of [-13, -24]) thermal(b, frame(s * 8, z, (s * Math.PI) / 2), 0, 12.5, 2.2, 0, full);
		apse(b, s * 19, 0.5, (s * Math.PI) / 2, 5.5, 15, full);
		thermal(b, frame(s * 19, 0.5, (s * Math.PI) / 2), 0, 20.5, 3, 0, full);
		if (full) for (const z of [8, 17.2, 25.8, 34.6]) box(b, "marble", s * 15 - 0.35, 1, z - 0.6, s * 15 + 0.35, 10.5, z + 0.6);
	}
	apse(b, 0, -30, Math.PI, 7.5, 13.5, full);

	// the front
	const front = frame(0, 36, 0);
	box(b, "marbleShade", -16.5, 0, 35, 16.5, 0.35, 37.5);
	slab(b, "marbleWall", front, -9, 9, 0.35, 22.2, -0.8, 0);
	for (const s of [-1, 1]) {
		slab(b, "marbleWall", front, s * 12.5 - 3.5, s * 12.5 + 3.5, 0.35, 12.2, -0.8, -0.2);
		const wing: Pt[] =
			s > 0
				? [
						[9, 12.2],
						[16, 12.2],
						[9, 17.6],
					]
				: [
						[-16, 12.2],
						[-9, 12.2],
						[-9, 17.6],
					];
		extrude(b, "marbleWall", front, wing, -0.8, -0.2);
		b.stick("marble", at(front, s * 16.3, 12.3, -0.1), at(front, s * 9, 17.9, -0.1), 0.5, 0.7);
		slab(b, "marble", front, s * 12.65 - 3.65, s * 12.65 + 3.65, 11.2, 12.4, -0.4, 0.4);
		for (const a of [10, 15.5]) {
			slab(b, "marbleColumn", front, s * a - 0.45, s * a + 0.45, 0.35, 11.2, -0.3, 0.2);
			slab(b, "marble", front, s * a - 0.65, s * a + 0.65, 10.4, 11.2, -0.3, 0.35);
		}
		// a memorial in each wing
		const cx = s * 12.75;
		slab(b, "marble", front, cx - 1.9, cx + 1.9, 3.2, 3.7, -0.3, 0.45);
		slab(b, "marbleShade", front, cx - 1.4, cx + 1.4, 3.7, 8, -0.3, -0.1);
		for (const k of [-1.55, 1.55]) column(b, "marbleColumn", cx + k, 3.7, 36.15, 4.3, 0.23, full);
		pediment(b, frame(cx, 36, 0), 1.8, 8.15, 1.4, -0.3, 0.25);
		statue(b, "marble", [cx, 4, 36.15], 3, full);
		statue(b, "marble", at(front, s * 16, 12.4, -0.3), 2.4, full);
		// niches between the giant columns
		panel(b, "marbleShade", front, s * 5.15, 7, 11.5, 1.2, 0.06, segs);
		band(b, "marble", front, s * 5.15, 11.5, 1.2, 1.55, 0, 0.3, segs);
		slab(b, "marble", front, s * 5.15 - 1.55, s * 5.15 + 1.55, 6.5, 7, 0, 0.6);
		statue(b, "marble", [s * 5.15, 7, 36.45], 4, full);
		statue(b, "marble", at(front, s * 9, 22.4, 0.5), 2.8, full);
	}
	for (const a of [-7.5, -2.9, 2.9, 7.5]) {
		slab(b, "marble", front, a - 1.05, a + 1.05, 0.35, 4.4, 0, 1.45);
		slab(b, "marble", front, a - 1.2, a + 1.2, 0.35, 1, 0, 1.5);
		slab(b, "marble", front, a - 1.2, a + 1.2, 3.9, 4.4, 0, 1.5);
		if (full) slab(b, "marbleShade", front, a - 0.65, a + 0.65, 1.5, 3.4, 1.4, 1.48);
		column(b, "marbleColumn", a, 4.4, 36.65, 15.2, 0.68, full);
		if (full) for (const k of [-0.6, -0.3, 0, 0.3, 0.6]) b.stick("marble", at(front, a + k, 18, 1.55), at(front, a + k * 1.5, 19.3, 1.7), 0.18);
	}
	slab(b, "marble", front, -9.1, 9.1, 19.6, 20.6, -0.2, 1.4);
	slab(b, "marbleShade", front, -9, 9, 20.6, 21.5, -0.2, 1.25);
	slab(b, "marble", front, -9.5, 9.5, 21.5, 22.2, -0.2, 1.5);
	pediment(b, front, 9.2, 22.3, 5.6, -0.8, 1.1);
	statue(b, "marble", at(front, 0, 28, 0.5), 3, full);
	slab(b, "opening", front, -1.9, 1.9, 0.35, 7.2, 0, 0.1);
	for (const s of [-1, 1]) slab(b, "marble", front, s * 2.15 - 0.3, s * 2.15 + 0.3, 0.35, 7.4, 0, 0.45);
	slab(b, "marble", front, -2.6, 2.6, 7.2, 8, 0, 0.55);
	pediment(b, front, 2.5, 8.15, 1.6, 0, 0.45);
	slab(b, "marbleShade", front, -2.2, 2.2, 12.5, 16.5, 0, 0.2);
	if (full) for (const y of [12.4, 16.6]) slab(b, "marble", front, -2.5, 2.5, y - 0.2, y + 0.2, 0, 0.4);

	// the dome at the crossing
	solid(b, "romanBrick", ngon(0, 0.5, 8.8, 8), 20, 25.6);
	solid(b, "marble", ngon(0, 0.5, 9.2, 8), 25, 25.8);
	const round = full ? 40 : 14;
	revolve(
		b,
		"marbleWall",
		0,
		0.5,
		[
			[8, 25.8],
			[8, 31],
		],
		round,
		true,
	);
	revolve(
		b,
		"marble",
		0,
		0.5,
		[
			[8, 31],
			[8.9, 31],
			[8.9, 31.7],
			[8.2, 32],
		],
		round,
	);
	for (let k = 0; k < (full ? 16 : 8); k++) {
		const f = face(0, 0.5, 8, ((k + 0.5) / (full ? 16 : 8)) * TURN);
		panel(b, "opening", f, 0, 27, 29.2, 0.8, 0.1, full ? 8 : 3);
		if (full) band(b, "marble", f, 0, 29.2, 0.8, 1.05, -0.1, 0.25, 8);
	}
	dome(b, "hagiaLead", 0, 0.5, 31.9, 8.4, 10.2, 1.4, full ? 12 : 5, round);
	lantern(b, 0, 0.5, 42.1, 1.65, full);

	giorgioTower(b, -24, -24, full);
	return b.done();
}

/** One of the great scroll buttresses round the Salute's drum, with a saint standing on its coil. */
function scroll(b: Builder, x: number, z: number, angle: number, full: boolean): void {
	const f = frame(x, z, angle);
	const steps = full ? 12 : 4;
	const t = 0.42;
	const line = Array.from({ length: steps + 1 }, (_, i): Pt => {
		const s = i / steps;
		return [10.4 + s * 3.5, 20.1 + 6.4 * (1 - s) ** 2.2];
	});
	for (let i = 0; i < steps; i++) {
		const [[d0, y0], [d1, y1]] = [line[i]!, line[i + 1]!];
		b.quad("marble", at(f, t, 18, d0), at(f, t, y0, d0), at(f, t, y1, d1), at(f, t, 18, d1));
		b.quad("marble", at(f, -t, 18, d1), at(f, -t, y1, d1), at(f, -t, y0, d0), at(f, -t, 18, d0));
		b.quad("marble", at(f, -t, y0, d0), at(f, -t, y1, d1), at(f, t, y1, d1), at(f, t, y0, d0));
	}
	// the coil at the foot, a drum lying on its side
	const [dc, yc, r, w] = [14, 19.7, 1.3, 0.6];
	const sides = full ? 20 : 8;
	const rim = (i: number): Pt => [dc + r * Math.cos((i / sides) * TURN), yc + r * Math.sin((i / sides) * TURN)];
	for (let i = 0; i < sides; i++) {
		const [[d0, y0], [d1, y1]] = [rim(i), rim(i + 1)];
		b.tri("marble", at(f, w, yc, dc), at(f, w, y1, d1), at(f, w, y0, d0));
		b.tri("marble", at(f, -w, yc, dc), at(f, -w, y0, d0), at(f, -w, y1, d1));
		b.quad("marble", at(f, -w, y1, d1), at(f, -w, y0, d0), at(f, w, y0, d0), at(f, w, y1, d1));
	}
	if (full)
		for (const side of [-1, 1])
			for (let i = 0; i < 20; i++) {
				const coil = (k: number): Vec3 => {
					const a = (k / 10) * TURN * 0.9;
					const radius = r * 0.85 * (1 - k / 25);
					return at(f, side * (w + 0.04), yc + radius * Math.sin(a), dc + radius * Math.cos(a));
				};
				b.stick("marbleShade", coil(i), coil(i + 1), 0.13);
			}
	statue(b, "marbleWall", at(f, 0, 20.9, 13.9), 2.5, full);
}

/** One of the two slim towers behind the Salute's sanctuary. */
function saluteTower(b: Builder, x: number, z: number, full: boolean): void {
	square(b, "marbleWall", x, z, 2.3, 0, 27);
	for (const y of [12.5, 19.5, 27]) square(b, "marble", x, z, 2.6, y, y + 0.6);
	for (const angle of SIDES) {
		const f = face(x, z, 2.3, angle);
		panel(b, "opening", f, 0, 22, 24.4, 0.75, 0.06, full ? 8 : 3);
		if (full) band(b, "marble", f, 0, 24.4, 0.75, 1.05, 0, 0.2, 8);
	}
	belfry(b, x, z, 2.2, 0.75, 27.6, 31, 32.6, 1, full);
	square(b, "marble", x, z, 2.55, 32.6, 33.4);
	solid(b, "marbleWall", ngon(x, z, 1.7, 8), 33.4, 35.2);
	solid(b, "marble", ngon(x, z, 1.95, 8), 35.2, 35.6);
	dome(b, "hagiaLead", x, z, 35.6, 1.9, 2.8, 0.25, full ? 8 : 3, full ? 20 : 8);
	if (full) blob(b, "gilt", [x, 38.6, z], 0.3, 0.3, 0.3, 8, 4);
	crossFinial(b, x, 38.4, z, 1.8);
}

/**
 * Santa Maria della Salute: a white octagon 18 m to its cornice with six chapels round it, a great lead dome with its
 * lantern over sixteen scroll buttresses, a sanctuary under a second, lower dome, and two bell towers. About 44 m wide
 * and 72 m long, the main dome at z = 6, the front towards +z.
 *
 * @param detail - `light` for the silhouette far off, `full` for a close look.
 * @returns The mesh.
 * @example
 * ```ts
 * import { salute } from "@johnmorrisdotca/tatemono-towers/places/venice";
 *
 * const mesh = salute("light");
 * ```
 */
export function salute(detail: Detail = "full"): Mesh {
	const b = new Builder();
	const full = detail === "full";
	const segs = full ? 16 : 6;
	const z = 6;

	// the plinth and the steps up from the water
	solid(b, "marbleShade", ngon(0, z, 16.2, 8), 0, 1.2);
	for (let i = 0; i < 4; i++) box(b, i % 2 ? "marble" : "marbleShade", -11 + i * 0.5, i * 0.3, 20, 11 - i * 0.5, (i + 1) * 0.3, 30 - i * 0.8);

	b.prism("marbleWall", ngon(0, z, 15, 8), 1.2, 17.2, { top: false });
	solid(b, "marble", ngon(0, z, 15.7, 8), 17.2, 18);
	b.prism("hagiaLead", ngon(0, z, 10.8, 8), 18, 21, { flare: 15 / 10.8 });
	for (let k = 0; k < 8; k++) {
		const corner = frame(0, z, ((k + 0.5) / 8) * TURN);
		slab(b, "marble", corner, -0.8, 0.8, 1.2, 17.2, 15.7, 16.55);
		if (full) {
			slab(b, "marble", corner, -1, 1, 1.2, 3, 15.7, 16.75);
			slab(b, "marble", corner, -1.05, 1.05, 15.8, 17.2, 15.7, 16.8);
		}
		statue(b, "marble", at(corner, 0, 18, 15.9), 2.4, full);
	}

	// six chapels, on every side but the front and the sanctuary
	for (const k of [1, 2, 3, 5, 6, 7]) {
		const f = frame(0, z, (k / 8) * TURN);
		slab(b, "marbleShade", f, -5.35, 5.35, 0, 1.2, 14.5, 21.9);
		slab(b, "marbleWall", f, -5, 5, 1.2, 10, 14.5, 21.3);
		slab(b, "marble", f, -5.35, 5.35, 10, 10.9, 14.5, 21.9);
		archBlock(b, "marbleWall", "hagiaLead", f, 0, 10.9, 11.2, 4.5, 14.5, 21.3, segs);
		thermal(b, f, 0, 11.4, 3.1, 21.3, full);
		for (const a of full ? [-4.4, -2.3, 2.3, 4.4] : [-4.4, 4.4]) slab(b, "marble", f, a - 0.4, a + 0.4, 1.2, 10, 21.3, 21.7);
		panel(b, "opening", f, 0, 3.5, 6.8, 1.3, 21.36, segs);
		band(b, "marble", f, 0, 6.8, 1.3, 1.75, 21.25, 21.6, segs);
		statue(b, "marble", at(f, 0, 15.9, 20.9), 2.4, full);
		thermal(b, f, 0, 15.8, 1.15, 15, full);
	}

	// the great doorway
	const front = frame(0, z, 0);
	slab(b, "marbleWall", front, -7.5, 7.5, 1.2, 16, 14.5, 17.2);
	panel(b, "opening", front, 0, 1.2, 9.3, 2.6, 17.27, segs);
	band(b, "marble", front, 0, 9.3, 2.6, 3.3, 17.1, 17.6, segs);
	if (full) {
		for (const s of [-1, 1]) slab(b, "door", front, s * 1.3 - 1.25, s * 1.3 + 1.25, 1.2, 7.2, 17.28, 17.36);
		slab(b, "marble", front, -2.6, 2.6, 7.2, 7.8, 17.2, 17.65);
	}
	for (const s of [-1, 1]) {
		panel(b, "marbleShade", front, s * 5.1, 6.2, 9.2, 0.9, 17.27, segs);
		statue(b, "marble", [s * 5.1, 6.2, z + 17.55], 3.6, full);
		slab(b, "marble", front, s * 5.1 - 1.1, s * 5.1 + 1.1, 5.6, 6.2, 17.2, 17.9);
	}
	for (const a of [-6.7, -3.7, 3.7, 6.7]) {
		slab(b, "marble", front, a - 0.85, a + 0.85, 1.2, 3.8, 17.2, 18.75);
		column(b, "marbleColumn", a, 3.8, z + 18, 10.3, 0.58, full);
	}
	slab(b, "marble", front, -7.7, 7.7, 14.1, 15.2, 14.5, 18.7);
	slab(b, "marbleShade", front, -7.6, 7.6, 15.2, 16, 14.5, 18.55);
	pediment(b, front, 7.6, 16.1, 4.2, 15, 18.5);
	statue(b, "marble", at(front, 0, 20.4, 18), 3, full);
	for (const s of [-1, 1]) statue(b, "marble", at(front, s * 7.4, 16.3, 18), 2.6, full);

	// the drum, its windows and buttresses, and the great dome
	b.prism("marbleWall", ngon(0, z, 10.5, 16), 20.5, 28.3, { top: false });
	for (let k = 0; k < 16; k++) {
		const f = face(0, z, 10.5, (k / 16) * TURN);
		panel(b, "opening", f, 0, 22.5, 25.6, 1.05, 0.06, full ? 10 : 3);
		if (full) {
			band(b, "marble", f, 0, 25.6, 1.05, 1.45, 0, 0.25, 10);
			slab(b, "marble", f, -1.45, 1.45, 22.1, 22.5, 0, 0.35);
			for (const a of [-1.75, 1.75]) slab(b, "marbleColumn", f, a - 0.22, a + 0.22, 21, 28.3, 0, 0.3);
		}
		scroll(b, 0, z, ((k + 0.5) / 16) * TURN, full);
	}
	solid(b, "marble", ngon(0, z, 11.4, 16), 28.3, 29.3);
	dome(b, "hagiaLead", 0, z, 29.3, 11.1, 13.2, 2.4, full ? 14 : 6, full ? 48 : 16);
	const top = 42.5;
	lantern(b, 0, z, top, 2.25, full);
	statue(b, "gilt", [0, top + 2.25 * 4.7, z], 2.6, full);
	if (full)
		for (let k = 0; k < 8; k++) {
			const f = frame(0, z, (k / 8) * TURN);
			b.stick("marble", at(f, 0, top - 0.6, 4), at(f, 0, top + 3.6, 2.4), 0.45, 0.6);
			statue(b, "marble", at(f, 0, top - 0.7, 4), 1.6, true);
		}

	// the sanctuary, its two side apses and lower dome
	box(b, "marbleShade", -11.3, 0, -26.3, 11.3, 1.2, -8);
	box(b, "marbleWall", -11, 1.2, -26, 11, 15.4, -8);
	box(b, "marble", -11.4, 15.4, -26.4, 11.4, 16.2, -8);
	for (const s of [-1, 1]) {
		apse(b, s * 11, -17, (s * Math.PI) / 2, 6.8, 12.5, full);
		for (const dz of [-6, 6]) thermal(b, frame(s * 11, -17 + dz * 1.15, (s * Math.PI) / 2), 0, 12.6, 1.5, 0, full);
	}
	b.prism("hagiaLead", ngon(0, -17, 8.2, 16), 16.2, 17.6, { flare: 1.25 });
	b.prism("marbleWall", ngon(0, -17, 8, 16), 17, 22.6, { top: false });
	for (let k = 0; k < 16; k += full ? 1 : 2) {
		const f = face(0, -17, 8, (k / 16) * TURN);
		panel(b, "opening", f, 0, 18.4, 20.5, 0.7, 0.06, full ? 8 : 3);
		if (full) band(b, "marble", f, 0, 20.5, 0.7, 1, 0, 0.22, 8);
	}
	solid(b, "marble", ngon(0, -17, 8.7, 16), 22.6, 23.4);
	dome(b, "hagiaLead", 0, -17, 23.4, 8.3, 8.8, 1.4, full ? 11 : 5, full ? 40 : 14);
	lantern(b, 0, -17, 32.2, 1.5, full);

	// the choir at the back
	box(b, "marbleShade", -8.3, 0, -42, 8.3, 1.2, -26);
	box(b, "marbleWall", -8, 1.2, -41.65, 8, 12.4, -26);
	box(b, "marble", -8.35, 12.4, -42, 8.35, 13.1, -26);
	vault(b, "hagiaLead", "marbleWall", frame(0, 0, 0), 8, 4.2, 13.1, -41.65, -26, segs);
	const rear = frame(0, -41.65, Math.PI);
	thermal(b, rear, 0, 13.3, 3, 0, full);
	for (const a of [-4.6, 0, 4.6]) {
		panel(b, "opening", rear, a, 4, 8, 1.3, 0.06, segs);
		band(b, "marble", rear, a, 8, 1.3, 1.7, 0, 0.25, segs);
	}
	for (const s of [-1, 1]) {
		for (const dz of [-38, -34]) thermal(b, frame(s * 8, dz, (s * Math.PI) / 2), 0, 8, 1.6, 0, full);
		saluteTower(b, s * 10.4, -28.4, full);
	}
	return b.done();
}

/** The octagonal step, moulded square plinth, granite shaft and capital of one Piazzetta column, up to 13.05 m. */
function piazzettaShaft(b: Builder, x: number, granite: MaterialName, full: boolean): void {
	const round = full ? 32 : 10;
	solid(b, "granite", ngon(x, 0, 2.9, 8), 0, 0.2);
	solid(b, "granite", ngon(x, 0, 2.45, 8), 0.2, 0.4);
	square(b, "marbleGrey", x, 0, 1.6, 0.4, 0.75);
	square(b, "marbleGrey", x, 0, 1.4, 0.75, 1);
	square(b, "marbleGrey", x, 0, 1.15, 1, 2.35);
	square(b, "marbleGrey", x, 0, 1.3, 2.35, 2.55);
	square(b, "marbleGrey", x, 0, 1.42, 2.55, 2.85);
	if (full) {
		for (const angle of SIDES) {
			const f = face(x, 0, 1.15, angle);
			slab(b, "granite", f, -0.75, 0.75, 1.2, 2.15, 0, 0.07);
			blob(b, "limestone", at(f, 0, 1.65, 0.08), 0.24, 0.35, 0.24, 8, 4);
		}
		for (const sx of [-1, 1]) for (const sz of [-1, 1]) blob(b, "limestone", [x + sx * 1.18, 1.35, sz * 1.18], 0.25, 0.36, 0.25, 8, 4);
	}
	revolve(
		b,
		"limestone",
		x,
		0,
		[
			[1.18, 2.85],
			[1.26, 3],
			[1.18, 3.15],
			[0.95, 3.2],
			[0.95, 3.35],
			[1.07, 3.45],
			[1, 3.6],
			[0.84, 3.65],
		],
		round,
	);
	revolve(
		b,
		granite,
		x,
		0,
		[
			[0.84, 3.65],
			[0.85, 6],
			[0.8, 8.8],
			[0.7, 11.3],
		],
		round,
		true,
	);
	revolve(
		b,
		"limestone",
		x,
		0,
		[
			[0.7, 11.3],
			[0.86, 11.38],
			[0.86, 11.48],
			[0.72, 11.55],
			[0.82, 11.95],
			[1.22, 12.45],
		],
		round,
	);
	if (full)
		for (let k = 0; k < 12; k++) {
			const f = frame(x, 0, (k / 12) * TURN);
			b.stick("limestone", at(f, 0, 11.55, 0.75), at(f, 0, 12.1, 1.03), 0.22, 0.14);
			b.stick("limestone", at(f, 0, 12.1, 1.03), at(f, 0, 12.25, 1.23), 0.18, 0.12);
		}
	square(b, "limestone", x, 0, 1.28, 12.45, 12.65);
	square(b, "limestone", x, 0, 1.36, 12.65, 12.85);
	square(b, "marbleGrey", x, 0, 1.12, 12.85, 13.05);
}

/** The winged lion, side on, its head towards the other column and a paw on the book. */
function bronzeLion(b: Builder, x: number, full: boolean): void {
	const segs = full ? 14 : 7;
	const rows = full ? 8 : 4;
	const bronze: MaterialName = "kmkCast";
	blob(b, bronze, [x + 0.15, 13.85, 0], 0.98, 0.4, 0.37, segs, rows);
	blob(b, bronze, [x - 0.58, 14.08, 0], 0.46, 0.54, 0.43, segs, rows);
	blob(b, bronze, [x - 0.93, 14.48, 0], 0.32, 0.31, 0.29, segs, rows);
	blob(b, bronze, [x - 1.19, 14.39, 0], 0.2, 0.15, 0.17, segs, 4);
	for (const s of [-1, 1]) {
		limb(b, bronze, [x - 0.55, 13.9, s * 0.25], [x - 0.85, s > 0 ? 13.35 : 13.08, s * 0.27], 0.17, 0.1, full ? 8 : 5);
		limb(b, bronze, [x + 0.75, 13.9, s * 0.25], [x + 0.9, 13.45, s * 0.28], 0.2, 0.12, full ? 8 : 5);
		limb(b, bronze, [x + 0.9, 13.45, s * 0.28], [x + 0.7, 13.08, s * 0.28], 0.12, 0.1, full ? 8 : 5);
		// the wings spread a little apart and sweep back
		const f = frame(x, s * 0.36, 0);
		extrude(
			b,
			bronze,
			f,
			[
				[-0.55, 14.15],
				[0.15, 14.05],
				[0.95, 14.65],
				[1.05, 15.1],
				[0.1, 14.8],
			],
			-0.05,
			0.05,
		);
		if (full)
			for (const [a, y] of [
				[0.75, 14.55],
				[0.9, 14.85],
				[1, 15.05],
			] as Pt[])
				b.stick(bronze, at(f, -0.35, 14.25, s * 0.07), at(f, a, y, s * 0.07), 0.07);
		b.stick(bronze, [x - 0.9, 14.7, s * 0.18], [x - 0.84, 14.94, s * 0.24], 0.11);
	}
	const tail: Vec3[] = [
		[x + 1, 13.95, 0],
		[x + 1.4, 13.65, 0],
		[x + 1.62, 13.9, 0],
		[x + 1.5, 14.35, 0],
	];
	for (let i = 0; i < 3; i++) limb(b, bronze, tail[i]!, tail[i + 1]!, 0.08, 0.07, full ? 7 : 4);
	blob(b, bronze, tail[3]!, 0.12, 0.17, 0.12, full ? 8 : 5, 4);
	box(b, "limestone", x - 1.22, 13.05, -0.1, x - 0.72, 13.28, 0.46);
}

/** Saint Theodore with spear and shield, standing on his dragon. */
function theodore(b: Builder, x: number, full: boolean): void {
	const segs = full ? 12 : 6;
	const beast: MaterialName = "kmkPatina";
	blob(b, beast, [x, 13.3, 0], 0.88, 0.25, 0.36, segs, full ? 6 : 4);
	limb(b, beast, [x - 0.65, 13.3, 0], [x - 1.05, 13.57, 0.2], 0.17, 0.13, segs);
	blob(b, beast, [x - 1.18, 13.6, 0.25], 0.27, 0.15, 0.17, segs, 4);
	limb(b, beast, [x + 0.7, 13.3, 0], [x + 1.2, 13.15, -0.15], 0.18, 0.1, segs);
	limb(b, beast, [x + 1.2, 13.15, -0.15], [x + 1.35, 13.65, -0.25], 0.1, 0.03, segs);
	for (const a of [-0.5, 0.5]) for (const s of [-1, 1]) b.stick(beast, [x + a, 13.3, s * 0.22], [x + a * 1.25, 13.07, s * 0.55], 0.13);
	if (full) for (let i = 0; i < 7; i++) b.stick(beast, [x - 0.5 + i * 0.17, 13.5, 0], [x - 0.42 + i * 0.17, 13.69, 0], 0.07);

	for (const s of [-1, 1]) limb(b, "marble", [x + s * 0.2, 13.48, 0], [x + s * 0.1, 14.05, 0], 0.08, 0.12, full ? 8 : 5);
	revolve(
		b,
		"marble",
		x,
		0,
		[
			[0.28, 13.9],
			[0.18, 14.18],
			[0.27, 14.55],
			[0.09, 14.68],
		],
		segs,
		true,
	);
	blob(b, "marble", [x, 14.82, 0], 0.15, 0.18, 0.15, segs, 4);
	limb(b, "marble", [x + 0.2, 14.5, 0], [x + 0.48, 14.28, 0.22], 0.09, 0.06, full ? 8 : 4);
	limb(b, "marble", [x - 0.2, 14.5, 0], [x - 0.4, 14.15, 0.2], 0.09, 0.06, full ? 8 : 4);
	b.stick("kmkCast", [x + 0.5, 13.35, 0.24], [x + 0.5, 15.2, 0.24], 0.055);
	b.tri("giltOld", [x + 0.43, 15.2, 0.24], [x + 0.57, 15.2, 0.24], [x + 0.5, 15.45, 0.24]);
	b.tri("giltOld", [x + 0.57, 15.2, 0.24], [x + 0.43, 15.2, 0.24], [x + 0.5, 15.45, 0.24]);
	extrude(
		b,
		"marbleShade",
		frame(x - 0.43, 0.26, 0),
		[
			[0, 13.7],
			[0.24, 14.08],
			[0.22, 14.42],
			[-0.22, 14.42],
			[-0.24, 14.08],
		],
		0,
		0.07,
	);
	if (!full) return;
	for (let i = 0; i < 16; i++) {
		const rim = (k: number): Vec3 => [x + 0.25 * Math.cos((k / 16) * TURN), 14.86 + 0.25 * Math.sin((k / 16) * TURN), -0.14];
		b.stick("giltOld", rim(i), rim(i + 1), 0.035);
	}
}

/**
 * The two columns of the Piazzetta, about 15 m high on octagonal steps 5.8 m across: Saint Mark's winged lion in bronze
 * on red granite at x = 10.5, and Saint Theodore with his spear over a dragon on grey granite at x = -10.5.
 *
 * @param detail - `light` for the silhouette far off, `full` for a close look.
 * @returns The mesh.
 * @example
 * ```ts
 * import { piazzettaColumns } from "@johnmorrisdotca/tatemono-towers/places/venice";
 *
 * const mesh = piazzettaColumns("light");
 * ```
 */
export function piazzettaColumns(detail: Detail = "full"): Mesh {
	const b = new Builder();
	const full = detail === "full";
	piazzettaShaft(b, 10.5, "pntPorphyry", full);
	piazzettaShaft(b, -10.5, "marbleGrey", full);
	bronzeLion(b, 10.5, full);
	theodore(b, -10.5, full);
	return b.done();
}
