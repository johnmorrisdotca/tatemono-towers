// Central Park Tower: a blue glass shaft carried out to the east over the shops, with three bands of louvres and a pale screen above the roof.
// The setbacks, bands and curtain walls are traced from photographs, the foot from the street plan. Looking south from the park, west is on the right.
import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh } from "../mesh.ts";
import { type Far, striped } from "../parts/facade.ts";
import type { Point } from "../parts/plan.ts";
import type { Detail, Landmark } from "../types.ts";
import { cross, hash, scale, sub, unit, type Vec3 } from "../vec.ts";

const TOP = 472.4;
const ROOF = 455;
const NORTH: Vec3 = [0, 0, 1];
const UP: Vec3 = [0, 1, 0];

function edge(a: Point, b: Point) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const along: Vec3 = [(b[0] - a[0]) / length, 0, (b[1] - a[1]) / length];
  const normal = cross(along, UP);
  const at = (s: number, y: number): Vec3 => [a[0] + s * along[0], y, a[1] + s * along[2]];
  return { length, along, normal, at };
}

type Face = "blue" | "recess" | "west" | "east" | "wing" | "shop";

function wall(out: Builder, detail: Detail, face: Face, a: Point, b: Point, low: number, high: number): void {
  const { length, along, normal, at } = edge(a, b);
  const east = face === "east";
  const west = face === "west";
  const shop = face === "shop";
  const recess = face === "recess";
  const rows = Math.max(1, Math.round((high - low) / (shop ? 5.4 : 4.4)));
  if (detail === "light") {
    const far: Far = east ? { glass: "farSilver", line: "farSlateLine" }
      : shop ? { glass: "farCyan", line: "farCyanLine" }
      : recess ? { glass: "farPearl", line: "farPearlLine" }
      : { glass: "farAzure", line: "farAzureLine" };
    const vertical = east || shop;
    striped(out, [at(0, low), at(length, low), at(length, high), at(0, high)],
      { ...far, share: vertical ? 0.23 : west ? 0.06 : 0.11 }, vertical ? 0 : Math.ceil(rows / 2),
      vertical ? Math.max(1, Math.round(length / (shop ? 6 : 3.6))) : 0);
    if (west) {
      for (let s = length - 1.5; s > 0; s -= 3) {
        out.rib("stainless", at(s, low), at(s, high), 0.26, 0.4, normal);
      }
    }
    return;
  }

  const pitch = east ? 3 : shop ? 2 : 1.5;
  const bays = Math.max(1, Math.round(length / pitch));
  const height = (high - low) / rows;
  const seed = Math.round(1000 + low * 11 + a[0] * 7 + a[1]);
  // On the flanks count from the south, so the long fins line up past the cut-outs for the plant.
  const joint = (j: number): number => {
    if (j === 0 || j === bays) return length * j / bays;
    if (west) return length - (bays - j) * pitch;
    return east ? j * pitch : length * j / bays;
  };
  for (let r = 0; r < rows; r++) {
    const y = low + r * height;
    const open = hash(seed, r, 1) < 0.2 ? Math.floor(hash(seed, r, 2) * bays) : -1;
    for (let j = 0; j < bays; j++) {
      const s = joint(j);
      const w = joint(j + 1) - s;
      const shade = 1;
      const pane = (start: number, width: number, material: MaterialName): void =>
        out.pane(material, at(start, y), scale(along, width), [0, height, 0], shade);
      if (east) {
        pane(s, w * 0.58, "cladding");
        pane(s + w * 0.58, w * 0.12, "louvre");
        pane(s + w * 0.7, w * 0.3, "glassSlate");
      } else if (west) {
        pane(s, w, "glassAzure");
      } else {
        const tint = hash(seed + 19, j, r);
        const glass = shop ? "glassCyan" : recess ? "glassCyan" : tint < 0.02 ? "glassPearl" : "glassAzure";
        if (j === open && face === "blue") {
          pane(s, w - 0.58, glass);
          pane(s + w - 0.58, 0.58, "glassPearl");
          out.rib("aluminium", at(s + w - 0.58, y), at(s + w - 0.58, y + height), 0.065, 0.1, normal);
        } else pane(s, w, glass);
        if (shop) {
          out.rib("louvre", at(s, y), at(s, y + height), 0.075, 0.11, normal);
          out.rib("blackMetal", at(s, y + 0.28), at(s + w, y + 0.28), 0.065, 0.075, normal);
        }
      }
    }
    const h = west ? 0.08 : east ? 0.1 : shop ? 0.34 : recess ? 0.31 : 0.14;
    const frame = east || west ? "louvre" : recess ? "stainless" : "aluminium";
    out.rib(frame, at(0, y + h / 2), at(length, y + h / 2), h, west ? 0.05 : 0.16, normal);
  }
  for (let j = 0; j < bays; j++) {
    const s = joint(j);
    if (west) {
      out.rib(j % 3 ? "louvre" : "stainless", at(s, low), at(s, high), 0.09, 0.3, normal);
    } else if (east) {
      const fin = s + (joint(j + 1) - s) * 0.7;
      out.rib("stainless", at(fin, low), at(fin, high), 0.14, 0.32, normal);
    } else if (shop && j % 3 === 0) {
      out.rib("concrete", at(s, low), at(s, high), 0.72, 0.48, normal);
    } else if (recess) {
      out.rib("stainless", at(s, low), at(s, high), 0.18, 0.28, normal);
    } else if (!shop) {
      out.rib("aluminium", at(s, low), at(s, high), 0.085, 0.11, normal);
    }
  }
}

function shaft(out: Builder, detail: Detail, low: number, high: number): void {
  const upper = low >= 330;
  const left = low < 89 ? -16 : upper ? -19.5 : -24;
  const right = upper ? 9 : 14;
  const back = upper ? -11 : -13;
  const front = upper ? 14 : 16;
  const step = low >= 214;
  const end = step ? 6 : right;
  wall(out, detail, "blue", [left, front], [end, front], low, high);
  if (step) {
    if (!upper) wall(out, detail, "recess", [6, 16], [6, 14], low, high);
    wall(out, detail, "recess", [6, 14], [right, 14], low, high);
  }
  if (step) out.rib("stainless", [6, low, front], [6, high, front], 0.48, 0.46, NORTH);
  wall(out, detail, "west", [right, step ? 14 : 16], [right, low < 120 ? 12 : back], low, high);
  wall(out, detail, "blue", [right, back], [left, back], low, high);
  wall(out, detail, "east", [left, back], [left, front], low, high);
}

function slots(out: Builder, detail: Detail, a: Point, b: Point, low: number, high: number, rows: number): void {
  const { length, at, normal } = edge(a, b);
  const count = Math.max(1, Math.round(length / 1.5));
  if (detail === "light") {
    striped(out, [at(0, low), at(length, low), at(length, high), at(0, high)],
      { glass: "blackMetal", line: "louvre", share: 0.33 }, 0, Math.ceil(count / 2));
    return;
  }
  out.quad("louvre", at(0, low), at(length, low), at(length, high), at(0, high));
  const height = (high - low) / rows;
  for (let r = 0; r < rows; r++) {
    const y = low + r * height;
    for (let j = 0; j < count; j++) {
      const s = (j + 0.5) * length / count;
      out.rib("cladding", at(s, y + 0.28), at(s, y + height - 0.3), 0.32, 0.22, normal);
      out.rib("aluminium", at(s - 0.12, y + 0.28), at(s - 0.12, y + height - 0.3), 0.08, 0.27, normal);
    }
    for (let k = 1; k < height / 0.42; k++) {
      const level = y + k * 0.42;
      out.rib("louvre", at(0, level), at(length, level), 0.09, 0.12, normal);
    }
    out.rib("steel", at(0, y + 0.1), at(length, y + 0.1), 0.2, 0.32, normal);
  }
}

function plant(out: Builder, detail: Detail, low: number, high: number, rows: number): void {
  const step = low >= 214;
  const side = step ? 11 : 13;
  const path: Point[] = [[-24, 13], [-23.4, 13], [-23.4, 15.4]];
  if (step) path.push([5.4, 15.4], [5.4, 13.4]);
  path.push([13.4, side + 2.4], [13.4, side], [14, side]);
  const ledge = (y0: number, y1: number, projection: number, inset: boolean, soffit = false): void => {
    const x = 6 + projection;
    const z = 14 + projection;
    const slab = (left: number, right: number, back: number, front: number, skip: string): void => {
      out.box("aluminium", [left, y0, back], [right, y1, front], 1, soffit ? `${skip} -y` : skip);
      if (soffit) out.quad("blackMetal", [left, y0, back], [right, y0, back], [right, y0, front], [left, y0, front]);
    };
    slab(-24 - projection, inset ? x : 14 + projection, 13, z + 2, inset ? "+x" : "");
    if (!inset) return;
    slab(x, 14 + projection, side, z, "-x");
    out.quad("aluminium", [x, y0, z + 2], [x, y0, z], [x, y1, z], [x, y1, z + 2]);
    if (side < 13) out.quad("aluminium", [x, y0, side], [x, y0, 13], [x, y1, 13], [x, y1, side]);
  };
  // The second shelf carries the terrace where the west end of the north wall steps back.
  const head = high;
  ledge(low, low + 0.48, 0.48, step);
  ledge(head - 1, head - 0.32, 0.06, step);
  ledge(head - 0.32, head, 1.2, step, true);
  if (high === 214) ledge(214, 214.6, 0.45, true);
  for (let i = 1; i < path.length; i++) slots(out, detail, path[i - 1]!, path[i]!, low + 0.48, head - 1, rows);
  wall(out, detail, "east", [-24, -13], [-24, 13], low, high);
  for (const [y0, y1, out1] of [[low, low + 0.48, 0.48], [head - 0.32, head, 1.2]] as const) {
    out.box("aluminium", [-24, y0, -13 - out1], [14, y1, -13], 1, "+z -y");
    out.quad("blackMetal", [-24, y0, -13 - out1], [14, y0, -13 - out1], [14, y0, -13], [-24, y0, -13]);
  }
  slots(out, detail, [14, -13.1], [-24, -13.1], low + 0.48, head - 0.32, rows);
  if (low < 120) wall(out, detail, "west", [14, side], [14, 12], low, 120);
  wall(out, detail, "west", [14, side], [14, -13], Math.max(120, low), high);
}

function wing(out: Builder, detail: Detail): void {
  const plan: Point[] = [[14, 12], [30, 12], [30, -16], [14, -16], [14, -13]];
  for (let i = 1; i < plan.length; i++) {
    const a = plan[i - 1]!;
    const b = plan[i]!;
    wall(out, detail, "wing", a, b, 38, 112);
    const { at, length, normal } = edge(a, b);
    out.quad("blackMetal", at(0, 112), at(length, 112), at(length, 119.5), at(0, 119.5));
    if (detail === "full") {
      for (let y = 112.2; y < 119.5; y += 0.36) out.rib("louvre", at(0, y), at(length, y), 0.12, 0.18, normal);
    }
  }
  out.box("roof", [14, 119.5, -16], [30, 120, 12], 1, "-y");
}

function entrance(out: Builder): void {
  for (let i = 0; i < 8; i++) {
    const x = 20 - 1.5 * i;
    out.pane("glassSlate", [x, 0, -30], [-1.5, 0, 0], [0, 3.4, 0]);
    out.pane("glassCyan", [x, 3.4, -30], [-1.5, 0, 0], [0, 2, 0]);
    out.rib("stainless", [x, 0, -30], [x, 5.4, -30], 0.13, 0.18, [0, 0, -1]);
    const pull = x - (i % 2 ? 0.2 : 1.3);
    out.box("steel", [pull - 0.035, 0.85, -30.22], [pull + 0.035, 2.2, -30]);
  }
  out.box("stainless", [8, 3.3, -30.2], [20, 3.5, -30]);
  out.quad("cladding", [8, 0, -30], [8, 0, -32], [8, 5.4, -32], [8, 5.4, -30]);
  out.quad("cladding", [20, 0, -32], [20, 0, -30], [20, 5.4, -30], [20, 5.4, -32]);
}

function shops(out: Builder, detail: Detail): void {
  wall(out, detail, "shop", [-16, 28], [44, 28], 0, 38);
  wall(out, detail, "shop", [-16, -32], [-16, 28], 0, 38);
  const centre: Vec3 = [14, 38, -2];
  out.tri("roof", centre, [-16, 38, 28], [44, 38, 28]);
  out.tri("roof", centre, [-16, 38, -32], [-16, 38, 28]);
  const full = detail === "full";
  const steps = full ? 12 : 4;
  for (const south of [false, true]) {
    const wave = (i: number, y: number): Vec3 => {
      const s = 6 * i / steps;
      const inset = 0.6 * (1 - Math.cos(2 * Math.PI * i / steps));
      return south ? [44 - s, y, -32 + inset] : [44 - inset, y, 28 - s];
    };
    for (let i = 0; i < 10 * steps; i++) {
      const a = wave(i, 0);
      const b = wave(i + 1, 0);
      const span = sub(b, a);
      const normal = unit(cross(span, UP));
      const door = full && south && i >= 4 * steps && i < 6 * steps;
      out.tri("roof", centre, wave(i, 38), wave(i + 1, 38));
      if (!full) {
        out.quad("farCyan", a, b, wave(i + 1, 38), wave(i, 38), i % 4 < 2 ? 1 : 0.82);
        continue;
      }
      if (door) {
        out.quad("aluminium", wave(i + 1, 5.4), wave(i, 5.4), [a[0], 5.4, -30], [b[0], 5.4, -30]);
      }
      for (let r = door ? 1 : 0; r < 7; r++) {
        const y = 5.4 * r;
        out.pane("glassCyan", wave(i, y), span, [0, r === 6 ? 38 - y : 5.4, 0], 0.92 + 0.08 * hash(31, Math.floor(i / 3), r));
        out.rib("steel", wave(i, y + 0.12), wave(i + 1, y + 0.12), 0.24, 0.11, normal);
      }
      if (i % 3 === 0) out.rib("stainless", wave(i, door ? 5.4 : 0), wave(i, 38), 0.09, 0.14, normal);
    }
  }
  if (full) entrance(out);
}

function crown(out: Builder, detail: Detail): void {
  wall(out, detail, "west", [9, 14], [9, -11], 427, TOP);
  wall(out, detail, "east", [-19.5, -11], [-19.5, 14], 427, TOP);
  wall(out, detail, "blue", [9, -11], [-19.5, -11], 427, TOP);
  // The screen has an inside face and a thin coping. The deck stays down inside it.
  const rim: Point[] = [[-19.5, 14], [9, 14], [9, -11], [-19.5, -11]];
  const inside: Point[] = [[-19.2, 13.2], [8.7, 13.2], [8.7, -10.7], [-19.2, -10.7]];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    const [x, z] = inside[i]!;
    const [u, v] = inside[j]!;
    out.quad("cladding", [u, ROOF, v], [x, ROOF, z], [x, TOP, z], [u, TOP, v], 0.65);
    out.quad("steel", [rim[i]![0], TOP, rim[i]![1]], [rim[j]![0], TOP, rim[j]![1]], [u, TOP, v], [x, TOP, z]);
  }
  out.quad("roof", [-19.2, ROOF, 13.2], [8.7, ROOF, 13.2], [8.7, ROOF, -10.7], [-19.2, ROOF, -10.7]);
  const full = detail === "full";
  const levels = full ? [427, 431.8, 436, 440, 444, 448, 452, ROOF, 460, 464, 468, TOP] : [427, 460, 464, TOP];
  const bays = full ? 17 : 5;
  const joints = Array.from({ length: bays + 1 }, (_, i) => -19.5 + 25.5 * i / bays);
  joints.push(7.5, 9);
  for (let j = 0; j < joints.length - 1; j++) {
    const x = joints[j]!;
    const width = joints[j + 1]! - x;
    for (let r = 1; r < levels.length; r++) {
      const y = levels[r - 1]!;
      const h = levels[r]! - y;
      if (x === 5.5 && y === 460) continue;
      if (full) out.pane("farCyan", [x, y, 14], [width, 0, 0], [0, h, 0], j % 2 ? 1.08 : 1.14);
      else out.sheet("farCyan", [x, y, 14], [width, 0, 0], [0, h, 0], j % 2 ? 1.08 : 1.14);
      if (full && width > 1) out.quad("farAzure", [x + 0.4, y + 0.7, 14.02], [x + 1.05, y + 0.7, 14.02], [x + 1.05, y + h - 0.6, 14.02], [x + 0.4, y + h - 0.6, 14.02], 1.2);
      if (full) out.rib("white", [x, y + 0.075, 14], [x + width, y + 0.075, 14], 0.15, 0.12, NORTH);
    }
    if (full || x === 5.5) out.rib("white", [x, 427, 14], [x, TOP, 14], x === 5.5 ? 0.36 : 0.14, 0.24, NORTH);
  }
  out.rib("stainless", [8.75, 427, 14], [8.75, TOP, 14], 0.5, 0.31, NORTH);
  out.rib("white", [-19.5, TOP - 0.3, 14], [9, TOP - 0.3, 14], 0.6, 0.26, NORTH);
  out.quad("anodized", [5.5, 460, 13.3], [7.5, 460, 13.3], [7.5, 464, 13.3], [5.5, 464, 13.3]);
  out.quad("blackMetal", [5.5, 460, 14.03], [7.5, 460, 14.03], [7.5, 464, 14.03], [5.5, 464, 14.03]);
  out.quad("louvre", [5.5, 460, 14], [5.5, 460, 13.3], [5.5, 464, 13.3], [5.5, 464, 14]);
  out.quad("louvre", [7.5, 460, 13.3], [7.5, 460, 14], [7.5, 464, 14], [7.5, 464, 13.3]);
  out.quad("steel", [5.5, 460, 14], [7.5, 460, 14], [7.5, 460, 13.3], [5.5, 460, 13.3]);
  out.quad("louvre", [5.5, 464, 13.3], [7.5, 464, 13.3], [7.5, 464, 14], [5.5, 464, 14]);
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  shops(out, detail);
  wing(out, detail);
  shaft(out, detail, 38, 89);
  out.quad("cladding", [-24, 89, -13], [-16, 89, -13], [-16, 89, 16], [-24, 89, 16]);
  shaft(out, detail, 89, 114);
  plant(out, detail, 114, 122, 2);
  shaft(out, detail, 122, 205);
  plant(out, detail, 205, 214, 2);
  shaft(out, detail, 214, 306);
  plant(out, detail, 306, 315, 2);
  shaft(out, detail, 315, 330);
  out.quad("roof", [-24, 330, 16], [6, 330, 16], [6, 330, 14], [-24, 330, 14]);
  out.quad("roof", [-24, 330, 14], [14, 330, 14], [14, 330, -13], [-24, 330, -13]);
  shaft(out, detail, 330, 427);
  // The stainless corner wraps onto the west face and follows both setbacks.
  out.box("stainless", [13, 38, 15], [14.24, 214, 16.24]);
  out.box("stainless", [13, 214, 13], [14.24, 330, 14.24]);
  out.box("stainless", [8, 330, 13], [9.24, 427, 14.24]);
  crown(out, detail);
  return out.done();
}

export const centralParkTower: Landmark = {
  id: "central-park-tower",
  name: { en: "Central Park Tower", ja: "セントラルパークタワー" },
  place: { en: "New York, United States", ja: "アメリカ・ニューヨーク" },
  year: 2020,
  height: 472.4,
  heights: { architectural: 472.4, floor: 431.8 },
  heightSource: { en: "CTBUH, the council that keeps tall-building records: architectural height 472.4 m, highest floor 431.8 m", ja: "高層ビル・都市居住協議会（CTBUH）：建築上の高さ472.4m、最上階431.8m" },
  at: { lon: -73.9809, lat: 40.7664 },
  turn: 29,
  shape: {
    licence: { en: "Made for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: { en: "Traced from photographs by Dr. Bernd Gross (CC BY-SA 4.0) and Kidfly182 (CC BY 4.0), Wikimedia Commons; the foot's plan from OpenStreetMap contributors; no image is included", ja: "Dr. Bernd Gross（CC BY-SA 4.0）とKidfly182（CC BY 4.0）の写真（ウィキメディア・コモンズ）と、OpenStreetMapの協力者による足元の平面形をなぞって作成。画像は含まれません" },
    basedOn: { en: "The steps, the cantilever, the louvred bands, the faces and the crown from photographs, scaled to the published height; the south and east faces are partly our reading", ja: "段々の形、張り出し、ルーバーの帯、壁面、頂部は写真から取り、公表されている高さに合わせています。南面と東面は一部が推定です" },
  },
  tags: ["skyscraper", "glass", "new-york"],
  status: "real",
  setting: { surroundings: "city", light: "offices", lamp: "#dfe8ff" },
  build,
};
