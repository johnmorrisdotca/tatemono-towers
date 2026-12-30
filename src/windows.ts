import { extensions, type Group, type Mesh, sheets } from "./mesh.ts";
import { hasWindows } from "./surfaces.ts";

// Count whole panes where there are frames. For a sheet, measure its width
// where it crosses the middle of each floor, including sloping and cut edges.
export function measureWindows(mesh: Mesh, top = Infinity, boxes?: (part: Group, centres: Float32Array) => void): { columns: number; floors: number; height: number } | undefined {
  const rows = new Map<number, number>();
  const add = (y: number, count: number): void => {
    const row = Math.round(y * 100);
    rows.set(row, (rows.get(row) ?? 0) + count);
  };
  let height = 0;
  for (const part of mesh.groups) {
    const { material, copies, positions, indices, normals } = part;
    if (!hasWindows(material)) continue;
    const small = material === "chryslerGlass";
    const pitch = small ? 3.4 : 4.2;
    const bay = small ? 2.4 : 1.65;
    const last = small ? Infinity : Math.floor(top / pitch);
    if (copies) {
      const sheet = new Set(sheets.get(part));
      for (let i = 0; i < copies.length; i += 13) {
        const sill = copies[i + 10]!;
        const rise = copies[i + 4]!;
        if ((!small && sill > top) || rise <= 0) continue;
        const width = Math.hypot(copies[i]!, copies[i + 2]!);
        const continuous = sheet.has(i / 13) || indices.length !== 6;
        const count = continuous ? Math.max(1, Math.round(width / bay)) : 1;
        const floors = continuous ? Math.max(1, Math.round(rise / pitch)) : 1;
        height = Math.max(height, sill + rise);
        for (let f = 0; f < floors; f++) {
          add(sill + (f + 0.5) * rise / floors, count);
        }
      }
      continue;
    }
    let centres: Float32Array | undefined;
    const extra = new Map(extensions.get(part)?.map((edge) => [edge.first, edge] as const));
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i]! * 3, b = indices[i + 1]! * 3, c = indices[i + 2]! * 3;
      const edge = extra.get(i);
      if (edge) {
        if (boxes) {
          centres ??= new Float32Array(positions.length / 3 * 4);
          for (const vertex of [a, b, c]) centres.set([...edge.centre, edge.rise], vertex / 3 * 4);
        }
        continue;
      }
      // A thin box has six faces in order. Its two broad faces are one window.
      if (normals[a + 2] === 1 && normals[a + 14] === -1 && normals[a + 24] === 1 &&
          normals[a + 36] === -1 && normals[a + 49] === 1 && normals[a + 61] === -1 &&
          indices[i + 35] === indices[i]! + 23) {
        const dx = positions[c]! - positions[a]!, dz = positions[a + 2]! - positions[a + 14]!;
        const low = positions[a + 1]!, high = positions[c + 1]!;
        if (Math.min(dx, dz) < 0.1 && Math.max(dx, dz) > 0.1 && high > low) {
          const y = (low + high) / 2;
          if (low <= top) {
            add(y, 1);
            height = Math.max(height, high);
          }
          if (boxes) {
            centres ??= new Float32Array(positions.length / 3 * 4);
            for (let p = a / 3 * 4; p < a / 3 * 4 + 96; p += 4) {
              centres[p] = positions[a]! + dx / 2;
              centres[p + 1] = y;
              centres[p + 2] = positions[a + 2]! - dz / 2;
              centres[p + 3] = high - low;
            }
          }
          i += 33;
          continue;
        }
      }
      const low = Math.min(positions[a + 1]!, positions[b + 1]!, positions[c + 1]!);
      const high = Math.max(positions[a + 1]!, positions[b + 1]!, positions[c + 1]!);
      if (high <= low || low >= (last + 1) * pitch) continue;
      height = Math.max(height, Math.min(high, (last + 1) * pitch));
      for (let row = Math.floor(low / pitch); row * pitch < high && row <= last; row++) {
        const y = (Math.max(low, row * pitch) + Math.min(high, (row + 1) * pitch)) / 2;
        let x = 0, z = 0;
        for (let k = 0; k < 3; k++) {
          const p = indices[i + k]! * 3, q = indices[i + (k + 1) % 3]! * 3;
          const start = positions[p + 1]!, end = positions[q + 1]!;
          if ((start > y) === (end > y)) continue;
          const t = (y - start) / (end - start);
          const sign = start < end ? 1 : -1;
          x += sign * (positions[p]! + t * (positions[q]! - positions[p]!));
          z += sign * (positions[p + 2]! + t * (positions[q + 2]! - positions[p + 2]!));
        }
        add((row + 0.5) * pitch, Math.hypot(x, z) / bay);
      }
    }
    if (centres) boxes?.(part, centres);
  }
  if (!rows.size || height <= 0) return undefined;
  // Doors, windows and balcony panels on one storey can have different centres.
  let floors = 0, columns = 0, start = -Infinity, width = 0;
  for (const [row, count] of [...rows].sort(([a], [b]) => a - b)) {
    if (row - start > 140) {
      floors++;
      start = row;
      width = 0;
    }
    width += count;
    columns = Math.max(columns, width);
  }
  return { columns: Math.max(1, Math.round(columns)), floors, height };
}
