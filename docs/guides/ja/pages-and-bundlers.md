---
title: バンドラー、TypeScript、3D、iframe
section: how-to
order: 2
description: Vite や webpack と TypeScript で使う方法、3Dモデルを three.js のシーンに置く方法、埋め込みページを iframe で表示する方法です。
---

## バンドラーで使う

Vite や webpack では、特別な設定はいりません。インストールして読み込むだけです。

```sh
npm install @johnmorrisdotca/tatemono-towers
```

## TypeScript で使う

型定義はパッケージに入っています。

```ts
import { type Landmark, LANDMARKS, svgOf } from "@johnmorrisdotca/tatemono-towers";

const tallest: Landmark = LANDMARKS.at(-1)!;
console.log(tallest.id, svgOf(tallest.id, { unit: 0.5, view: "three-quarter" }).width);
```

## three.js のシーンに置く

`./three` を使うときは、`three` も一緒にインストールします。ほかの部分は、何にも依存しません。

```js
import { objectOf } from "@johnmorrisdotca/tatemono-towers/three";

const tower = objectOf("eiffel-tower", "full");
console.log(tower.name, tower.children.length);
```

単位はメートル、y軸が上、地面が0、正面は+z方向です。シーンに追加して、好きなようにライトを当ててください。`light` は三角形がずっと少ないので、小さく見せるときや遠くに置くときに向いています。

## iframe で表示する

埋め込みページは、建物を一つ描きます。`id` で建物、`view` で向き、`lang` で言語（`en` か `ja`）を選びます。

```html
<iframe src="https://johnmorrisdotca.github.io/tatemono-towers/embed.html?id=statue-of-liberty&view=three-quarter"
  title="Statue of Liberty" width="240" height="336" loading="lazy" style="border: 0"></iframe>
```
