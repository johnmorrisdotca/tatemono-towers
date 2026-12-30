import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { lintReadme, readInputs } from "../scripts/readme-lint.mjs";
import { LANDMARKS } from "../src/index.ts";

describe("the README's table of landmarks", () => {
  it("runs from the tallest to the shortest by the height it shows", () => {
    const heights = [...readFileSync("README.md", "utf8").matchAll(/^\| `[a-z0-9-]+` \| ([\d.]+) m/gm)].map((row) => Number(row[1]));
    expect(heights.length).toBe(LANDMARKS.length + 1);
    expect(heights).toEqual([...heights].sort((a, b) => b - a));
  });
});

describe("the README keeps the family's standard", () => {
  it("has no fault", () => {
    // The headings are "English / 日本語"; the standard's section names are matched on the English half.
    const inputs = readInputs(".");
    const readme = inputs.readme.replace(/^(#{2,6} .+?) \/ [^\n]*[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}][^\n]*$/gmu, "$1");
    expect(lintReadme({ ...inputs, readme })).toEqual([]);
  });
});
