// Takes close-up pictures of the landmarks in 3D: node scripts/shoot.ts <out folder> <shots.json | inline JSON>
import { mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";
import { build } from "esbuild";

const [out, spec] = process.argv.slice(2);
if (!out || !spec) throw new Error("usage: node scripts/shoot.ts <out folder> <shots.json | JSON>");
const shots = JSON.parse(spec.trim().startsWith("[") ? spec : readFileSync(spec, "utf8"));
const bundled = await build({ entryPoints: [resolve(import.meta.dirname, "render.ts")], bundle: true, format: "iife", write: false, logLevel: "silent" });
const script = bundled.outputFiles[0]!.text;
mkdirSync(out, { recursive: true });
const PAGE = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:#070c17}canvas{display:block;background:linear-gradient(180deg,#0d1729,#070c17)}</style></head><body><canvas id="c"></canvas></body></html>`;
const browser = await chromium.launch({ args: ["--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
try {
  for (const shot of shots) {
    const page = await browser.newPage({ viewport: { width: shot.width, height: shot.height } });
    page.on("pageerror", (error) => console.error(error.message));
    // an address of its own, so that the page can fetch the sky pictures the demo serves; nothing leaves the machine
    await page.route("http://shots.test/**", (route) => {
      const name = /\/skies\/([a-z]+\.(?:jpg|hdr))$/.exec(new URL(route.request().url()).pathname)?.[1];
      return name ? route.fulfill({ path: resolve(import.meta.dirname, "../demo/skies", name) }) : route.fulfill({ contentType: "text/html", body: PAGE });
    });
    await page.goto("http://shots.test/");
    await page.addScriptTag({ content: script });
    const info = await page.evaluate((s) => window.shoot(s), shot);
    await page.locator("#c").screenshot({ path: `${out}/${shot.name}.png` });
    console.log(shot.name, info.triangles);
    await page.close();
  }
} finally {
  await browser.close();
}
