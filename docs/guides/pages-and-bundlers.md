---
title: Bundlers, TypeScript, 3D and iframes
section: how-to
order: 2
description: Use the drawings with Vite or webpack and TypeScript, add the 3D models to a three.js scene, or frame the embed page.
---

## With a bundler

Vite and webpack need nothing special. Install the package and import it.

```sh
npm install @johnmorrisdotca/tatemono-towers
```

## With TypeScript

The types come with the package.

```ts
import { type Landmark, LANDMARKS, svgOf } from "@johnmorrisdotca/tatemono-towers";

const tallest: Landmark = LANDMARKS.at(-1)!;
console.log(tallest.id, svgOf(tallest.id, { unit: 0.5, view: "three-quarter" }).width);
```

## In a three.js scene

The `./three` entry needs `three`, which you install beside the package. Everything else has no dependencies.

```js
import { objectOf } from "@johnmorrisdotca/tatemono-towers/three";

const tower = objectOf("eiffel-tower", "full");
console.log(tower.name, tower.children.length);
```

Metres, y up, the ground at 0 and the front towards +z. Add it to your scene and light it as you like. `light` detail has far fewer triangles, for a small or distant thing.

## The Sunken City

The city is four blocks across and four deep. Each block is 36 m square. The centre is at x = z = 0, the road surface is at y = 0 and the front faces +z.

```js no-run
import { city } from "@johnmorrisdotca/tatemono-towers/places/city";
import { loadDivePlace } from "@johnmorrisdotca/tatemono-towers/three";

const dive = await loadDivePlace(city, "far");
scene.add(dive.group);
console.log(dive.credit, dive.ways);
```

The default `near` loads detailed geometry and larger textures. `far` uses fewer triangles and smaller textures. In `dive.blocks`, the names run from `0,0` to `3,3` in column, row order. Set a block's `visible` to false to hide it. Call `dive.dispose()` when leaving.

Each box in `dive.boxes` gives the low and high corners as `[x0, y0, z0, x1, y1, z1]`. Allow room for the camera or fish around each box. Each way in `dive.ways` has a straight path from `start` to `end` with a clear `radius` in metres. You can enter a shop through its open door and leave through its broken window.

## In an iframe

The embed page draws one landmark. `id` is which one, `view` is the side and `lang` is `en` or `ja`.

```html
<iframe src="https://johnmorrisdotca.github.io/tatemono-towers/embed.html?id=statue-of-liberty&view=three-quarter"
  title="Statue of Liberty" width="240" height="336" loading="lazy" style="border: 0"></iframe>
```
