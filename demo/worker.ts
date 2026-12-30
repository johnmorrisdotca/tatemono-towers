// Builds a full mesh away from the page, so that the page never freezes while it waits.
import { meshOf } from "../src/index.ts";
import { extensions, sheets } from "../src/mesh.ts";

self.onmessage = (event: MessageEvent<string>): void => {
  const mesh = meshOf(event.data, "full");
  const layout = mesh.groups.map((group) => ({ sheets: sheets.get(group), extensions: extensions.get(group) }));
  const groups = mesh.groups.map((group) => ({
    ...group,
    positions: new Float32Array(group.positions),
    normals: new Float32Array(group.normals),
    shades: new Float32Array(group.shades),
    indices: new Uint32Array(group.indices),
    ...(group.copies ? { copies: new Float32Array(group.copies) } : {}),
  }));
  self.postMessage({ id: event.data, groups, layout }, { transfer: groups.flatMap((group) => [group.positions.buffer, group.normals.buffer, group.shades.buffer, group.indices.buffer, ...("copies" in group ? [(group.copies as unknown as Float32Array).buffer] : [])]) });
};
