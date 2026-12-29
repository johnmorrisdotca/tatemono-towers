// Builds a full mesh, and once the cloudy sky, away from the page, so that the page never freezes while it waits.
import { meshOf } from "../src/index.ts";
import { sky } from "../src/sky.ts";

let clouded = false;

self.onmessage = (event: MessageEvent<string>): void => {
  const groups = meshOf(event.data, "full").groups.map((group) => ({
    ...group,
    positions: new Float32Array(group.positions),
    normals: new Float32Array(group.normals),
    shades: new Float32Array(group.shades),
    indices: new Uint32Array(group.indices),
    ...(group.copies ? { copies: new Float32Array(group.copies) } : {}),
  }));
  self.postMessage({ id: event.data, groups }, { transfer: groups.flatMap((group) => [group.positions.buffer, group.normals.buffer, group.shades.buffer, group.indices.buffer, ...("copies" in group ? [(group.copies as unknown as Float32Array).buffer] : [])]) });
  if (clouded) return;
  clouded = true;
  const radiance = sky(1024, 512, true);
  self.postMessage({ radiance }, { transfer: [radiance.buffer] });
};
