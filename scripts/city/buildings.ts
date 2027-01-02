import { hash, type Vec3 } from "../../src/vec.ts";
import type { Drawing, Paint } from "./geometry.ts";

export const houses = ["shop", "row", "flats", "office", "cinema", "school", "market", "station"] as const;
export type House = (typeof houses)[number];

const fixed = {
	office: { wall: "glassDeep", trim: "glassSilver", roof: "glassBlue" },
	cinema: { wall: "glassBronze", trim: "gilt", roof: "roof" },
	station: { wall: "white", trim: "red", roof: "red" },
} as const;
const floor = 0.15;
const doorWidth = 0.95;
const doorHeight = 2.05;

export interface Design {
	kind: House;
	w: number;
	d: number;
	serial: number;
	through: boolean;
	turn: number;
	key: string;
	front: number;
	along: number;
}

const walls: Paint[] = [
	"person",
	"cladding",
	"copper",
	"plaster",
	"glassBronze",
	"ironHigh",
	"glassPale",
	"graniteRough",
	"glassJade",
	"concrete",
	"glassAmber",
];
const roofs: Paint[] = ["tile", "copperDark", "roof", "copper", "red", "ironLow"];
const trims: Paint[] = ["white", "copperDark", "plaster", "gilt", "frame"];

export function styleOf({ kind, serial, key }: Design) {
	let floors = 2;
	if (kind === "office") floors = key === "2,1" ? 10 : 8;
	if (kind === "station") floors = 1;
	if (kind === "shop" || kind === "row" || kind === "flats") floors += (serial * 3 + Math.floor(serial / 4)) % 5;
	if (kind === "cinema" || kind === "office" || kind === "station") return { ...fixed[kind], floors };
	return {
		floors,
		wall: walls[(serial * 7 + Math.floor(serial / 3)) % walls.length],
		roof: roofs[(serial * 5 + Math.floor(serial / 7)) % roofs.length],
		trim: trims[(serial + Math.floor(serial / 5)) % trims.length],
	};
}

export function building(out: Drawing, design: Design) {
	const { kind, w, d, serial, through, front: frontage } = design;
	const { wall: colour, roof, trim, floors } = styleOf(design);
	const open = kind === "shop" || kind === "market" || kind === "station";
	const ground = kind === "market" ? 4.6 : kind === "shop" ? 3.6 : 3.3;
	const height = floor + ground + (floors - 1) * 3;
	const variant = serial % 3;
	const box = out.box.bind(out);
	const half = doorWidth / 2;
	const top = floor + doorHeight;

	function face(axis: "x" | "z", sign: number) {
		const length = axis === "z" ? w : d;
		const depth = axis === "z" ? d : w;
		const front = axis === "z" && sign === 1;
		const back = axis === "z" && sign === -1;
		const slab = (m: Paint, a: number, b: number, y: number, h: number, inset: number, proud: number) => {
			const lo = sign > 0 ? depth + inset : -depth - proud;
			const hi = sign > 0 ? depth + proud : -depth - inset;
			if (axis === "z") box(m, a, y, lo, b, h, hi);
			else box(m, lo, y, a, hi, h, b);
		};
		function window(x: number, y: number, width = 1, h = 1.2, broken = false) {
			const a = x - width / 2;
			const b = x + width / 2;
			const glass = hash(x, y, sign) > 0.86 ? "glassLit" : "glass";
			if (!broken) slab(glass, a, b, y, y + h, out.near && width <= 1.6 && (front || back) ? 0.03 : 0, 0.05);
			if (broken) {
				// Shards along the edges leave a clear opening between them.
				for (const edge of [-1, 1]) {
					const u = x + (edge * width) / 2;
					const p: Vec3[] = [
						[u, y, d],
						[u, y + h, d],
						[u - edge * 0.26, y + (edge === 1 ? 0.5 : 1.4), d],
					];
					out.solid(
						"glassPale",
						edge === 1 ? p : p.reverse(),
						p.map(([x, y, z]) => [x, y, z + 0.04]),
					);
				}
			}
			if (!out.near && !broken) return;
			if (!broken && width <= 1.6) {
				if (front || back) slab(trim, a - 0.09, b + 0.09, y - 0.1, y + h + 0.1, 0, 0.03);
				slab(trim, a - 0.1, b + 0.1, y - 0.1, y, 0.03, 0.2);
				return;
			}
			slab(trim, a - 0.09, b + 0.09, y + h, y + h + 0.1, 0, 0.12);
			slab(trim, a - 0.1, b + 0.1, y - 0.1, y, 0, 0.2);
			for (const u of [a, b]) slab(trim, u - 0.05, u + 0.05, y, y + h, 0, 0.1);
			if (out.near && !broken) {
				slab("rail", x - 0.025, x + 0.025, y, y + h, 0.05, 0.075);
				slab("rail", a, b, y + h * 0.62, y + h * 0.62 + 0.04, 0.05, 0.075);
			}
		}

		if (front || back) {
			if (out.near) for (const x of [-half, half]) slab(trim, x - 0.055, x + 0.055, floor, top, 0, 0.16);
			if (out.near) slab(trim, -half - 0.055, half + 0.055, top, top + 0.13, 0, 0.16);
			if (back && through) {
				box("door", -half, floor, -d - doorWidth, -half + 0.06, top, -d);
			} else if (open && front) {
				box("door", -half, floor, d, -half + 0.06, top, d + doorWidth);
				box("gilt", -half + 0.06, 1.05, d + 0.76, -half + 0.1, 1.15, d + 0.83);
				out.way([0, 1.25, 18 - frontage + d], [0, 1.25, through ? -d - 2 : -d + 1.5]);
			} else {
				slab(variant === 1 ? "copperDark" : variant === 2 ? "ironDeck" : "door", -half, half, floor, top, 0, 0.08);
				if (out.near) slab("gilt", 0.32, 0.4, 1.05, 1.15, 0.08, 0.16);
				if (out.near) {
					slab("glassDeep", -0.36, 0.36, 1.27, 1.99, 0.08, 0.1);
					slab("ironLow", -0.36, 0.36, 0.3, 0.95, 0.08, 0.1);
				}
			}
		}
		if (open && front) {
			const sill = floor + 0.55;
			const lintel = floor + 2.65;
			const width = kind === "market" ? 4 : w < 4 ? 1.9 : 2.2;
			const x = kind === "market" ? 4.5 : w < 4 ? 2 : 2.8;
			const a = x - width / 2;
			const b = x + width / 2;
			slab(colour, -w, w, lintel, floor + ground, -0.25, 0);
			for (const s of [-1, 1]) {
				const left = s === 1 ? half : -a;
				const right = s === 1 ? a : -half;
				slab(colour, left, right, floor, lintel, -0.25, 0);
				slab(colour, s === 1 ? b : -w, s === 1 ? w : -b, floor, lintel, -0.25, 0);
				slab(colour, s * x - width / 2, s * x + width / 2, floor, sill, -0.25, 0);
				window(s * x, sill, width, lintel - sill, s === 1 && kind === "shop");
			}
			slab(colour, -half, half, top, lintel, -0.25, 0);
			if (kind === "shop") {
				out.way([x, 1.55, 18 - frontage + d], [x, 1.55, 0]);
				out.way([0, 1.55, 0], [x, 1.55, 0]);
			}
		} else if (kind === "office") {
			for (let level = 0; level < floors; level++) {
				const y = level === 0 ? floor + 0.75 : floor + ground + 3 * (level - 1) + 0.55;
				if (level === 0 && (front || back)) {
					for (const s of [-1, 1]) slab("glassBlue", s < 0 ? -w + 0.4 : 1, s < 0 ? -1 : w - 0.4, y, y + 1.8, 0, 0.08);
				} else slab(level % 2 ? "glassBlue" : "glassPale", -length + 0.4, length - 0.4, y, y + 1.8, 0, 0.08);
				if (out.near)
					for (let x = -length + 1; x < length; x += 2) {
						if (level === 0 && (front || back) && Math.abs(x) < 1.1) continue;
						slab("rail", x - 0.05, x + 0.05, y, y + 1.8, 0.08, 0.14);
					}
			}
			for (const x of [-length + 0.2, length - 0.2]) slab(trim, x - 0.2, x + 0.2, floor, height, 0, 0.32);
		} else if (kind === "shop" && axis === "x" && sign === 1) {
			if (out.near) for (const x of [-1.55, 1.55]) window(x, floor + 0.55, 2.1, 2.1);
		} else if (front && (kind === "flats" || kind === "row") && variant === 2) {
			for (const side of [-1, 1]) {
				const width = w < 4 ? 1.95 : 2.6;
				window(side * (w < 4 ? 1.95 : 2.5), floor + 0.52, width, 2.1);
			}
			const span = Math.min(w - 0.1, 4.2);
			slab("copperDark", -span, span, 2.93, 3.34, 0, 0.22);
			slab("gilt", -span, span, 2.8, 2.93, 0.18, 1.1);
			slab("roof", -span, span, 2.58, 2.93, 1, 1.12);
			out.sign(serial % 2 ? 6 : 7, 0, 2.94, d + 0.23, 1.65, 0.39);
		} else if ((out.near || front) && (kind !== "cinema" || !front)) {
			const n = Math.floor(length / (variant === 1 ? 3.25 : 2.85));
			for (let i = -n; i <= n; i++) {
				if (i === 0 && (front || back)) continue;
				window((i * length) / (n + 0.5), floor + 0.95, kind === "school" ? 1.6 : 1, 1.2);
			}
		}
		if (kind !== "office" && !out.near) {
			// The distant atlas groups a row of sashes into one strip per storey.
			if (!(kind === "cinema" && front)) {
				for (let i = 1; i < floors; i++) {
					const y = floor + ground + (i - 1) * 3 + 0.95;
					slab(length < 5 ? "glassSmoke" : "glassDeck", -length + 0.35, length - 0.35, y, y + 1.2, 0, 0.05);
				}
			}
			if (kind === "flats" && front) slab("copperDark", -length + 0.5, length - 0.5, floor + ground, floor + ground + 0.9, 0, 1.1);
		}
		if (kind !== "office" && out.near) {
			const n = Math.floor(length / (variant === 1 ? 3.25 : 2.85));
			for (let i = 1; i < floors; i++) {
				const y = floor + ground + (i - 1) * 3;
				for (let j = -n; j <= n; j++) {
					if (kind === "cinema" && front) continue;
					const x = (j * length) / (n + 0.5);
					window(x, y + 0.95, kind === "school" ? 1.6 : 1, 1.2);
					if (kind === "row" && (front || back))
						for (const k of [-1, 1]) {
							slab("copperDark", x + k * 0.8 - 0.22, x + k * 0.8 + 0.22, y + 0.86, y + 2.22, 0, 0.08);
						}
				}
				if (kind === "flats" && front) {
					for (const x of w < 5 ? [0] : [-w + 3, 0, w - 3]) {
						slab("plaster", x - 2, x + 2, y, y + 0.18, 0, 1.3);
						slab("copperDark", x - 2, x + 2, y + 0.18, y + 1.05, 1.18, 1.3);
						for (const s of [-1, 1]) slab("copperDark", x + s * 1.94 - 0.06, x + s * 1.94 + 0.06, y + 0.18, y + 1.05, 0, 1.18);
						if (out.near) slab("rail", x - 2, x + 2, y + 1.05, y + 1.12, 1.16, 1.32);
					}
				}
			}
		}
		if (out.near && kind === "shop" && axis === "x" && sign === 1 && w > 5) {
			slab("copperDark", -d + 0.6, d, floor + ground - 0.42, floor + ground, 0, 0.25);
			slab("plaster", -d + 0.6, d, floor + ground - 0.42, floor + ground - 0.26, 0.25, 0.65);
		}
		if (out.near && kind !== "office") slab(trim, -length, length, height - 0.26, height, 0, 0.15);
		if (out.near && front && (kind === "flats" || kind === "row")) {
			slab(trim, -w, w, floor, floor + 0.42, 0, 0.09);
			if (variant === 2) slab("ironDeck", -w, w, floor + ground - 0.25, floor + ground, 0, 0.28);
		}
		if (out.near && kind === "row" && front && variant !== 2) {
			slab("granite", -1.45, 1.45, 0.15, 0.29, 0, 0.75);
			slab("roof", -1.55, 1.55, 2.5, 2.69, 0, 0.92);
			for (const x of [-1.2, 1.2]) slab("white", x - 0.09, x + 0.09, 0.29, 2.5, 0.6, 0.78);
		}
		if (out.near && (kind === "school" || kind === "cinema"))
			for (const x of [-length + 0.4, length - 0.4]) {
				slab(trim, x - 0.23, x + 0.23, floor, height, 0, 0.3);
			}
	}

	box("granite", -w, 0, -d, w, floor, d);
	if (open) {
		if (through) {
			for (const side of [-1, 1]) box(colour, side < 0 ? -w : half, floor, -d, side < 0 ? -half : w, floor + ground, -d + 0.25);
			box(colour, -half, top, -d, half, floor + ground, -d + 0.25);
		} else box(colour, -w, floor, -d, w, floor + ground, -d + 0.25);
		for (const x of [-w, w - 0.25]) box(colour, x, floor, -d + 0.25, x + 0.25, floor + ground, d - 0.25);
		box("concrete", -w, floor + ground - 0.2, -d, w, floor + ground, d);
		if (height > floor + ground) box(colour, -w, floor + ground, -d, w, height, d);
		// Counter, shelves and stock are clear of the two paths.
		box("ironDeck", -w + 0.5, floor, -d + 0.8, -1.3, 1.1, -d + 1.65);
		box("granite", -w + 0.4, 1.1, -d + 0.7, -1.2, 1.22, -d + 1.75);
		box("ironDeck", -w + 0.3, floor, -d + 2.2, -w + 0.85, 2.45, d - 1.3);
		if (out.near)
			for (const y of [0.5, 1, 1.5, 2]) {
				box("fort", -w + 0.85, y, -d + 2.2, -w + 1.35, y + 0.08, d - 1.3);
				for (let z = -d + 2.4; z < d - 1.6; z += 2.2) {
					box(z % 2 > 0 ? "cladding" : "copper", -w + 0.9, y + 0.08, z, -w + 1.28, y + 0.43, z + 0.32);
				}
			}
		if (out.near && kind !== "station" && w > 4) {
			box("iron", -w + 1.5, floor, 1, -1.2, 0.9, 2.5);
			for (const x of [-2.8, -2])
				for (const z of [1.4, 2.1]) {
					box("gilt", x - 0.23, 0.9, z - 0.2, x + 0.23, 1.25, z + 0.2);
				}
		}
		if (out.near)
			for (const x of [-2, 2]) {
				out.stick("frame", [x, ground - 0.5, 0], [x, ground, 0], 0.06);
				out.round("lamps", x, 0, ground - 0.7, ground - 0.5, 0.22, 0.4, 8);
			}
	} else box(colour, -w, floor, -d, w, height, d);

	for (const axis of ["z", "x"] as const) for (const sign of [-1, 1]) face(axis, sign);
	const gabled = (kind === "row" && variant !== 1) || kind === "school" || kind === "market";
	if (gabled) {
		const rise = kind === "market" ? 2.2 : 3.1;
		const ring = (z: number): Vec3[] => [
			[-w - 0.35, height, z],
			[w + 0.35, height, z],
			[0, height + rise, z],
		];
		out.solid(roof, ring(-d - 0.4), ring(d + 0.4));
		if (out.near)
			for (const sign of [-1, 1]) {
				const z = sign * (d + 0.41);
				for (const s of [-1, 1]) out.stick(trim, [0, height + rise, z], [s * (w + 0.35), height, z], 0.2);
				box(trim, -w - 0.35, height - 0.08, z - 0.09, w + 0.35, height + 0.08, z + 0.09);
			}
		if (out.near)
			for (let z = -d; z <= d; z += 1.1) {
				for (const s of [-1, 1]) out.stick("ironLow", [0, height + rise + 0.07, z], [s * (w + 0.35), height + 0.07, z], 0.08);
			}
	} else {
		box(roof, -w - 0.2, height, -d - 0.2, w + 0.2, height + 0.3, d + 0.2);
		if (out.near)
			for (const s of [-1, 1]) {
				box(trim, -w - 0.2, height + 0.3, s * d - 0.2, w + 0.2, height + 0.8, s * d + 0.2);
				box(trim, s * w - 0.2, height + 0.3, -d + 0.2, s * w + 0.2, height + 0.8, d - 0.2);
			}
		if (kind !== "station" && kind !== "office" && floors >= 4 && serial % 2 === 0) {
			const x = w - 1.8;
			const z = d - 1.8;
			const base = height + 0.3;
			for (const u of [-0.65, 0.65])
				for (const v of [-0.65, 0.65]) {
					box("frame", x + u - 0.08, base, z + v - 0.08, x + u + 0.08, base + 1.15, z + v + 0.08);
					if (out.near) out.stick("ironDeck", [x + u, base, z + v], [x - u, base + 1.15, z + v], 0.08);
				}
			out.round("ironDeck", x, z, base + 1.15, base + 3.3, 1.1);
			out.round("copperDark", x, z, base + 3.3, base + 3.92, 1.24, 0.08);
			if (out.near) {
				for (const y of [1.2, 1.95, 2.65, 3.18]) out.round("steel", x, z, base + y, base + y + 0.07, 1.14);
				box("steel", x - 0.06, base, z + 0.88, x + 0.06, base + 1.3, z + 1);
			}
		}
		if (out.near && kind !== "station") {
			box("granite", -w + 1, height + 0.3, -d + 1, -w + 3, height + 1.5, -d + 3);
			box("steel", -w + 0.9, height + 1.5, -d + 0.9, -w + 3.1, height + 1.7, -d + 3.1);
		}
	}
	if (out.near && kind === "shop") {
		box("copperDark", -w - 0.22, height + 0.8, -d - 0.22, w + 0.22, height + 0.95, d + 0.22);
		box("ironLow", w - 1.6, height, -d + 1, w - 0.7, height + 2, -d + 1.9);
		box("plaster", w - 1.7, height + 2, -d + 0.9, w - 0.6, height + 2.2, -d + 2);
	}
	if (kind === "office") {
		box("glassBlue", -4, height + 0.3, -2, 4, height + 2, 2);
		box("white", -4.3, height + 2, -2.3, 4.3, height + 2.3, 2.3);
		out.round("steel", 0, 0, height + 2.3, height + 5, 0.16, 0.08);
		out.round("lamps", 0, 0, height + 5, height + 5.45, 0.17);
	}
	if (out.near && (kind === "row" || kind === "school")) {
		box("ironLow", w - 1.4, height, -d + 1, w - 0.6, height + 3, -d + 1.8);
		box("plaster", w - 1.5, height + 3, -d + 0.9, w - 0.5, height + 3.2, -d + 1.9);
	}
	if ((kind === "flats" || kind === "row") && w > 6 && floors >= 3) {
		fireStairs(out, d, ground, floors);
	}
	if (kind === "school") {
		box("plaster", -2, height, -d - 1, 2, height + 3.6, -d + 1);
		if (out.near) for (const x of [-1, 1]) box("opening", x - 0.45, height + 1.6, -d - 1.1, x + 0.45, height + 3.2, -d - 1);
		box("gilt", -0.4, height + 3.2, -d - 1.2, 0.4, height + 3.4, -d - 1);
		box("tile", -2.25, height + 3.6, -d - 1.25, 2.25, height + 4, -d + 1.25);
		for (const x of [-1.4, 1.4]) box("plaster", x - 0.2, floor, d + 1.2, x + 0.2, 2.8, d + 1.6);
		box("tile", -2, 2.8, d, 2, 3.15, d + 1.8);
		box("copperDark", -1.6, 3.15, d, 1.6, 4.15, d + 0.14);
		out.sign(4, 0, 3.15, d + 0.15, 3.2, 1);
	}
	if (kind === "shop" || kind === "market") {
		const y = floor + ground;
		const width = kind === "market" ? 7.6 : w - 0.12;
		const count = !out.near ? 1 : kind === "market" ? 12 : variant === 2 ? 6 : 8;
		const reach = variant === 1 ? 1.25 : 1.6;
		for (let i = 0; i < count; i++) {
			const x = -width + (2 * width * i) / count;
			const end = x + (2 * width) / count;
			const stripe = i % 2 ? "plaster" : kind === "market" || variant === 1 ? "copperDark" : variant === 2 ? "gilt" : "red";
			box(stripe, x, y - 0.46, d, end, y - 0.3, d + reach);
			box(stripe, x, y - 0.76, d + reach - 0.14, end, y - 0.46, d + reach);
		}
		box("copperDark", -2.7, y - 0.27, d, 2.7, y + 1.1, d + 0.23);
		out.sign(kind === "shop" ? [0, 6, 7][variant] : 2, 0, y - 0.27, d + 0.24, 5.4, 1.37);
		if (out.near && kind === "shop") {
			const x = (variant === 1 ? -1 : 1) * (w - 0.5);
			box("frame", x - 0.04, y + 1.12, d, x + 0.04, y + 1.2, d + 1.25);
			for (const z of [d + 0.42, d + 1.08]) box("gilt", x - 0.025, y + 0.94, z, x + 0.025, y + 1.12, z + 0.04);
			box("copperDark", x - 0.08, y + 0.22, d + 0.32, x + 0.08, y + 0.98, d + 1.2);
			box("gilt", x - 0.1, y + 0.39, d + 0.52, x + 0.1, y + 0.81, d + 1);
			box("roof", x - 0.12, y + 0.45, d + 0.59, x + 0.12, y + 0.75, d + 0.93);
		}
	}
	if (kind === "cinema") {
		box("roof", -5, 2.65, d, 5, 3.75, d + 2.4);
		box("gilt", -5.1, 3.75, d, 5.1, 3.95, d + 2.5);
		box("red", -3, 3.95, d, 3, 6.2, d + 0.45);
		out.sign(1, 0, 4.2, d + 0.46, 5.6, 1.8);
		for (const s of [-1, 1]) {
			box("gilt", s * 3.3 - 0.23, 3.95, d, s * 3.3 + 0.23, 6.9, d + 0.6);
			box("roof", s * 4.15 - 0.36, 3.95, d, s * 4.15 + 0.36, 5.7, d + 0.4);
			box("plaster", s * 3.3 - 1, 0.65, d, s * 3.3 + 1, 2.5, d + 0.2);
			out.sign(5, s * 3.3, 0.8, d + 0.21, 1.8, 1.5);
		}
		for (let x = -4.8; x < 5; x += out.near ? 0.4 : 1.2) box("lamps", x, 2.9, d + 2.4, x + 0.18, 3.14, d + 2.52);
	}
	if (kind === "station") {
		box("red", -8, 4.25, 3, 8, 4.8, 11);
		box("plaster", -8, 4.8, 3, 8, 5, 11);
		for (const x of [-6.5, 6.5]) {
			box("steel", x - 0.17, floor, 3.25, x + 0.17, 4.25, 3.59);
			box("steel", x - 0.17, floor, 7, x + 0.17, 4.25, 7.34);
			box("granite", x - 1.5, floor, 6.5, x + 1.5, 0.32, 8);
			box("red", x - 0.55, 0.32, 7.4, x + 0.55, 1.9, 7.95);
			box("white", x - 0.48, 1.2, 7.38, x + 0.48, 1.8, 7.97);
			box("opening", x - 0.38, 1.28, 7.97, x + 0.38, 1.71, 8);
			if (out.near) {
				out.stick("opening", [x + 0.5, 1.5, 7.9], [x + 0.84, 0.54, 7.9], 0.07);
				out.stick("opening", [x + 0.84, 0.54, 7.9], [x + 0.95, 1.27, 7.9], 0.07);
				box("gilt", x + 0.89, 1.22, 7.82, x + 1.05, 1.55, 7.98);
			}
		}
		box("red", -2.2, 4.25, 11, 2.2, 5.45, 11.26);
		for (const x of [-3, 3]) box("lamps", x - 0.9, 4.1, 7, x + 0.9, 4.25, 7.3);
		out.sign(3, 0, 4.25, 11.27, 4.4, 1.2);
	}
}

// Alternating flights span the rear wall. The landings project into the yard.
function fireStairs(out: Drawing, d: number, ground: number, floors: number) {
	const z = -d - 1.08;
	for (let i = 0; i < floors; i++) {
		const y = i === 0 ? floor : floor + ground + (i - 1) * 3;
		const rise = i === 0 ? ground : 3;
		const side = i % 2 ? 1 : -1;
		const start = side * 2.4;
		const end = -start;
		if (i > 0) {
			out.box("steel", start - 0.85, y - 0.13, z, start + 0.85, y, -d);
			out.box("door", start - 0.475, y, -d - 0.24, start + 0.475, y + doorHeight, -d);
		}
		if (!out.near) {
			if (i < floors - 1) out.stick("steel", [start, y, z], [end, y + rise, z], 0.18);
			continue;
		}
		for (const x of [start - 0.8, start + 0.8]) {
			out.stick("frame", [x, y, z], [x, y + 0.92, z], 0.06);
			if (i > 0) out.stick("frame", [x, y, z], [x, y - 0.85, -d], 0.07);
		}
		out.box("frame", start - 0.85, y + 0.88, z - 0.05, start + 0.85, y + 0.96, z + 0.05);
		if (i === floors - 1) break;
		for (const h of [0, 0.92]) out.stick("frame", [start, y + h, z], [end, y + rise + h, z], 0.08);
		for (let j = 0; j < 15; j++) {
			const x = start - side * j * 0.32;
			const step = y + (j * rise) / 15;
			out.box("steel", x - 0.16, step, z, x + 0.16, step + 0.06, -d - 0.1);
			if (j % 3 === 0) out.stick("frame", [x, step, z], [x, step + 0.92, z], 0.045);
		}
	}
}
