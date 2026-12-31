import type { MaterialName } from "../materials.ts";
import { Builder, type Mesh, type Vec3 } from "../mesh.ts";
import type { Detail, Landmark } from "../types.ts";

const face = "threeGorgesDamFace";
const pier = "threeGorgesDamPier";
const crest = "threeGorgesDamCrest";
const back = "threeGorgesDamBack";
const gate = "threeGorgesDamGate";
const steel = "threeGorgesDamSteel";
const rail = "threeGorgesDamRail";
const road = "threeGorgesDamRoad";
const red = "threeGorgesDamCrane";
const gold = "threeGorgesDamHoist";
const hall = "threeGorgesDamHall";
const roof = "threeGorgesDamRoof";
const glass = "threeGorgesDamGlass";
const rock = "threeGorgesDamRock";
const ledge = "threeGorgesDamLedge";
const brush = "threeGorgesDamBrush";
const wake = "threeGorgesDamWake";
const jet = "threeGorgesDamJet";
const foam = "threeGorgesDamFoam";
const signs = [-1, 1];
const height = 158;
const tau = 2 * Math.PI;
const river = 0.08;
const noise = (i: number) => {
  const n = Math.sin(17.37 * i + 1.36) * 43758.545;
  return n - Math.floor(n);
};

function valley(out: Builder, full: boolean): void {
  out.pane("threeGorgesDamLake", [-568, 110, -47.5], [1136, 0, 0], [0, 0, -134.5]);
  out.pane("threeGorgesDamRiver", [-568, river, 250], [1136, 0, 0], [0, 0, -250]);

  // Beyond the end block the near bank falls away to the turbine hall.
  const section = full
    ? [[-12, 0], [-10, 38], [-8, 40], [-6, 76], [-3, 78], [0, 112], [6, 113],
      [13, 120], [21, 123], [29, 115], [38, 77], [44, 75], [54, 39], [64, 0]] as const
    : [[-12, 0], [0, 112], [21, 123], [44, 75], [64, 0]] as const;
  const fore = full ? 44 : 6;
  const side = fore + (full ? 17 : 2);
  const rear = full ? 64 : 5;
  for (const s of signs) {
    const row = (i: number) => section.map(([d, h], j): Vec3 => {
      const k = i === side + rear ? 0 : s * (i + 1);
      const v = k * 23 + j;
      const swell = 0.12 * Math.sin(k * 0.41) + 0.08 * Math.sin(k * 0.93);
      const r = d * (1 + swell * (d < 0 ? 0.38 : 1 - d / 64));
      const along = Math.min(1, Math.max(0, (i - fore) / (side - fore)));
      const across = Math.max(0, (i - side) / rear);
      const x = (568 + r) * (1 - across);
      const z = i < fore ? 250 - 297.5 * i / fore : -47.5 - along * (134.5 + r);
      const slope = Math.max(0, (250 - z) / 297.5);
      const rise = i >= fore ? 1 : s > 0
        ? 0.12 * slope + 0.88 * Math.max(0, 1 - (z + 47.5) / 68) ** 1.6
        : 0.24 * slope + 0.76 * Math.max(0, 1 - (z + 47.5) / 212);
      const high = h >= 110 ? Math.max(111, h + 22 * swell + 3 * (noise(v) - 0.5))
        : h * (1 + 0.32 * swell + 0.045 * (noise(v) - 0.5));
      const shore = Math.min(1, along * 3);
      const ridge = high > 110 ? high - shore * (high - 110.7) * (s > 0 || across > 0 ? 0.94 : 0.72) : high;
      return [s * x, ridge * rise, z];
    });
    let prev = row(0);
    for (let i = 1; i <= side + rear; i++) {
      const next = row(i);
      for (let j = 1; j < section.length; j++) {
        const a = prev[j - 1]!, b = prev[j]!, c = next[j]!, d = next[j - 1]!;
        const n = noise(83 * i * s + j);
        const shelf = full && [2, 4, 6, 11].includes(j);
        const wooded = j >= (full ? 7 : 2) && j <= (full ? 10 : 3);
        const m = shelf ? ledge : wooded && n > 0.13 ? brush : rock;
        const shade = 0.72 + 0.26 * n;
        out.tri(m, a, s > 0 ? b : c, s > 0 ? c : b, shade);
        out.tri(m, a, s > 0 ? c : d, s > 0 ? d : c, shade * (0.86 + 0.14 * noise(i + j)));
        if (full && m === brush && i > 2 && i <= fore && j < 10) {
          const crown: Vec3 = [a[0], a[1] + 1.5 + 3.5 * n, a[2]];
          const edge = (q: number): Vec3 => {
            const t = tau * (q % 6) / 6;
            const w = 2 + 2.6 * noise(i * s + j + q % 6);
            return [a[0] + w * Math.sin(t), Math.max(0, a[1] - 1.8), a[2] + w * Math.cos(t)];
          };
          for (let q = 0; q < 6; q++) out.tri(brush, crown, edge(q), edge(q + 1), 0.68 + n * 0.32);
        }
      }
      prev = next;
    }
  }
}

type Section = readonly (readonly [number, number])[];

// The upstream wall is plumb. On the river side the spillway rolls over into a steeper slope.
function wall(out: Builder, l: number, r: number, profile: Section, full: boolean): void {
  out.quad(back, [r, 0, -47.5], [l, 0, -47.5], [l, 114, -47.5], [r, 114, -47.5]);
  for (let i = 1; i < profile.length; i++) {
    const [y, z] = profile[i - 1]!, [top, end] = profile[i]!;
    const dy = top - y, dz = end - z;
    out.quad(face, [l, y, z], [r, y, z], [r, top, end], [l, top, end], y >= 82 ? 0.62 : 0.86);
    out.quad(pier, [r, y, z], [r, y, -47.5], [r, top, -47.5], [r, top, end]);
    out.quad(pier, [l, y, -47.5], [l, y, z], [l, top, end], [l, top, -47.5]);
    if (!full) continue;
    const count = Math.round((r - l) / 19);
    const pitch = (r - l) / count;
    for (let j = 0; j < count; j++) {
      const x = l + pitch * j;
      out.pane(face, [x, y, z + 0.038], [0.24, 0, 0], [0, dy, dz], 0.42);
      for (let k = 0; k < 9; k++) {
        const v = x * 7 + k * 19 + i;
        const topAt = k < 4 ? 1 : 0.22 + noise(v) * 0.78;
        const bottom = topAt * noise(v + 1);
        const w = 0.14 + 2.6 * noise(v + 3) ** 3;
        const u = x + 0.25 + noise(v + 2) * (pitch - w - 0.3);
        const point = (a: number, t: number): Vec3 => [a, y + t * dy, z + t * dz + 0.044 + 0.006 * k];
        out.quad(face, point(u, bottom), point(u + w * 0.55, bottom + 0.08 * (topAt - bottom)),
          point(u + w, topAt), point(u, topAt), 0.42 + 0.38 * noise(v + 5));
      }
      if (dy > 15) {
        const t = noise(x + 4) * 0.82;
        out.pane(face, [x + noise(x) * 12, y + t * dy, z + t * dz + 0.11],
          [2 + 4 * noise(x + 2), 0, 0], [0, 2.4, 2.4 * dz / dy], 1.09);
      }
    }
    for (let h = 3; h < dy; h += 3) {
      out.pane(face, [l, y + h, z + dz * h / dy + 0.03], [r - l, 0, 0], [0, 0.08, 0.08 * dz / dy], 0.78);
    }
  }
  if (!full) return;
  for (let x = l; x < r - 1; x += 12) {
    out.pane(back, [x + 0.22, 109, -47.55], [-0.22, 0, 0], [0, 5, 0], 0.46);
  }
}

function discharge(out: Builder, x: number, full: boolean): void {
  const flight = 61 + 17 * noise(x);
  const end = 66 + flight;
  const steps = full ? 20 : 4;
  const strips = full ? 14 : 2;
  const point = (i: number, u: number, layer: number): Vec3 => {
    const t = i / steps;
    const v = noise(319 * u + i * 0.7 + x + layer * 11) - 0.5;
    const f = 1 - t;
    const w = 5.6 + (22 + layer * 4) * t ** 1.4;
    const y = 19 * f + (36 + 11 * noise(x)) * t * f + layer * f * (6 + t * 6);
    return [x + u * w + v * t * 3.8, river + y * (1 - u * u * 0.16 * t) + f * t * 14 * v,
      66 + flight * t + t * (v * 7 - 11 * u * u + 4 * layer)];
  };
  for (const h of full ? [0, 0.56, 1] : [0, 1]) {
    const rows: Vec3[][] = [];
    for (let i = 0; i <= steps; i++) {
      rows.push(Array.from({ length: strips + 1 }, (_, j) => point(i, j * 2 / strips - 1, h)));
    }
    out.skin(h === 0 ? wake : jet, rows, {
      closed: false, flip: h > 0, shade: (i, j) => 0.85 + 0.15 * noise(i + 11 * j + x),
    });
  }
  for (const s of signs) {
    for (let i = 0; i < steps; i++) {
      if (i > steps * 0.36 && i % 3 === 0) continue;
      const a = point(i, s, 0), b = point(i + 1, s, 0);
      const c = point(i + 1, s, 1), d = point(i, s, 1);
      out.quad(jet, a, s > 0 ? d : b, c, s > 0 ? b : d, 0.95);
    }
  }
  const chute = [[19, 24], [34, 20], [48, 16], [56, 16], [66, 19]] as const;
  for (let i = 1; i < chute.length; i++) {
    const [z, y] = chute[i - 1]!, [z1, y1] = chute[i]!;
    out.quad(jet, [x - 5.6, y + 6, z], [x - 5.6, y1 + 6, z1], [x + 5.6, y1 + 6, z1], [x + 5.6, y + 6, z]);
    for (const s of signs) {
      const u = x + s * 5.6;
      const a: Vec3 = [u, y, z], b: Vec3 = [u, y1, z1];
      out.quad(jet, a, s > 0 ? [u, y + 6, z] : b, [u, y1 + 6, z1], s > 0 ? b : [u, y + 6, z]);
    }
  }
  if (full) {
    for (let j = 0; j < 32; j++) {
      const u = -1 + 2 * j / 32;
      const h = 1 + 0.16 * noise(x + j);
      const w = 0.012 + 0.045 * noise(x - j);
      const streak = (i: number, v: number): Vec3 => {
        const [a, b, c] = point(i, u, 1);
        return [a + v * (6 + 24 * i / steps), b + (h - 1) * Math.sin(Math.PI * i / steps), c];
      };
      for (let i = 0; i < steps; i++) {
        if (i > 3 && noise(i + j * 37) < 0.22) continue;
        out.quad(foam, streak(i, 0), streak(i + 1, 0), streak(i + 1, w), streak(i, w * 0.74));
      }
    }
  }

  const surge = (cx: number, cz: number, w: number, d: number, h: number, n: number, m: MaterialName) => {
    const edge = (k: number): Vec3 => {
      const a = tau * (k % n) / n;
      const r = 0.65 + 0.45 * noise(cx + k % n);
      return [cx + w * r * Math.sin(a), river + 0.034, cz + d * r * Math.cos(a)];
    };
    for (let i = 0; i < n; i++) {
      out.tri(m, [cx, h, cz], edge(i), edge(i + 1), 0.87 + 0.13 * noise(cx + i));
    }
  };
  surge(x, end + 30, 67, 64, 0.46, full ? 37 : 9, wake);
  surge(x, end + 9, 46, 41, 5.8, full ? 27 : 9, foam);
  if (!full) return;
  for (let j = 0; j < 145; j++) {
    const v = j * 17 + x;
    const t = noise(v);
    const dz = 89 * t ** 2 - 8;
    const u = (noise(v + 1) - 0.5) * (62 + 81 * t);
    const b = 1 - t;
    surge(x + u, end + dz, 2 + noise(v + 2) * (6 + 7 * b), 4 + 13 * noise(v + 3),
      0.23 + (2 + 12 * noise(v + 4)) * b ** 4, 7, j % 5 ? foam : jet);
  }
}

function spillway(out: Builder, full: boolean): void {
  wall(out, -241.5, 241.5, [[0, 38], [17, 28], [74, -12], [82, -17], [88, -20], [94, -22], [114, -22]], full);
  out.box(pier, [-241.5, 0, 27], [241.5, 15, 66], 0.82, "-y -z");
  const lip = [[28, 21.6], [41, 17.5], [49, 15.7], [56, 15.7], [66, 18.8]] as const;
  for (let i = 1; i < lip.length; i++) {
    const [z, h] = lip[i - 1]!, [z1, h1] = lip[i]!;
    out.quad(face, [-241.5, h, z], [-241.5, h1, z1], [241.5, h1, z1], [241.5, h, z]);
  }
  out.pane(pier, [-241.5, 15, 66], [483, 0, 0], [0, 3.8, 0]);
  for (let i = -11; i <= 11; i++) {
    const x = i * 21;
    const open = [-6, -3, -1, 2, 5].includes(i);
    // The deep outlets run beneath the piers between the upper gates.
    out.box(pier, [x - 4.3, 76, -22.3], [x + 4.3, 114, -8.3], 0.97, "-z +y");
    out.pane(gate, [x - 5.8, 22, 25], [11.6, 0, 0], [0, 12, -8.4], open ? 0.18 : 0.58);
    out.pane(face, [x - 4, 35, 15.48], [8, 0, 0], [0, 39, -27.37], 0.68 + 0.1 * noise(i));
    if (i < 11) {
      const u = x + 10.5;
      out.pane(gate, [u - 6.2, 93.5, -19.8], [12.4, 0, 0], [0, 17.5, 0], 0.75);
      if (full) {
        for (let k = 0; k < 6; k++) {
          const y = 94.5 + 2.85 * k;
          out.rib(steel, [u - 6.2, y, -19.8], [u + 6.2, y, -19.8], 0.41, 0.57, [0, 0, 1]);
        }
        for (const s of signs) {
          out.stick(steel, [u + s * 5.86, 94, -19.25], [u + s * 5.86, 114, -19.25], 0.54);
          out.stick(steel, [u + s * 4, 98, -19.4], [u + s * 4, 105, -10.6], 0.49);
          out.stick(steel, [u + s * 4, 110, -19.4], [u + s * 4, 105, -10.6], 0.49);
        }
        out.stick(gate, [u - 6.3, 105, -10.6], [u + 6.3, 105, -10.6], 0.83);
        out.block(crest, [u - 6.2, 93, -22], [12.4, 0, 0], [0, 1, 0], [0, -1, 3.4]);
      }
    }
    if (full) {
      out.block(pier, [x - 4.3, 76, -11], [8.6, 0, 0], [0, 7, 0], [0, -10, 6]);
      out.pane(pier, [x - 3.65, 80, -8.24], [7.3, 0, 0], [0, 34, 0], 0.87 + 0.1 * noise(i));
      for (const s of signs) {
        out.rib(crest, [x + s * 4, 77, -8.3], [x + s * 4, 114, -8.3], 0.43, 0.36, [0, 0, 1]);
        const u = x + s * 6.8;
        out.block(pier, [u - 1, 21, 24], [2, 0, 0], [0, 14, -9.8], [0, 0, 7.6]);
        out.block(pier, [u - 1, 14.9, 27], [2, 0, 0], [0, 10, 0], [0, -4, 21]);
        out.block(pier, [u - 1, 10.9, 48], [2, 0, 0], [0, 10, 0], [0, 1.6, 18.1]);
        out.rib(pier, [x + s * 4, 76, -13.2], [u, 35, 15.2], 1.1, 1.5, [0, 0.7, 1]);
        const fin = [[17, 28], [74, -12], [82, -17], [88, -20], [94, -22]] as const;
        for (let j = 1; j < fin.length; j++) {
          const [y, z] = fin[j - 1]!, [top, end] = fin[j]!;
          out.block(pier, [x + s * 9.5 - 0.66, y, z - 0.1], [1.32, 0, 0],
            [0, top - y, end - z], [0, 0, 1.95], 0.98);
        }
      }
      out.block(crest, [x - 7.8, 34, 16], [15.6, 0, 0], [0, 2.5, -1.75], [0, 0, 6]);
      if (!open) {
        for (let k = 0; k < 5; k++) {
          out.rib(steel, [x - 5.8, 23 + k * 2.4, 24.3 - k * 1.68], [x + 5.8, 23 + k * 2.4, 24.3 - k * 1.68],
            0.26, 0.38, [0, 0.7, 1]);
        }
      }
    }
    if (open) discharge(out, x, full);
  }
}

function penstock(out: Builder, x: number, full: boolean): void {
  const n = full ? 18 : 4;
  const section = (y: number, z: number, w: number, d: number) =>
    Array.from({ length: n + 1 }, (_, i): Vec3 => {
      const a = Math.PI * (i / n - 0.5);
      return [x + w * Math.sin(a), y, z + d * Math.cos(a)];
    });
  const rows = full ? [
    section(19, 32, 13, 21), section(29, 25, 12.6, 19.6), section(41, 16, 12, 18),
    section(70, -5, 11.7, 17), section(76, -9, 11.7, 16), section(80, -12, 11, 14),
    section(84, -13, 10, 9), section(87, -13, 9, 4), section(88, -13, 8, 0),
  ] : [section(19, 32, 13, 21), section(75, -9, 11, 17), section(88, -13, 8, 0)];
  out.skin(face, rows, { closed: false, shade: (i, j) =>
    0.56 + 0.36 * Math.sin(Math.PI * j / n) + 0.14 * noise(x + j + i * 0.12) });
  if (!full) return;
  for (let i = 1; i < rows.length - 1; i++) {
    const seam = rows[i]!;
    out.skin(face, [seam.map(([a, b, c]): Vec3 => [a, b, c + 0.12]),
      seam.map(([a, b, c]): Vec3 => [a, b + 0.24, c - 0.05])], { closed: false, shade: () => 0.54 });
  }
  for (const s of signs) {
    out.block(pier, [x + s * 12.4 - 1.1, 19, 32], [2.2, 0, 0], [0, 53, -38.87], [0, 0, 6.2]);
    out.stick(rail, [x + s * 12.4, 19, 38.2], [x + s * 12.4, 72, -0.67], 0.34);
    for (let k = 0; k < 4; k++) {
      const y = 22 + k * 13;
      out.block(crest, [x + s * 15.6 - 2.1, y, 47.3 - y * 11 / 15],
        [4.2, 0, 0], [0, 1.2, -0.88], [0, 0, 2.8]);
    }
  }
}

function generator(out: Builder, x: number, full: boolean): void {
  penstock(out, x, full);
  for (let j = -1; j <= 1; j++) {
    const u = x + j * 12.65;
    out.pane(face, [u - 5.4, 87, -12.43], [10.8, 0, 0], [0, 27, 0], 0.43 + 0.17 * noise(u));
    out.pane(pier, [u - 6.33, 82, full ? -7.34 : -12.38], [1.94, 0, 0], [0, 32, 0]);
    if (!full) continue;
    out.block(pier, [u - 6.33, 80, -12.6], [1.94, 0, 0], [0, 34, 0], [0, 0, 5.2], 0.82);
    out.block(pier, [u - 6.33, 70, -5], [1.94, 0, 0], [0, 10, -7.6], [0, 0, 5.2]);
    out.pane(face, [u - 4.39, 111.3, -12.32], [10.71, 0, 0], [0, 2.7, 0], 0.28);
    for (let k = 0; k < 4; k++) {
      const h = 3 + noise(u + k) * 16;
      out.pane(face, [u - 4 + k * 2.5, 111.4 - h, -12.29], [0.2 + noise(u - k), 0, 0], [0, h, 0], 0.34);
    }
    out.pane(gate, [u - 1.3, 98, -12.35], [2.6, 0, 0], [0, 4.4, 0]);
    out.block(crest, [u - 5.4, 97, -12.5], [10.8, 0, 0], [0, 0.9, 0], [0, 0, 4.6]);
    for (const s of signs) {
      out.stick(steel, [u + s * 3.8, 97, -8.4], [u + s * 3.8, 92, -12.6], 0.29);
      out.stick(rail, [u + s * 3.8, 97.9, -8.2], [u + s * 3.8, 99.1, -8.2], 0.11);
    }
    out.stick(rail, [u - 5.4, 99.1, -8.2], [u + 5.4, 99.1, -8.2], 0.12);
  }
  if (!full) return;
  // The transformer gallery runs along the foot of the penstocks, behind the turbine hall.
  for (const s of signs) {
    const u = x + s * 9.5;
    out.block(steel, [u - 6.5, 18, 57], [13, 0, 0], [0, 7, 0], [0, 0, 6]);
    for (let k = 0; k < 9; k++) {
      out.rib(rail, [u - 6 + k * 1.5, 18, 63], [u - 6 + k * 1.5, 24, 63], 0.68, 0.74, [0, 0, 1]);
    }
    for (let k = -1; k <= 1; k++) {
      const a = u + k * 3.8;
      out.tube(gate, [a, 25, 60], [a, 29, 60], 0.64);
      out.stick(steel, [a, 29, 60], [a, 29, 72], 0.25);
      out.stick(steel, [a, 29, 72], [a, 20, 75], 0.25);
    }
    out.stick(rail, [u - 9.5, 18, 54], [u - 9.5, 33, 54], 0.76);
    out.stick(rail, [u - 9.5, 18, 54], [u + 9.5, 33, 54], 0.47);
    out.stick(rail, [u + 9.5, 18, 54], [u - 9.5, 33, 54], 0.47);
    out.stick(steel, [u - 9.5, 33, 54], [u + 9.5, 33, 54], 0.91);
    out.block(roof, [u - 0.6, 37, 74], [1.2, 0, 0], [0, 0.48, 0], [0, 0, 43], 0.65);
    for (let k = 0; k < 9; k++) {
      out.pane(roof, [u - 9.5 + k * 2.1, 37.06, 116.7], [2.08, 0, 0], [0, 0, -43.4], 0.69 + noise(u + k) * 0.28);
    }
    out.block(steel, [u - 2, 37, 83], [4, 0, 0], [0, 0.65, 0], [0, 0, 24]);
    out.block(glass, [u - 1.7, 37.65, 83.5], [3.4, 0, 0], [0, 0.47, 0], [0, 0, 23]);
    for (let k = 0; k <= 5; k++) {
      out.stick(rail, [u - 2, 38.13, 83.5 + 4.6 * k], [u + 2, 38.13, 83.5 + 4.6 * k], 0.21);
      for (const z of [74, 116]) out.block(crest, [u - 9.5 + 3.5 * k, 37, z - 0.36],
        [0.84, 0, 0], [0, 0.57, 0], [0, 0, 0.72]);
    }
    out.block(rail, [u - 9.5, 33.25, 52.6], [19, 0, 0], [0, 0.54, 0], [0, 0, 3.1]);
    out.stick(steel, [u - 9.5, 34.95, 55.6], [u + 9.5, 34.95, 55.6], 0.14);
    for (let k = 0; k < 5; k++) {
      out.stick(rail, [u - 9.5 + k * 3.8, 33.7, 55.6], [u - 9.5 + k * 3.8, 35, 55.6], 0.15);
    }
    out.block(pier, [u - 0.9, 19, 50], [1.8, 0, 0], [0, 12.6, 0], [0, 0, 6.5]);
    out.stick(steel, [u, 31.4, 55], [u, 25, 60], 0.83);
    out.rib(hall, [u - 9.5, 6, 116], [u - 9.5, 35, 116], 1.1, 0.7, [0, 0, 1]);
    for (let k = 0; k < 6; k++) {
      const a = u - 8.65 + k * 2.91;
      out.pane(glass, [a, 27, 116.06], [2.63, 0, 0], [0, 5.6, 0], 0.75 + 0.25 * noise(a));
      out.pane(rail, [a, 30.5, 116.1], [2.63, 0, 0], [0, 0.14, 0]);
      out.pane(hall, [a, 8, 116.04], [0.1, 0, 0], [0, 18.9, 0], 0.69);
    }
    out.pane(steel, [u - 3, 6, 116.12], [6, 0, 0], [0, 8.5, 0]);
    for (let k = 0; k < 12; k++) {
      out.pane(rail, [u - 3, 6.5 + k * 0.65, 116.17], [6, 0, 0], [0, 0.08, 0]);
    }
    out.block(roof, [u - 3.5, 14.5, 116], [7, 0, 0], [0, 0.36, 0], [0, 0, 2.4]);
  }
}

function powerhouse(out: Builder, s: number, full: boolean): void {
  const l = s > 0 ? 252 : -556;
  const r = l + 304;
  wall(out, s > 0 ? 241.5 : -582, s > 0 ? 582 : -241.5,
    [[0, 47.5], [75, -7.5], [82, -12.5], [114, -12.5]], full);
  out.box(pier, [l, 0, 31], [r, 19, 72], 0.85, "-y -z");
  out.box(pier, [l, 0, 68], [r, 6, 135], 0.78, "-y -z");
  out.box(hall, [l, 6, 74], [r, 35, 116], 1, "-y");
  out.box(roof, [l - 0.7, 35, 73], [r + 0.7, 37, 117], 1, "-y");
  out.box(pier, [s * 249 - 4, 0, 34], [s * 249 + 4, 15, 209], 0.87, "-y");
  for (let i = 0; i < 8; i++) generator(out, l + 19 + i * 38, full);
  for (const x of [s * 247, s * 404, s * 555]) {
    out.box(pier, [x - 5.6, 67, -14], [x + 5.6, 123, -0.5], 1, "-z");
    if (!full) continue;
    out.box(crest, [x - 5.85, 122.6, -14.3], [x + 5.85, 123.4, -0.22]);
    out.pane(glass, [x - 2.8, 115, -0.41], [5.6, 0, 0], [0, 4.1, 0]);
    out.rib(rail, [x, 115, -0.4], [x, 119.1, -0.4], 0.24, 0.24, [0, 0, 1]);
    for (let h = 72; h < 115; h += 4) {
      out.pane(pier, [x - 5.6, h, -0.44], [11.2, 0, 0], [0, 0.11, 0], 0.63);
    }
  }
  if (!full) {
    out.pane(glass, [l, 27, 116.1], [304, 0, 0], [0, 5.6, 0]);
    for (let j = 0; j < 8; j++) out.pane(glass, [l + 17 + 38 * j, 37.1, 107], [4, 0, 0], [0, 0, -24]);
    return;
  }
  out.block(crest, [l, 26, 116], [304, 0, 0], [0, 0.7, 0], [0, 0, 1.2]);
  out.block(steel, [l, 33, 116], [304, 0, 0], [0, 0.55, 0], [0, 0, 0.75]);
  for (const z of [120, 131]) out.stick(steel, [l, 6.1, z], [r, 6.1, z], 0.29);
  for (let j = 0; j < 16; j++) {
    const x = l + 19 * j;
    out.pane(gate, [x + 1, 0, 135.07], [17, 0, 0], [0, 4.3, 0]);
    out.pane(roof, [x + 2, 6.05, 131], [15, 0, 0], [0, 0, -9]);
    out.pane(back, [s * 253.04, 0, 43 + j * 8], [0, 0, -s * 0.25], [0, 15, 0]);
    out.pane(back, [s * 244.96, 0, 43 + j * 8], [0, 0, s * 0.25], [0, 15, 0]);
  }
  for (const k of signs) {
    const end = k > 0 ? r : l;
    out.pane(glass, [end + k * 0.05, 27, 95 + k * 18], [0, 0, -k * 36], [0, 6, 0]);
    out.pane(steel, [end + k * 0.05, 6, 95 + k * 5], [0, 0, -k * 10], [0, 13, 0]);
    for (let z = 77; z <= 113; z += 3) {
      out.rib(rail, [end, 27, z], [end, 33, z], 0.29, 0.34, [k, 0, 0]);
    }
    out.box("threeGorgesDamBlue", [end - 0.5, 33, 74], [end + 0.5, 35, 116]);
    out.block(pier, [end - 0.7, 6, 68], [1.4, 0, 0], [0, 23, 0], [0, 0, 6]);
  }
  for (const k of signs) {
    const x = 249 * s + k * 3.6;
    out.stick(rail, [x, 16.15, 46], [x, 16.15, 209], 0.15);
    for (let j = 0; j <= 40; j++) out.stick(steel, [x, 15, 47 + j * 4], [x, 16.2, 47 + j * 4], 0.15);
  }
  for (const z of [141, 173, 205]) out.box(pier, [249 * s - 5, 0, z - 2], [249 * s + 5, 15.5, z + 2]);
  const a = 247 * s;
  // A stair descends beside the divider between the tailrace and the spillway.
  for (let i = 0; i < 180; i++) {
    const y = 69 - i * 0.3, z = -1.6 + i * 0.264;
    out.block(pier, [a - 1.9, y - 4, z], [3.8, 0, 0], [0, 4, 0], [0, 0, 0.34]);
    if (i % 9 === 0) {
      for (const k of signs) out.stick(rail, [a + k * 1.7, y, z], [a + k * 1.7, y + 1.2, z], 0.11);
    }
  }
  for (const k of signs) out.stick(rail, [a + k * 1.7, 70.2, -1.6], [a + k * 1.7, 16.2, 45.92], 0.15);
}

// The end of the powerhouse meets a broad, rain-streaked concrete return.
function abutment(out: Builder, full: boolean): void {
  out.box(back, [556, 0, -47.5], [582.2, 104, 34], 0.91, "-y -x");
  out.box(pier, [553, 0, 29], [584, 106, 37], 0.98, "-y");
  out.box(pier, [572, 0, -46], [584, 115, -40], 0.91, "-y");
  out.box(crest, [556, 104, -8], [583, 106, 32], 1, "-y");
  for (const z of [-3, 10, 25]) {
    out.box(pier, [559, 106, z - 1.6], [579, 117, z + 1.6], 0.87, "-y");
  }
  out.box(crest, [557, 117, -7.5], [582, 120, 29], 0.97, "-y");
  out.box(gate, [582.2, 0, 17], [582.6, 104, 29], 0.7, "-y -x");
  if (!full) return;
  for (let j = 0; j < 8; j++) {
    const z = -39 + 7 * j;
    out.pane(back, [582.29, 0, z], [0, 0, -0.3], [0, 104, 0], 0.37);
    for (let k = 0; k < 12; k++) {
      const v = j * 47 + k;
      const top = k < 9 ? 104 : 69 + 35 * noise(v);
      const bottom = top * (0.09 + 0.87 * noise(v + 11));
      const a = z + 0.52 * k;
      const w = 0.12 + 0.7 * noise(v + 7);
      const x = 582.3 + k * 0.007;
      out.quad(back, [x, bottom, a], [x, bottom + 0.48, a - w * 0.45],
        [x, top, a - w], [x, top, a + 0.1], 0.23 + 0.52 * noise(v + 2));
    }
  }
  for (let j = 0; j < 34; j++) {
    out.pane(back, [582.26, 1 + 3 * j, 17], [0, 0, -57], [0, 0.13, 0], 0.58);
  }
  for (const x of [554, 561, 576, 582]) {
    out.rib(crest, [x, 0, 37], [x, 106, 37], 1.5, 1.1, [0, 0, 1]);
    out.pane(back, [x + 1, 0, 37.06], [0.58, 0, 0], [0, 106, 0], 0.49);
  }
  for (let i = 0; i < 20; i++) {
    const y = 5.2 * i;
    const k = i % 2 ? -1 : 1;
    const z = 23 - k * 5;
    out.block(pier, [582.4, y, z], [2.4, 0, 0], [0, 0.44, 0], [0, 5.2, k * 10], 0.89);
    out.block(pier, [582.4, y + 5.2, z + k * 10 - 1.1], [2.9, 0, 0], [0, 0.47, 0], [0, 0, 2.2]);
    out.stick(rail, [584.75, y + 1.5, z], [584.75, y + 6.7, z + k * 10], 0.13);
    for (let q = 0; q <= 4; q++) out.stick(steel, [584.75, y + q * 1.3 + 0.4, z + k * q * 2.5],
      [584.75, y + q * 1.3 + 1.53, z + k * q * 2.5], 0.13);
  }
  for (const z of [18, 32]) {
    out.box(pier, [552, 106, z - 2], [557, 114, z + 2]);
    out.box(roof, [551.8, 114, z - 2.2], [557.2, 114.4, z + 2.2]);
  }
  for (let i = 0; i < 8; i++) {
    out.block(steel, [557 + 3.2 * i, 116.2, -7.5], [1, 0, 0], [0, 0.8, 0], [0, 0, 36]);
  }
}

function intakes(out: Builder, full: boolean): void {
  const blue = "threeGorgesDamBlue";
  for (const s of signs) {
    for (let j = 0; j < 9; j++) {
      const x = s * (252 + 38 * j);
      out.box(pier, [x - 3.1, 109, -54], [x + 3.1, 120, -47.5], 0.91, "-y +z");
      if (!full) continue;
      out.pane(back, [x + 2.9, 110, -54.05], [-5.8, 0, 0], [0, 1.3, 0], 1.13);
      out.block(crest, [x - 3.3, 119.8, -54.3], [6.6, 0, 0], [0, 0.46, 0], [0, 0, 6.8]);
      for (let k = 0; k < 5; k++) {
        const h = 1 + 8 * noise(x + k);
        out.pane(back, [x + 2.8 - 1.2 * k, 119.8 - h, -54.09],
          [-0.12 - 0.45 * noise(x - k), 0, 0], [0, h, 0], 0.48);
      }
      if (j === 8) continue;
      const u = x + s * 19;
      out.pane(gate, [u + 12, 110, -47.6], [-24, 0, 0], [0, 4, 0], 0.68);
      for (let k = -5; k <= 5; k++) {
        out.rib(pier, [u + k * 2.4, 110, -47.6], [u + k * 2.4, 114, -47.6], 0.41, 0.66, [0, 0, -1]);
      }
      out.block(crest, [u - 15.9, 114, -49], [31.8, 0, 0], [0, 0.8, 0], [0, 0, 1.5]);
    }
  }
  for (const z of [-98, -142]) {
    out.box(back, [440, 109, z - 2], [444, 120, z + 2], 0.88, "-y");
    if (!full) continue;
    out.box(crest, [439.9, 119.85, z - 2.1], [444.1, 120.15, z + 2.1]);
    for (const k of signs) {
      out.pane(pier, [442 + k * 2, 110, z - k * 2.04], [-k * 4, 0, 0], [0, 0.84, 0]);
      out.pane(back, [442 + k * 2.04, 110, z + k * 0.13], [0, 0, -k * 0.26], [0, 10, 0], 0.53);
    }
  }
  for (const z of [-54, -98]) {
    out.box(blue, [440.5, 109.8, z - 43], [443.5, 110.8, z], 0.96, "-y");
    out.box(crest, [440.4, 110.8, z - 43], [443.6, 111.05, z], 1, "-y");
    if (!full) continue;
    for (const s of signs) {
      const x = 442 + 1.44 * s;
      out.stick(rail, [x, 111.94, z], [x, 111.94, z - 43], 0.08);
      for (let j = 0; j < 15; j++) {
        out.stick(steel, [x, 111, z - 3 * j], [x, 112, z - 3 * j], 0.1);
        out.block(gate, [440.45, 110, z - 3 * j - 0.18], [3.1, 0, 0], [0, 0.8, 0], [0, 0, 0.18]);
      }
    }
    for (const v of [z - 3, z - 40]) out.box(blue, [441, 111, v - 0.7], [443, 112.1, v + 0.7]);
  }
}

function crane(out: Builder, x: number, full: boolean, small: boolean): void {
  const scale = small ? 0.46 : 1;
  const portal = !small && Math.abs(x) > 480;
  const y = small ? 6.2 : 120;
  const z = small ? 125.5 : -27.5;
  const p = (u: number, h: number, v: number): Vec3 => [x + u * scale, y + scale * h, z + v * scale];
  const part = (m: MaterialName, u: number, h: number, v: number, w: number, b: number, d: number, shade = 1) =>
    out.block(m, p(u - w / 2, h, v - d / 2), [w * scale, 0, 0], [0, b * scale, 0], [0, 0, d * scale], shade);
  for (const s of signs) {
    for (const k of signs) {
      out.stick(red, p(s * 7, 0, k * 12), p(s * 5.1, 26, k * 12), 1.85 * scale, 2.15 * scale);
      if (!full) continue;
      part(gate, s * 7, 0, k * 12, 4.4, 1.1, 2.4);
      part(red, s * 7, 1.1, k * 12, 4.8, 1.6, 2.7);
      part(gold, s * 8.6, 1.15, k * 12, 1.4, 1.9, 2.8);
      out.stick(red, p(s * 5.5, 20, k * 12), p(s * 5.5, 25.4, k * 5), 0.91 * scale);
      out.stick(red, p(s * 5.5, 20, k * 12), p(s * 5.5, 25.4, k * 18), 0.91 * scale);
    }
    if (full) {
      part(red, 0, 11.6, s * 12, 12.6, 1.1, 1.4);
      part(red, s * 5.7, 24, 0, 1.45, 2, 39, 0.81);
      for (const h of [27.5, 28.2]) {
        out.stick(rail, p(s * 8.2, h, -19.5), p(s * 8.2, h, 19.5), 0.11 * scale);
        out.stick(rail, p(-8.2, h, s * 19.5), p(8.2, h, s * 19.5), 0.11 * scale);
      }
      for (let j = -6; j <= 6; j++) part(red, s * 8.2, 27, j * 3.2, 0.13, 1.3, 0.13);
      for (let j = -2; j <= 2; j++) part(red, j * 4, 27, s * 19.5, 0.13, 1.3, 0.13);
    }
  }
  part(red, 0, 25, 0, 17, 2, 40);
  const cabins = portal ? [[9, 14.8, 14, 7.6], [-13, 7.2, 7, 6.2]] as const
    : [[6, 13, 12, 7.6], [-12, 7.8, 6, 5.4]] as const;
  for (const [v, w, d, h] of cabins) {
    part(red, 0, 27, v, w, h, d);
    if (!full) continue;
    part(red, 0, 27 + h, v, w + 0.4, 0.3, d + 0.4, 0.69);
    for (const s of signs) {
      for (let j = 0; j < 4; j++) {
        const t = (j - 1.5) * 0.24;
        for (const b of h > 6 ? [28.3, 31.6] : [29]) {
          out.pane(glass, p(w * t - s * 0.53, b, v + s * (d / 2 + 0.04)), [s * 1.06 * scale, 0, 0], [0, 1.7 * scale, 0]);
          out.pane(glass, p(s * (w / 2 + 0.04), b, v + t * d + s * 0.48), [0, 0, -s * 0.96 * scale], [0, 1.7 * scale, 0]);
        }
      }
    }
  }
  part(steel, 0, 34.6, 6, 0.29, 3.4, 0.29);
  if (!full) return;
  if (!small) {
    for (const s of signs) {
      part(red, s * 6.7, 2.6, 0, 1.1, 0.93, 24, 0.8);
      out.stick(red, p(s * 6.6, 3, -12), p(s * 5.4, 23, -5), 0.67);
      for (const h of [7, 13, 19]) {
        const u = s * (7 - h * 0.073);
        part(red, u, h, 13.2, 3.4, 0.37, 3.6, 0.84);
        part(rail, u, h + 1.4, 14.8, 3.3, 0.13, 0.13);
        for (const k of signs) part(red, u + k * 1.5, h, 14.8, 0.14, 1.43, 0.14);
      }
    }
  }
  part(red, -5.6, 16, 13.6, 4.2, 4.4, 3.8);
  part(glass, -5.6, 17.8, 15.54, 3.8, 2.1, 0.14);
  part(red, -5.6, 20.4, 13.6, 4.6, 0.27, 4.2);
  for (const s of signs) {
    out.stick(gate, p(s * 1.9, 25, 0), p(s * 0.68, 5, 0), 0.18 * scale);
    out.stick(gate, p(s * 2.3, 25, 0), p(s * 1.1, 5, 0), 0.14 * scale);
    out.stick(red, p(7 + s * 0.62, 2, 13.3), p(5.1 + s * 0.62, 25, 13.3), 0.15 * scale);
  }
  for (let j = 0; j < 40; j++) part(rail, 7 - j * 0.0475, 2 + j * 0.575, 13.3, 1.34, 0.13, 0.14);
  part(gold, 0, 4.2, 0, 3.1, 2.6, 1.9);
  part(gate, 0, 2.8, 0, 0.7, 1.4, 0.7);
  part(gold, 0.43, 2.5, 0, 1.5, 0.5, 0.69);
}

function roadway(out: Builder, full: boolean): void {
  out.box(crest, [-582, 114, -47.5], [582, 120, -7.5]);
  if (full) {
    out.pane(road, [-582, 120.04, -16], [1164, 0, 0], [0, 0, -23]);
    for (const s of signs) {
      const z = -27.5 + s * 19.6;
      out.block(crest, [-582, 120, z - 0.37], [1164, 0, 0], [0, 0.51, 0], [0, 0, 0.74]);
      for (const h of [121, 121.6]) out.stick(rail, [-582, h, z], [582, h, z], 0.14);
      for (let x = -582; x <= 582; x += 3) out.stick(rail, [x, 120.5, z], [x, 121.6, z], 0.125);
      const track = -27.5 + 12 * s;
      out.block(steel, [-582, 120, track - 0.22], [1164, 0, 0], [0, 0.26, 0], [0, 0, 0.44]);
      out.pane(crest, [-582, 120.08, -27.5 + s * 9], [1164, 0, 0], [0, 0, -0.22]);
      for (let x = -580; x < 580; x += 20) {
        out.pane(crest, [x, 114, -27.5 + s * 20.05], [s * 0.16, 0, 0], [0, 6, 0], 0.51);
      }
    }
    out.pane(crest, [-582, 114, -7.43], [1164, 0, 0], [0, 0.66, 0], 0.64);
    for (let x = -580; x < 580; x += 12) out.pane(crest, [x, 120.08, -27.4], [5, 0, 0], [0, 0, -0.24]);
    for (let x = -564; x <= 564; x += 32) {
      out.tube(steel, [x, 120, -43], [x, 128, -43], 0.24);
      out.stick(steel, [x, 127.9, -43], [x, 129, -40], 0.19);
      out.block("threeGorgesDamLamp", [x - 0.37, 128.74, -40.4], [0.74, 0, 0], [0, 0.36, 0], [0, 0, 1.56]);
    }
  }
  for (const x of [-501, -447, -206, -88, 34, 263, 426, 535]) crane(out, x, full, false);
  if (full) for (const x of [-478, -432, 307, 349]) crane(out, x, full, true);
}

function build(detail: Detail): Mesh {
  const out = new Builder();
  const full = detail === "full";
  valley(out, full);
  spillway(out, full);
  for (const s of signs) powerhouse(out, s, full);
  abutment(out, full);
  intakes(out, full);
  roadway(out, full);
  return out.done();
}

export const threeGorgesDam: Landmark = {
  id: "three-gorges-dam",
  name: { en: "Three Gorges Dam", ja: "三峡ダム" },
  place: { en: "China", ja: "中国" },
  year: 2003,
  height,
  heights: { architectural: 181 },
  heightSource: {
    en: "English Wikipedia gives 181 m from bedrock. The crest is 120 m above the lower river and the crane tips are estimated at 158 m.",
    ja: "ウィキペディア英語版によると、岩盤からの高さは181mです。下流の川面からダムの上までが120mで、クレーンの先までは推定158mです。",
  },
  at: { lon: 0, lat: 0 },
  turn: 115,
  shape: {
    licence: { en: "Drawn for this package (MIT) from photographs", ja: "写真をもとに、このパッケージ用に作成（MITライセンス）" },
    credit: {
      en: "Traced from photographs by Source file: Le Grand Portage Derivative work: Rehman (CC BY 2.0), allen watkin from London, UK (CC BY-SA 2.0), lienyuan lee (CC BY 3.0), Richardelainechambers at English Wikipedia (CC BY-SA 3.0), Dan Kamminga from Haarlem, Netherlands (CC BY-SA 2.0), Wikimedia Commons; sizes from English Wikipedia",
      ja: "ウィキメディア・コモンズのSource file: Le Grand Portage Derivative work: Rehman（CC BY 2.0）、allen watkin from London, UK（CC BY-SA 2.0）、lienyuan lee（CC BY 3.0）、Richardelainechambers at English Wikipedia（CC BY-SA 3.0）、Dan Kamminga from Haarlem, Netherlands（CC BY-SA 2.0）の写真をなぞりました。寸法はウィキペディア英語版から取りました。",
    },
    basedOn: {
      en: "I followed the central spillway, the powerhouses on both sides and the red cranes in the photographs and estimated the height above the river.",
      ja: "写真を見ながら、中央の放水口と両側の発電所、赤いクレーンの形をなぞり、川面からの高さを見積もりました。",
    },
  },
  tags: ["dam", "hydroelectric", "yangtze", "china"],
  setting: { surroundings: "rock", light: "flood", lamp: "#ffe0af" },
  build,
};
