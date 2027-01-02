import { type Mesh, type MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, Texture, TextureLoader } from "three";
import { afterEach, expect, it, vi } from "vitest";
import { draw } from "../scripts/city/model.ts";
import { pack } from "../scripts/city/pack.ts";
import { city, readDiveMesh } from "../src/places/city.ts";
import { loadDivePlace } from "../src/three.ts";

afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

function serveGeometry() {
	vi.stubGlobal(
		"fetch",
		vi.fn(async (url: URL) => {
			return new Response(pack(draw(url !== city.farGeometry).mesh));
		}),
	);
}

it("loads only the chosen maps, shares materials by block and disposes the place", async () => {
	serveGeometry();
	const textures = vi.spyOn(TextureLoader.prototype, "loadAsync").mockImplementation(async () => new Texture());
	const scene = await loadDivePlace(city);
	expect(textures.mock.calls.map(([url]) => url)).toEqual(city.maps.map(({ near }) => near.href));
	expect(scene.blocks.size).toBe(16);
	expect(scene.credit.maker).toBe("Tatemono Towers");
	const first = scene.blocks.get("0,0")!.children[0] as Mesh;
	const next = scene.blocks.get("1,0")!.children[0] as Mesh;
	expect(first.material).toBe(next.material);
	const material = first.material as MeshStandardMaterial;
	const map = material.map!;
	expect(map.colorSpace).toBe(SRGBColorSpace);
	expect(map.wrapT).toBe(RepeatWrapping);
	expect(map.flipY).toBe(false);
	expect(first.geometry.getAttribute("uv").count).toBe(first.geometry.getAttribute("position").count);
	const disposals = [first.geometry, material, map].map((item) => vi.spyOn(item, "dispose"));
	scene.dispose();
	scene.dispose();
	for (const dispose of disposals) expect(dispose).toHaveBeenCalledTimes(1);
	expect(scene.group.children).toHaveLength(0);
});

it("loads only the far geometry and maps for a distant view", async () => {
	serveGeometry();
	const textures = vi.spyOn(TextureLoader.prototype, "loadAsync").mockImplementation(async () => new Texture());
	const scene = await loadDivePlace(city, "far");
	expect(fetch).toHaveBeenCalledExactlyOnceWith(city.farGeometry);
	expect(textures.mock.calls.map(([url]) => url)).toEqual(city.maps.map(({ far }) => far.href));
	const parts = scene.group.children.flatMap((block) => block.children) as Mesh[];
	expect(parts.every((item) => item.visible)).toBe(true);
	const triangles = parts.reduce((sum, item) => sum + item.geometry.index!.count / 3, 0);
	expect(triangles).toBeLessThanOrEqual(60_000);
	expect(scene.blocks.size).toBe(16);
	scene.dispose();
});

it("releases loaded textures when one map fails", async () => {
	serveGeometry();
	const loaded = new Texture<HTMLImageElement>();
	const dispose = vi.spyOn(loaded, "dispose");
	vi.spyOn(TextureLoader.prototype, "loadAsync").mockResolvedValueOnce(loaded).mockRejectedValue(new Error("missing map"));
	await expect(loadDivePlace(city)).rejects.toThrow("missing map");
	expect(dispose).toHaveBeenCalledTimes(1);
});

it("reports a missing geometry file and rejects trailing bytes", async () => {
	vi.stubGlobal("fetch", async () => new Response(null, { status: 404 }));
	await expect(loadDivePlace(city)).rejects.toThrow("404");
	const bytes = pack(draw(true).mesh);
	expect(() => readDiveMesh(Buffer.concat([bytes, Buffer.alloc(1)]).buffer)).toThrow("Unexpected bytes");
});
