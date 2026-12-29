// Writes the family's block into the README, or says that it is out of date: node scripts/family-block.ts [--check]
// Kazoku UI has no line for this package yet, so the block is made as a neighbour's and then renamed, with our own line added.
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { withFamilyBlock } from "@johnmorrisdotca/kazoku-ui/family-readme";
import { FAMILY_GROUPS, familyRepo, familySite } from "@johnmorrisdotca/kazoku-ui/family-template";
import { ID } from "./family.ts";

const file = join(resolve(import.meta.dirname, ".."), "README.md");
const readme = readFileSync(file, "utf8");
const drawings = FAMILY_GROUPS.find((one) => one.members.includes(ID))!;
drawings.members = drawings.members.filter((one) => one !== ID);
const made = withFamilyBlock(readme, "uchusen-rockets");
if (made === null) throw new Error("README.md has no <!-- family:start --> and <!-- family:end -->");

const own = [
  `- [Tatemono Towers](${familyRepo(ID)}) (建物), [demo](${familySite(ID)}): towers and buildings, to scale. Not on npm yet.`,
  "  縮尺どおりの塔や建物。npm ではまだ公開していません。",
].join("\n");
const next = made
  .replace(/(?<!\[)Uchusen Rockets(?!\])/g, "Tatemono Towers")
  .replace(/\n- \[Uchusen Rockets\]/, (found) => `\n${own}${found}`);

if (next !== readme && process.argv.includes("--check")) throw new Error("the family block in README.md is out of date: run pnpm family:readme");
if (next !== readme) writeFileSync(file, next);
console.log("ok   family block");
