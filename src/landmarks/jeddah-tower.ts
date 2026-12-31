import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

const glass = "jeddahTowerGlass";
const sky = "jeddahTowerSky";
const bay = "jeddahTowerBay";
const spandrel = "jeddahTowerSpandrel";
const silver = "jeddahTowerSilver";
const frame = "jeddahTowerFrame";
const joint = "jeddahTowerJoint";
const rail = "jeddahTowerRail";
const paving = "jeddahTowerPaving";
const soffit = "jeddahTowerSoffit";
const cladding = "jeddahTowerCladding";
const podium = "jeddahTowerPodium";
const reveal = "jeddahTowerReveal";
const height = 1008;
const third = 2 * Math.PI / 3;

function rotate(angle: number, x: number, y: number, z: number): Vec3 {
  return [x * Math.cos(angle) + z * Math.sin(angle), y, z * Math.cos(angle) - x * Math.sin(angle)];
}

function mix(a: Vec3, b: Vec3, t: number): Vec3 {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function edge(a: Vec3, b: Vec3): Vec3 {
  return [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
}

function floor(n: number): number {
  if (n <= 4) return n * 4.9;
  if (n <= 10) return 19.6 + (n - 4) * 3.8;
  if (n <= 14) return 42.4 + (n - 10) * 5.4;
  if (n >= 165) return 630 + (n - 165) * 4;
  return 64 + (n - 14) * 566 / 151;
}

const reach = (wing: number, y: number) => 48.7 - [0.047, 0.044, 0.052][wing]! * y;
const breadth = (y: number) => y <= 638 ? 9.45 - 0.005 * y : 6.26 - (y - 638) * 0.021;
const throat = 1.34;
const shoulder = (2 * throat + 1) / Math.sqrt(3);
const arc = (t: number) => shoulder / 2 + Math.sqrt(3) / 2 - 0.39 * (1 - t * t);

// From the middle of one wing's nose, round the hollow between wings, to the next nose.
function section(wing: number, y: number, apron = false): Vec3[] {
  const next = (wing + 1) % 3;
  const level = Math.min(710, y);
  const w = breadth(level) + (apron ? 0.84 : 0);
  const angle = wing * third;
  function half(i: number, sign: number): Vec3[] {
    const r = reach(i, level) + (apron ? 1.18 : 0);
    const p = (x: number, z: number) => rotate((i - 0.5) * third, x * sign, y, z);
    return [p(0, r), p(0.79 * w, r), p(0.96 * w, r), p(w, r - 0.08 * w), p(w, shoulder * w)];
  }
  const row = half(wing, 1);
  for (let i = -2; i <= 2; i++) {
    const t = i / 3;
    row.push(rotate(angle, throat * w * t, y, arc(t) * w));
  }
  row.push(...half(next, -1).reverse());
  if (y <= 710) return row;

  // The three folded ends die into the faces of the triangular spire at different heights.
  const positions = [0, 0.1, 0.125, 0.15, 0.3, 0.37, 0.44, 0.5, 0.56, 0.63, 0.7, 0.85, 0.875, 0.9, 1];
  const fold = (i: number) => Math.min(1, (y - 710) / [94, 160, 65][i]!);
  const taper = (height - y) / (height - 710);
  return row.map((p, i) => {
    const t = positions[i]!;
    const line = mix(row[0]!, row[14]!, t);
    const amount = fold(wing) * (1 - t) + fold(next) * t;
    const q = mix(p, line, amount);
    return [q[0] * taper, y, q[2] * taper];
  });
}

function balcony(out: Builder, angle: number, y: number): void {
  const w = breadth(y);
  const span = throat * w / 3;
  const p = (x: number, h: number, z: number) => rotate(angle, x, y + h, z);
  const front = arc(1 / 3) * w + 1.86;
  const back = arc(0) * w - 0.18;
  const a = p(-span, 0, back);
  out.block(silver, a, edge(a, p(span, 0, back)), [0, 0.29, 0], edge(a, p(-span, 0, front)), 0.94);
  const left = p(-span, 0.29, front);
  const right = p(span, 0.29, front);
  out.pane(rail, left, edge(left, right), [0, 1.08, 0], 0.91);
  out.stick(silver, p(-span, 1.37, front), p(span, 1.37, front), 0.075, 0.065);
  for (const s of [-1, 1]) {
    const x = span * s;
    const start = p(x, 0.29, s > 0 ? front : back);
    out.pane(rail, start, edge(start, p(x, 0.29, s > 0 ? back : front)), [0, 1.08, 0], 0.8);
  }
  for (const x of [-span, 0, span]) {
    out.rib(frame, p(x, 0.28, front), p(x, 1.37, front), 0.063, 0.055, rotate(angle, 0, 0, 1));
  }
}

function curtain(out: Builder, low: Vec3[], high: Vec3[], first: number, count: number): void {
  const base = low[0]![1];
  const top = high[0]![1];
  const crown = base >= 638;
  const apron = first === 4;
  for (let i = 0; i < 14; i++) {
    const k = Math.min(i, 13 - i);
    const a = low[i]!;
    const b = low[i + 1]!;
    const c = high[i + 1]!;
    const d = high[i]!;
    const width = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const normal: Vec3 = [(a[2] - b[2]) / width, 0, (b[0] - a[0]) / width];
    const finish = ([cladding, silver, frame, glass, glass, bay, bay] as const)[k]!;
    const material = apron ? podium : crown ? (k < 3 ? silver : k < 5 ? sky : glass) : finish;
    const tone = k === 4 ? 0.9 : k === 5 ? 0.94 : k === 6 ? 0.78 : 1;
    if (top === height) {
      const tip: Vec3 = [0, height, 0];
      let left = a;
      let right = b;
      for (let j = 1; j < count; j++) {
        const t = j / count;
        const u = t + 0.12 / (height - base);
        const l = mix(a, tip, t);
        const r = mix(b, tip, t);
        out.quad(material, left, right, r, l, tone);
        left = mix(a, tip, u);
        right = mix(b, tip, u);
        out.quad(frame, l, r, right, left);
      }
      out.tri(material, left, right, tip, tone);
      continue;
    }
    const at = (u: number, y: number) => mix(mix(a, b, u), mix(d, c, u), (y - base) / (top - base));
    const band = (m: MaterialName, y: number, h: number, shade: number) =>
      out.quad(m, at(0, y), at(1, y), at(1, h), at(0, h), shade);
    const panes = Math.max(1, Math.round(width / (crown ? 1.85 : 1.55)));
    for (let j = 0; j < panes; j++) {
      const u = j / panes;
      const arris = j === 0 && (i === 2 || i === 3 || i === 11 || i === 12);
      const fin = j === 0 && (i === 4 || i === 6 || i === 8 || i === 10);
      const pier = k === 3 && j > 0 && (i === 3 ? j : panes - j) % 4 === 0;
      const thick = fin ? 0.26 : arris ? 0.18 : pier ? (base < 64 && !apron ? 0.52 : 0.15) : 0.065;
      const depth = fin ? 0.56 : pier ? thick + 0.22 : thick * 1.25;
      const trim = fin || arris ? silver : pier ? cladding : frame;
      out.rib(trim, at(u, base || 0.05), at(u, top), thick, depth, normal);
    }
    if (k === 2 || (crown && k < 3)) {
      out.quad(material, a, b, c, d, tone);
      continue;
    }
    for (let j = 0; j < count; j++) {
      const n = first + j;
      const y = crown ? base + (top - base) * j / count : floor(n);
      const h = crown ? base + (top - base) * (j + 1) / count : floor(n + 1);
      if (apron || k < 2) {
        const seam = apron ? 0.065 : 0.045;
        band(frame, y, y + seam, 0.84);
        const shade = tone * (0.978 + 0.021 * Math.cos(n * 1.7 + k));
        if (k === 0 && (n === 7 || (n > 10 && n % 9 === 2))) {
          const u = i === 0 ? 0.36 : 0.64;
          const v = u + 0.54 / width;
          const sill = y + 1.2;
          const head = sill + 1.45;
          band(material, y + seam, sill, shade);
          band(material, head, h, shade);
          for (const [l, r, m] of [[0, u, material], [u, v, reveal], [v, 1, material]] as const) {
            out.quad(m, at(l, sill), at(r, sill), at(r, head), at(l, head), shade);
          }
        } else {
          band(material, y + seam, h, shade);
        }
        continue;
      }
      const plant = !crown && first >= 37 && first < 165 && j < 2 && k >= 4;
      if (plant) {
        band(spandrel, y, h, 0.88);
        for (let l = 0; l < 4; l++) {
          const sill = y + (h - y) * (l + 0.42) / 4;
          out.rib(frame, at(0, sill), at(1, sill), 0.14, 0.16, normal);
        }
        continue;
      }
      const sill = y + (crown ? 0.18 : n < 14 ? 0.48 : 0.39);
      band(crown ? frame : k > 4 ? reveal : spandrel, y, sill, tone * 0.91);
      if (!crown && k === 3) {
        const lip = y + 0.22;
        out.rib(cladding, at(0, lip), at(1, lip), n < 14 ? 0.33 : 0.17, n < 14 ? 0.46 : 0.21, normal);
      }
      if (!crown && k > 3) band(frame, sill, sill + 0.11, 0.94);
      const lower = crown || k === 3 ? sill : sill + 0.11;
      for (let l = 0; l < panes; l++) {
        const u = l / panes;
        const v = (l + 1) / panes;
        const tint = 0.946 + 0.032 * Math.sin(n * 23.6 + l * 11.9 + i) + 0.043 * Math.cos(l * 8.2 + i);
        const face = n < 4 ? (k === 3 ? bay : joint) : material;
        out.quad(face, at(u, lower), at(v, lower), at(v, h), at(u, h), tint * tone);
      }
    }
  }
}

// The entrance roof rises gently from both wings to the middle of the drive.
function entrance(out: Builder, angle: number, full: boolean): void {
  const p = (x: number, y: number, z: number) => rotate(angle, x, y, z);
  const roof = (x: number, z: number, drop = 0) => p(x, 18 - 3.45 * (x / 28) ** 2 - drop, z);
  const step = full ? 2 : 28;
  for (let l = -28; l < 28; l += step) {
    const r = l + step;
    out.quad(silver, roof(l, 34), roof(r, 34), roof(r, 14), roof(l, 14));
    out.quad(soffit, roof(l, 14, 1), roof(r, 14, 1), roof(r, 34, 1), roof(l, 34, 1), 0.78);
    out.quad(cladding, roof(l, 34, 1), roof(r, 34, 1), roof(r, 34), roof(l, 34));
    if (full) {
      out.stick(joint, roof(l, 34, 0.69), roof(r, 34, 0.69), 0.14, 0.17);
      out.stick(silver, roof(l, 34, 0.14), roof(r, 34, 0.14), 0.18, 0.12);
    }
  }
  for (const s of [-1, 1]) {
    const x = s * 28;
    const near = s > 0 ? 34 : 14;
    const far = 48 - near;
    out.quad(frame, roof(x, near, 1), roof(x, far, 1), roof(x, far), roof(x, near));
    out.stick(cladding, p(s * 21, 0, 29), roof(s * 21, 29, 0.75), 1.16, 1.16, rotate(angle, 1, 0, 0));
    if (!full) continue;
    out.block(paving, p(s * 21 - 1, 0, 28), rotate(angle, 2, 0, 0), [0, 0.65, 0], rotate(angle, 0, 0, 2));
    for (let i = 0; i <= 14; i++) {
      if (i === 0 && s < 0) continue;
      const u = s * i * 2;
      out.stick(frame, roof(u, 14, 1.06), roof(u, 34, 1.06), 0.11, 0.16);
      out.stick(frame, roof(u, 14), roof(u, 34), 0.055, 0.058);
    }
    for (const z of [26, 32]) {
      out.stick(silver, p(s * 21, 10.5, 29), roof(s * 23, z, 0.92), 0.31);
    }
  }
  if (!full) return;
  for (let i = 0; i < 3; i++) {
    const a = p(-19 + i, i * 0.15, 14);
    out.block(paving, a, rotate(angle, 38 - 2 * i, 0, 0), [0, 0.15, 0], rotate(angle, 0, 0, 20 - i * 0.5), 0.91 + i * 0.04);
  }
  for (let i = -6; i < 6; i++) {
    const x = i * 1.5;
    const a = p(x, 0.45, 21);
    out.pane(glass, a, rotate(angle, 1.5, 0, 0), [0, 4.25, 0], 0.75);
    out.pane(bay, p(x, 5.08, 20), rotate(angle, 1.5, 0, 0), [0, 12, 0], 0.8);
    out.stick(frame, p(x, 5.08, 20), p(x, 17.1, 20), 0.12);
    if (i > -6) out.stick(silver, a, p(x, 4.7, 21), 0.093);
    const handle = x + (i % 2 === 0 ? 1.32 : 0.18);
    out.stick(soffit, p(handle, 1.4, 21.1), p(handle, 2.4, 21.1), 0.065);
    for (const h of [1.45, 2.35]) out.stick(soffit, p(handle, h, 21), p(handle, h, 21.1), 0.045);
  }
  for (const x of [-9, 9]) {
    out.stick(silver, p(x, 0.45, 21), p(x, 4.7, 21), 0.16);
    const a = p(x, 0.45, x > 0 ? 21 : 15);
    out.pane(bay, a, rotate(angle, 0, 0, x > 0 ? -6 : 6), [0, 4.25, 0]);
    out.pane(bay, p(x, 5.08, x > 0 ? 20 : 15), rotate(angle, 0, 0, x > 0 ? -5 : 5), [0, 12, 0], 0.7);
  }
  for (const h of [9.8, 14.7]) out.stick(frame, p(-9, h, 20), p(9, h, 20), 0.14);
  out.block(soffit, p(-9.5, 4.7, 14), rotate(angle, 19, 0, 0), [0, 0.38, 0], rotate(angle, 0, 0, 8));
}

function terrace(out: Builder, full: boolean): void {
  const angle = third / 2;
  const r = reach(1, 630) + 10.4;
  const [x, , z] = rotate(angle, 0, 630, r);
  const steps = full ? 64 : 12;
  const p = (i: number, radius: number, y: number) => {
    const a = i * 2 * Math.PI / steps;
    return rotate(angle, Math.sin(a) * radius, y, r + Math.cos(a) * radius);
  };
  out.turned(silver, [[3, 625.8], [14.9, 629], [15, 630]], x, z, steps, (i) => i === 0 ? 0.76 : 1);
  for (let i = 0; i < steps; i++) {
    out.tri(soffit, [x, 625.8, z], p(i + 1, 3, 625.8), p(i, 3, 625.8), 0.69);
    out.tri(paving, [x, 630, z], p(i, 15, 630), p(i + 1, 15, 630), 0.95 + 0.035 * Math.cos(i * 5));
    if (!full || (i >= 28 && i < 36)) continue;
    const a = p(i, 14.7, 630);
    const b = p(i + 1, 14.7, 630);
    out.pane(rail, a, edge(a, b), [0, 1.65, 0]);
    out.pane(rail, b, edge(b, a), [0, 1.65, 0], 0.88);
    out.stick(silver, a, p(i, 14.7, 631.65), 0.069);
    out.tube(silver, p(i, 14.7, 631.65), p(i + 1, 14.7, 631.65), 0.11);
    out.stick(frame, p(i, 14.97, 629.45), p(i + 1, 14.97, 629.45), 0.12, 0.18);
  }
  for (const s of [-1, 1]) {
    const root = rotate(angle, s * 4.8, 620, r - 11);
    out.stick(frame, root, rotate(angle, s * 2.4, 626.4, r), 1.35, 1.45);
  }
  if (!full) return;
  for (let i = 0; i < steps; i += 4) {
    out.stick(frame, p(i, 2.9, 625.85), p(i, 14.8, 629.06), 0.18, 0.34);
  }
  for (const radius of [5, 10, 14.3]) {
    out.turned(soffit, [[radius + 0.12, 630.012], [radius, 630.012]], x, z, steps);
  }
}

// Each glazed wall slopes back to the hollow between two pale wing ends.
function lightWing(out: Builder, wing: number): void {
  const next = (wing + 1) % 3;
  const corners = (y: number) => {
    const row = section(wing, y);
    return [row[2]!, row[7]!, row[12]!, section(next, y)[2]!] as const;
  };
  let low = corners(0);
  for (const y of [floor(4), floor(10), 638]) {
    const high = corners(y);
    const wall = y === floor(4) ? bay : y === floor(10) ? podium : glass;
    out.quad(wall, low[0], low[1], high[1], high[0], 0.94);
    out.quad(wall, low[1], low[2], high[2], high[1]);
    out.quad(y === floor(10) ? podium : cladding, low[2], low[3], high[3], high[2]);
    low = high;
  }

  const ridge = (i: number) => rotate((i - 0.5) * third, 0, 710, reach(i, 710) + breadth(710) / 2);
  const left = ridge(wing);
  const right = ridge(next);
  const centre = mix(left, right, 0.5);
  out.quad(sky, low[0], low[1], centre, left, 0.94);
  out.quad(sky, low[1], low[2], right, centre);
  out.tri(silver, low[2], low[3], right);
  const upper = section(wing, 870);
  out.quad(sky, left, right, upper[14]!, upper[0]!);
  out.tri(sky, upper[0]!, upper[14]!, [0, height, 0]);
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  const floors = [0, 4, 10, 14, 37, 63, 89, 115, 141, 165, 167];
  for (let wing = 0; wing < 3; wing++) {
    const angle = wing * third;
    if (!full) {
      lightWing(out, wing);
      entrance(out, angle, false);
      continue;
    }
    let row = section(wing, 0);
    for (let i = 1; i < floors.length; i++) {
      const a = floors[i - 1]!;
      const b = floors[i]!;
      const apron = a === 4;
      const low = apron ? section(wing, floor(a), true) : row;
      const high = section(wing, floor(b), apron);
      curtain(out, low, high, a, b - a);
      const next = apron ? section(wing, floor(b)) : high;
      if (apron) {
        for (let j = 0; j < 14; j++) {
          out.quad(reveal, row[j]!, row[j + 1]!, low[j + 1]!, low[j]!, 0.75);
          out.quad(frame, high[j]!, high[j + 1]!, next[j + 1]!, next[j]!);
        }
      }
      row = next;
    }
    for (const [y, levels] of [[710, 17], [790, 19], [870, 19], [height, 30]] as const) {
      const next = section(wing, y);
      curtain(out, row, next, 167, levels);
      row = next;
    }
    entrance(out, angle, true);
    for (let n = 39; n < 165; n++) {
      if ((n - 37) % 26 >= 2) balcony(out, angle, floor(n));
    }
  }
  terrace(out, full);
  return out.done();
}

export const jeddahTower: Landmark = {
  id: "jeddah-tower",
  name: { en: "Jeddah Tower", ja: "ジッダ・タワー" },
  place: { en: "Jeddah, Saudi Arabia", ja: "サウジアラビア・ジッダ" },
  year: 2028,
  height,
  heights: { architectural: height },
  heightSource: { en: "English Wikipedia: 1008 m", ja: "ウィキペディア英語版：1008m" },
  at: { lon: 39.08291667, lat: 21.734 },
  turn: 234,
  status: "future",
  statusNote: {
    en: "By 7 December 2026, construction had passed the 125th floor and the tower was over 500 m tall.",
    ja: "2026年12月7日までに125階より上まで工事が進み、高さは500mを超えました。",
  },
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Ammar shaker (CC BY-SA 4.0), Xtremez21 (CC BY-SA 4.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのAmmar shaker（CC BY-SA 4.0）、Xtremez21（CC BY-SA 4.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "We followed the sloping ends of the wings and the curved walls between them in the construction photos and estimated the shape above them.",
      ja: "工事中の写真を見て、三方に伸びる建物の端の傾きとその間の壁の丸みをなぞり、上の部分の形は推定しました。",
    },
  },
  tags: ["skyscraper", "jeddah", "saudi-arabia", "observation-deck"],
  setting: { surroundings: "city", light: "offices", lamp: "#ffdfb2" },
  build,
};
