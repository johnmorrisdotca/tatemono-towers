// Lays a landmark's outline over a photograph of the real thing, to check the model: node scripts/overlay.ts <out.png> '<JSON>'
// The JSON is one Overlay (see overlay-page.ts) with "photo" as the path of a picture file, which stays out of the repository.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";
import { build } from "esbuild";

const [out, spec] = process.argv.slice(2);
if (!out || !spec) throw new Error("usage: node scripts/overlay.ts <out.png> '<JSON>'");
const shot = JSON.parse(spec);
shot.photo = `data:image/jpeg;base64,${readFileSync(shot.photo).toString("base64")}`;
const bundled = await build({ entryPoints: [resolve(import.meta.dirname, "overlay-page.ts")], bundle: true, format: "iife", write: false, logLevel: "silent" });
const browser = await chromium.launch({ args: ["--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
try {
  const page = await browser.newPage();
  page.on("pageerror", (error) => console.error(error.message));
  await page.setContent("<!doctype html><meta charset=utf-8>");
  await page.addScriptTag({ content: bundled.outputFiles[0]!.text });
  const url = await page.evaluate((s) => window.overlay(s), shot);
  writeFileSync(out, Buffer.from(url.split(",")[1]!, "base64"));
} finally {
  await browser.close();
}
