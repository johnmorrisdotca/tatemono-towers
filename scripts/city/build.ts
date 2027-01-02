import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { draw } from "./model.ts";
import { pack } from "./pack.ts";
import { signs, surfaces } from "./paint.ts";

const assets = join(import.meta.dirname, "../../dist/places/assets");
mkdirSync(assets, { recursive: true });
for (const near of [true, false]) {
	const suffix = near ? "" : "-far";
	const { mesh } = draw(near);
	writeFileSync(join(assets, `city${suffix}.bin`), pack(mesh));
	writeFileSync(join(assets, `paint${suffix}.png`), surfaces(near));
	writeFileSync(join(assets, `signs${suffix}.png`), signs(near));
}
