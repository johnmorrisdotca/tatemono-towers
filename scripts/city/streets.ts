import type { Drawing, Paint } from "./geometry.ts";

export function streets(out: Drawing) {
	const box = out.box.bind(out);
	box("anodized", -18, -0.2, -18, 18, 0, 18);
	box("paving", -14, 0, -14, 14, 0.15, 14);
	for (const axis of ["x", "z"])
		for (const side of [-1, 1]) {
			const strip = (m: Paint, a: number, b: number, lo: number, hi: number, y: number, h: number) => {
				const start = side > 0 ? lo : -hi;
				const end = side > 0 ? hi : -lo;
				if (axis === "x") box(m, start, y, a, end, h, b);
				else box(m, a, y, start, b, h, end);
			};
			strip("granite", -14, 14, 13.72, 14, 0.15, 0.17);
			for (const x of [-10, 10]) {
				for (let i = 0; i < 4; i++) strip("white", x - 1.4, x + 1.4, 14.15 + i, 14.65 + i, 0, 0.015);
				strip("gilt", x - 1.4, x + 1.4, 13.2, 13.68, 0.15, 0.17);
			}
			for (const x of [-6, -2, 2, 6]) strip("white", x - 0.875, x + 0.875, 17.9, 18, 0, 0.012);
			if (out.near) for (let x = -12; x <= 12; x += 4) strip("graniteRough", x - 0.012, x + 0.012, 11.7, 13.7, 0.15, 0.158);
		}
	for (const x of [-13, 13])
		for (const z of [-13, 13]) {
			out.round("frame", x, z, 0.15, 0.52, 0.26, 0.18);
			out.round("copperDark", x, z, 0.52, 3.7, 0.09, 0.07);
			out.round("gilt", x, z, 3.7, 3.83, 0.17, 0.24);
			out.round("lamps", x, z, 3.83, 4.3, 0.24, 0.33);
			out.round("frame", x, z, 4.3, 4.56, 0.38, 0.06);
			if (out.near) out.round("gilt", x, z, 4.56, 4.7, 0.06, 0.025);
		}
}

function bench(out: Drawing, x: number, z: number) {
	for (const side of [-1, 1]) {
		const u = x + side * 0.76;
		out.box("frame", u - 0.06, 0.15, z - 0.22, u + 0.06, 0.45, z + 0.22);
		out.box("frame", u - 0.06, 0.45, z - 0.22, u + 0.06, 0.98, z - 0.14);
	}
	out.box("iron", x - 1, 0.45, z - 0.22, x + 1, 0.53, z + 0.28);
	for (const y of [0.63, 0.86]) out.box("iron", x - 1, y, z - 0.2, x + 1, y + 0.16, z - 0.11);
}

export function park(out: Drawing) {
	for (const side of [-1, 1]) {
		const left = side < 0 ? -11 : 2;
		const right = side < 0 ? -2 : 11;
		out.box("lawn", left, 0.15, -11, right, 0.24, 11);
		for (const z of [-7, 0, 7]) {
			const x = side * (z === 0 ? 8 : 5.5);
			const height = z === 0 ? 3.8 : 3;
			out.round("ironDeck", x, z, 0.24, height, 0.32, 0.18);
			const leaf = z === 0 ? "glassJade" : "leaf";
			out.round(leaf, x, z, height - 0.6, height + 1.1, 0.62, 2.35);
			out.round(leaf, x, z, height + 1.1, height + 3.8, 2.35, 0.24);
			if (out.near)
				for (const s of [-1, 1]) {
					out.stick("ironDeck", [x, height - 1, z], [x + s * 1.15, height + 0.4, z], 0.16);
					out.round("glassGreen", x + s * 1.15, z, height + 0.4, height + 1.7, 1.3, 0.55);
				}
		}
		for (const z of [-4, 4]) bench(out, side * 3.6, z);
	}
	out.way([0, 1.4, -18], [0, 1.4, 18]);
}

export function square(out: Drawing) {
	out.round("granite", 0, 0, 0.15, 0.33, 4.1, 4.1, 24);
	out.round("glassBlue", 0, 0, 0.33, 0.42, 3.7, 3.7, 24);
	const sides = out.near ? 24 : 12;
	for (let i = 0; i < sides; i++) {
		const a = (i * Math.PI * 2) / sides;
		const b = ((i + 1) * Math.PI * 2) / sides;
		const ring = (y: number): [number, number, number][] =>
			[
				[a, 3.6],
				[a, 4],
				[b, 4],
				[b, 3.6],
			].map(([angle, r]) => [r * Math.sin(angle), y, r * Math.cos(angle)]);
		out.solid("plaster", ring(0.33), ring(0.88));
	}
	out.round("granite", 0, 0, 0.42, 0.75, 1.3, 1);
	out.round("copperDark", 0, 0, 0.75, 2.6, 0.63, 0.42);
	out.round("copper", 0, 0, 2.6, 3.3, 0.42, 1.65);
	out.round("gilt", 0, 0, 3.3, 3.45, 1.65);
	out.round("copperDark", 0, 0, 3.45, 4.8, 0.36, 0.18);
	out.round("gilt", 0, 0, 4.8, 5.5, 0.18, 0.52);
	out.round("gilt", 0, 0, 5.5, 6.2, 0.52, 0.08);
	for (const s of [-1, 1]) {
		out.stick("copper", [0, 4.1, 0], [s * 0.95, 5.35, 0], 0.25);
		bench(out, s * 6, -6);
		bench(out, s * 6, 6);
	}
	out.way([0, 1.4, 18], [0, 1.4, 5]);
}
