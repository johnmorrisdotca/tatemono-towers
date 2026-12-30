// Parts of monuments: minarets, stepped terraces and small figures of people.
import type { MaterialName } from "../materials.ts";
import type { Builder } from "../mesh.ts";
import type { Detail } from "../types.ts";
import type { Vec3 } from "../vec.ts";
import { dome, type Profile } from "./dome.ts";
import { rect } from "./plan.ts";

export interface Minaret {
	/** The outline of the shaft, from the foot to the head of its last stage. */
	shaft: Profile;
	/** Galleries round it: the height of each floor, how far it stands out from the shaft, and the height of its rail. */
	galleries?: readonly { y: number; out: number; rail: number }[];
	/** The roof or lantern on top, as an outline. */
	cap?: Profile;
	capMaterial?: MaterialName;
	railMaterial?: MaterialName;
	sides?: number;
}

/** A slender tower with its galleries, standing on the axis at (x, z). */
export function minaret(out: Builder, material: MaterialName, x: number, z: number, detail: Detail, tower: Minaret): void {
	const full = detail === "full";
	const { shaft, galleries = [], cap, capMaterial = material, railMaterial = material, sides = 16 } = tower;
	const segs = full ? sides : 6;
	dome(out, material, shaft, x, z, detail, { segs });
	const radius = (y: number): number => {
		let i = 0;
		while (i + 2 < shaft.length && shaft[i + 1]![1] < y) i++;
		const [[r0, y0], [r1, y1]] = [shaft[i]!, shaft[i + 1] ?? shaft[i]!];
		return r0 + (r1 - r0) * Math.max(0, Math.min(1, (y - y0) / (y1 - y0 || 1)));
	};
	for (const { y, out: stand, rail } of galleries) {
		const r = radius(y);
		dome(out, material, [[r, y - stand * 1.3], [r + stand * 0.45, y - stand * 0.6], [r + stand, y - 0.2], [r + stand, y], [r, y]], x, z, detail, { segs });
		if (!rail) continue;
		const round = r + stand - 0.1;
		const point = (i: number, h: number): Vec3 => [x + round * Math.sin((i / segs) * Math.PI * 2), h, z + round * Math.cos((i / segs) * Math.PI * 2)];
		for (let i = 0; i < segs; i++) {
			out.stick(railMaterial, point(i, y + rail), point(i + 1, y + rail), 0.18);
			if (!full) continue;
			for (let k = 0; k < 3; k++) {
				const post = point(i + k / 3, y);
				out.stick(railMaterial, post, [post[0], y + rail, post[2]], k ? 0.09 : 0.2);
			}
		}
	}
	if (cap) dome(out, capMaterial, cap, x, z, detail, { segs });
}

/** One step of a terraced mound or platform: half its width and depth at its foot, how far each face leans in by its head, and its foot and head. */
export interface Terrace {
	half: number;
	deep?: number;
	lean?: number;
	from: number;
	to: number;
}

/** Terraces one on another about the axis at (x, z), each with its flat top. */
export function terraces(out: Builder, material: MaterialName, steps: readonly Terrace[], x = 0, z = 0, shade = 1): void {
	for (const { half, deep = half, lean = 0, from, to } of steps) {
		const [low, high] = [rect(2 * half, 2 * deep, x, z), rect(2 * (half - lean), 2 * (deep - lean), x, z)];
		for (let i = 0; i < 4; i++) {
			const [a, b, c, d] = [low[i]!, low[(i + 1) % 4]!, high[(i + 1) % 4]!, high[i]!];
			out.quad(material, [a[0], from, a[1]], [b[0], from, b[1]], [c[0], to, c[1]], [d[0], to, d[1]], shade);
		}
		out.prism(material, high, to - 0.01, to, { shade });
	}
}

/** A standing robed figure `height` metres tall, facing `facing` radians from +z: for the statues along a roof, not for a statue that is the monument. */
export function figure(out: Builder, material: MaterialName, foot: Vec3, height: number, facing: number, detail: Detail, arm: "down" | "raised" | "out" = "down"): void {
	const [x, y, z] = foot;
	const h = height;
	const segs = detail === "full" ? 8 : 4;
	dome(out, material, [[h * 0.14, y], [h * 0.11, y + h * 0.3], [h * 0.09, y + h * 0.55], [h * 0.13, y + h * 0.75], [h * 0.05, y + h * 0.83]], x, z, detail, { segs });
	dome(out, material, [[h * 0.04, y + h * 0.82], [h * 0.075, y + h * 0.9], [h * 0.04, y + h * 0.985], [0, y + h]], x, z, detail, { segs });
	if (detail !== "full") return;
	const side: Vec3 = [Math.cos(facing), 0, -Math.sin(facing)];
	const front: Vec3 = [Math.sin(facing), 0, Math.cos(facing)];
	const at = (s: number, up: number, f: number): Vec3 => [x + side[0] * s * h + front[0] * f * h, y + up * h, z + side[2] * s * h + front[2] * f * h];
	out.stick(material, at(-0.13, 0.75, 0), at(-0.17, 0.45, 0.03), h * 0.055);
	const hand = arm === "raised" ? at(0.24, 0.98, 0.02) : arm === "out" ? at(0.33, 0.68, 0.1) : at(0.17, 0.45, 0.03);
	out.stick(material, at(0.13, 0.75, 0), hand, h * 0.055);
}
