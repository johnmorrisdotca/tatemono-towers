// The Leaning Tower of Pisa, traced from photographs on Wikimedia Commons (PaestumPaestum, "Exterior of the Leaning Tower (Pisa)", April 2023 and April 2024;
// Saffron Blaze, "The Leaning Tower of Pisa"; José Luiz, "Loggia"): the blind arcade of fifteen bays with its inlaid lozenges, the six open galleries of thirty
// arches round the inner drum, the striped bell chamber and its bells, and the railings. The lean, the two heights and the diameters are English Wikipedia's.
// It is built upright and then tipped as a whole, towards the viewer's left, so that every floor tilts with it.
import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";
import { hash, type Vec3 } from "../vec.ts";

const HEIGHT = 56.67;
const LEAN = (3.97 * Math.PI) / 180;
/** How tall it stands before it is tipped, to the top of the last railing, and that railing's distance from the axis. */
const RAIL = 6;
const UPRIGHT = (HEIGHT - RAIL * Math.sin(LEAN)) / Math.cos(LEAN);

/** The radius of the ground floor's columns, of the galleries' columns, of the drum inside them and of the bell chamber. */
const [FOOT, GALLERY, DRUM, BELLS] = [7.55, 7.36, 5.9, 5.5];
/** The floors: the ground floor's cornice, then six galleries of the same height. */
const [GROUND, STOREY] = [11, 5.82];
const TOP = GROUND + 6 * STOREY;

/** A point of the upright tower, tipped. The foot on the low side has sunk into the ground. */
const tip = ([x, y, z]: Vec3): Vec3 => [x * Math.cos(LEAN) - y * Math.sin(LEAN), Math.max(0, x * Math.sin(LEAN) + y * Math.cos(LEAN)), z];
const tipped = ([x, y, z]: Vec3): Vec3 => [x * Math.cos(LEAN) - y * Math.sin(LEAN), x * Math.sin(LEAN) + y * Math.cos(LEAN), z];
/** A point round the tower: the angle from the front, the distance from the axis, the height. */
const at = (t: number, r: number, y: number): Vec3 => [r * Math.sin(t), y, r * Math.cos(t)];

interface Draw {
  out: Builder;
  full: boolean;
}

function quad(d: Draw, material: MaterialName, a: Vec3, b: Vec3, c: Vec3, e: Vec3, shade = 1): void {
  d.out.quad(material, tip(a), tip(b), tip(c), tip(e), shade);
}

/** A band round the tower from one radius and height to another: a wall where the radii are the same, a ledge where the heights are. */
function band(d: Draw, material: MaterialName, r0: number, y0: number, r1: number, y1: number, segs = d.full ? 60 : 24, shade = 1): void {
  for (let i = 0; i < segs; i++) {
    const [a, b] = [(i / segs) * Math.PI * 2, ((i + 1) / segs) * Math.PI * 2];
    quad(d, material, at(a, r0, y0), at(b, r0, y0), at(b, r1, y1), at(a, r1, y1), shade);
  }
}

/** A moulded cornice: its underside, its face and the floor on top, back to `inner`. */
function cornice(d: Draw, y: number, out: number, inner: number, high: number): void {
  const wall = out - 0.42;
  if (d.full) {
    band(d, "marbleShade", wall, y - high, wall + 0.16, y - high * 0.62);
    band(d, "marble", wall + 0.16, y - high * 0.62, wall + 0.2, y - high * 0.4);
    band(d, "marbleShade", wall + 0.2, y - high * 0.4, out, y - high * 0.28);
  } else band(d, "marbleShade", wall, y - high, out, y - high * 0.28);
  band(d, "marble", out, y - high * 0.28, out, y, undefined, 1.04);
  band(d, "marble", out, y, inner, y, undefined, 0.96);
}

/** A column: its foot, its shaft, its carved head and the block the arches stand on. */
function column(d: Draw, t: number, r: number, y0: number, y1: number, thick: number, shade: number): void {
  if (!d.full) {
    // its foot starts clear of the ground the low side has sunk into
    d.out.rib("marbleColumn", tip(at(t, r - thick, Math.max(y0, 0.8))), tip(at(t, r - thick, y1)), thick * 2.2, thick * 1.5, tipped(at(t, 1, 0)));
    return;
  }
  const sides = 7;
  const centre = at(t, r, 0);
  const ring = (radius: number, y: number, k: number): Vec3 => [centre[0] + radius * Math.sin(t + (k / sides) * Math.PI * 2), y, centre[2] + radius * Math.cos(t + (k / sides) * Math.PI * 2)];
  const head = Math.min(0.55, (y1 - y0) * 0.14);
  const parts: readonly (readonly [radius: number, y: number, material: MaterialName])[] = [
    [thick * 1.5, y0, "marble"], [thick * 1.05, y0 + 0.22, "marbleColumn"], [thick * 0.88, y1 - head - 0.24, "marbleShade"], [thick * 1.5, y1 - 0.24, "marble"],
  ];
  for (let i = 0; i + 1 < parts.length; i++) {
    const [[r0, h0, material], [r1, h1]] = [parts[i]!, parts[i + 1]!];
    for (let k = 0; k < sides; k++) quad(d, material, ring(r0, h0, k), ring(r0, h0, k + 1), ring(r1, h1, k + 1), ring(r1, h1, k), material === "marbleColumn" ? shade : 1);
  }
  const wide = thick * 1.75;
  const out = (u: number, y: number, deep: number): Vec3 => [r * Math.sin(t) + u * Math.cos(t) + deep * Math.sin(t), y, r * Math.cos(t) - u * Math.sin(t) + deep * Math.cos(t)];
  quad(d, "marble", out(-wide, y1 - 0.24, wide), out(wide, y1 - 0.24, wide), out(wide, y1, wide), out(-wide, y1, wide));
  quad(d, "marbleShade", out(wide, y1 - 0.24, wide), out(wide, y1 - 0.24, -wide), out(wide, y1, -wide), out(wide, y1, wide));
  quad(d, "marbleShade", out(-wide, y1 - 0.24, -wide), out(-wide, y1 - 0.24, wide), out(-wide, y1, wide), out(-wide, y1, -wide));
}

/** One bay of an arcade from angle a to b: the wall above its round arch up to `top`, the underside of the arch and the moulding round it. */
function arch(d: Draw, a: number, b: number, r: number, spring: number, top: number, leg: number, deep: number, material: MaterialName = "marble", striped = false): void {
  const mid = (a + b) / 2;
  const half = ((b - a) / 2) * r;
  const opening = half - leg;
  const steps = d.full ? 10 : 4;
  const soffit = (i: number): [number, number] => {
    const turn = Math.PI * (1 - i / steps);
    return [mid + (opening * Math.cos(turn)) / r, spring + opening * Math.sin(turn)];
  };
  quad(d, material, at(a, r, spring), at(a + leg / r, r, spring), at(a + leg / r, r, top), at(a, r, top));
  quad(d, material, at(b - leg / r, r, spring), at(b, r, spring), at(b, r, top), at(b - leg / r, r, top));
  for (let i = 0; i < steps; i++) {
    const [[t0, y0], [t1, y1]] = [soffit(i), soffit(i + 1)];
    quad(d, material, at(t0, r, y0), at(t1, r, y1), at(t1, r, top), at(t0, r, top));
    if (!d.full) continue;
    quad(d, "marbleShade", at(t0, r, y0), at(t0, r - deep, y0), at(t1, r - deep, y1), at(t1, r, y1), 0.9);
    // the moulding: a lip a little proud of the wall
    const lip = (i2: number, out: number): Vec3 => {
      const turn = Math.PI * (1 - i2 / steps);
      return at(mid + ((opening + out) * Math.cos(turn)) / r, r + 0.07, spring + (opening + out) * Math.sin(turn));
    };
    // the bell chamber's arches are built of stones grey and white in turn
    if (striped) quad(d, i % 2 ? "marbleGrey" : "marble", lip(i, 0.02), lip(i + 1, 0.02), lip(i + 1, 0.62), lip(i, 0.62), 1.05);
    else quad(d, "marble", lip(i, 0.03), lip(i + 1, 0.03), lip(i + 1, 0.24), lip(i, 0.24), 1.08);
  }
}

/** A flat figure set on the drum: a lozenge, or a small inlaid triangle. */
function lozenge(d: Draw, t: number, r: number, y: number, wide: number, high: number, material: MaterialName): void {
  quad(d, material, at(t, r, y - high), at(t + wide / r, r, y), at(t, r, y + high), at(t - wide / r, r, y));
}

/** The ground floor: a wall with fifteen blind arches on engaged columns, a lozenge in each, and the door on the western side. */
function ground(d: Draw): void {
  const bays = 15;
  const wall = FOOT - 0.22;
  const [spring, top] = [8.1, GROUND - 0.55];
  band(d, "marble", wall, -0.6, wall, top, d.full ? 90 : 30, 0.98);
  // the step the high side stands on
  for (let i = 0; i < (d.full ? 45 : 15); i++) {
    const n = d.full ? 45 : 15;
    const [a, b] = [(i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2];
    const foot = (t: number): Vec3 => {
      const p = tip(at(t, FOOT + 0.55, 0));
      return [p[0], 0, p[2]];
    };
    d.out.quad("marbleShade", foot(a), foot(b), tip(at(b, FOOT + 0.45, 0.45)), tip(at(a, FOOT + 0.45, 0.45)));
  }
  band(d, "marbleShade", FOOT + 0.45, 0.45, wall, 0.5);
  for (let k = 0; k < bays; k++) {
    const t = ((k + 0.5) / bays) * Math.PI * 2;
    const [a, b] = [(k / bays) * Math.PI * 2, ((k + 1) / bays) * Math.PI * 2];
    column(d, a, FOOT, 0.45, spring, 0.3, 0.66 + 0.34 * hash(k, 1, 2));
    arch(d, a, b, FOOT, spring, top, 0.16, 0.24);
    lozenge(d, t, wall + 0.04, spring - 0.15, 1.1, 1.25, "marbleGrey");
    lozenge(d, t, wall + 0.06, spring - 0.15, 0.8, 0.91, "marble");
    if (d.full) {
      lozenge(d, t, wall + 0.08, spring - 0.15, 0.52, 0.59, "marbleGrey");
      lozenge(d, t, wall + 0.1, spring - 0.15, 0.26, 0.3, "marbleShade");
      // dark inlay in the spandrels
      lozenge(d, b, FOOT + 0.02, top - 0.45, 0.36, 0.36, "marbleGrey");
    }
  }
  for (const y of d.full ? [1.5, 3, 4.6, 6.2] : [3]) band(d, "marbleGrey", wall + 0.02, y, wall + 0.02, y + 0.16, d.full ? 90 : 30);
  cornice(d, GROUND, FOOT + 0.42, DRUM, 0.55);
  // the door, under its own small arch
  const door = Math.PI;
  const jamb = (u: number, y: number): Vec3 => at(door + u / wall, wall + 0.05, y);
  quad(d, "opening", jamb(-0.8, 0.45), jamb(0.8, 0.45), jamb(0.8, 3.3), jamb(-0.8, 3.3));
  quad(d, "marbleShade", jamb(-1.05, 3.3), jamb(1.05, 3.3), jamb(1.05, 3.65), jamb(-1.05, 3.65));
  quad(d, "marbleShade", jamb(-0.95, 3.65), jamb(0.95, 3.65), jamb(0.35, 4.6), jamb(-0.35, 4.6));
}

/** One open gallery: thirty columns and arches, the drum behind them, and the cornice that is the next one's floor. */
function gallery(d: Draw, level: number): void {
  const bays = 30;
  const y = GROUND + level * STOREY;
  const [spring, top] = [y + 3.95, y + STOREY - 0.5];
  const turn = level % 2 ? Math.PI / bays : 0;
  // where no shadows are thrown, the drum is darkened by hand, or the arcade before it would not be seen
  band(d, "marbleWall", DRUM, y, DRUM, top, d.full ? 60 : 24, d.full ? 1.2 : 0.62);
  for (let k = 0; k < bays; k++) {
    const a = turn + (k / bays) * Math.PI * 2;
    const b = turn + ((k + 1) / bays) * Math.PI * 2;
    column(d, a, GALLERY, y, spring, 0.19, 0.84 + 0.24 * hash(level, k, 5));
    arch(d, a, b, GALLERY + 0.05, spring, top, 0.13, 0.4);
    if (d.full) lozenge(d, b, GALLERY + 0.08, top - 0.3, 0.2, 0.2, "marbleGrey");
  }
  // the vault over the walk
  if (d.full) band(d, "marbleShade", DRUM, top, GALLERY - 0.3, top, 60, 0.7);
  // a way in here and there on the drum
  const way = hash(level, 3, 9) * 2 - 1;
  const hole = (u: number, high: number): Vec3 => at(way + u / DRUM, DRUM + 0.05, y + high);
  quad(d, "opening", hole(-0.45, 0.3), hole(0.45, 0.3), hole(0.45, 2.4), hole(-0.45, 2.4));
  cornice(d, y + STOREY, GALLERY + 0.45 - level * 0.012, DRUM, 0.5);
}

/** An iron railing: two rails and its posts. */
function railing(d: Draw, r: number, y: number, high: number, posts: number): void {
  const segs = d.full ? posts : 20;
  for (let i = 0; i < segs; i++) {
    const [a, b] = [(i / segs) * Math.PI * 2, ((i + 1) / segs) * Math.PI * 2];
    d.out.stick("frame", tip(at(a, r, y + high)), tip(at(b, r, y + high)), 0.07);
    if (!d.full) {
      if (i % 2 === 0) d.out.stick("frame", tip(at(a, r, y)), tip(at(a, r, y + high)), 0.08);
      continue;
    }
    d.out.stick("frame", tip(at(a, r, y + high * 0.55)), tip(at(b, r, y + high * 0.55)), 0.04);
    d.out.stick("frame", tip(at(a, r, y)), tip(at(a, r, y + high)), 0.06);
  }
}

/** A bell hanging in an opening. */
function bell(d: Draw, t: number, r: number, y: number, size: number): void {
  const sides = d.full ? 10 : 5;
  const centre = at(t, r, 0);
  const parts: readonly (readonly [number, number])[] = [[0.62, 0], [0.42, 0.25], [0.34, 0.8], [0.12, 1]];
  for (let i = 0; i + 1 < parts.length; i++) {
    const [[r0, h0], [r1, h1]] = [parts[i]!, parts[i + 1]!];
    for (let k = 0; k < sides; k++) {
      const p = (radius: number, high: number, j: number): Vec3 => [centre[0] + radius * size * Math.sin((j / sides) * Math.PI * 2), y + high * size, centre[2] + radius * size * Math.cos((j / sides) * Math.PI * 2)];
      quad(d, "ironDeck", p(r0, h0, k), p(r0, h0, k + 1), p(r1, h1, k + 1), p(r1, h1, k));
    }
  }
  d.out.stick("frame", tip(at(t - 0.5 / r, r, y + size * 1.15)), tip(at(t + 0.5 / r, r, y + size * 1.15)), 0.14);
}

/** The bell chamber: six arched openings and a narrow bay between each pair, striped in grey and white, under a frieze of brackets. */
function chamber(d: Draw): void {
  const [spring, top] = [TOP + 3.5, TOP + 6.9];
  const big = (58 / 180) * Math.PI;
  const small = Math.PI / 3 - big / 2;
  for (let k = 0; k < 6; k++) {
    const mid = (k / 6) * Math.PI * 2;
    // the opening: jambs, arch and the dark within, with its bell
    const [a, b] = [mid - big / 2, mid + big / 2];
    arch(d, a, b, BELLS, spring, top, 0.75, 0.9, "marble", true);
    for (const [from, to] of [[a, a + 0.75 / BELLS], [b - 0.75 / BELLS, b]] as const) {
      quad(d, "marble", at(from, BELLS, TOP), at(to, BELLS, TOP), at(to, BELLS, spring), at(from, BELLS, spring));
    }
    const inner = BELLS - 1;
    quad(d, "opening", at(a, inner, TOP), at(b, inner, TOP), at(b, inner, spring + 1.9), at(a, inner, spring + 1.9));
    bell(d, mid, BELLS - 0.35, TOP + 2.2, k % 2 ? 1 : 1.4);
    // the narrow bay beside it, with a small window high up
    const [c, e] = [b, b + small - big / 2];
    quad(d, "marble", at(c, BELLS, TOP), at(e, BELLS, TOP), at(e, BELLS, top), at(c, BELLS, top));
    const t = (c + e) / 2;
    quad(d, "opening", at(t - 0.28 / BELLS, BELLS + 0.03, TOP + 3.1), at(t + 0.28 / BELLS, BELLS + 0.03, TOP + 3.1), at(t + 0.28 / BELLS, BELLS + 0.03, TOP + 4.8), at(t - 0.28 / BELLS, BELLS + 0.03, TOP + 4.8));
    for (const s of [c, e]) column(d, s, BELLS + 0.22, TOP, TOP + 5.6, 0.2, 0.95);
  }
  // the grey courses of the striped stone
  for (const y of d.full ? [0.7, 1.7, 2.7, 5.9] : [1.7]) {
    for (let k = 0; k < 6; k++) {
      const [c, e] = [(k / 6) * Math.PI * 2 + big / 2 - 0.75 / BELLS, ((k + 1) / 6) * Math.PI * 2 - big / 2 + 0.75 / BELLS];
      for (let i = 0; i < 4; i++) {
        const [p, q] = [c + ((e - c) * i) / 4, c + ((e - c) * (i + 1)) / 4];
        quad(d, "marbleGrey", at(p, BELLS + 0.02, TOP + y), at(q, BELLS + 0.02, TOP + y), at(q, BELLS + 0.02, TOP + y + 0.32), at(p, BELLS + 0.02, TOP + y + 0.32));
      }
    }
  }
  // the little striped arches under the roof, and the brackets of the frieze
  if (d.full) {
    for (let k = 0; k < 24; k++) {
      const [a, b] = [(k / 24) * Math.PI * 2, ((k + 1) / 24) * Math.PI * 2];
      arch(d, a, b, BELLS + 0.14, top - 0.9, top, 0.1, 0.12, k % 2 ? "marble" : "marbleShade");
    }
    for (let k = 0; k < 56; k++) {
      const t = (k / 56) * Math.PI * 2;
      d.out.stick("marble", tip(at(t, BELLS + 0.12, top + 0.15)), tip(at(t, BELLS + 0.45, top + 0.75)), 0.2);
    }
  }
  band(d, "marbleShade", BELLS, top, BELLS + 0.1, top + 0.75);
  cornice(d, top + 1.25, BELLS + 0.75, BELLS - 1.5, 0.5);
  band(d, "marble", BELLS + 0.45, top + 1.25, BELLS + 0.45, UPRIGHT - 1.2);
  band(d, "marbleShade", BELLS + 0.45, UPRIGHT - 1.2, BELLS - 1.5, UPRIGHT - 1.2);
  railing(d, RAIL, UPRIGHT - 1.2, 1.2 - 0.035, 40);
}

function build(detail: Detail): Mesh {
  const d: Draw = { out: new Builder(), full: detail === "full" };
  ground(d);
  for (let level = 0; level < 6; level++) gallery(d, level);
  railing(d, GALLERY + 0.3, TOP, 1.1, 54);
  // the topmost gallery is railed too
  if (d.full) railing(d, GALLERY - 0.25, TOP - STOREY, 1.1, 60);
  chamber(d);
  return d.out.done();
}

export const leaningTowerOfPisa: Landmark = {
  id: "leaning-tower-of-pisa",
  name: { en: "Leaning Tower of Pisa", ja: "ピサの斜塔" },
  place: { en: "Pisa, Italy", ja: "イタリア・ピサ" },
  year: 1372,
  height: HEIGHT,
  heightSource: { en: "English Wikipedia: 56.67 m on the high side, 55.86 m on the low side", ja: "ウィキペディア英語版：高い側56.67m、低い側55.86m" },
  at: { lon: 10.3964, lat: 43.7231 },
  turn: 90,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by PaestumPaestum (CC BY 4.0), Saffron Blaze (CC BY-SA 3.0) and José Luiz (CC BY-SA 3.0), Wikimedia Commons; lean and diameters from English Wikipedia",
      ja: "PaestumPaestum（CC BY 4.0）、Saffron Blaze（CC BY-SA 3.0）、José Luiz（CC BY-SA 3.0）の写真（ウィキメディア・コモンズ）をなぞって作成。傾きと直径はウィキペディア英語版によります",
    },
    basedOn: {
      en: "The tower as it has stood since it was steadied: tipped 3.97 degrees, with its ground arcade, six galleries and bell chamber",
      ja: "傾きを抑える工事の後の姿。3.97度傾き、1階の飾りアーチ、6層の回廊、鐘楼を備えています",
    },
  },
  tags: ["tower", "pisa", "italy"],
  status: "real",
  setting: { surroundings: "grass", light: "flood", lamp: "#fff0d2" },
  build,
};
