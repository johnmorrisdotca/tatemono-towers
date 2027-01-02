import { Drawing, type Paint } from "./geometry.ts";

export function streets(out: Drawing) {
	const box = out.box.bind(out);
	box("anodized", -18, -0.2, -18, 18, 0, 18);
	box("paving", -14, 0, -14, 14, 0.15, 14);
	for (const axis of ["x", "z"])
		for (const side of [-1, 1]) {
			const strip = (m: Paint, a: number, b: number, lo: number, hi: number, y: number, h: number) => {
				const start = side > 0 ? lo : -hi;
				const end = side > 0 ? hi : -lo;
				if (m === "graniteRough") {
					// Saw cuts sit within the collision tolerance of the paving slab.
					if (axis === "x") out.builder.pane(m, [start, h, b], [end - start, 0, 0], [0, 0, a - b]);
					else out.builder.pane(m, [a, h, end], [b - a, 0, 0], [0, 0, start - end]);
				} else if (axis === "x") box(m, start, y, a, end, h, b);
				else box(m, a, y, start, b, h, end);
			};
			strip("granite", -14, 14, 13.72, 14, 0.15, 0.17);
			for (const x of [-10, 10]) {
				for (let i = 0; i < 4; i++) strip("white", x - 1.4, x + 1.4, 14.15 + i, 14.65 + i, 0, 0.015);
				strip("gilt", x - 1.4, x + 1.4, 13.2, 13.68, 0.15, 0.17);
			}
			for (const x of [-6, -2, 2, 6]) strip("white", x - 0.875, x + 0.875, 17.9, 18, 0, 0.012);
			if (out.near) {
				for (let x = -12; x <= 12; x += 2) {
					strip("graniteRough", x - 0.018, x + 0.018, 10.25, 13.72, 0.15, 0.158);
				}
				for (const z of [11.45, 12.6]) strip("graniteRough", -12.6, 12.6, z - 0.018, z + 0.018, 0.15, 0.158);
			}
			for (const x of [-7, 7]) {
				strip("frame", x - 0.55, x + 0.55, 13.25, 13.68, 0.15, 0.165);
				if (out.near)
					for (let i = -3; i <= 3; i++) {
						const bar = x + i * 0.14;
						strip("steel", bar - 0.035, bar + 0.035, 13.25, 13.68, 0.165, 0.18);
					}
			}
		}
	for (const x of [-13, 13])
		for (const z of [-13, 13]) {
			if (!out.near) {
				out.round("copperDark", x, z, 0.15, 3.83, 0.13, 0.07);
				out.round("lamps", x, z, 3.83, 4.3, 0.24, 0.33);
				out.round("frame", x, z, 4.3, 4.56, 0.38, 0.06);
				continue;
			}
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

export function yard(out: Drawing, index: number) {
	const side = index % 2 ? 1 : -1;
	for (const x of [-2.65, 2.65]) {
		out.box("granite", x - 1, 0.15, -2.9, x + 1, 0.35, 2.9);
		out.box("lawn", x - 0.88, 0.35, -2.78, x + 0.88, 0.46, 2.78);
		if (out.near)
			for (const z of [-2, 0, 2]) {
				out.round("leaf", x, z, 0.46, 0.96, 0.55, 0.31, 8);
				out.round(z === 0 ? "gilt" : "glassJade", x, z, 0.96, 1.12, 0.34, 0.16, 8);
			}
	}
	if (index % 3 === 0) return;
	const z = side * 1.55;
	for (const x of [-3, 3]) out.box("ironDeck", x - 0.05, 0.46, z - 0.05, x + 0.05, 2.85, z + 0.05);
	out.box("rail", -3, 2.8, z - 0.018, 3, 2.84, z + 0.018);
	const cloth: Paint[] = ["white", "glassPale", "tile", "cladding"];
	for (let i = 0; i < 4; i++) {
		const x = -2.6 + i * 1.4;
		const y = i % 2 ? 1.85 : 1.55;
		out.box(cloth[(i + index) % 4], x, y, z - 0.025, x + 1, 2.85, z + 0.025);
		if (out.near) for (const u of [x + 0.1, x + 0.9]) out.box("ironDeck", u, 2.76, z - 0.04, u + 0.045, 2.91, z + 0.04);
	}
}

function streetTree(out: Drawing, x: number, z: number) {
	out.box("tile", x - 0.66, 0.15, z - 0.66, x + 0.66, 0.63, z + 0.66);
	out.box("granite", x - 0.72, 0.63, z - 0.72, x + 0.72, 0.76, z + 0.72);
	out.box("lawn", x - 0.57, 0.76, z - 0.57, x + 0.57, 0.8, z + 0.57);
	out.round("ironDeck", x, z, 0.8, 3.8, 0.2, 0.12);
	out.round("leaf", x, z, 3.2, 4.55, 0.3, 1.15);
	out.round("glassJade", x, z, 4.55, 6.2, 1.15, 0.22);
	if (out.near)
		for (const s of [-1, 1]) {
			out.stick("ironDeck", [x, 2.65, z], [x + s * 0.56, 3.75, z], 0.12);
			out.round("glassGreen", x + s * 0.58, z, 3.6, 4.65, 0.25, 0.64, 8);
		}
}

function post(out: Drawing, x: number, z: number, index: number) {
	if (index % 3 === 0) {
		// Letter box with a recessed slot and a roof lip.
		out.box("red", x - 0.34, 0.15, z - 0.28, x + 0.34, 1.44, z + 0.28);
		out.box("roof", x - 0.4, 1.44, z - 0.35, x + 0.4, 1.57, z + 0.35);
		out.box("opening", x - 0.27, 1.14, z + 0.28, x + 0.27, 1.24, z + 0.3);
		out.box("white", x - 0.13, 0.71, z + 0.28, x + 0.13, 0.96, z + 0.3);
	} else if (index % 3 === 1) {
		out.round("copperDark", x, z, 0.15, 1.03, 0.3, 0.39, 8);
		out.round("opening", x, z, 1.03, 1.12, 0.38, 0.38, 8);
		out.round("frame", x, z, 1.12, 1.21, 0.4, 0.33, 8);
		if (out.near) out.round("rail", x, z, 0.92, 0.98, 0.39, 0.39, 8);
	} else {
		out.round("red", x, z, 0.15, 1, 0.18, 0.18, 8);
		out.round("gilt", x, z, 1, 1.22, 0.25, 0.08, 8);
		out.box("red", x - 0.34, 0.62, z - 0.11, x + 0.34, 0.84, z + 0.11);
		for (const s of [-1, 1]) out.box("gilt", x + s * 0.36 - 0.05, 0.58, z - 0.14, x + s * 0.36 + 0.05, 0.88, z + 0.14);
	}
}

function signal(out: Drawing, x: number, z: number) {
	out.box("steel", x - 0.075, 0.15, z - 0.075, x + 0.075, 4.3, z + 0.075);
	out.box("frame", x - 0.26, 2.92, z - 0.21, x + 0.26, 4.3, z + 0.21);
	for (const [i, colour] of (["leaf", "gilt", "red"] as const).entries()) {
		const y = 3.14 + i * 0.46;
		out.box(colour, x - 0.15, y - 0.15, z + 0.21, x + 0.15, y + 0.15, z + 0.24);
		if (out.near) out.box("opening", x - 0.21, y + 0.15, z + 0.21, x + 0.21, y + 0.22, z + 0.42);
	}
}

function shelter(out: Drawing) {
	const z = 12.65;
	bench(out, -7, z);
	for (const x of [-8.9, -5.1]) {
		for (const v of [-0.73, 0.73]) out.box("frame", x - 0.06, 0.15, z + v - 0.06, x + 0.06, 2.8, z + v + 0.06);
	}
	out.box("glassBlue", -8.9, 0.42, z - 0.73, -5.1, 2.55, z - 0.67);
	out.box("copperDark", -9.15, 2.78, z - 0.94, -4.85, 3, z + 0.94);
	out.box("lamps", -8.65, 2.72, z + 0.44, -5.35, 2.78, z + 0.55);
	out.box("steel", -10.15, 0.15, z - 0.05, -10.05, 3.05, z + 0.05);
	out.box("gilt", -10.47, 2.41, z - 0.1, -9.73, 3.05, z + 0.1);
	out.box("frame", -10.35, 2.57, z + 0.1, -9.85, 2.89, z + 0.13);
	for (const x of [-10.25, -9.95]) out.box("white", x - 0.06, 2.73, z + 0.13, x + 0.06, 2.84, z + 0.15);
}

function stall(out: Drawing, x: number, z: number, kiosk: boolean) {
	const colour = kiosk ? "copperDark" : "tile";
	out.box(kiosk ? "copper" : "iron", x - 1.45, 0.15, z - 0.79, x + 1.45, 1.12, z + 0.79);
	out.box("granite", x - 1.56, 1.12, z - 0.85, x + 1.56, 1.23, z + 0.85);
	for (const u of [-1.38, 1.38])
		for (const v of [-0.72, 0.72]) {
			out.box("ironDeck", x + u - 0.05, 1.23, z + v - 0.05, x + u + 0.05, 2.65, z + v + 0.05);
		}
	if (kiosk) {
		out.box("copperDark", x - 1.45, 1.23, z - 0.79, x + 1.45, 2.65, z - 0.6);
		out.box("glassBlue", x - 1.35, 1.23, z + 0.47, x + 1.35, 2.45, z + 0.57);
		out.box("gilt", x - 1.7, 2.77, z - 1.05, x + 1.7, 2.92, z + 1.05);
		out.sign(7, x, 2.1, z + 0.61, 1.3, 0.65);
	}
	const count = out.near ? 8 : 2;
	for (let i = 0; i < count; i++) {
		const a = x - 1.7 + (3.4 * i) / count;
		const b = x - 1.7 + (3.4 * (i + 1)) / count;
		out.box(i % 2 ? "plaster" : colour, a, 2.65, z - 1.05, b, 2.77, z + 1.05);
		out.box(i % 2 ? "plaster" : colour, a, 2.46, z + 0.94, b, 2.65, z + 1.05);
	}
	if (out.near && !kiosk)
		for (const u of [-0.94, 0, 0.94]) {
			out.box("ironDeck", x + u - 0.39, 1.23, z - 0.45, x + u + 0.39, 1.42, z + 0.45);
			for (const v of [-0.25, 0.25]) out.round(u === 0 ? "leaf" : "gilt", x + u, z + v, 1.42, 1.61, 0.21, 0.14, 6);
		}
}

function bicycles(out: Drawing) {
	const z = 12.35;
	for (const x of [-8.6, -7.4, -6.2, -5]) {
		out.box("steel", x - 0.04, 0.15, z - 0.48, x + 0.04, 0.8, z - 0.4);
		out.box("steel", x - 0.04, 0.15, z + 0.4, x + 0.04, 0.8, z + 0.48);
		out.box("steel", x - 0.04, 0.76, z - 0.48, x + 0.04, 0.84, z + 0.48);
	}
	for (const x of [-8, -6.8, -5.6]) {
		const colour = x === -8 ? "red" : x === -6.8 ? "gilt" : "copper";
		for (const v of [-0.59, 0.59]) {
			const count = out.near ? 12 : 6;
			for (let i = 0; i < count; i++) {
				const a = (i * Math.PI * 2) / count;
				const b = ((i + 1) * Math.PI * 2) / count;
				out.stick("opening", [x, 0.52 + 0.34 * Math.sin(a), z + v + 0.34 * Math.cos(a)], [x, 0.52 + 0.34 * Math.sin(b), z + v + 0.34 * Math.cos(b)], 0.055);
			}
			if (out.near) for (const s of [-1, 1]) out.stick("rail", [x, 0.52 - s * 0.31, z + v], [x, 0.52 + s * 0.31, z + v], 0.018);
		}
		out.stick(colour, [x, 0.52, z - 0.59], [x, 1.08, z - 0.26], 0.06);
		out.stick(colour, [x, 1.08, z - 0.26], [x, 1.06, z + 0.48], 0.06);
		out.stick(colour, [x, 1.06, z + 0.48], [x, 0.48, z], 0.06);
		out.stick(colour, [x, 0.48, z], [x, 0.52, z - 0.59], 0.06);
		out.stick(colour, [x, 0.48, z], [x, 1.08, z - 0.26], 0.06);
		out.stick("steel", [x, 0.52, z + 0.59], [x, 1.27, z + 0.43], 0.05);
		out.box("frame", x - 0.29, 1.25, z + 0.4, x + 0.29, 1.3, z + 0.46);
		out.box("ironDeck", x - 0.08, 1.07, z - 0.44, x + 0.08, 1.16, z - 0.14);
	}
}

function cable(out: Drawing, side: number, bulbs: boolean) {
	const z = 6.5;
	const x = 13.2 * side;
	out.box("frame", x - 0.09, 0.15, z - 0.09, x + 0.09, 6.6, z + 0.09);
	// Every east and west edge carries the same cable end. Two spans have festoon lights.
	const end = 18 * side;
	const a = side > 0 ? x : end;
	const b = side > 0 ? end : x;
	out.box("opening", a, 6.5, z - 0.014, b, 6.53, z + 0.014);
	if (!bulbs) return;
	for (let i = 0; i < 5; i++) {
		const t = (i + 0.5) / 5;
		const u = x + (end - x) * t;
		const y = 6.5;
		out.box("steel", u - 0.025, y - 0.16, z - 0.025, u + 0.025, y, z + 0.025);
		out.round(i % 2 ? "lamps" : "gilt", u, z, y - 0.34, y - 0.12, 0.1, 0.065, 8);
	}
}

export function furniture(near: boolean, index: number, kind: string) {
	const parts: Drawing[] = [];
	for (const turn of [0, 1, 2, 3]) {
		const out = new Drawing(near);
		if (turn % 2 === 0) {
			if (index === 4 && turn === 0) shelter(out);
			else if (index === 9 && turn === 2) bicycles(out);
			else if (kind !== "station" && index % 2 === 0) streetTree(out, -8, 12.45);
			else if (kind !== "station") bench(out, -8, 12.45);
			post(out, 9.9, 12.65, index + turn);
			if (index % 4 === 1) signal(out, 11.6, 12.85);
		} else {
			if (index % 2 === 1 && kind !== "station") streetTree(out, -8.5, 12.5);
			if (index % 4 === 2) signal(out, 11.45, 12.7);
		}
		parts.push(out.place(0, 0, turn));
	}
	const extras = new Drawing(near);
	if (kind === "square") {
		for (const x of [-6, 6]) stall(extras, x, 8, false);
		stall(extras, -8, -6, true);
	}
	cable(extras, 1, index === 0 || index === 14);
	cable(extras, -1, index === 1 || index === 15);
	return [...parts, extras];
}
