import { readFileSync } from "node:fs";
import { Matrix4, Mesh, type MeshStandardMaterial, PerspectiveCamera, Scene, Texture, Vector3, type WebGLProgramParametersWithUniforms, type WebGLRenderer, InstancedMesh } from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readMood, writeMood } from "../demo/code.ts";
import { LANDMARKS, meshOf } from "../src/index.ts";
import { createPlace, createSky, HOUR, HOURS, loadPhotoSky, objectOf, PHOTO_SKIES, photoFor, readHdr, TIMES, warningLamps, WEATHERS } from "../src/three.ts";

// the two things of a sky that need a graphics chip stand in for themselves
vi.mock("three", async (original) => {
  const three = await original<typeof import("three")>();
  class Cube {
    texture = new three.Texture();
    dispose(): void {}
  }
  class Capture {
    update(): void {}
  }
  class Filter {
    fromCubemap(_: unknown, into?: { texture: Texture; dispose(): void }): { texture: Texture; dispose(): void } {
      return into ?? { texture: new three.Texture(), dispose() {} };
    }
    dispose(): void {}
  }
  return { ...three, WebGLCubeRenderTarget: Cube, CubeCamera: Capture, PMREMGenerator: Filter };
});

const renderer = (): WebGLRenderer => ({ toneMappingExposure: 1, autoClear: true, render: vi.fn() }) as unknown as WebGLRenderer;
const sky = (name: string): Uint8Array => new Uint8Array(readFileSync(new URL(`../demo/skies/${name}.hdr`, import.meta.url)));

/** The shader a material ends up with, run over the lines it looks for. */
const compiled = (material: MeshStandardMaterial): string => {
  const shader = {
    uniforms: {},
    vertexShader: "#include <common>\n#include <begin_vertex>",
    fragmentShader: "#include <common>\n#include <color_fragment>\n#include <roughnessmap_fragment>\n#include <normal_fragment_maps>\n#include <emissivemap_fragment>\n#include <opaque_fragment>",
  } as unknown as WebGLProgramParametersWithUniforms;
  material.onBeforeCompile(shader, undefined as unknown as WebGLRenderer);
  return shader.fragmentShader;
};

afterEach(() => vi.unstubAllGlobals());

describe("the sky", () => {
  it("sets the hour every shader reads, for each weather and time", () => {
    const output = renderer();
    const above = createSky(output);
    const scene = new Scene();
    scene.add(above.dome, above.sun);
    above.aim(new Vector3(0, 100, 0), 200);
    for (const weather of WEATHERS)
      for (const time of TIMES) {
        above.set({ weather, time });
        expect(HOUR.sun.value.length()).toBeCloseTo(1);
        expect(HOUR.lamps.value).toEqual(time === "day" || time === "golden" ? 0 : expect.any(Number));
      }
    above.set({ time: "night", lamps: false, brightness: 5 });
    expect(HOUR.lamps.value).toBe(0);
    expect(output.toneMappingExposure).toBe(2);
    above.drift(1);
    above.air(output, new PerspectiveCamera(), new Texture());
    expect(output.render).toHaveBeenCalledOnce();
    expect(output.autoClear).toBe(true);
    above.dispose();
  });

  it("takes a photograph's sun, colours and lamps", async () => {
    vi.stubGlobal("fetch", async (address: string) => new Response(sky(address.split("/").at(-1)!.replace(/\..*/, "")) as Uint8Array<ArrayBuffer>));
    vi.stubGlobal("createImageBitmap", async () => ({ width: 4096, height: 1194 }));
    const above = createSky(renderer(), { sunAzimuth: 30 });
    for (const weather of WEATHERS)
      for (const time of TIMES) {
        const photo = await loadPhotoSky("/skies", photoFor(weather, HOURS[time]));
        above.set({ weather, time, photo });
        expect(HOUR.night.value).toBe(PHOTO_SKIES[photo.name].night);
      }
    for (const hour of [0, 6, 7, 17, 18.5, 23]) expect(Object.keys(PHOTO_SKIES)).toContain(photoFor("clouds", hour));
    above.set({ photo: undefined });
    above.dispose();
  });

  it("says which photograph would not come", async () => {
    vi.stubGlobal("fetch", async () => new Response("", { status: 404 }));
    await expect(loadPhotoSky("/skies", "clear")).rejects.toThrow("/skies/clear.");
  });

  it("reads the high-range pictures the demo serves", () => {
    for (const name of Object.keys(PHOTO_SKIES)) {
      const map = readHdr(sky(name));
      expect(map.image.width).toBe(2 * map.image.height);
    }
    expect(() => readHdr(new TextEncoder().encode("#?RADIANCE\n\n+X 1 -Y 1\n"))).toThrow();
    expect(() => readHdr(new TextEncoder().encode("#?RADIANCE\n\n-Y 1 +X 8\nabcd"))).toThrow();
  });
});

describe("the place", () => {
  const instances = (object: { children: unknown[] }): InstancedMesh[] => object.children.filter((child): child is InstancedMesh => child instanceof InstancedMesh);
  const state = (object: { children: unknown[] }): string => instances(object).map((mesh) => Array.from(mesh.instanceMatrix.array, (v) => v.toFixed(2)).join()).join("|");

  it("is the same city for the same seed, and clears the way to the middle", () => {
    const place = createPlace({ clear: 40, height: 500, surroundings: "waterfront" });
    expect(state(place.object)).toBe(state(createPlace({ clear: 40, height: 500, surroundings: "waterfront" }).object));
    const built = state(place.object);
    place.clearFor({ x: 0, y: 2, z: 600 });
    expect(state(place.object)).not.toBe(built);
    // and puts it all back when the viewer is far above
    place.clearFor({ x: 0, y: 100_000, z: 9000 });
    expect(state(place.object)).toBe(built);
    for (const child of place.object.children) if (child instanceof Mesh) expect(compiled(child.material as MeshStandardMaterial).length).toBeGreaterThan(0);
    place.dispose();
    expect(place.object.children).toHaveLength(0);
  });

  it("builds every kind of surroundings the same way twice, and takes it down", () => {
    for (const { surroundings } of LANDMARKS.map((one) => one.setting!)) {
      const place = createPlace({ clear: 30, height: 60, surroundings });
      expect(place.object.children.length, surroundings).toBeGreaterThan(0);
      // a phone draws all of it, so it keeps to its budget
      let triangles = 0;
      place.object.traverse((part) => {
        if (!(part instanceof Mesh)) return;
        const points = part.geometry.index ?? part.geometry.getAttribute("position");
        triangles += (points.count / 3) * (part instanceof InstancedMesh ? part.count : 1);
      });
      expect(triangles, surroundings).toBeLessThan(60_000);
      expect(state(place.object), surroundings).toBe(state(createPlace({ clear: 30, height: 60, surroundings }).object));
      place.clearFor({ x: 0, y: 2, z: 300 });
      for (const child of place.object.children) if (child instanceof Mesh) compiled(child.material as MeshStandardMaterial);
      place.dispose();
      expect(place.object.children).toHaveLength(0);
    }
  });

  it("stands a low thing inland too", () => {
    const place = createPlace({ clear: 8, height: 30 });
    const counted = instances(place.object).reduce((sum, mesh) => sum + mesh.count, 0);
    expect(counted).toBeGreaterThan(100);
    place.clearFor({ x: 0, y: 2, z: 0 });
    const first = new Matrix4();
    instances(place.object)[0]!.getMatrixAt(0, first);
    expect(first.elements[15]).toBe(1);
    place.dispose();
  });
});

describe("after dark", () => {
  it("gives tall towers warning lamps, and the lit ones their crowns", () => {
    for (const id of ["one-world-trade-center", "shanghai-tower"]) {
      const lamps = warningLamps(meshOf(id, "full"), id)!;
      expect(lamps.geometry.getAttribute("position").count).toBeGreaterThan(0);
      expect(compiled(lamps.material as unknown as MeshStandardMaterial)).toContain("lampsOn");
      const crowned = objectOf(id, "light").children.filter((child) => child instanceof Mesh).map((child) => compiled((child as Mesh).material as MeshStandardMaterial));
      expect(crowned.every((shader) => shader.includes("crownFrom"))).toBe(true);
    }
    // every landmark says what stands around it and how it is lit, and its materials build that way
    for (const { id, setting } of LANDMARKS) {
      expect(setting?.lamp, id).toMatch(/^#[0-9a-f]{6}$/);
      for (const child of objectOf(id, "light").children) if (child instanceof Mesh) compiled(child.material as MeshStandardMaterial);
    }
    expect(warningLamps(meshOf("ten-storey-building", "light"), "ten-storey-building")).toBeUndefined();
    // a bridge has road lamps where its mesh has lamp heads, which the light one leaves out
    expect(warningLamps(meshOf("golden-gate-bridge", "light"), "golden-gate-bridge")).toBeUndefined();
    expect(warningLamps(meshOf("golden-gate-bridge", "full"), "golden-gate-bridge")!.geometry.getAttribute("position").count).toBeGreaterThan(50);
  });
});

describe("the light in the address", () => {
  it("is read back as it was written, and what is not named is left unset", () => {
    const query = new URLSearchParams("view=right&hour=40&brightness=9&sky=snow&lights=maybe&time=noon");
    expect(readMood(query.toString())).toEqual({});
    const mood = { time: "dusk", hour: 18.25, lamps: false, brightness: 1.2, weather: "low", surroundings: false } as const;
    writeMood(query, mood);
    expect(readMood(query.toString())).toEqual(mood);
    writeMood(query, { brightness: 1 });
    expect(query.toString()).toBe("view=right");
  });
});
