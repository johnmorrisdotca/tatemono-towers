// Builds the demo for GitHub Pages into ./site: the page inside the family's header, tabs and footer, the embed page, and the guides.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { buildDocsSite } from "@johnmorrisdotca/kazoku-ui/docs-site";
import { buildFamilyParts, copyFamilyCss } from "@johnmorrisdotca/kazoku-ui/family-style";
import { FAMILY_SCRIPT, familyFooter, familyHead, familyHeader, familyMore, familyUnreviewed, withFamilyTabs } from "@johnmorrisdotca/kazoku-ui/family-template";
import { pageCreditsHtml } from "@johnmorrisdotca/kazoku-ui/page-frame";
import { build } from "esbuild";
import { publishThumbnails, thumbnailHead } from "./family-thumbnail.mjs";
import { CREDITS, REPO, TEXTS, VIEW_WORDS, WORDS, type Word } from "../demo/words.ts";
import { LANDMARKS, PERSON, svgGroupOf } from "../dist/index.js";
import { ID } from "./family.ts";

const root = resolve(import.meta.dirname, "..");
const at = (...parts: string[]): string => join(root, ...parts);
const read = (path: string): string => readFileSync(at(path), "utf8");
const pkg = JSON.parse(read("package.json"));
const escaped = (text: string): string => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

rmSync(at("site"), { recursive: true, force: true });
mkdirSync(at("site"), { recursive: true });
for (const file of ["demo.css", "embed.css", "favicon.svg"]) cpSync(at("demo", file), at("site", file));
publishThumbnails(root, at("site"));

// The picture of this package on its own "more" tab: all of them to one scale, square, as the family's cards are.
const places = [28, 58, 128, 250];
const card = [PERSON, ...LANDMARKS].map((one, i) => svgGroupOf(one.id, { x: places[i]!, y: 296, unit: 0.82, detail: "light" }).svg).join("");
writeFileSync(at("site/card.svg"), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320" width="320" height="320"><rect width="320" height="320" fill="#e8f0f7"/>${card}</svg>`);

const cards = LANDMARKS.map((one) => `<button type="button" data-value="${one.id}" aria-pressed="false"><span class="thumb"></span><span class="card-name">${escaped(one.name.en)}</span><span class="card-height">${one.height} m</span></button>`).join("");
const sides = VIEW_WORDS.map(([value, key]) => `<button type="button" data-value="${value}" aria-pressed="${value === "front"}" data-say="${key}">${WORDS.en[key as Word]}</button>`).join("");
const fits = LANDMARKS.map((one, i) => `<button type="button" data-value="${one.id}" aria-pressed="${i === LANDMARKS.length - 1}">${one.height} m</button>`).join("");
const more = familyMore({ id: ID }).replace(/src="[^"]*\/tatemono-towers\.webp"/, 'src="card.svg"');

const head = familyHead({ id: ID, title: `${TEXTS.en.name}: ${TEXTS.en.what}`, description: TEXTS.en.description });
const page = withFamilyTabs(read("demo/index.html").replace("<!--tab:use-->", () => `<!--tab:more-->\n${more}\n<!--tab:use-->`), {
  id: ID,
  own: [
    { id: "lineup", en: WORDS.en.lineupTab, ja: WORDS.ja.lineupTab },
    { id: "sources", en: WORDS.en.sourcesTab, ja: WORDS.ja.sourcesTab },
  ],
  docs: "docs/index.html",
})
  .replace("<!--family:head-->", () => `${head}\n    ${thumbnailHead(pkg)}`)
  .replace("<!--family:header-->", () => familyHeader({ id: ID, links: [{ href: "docs/", say: "guides", group: "resources" }], current: "index.html" }))
  .replace("<!--frame:credits-->", () => pageCreditsHtml(CREDITS, { href: `${REPO}/blob/main/NOTICE.md` }))
  .replace("<!--family:unreviewed-->", () => familyUnreviewed({ id: ID }))
  .replace("<!--family:footer-->", () => familyFooter({ id: ID, credits: CREDITS.en, creditsJa: CREDITS.ja }))
  .replace("<!--family:script-->", () => `<script>${FAMILY_SCRIPT}</script>`)
  .replace("{{CARDS}}", () => cards)
  .replace("{{SIDES}}", () => sides)
  .replace("{{FITS}}", () => fits)
  .replaceAll("{{REPO}}", REPO);
writeFileSync(at("site/index.html"), page);
writeFileSync(at("site/embed.html"), read("demo/embed.html").replace("<!--frame:credits-->", () => pageCreditsHtml(CREDITS, { embed: true, href: REPO })));

await build({ entryPoints: [at("demo/demo.ts"), at("demo/embed.ts")], bundle: true, format: "esm", minify: true, outdir: at("site"), define: { __VERSION__: JSON.stringify(pkg.version) }, logLevel: "silent" });
await buildFamilyParts(at("site"), root);
copyFamilyCss(at("site"));
await buildDocsSite({ root, out: at("site"), log: () => {} });
console.log("site built");
