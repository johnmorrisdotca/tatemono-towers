// The copper figure of the Statue of Liberty. Its robe is in liberty-drapery.ts; here are the head, the arms and hands, the feet, the crown, the torch and the tablet, built to
// the sizes the National Park Service's measured drawings (HAER NY-138) and published dimensions give. Heights are the sheet's: metres above the fort's entrance, the
// figure's feet at 43.49. `LIFT` takes them to the ground.
import type { MaterialName } from "../materials.ts";
import type { Builder } from "../mesh.ts";
import type { Detail } from "../types.ts";
import { add, cross, dot, scale, sub, unit, type Vec3 } from "../vec.ts";
import { at, band, LIFT, patina, robe, sleeves } from "./liberty-drapery.ts";
import { FACE_X, face, facePlanes, faceWidth } from "./liberty-face.ts";
import { ball, cut, egg, type Field, join, type Knot, rod, type Skin, skinField } from "./liberty-sculpt.ts";

export { LIFT };

/** A skinned form, put into the mesh. */
function put(out: Builder, skin: Skin, material: MaterialName = "copper"): void {
  const group = out.group(material);
  const base = group.shades.length;
  skin.positions.forEach(([x, h, z], i) => {
    group.positions.push(x, h + LIFT, z);
    group.normals.push(...skin.normals[i]!);
    group.shades.push(skin.shades[i]! * patina(x, h, z));
  });
  for (const i of skin.indices) group.indices.push(base + i);
}

// Everything paired is described once, at `au`, the distance from the middle of the face.
const NECK = rod([[0, 70.0, 0.9, 1.35], [0, 71.5, 1.3, 1.04], [0, 72.6, 1.6, 0.95], [0, 73.6, 1.8, 0.95]]);
const LOCK = rod([[1.05, 73.9, 0.95, 0.34], [1.27, 72.6, 1.0, 0.37], [1.38, 71.6, 1.3, 0.33], [1.68, 70.7, 1.75, 0.27], [2.0, 69.9, 2.1, 0.13]]);

/** Where the face ends and the hair begins: parted in the middle and drawn down to each side. */
const hairline = (au: number): number => 75.92 - 0.5 * au * au - 0.1 * Math.exp(-((au / 0.08) ** 2));

function hairAt(au: number, h: number, z: number): number {
  let d = join(egg(au, h, z, 0, 75.25, 1.22, 1.64, 2.08, 1.88), egg(au, h, z, 1.22, 74.45, 1.55, 0.55, 1.2, 0.92), 0.3);
  // swept up off the forehead, under the diadem
  d = join(d, egg(au, h, z, 0, 75.95, 2.3, 1.32, 0.74, 0.9), 0.3);
  // open for the face, and for the neck below the jaw
  d = cut(d, Math.max(h - hairline(au), au - 1.24, 1.55 - z), 0.14);
  d = cut(d, Math.max(h - 73.5, au - 1.15, 0.25 - z), 0.12);
  // filled out to the foot of the crown
  d = join(d, egg(au, h, z, 0, 75.8, 1.2, 1.78, 0.48, 1.7), 0.25);
  return join(d, egg(au, h, z, 0, 73.95, -0.22, 0.98, 0.86, 0.8), 0.14);
}

/** Waves combed back and down from the parting. */
const waves = (au: number, h: number, z: number): number => 0.052 * Math.sin((h + au * 0.8) * 13 + 1.9 * Math.sin(z * 2.7 + au * 2.3) + 0.9 * Math.sin(h * 3.1 - au * 5)) + (h > 75.6 ? 0.1 * Math.exp(-((au / 0.07) ** 2)) : 0);

const headField = (full: boolean): Field => (x, h, z) => {
  const u = x - FACE_X;
  const au = Math.abs(u);
  // the skull, the face, the jaw and chin, the cheeks and forehead
  let d = egg(u, h, z, 0, 75.1, 1.35, 1.43, 1.95, 1.75);
  d = join(d, egg(u, h, z, 0, 74.15, 2.02, 1.24, 1.55, 1.27), 0.35);
  // a firm jaw, a round chin and full cheeks, all run well together
  d = join(d, ball(au, h, z, 0.54, 73.45, 2.43, 0.46), 0.45);
  d = join(d, ball(u, h, z, 0, 73.02, 2.72, 0.42), 0.55);
  d = join(d, ball(au, h, z, 0.6, 74.0, 2.58, 0.5), 0.45);
  d = join(d, egg(u, h, z, 0, 75.45, 2.45, 1.08, 0.62, 0.73), 0.3);
  d = join(d, NECK(u, h, z), 0.18);
  // close up, the face has a surface of its own: the head stays behind it
  if (full && z > 1.4 && h > 72.6 && h < 75.8 && au < 1.3) d = cut(d, Math.max(facePlanes(au, h) - 0.24 - z, au - faceWidth(h) - 0.12, 72.7 - h, h - 75.7), 0.12);
  let hair = hairAt(au, h, z);
  if (full && hair < 0.4) hair += waves(au, h, z);
  d = join(d, hair, 0.07);
  // the two long locks that fall to the shoulders
  if (h < 74.4 && au > 0.6) d = join(d, LOCK(au, h, z) + (full ? 0.055 * Math.sin(h * 13 + Math.atan2(z - 1.3, au - 1.4) * 2) : 0), 0.06);
  return d;
};

/** The hollows between the waves of hair are a little darker. */
function hairPaint([x, h, z]: Vec3): number {
  const au = Math.abs(x - FACE_X);
  return hairAt(au, h, z) < 0.09 ? 0.99 - 0.12 * Math.max(0, -waves(au, h, z) / 0.052) : 1;
}

/** The thick roll of combed hair round the forehead and down past each temple, [distance from the middle, height]. */
const ROLL: readonly (readonly [number, number])[] = [[0.02, 75.76], [0.34, 75.76], [0.68, 75.62], [0.98, 75.36], [1.18, 75.02], [1.27, 74.62], [1.27, 74.22], [1.22, 73.9]];

function head(out: Builder, full: boolean): void {
  put(out, skinField(headField(full), [-2.1, 69.4, -1.25], [2.95, 77.55, 4.0], full ? 0.072 : 0.46, full ? hairPaint : undefined, full ? 17000 : 230));
  if (!full) return;
  face(out);
  // one roll from temple to temple, over the forehead
  const half = Array.from({ length: 29 }, (_, i): [number, number] => {
    const k = Math.min(ROLL.length - 2, Math.floor(i / 4));
    const f = i / 4 - k;
    return [ROLL[k]![0] + (ROLL[k + 1]![0] - ROLL[k]![0]) * f, ROLL[k]![1] + (ROLL[k + 1]![1] - ROLL[k]![1]) * f];
  });
  const line = [...half.slice(1).map(([au, h]): [number, number] => [-au, h]).reverse(), ...half].map(([u, h]) => at(FACE_X + u, h, facePlanes(Math.abs(u), h) - 0.04));
  band(out, line, (v) => 0.12 + 0.24 * Math.min(v, 1 - v), 14, 0.09);
  // the edge of the dress round the neck
  // a flat hem: [how far out from the neck, how far down]
  const hem = (
    [
      [-0.1, 0.04],
      [0.05, 0],
      [0.14, -0.2],
    ] as const
  ).map(([wider, drop]) =>
    Array.from({ length: 49 }, (_, i): Vec3 => {
      const a = (i / 48) * Math.PI * 2;
      return at(FACE_X + (1.1 + wider) * Math.sin(a), 71.95 - 0.5 * Math.max(0, Math.cos(a)) ** 2 + drop, 1.3 + (1.12 + wider) * Math.cos(a));
    }),
  );
  out.skin("copper", hem, { closed: false, flip: true, shade: (row) => (row === 2 ? 0.9 : 1) });
}

/** A hand: a palm spreading from the wrist to four knuckles, and fingers and thumb of their own, each with its joints. */
function hand(wrist: Knot, fingers: readonly (readonly Knot[])[], thumb: readonly Knot[], full: boolean): Field {
  if (!full) return rod([wrist, fingers[0]![0]!, fingers[3]![0]!, fingers[1]![1]!, thumb[1]!]);
  const palm = [...fingers.map((finger) => rod([wrist, [finger[0]![0], finger[0]![1], finger[0]![2], finger[0]![3] * 1.15]])), rod([wrist, thumb[0]!, thumb[1]!])];
  // a swelling at every joint, so a finger reads as jointed and not as a ring
  const digits = [...fingers, thumb].map((digit): Field => {
    const bone = rod(digit);
    return (x, h, z) => {
      let d = bone(x, h, z);
      if (d < 0.3) for (let i = 0; i + 1 < digit.length; i++) d = join(d, ball(x, h, z, digit[i]![0], digit[i]![1], digit[i]![2], digit[i]![3] * 1.13), 0.04);
      return d;
    };
  });
  return (x, h, z) => {
    let spread = Infinity;
    for (const part of palm) spread = spread === Infinity ? part(x, h, z) : join(spread, part(x, h, z), 0.28);
    let apart = Infinity;
    for (const digit of digits) apart = Math.min(apart, digit(x, h, z));
    return join(spread, apart, 0.07);
  };
}

const TORCH_X = -4.85;
const TORCH_Z = 6.62;

/** The raised right arm, bare from inside its sleeve, and the hand closed round the torch. */
function rightArm(out: Builder, full: boolean): void {
  const arm = rod([[-3.5, 72.2, 1.7, 0.95], [-4.15, 75.4, 3.3, 0.92], [-4.27, 76.7, 3.95, 0.98], [-4.33, 77.6, 4.45, 0.94], [-4.44, 79.3, 5.2, 0.68], [-4.5, 80.6, 5.75, 0.47], [-4.48, 81.3, 5.95, 0.5]]);
  // round the handle: `turn` is in degrees from the front towards the viewer's right
  const round = (turn: number, h: number, off: number, r: number): Knot => [TORCH_X + off * Math.sin((turn * Math.PI) / 180), h, TORCH_Z + off * Math.cos((turn * Math.PI) / 180), r];
  const fingers = [0, 1, 2, 3].map((i) => {
    const h = 81.66 + i * 0.49;
    const grip = 0.48 + 0.035 * i;
    const thick = i === 0 ? 0.19 : 0.215;
    return [round(112, h - 0.04, grip + 0.3, thick * 1.12), round(48, h, grip + 0.24, thick), round(-12, h + 0.05, grip + 0.2, thick * 0.9), round(-66, h + 0.08, grip + 0.16, thick * 0.74)];
  });
  const thumb = [round(168, 82.0, 0.82, 0.34), round(-150, 82.75, 0.9, 0.3), round(-118, 83.3, 0.82, 0.23), round(-84, 83.65, 0.74, 0.17)];
  const grasp = hand([-4.5, 81.45, 5.95, 0.46], fingers, thumb, full);
  put(out, skinField((x, h, z) => (h > 80.2 ? join(arm(x, h, z), grasp(x, h, z), 0.2) : arm(x, h, z)), [-6.4, 71.0, 0.5], [-3.0, 84.2, 8.2], full ? 0.085 : 0.5, undefined, full ? 6500 : 120));
}

const TABLET: Vec3 = [7.55, 64.35, 1.0];
const TALL = unit([0.34, 0.94, 0]);
const ASKEW = unit([0.64, -0.42, 0.64]);
const WIDE = unit(sub(ASKEW, scale(TALL, dot(ASKEW, TALL))));
const FACE = cross(WIDE, TALL);
/** A place on the tablet: across it, up it and out from its inscribed face. */
const slab = (u: number, v: number, w: number): Vec3 => add(TABLET, add(add(scale(WIDE, u), scale(TALL, v)), scale(FACE, w)));
const HALF = { wide: 4.14 / 2, tall: 7.19 / 2, thick: 0.61 / 2 };

/** The left forearm, out of its sleeve, and the hand holding the tablet by its outer edge. */
function leftArm(out: Builder, full: boolean): void {
  const knot = (u: number, v: number, w: number, r: number): Knot => [...slab(u, v, w), r];
  const { wide: w, thick: t } = HALF;
  const fingers = [0, 1, 2, 3].map((i) => {
    const v = -0.45 - i * 0.5;
    const thick = i === 3 ? 0.18 : 0.215;
    return [knot(w - 0.25, v - 0.12, -t - 0.3, thick * 1.15), knot(w + 0.22, v, -t + 0.02, thick), knot(w + 0.1, v + 0.07, t + 0.17, thick * 0.9), knot(w - 0.5, v + 0.14, t + 0.14, thick * 0.74)];
  });
  const thumb = [knot(w - 1.0, -1.75, -t - 0.3, 0.36), knot(w - 1.22, -0.8, -t - 0.25, 0.28), knot(w - 1.2, -0.05, -t - 0.2, 0.23), knot(w - 1.15, 0.6, -t - 0.17, 0.16)];
  const wrist = knot(w - 0.6, -2.15, -t - 0.55, 0.44);
  const forearm = rod([[5.3, 63.0, -1.55, 0.86], [6.1, 62.6, -1.05, 0.79], [7.2, 62.2, -0.15, 0.55], [wrist[0], wrist[1], wrist[2], 0.43]]);
  const grasp = hand(wrist, fingers, thumb, full);
  put(out, skinField((x, h, z) => join(forearm(x, h, z), grasp(x, h, z), 0.16), [4.2, 60.4, -2.6], [10.4, 65.8, 3.6], full ? 0.08 : 0.5, undefined, full ? 4800 : 90));
}

/** The left foot forward in its sandal, and the sole and heel of the right, raised behind as she steps out of the broken chain. */
function feet(out: Builder): void {
  const sole = (path: readonly Knot[]): Field => {
    const strips = [-2, -1, 0, 1, 2].map((k) => rod(path.map(([x, h, z, r]): Knot => [x + (k * r) / 2, h, z, 0.14])));
    return (x, h, z) => strips.reduce((d, strip) => join(d, strip(x, h, z), 0.1), 9);
  };
  const foot = (leg: readonly Knot[], toes: readonly (readonly Knot[])[], path: readonly Knot[]): Field => {
    const limb = rod(leg);
    const under = sole(path);
    const each = toes.map((toe) => rod(toe));
    return (x, h, z) => Math.min(join(limb(x, h, z), Math.min(...each.map((toe) => toe(x, h, z))), 0.1), under(x, h, z));
  };
  const left = foot(
    [[1.75, 45.7, 3.3, 0.66], [1.78, 44.55, 4.0, 0.55], [1.85, 44.12, 4.75, 0.52], [1.93, 43.96, 5.55, 0.42]],
    [0, 1, 2, 3, 4].map((i): Knot[] => {
      const x = 1.48 + i * 0.24;
      const thick = i === 0 ? 0.17 : 0.125 - i * 0.008;
      return [[x + 0.04, 43.97, 5.55, thick], [x, i === 0 ? 43.93 : 43.91, 6.34 - i * 0.11, thick * 0.92]];
    }),
    [[1.75, 43.64, 3.7, 0.46], [1.86, 43.6, 5.2, 0.6], [1.95, 43.6, 6.38, 0.42]],
  );
  put(out, skinField(left, [0.7, 43.3, 2.5], [3.2, 46.5, 6.9], 0.085, undefined, 2600));
  const right = foot(
    [[-3.0, 46.1, -4.1, 0.7], [-3.35, 45.55, -5.0, 0.56], [-3.75, 44.7, -4.75, 0.5], [-4.05, 44.05, -4.2, 0.46]],
    [0, 1, 2, 3, 4].map((i): Knot[] => {
      const x = -4.48 + i * 0.23;
      const thick = i === 4 ? 0.19 : 0.12 + i * 0.008;
      return [[x + 0.05, 44.06, -4.15, thick * 1.1], [x - 0.02, 43.74, -3.45 - (4 - i) * 0.09, thick]];
    }),
    [[-3.15, 45.3, -5.7, 0.5], [-3.55, 44.55, -5.3, 0.56], [-4.0, 43.75, -4.35, 0.66], [-4.05, 43.62, -3.1, 0.48]],
  );
  put(out, skinField(right, [-5.6, 43.2, -6.6], [-1.6, 47.1, -2.4], 0.085, undefined, 3200));
  // the sandal's straps, lying close over the instep, and the thong between the toes
  const strap = (points: readonly Vec3[]): void => band(out, points.map(([x, h, z]) => at(x, h, z)), () => 0.07, 6);
  const arc = (x: number, h: number, z: number, wide: number, high: number): Vec3[] => Array.from({ length: 15 }, (_, i) => [x - wide * Math.cos((i / 14) * Math.PI), h + high * Math.sin((i / 14) * Math.PI) ** 0.65, z]);
  strap(arc(1.87, 43.66, 5.05, 0.53, 0.8));
  strap(arc(1.8, 43.66, 4.35, 0.57, 1.02));
  strap([[1.72, 44.0, 6.1], [1.8, 44.32, 5.62], [1.87, 44.47, 5.07]]);
}

/** The broken chain at her feet. */
function chain(out: Builder): void {
  for (let i = 0; i < 16; i++) {
    const centre: Vec3 = [-3.6 + i * 0.3 + Math.sin(i) * 0.08, 43.72, 5.6 + Math.sin(i * 0.5) * 0.3];
    for (let k = 0; k < 10; k++) {
      const spot = (angle: number): Vec3 => (i % 2 ? at(centre[0] + Math.cos(angle) * 0.23, centre[1] + Math.sin(angle) * 0.16, centre[2]) : at(centre[0] + Math.cos(angle) * 0.23, centre[1], centre[2] + Math.sin(angle) * 0.18));
      out.beam("copperDark", spot((k / 10) * Math.PI * 2), spot(((k + 1) / 10) * Math.PI * 2), 0.09);
    }
  }
}

/** The diadem, tilted back on the head, its twenty-five arched windows and its seven rays. */
function crown(out: Builder, full: boolean): void {
  const tilt = (30 * Math.PI) / 180;
  const centre: Vec3 = [0.39, 75.92, 1.22];
  const forward: Vec3 = [0, Math.sin(tilt), Math.cos(tilt)];
  const up: Vec3 = [0, Math.cos(tilt), -Math.sin(tilt)];
  const spot = (angle: number, radius: number, rise: number): Vec3 => {
    const p = add(centre, add(add(scale([1, 0, 0], Math.cos(angle) * radius), scale(forward, Math.sin(angle) * radius * 0.96)), scale(up, rise)));
    return at(p[0], p[1], p[2]);
  };
  const from = (-42 * Math.PI) / 180;
  const to = (222 * Math.PI) / 180;
  const steps = full ? 72 : 10;
  const profile: [number, number][] = full
    ? [[1.9, -0.45], [2.07, -0.45], [2.1, -0.25], [2.02, 0.42], [2.12, 0.5], [2.05, 0.66], [1.8, 0.62], [1.75, -0.3], [1.9, -0.45]]
    : [[1.85, -0.45], [2.1, -0.4], [2.08, 0.6], [1.75, 0.55], [1.85, -0.45]];
  const rows = profile.map(([radius, rise]) => Array.from({ length: steps + 1 }, (_, i) => spot(from + ((to - from) * i) / steps, radius, rise)));
  out.skin("copper", rows, { closed: false, flip: true });
  // the twenty-five windows, each an arch in a raised frame with a bar across it
  for (let i = 0; i < (full ? 25 : 0); i++) {
    const a = ((-30 + 10 * i) * Math.PI) / 180;
    const half = (4 * Math.PI) / 180;
    // upright sides and a round head; the wall of the diadem leans in a little as it rises
    const on = (side: number, rise: number, proud: number): Vec3 => spot(a + side * half, 2.1 - 0.119 * (rise + 0.25) + proud, rise);
    const arch = (wide: number, proud: number): Vec3[] => [on(wide, -0.22, proud), on(-wide, -0.22, proud), ...Array.from({ length: 9 }, (_, k) => on(-wide * Math.cos((Math.PI * k) / 8), 0.24 + 0.16 * Math.sin((Math.PI * k) / 8), proud))];
    const pane = arch(1, 0.016);
    for (let k = 1; k + 1 < pane.length; k++) out.tri("anodized", pane[0]!, pane[k]!, pane[k + 1]!);
    const frame = arch(1.12, 0.045);
    for (const [k, p] of frame.entries()) out.beam("copper", p, frame[(k + 1) % frame.length]!, 0.075);
    out.beam("copperDark", on(1, 0.1, 0.035), on(-1, 0.1, 0.035), 0.035);
  }
  // the seven rays
  for (let i = 0; i < 7; i++) {
    const a = ((-6 + 32 * i) * Math.PI) / 180;
    const half = (8 * Math.PI) / 180;
    const tip = spot(a, 4.95, 0.66);
    // rooted on the upper rim, clear of the windows
    const corners = [spot(a - half, 2.02, 0.6), spot(a, 2.14, 0.47), spot(a + half, 2.02, 0.6), spot(a, 1.95, 0.74)];
    for (let c = 0; c < 4; c++) out.tri("copper", corners[c]!, tip, corners[(c + 1) % 4]!, c % 2 ? 1.06 : 0.86);
  }
}

/** Stroke letters in a cell 4 wide and 6 high. */
const LETTERS: Record<string, string> = {
  J: "1636 3631 3120 2010 1001", U: "0601 0110 1030 3041 4146", L: "0600 0040", Y: "0623 4623 2320", I: "2026 1636 1030", V: "0620 2046", M: "0006 0623 2346 4640", D: "0006 0626 2644 4442 4220 2000", C: "4536 3616 1605 0501 0110 1030 3041", X: "0046 0640",
};

function tablet(out: Builder, full: boolean): void {
  const spot = (u: number, v: number, w: number): Vec3 => {
    const p = slab(u, v, w);
    return at(p[0], p[1], p[2]);
  };
  const { wide: hw, tall: hh, thick: ht } = HALF;
  // a notched upper corner, as on the drawing
  const outline: [number, number][] = [[-hw, -hh], [hw, -hh], [hw, hh - 0.75], [hw - 0.3, hh - 0.75], [hw - 0.3, hh], [-hw, hh]];
  for (let i = 0; i < outline.length; i++) {
    const [a, b] = [outline[i]!, outline[(i + 1) % outline.length]!];
    out.quad("copper", spot(a[0], a[1], -ht), spot(b[0], b[1], -ht), spot(b[0], b[1], ht), spot(a[0], a[1], ht), 0.93);
  }
  // the two faces in small panels, the upper corner notched
  const [across, up] = full ? [8, 14] : [2, 4];
  for (let i = 0; i < across; i++)
    for (let j = 0; j < up; j++) {
      const u0 = -hw + (2 * hw * i) / across;
      const u1 = -hw + (2 * hw * (i + 1)) / across;
      const v0 = -hh + (2 * hh * j) / up;
      const v1 = -hh + (2 * hh * (j + 1)) / up;
      const top = j === up - 1 && i === across - 1 ? hh - 0.75 : v1;
      const right = v0 >= hh - 0.75 ? Math.min(u1, hw - 0.3) : u1;
      out.quad("copper", spot(u0, v0, ht), spot(right, v0, ht), spot(right, top, ht), spot(u0, top, ht));
      out.quad("copper", spot(right, v0, -ht), spot(u0, v0, -ht), spot(u0, top, -ht), spot(right, top, -ht), 0.9);
    }
  if (!full) return;
  const word = (text: string, v: number, size: number): void => {
    const advance = size * 0.82;
    let u = -((text.length - 1) * advance + size * 0.66) / 2;
    for (const letter of text) {
      for (const stroke of (LETTERS[letter] ?? "").split(" ")) {
        const [x0, y0, x1, y1] = [...stroke].map((d) => (Number(d) / 6) * size) as [number, number, number, number];
        out.beam("letter", spot(u + x0, v + y0, ht + 0.05), spot(u + x1, v + y1, ht + 0.05), size * 0.13, 0.08, FACE);
      }
      u += advance;
    }
  };
  word("JULY", 1.3, 0.85);
  word("IV", 0.05, 0.85);
  word("MDCCLXXVI", -1.15, 0.42);
}

function torch(out: Builder, full: boolean): void {
  const segs = full ? 48 : 7;
  const shape = (profile: readonly (readonly [number, number])[], shade?: (row: number, col: number) => number): void => out.turned("copperDark", profile.map(([r, h]) => [r, h + LIFT] as const), TORCH_X, TORCH_Z, segs, shade);
  shape([[0.02, 79.33], [0.3, 79.42], [0.46, 79.75], [0.3, 80.05], [0.62, 80.25], [0.66, 80.55], [0.45, 80.68]]);
  shape([[0.45, 80.68], [0.6, 83.35]], (_, c) => (c % 4 < 2 ? 1.25 : 0.8));
  shape([[0.6, 83.35], [0.8, 83.55], [0.62, 83.8], [0.9, 84.05], [1.55, 84.36], [1.68, 84.55], [1.36, 84.75], [1.42, 85.25], [1.68, 85.42], [1.66, 85.6], [0.6, 85.62]], (row, c) => (row === 6 && c % 3 === 0 ? 0.55 : 1.05));
  shape([[0.6, 85.62], [0.52, 85.9], [0.66, 86.02], [0.5, 86.15]]);
  // the balcony's rail
  const posts = full ? 24 : 0;
  const rim = (i: number, h: number): Vec3 => at(TORCH_X + 1.62 * Math.sin((i / posts) * Math.PI * 2), h, TORCH_Z + 1.62 * Math.cos((i / posts) * Math.PI * 2));
  for (let i = 0; i < posts; i++) {
    out.beam("copperDark", rim(i, 85.55), rim(i, 86.15), 0.09);
    out.beam("copperDark", rim(i, 86.15), rim(i + 1, 86.15), 0.11);
  }
  // the flame: tongues of gilded copper leaning with the wind
  const tongue = (dx: number, dz: number, from: number, to: number, fat: number, lean: number, turn: number): void => {
    const count = full ? 30 : 3;
    const around = full ? 36 : 5;
    const rows: Vec3[][] = [];
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const r = fat * (0.55 + 1.7 * t - 2.2 * t * t) * (1 - t ** 5);
      const x = TORCH_X + dx + lean * t * t + 0.12 * Math.sin(t * 7 + turn);
      const z = TORCH_Z + dz - lean * 0.7 * t * t;
      rows.push(Array.from({ length: around }, (_, c): Vec3 => {
        const a = (c / around) * Math.PI * 2;
        const lick = 1 + 0.24 * Math.sin(a * 4 + t * 6 + turn) * Math.sin(Math.PI * t);
        return at(x + Math.max(0.01, r * lick) * Math.sin(a), from + (to - from) * t, z + Math.max(0.01, r * lick) * Math.cos(a));
      }));
    }
    out.skin("gilt", rows, { shade: (row, c) => 0.92 + 0.22 * Math.sin((c / around) * Math.PI * 8 + (row / count) * 6 + turn) });
  };
  tongue(0, 0, 86.1, 88.1, 1.02, 0.45, 0);
  tongue(0.45, -0.15, 86.6, 88.42, 0.42, 0.75, 2);
  tongue(-0.45, 0.2, 86.5, 87.75, 0.38, -0.25, 4);
}

export function libertyFigure(out: Builder, detail: Detail): void {
  const full = detail === "full";
  robe(out, full);
  sleeves(out, full);
  head(out, full);
  rightArm(out, full);
  leftArm(out, full);
  if (full) {
    feet(out);
    chain(out);
  }
  crown(out, full);
  tablet(out, full);
  torch(out, full);
}
