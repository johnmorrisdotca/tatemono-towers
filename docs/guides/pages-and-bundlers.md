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

## In an iframe

The embed page draws one landmark. `id` is which one, `view` is the side and `lang` is `en` or `ja`.

```html
<iframe src="https://johnmorrisdotca.github.io/tatemono-towers/embed.html?id=statue-of-liberty&view=three-quarter"
  title="Statue of Liberty" width="240" height="336" loading="lazy" style="border: 0"></iframe>
```
