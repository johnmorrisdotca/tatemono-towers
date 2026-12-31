import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

const height = 21.6;
const half = 17;
const sill = 0.16;
const pitch = half / 18;
const lintel = sill + (height - sill) / 9;
const glass = "lvpGlass";
const seal = "lvpSeal";
const frame = "lvpFrame";
const steel = "lvpSteel";
const cable = "lvpCable";
const signs = [-1, 1];
const directions = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const;

type Point = (u: number, row: number, inset?: number) => Vec3;

// The bottom course is half diamonds. Four more half diamonds rest on the door head.
function glazing(out: Builder, point: Point, n: number, door: number): void {
  for (let row = 0; row < n; row++) {
    const span = n - row - 1;
    for (let u = -span; u <= span; u += 2) {
      if (row < door && Math.abs(u) < 3 * door - row) continue;
      const left = point(u - 1, row);
      const right = point(u + 1, row);
      const tip = point(u, row + 1);
      const variation = (11 * row + 7 * (u + n)) % 13;
      const shade = 0.94 + variation * 0.005;
      if (row === 0 || (row === door && Math.abs(u) < 2 * door)) {
        out.tri(glass, left, right, tip, shade);
      } else if (row === n - 1) {
        out.quad(glass, point(u, row - 1), right, tip, left, shade);
      } else {
        const foot = point(u, row - 1);
        out.pane(glass, foot, [right[0] - foot[0], right[1] - foot[1], right[2] - foot[2]],
          [left[0] - foot[0], left[1] - foot[1], left[2] - foot[2]], shade);
      }
    }
  }
}

function lattice(out: Builder, point: Point, normal: Vec3, n: number, entrance: boolean): void {
  const small = n === 4;
  const size = small ? 0.69 : 1;
  const opening = (u: number, r: number) => entrance && r < 2 && Math.abs(u) < 6 - r;
  const back = 0.125 * size;

  // Each glazing bar runs from the sill to the opposite hip.
  for (const sign of signs) {
    for (let foot = -n; foot < n; foot += 2) {
      let start = 0;
      while (opening(foot + start, start)) start++;
      const hip = foot === -n;
      const end = (n - foot) / 2 - (hip ? 0.09 : 0);
      const along = (r: number, offset: number) => point(sign * (foot + r), r, offset * size);
      const width = hip ? 0.098 : 0.054;
      out.stick(frame, along(start, 0.066), along(end, 0.066), width * size, back, normal);
      out.stick(seal, along(start, -0.006), along(end, -0.006), (width + 0.016) * size, 0.022 * size, normal);
      out.rib(steel, along(start, -0.017), along(end, -0.017), 0.016 * size, 0.006 * size, normal);
      out.rib(steel, along(start, 0.126), along(end, 0.126), 0.037 * size, 0.009 * size,
        [-normal[0], -normal[1], -normal[2]]);
    }
  }

  // The inner cable net bows away from the glass between the fixed edges.
  const depth = (u: number, r: number): number => {
    const edge = n - r - Math.abs(u);
    const bottom = entrance ? Math.min(r, Math.max(r - 2, Math.abs(u) + r - 6)) : r;
    return back + (small ? 0.13 : 1.13) * (1 - Math.exp(-0.46 * Math.min(edge, bottom)));
  };
  const knot = (u: number, r: number) => point(u, r, depth(u, r));
  for (let r = 0; r < n; r++) {
    const reach = n - r;
    for (let u = -reach; u <= reach; u += 2) {
      if (opening(u, r)) continue;
      const inset = depth(u, r);
      const joint = knot(u, r);
      const anchor = point(u, r, back);
      if (r === 0) {
        out.stick(frame, point(u - 0.16, 0, back), point(u + 0.16, 0, back), 0.11 * size, 0.09 * size, normal);
        for (const side of signs) {
          const x = u + side * 0.1;
          out.tube(steel, point(x, 0, back), point(x, 0, back - 0.07 * size), 0.054 * size);
          out.stick(seal, point(x, 0, back - 0.068 * size), point(x, 0, back - 0.084 * size), 0.034 * size);
        }
      } else {
        out.tube(steel, point(u, r, -0.025 * size), point(u, r, back + 0.03 * size), 0.112 * size);
        out.tube(frame, point(u, r, -0.032 * size), point(u, r, 0), 0.066 * size);
      }
      if (inset > back) {
        out.tube(steel, anchor, joint, 0.036 * size);
        out.tube(frame, point(u, r, inset - 0.055 * size), point(u, r, inset + 0.045 * size), 0.126 * size);
        out.stick(steel, point(u - 0.094, r, inset), point(u + 0.094, r, inset), 0.057 * size, 0.059 * size, normal);
        out.stick(steel, point(u, r - 0.06, inset), point(u, r + 0.06, inset), 0.057 * size, 0.059 * size, normal);
      }
      if (r > 0 && u + 2 <= reach && !opening(u + 2, r)) {
        const far = knot(u + 2, r);
        out.tube(cable, joint, far, 0.016 * size);
        if (!small) {
          const along = (t: number): Vec3 => [
            joint[0] + (far[0] - joint[0]) * t,
            joint[1] + (far[1] - joint[1]) * t,
            joint[2] + (far[2] - joint[2]) * t,
          ];
          out.tube(steel, along(0.05), along(0.17), 0.031);
          out.tube(steel, along(0.83), along(0.95), 0.031);
        }
      }
      if (r + 2 < n && Math.abs(u) <= reach - 2) {
        out.tube(cable, anchor, point(u, r + 2, back), 0.011 * size);
      }
      for (const sign of signs) {
        const v = u + sign;
        if (Math.abs(v) >= reach || r + 1 === n || opening(v, r + 1)) continue;
        const next = knot(v, r + 1);
        if (inset === back && depth(v, r + 1) === back) continue;
        out.tube(cable, joint, next, 0.017 * size);
        if (sign === 1 && inset > back) out.tube(cable, joint, point(v, r + 1, back), 0.012 * size);
        if (sign === -1 && depth(v, r + 1) > back) out.tube(cable, anchor, next, 0.012 * size);
      }
    }
  }
}

function pyramid(out: Builder, cx: number, cz: number, main: boolean, full: boolean): void {
  const radius = main ? half : 3.55;
  const top = main ? height : 4.48;
  const base = main ? sill : 0.12;
  const rise = top - base;
  const slope = Math.hypot(radius, rise);
  const n = main ? 18 : 4;
  const bay = radius / n;
  out.box("lvpWell", [cx - radius, 0, cz - radius], [cx + radius, 0.035, cz + radius], 0.72, "-y");
  for (const [dx, dz] of directions) {
    const entrance = main && dz === 1;
    const normal: Vec3 = [dx * rise / slope, radius / slope, dz * rise / slope];
    const point: Point = (u, row, inset = 0) => {
      const z = radius * (1 - row / n) - inset * rise / slope;
      return [cx + dz * u * bay + dx * z, base + rise * (row / n) - inset * radius / slope, cz - dx * u * bay + dz * z];
    };
    glazing(out, point, n, entrance ? 2 : 0);
    const curb = (start: number, end: number) => {
      const a = point(start, 0);
      const b = point(end, 0);
      out.block(frame, [a[0] + dx * 0.05, 0, a[2] + dz * 0.05],
        [b[0] - a[0], 0, b[2] - a[2]], [0, base, 0], [-dx * 0.32, 0, -dz * 0.32]);
      if (!full) return;
      out.stick(steel, a, b, 0.074, 0.046);
      out.stick(seal, point(start, 0, 0.055), point(end, 0, 0.055), 0.084, 0.05, normal);
      const edge = (u: number, d: number, y: number): Vec3 => {
        const p = point(u, 0);
        return [p[0] - dx * d, y, p[2] - dz * d];
      };
      for (let i = start; i < end; i += 2) {
        out.stick("lvpStone", edge(i + 0.01, 0.56, 0.055), edge(i + 1.99, 0.56, 0.055), 0.5, 0.05);
        out.stick(frame, edge(i + 0.26, 0.47, 0.092), edge(i + 1.74, 0.47, 0.092), 0.13, 0.035);
        out.stick("lvpLamp", edge(i + 0.32, 0.47, 0.112), edge(i + 1.68, 0.47, 0.112), 0.064, 0.012);
      }
    };
    if (entrance) {
      curb(-n, -n / 3);
      curb(n / 3, n);
    } else curb(-n, n);
    if (!full) continue;
    lattice(out, point, normal, n, entrance);
    const cap = 0.14;
    const lip = (s: number): Vec3 => [cx + (dx + s * dz) * cap, top - cap * rise / radius + 0.035,
      cz + (dz - s * dx) * cap];
    out.tri(frame, lip(-1), lip(1), [cx, top, cz]);
    out.quad(steel, point(-cap / bay, n - cap / bay), point(cap / bay, n - cap / bay), lip(1), lip(-1));
  }
}

function porch(out: Builder, full: boolean): void {
  const wide = 6 * pitch;
  const narrow = 4 * pitch;
  const rear = half - 2 * pitch;
  const front = 17.18;
  const head = lintel - 0.26;
  out.box("lvpStone", [-wide, 0, rear - 0.5], [wide, 0.065, front + 0.65], 1, "-y");
  out.box(seal, [-narrow, head, rear], [narrow, lintel, front]);
  for (const s of signs) {
    const foot: Vec3 = [s * wide, sill, half];
    const corner: Vec3 = [s * narrow, lintel, rear];
    const nose: Vec3 = [s * narrow, lintel, front];
    const toe: Vec3 = [s * narrow, 0.065, front];
    out.stick(frame, foot, corner, 0.175, 0.165);
    out.stick(frame, foot, nose, 0.125, 0.125);
    out.stick(steel, toe, nose, 0.12, 0.12);
    if (s > 0) {
      out.tri(glass, toe, foot, nose);
      out.tri(glass, nose, foot, corner);
    } else {
      out.tri(glass, foot, toe, nose);
      out.tri(glass, foot, nose, corner);
    }
    if (full) {
      out.stick(steel, toe, foot, 0.073, 0.088);
      out.stick(frame, corner, nose, 0.092, 0.085);
      out.stick(steel, [s * (wide + narrow) / 2, (sill + lintel) / 2, (half + rear) / 2],
        [s * (wide + narrow) / 2, (sill + lintel) / 2, (half + front) / 2], 0.046);
      out.stick(seal, [s * narrow, 0.065, rear], corner, 0.095);
      out.pane(glass, [s * narrow, 0.065, s > 0 ? front : rear],
        [0, 0, s * (rear - front)], [0, head - 0.065, 0], 0.85);
    }
  }
  const count = full ? 8 : 4;
  const width = (2 * narrow) / count;
  for (let i = 0; i < count; i++) {
    const x = -narrow + width * i;
    const z = front - (i % 4 === 1 || i % 4 === 2 ? 0.16 : 0.075);
    out.pane(glass, [x, 0.065, z], [width, 0, 0], [0, head - 0.065, 0], i % 2 ? 0.9 : 1);
    if (i > 0) out.stick(steel, [x, 0.065, z], [x, head, z], i % 2 ? 0.045 : 0.081, 0.17);
    if (!full) continue;
    out.pane(glass, [x, 0.065, rear], [width, 0, 0], [0, head - 0.065, 0]);
    out.stick(frame, [x, 0.065, rear], [x, head, rear], 0.047, 0.064);
    out.stick(steel, [x, 0.088, rear], [x + width, 0.088, rear], 0.046, 0.085);
    out.stick("lvpLamp", [x + 0.1, head - 0.016, front - 0.36],
      [x + width - 0.1, head - 0.016, front - 0.36], 0.075, 0.032);
    for (const y of [0.13, 1.01, head - 0.06]) {
      out.stick(steel, [x, y, z], [x + width, y, z], 0.054, y === 1.01 ? 0.032 : 0.11);
    }
    if (i % 4 === 1 || i % 4 === 2) {
      const handle = x + (i % 4 === 1 ? width - 0.1 : 0.1);
      out.tube(steel, [handle, 0.7, z + 0.085], [handle, 1.36, z + 0.085], 0.034);
      for (const y of [0.74, 1.32]) out.tube(steel, [handle, y, z], [handle, y, z + 0.09], 0.025);
    }
  }
  if (!full) return;
  out.box(seal, [-narrow, head, front], [narrow, lintel - 0.035, front + 0.045]);
  out.box(steel, [-narrow, lintel - 0.035, front], [narrow, lintel, front + 0.06]);
  out.box(steel, [-narrow, head, front], [narrow, head + 0.028, front + 0.055]);
  out.box(frame, [-narrow, head + 0.07, front + 0.045], [narrow, lintel - 0.082, front + 0.058]);
  for (let i = -3; i <= 3; i++) {
    const x = i * pitch;
    out.stick(steel, [x, lintel, rear], [x, lintel, front], 0.044, 0.026);
  }
}

// At courtyard level the glass balustrade curls around the stair down into the hall.
function landing(out: Builder): void {
  out.box("lvpStone", [-3.8, 0.035, 3.4], [3.8, 0.064, 15.12], 0.96, "-y");
  for (const s of signs) {
    for (let i = 0; i < 9; i++) {
      const z = 3.4 + i * 1.26;
      out.pane(glass, [s * 3.78, 0.064, z + (s > 0 ? 1.26 : 0)], [0, 0, -s * 1.26], [0, 1, 0]);
      out.stick(steel, [s * 3.78, 0.064, z], [s * 3.78, 1.09, z], 0.029);
    }
    out.tube("lvpRail", [s * 3.78, 1.07, 3.4], [s * 3.78, 1.07, 14.74], 0.055);
    out.stick(frame, [s * 3.78, 0.095, 3.4], [s * 3.78, 0.095, 14.74], 0.075);
  }
  const circle = (a: number, r: number, y: number): Vec3 => [r * Math.sin(a), y, r * Math.cos(a)];
  const arc = Math.asin(3.78 / 5.1) / 12;
  for (let i = -12; i < 30; i++) {
    const a = i * arc;
    const b = (i + 1) * arc;
    if (i < 12) {
      out.quad("lvpStone", circle(a, 5.1, 0.067), circle(b, 5.1, 0.067),
        circle(b, 2.7, 0.067), circle(a, 2.7, 0.067), 0.95 + (i % 3) * 0.015);
    }
    for (const r of [2.7, 4.98]) {
      if (r > 3 && i < 12) continue;
      const rail = (j: number) => circle(j * arc, r, 1.075 - Math.max(0, j - 12) * 0.055);
      const left = rail(i);
      const right = rail(i + 1);
      const foot = circle(a, r, 0.044);
      const end = circle(b, r, 0.044);
      if (r > 3) out.quad(glass, foot, end, right, left);
      else out.quad(glass, end, foot, left, right);
      out.tube("lvpRail", left, right, 0.054);
      out.tube(steel, foot, end, 0.048);
      if (i % 3 === 0) out.tube(steel, foot, left, 0.027);
    }
  }
  const stop = -12 * arc;
  const inner = circle(stop, 2.7, 1.075);
  const outer = circle(stop, 5.1, 1.075);
  out.quad(glass, circle(stop, 2.7, 0.044), circle(stop, 5.1, 0.044), outer, inner);
  out.tube("lvpRail", inner, outer, 0.054);
  for (let i = 12; i * arc < 2 * Math.PI + stop; i++) {
    const a = i * arc;
    const b = Math.min((i + 1) * arc, 2 * Math.PI + stop);
    const left = circle(a, 5.1, 1.075);
    const right = circle(b, 5.1, 1.075);
    out.quad(glass, circle(a, 5.1, 0.04), circle(b, 5.1, 0.04), right, left);
    out.tube("lvpRail", left, right, 0.054);
    if (i % 3 === 0) out.tube(steel, circle(a, 5.1, 0.04), left, 0.028);
  }
}

function pools(out: Builder, dx: number, dz: number, full: boolean): void {
  const at = (x: number, z: number, y: number): Vec3 => [dz * x + dx * z, y, dz * z - dx * x];
  const basin = (a: Vec3, b: Vec3, c: Vec3) => {
    out.tri("lvpWater", a, b, c);
    if (!full) return;
    for (const [p, q] of [[a, b], [b, c], [c, a]] as const) {
      const length = Math.hypot(q[0] - p[0], q[2] - p[2]);
      const count = Math.round(length / 1.35);
      const edge = (t: number, y: number): Vec3 => [p[0] + (q[0] - p[0]) * t, y, p[2] + (q[2] - p[2]) * t];
      out.stick(frame, edge(0, 0.022), edge(1, 0.022), 0.32, 0.044);
      for (let i = 0; i < count; i++) {
        out.stick("lvpCoping", edge((i + 0.006) / count, 0.052), edge((i + 0.994) / count, 0.052),
          0.31, 0.03, undefined, 0.92 + (i % 4) * 0.02);
      }
    }
  };
  basin(at(-16.5, 18.6, 0.034), at(0, 35.1, 0.034), at(16.5, 18.6, 0.034));
  for (const s of signs) {
    const inner = at(s * 2.1, 36.4, 0.034);
    const outer = at(s * 17, 36.4, 0.034);
    const tip = at(s * 17, 21.5, 0.034);
    if (s > 0) basin(inner, outer, tip);
    else basin(outer, inner, tip);
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  pyramid(out, 0, 0, true, full);
  porch(out, full);
  if (full) landing(out);
  for (const [dx, dz] of directions) {
    if (dz === 1) continue;
    pyramid(out, dx * 43.5, dz * 43.5, false, full);
    pools(out, dx, dz, full);
  }
  return out.done();
}

export const louvrePyramid: Landmark = {
  id: "louvre-pyramid",
  name: { en: "Louvre Pyramid", ja: "ルーヴル・ピラミッド" },
  place: { en: "Paris, France", ja: "フランス・パリ" },
  year: 1989,
  status: "real",
  height,
  heights: { architectural: height },
  heightSource: { en: "English Wikipedia: 21.6 m", ja: "ウィキペディア英語版：21.6m" },
  at: { lon: 2.3359, lat: 48.861 },
  turn: 295,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Benh LIEU SONG (Flickr) (CC BY-SA 3.0), Umesh Gopinath from Bangalore, India (CC BY 2.0), Babyaimeesmom (CC BY-SA 4.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのBenh LIEU SONG (Flickr)（CC BY-SA 3.0）、Umesh Gopinath from Bangalore, India（CC BY 2.0）、Babyaimeesmom（CC BY-SA 4.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "We followed the rows of diamond panes, the cables behind them and the outline of the entrance in the photographs.",
      ja: "写真を見ながら、ひし形のガラスの並び、その奥のワイヤー、入り口の形をなぞりました。",
    },
  },
  tags: ["monument", "pyramid", "paris", "france"],
  setting: { surroundings: "plaza", light: "offices", lamp: "#ffd28a" },
  build,
};
