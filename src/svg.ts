// The same triangles as the mesh, drawn flat from any side as SVG: an orthographic drawing to scale, the far faces first. Pure.
import { type MaterialName, MATERIALS } from "./materials.ts";
import { flatten, type Mesh } from "./mesh.ts";
import { cross, dot, unit, type Vec3 } from "./vec.ts";

/**
 * One of the five sides a drawing can be seen from.
 *
 * @example
 * ```ts
 * import { svgOf, type ViewName } from "@johnmorrisdotca/tatemono-towers";
 *
 * const view: ViewName = "back";
 * console.log(svgOf("ten-storey-building", { unit: 4, view }).width);
 * ```
 */
export type ViewName = "front" | "three-quarter" | "left" | "right" | "back";

/**
 * A direction to look from: `az` degrees round the upright axis from the front (positive is from our right), `el` degrees above the level.
 *
 * @example
 * ```ts
 * import { type Angle, svgOf } from "@johnmorrisdotca/tatemono-towers";
 *
 * const view: Angle = { az: 20, el: 10 };
 * console.log(svgOf("ten-storey-building", { unit: 4, view }).height);
 * ```
 */
export interface Angle {
  az: number;
  el?: number;
}

/**
 * The five named sides and the direction each looks from.
 *
 * @example
 * ```ts
 * import { VIEWS } from "@johnmorrisdotca/tatemono-towers";
 *
 * console.log(VIEWS["three-quarter"].az);
 * ```
 */
export const VIEWS: Record<ViewName, Angle> = { front: { az: 0 }, "three-quarter": { az: 35 }, right: { az: 90 }, back: { az: 180 }, left: { az: -90 } };

/**
 * A drawing and its size on the page.
 *
 * @example
 * ```ts
 * import { type Drawing, svgOf } from "@johnmorrisdotca/tatemono-towers";
 *
 * const picture: Drawing = svgOf("statue-of-liberty", { unit: 2 });
 * console.log(picture.width, picture.height, picture.svg.length);
 * ```
 */
export interface Drawing {
  /** A `<g>` of filled paths, or a whole `<svg>` from `svgOf`. */
  svg: string;
  /** The size of what is drawn, in pixels. */
  width: number;
  height: number;
  /** Where the drawing reaches to the left and right of the point it was placed on. */
  left: number;
  right: number;
}

/**
 * Where to stand a drawing, how large, and from which side.
 *
 * @example
 * ```ts
 * import { drawMesh, meshOf, type Placing } from "@johnmorrisdotca/tatemono-towers";
 *
 * const placing: Placing = { x: 100, y: 200, unit: 2 };
 * console.log(drawMesh(meshOf("ten-storey-building", "light"), placing).left);
 * ```
 */
export interface Placing {
  /** Where the middle of the thing's plan stands, in pixels. */
  x: number;
  /** The pixel row of the ground. */
  y: number;
  /** Pixels for a metre. */
  unit: number;
  view?: ViewName | Angle;
}

/** Faces are sorted by their middles, which misleads for a wide one: none is drawn longer than this many metres on a side. */
const PIECE = 1.2;
/** Nor shorter than this many pixels as drawn. */
const SHOWN = 8;
/** Struts of one colour, and the stones of one outward slope, which never hide one another: they are cut into far longer lengths and the drawing stays small. */
const STRUTS: ReadonlySet<MaterialName> = new Set(["ironLow", "iron", "ironHigh", "rail", "towerOrange", "towerWhite", "bridgeOrange", "pyramidSlope", "pyramidSlopeDark", "machuPicchuForest", "machuPicchuCanopy", "tatlinsTowerOxide", "tatlinsTowerIron", "tatlinsTowerPlate", "emeraldCityAshlar", "emeraldCityBrick", "emeraldCityJade", "emeraldCitySandstone", "cathedralOfBrasiliaWater", "cathedralOfBrasiliaConcrete", "cathedralOfBrasiliaGlass", "cathedralOfBrasiliaPaving", "greatMosqueOfMeccaMarble", "greatMosqueOfMeccaTile", "greatMosqueOfMeccaIvory", "greatMosqueOfMeccaStone", "greatMosqueOfMeccaGranite", "greatMosqueOfMeccaArcade", "hooverDamFace", "hooverDamCrest", "hooverDamPier", "hooverDamStone", "hooverDamRoof", "hooverDamRoad", "hooverDamRock", "hooverDamBasalt", "hooverDamLedge", "hooverDamLake", "hooverDamRiver", "hooverDamLime", "kurobeDamFace", "kurobeDamCrest", "kurobeDamPier", "kurobeDamRepair", "kurobeDamRock", "kurobeDamPine", "kurobeDamForest", "kurobeDamLake", "kurobeDamRiver", "kurobeDamJet", "kurobeDamMist", "contraDamFace", "contraDamCrest", "contraDamPier", "contraDamChute", "contraDamRoad", "contraDamRock", "contraDamGneiss", "contraDamBrush", "contraDamWood", "contraDamLake", "contraDamRiver", "contraDamLeaves", "contraDamShade", "karibaDamFace", "karibaDamCrest", "karibaDamPier", "karibaDamLime", "karibaDamRoad", "karibaDamIron", "karibaDamCrane", "karibaDamCabin", "karibaDamRock", "karibaDamShelf", "karibaDamBasalt", "karibaDamScrub", "karibaDamWood", "karibaDamLeaves", "karibaDamLake", "karibaDamRiver", "karibaDamSurge", "karibaDamJet", "karibaDamFoam", "danielJohnsonDamFace", "danielJohnsonDamPier", "danielJohnsonDamCrest", "danielJohnsonDamSeal", "danielJohnsonDamRoad", "danielJohnsonDamRock", "danielJohnsonDamLedge", "danielJohnsonDamMoss", "danielJohnsonDamFir", "danielJohnsonDamLake", "danielJohnsonDamRiver", "danielJohnsonDamRipple", "itaipuDamFace", "itaipuDamPier", "itaipuDamCrest", "itaipuDamStain", "itaipuDamHall", "itaipuDamRoof", "itaipuDamRoad", "itaipuDamPipe", "itaipuDamCrane", "itaipuDamGate", "itaipuDamRock", "itaipuDamLedge", "itaipuDamGrass", "itaipuDamBrush", "itaipuDamLake", "itaipuDamRiver", "itaipuDamWake", "itaipuDamFoam", "itaipuDamBasalt", "itaipuDamReeds", "itaipuDamOxide", "itaipuDamSilt", "threeGorgesDamFace", "threeGorgesDamPier", "threeGorgesDamCrest", "threeGorgesDamBack", "threeGorgesDamGate", "threeGorgesDamRoad", "threeGorgesDamCrane", "threeGorgesDamHoist", "threeGorgesDamHall", "threeGorgesDamRoof", "threeGorgesDamRock", "threeGorgesDamLedge", "threeGorgesDamBrush", "threeGorgesDamLake", "threeGorgesDamRiver", "threeGorgesDamWake", "threeGorgesDamJet", "threeGorgesDamFoam", "threeGorgesDamBlue", "grandCouleeDamFace", "grandCouleeDamCrest", "grandCouleeDamPier", "grandCouleeDamArch", "grandCouleeDamGate", "grandCouleeDamRoad", "grandCouleeDamCrane", "grandCouleeDamHall", "grandCouleeDamRoof", "grandCouleeDamRock", "grandCouleeDamLedge", "grandCouleeDamGrass", "grandCouleeDamLake", "grandCouleeDamRiver", "grandCouleeDamWater", "grandCouleeDamWake", "grandCouleeDamFoam", "grandCouleeDamGravel", "jinpingIDamFace", "jinpingIDamBack", "jinpingIDamCrest", "jinpingIDamPier", "jinpingIDamGate", "jinpingIDamCrane", "jinpingIDamHoist", "jinpingIDamRoad", "jinpingIDamRock", "jinpingIDamScrub", "jinpingIDamLake", "jinpingIDamRiver", "jinpingIDamWake", "jinpingIDamJet", "jinpingIDamFoam", "aswanHighDamFace", "aswanHighDamRiprap", "aswanHighDamCrest", "aswanHighDamRoad", "aswanHighDamKerb", "aswanHighDamPier", "aswanHighDamGate", "aswanHighDamCrane", "aswanHighDamRock", "aswanHighDamCleft", "aswanHighDamLedge", "aswanHighDamLake", "aswanHighDamRiver", "aswanHighDamGranite", "aswanHighDamGarden", "aswanHighDamReeds", "aswanHighDamSand", "aswanHighDamCurrent", "pntBrick", "pntClay", "pntMortar", "pntArch", "pntStone", "pntMarble", "pntGrey", "pntRose", "pntShadow", "pntLead", "pntSeam", "pntBronze", "pntGilt", "pntPlaster", "pntPorphyry", "pntGreen", "pntTufa", "pntLime", "pntVein", "pntPavonazzetto", "pntCoffer", "pntBlue", "hshGlaze", "hshSun", "hshClay", "hshSoffit", "hshRed", "hshWood", "hshScreen", "hshDark", "hshBlue", "hshJade", "hshAqua", "hshGold", "hshMarble", "hshStone", "hshJoint", "hshPaving", "hshBronze", "hshCobalt", "hshAzure", "hshGilt", "hshOchre", "akwSandstone", "akwCarving", "akwAshlar", "akwRoof", "akwPatina", "akwLichen", "akwRecess", "akwPaving", "akwCourt", "akwOxide", "powStone", "powEdge", "powCarving", "powPlinth", "powReveal", "powGlass", "powLead", "powRoof", "powSeam", "powCanvas", "powGilt", "powOpal", "powBlue", "powRed", "white", "pyramid", "luxorLasVegasGlass", "luxorLasVegasJoint", "luxorLasVegasVent", "luxorLasVegasCap", "luxorLasVegasLamp", "luxorLasVegasMirror", "luxorLasVegasStone", "luxorLasVegasLimestone", "luxorLasVegasOchre", "luxorLasVegasGold", "luxorLasVegasBlue", "luxorLasVegasKohl", "steel", "akashiKaikyoBridgeSteel", "akashiKaikyoBridgeTruss", "akashiKaikyoBridgeCable", "akashiKaikyoBridgeWire", "akashiKaikyoBridgeJoint", "akashiKaikyoBridgePier", "akashiKaikyoBridgeConcrete", "akashiKaikyoBridgeRoad", "akashiKaikyoBridgeLine", "akashiKaikyoBridgeLamp", "akashiKaikyoBridgeBeacon", "greatWallAtMutianyuGranite", "greatWallAtMutianyuMortar", "greatWallAtMutianyuBrick", "greatWallAtMutianyuLime", "greatWallAtMutianyuCoping", "greatWallAtMutianyuPaving", "greatWallAtMutianyuTile", "greatWallAtMutianyuVault", "greatWallAtMutianyuPine", "greatWallAtMutianyuOak", "greatWallAtMutianyuScrub", "greatWallAtMutianyuEarth", "neuschwansteinLimestone", "neuschwansteinCarving", "neuschwansteinSandstone", "neuschwansteinJoint", "neuschwansteinBasalt", "neuschwansteinPaving", "neuschwansteinBrick", "neuschwansteinSlate", "neuschwansteinLead", "neuschwansteinIron", "neuschwansteinGlass", "neuschwansteinOak", "neuschwansteinGold", "neuschwansteinTurf", "blueMosqueStone", "blueMosqueMarble", "blueMosqueAshlar", "blueMosqueGranite", "blueMosquePorphyry", "blueMosqueLead", "blueMosqueSeam", "blueMosqueGold", "blueMosqueGrille", "blueMosqueShadow", "blueMosquePaving", "grandPalaceBangkokGold", "grandPalaceBangkokLeaf", "grandPalaceBangkokBronze", "grandPalaceBangkokMirror", "grandPalaceBangkokCobalt", "grandPalaceBangkokTile", "grandPalaceBangkokGlaze", "grandPalaceBangkokPorcelain", "grandPalaceBangkokIvory", "grandPalaceBangkokLacquer", "grandPalaceBangkokDoor", "grandPalaceBangkokMarble", "grandPalaceBangkokGranite", "grandPalaceBangkokJade", "grandPalaceBangkokOchre", "buckinghamPalacePortland", "buckinghamPalaceDressings", "buckinghamPalaceRustication", "buckinghamPalaceUndercut", "buckinghamPalaceSlate", "buckinghamPalaceLead", "buckinghamPalaceSash", "buckinghamPalaceGlass", "buckinghamPalaceIron", "buckinghamPalaceGilt", "buckinghamPalaceLantern", "buckinghamPalaceGravel", "buckinghamPalaceMarble", "buckinghamPalaceBronze", "buckinghamPalacePool", "sydneyTowerGold", "sydneyTowerTrim", "sydneyTowerReveal", "sydneyTowerGlass", "sydneyTowerReflection", "sydneyTowerWalk", "sydneyTowerBronze", "sydneyTowerIron", "sydneyTowerCable", "sydneyTowerSteel", "sydneyTowerWhite", "sydneyTowerBeacon", "sydneyTowerFacade", "sydneyTowerRoof"]);

const SUN: Vec3 = unit([-0.55, 0.62, 0.56]);
const channels = (hex: string): [number, number, number] => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];

interface Face {
  depth: number;
  fill: string;
  /** A wall or a skin, not a strut: its hairline is wider. */
  solid: boolean;
  /** The corners on the page, in tenths of a pixel: x, y, x, y and so on. */
  at: number[];
}

/** A corner on the page, its depth, and where it is in the model. */
type Corner = [number, number, number, number, number, number];

const long = (p: Corner, q: Corner): number => (p[3] - q[3]) ** 2 + (p[4] - q[4]) ** 2 + (p[5] - q[5]) ** 2;
const half = (p: Corner, q: Corner): Corner => p.map((v, i) => (v + q[i]!) / 2) as Corner;

/** A face of three or four corners, halved across its longest sides until none is longer than the limit. */
function cut(faces: Face[], fill: string, solid: boolean, corners: Corner[], limit: number, turns = 0): void {
  const sides = corners.map((p, i) => long(p, corners[(i + 1) % corners.length]!));
  const longest = Math.max(...sides);
  if (longest > limit * limit && turns < 12) {
    const i = sides.indexOf(longest);
    const [p, q, r, s] = [0, 1, 2, 3].map((k) => corners[(i + k) % corners.length]!) as [Corner, Corner, Corner, Corner];
    const mid = half(p, q);
    const other = half(r, s);
    for (const part of corners.length === 3
      ? [
          [p, mid, r],
          [mid, q, r],
        ]
      : [
          [p, mid, other, s],
          [mid, q, r, other],
        ])
      cut(faces, fill, solid, part, limit, turns + 1);
    return;
  }
  faces.push({ depth: corners.reduce((sum, c) => sum + c[2], 0) / corners.length, fill, solid, at: corners.flatMap((c) => [Math.round(c[0] * 10), Math.round(c[1] * 10)]) });
}

/** Numbers as a path reads them: a minus sign parts two of them by itself. */
const written = (numbers: number[]): string => numbers.map((v, i) => (i && v >= 0 ? ` ${v}` : String(v))).join("");

/** The side of a square of the page, in tenths of a pixel, in which the order of painting is followed. */
const CELL = 40;

interface Run {
  fill: string;
  solid: boolean;
  d: string;
  /** Where the last face of the path started. */
  from: [number, number];
}

/**
 * The faces, far to near, as paths. A face joins the last path of its own colour unless something painted since lies where it would go, so the picture is the
 * same as one path a face in that order. A face lying exactly under a nearer one is left out.
 */
function paint(faces: Face[]): string {
  const seen = new Set<string>();
  const shown: Face[] = [];
  for (let i = faces.length - 1; i >= 0; i--) {
    const { at } = faces[i]!;
    const key = Array.from({ length: at.length / 2 }, (_, k) => `${at[k * 2]},${at[k * 2 + 1]}`)
      .sort()
      .join(" ");
    if (seen.has(key)) continue;
    seen.add(key);
    shown.push(faces[i]!);
  }
  const runs: Run[] = [];
  const latest = new Map<string, number>();
  const painted = new Map<string, number>();
  for (let i = shown.length - 1; i >= 0; i--) {
    const { fill, solid, at } = shown[i]!;
    const xs = at.filter((_, k) => k % 2 === 0);
    const ys = at.filter((_, k) => k % 2 === 1);
    const cells: string[] = [];
    // three tenths more all round for the hairline
    for (let x = Math.floor((Math.min(...xs) - 3) / CELL); x <= Math.floor((Math.max(...xs) + 3) / CELL); x++)
      for (let y = Math.floor((Math.min(...ys) - 3) / CELL); y <= Math.floor((Math.max(...ys) + 3) / CELL); y++) cells.push(`${x},${y}`);
    const kind = `${fill}${solid ? "+" : ""}`;
    let k = latest.get(kind) ?? -1;
    if (k < 0 || cells.some((cell) => (painted.get(cell) ?? -1) > k)) {
      k = runs.push({ fill, solid, d: "", from: [0, 0] }) - 1;
      latest.set(kind, k);
    }
    for (const cell of cells) painted.set(cell, Math.max(k, painted.get(cell) ?? -1));
    const run = runs[k]!;
    const [x, y] = [at[0]!, at[1]!];
    const steps = at.slice(2).map((v, j) => v - at[j]!);
    run.d += `${run.d ? "m" : "M"}${written([x - run.from[0], y - run.from[1]])}l${written(steps)}z`;
    run.from = [x, y];
  }
  // a hairline of its own colour closes the seams between neighbouring faces; each path names its colour once, and the group paints with it,
  // at the width most of its paths share
  const wide = runs.filter((run) => run.solid).length * 2 > runs.length;
  const width = (solid: boolean): string => (solid ? "5" : "2.5");
  return `<g transform="scale(.1)" fill="currentColor" stroke="currentColor" stroke-width="${width(wide)}" stroke-linejoin="round">${runs.map(({ fill, solid, d }) => `<path color="${fill}"${solid === wide ? "" : ` stroke-width="${width(solid)}"`} d="${d}"/>`).join("")}</g>`;
}

/** What lies flat on a face, lettering, glazing and doors, would sink into it when sorted by middles: it is sorted as if this many metres nearer. */
const INLAID: Partial<Record<MaterialName, number>> = { clockBlue: 0.6, opal: 0.3, letter: 0.5, glass: 0.55, glassLit: 0.55, frame: 0.6, door: 0.55, opening: 0.4, tile: 0.35 };

/**
 * A mesh drawn flat at a place and a scale, the far faces first.
 *
 * @param mesh - The mesh to draw.
 * @param placing - Where the middle of its plan and its ground go, the pixels for a metre, and the side seen.
 * @returns A `<g>` of filled paths and how far it reaches.
 * @example
 * ```ts
 * import { drawMesh, meshOf } from "@johnmorrisdotca/tatemono-towers";
 *
 * const { svg } = drawMesh(meshOf("ten-storey-building", "light"), { x: 100, y: 200, unit: 4 });
 * console.log(svg.slice(0, 2));
 * ```
 */
export function drawMesh(mesh: Mesh, placing: Placing): Drawing {
  const view = typeof placing.view === "object" ? placing.view : VIEWS[placing.view ?? "front"];
  const az = (view.az * Math.PI) / 180;
  const el = ((view.el ?? 0) * Math.PI) / 180;
  const toward: Vec3 = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
  const right: Vec3 = [Math.cos(az), 0, -Math.sin(az)];
  const up = cross(toward, right);
  // the sun stays over the viewer's left shoulder
  const sun: Vec3 = [SUN[0] * right[0] + SUN[2] * Math.sin(az), SUN[1], SUN[0] * right[2] + SUN[2] * Math.cos(az)];
  const faces: Face[] = [];
  // drawn small, a slip in the order is too small to see, and every cut costs bytes
  const piece = Math.max(PIECE, SHOWN / placing.unit);
  // and two shades a step apart would not be told apart
  const step = placing.unit < 2 ? 10 : 5;
  let [minX, maxX, minY, maxY] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const group of flatten(mesh).groups) {
    const base = channels(MATERIALS[group.material].color);
    const count = group.positions.length / 3;
    const screen = new Float64Array(count * 2);
    const depth = new Float64Array(count);
    for (let i = 0; i < count; i++) {
      const p: Vec3 = [group.positions[i * 3]!, group.positions[i * 3 + 1]!, group.positions[i * 3 + 2]!];
      const x = placing.x + dot(p, right) * placing.unit;
      const y = placing.y - dot(p, up) * placing.unit;
      screen[i * 2] = x;
      screen[i * 2 + 1] = y;
      depth[i] = dot(p, toward) + (INLAID[group.material] ?? 0);
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    // facing away on the page: wound the wrong way
    const facing = (a: number, b: number, c: number): boolean =>
      (screen[b * 2]! - screen[a * 2]!) * (screen[c * 2 + 1]! - screen[a * 2 + 1]!) - (screen[c * 2]! - screen[a * 2]!) * (screen[b * 2 + 1]! - screen[a * 2 + 1]!) < -0.004;
    const fillOf = (a: number, b: number, c: number): string => {
      const normal = unit([0, 1, 2].map((k) => group.normals[a * 3 + k]! + group.normals[b * 3 + k]! + group.normals[c * 3 + k]!) as Vec3);
      const lit = (0.55 + 0.62 * Math.max(0, dot(normal, sun)) + 0.07 * normal[1]) * ((group.shades[a]! + group.shades[b]! + group.shades[c]!) / 3);
      // the light is rounded, not each channel: rounding the channels apart turns one stone or glass green on one face and grey on the next
      const level = (Math.round((lit * 128) / step) * step) / 128;
      return `#${base.map((v) => Math.min(255, Math.round(v * level)).toString(16).padStart(2, "0")).join("")}`;
    };
    const corner = (i: number): Corner => [screen[i * 2]!, screen[i * 2 + 1]!, depth[i]!, group.positions[i * 3]!, group.positions[i * 3 + 1]!, group.positions[i * 3 + 2]!];
    const limit = STRUTS.has(group.material) ? piece * 10 : piece;
    for (let t = 0; t < group.indices.length; t += 3) {
      const [a, b, c] = [group.indices[t]!, group.indices[t + 1]!, group.indices[t + 2]!];
      if (!facing(a, b, c)) continue;
      const fill = fillOf(a, b, c);
      const corners = [corner(a), corner(b), corner(c)];
      // the other half of a four-cornered face of one colour goes with it
      const d = group.indices[t + 5];
      if (d !== undefined && group.indices[t + 3] === a && group.indices[t + 4] === c && facing(a, c, d) && fillOf(a, c, d) === fill) {
        corners.push(corner(d));
        t += 3;
      }
      cut(faces, fill, !STRUTS.has(group.material), corners, limit);
    }
  }
  faces.sort((a, b) => a.depth - b.depth);
  const empty = !faces.length;
  return {
    svg: paint(faces),
    width: empty ? 0 : maxX - minX,
    height: empty ? 0 : maxY - minY,
    left: empty ? 0 : placing.x - minX,
    right: empty ? 0 : maxX - placing.x,
  };
}
