// Turns sheet 15 of the National Park Service drawings of the Statue of Liberty (HAER NY-138, public domain: four measured elevations) into the numbers the model is built from:
// how wide and how deep the figure is at each height, and where every fold line runs on each of its four sides. Writes src/landmarks/liberty-data.ts.
//
//   node scripts/trace-liberty.mjs <sheet-15-of-36.png>
//
// The sheet is on Wikimedia Commons as "North Elevation, East Elevation, South Elevation, West Elevation - Statue of Liberty ... HAER NY,31-NEYO,89- (sheet 15 of 36).png", 14400 x 9600, 8-bit grey.
import { readFileSync, writeFileSync } from "node:fs";
import { inflateSync } from "node:zlib";

const path = process.argv[2];
if (!path) throw new Error("usage: node scripts/trace-liberty.mjs <sheet 15 png>");

function greyPng(file) {
  const bytes = readFileSync(file);
  let at = 8;
  let width = 0;
  let height = 0;
  const data = [];
  while (at < bytes.length) {
    const length = bytes.readUInt32BE(at);
    const type = bytes.toString("ascii", at + 4, at + 8);
    const chunk = bytes.subarray(at + 8, at + 8 + length);
    if (type === "IHDR") {
      width = chunk.readUInt32BE(0);
      height = chunk.readUInt32BE(4);
      if (chunk[8] !== 8 || chunk[9] !== 0 || chunk[12] !== 0) throw new Error("expected an 8-bit grey PNG without interlace");
    }
    if (type === "IDAT") data.push(chunk);
    at += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(data));
  const pixels = Buffer.alloc(width * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (width + 1)];
    const line = raw.subarray(y * (width + 1) + 1, (y + 1) * (width + 1));
    for (let x = 0; x < width; x++) {
      const left = x ? pixels[y * width + x - 1] : 0;
      const up = y ? pixels[(y - 1) * width + x] : 0;
      const corner = x && y ? pixels[(y - 1) * width + x - 1] : 0;
      let guess = 0;
      if (filter === 1) guess = left;
      else if (filter === 2) guess = up;
      else if (filter === 3) guess = (left + up) >> 1;
      else if (filter === 4) {
        const p = left + up - corner;
        const [a, b, c] = [Math.abs(p - left), Math.abs(p - up), Math.abs(p - corner)];
        guess = a <= b && a <= c ? left : b <= c ? up : corner;
      }
      pixels[y * width + x] = (line[x] + guess) & 255;
    }
  }
  return { width, height, pixels };
}

const sheet = greyPng(path);
if (sheet.width !== 14400) throw new Error(`expected the 14400 px wide sheet, got ${sheet.width}`);

// Where each elevation stands on the sheet, in pixels. 41.04 pixels are a metre; row 1909 of a crop is the foot of the figure, 43.49 m above the fort's entrance on the sheet's own height line.
const PER_METRE = 41.04;
const FOOT_ROW = 1909;
const FOOT_HEIGHT = 43.49;
const CROP = { width: 1100, height: 2000 };
const VIEWS = {
  south: { x: 3650, y: 4860 },
  west: { x: 9750, y: 4860 },
  east: { x: 10100, y: 500 },
  north: { x: 3650, y: 500 },
};
const dark = (view, x, y) => sheet.pixels[(view.y + y) * sheet.width + view.x + x] < 140;
const rowOf = (height) => Math.round(FOOT_ROW - (height - FOOT_HEIGHT) * PER_METRE);
const heightOf = (row) => FOOT_HEIGHT + (FOOT_ROW - row) / PER_METRE;

/** A value read off a list of [row, value] points, straight between them. */
function along(points, row) {
  if (row <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [r1, v1] = points[i];
    const [r0, v0] = points[i - 1];
    if (row <= r1) return v0 + ((v1 - v0) * (row - r0)) / (r1 - r0 || 1);
  }
  return points[points.length - 1][1];
}

// The part of a row that belongs to the body and its robe, [left, right]: the raised arm, the tablet and the plinth are left out, because the model makes them on their own.
const WINDOW = {
  south: {
    left: [[700, 455], [750, 430], [800, 420], [860, 350], [1915, 280]],
    right: [[700, 660], [750, 680], [800, 715], [870, 760], [895, 745], [1250, 750], [1300, 790], [1915, 800]],
  },
  west: {
    left: [[700, 640], [760, 600], [800, 560], [880, 500], [1915, 440]],
    right: [[700, 760], [760, 815], [800, 850], [900, 900], [1915, 990]],
  },
};

function extents(name, row) {
  const view = VIEWS[name];
  const from = Math.round(along(WINDOW[name].left, row));
  const to = Math.round(along(WINDOW[name].right, row));
  const lefts = [];
  const rights = [];
  for (let y = row - 4; y <= row + 4; y++) {
    let left = -1;
    let right = -1;
    for (let x = from; x <= to; x++)
      if (dark(view, x, y)) {
        if (left < 0) left = x;
        right = x;
      }
    if (left >= 0) {
      lefts.push(left);
      rights.push(right);
    }
  }
  const middle = (list) => list.sort((a, b) => a - b)[list.length >> 1];
  return [middle(lefts), middle(rights)];
}

/** The middle of a view: the middle of the pedestal's cap, just under the figure. */
function centreOf(name) {
  const view = VIEWS[name];
  let left = CROP.width;
  let right = 0;
  for (let y = 1935; y < 1945; y++)
    for (let x = 60; x < CROP.width - 60; x++)
      if (dark(view, x, y)) {
        left = Math.min(left, x);
        right = Math.max(right, x);
      }
  return (left + right) / 2;
}
const centre = Object.fromEntries(Object.keys(VIEWS).map((name) => [name, centreOf(name)]));

// The body's outline, station by station: height, x of its two sides, z of its front and its back.
const stations = [];
for (let h = 43.6; h <= 71.9; h += 0.35) {
  const row = rowOf(h);
  const [xl, xr] = extents("south", row);
  const [front, back] = extents("west", row);
  stations.push([
    +h.toFixed(2),
    +((xl - centre.south) / PER_METRE).toFixed(2),
    +((xr - centre.south) / PER_METRE).toFixed(2),
    +((centre.west - front) / PER_METRE).toFixed(2),
    +((centre.west - back) / PER_METRE).toFixed(2),
  ]);
}

// The fold lines. Each view keeps one bit for every tenth of a metre of its own picture plane: u to the right as drawn, h upward.
const MAP = { u0: -9, h0: 43.4, cell: 0.09, cols: 223, rows: 345 };
const bitsOf = (name) => {
  const view = VIEWS[name];
  const cx = centre[name];
  const ink = new Uint8Array(CROP.width * CROP.height);
  for (let y = 0; y < CROP.height; y++) {
    let first = -1;
    let last = -1;
    for (let x = 0; x < CROP.width; x++)
      if (dark(view, x, y)) {
        if (first < 0) first = x;
        last = x;
      }
    for (let x = first + 11; x < last - 10; x++) if (dark(view, x, y)) ink[y * CROP.width + x] = 1;
  }
  // the sheet rules level lines across the figure; they are not folds. A row inked most of the way across is one of them: it is replaced by what runs through it.
  const ruled = new Set();
  for (let y = 0; y < CROP.height; y++) {
    let first = -1;
    let last = -1;
    let count = 0;
    for (let x = 0; x < CROP.width; x++)
      if (dark(view, x, y)) {
        if (first < 0) first = x;
        last = x;
        count++;
      }
    if (last - first > 120 && count > (last - first) * 0.6) for (let d = -3; d <= 3; d++) ruled.add(y + d);
  }
  for (const y of [...ruled].sort((a, b) => a - b)) {
    let above = y;
    let below = y;
    while (ruled.has(above)) above--;
    while (ruled.has(below)) below++;
    for (let x = 0; x < CROP.width; x++) ink[y * CROP.width + x] = ink[above * CROP.width + x] && ink[below * CROP.width + x] ? 1 : 0;
  }
  // short strokes (hair-line hatching, lettering, toes) only roughen the cloth: keep the lines long enough to be folds
  const seen = new Uint8Array(ink.length);
  for (let start = 0; start < ink.length; start++) {
    if (!ink[start] || seen[start]) continue;
    const stack = [start];
    const found = [];
    seen[start] = 1;
    let [x0, x1, y0, y1] = [CROP.width, 0, CROP.height, 0];
    while (stack.length) {
      const i = stack.pop();
      found.push(i);
      const x = i % CROP.width;
      const y = (i / CROP.width) | 0;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
      for (let dy = -3; dy <= 3; dy++)
        for (let dx = -3; dx <= 3; dx++) {
          const j = i + dy * CROP.width + dx;
          if (j >= 0 && j < ink.length && ink[j] && !seen[j]) {
            seen[j] = 1;
            stack.push(j);
          }
        }
    }
    if (Math.max(x1 - x0, y1 - y0) < 90) for (const i of found) ink[i] = 0;
  }
  const packed = new Uint8Array(Math.ceil((MAP.cols * MAP.rows) / 8));
  for (let j = 0; j < MAP.rows; j++)
    for (let i = 0; i < MAP.cols; i++) {
      const u = MAP.u0 + i * MAP.cell;
      const h = MAP.h0 + j * MAP.cell;
      const px = Math.round(cx + u * PER_METRE);
      const py = rowOf(h);
      let count = 0;
      for (let y = py - 1; y <= py + 2; y++)
        for (let x = px - 1; x <= px + 2; x++) if (x >= 0 && y >= 0 && x < CROP.width && y < CROP.height) count += ink[y * CROP.width + x];
      if (count >= 2) {
        const n = j * MAP.cols + i;
        packed[n >> 3] |= 1 << (n & 7);
      }
    }
  return Buffer.from(packed).toString("base64");
};

const out = `// Written by scripts/trace-liberty.mjs from the public domain measured drawing HAER NY-138, sheet 15 of 36 (National Park Service). Do not edit by hand.
// Metres. x to the viewer's right facing the statue, z towards the viewer, h above the fort entrance level as the sheet measures it (the statue's feet are at 43.49).

/** The robe's outline station by station: [h, left x, right x, front z, back z]. */
export const STATIONS: readonly (readonly [number, number, number, number, number])[] = [
${stations.map((row) => `  [${row.join(", ")}],`).join("\n")}
];

/** The fold-line maps: one bit for each cell of a view's picture plane, u rightward as that view is drawn and h upward. */
export const FOLD_MAP = { u0: ${MAP.u0}, h0: ${MAP.h0}, cell: ${MAP.cell}, cols: ${MAP.cols}, rows: ${MAP.rows} } as const;

export const FOLDS = {
  south: "${bitsOf("south")}",
  north: "${bitsOf("north")}",
  west: "${bitsOf("west")}",
  east: "${bitsOf("east")}",
} as const;
`;
writeFileSync(new URL("../src/landmarks/liberty-data.ts", import.meta.url), out);
console.log("centres", centre, "stations", stations.length, "top", heightOf(65).toFixed(2));
