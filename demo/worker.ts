// Builds a full mesh away from the page, so that the page never freezes while it waits.
import { meshOf } from "../src/index.ts";

self.onmessage = (event: MessageEvent<string>): void => {
  const groups = meshOf(event.data, "full").groups.map((group) => ({
    ...group,
    positions: new Float32Array(group.positions),
    normals: new Float32Array(group.normals),
    shades: new Float32Array(group.shades),
    indices: new Uint32Array(group.indices),
  }));
  self.postMessage({ id: event.data, groups }, { transfer: groups.flatMap((group) => [group.positions.buffer, group.normals.buffer, group.shades.buffer, group.indices.buffer]) });
};
