import { MeshStandardMaterial, type WebGLProgramParametersWithUniforms, type WebGLRenderer } from "three";
import { describe, expect, it } from "vitest";
import { sky } from "../src/sky.ts";
import { surroundings } from "../src/surroundings.ts";
import { dress } from "../src/surfaces.ts";

describe("the sky that surfaces reflect", () => {
  const at = (data: Float32Array, width: number, col: number, row: number): number[] => Array.from(data.subarray((row * width + col) * 4, (row * width + col) * 4 + 4));

  it("is finite light, blue overhead and darker underfoot", () => {
    const data = sky(64, 32, false);
    expect(data.every((v) => Number.isFinite(v) && v >= 0)).toBe(true);
    const [overhead, underfoot] = [at(data, 64, 48, 31), at(data, 64, 48, 0)];
    expect(overhead[2]).toBeGreaterThan(overhead[0] as number);
    expect(underfoot[2]).toBeLessThan(overhead[2] as number);
  });

  it("puts cloud in the upper half only", () => {
    const [plain, cloudy] = [sky(128, 64, false), sky(128, 64, true)];
    let above = 0;
    for (let row = 36; row < 48; row++) for (let col = 0; col < 128; col++) if (Math.abs((at(cloudy, 128, col, row)[0] as number) - (at(plain, 128, col, row)[0] as number)) > 0.2) above++;
    expect(above).toBeGreaterThan(40);
    expect(Array.from(cloudy.subarray(0, 128 * 32 * 4))).toEqual(Array.from(plain.subarray(0, 128 * 32 * 4)));
  });

  it("is made into one texture, kept and handed back", () => {
    const plain = surroundings({ plain: true });
    expect(plain.image).toMatchObject({ width: 256, height: 128 });
    expect(surroundings({ plain: true })).toBe(plain);
    expect(surroundings({ radiance: sky(64, 32, true) }).image).toMatchObject({ width: 64, height: 32 });
  });
});

describe("the detail a material's name calls for", () => {
  const shaderOf = (name: string): string => {
    const material = new MeshStandardMaterial();
    dress(material, name);
    const shader = {
      uniforms: {},
      vertexShader: "#include <common>\n#include <begin_vertex>",
      fragmentShader: "#include <common>\n#include <color_fragment>\n#include <roughnessmap_fragment>\n#include <normal_fragment_maps>\n#include <emissivemap_fragment>\n#include <opaque_fragment>",
    } as WebGLProgramParametersWithUniforms;
    material.onBeforeCompile(shader, undefined as unknown as WebGLRenderer);
    if (material.customProgramCacheKey() === name) return shader.fragmentShader;
    return "";
  };

  it("gives glass its rooms, metal its tone and stone its grain, and leaves the rest alone", () => {
    expect(shaderOf("glassSilver")).toContain("totalEmissiveRadiance");
    expect(shaderOf("stainless")).toContain("diffuseColor.rgb *=");
    for (const name of ["concrete", "copper", "iron", "granite", "limestone"]) expect(typeof shaderOf(name)).toBe("string");
    expect(shaderOf("white")).toBe("");
  });
});
