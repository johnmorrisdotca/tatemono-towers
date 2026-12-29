// Takes pictures of the landmarks through demo/render.html. node scripts/shoot.mjs <out folder> <shots.json | inline JSON>
import { mkdirSync, readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const [out, spec] = process.argv.slice(2);
if (!out || !spec) throw new Error("usage: node scripts/shoot.mjs <out folder> <shots.json | JSON>");
const shots = JSON.parse(spec.trim().startsWith("[") ? spec : readFileSync(spec, "utf8"));
const port = 6602;
process.argv[2] = String(port);
const { server } = await import("./serve.mjs");
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ["--use-angle=metal", "--ignore-gpu-blocklist", "--enable-gpu"] });
try {
  for (const shot of shots) {
    const page = await browser.newPage({ viewport: { width: shot.width, height: shot.height } });
    page.on("pageerror", (error) => console.error(error.message));
    page.on("console", (message) => message.type() === "error" && console.error(message.text()));
    await page.goto(`http://127.0.0.1:${port}/demo/render.html`);
    await page.waitForFunction(() => window.ready, null, { timeout: 30_000 });
    const info = await page.evaluate((s) => window.shoot(s), shot);
    await page.locator("#c").screenshot({ path: `${out}/${shot.name}.png` });
    console.log(shot.name, info.triangles);
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
