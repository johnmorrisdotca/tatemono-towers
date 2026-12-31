import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";
import { add, cross, scale, sub, unit } from "../vec.ts";

const FT = 0.3048;
const HEIGHT = 192;
const END = 299.2239;
const K = 0.0100333;
const crown = 693.8597 - 68.7672;
const foot = 693.8597 - 68.7672 * Math.cosh(K * END);
const rise = HEIGHT - (17 * FT) / Math.sqrt(12);
const vertical = rise / (crown - foot);
const elevation = (x: number): number => 693.8597 - 68.7672 * Math.cosh(K * x);

type Section = [Vec3, Vec3, Vec3];
type Panel = [Vec3, Vec3, Vec3, Vec3];

// The flat side crosses the outside of the arch. The other two meet at the inside ridge.
function section(x: number): Section {
  const t = (elevation(x) - foot) / (crown - foot);
  const side = (54 - 37 * t) * FT;
  const radius = side / Math.sqrt(12);
  const slope = (68.7672 * K * Math.sinh(K * x) * vertical) / FT;
  const length = Math.hypot(1, slope);
  const dx = (radius * slope) / length,
    dy = radius / length;
  if (Math.abs(x) === END) {
    const outer = Math.sign(x) * 96;
    const inner = outer - (3 * radius * length) / slope;
    return [
      [inner, 0, 0],
      [outer, 0, side / 2],
      [outer, 0, -side / 2],
    ];
  }
  const y = t * rise;
  const top = x === 0 ? HEIGHT : y + dy;
  return [
    [x * FT - 2 * dx, y - 2 * dy, 0],
    [x * FT + dx, top, side / 2],
    [x * FT + dx, top, -side / 2],
  ];
}

function observationWindow(out: Builder, panel: Panel, front: boolean, shade: number): void {
  const [a, b, c, d] = panel;
  const across = unit(add(sub(d, a), sub(c, b)));
  const fraction = front ? 0.36 : 0.64;
  const left = add(a, scale(sub(d, a), fraction)),
    right = add(b, scale(sub(c, b), fraction));
  const along = unit(sub(right, left));
  const normal = unit(cross(along, across));
  const middle = scale(add(left, right), 0.5);
  const rim = (width: number, height: number, depth: number): Panel => {
    const centre = sub(middle, scale(normal, depth));
    const u = scale(along, width / 2),
      v = scale(across, height / 2);
    return [sub(sub(centre, u), v), sub(add(centre, u), v), add(add(centre, u), v), add(sub(centre, u), v)];
  };
  const lip = rim(0.79, 0.28, 0),
    seal = rim(0.735, 0.226, 0.009);
  const gasket = rim(0.696, 0.188, 0.018),
    glass = rim(0.686, 0.178, 0.042);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    out.quad("gwaSteel", panel[i]!, panel[j]!, lip[j]!, lip[i]!, shade);
    const sill = i === (front ? 0 : 2);
    out.quad("gwaSilver", lip[i]!, lip[j]!, seal[j]!, seal[i]!, sill ? 0.94 : 0.62);
    out.quad("gwaReveal", seal[i]!, seal[j]!, gasket[j]!, gasket[i]!, 0.47);
    out.quad("gwaReveal", gasket[i]!, gasket[j]!, glass[j]!, glass[i]!, sill ? 0.96 : 0.57);
  }
  out.quad("gwaGlass", ...glass);
}

function course(out: Builder, left: Section, right: Section, row: number, weld = 0): void {
  const x = (left[0][0] + right[0][0]) / 2;
  const y = (left[1][1] + right[1][1]) / 2;
  const tilt = Math.tanh(x / 32);
  const ground = Math.exp(-y / 12);
  const shoulder = Math.exp(-(((Math.abs(x) - 38) / 16) ** 2));
  const light = 0.82 - 0.22 * ground - 0.17 * (1 - tilt ** 2) + 0.033 * Math.sin(y / 38);
  for (let face = 0; face < 3; face++) {
    const next = (face + 1) % 3;
    const a = left[face]!,
      b = right[face]!,
      c = right[next]!,
      d = left[next]!;
    const metal = face === 1 ? "gwaSilver" : "gwaSteel";
    const sky = face === 1 ? 0.99 - 0.24 * tilt ** 2 - 0.2 * ground : light + (face === 0 ? -0.135 : 0.135) * tilt + 0.055 * shoulder;
    if (row < 0 || weld) {
      out.quad(metal, a, b, c, d, Math.min(1, sky * (1 + weld)));
      continue;
    }
    const strip = (u: number, v: number): Panel => [
      add(a, scale(sub(d, a), u)),
      add(b, scale(sub(c, b), u)),
      add(b, scale(sub(c, b), v)),
      add(a, scale(sub(d, a), v)),
    ];
    const width = Math.hypot(...sub(d, a));
    const joint = 0.006 / width;
    const edge = 0.022 / width;
    const courseTone = 0.009 * Math.sin(2.37 * row + face + tilt);
    for (let i = 0; i < 3; i++) {
      const start = i / 3,
        end = (i + 1) / 3;
      const lo = start + (i === 0 ? edge : joint);
      const hi = end - (i === 2 ? edge : joint);
      const panel = strip(lo, hi);
      const phase = (row + 1) * (row + 13) * 0.731 + i * (row + 2.31) + face * 3.7 + tilt;
      const grain = Math.sin(phase) * (0.009 + 0.014 * shoulder);
      const shade = Math.min(1, sky + courseTone + grain);
      if (row < 8 && ((face === 0 && i === 2) || (face === 2 && i === 0))) {
        observationWindow(out, panel, face === 0, shade);
      } else if (face === 1 && row === 12 && i === 1) {
        // Two flush access covers flank the crown.
        const [p, q, r, s] = panel;
        const centre = scale(add(add(p, q), add(r, s)), 0.25);
        const inset = panel.map((point) => add(centre, scale(sub(point, centre), 0.76)));
        for (let k = 0; k < 4; k++) {
          const j = (k + 1) % 4;
          out.quad(metal, panel[k]!, panel[j]!, inset[j]!, inset[k]!, shade);
        }
        out.quad("gwaWeld", inset[0]!, inset[1]!, inset[2]!, inset[3]!, 0.72);
      } else {
        out.quad(metal, ...panel, shade);
      }
      const innerStart = i === 0 && face === 0,
        innerEnd = i === 2 && face === 2;
      out.quad(i === 0 && !innerStart ? "gwaSilver" : "gwaWeld", ...strip(start, lo), sky * (innerStart ? 0.43 : 0.94));
      out.quad(innerEnd ? "gwaWeld" : "gwaSilver", ...strip(hi, end), sky * (innerEnd ? 0.43 : 0.91));
    }
  }
}

function shell(out: Builder): void {
  // The lower sections are twelve feet long. The shorter crown sections carry paired windows.
  const samples = 1200;
  const distances = [0];
  const step = END / samples;
  for (let i = 1; i <= samples; i++) {
    const dy = elevation(i * step) - elevation((i - 1) * step);
    distances.push(distances[i - 1]! + Math.hypot(FT * step, vertical * dy));
  }
  const length = distances[samples]!;
  const shoulder = length - 47 * 12 * FT;
  let index = 1;
  const at = (distance: number): number => {
    if (distance >= length) return END;
    while (distances[index]! < distance) index++;
    const a = distances[index - 1]!,
      b = distances[index]!;
    return step * (index - 1 + (distance - a) / (b - a));
  };
  let previous = 0,
    previousX = 0;
  for (let row = 0; row < 142; row++) {
    const end = row < 48 ? (shoulder * (row + 1)) / 48 : shoulder + (row - 47) * 6 * FT;
    const seam = row % 2 === 0 ? 0.011 : 0.005;
    const start = at(previous + seam);
    const finish = row === 141 ? END : at(end - (row % 2 === 0 ? 0.005 : 0.011));
    const boundary = row === 141 ? END : at(end);
    for (const sign of [-1, 1]) {
      const edge = section(sign * boundary);
      const p = section(sign * start),
        q = section(sign * finish);
      const base = section(sign * previousX);
      const band = (a: Section, b: Section, weld = 0): void => {
        if (sign > 0) course(out, a, b, row, weld);
        else course(out, b, a, row, weld);
      };
      band(base, p, row % 2 === 0 ? -0.19 : -0.1);
      band(p, q);
      if (row < 141) band(q, edge, 0.055);
    }
    previous = end;
    previousX = boundary;
  }
}

function entrance(out: Builder, sign: number, full: boolean): void {
  const plan = (x: number, z: number): [number, number] => [sign * x, z];
  out.prism("gwaPaving", [plan(96, -14), plan(96, 14), plan(77, 6.5), plan(77, -6.5)], 0, 0.16);
  out.prism("gwaConcrete", [plan(77, -6.5), plan(77, 6.5), plan(56, 4.2), plan(56, -4.2)], 0, 0.025, { shade: 0.36 });
  if (!full) return;
  // The retaining walls flare around the triangular feet.
  for (const side of [-1, 1]) {
    const run: Vec3 = [21 * sign, 0, side * 2.3];
    out.block("gwaCoping", [56 * sign, 0, side * 3.55], run, [0, 0.54, 0], [0, 0, side * 0.65], 0.73);
    out.block("gwaCoping", [56 * sign, 0.54, side * 3.5], run, [0, 0.095, 0], [0, 0, side * 0.78]);
    out.block("gwaCoping", [77 * sign, 0, side * 5.85], [19 * sign, 0, side * 7.5], [0, 0.24, 0], [0, 0, side * 0.65]);
    for (let i = 0; i < 5; i++) {
      const x = 77.5 + 3.76 * i;
      const z = 5.98 + ((x - 77) * 7.5) / 19;
      out.block("gwaConcrete", [x * sign, 0.24, side * z], [2.4 * sign, 0, (side * 2.4 * 7.5) / 19], [0, 0.29, 0], [0, 0, side * 0.4], 0.82);
    }
  }
  out.block("gwaCoping", [56 * sign, 0, -3.55], [0.55 * sign, 0, 0], [0, 0.54, 0], [0, 0, 7.1], 0.68);
  out.block("gwaCoping", [56 * sign, 0.54, -3.5], [0.61 * sign, 0, 0], [0, 0.095, 0], [0, 0, 7]);
  for (let i = 0; i < 12; i++) {
    const x = 56.55 + (i * 20.45) / 12;
    const z = 3.55 + ((x - 56) * 2.3) / 21;
    out.block("gwaPaving", [sign * x, 0.025, -z], [(sign * 20.45) / 12, 0.01, (-2.3 * 20.45) / 252], [0, 0.015 + 0.01 * i, 0], [0, 0, 2 * z], 0.16 + 0.055 * i);
  }
  for (let i = 0; i < 7; i++) {
    out.block("gwaCoping", [sign * (77 + i * 0.37), 0.16, -5.87 - i * 0.14], [sign * 0.37, 0, -0.14], [0, 0.42 - i * 0.06, 0], [0, 0, 3.4], 0.74 + 0.035 * i);
  }
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  if (detail === "full") shell(out);
  else {
    for (let i = -56; i < 56; i++) {
      course(out, section(END * (i / 56)), section(END * ((i + 1) / 56)), -1);
    }
  }
  for (const sign of [-1, 1]) {
    const [ridge, front, back] = section(sign * END);
    if (sign > 0) out.tri("gwaSteel", ridge, back, front);
    else out.tri("gwaSteel", ridge, front, back);
    entrance(out, sign, detail === "full");
  }
  return out.done();
}

export const gatewayArch: Landmark = {
  id: "gateway-arch",
  name: { en: "Gateway Arch", ja: "ゲートウェイ・アーチ" },
  place: { en: "St. Louis, United States", ja: "アメリカ・セントルイス" },
  year: 1965,
  height: HEIGHT,
  heights: { architectural: HEIGHT },
  heightSource: { en: "English Wikipedia: 630 ft (192 m)", ja: "ウィキペディア英語版：630フィート（192m）" },
  at: { lon: -90.1848, lat: 38.6247 },
  turn: 100,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Bev Sykes from Davis, CA, USA (CC BY 2.0), Lewis Hulbert (CC BY-SA 4.0), Vetrenarisisum (CC0), US_Air_Force_060810-F-6701P-001_B-2_Spirit_flies_o (Public domain), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのBev Sykes from Davis, CA, USA（CC BY 2.0）、Lewis Hulbert（CC BY-SA 4.0）、Vetrenarisisum（CC0）、US_Air_Force_060810-F-6701P-001_B-2_Spirit_flies_o（パブリックドメイン）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "The arch follows the design equation, with the inward ridge, steel plate joints, windows and entrances traced from the photographs.",
      ja: "設計の式に沿ってアーチを曲げ、内側の角、ステンレス板の継ぎ目、窓、入り口の形を写真から写し取りました。",
    },
  },
  tags: ["monument", "arch", "st-louis", "united-states"],
  status: "real",
  setting: { surroundings: "grass", light: "flood", lamp: "#ffe3b5" },
  build,
};
