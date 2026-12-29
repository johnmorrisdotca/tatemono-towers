// A line-up to scale, written to standard output: node line-up.mjs > line-up.svg
import { LANDMARKS, PERSON, svgGroupOf } from "@johnmorrisdotca/tatemono-towers";

const unit = 1;
let x = 20;
let art = "";
for (const one of [PERSON, ...LANDMARKS]) {
  const { left, width } = svgGroupOf(one.id, { x: 0, y: 0, unit });
  art += svgGroupOf(one.id, { x: x + left, y: 340, unit }).svg;
  x += width + 20;
}
console.log(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(x)} 350">${art}</svg>`);
