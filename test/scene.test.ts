import { readFileSync } from "node:fs";
import { Box3, Matrix4, Mesh, type MeshStandardMaterial, PerspectiveCamera, Scene, Texture, Vector3, type WebGLProgramParametersWithUniforms, type WebGLRenderer, InstancedMesh } from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readMood, writeMood } from "../demo/code.ts";
import { LANDMARKS, meshOf } from "../src/index.ts";
import { Builder } from "../src/mesh.ts";
import { measureWindows } from "../src/windows.ts";
import { createPlace, createSky, groupOf, HOUR, HOURS, lightWindows, loadPhotoSky, objectOf, PHOTO_SKIES, photoFor, readHdr, TIMES, warningLamps, WEATHERS, windowsOf } from "../src/three.ts";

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
const shaderOf = (material: MeshStandardMaterial): WebGLProgramParametersWithUniforms => {
  const shader = {
    uniforms: {},
    vertexShader: "#include <common>\n#include <begin_vertex>",
    fragmentShader: "#include <common>\n#include <color_fragment>\n#include <roughnessmap_fragment>\n#include <normal_fragment_maps>\n#include <emissivemap_fragment>\n#include <opaque_fragment>",
  } as unknown as WebGLProgramParametersWithUniforms;
  material.onBeforeCompile(shader, undefined as unknown as WebGLRenderer);
  return shader;
};
const compiled = (material: MeshStandardMaterial): string => shaderOf(material).fragmentShader;

afterEach(() => vi.unstubAllGlobals());

describe("a picture in the windows", () => {
  const glass = (group: ReturnType<typeof groupOf>, name: string): MeshStandardMaterial =>
    (group.getObjectByName(name) as Mesh).material as MeshStandardMaterial;

  it("counts the glass in the mesh and leaves a figure alone", () => {
    expect(windowsOf("person")).toBeUndefined();
    const person = objectOf("person");
    const material = (person.children[0] as Mesh).material as MeshStandardMaterial;
    const version = material.version;
    expect(lightWindows(person, new Texture())).toBe(false);
    expect(lightWindows(person, null)).toBe(false);
    expect(material.version).toBe(version);
    const size = windowsOf("ten-storey-building")!;
    expect(size.columns).toBe(18);
    expect(size.floors).toBe(10);
    expect(size.height).toBeCloseTo(3.55 + 8 * 2.78 + 2.15);
  });

  it("counts a wide pane once and marks only the sheet beside it", () => {
    const out = new Builder();
    out.pane("glassDeep", [0, 0, 9], [6, 0, 0], [0, 4.5, 0]);
    out.sheet("glassDeep", [6, 0, 9], [6, 0, 0], [0, 4.5, 0]);
    const mesh = out.done();
    expect(measureWindows(mesh)).toEqual({ columns: 5, floors: 1, height: 4.5 });
    const group = groupOf(mesh);
    lightWindows(group, new Texture());
    const geometry = (group.getObjectByName("glassDeep") as Mesh).geometry;
    const flags = geometry.getAttribute("windowSheet");
    expect([flags.getX(0), flags.getX(1)]).toEqual([0, 1]);
    expect(compiled(glass(group, "glassDeep"))).toContain("vSheet == 0.0");
    lightWindows(group, null);
    expect(geometry.hasAttribute("windowSheet")).toBe(false);
  });

  it("reaches the upper deck and keeps the spire floodlights", () => {
    expect(windowsOf("space-needle")!.height).toBeCloseTo(160.64);
    const needle = objectOf("space-needle", "light");
    lightWindows(needle, new Texture());
    const deck = shaderOf(glass(needle, "farSlate"));
    expect(deck.uniforms.glassTop!.value).toBe(158);
    expect(deck.uniforms.windowTop!.value).toBeCloseTo(160.64);
    const out = new Builder();
    out.pane("glassDeep", [0, 0, 9], [6, 0, 0], [0, 4.5, 0]);
    out.pane("glassSpire", [0, 510.8, 9], [1, 0, 0], [0, 4, 0]);
    const group = groupOf(out.done());
    const spire = glass(group, "glassSpire");
    const before = compiled(spire);
    expect(before).toContain("outgoingLight += glassLamps * vec3(0.14");
    expect(lightWindows(group, new Texture(), { strength: 0 })).toBe(true);
    expect(compiled(spire)).toBe(before);
    expect(shaderOf(glass(group, "glassDeep")).uniforms.windowHeight!.value).toBe(4.5);
  });

  it("turns down the floodlights that would wash out the picture, and brings them back", () => {
    const towers = objectOf("petronas-towers", "light");
    const parts = towers.children.filter((child): child is Mesh => child instanceof Mesh && (child.material as MeshStandardMaterial).isMeshStandardMaterial);
    const lamps = () => parts.map((part) => compiled(part.material as MeshStandardMaterial)).filter((text) => text.includes("windowTop + 12."));
    expect(lamps()).toHaveLength(0);
    lightWindows(towers, new Texture());
    expect(lamps().length).toBeGreaterThan(1);
    lightWindows(towers, null);
    expect(lamps()).toHaveLength(0);
    const needle = objectOf("space-needle", "light");
    lightWindows(needle, new Texture());
    expect(needle.children.some((part) => part instanceof Mesh && compiled(part.material as MeshStandardMaterial).includes("windowTop + 12."))).toBe(false);
  });

  it("uses the sliding door's own height across a grid line", () => {
    const out = new Builder();
    out.box("glass", [-2, 3.69, 4], [0, 5.7, 4.02]);
    const group = groupOf(out.done());
    lightWindows(group, new Texture());
    const centres = (group.getObjectByName("glass") as Mesh).geometry.getAttribute("windowCentre");
    const rise = centres.getW(0);
    const sill = centres.getY(0) - rise / 2;
    expect(sill).toBeCloseTo(3.69);
    expect(sill + rise).toBeCloseTo(5.7);
    expect((4.2 - sill) / rise).toBeCloseTo(0.254);
    expect(compiled(glass(group, "glass"))).toContain("(vLocal.y - sill) / vRise");
  });

  it("keeps the texture with the caller and restores each group's own glass", () => {
    const id = "ten-storey-building";
    const one = objectOf(id);
    const two = groupOf(meshOf(id));
    const plain = objectOf(id);
    const first = glass(one, "glass");
    const second = glass(two, "glass");
    const before = shaderOf(first);
    const key = first.customProgramCacheKey();
    const picture = new Texture();
    const dispose = vi.spyOn(picture, "dispose");
    expect(lightWindows(one, picture, { strength: 2 })).toBe(true);
    expect(lightWindows(two, picture)).toBe(true);
    const lit = shaderOf(first);
    const geometry = (one.getObjectByName("glass") as Mesh).geometry;
    const centres = geometry.getAttribute("windowCentre");
    expect(centres.getY(0)).toBeCloseTo(centres.getY(4));
    expect(centres.getZ(0)).toBeCloseTo(centres.getZ(4));
    expect(lit.uniforms.windowPicture!.value).toBe(picture);
    expect(lit.uniforms.windowHeight!.value).toBe(windowsOf(id)!.height);
    expect(lit.uniforms.windowStrength!.value).toBe(2);
    expect(lit.fragmentShader).not.toContain("float occupied");
    expect(lit.fragmentShader).toContain("atan(p.x, p.z)");
    expect(lit.fragmentShader).toContain("textureLod(windowPicture, uv, 0.0)");
    expect(lit.fragmentShader).toContain("sum / 16.0");
    expect(lit.fragmentShader).toContain("windowTap(edge - halfTexel, lod)");
    expect(lit.fragmentShader).toContain("windowTap(edge + halfTexel, lod)");
    expect(lit.vertexShader).toContain("vLocal = at.xyz");
    expect(first.customProgramCacheKey()).not.toBe(key);
    expect(compiled(glass(plain, "glass"))).toBe(before.fragmentShader);
    expect(compiled(glass(one, "glassLit"))).toContain("windowColour");
    expect(compiled(glass(one, "frame"))).not.toContain("windowColour");
    const version = first.version;
    picture.needsUpdate = true;
    lightWindows(one, picture, { strength: 0 });
    expect(first.version).toBe(version);
    expect(geometry.getAttribute("windowCentre")).toBe(centres);
    expect(lit.uniforms.windowStrength!.value).toBe(0);
    expect(shaderOf(second).uniforms.windowStrength!.value).toBe(1);
    const next = new Texture();
    lightWindows(one, next);
    expect(first.version).toBe(version);
    expect(lit.uniforms.windowPicture!.value).toBe(next);
    expect(lit.uniforms.windowStrength!.value).toBe(1);
    expect(lightWindows(one, null)).toBe(true);
    expect(first.customProgramCacheKey()).toBe(key);
    expect(shaderOf(first)).toEqual(before);
    expect(geometry.hasAttribute("windowCentre")).toBe(false);
    expect(lit.uniforms.windowPicture!.value).toBeNull();
    expect(shaderOf(second).uniforms.windowPicture!.value).toBe(picture);
    second.dispose();
    expect(dispose).not.toHaveBeenCalled();
  });

  it("uses the pane centre, the far sheet and the smaller grid", () => {
    const out = new Builder();
    out.pane("glassSilver", [0, 0, 9], [1.65, 0, 0], [0, 4.2, 0]);
    out.quad("farSky", [0, 0, 9], [3.3, 0, 9], [3.3, 8.4, 9], [0, 8.4, 9]);
    out.pane("farSkyLine", [0, 0, 9], [1, 0, 0], [0, 1, 0]);
    const mesh = out.done();
    expect(measureWindows(mesh)).toEqual({ columns: 3, floors: 2, height: 8.4 });
    expect(measureWindows(mesh, 0)).toEqual({ columns: 3, floors: 1, height: 4.2 });
    const group = groupOf(mesh);
    lightWindows(group, new Texture());
    expect(shaderOf(glass(group, "glassSilver")).vertexShader).toContain("instanceMatrix * vec4(0.5, 0.5, 0.0, 1.0)");
    expect(shaderOf(glass(group, "farSky")).uniforms.windowHeight!.value).toBe(8.4);
    expect(compiled(glass(group, "farSky"))).not.toContain("float occupied");
    expect(compiled(glass(group, "farSkyLine"))).not.toContain("windowColour");
    expect(compiled(glass(group, "farSkyLine"))).not.toContain("float occupied");
    const chrysler = objectOf("chrysler-building", "light");
    expect(windowsOf("chrysler-building")!.height).toBeGreaterThan(230);
    expect(lightWindows(chrysler, new Texture())).toBe(true);
    const small = compiled(glass(chrysler, "chryslerGlass"));
    expect(small).toContain("vec2(2.4, 3.4)");
    expect(small).not.toContain("hashAt(floor(vec3((vAt.x + vAt.z)");
  });
});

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
  it("gives Luxor a beam without changing the bounds of the building", () => {
    const luxor = objectOf("luxor-las-vegas", "light");
    const beam = luxor.getObjectByName("upward-beam") as Mesh;
    expect(beam).toBeInstanceOf(Mesh);
    expect(beam.userData.backdrop).toBe(true);
    expect(beam.castShadow).toBe(false);
    expect(objectOf("cn-tower", "light").getObjectByName("upward-beam")).toBeUndefined();
    const bounds = new Box3().setFromObject(luxor);
    beam.removeFromParent();
    expect(bounds).toEqual(new Box3().setFromObject(luxor));
  });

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
    // The distant model keeps the road lamps and the four tower beacons.
    const distant = warningLamps(meshOf("golden-gate-bridge", "light"), "golden-gate-bridge")!;
    const colours = distant.geometry.getAttribute("color");
    expect(colours.count).toBeGreaterThan(50);
    expect(Array.from({ length: colours.count }, (_, i) => colours.getY(i)).filter((green) => green < 0.1)).toHaveLength(4);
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
