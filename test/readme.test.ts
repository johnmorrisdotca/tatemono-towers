import { describe, expect, it } from "vitest";

import { lintReadme, readInputs } from "../scripts/readme-lint.mjs";

describe("the README keeps the family's standard", () => {
  it("has no fault", () => {
    // The headings are "English / 日本語"; the standard's section names are matched on the English half.
    const inputs = readInputs(".");
    const readme = inputs.readme.replace(/^(#{2,6} .+?) \/ [^\n]*[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}][^\n]*$/gmu, "$1");
    expect(lintReadme({ ...inputs, readme })).toEqual([]);
  });
});
