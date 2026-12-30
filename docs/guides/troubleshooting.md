---
title: Troubleshooting
section: troubleshooting
order: 4
description: A drawing that does not show, a file that is too large, a model that looks dark.
---

## The drawing does not show

`svgOf` returns an object. The string is its `svg` property.

```js
import { svgOf } from "@johnmorrisdotca/tatemono-towers";

console.log(svgOf("eiffel-tower", { unit: 1 }).svg.slice(0, 4));
```

## The SVG is large

A drawing is made of many small faces. It is drawn from the light model unless you ask for `detail: "full"`, so leave that out for anything small on screen, and keep the result if you draw it more than once. The same model drawn small is lighter than drawn large.

## The 3D model looks dark

The models carry colours and no lights. Give your scene a sky light and a sun, and set a tone mapping.

## An unknown id

`landmarkOf`, `meshOf` and the drawing functions throw for an id they do not have. The ids are in `LANDMARKS`, and `person` is there too.
