// A column with its base and capital: plain, Doric, Ionic or Corinthian.
import type { MaterialName } from "../materials.ts";
import type { Builder } from "../mesh.ts";
import type { Detail } from "../types.ts";
import type { Vec3 } from "../vec.ts";
import { dome, type Profile } from "./dome.ts";

export interface Column {
	order?: "plain" | "doric" | "ionic" | "corinthian";
	/** The width at the head as a share of the width at the foot. */
	taper?: number;
	/** How many grooves run up the shaft, in the full model. */
	flutes?: number;
	capital?: MaterialName;
	/** A moulded base under the shaft: left out, every order but the Doric has one. */
	base?: boolean;
	/** Which way the front of an Ionic capital looks, in radians from +z. */
	facing?: number;
	segs?: number;
}

/** A column standing at `foot`, `height` metres to the top of its capital, `radius` at the foot of the shaft. */
export function column(out: Builder, material: MaterialName, foot: Vec3, height: number, radius: number, detail: Detail, options: Column = {}): void {
	const full = detail === "full";
	const { order = "plain", taper = 0.85, capital = material, facing = 0 } = options;
	const [x, y, z] = foot;
	const top = radius * taper;
	const base = (options.base ?? order !== "doric") ? radius * 0.7 : 0;
	const head = order === "corinthian" ? radius * 2.2 : radius * (order === "plain" ? 0.8 : 1);
	const neck = y + height - head;
	const [cos, sin] = [Math.cos(facing), Math.sin(facing)];
	const at = (u: number, h: number, w: number): Vec3 => [x + u * cos + w * sin, h, z - u * sin + w * cos];
	const slab = (half: number, from: number, to: number, deep = half): void => {
		out.block(capital, at(-half, from, -deep), [2 * half * cos, 0, -2 * half * sin], [0, to - from, 0], [2 * deep * sin, 0, 2 * deep * cos]);
	};
	if (!full) {
		dome(out, material, [[radius, y], [top, neck]], x, z, detail, { segs: 6 });
		slab(radius * 1.15, neck, y + height);
		return;
	}
	if (base) {
		slab(radius * 1.35, y, y + base * 0.45);
		dome(out, material, [[radius * 1.3, y + base * 0.45], [radius * 1.36, y + base * 0.62], [radius * 1.1, y + base * 0.75], [radius * 1.2, y + base * 0.88], [radius, y + base]], x, z, detail, { segs: options.segs ?? 20 });
	}
	// a shaft swells a little a third of the way up
	const from = y + base;
	const shaft: Profile = [0, 0.33, 0.66, 1].map((t) => [radius + (top - radius) * t + Math.sin(t * Math.PI) * radius * 0.025, from + (neck - from) * t] as const);
	const flutes = options.flutes ?? (order === "doric" ? 20 : 0);
	dome(out, material, shaft, x, z, detail, { segs: options.segs ?? 20, ...(flutes ? { lobes: { count: flutes, depth: 0.09 }, segs: flutes * 3 } : {}) });
	const segs = options.segs ?? 20;
	if (order === "doric") {
		dome(out, capital, [[top, neck], [top * 1.08, neck + head * 0.12], [radius * 1.2, neck + head * 0.5]], x, z, detail, { segs });
		slab(radius * 1.24, neck + head * 0.5, y + height);
	} else if (order === "ionic") {
		dome(out, capital, [[top, neck], [top * 1.12, neck + head * 0.55]], x, z, detail, { segs });
		for (const side of [-1, 1]) out.tube(capital, at(side * radius * 1.05, neck + head * 0.45, -radius * 0.95), at(side * radius * 1.05, neck + head * 0.45, radius * 0.95), head * 0.65);
		slab(radius * 1.2, neck + head * 0.55, y + height, radius * 1.05);
	} else if (order === "corinthian") {
		dome(out, capital, [[top, neck], [top * 1.25, neck + head * 0.25], [top * 1.08, neck + head * 0.3], [top * 1.45, neck + head * 0.62], [top * 1.2, neck + head * 0.66], [radius * 1.45, neck + head * 0.88]], x, z, detail, { segs: 32, lobes: { count: 8, depth: 0.18 } });
		slab(radius * 1.45, neck + head * 0.88, y + height);
	} else {
		dome(out, capital, [[top, neck], [radius * 1.25, neck + head * 0.55]], x, z, detail, { segs });
		slab(radius * 1.3, neck + head * 0.55, y + height);
	}
}
