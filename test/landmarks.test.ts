import { describe, expect, it } from "vitest";
import { continentOf } from "../src/continents.ts";
import { boundsOf, flatten, LANDMARKS, landmarkOf, type Mesh, meshOf, PERSON, svgGroupOf, svgOf, triangleCount } from "../src/index.ts";
import { objectOf } from "../src/three.ts";

const ALL = [...LANDMARKS, PERSON];

/** The share of triangles wound against their own normals: those are seen from the wrong side. */
function backwards(mesh: Mesh): number {
  let wrong = 0;
  for (const group of flatten(mesh).groups)
    for (let i = 0; i < group.indices.length; i += 3) {
      const [a, b, c] = [group.indices[i]!, group.indices[i + 1]!, group.indices[i + 2]!];
      const at = (k: number): number[] => group.positions.slice(k * 3, k * 3 + 3);
      const [p, q, r] = [at(a), at(b), at(c)];
      const u = q.map((v, j) => v - p[j]!);
      const w = r.map((v, j) => v - p[j]!);
      const face = [u[1]! * w[2]! - u[2]! * w[1]!, u[2]! * w[0]! - u[0]! * w[2]!, u[0]! * w[1]! - u[1]! * w[0]!];
      const normal = [0, 1, 2].map((j) => group.normals[a * 3 + j]! + group.normals[b * 3 + j]! + group.normals[c * 3 + j]!);
      if (face[0]! * normal[0]! + face[1]! * normal[1]! + face[2]! * normal[2]! < -1e-9) wrong++;
    }
  return wrong / triangleCount(flatten(mesh));
}

describe.each(ALL)("$id", (landmark) => {
  it("is named in English and Japanese, with its sources", () => {
    for (const words of [landmark.name, landmark.place, landmark.heightSource, landmark.shape.credit, landmark.shape.basedOn]) {
      expect(words.en).not.toBe("");
      expect(words.ja).not.toBe("");
    }
    expect(landmark.shape.licence).not.toBe("");
  });

  it.each(["full", "light"] as const)("is one piece from the ground to the tip, with nothing floating (%s)", (detail) => {
    const spans: [number, number][] = [];
    for (const group of flatten(meshOf(landmark.id, detail)).groups)
      for (let i = 0; i < group.indices.length; i += 3) {
        const ys = [0, 1, 2].map((k) => group.positions[group.indices[i + k]! * 3 + 1]!);
        spans.push([Math.min(...ys), Math.max(...ys)]);
      }
    let top = 0.3;
    for (const [low, high] of spans.sort((a, b) => a[0] - b[0])) {
      expect(low).toBeLessThanOrEqual(top + 0.3);
      top = Math.max(top, high);
    }
  });

  it.each(["full", "light"] as const)("stands on the ground at its true height (%s)", (detail) => {
    const mesh = meshOf(landmark.id, detail);
    const { min, max } = boundsOf(mesh);
    expect(min[1]).toBeGreaterThanOrEqual(-0.01);
    expect(min[1]).toBeLessThan(0.3);
    expect(max[1]).toBeCloseTo(landmark.height, 1);
    for (const group of mesh.groups) expect(group.positions.every(Number.isFinite) && group.normals.every(Number.isFinite)).toBe(true);
    expect(backwards(mesh)).toBeLessThan(0.02);
  });

  it("says whether it is real, to come, cancelled or from a story", () => {
    const { status, statusNote, from, lost } = landmark;
    expect(["real", "future", "cancelled", "fictional"]).toContain(status);
    if (status !== "real" || lost !== undefined) expect([statusNote?.en, statusNote?.ja].every(Boolean)).toBe(true);
    if (status === "fictional") expect([from?.en, from?.ja].every(Boolean)).toBe(true);
    if (landmark.year !== 0) expect(continentOf(landmark)).toBeDefined();
  });

  it("is far lighter in the light form", () => {
    expect(triangleCount(flatten(meshOf(landmark.id, "light")))).toBeLessThan(triangleCount(flatten(meshOf(landmark.id, "full"))));
  });

  it("draws to scale as SVG", () => {
    const drawing = svgOf(landmark.id, { unit: 2, detail: "light", margin: 0 });
    expect(drawing.svg.startsWith("<svg ")).toBe(true);
    expect(drawing.svg).toContain("<path ");
    expect(drawing.svg).not.toContain("NaN");
    expect(drawing.height).toBeGreaterThanOrEqual(Math.floor(landmark.height * 2) - 1);
    expect(drawing.height).toBeLessThanOrEqual(Math.ceil(landmark.height * 2) + 1);
  });

  it("falls under one of the kinds the page filters by, unless it is there for scale", () => {
    expect(landmark.tags.some((tag) => ["tower", "skyscraper", "monument", "dam", "scale"].includes(tag))).toBe(true);
  });

  it("has its place on the Earth and the way it faces, unless it is no one real place", () => {
    const { at, turn, year, status } = landmark;
    if (year === 0 && (status !== "cancelled" || !at)) {
      expect(at).toBeUndefined();
      expect(turn).toBeUndefined();
      return;
    }
    expect(Math.abs(at!.lon)).toBeLessThanOrEqual(180);
    expect(Math.abs(at!.lat)).toBeLessThanOrEqual(90);
    expect(turn).toBeGreaterThanOrEqual(0);
    expect(turn).toBeLessThan(360);
  });

  it("stands on the point it is placed on", () => {
    const drawing = svgGroupOf(landmark.id, { x: 500, y: 900, unit: 2, detail: "light" });
    expect(drawing.left + drawing.right).toBeCloseTo(drawing.width, 5);
    expect(drawing.left).toBeGreaterThan(0);
    expect(drawing.right).toBeGreaterThan(0);
  });

  it("builds as a three.js object", () => {
    const object = objectOf(landmark.id, "light");
    expect(object.name).toBe(landmark.id);
    // one object for each material, and the lamps of a tall one beside them
    expect(object.children.filter((child) => child.name !== "warning-lamps").length).toBe(meshOf(landmark.id, "light").groups.length);
  });
});

describe("the list", () => {
  it("runs from the shortest to the tallest", () => {
    const heights = LANDMARKS.map((one) => one.heights?.architectural ?? one.height);
    expect(heights).toEqual([...heights].sort((a, b) => a - b));
  });

  it("refuses a name it does not hold", () => {
    expect(() => landmarkOf("leaning-tower")).toThrow("leaning-tower");
  });
});

describe("small drawings", () => {
  it("draws the tower for a line-up 300 pixels high in under 170 kB", () => {
    expect(svgOf("eiffel-tower", { unit: 300 / 330 }).svg.length).toBeLessThan(170_000);
  });

  it("draws the light model unless the full one is asked for, however large the drawing", () => {
    const small = svgOf("burj-khalifa", { unit: 1 }).svg;
    expect(small).toBe(svgOf("burj-khalifa", { unit: 1, detail: "light" }).svg);
    expect(small.length).toBeLessThan(200_000);
    expect(svgOf("burj-khalifa", { unit: 1, detail: "full" }).svg.length).toBeGreaterThan(small.length * 3);
  });
});
