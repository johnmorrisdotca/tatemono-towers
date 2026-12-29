// Every example in examples/, run against the package as npm packs it from this checkout. Pages are served to one headless browser from memory, so no
// port is opened and nothing is asked of the network. `pnpm test:usage`.
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { acquireBrowserLock, SOFTWARE_GL_ARGS } from "@johnmorrisdotca/kazoku-ui/testing";
import { chromium, type Page } from "@playwright/test";
import { build } from "vite";

const root = resolve(import.meta.dirname, "..");
const usage = join(root, ".usage");
const examples = join(usage, "examples");
const installed = join(usage, "node_modules", "@johnmorrisdotca", "tatemono-towers");
const must = (ok: unknown, say: string): void => {
  if (!ok) throw new Error(say);
};

// The package, packed from this checkout and unpacked beside a copy of the examples.
rmSync(usage, { recursive: true, force: true });
mkdirSync(installed, { recursive: true });
execFileSync("npm", ["pack", "--ignore-scripts", "--pack-destination", usage], { cwd: root, stdio: "pipe" });
const tarball = readdirSync(usage).find((name) => name.endsWith(".tgz"))!;
execFileSync("tar", ["-xzf", join(usage, tarball), "--strip-components=1", "-C", installed]);
cpSync(join(root, "node_modules", "three"), join(usage, "node_modules", "three"), { recursive: true, dereference: true });
cpSync(join(root, "examples"), examples, { recursive: true });

const run = execFileSync(process.execPath, [join(examples, "node", "line-up.mjs")], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
must(run.startsWith("<svg ") && run.includes("<path "), "the node example drew nothing");
console.log("ok   node");

execFileSync(join(root, "node_modules", ".bin", "tsc"), ["--noEmit", "--strict", "--target", "es2022", "--module", "esnext", "--moduleResolution", "bundler", "--skipLibCheck", "--lib", "es2022,dom", join(examples, "typescript", "index.ts")], { cwd: usage, stdio: "inherit" });
console.log("ok   typescript");

for (const name of ["vite", "three"]) await build({ root: join(examples, name), base: "./", logLevel: "silent", build: { outDir: join(usage, "built", name), emptyOutDir: true } });

const TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript" };
const lock = await acquireBrowserLock();
const browser = await chromium.launch({ args: [...SOFTWARE_GL_ARGS] });

/** One example page, served from a folder, with the CDN and the demo site answered from here. */
async function open(folder: string, ready: (page: Page) => Promise<boolean>): Promise<void> {
  const page = await browser.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    let file: string;
    if (url.host === "example.test") file = join(folder, url.pathname === "/" ? "index.html" : url.pathname);
    else if (url.host === "cdn.jsdelivr.net") file = url.pathname.endsWith("+esm") ? join(installed, "dist", "index.js") : join(installed, "dist", url.pathname.split("/dist/")[1] ?? url.pathname.split("/").slice(4).join("/"));
    else if (url.host === "johnmorrisdotca.github.io") file = join(root, "site", url.pathname.replace("/tatemono-towers/", "") || "index.html");
    else return route.abort();
    try {
      await route.fulfill({ body: readFileSync(file), contentType: TYPES[extname(file)] ?? "text/javascript" });
    } catch {
      await route.fulfill({ status: 404, body: "not found" });
    }
  });
  await page.goto("http://example.test/");
  await page.waitForTimeout(100);
  must(await ready(page), `the page in ${folder} drew nothing`);
  must(errors.length === 0, `the page in ${folder} failed: ${errors.join("; ")}`);
  await page.close();
}

const drawn = (selector: string) => async (page: Page) => Boolean(await page.waitForSelector(selector, { state: "attached", timeout: 30_000 }));
try {
  await open(join(usage, "built", "vite"), drawn("#landmarks svg path"));
  console.log("ok   vite");
  await open(join(usage, "built", "three"), async (page) => Boolean(await page.waitForFunction(() => (document.getElementById("scene") as HTMLCanvasElement).toDataURL().length > 1000)));
  console.log("ok   three");
  await open(join(examples, "cdn"), drawn("#landmark svg path"));
  console.log("ok   cdn");
  await open(join(examples, "iframe"), async (page) => Boolean(await page.frameLocator("iframe").locator("#picture svg path").first().waitFor({ state: "attached", timeout: 30_000 }).then(() => true)));
  console.log("ok   iframe");
} finally {
  await browser.close();
  lock.release();
}
rmSync(usage, { recursive: true, force: true });
