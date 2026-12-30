---
title: Getting started
section: tutorial
order: 1
description: Draw the Eiffel Tower on a web page, then stand the others beside it at the same scale.
---

Tatemono Towers holds real towers and buildings, from Burj Khalifa to the Eiffel Tower, with the Statue of Liberty, a ten-storey building and a 1.8 m person, all in metres. Each gives a to-scale SVG drawing and, from the same triangles, a 3D model.

## One drawing

`unit` is the number of pixels for a metre. At 1 the Eiffel Tower is 330 pixels high.

```js
import { svgOf } from "@johnmorrisdotca/tatemono-towers";

const picture = svgOf("eiffel-tower", { unit: 1 });
console.log(picture.width, picture.height);
```

`picture.svg` is a whole `<svg>` as a string. Put it in the page or write it to a file.

A drawing is made from the light model, which is small at any size. For every bar and pane, ask for `detail: "full"`; such a drawing can be several megabytes.

## A line-up to scale

`svgGroupOf` gives a `<g>` that stands on a point of your own drawing. `x` is the middle of the thing and `y` is the ground.

```js
import { LANDMARKS, PERSON, svgGroupOf } from "@johnmorrisdotca/tatemono-towers";

let x = 20;
let art = "";
for (const one of [PERSON, ...LANDMARKS]) {
  const drawing = svgGroupOf(one.id, { x: 0, y: 0, unit: 0.4 });
  art += svgGroupOf(one.id, { x: x + drawing.left, y: 340, unit: 0.4 }).svg;
  x += drawing.width + 20;
}
console.log(`<svg viewBox="0 0 ${Math.ceil(x)} 350" xmlns="http://www.w3.org/2000/svg">${art}</svg>`.length);
```

## On a map

Every real building carries `at`, the middle of its foot in degrees of WGS 84, and `turn`, the compass bearing its front (+z) really looks, in degrees clockwise from north. To stand a model on a map, put it at `at` and turn its +z towards `turn`. In a three.js scene where x runs east and z runs south, that is `model.rotation.y = ((180 - turn) * Math.PI) / 180`.

```js
import { landmarkOf } from "@johnmorrisdotca/tatemono-towers";

const { at, turn } = landmarkOf("washington-monument");
console.log(at.lon, at.lat); // -77.0353 38.8894
console.log(turn); // 90: its front, +z, looks due east
```

## In a page without a build

```html
<div id="landmark"></div>
<script type="module">
  import { svgOf } from "https://cdn.jsdelivr.net/npm/@johnmorrisdotca/tatemono-towers/+esm";
  document.getElementById("landmark").innerHTML = svgOf("eiffel-tower", { unit: 1 }).svg;
</script>
```
