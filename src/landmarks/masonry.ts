// Stone walls on a square plan: each face of a tier is laid in blocks with their joints, so the stone reads as stone close up.
import type { Builder } from "../mesh.ts";
import type { MaterialName } from "../materials.ts";
import { add, cross, hash, mix, scale, sub, unit, type Vec3 } from "../vec.ts";

/** One face of a wall: foot corners a and b, head corners c (over b) and d (over a). Laid in `courses` of about `length` metres a block; 0 lays one plain slab. */
export function face(out: Builder, material: MaterialName, a: Vec3, b: Vec3, c: Vec3, d: Vec3, courses: number, length: number, options: { joint?: number; rough?: number; shade?: number } = {}): void {
  const { joint = 0.05, rough = 0, shade = 1 } = options;
  if (!courses) {
    out.quad(material, a, b, c, d, shade);
    return;
  }
  const normal = unit(cross(sub(c, a), sub(d, b)));
  const width = Math.hypot(...sub(b, a));
  const blocks = Math.max(1, Math.round(width / length));
  const at = (s: number, t: number, proud: number): Vec3 => add(mix(mix(a, b, s), mix(d, c, s), t), scale(normal, proud));
  const height = Math.hypot(...sub(d, a));
  for (let row = 0; row < courses; row++) {
    const [t0, t1] = [row / courses + joint / height / 2, (row + 1) / courses - joint / height / 2];
    const shift = row % 2 ? 0.5 : 0;
    for (let i = 0; i <= blocks; i++) {
      const s0 = Math.max(0, (i - shift) / blocks) + joint / width / 2;
      const s1 = Math.min(1, (i + 1 - shift) / blocks) - joint / width / 2;
      if (s1 - s0 < 0.4 / width) continue;
      const tone = shade * (0.93 + 0.14 * hash(a[0] + a[2] * 3 + i, a[1] + row, b[0]));
      // the mortar, one cell behind each block, so that a drawing sorts it with its own block
      const [c0, c1] = [Math.max(0, (i - shift) / blocks), Math.min(1, (i + 1 - shift) / blocks)];
      out.quad(material, at(c0, row / courses, 0), at(c1, row / courses, 0), at(c1, (row + 1) / courses, 0), at(c0, (row + 1) / courses, 0), shade * 0.72);
      const proud = 0.03 + rough * hash(i, row, a[0] + a[2]);
      const [p, q, r, s] = [at(s0, t0, proud), at(s1, t0, proud), at(s1, t1, proud), at(s0, t1, proud)];
      if (!rough) {
        out.quad(material, p, q, r, s, tone);
        continue;
      }
      // a rough-faced block: its face stands out from a chamfered edge
      const inset = 0.16;
      const [e, f, g, h] = [at(s0 + inset / width, t0 + inset / height, proud + rough), at(s1 - inset / width, t0 + inset / height, proud + rough), at(s1 - inset / width, t1 - inset / height, proud + rough), at(s0 + inset / width, t1 - inset / height, proud + rough)];
      out.quad(material, e, f, g, h, tone);
      out.quad(material, p, q, f, e, tone * 0.9);
      out.quad(material, q, r, g, f, tone * 0.9);
      out.quad(material, r, s, h, g, tone);
      out.quad(material, s, p, e, h, tone * 0.95);
    }
  }
}

/** The four faces of a square tier: half-width at the foot and at the head. */
export function tier(out: Builder, material: MaterialName, half0: number, half1: number, y0: number, y1: number, courses: number, length = 2.2, options: { joint?: number; rough?: number; shade?: number; lid?: boolean } = {}): void {
  for (let side = 0; side < 4; side++) {
    const turn = (p: Vec3): Vec3 => turned(p, side);
    face(out, material, turn([-half0, y0, half0]), turn([half0, y0, half0]), turn([half1, y1, half1]), turn([-half1, y1, half1]), courses, length, options);
  }
  if (options.lid !== false) out.quad(material, [-half1, y1, half1], [half1, y1, half1], [half1, y1, -half1], [-half1, y1, -half1], 1.02);
}

/** A point of the front face carried round to another of the four. */
export const turned = (p: Vec3, side: number): Vec3 => (side === 0 ? p : side === 1 ? [p[2], p[1], -p[0]] : side === 2 ? [-p[0], p[1], -p[2]] : [-p[2], p[1], p[0]]);
