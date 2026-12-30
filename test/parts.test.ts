import { describe, expect, it } from "vitest";
import { boundsOf, Builder, flatten, type Mesh, triangleCount } from "../src/mesh.ts";
import { arcade, archHead, archWall } from "../src/parts/arch.ts";
import { column } from "../src/parts/column.ts";
import { curve, dome } from "../src/parts/dome.ts";
import { figure, minaret, terraces } from "../src/parts/monument.ts";
import type { Detail } from "../src/types.ts";

const built = (make: (out: Builder, detail: Detail) => void, detail: Detail = "full"): Mesh => {
  const out = new Builder();
  make(out, detail);
  return flatten(out.done());
};

/** Triangles wound against their own normals. */
function backwards(mesh: Mesh): number {
  let wrong = 0;
  for (const group of mesh.groups)
    for (let i = 0; i < group.indices.length; i += 3) {
      const at = (k: number): number[] => group.positions.slice(group.indices[i + k]! * 3, group.indices[i + k]! * 3 + 3);
      const [p, q, r] = [at(0), at(1), at(2)];
      const u = q.map((v, j) => v - p[j]!);
      const w = r.map((v, j) => v - p[j]!);
      const face = [u[1]! * w[2]! - u[2]! * w[1]!, u[2]! * w[0]! - u[0]! * w[2]!, u[0]! * w[1]! - u[1]! * w[0]!];
      if (face.reduce((sum, v, j) => sum + v * group.normals[group.indices[i]! * 3 + j]!, 0) < -1e-9) wrong++;
    }
  return wrong;
}

const MAKERS: Record<string, (out: Builder, detail: Detail) => void> = {
  dome: (out, detail) => dome(out, "marble", curve([[5, 0], [6, 3], [3, 7], [0, 9]]), 0, 0, detail, { ribs: { material: "gilt", count: 16, width: 0.2, depth: 0.2 }, lobes: { count: 8, depth: 0.2, twist: 1 } }),
  column: (out, detail) => column(out, "marble", [0, 0, 0], 9, 0.6, detail, { order: "corinthian" }),
  arch: (out, detail) => archWall(out, "marble", [-4, 0, 0], [4, 0, 0], { kind: "keel", width: 5, spring: 4, rise: 3, top: 9, depth: 1, back: "opening", moulding: { material: "marble", width: 0.2, depth: 0.1 } }, detail),
  minaret: (out, detail) => minaret(out, "marble", 0, 0, detail, { shaft: [[2, 0], [1.6, 9]], galleries: [{ y: 6, out: 0.6, rail: 1 }], cap: [[1.6, 9], [0, 12]] }),
  terraces: (out) => terraces(out, "marble", [{ half: 5, lean: 1, from: 0, to: 2 }, { half: 3, from: 2, to: 4 }]),
  figure: (out, detail) => figure(out, "marble", [0, 0, 0], 3, 0, detail, "raised"),
};

describe.each(Object.entries(MAKERS))("%s", (_, make) => {
  it("is wound outward, stands on its foot and is lighter in the light form", () => {
    const full = built(make);
    expect(triangleCount(full)).toBeGreaterThan(0);
    expect(backwards(full)).toBeLessThanOrEqual(triangleCount(full) * 0.02);
    expect(boundsOf(full).min[1]).toBeGreaterThanOrEqual(-0.11);
    expect(triangleCount(built(make, "light"))).toBeLessThanOrEqual(triangleCount(full));
  });
});

describe("the head of an arch", () => {
  it("runs from one spring over the crown to the other", () => {
    for (const kind of ["round", "pointed", "keel", "horseshoe", "ogee"] as const) {
      const head = archHead(kind, 4, 3);
      const crown = head[(head.length - 1) / 2]!;
      expect(crown[0]).toBeCloseTo(0);
      expect(crown[1]).toBeCloseTo(kind === "round" ? 2 : 3);
      expect(head[0]![0]).toBeCloseTo(-head.at(-1)![0]);
    }
  });

  it("lays one bay between each two points", () => {
    const mesh = built((out) => arcade(out, "marble", [[0, 0, 0], [4, 0, 0], [8, 0, 0]], { width: 2, spring: 3, top: 6, depth: 0.5 }, "full"));
    expect(boundsOf(mesh).max[0]).toBeCloseTo(8);
  });
});
