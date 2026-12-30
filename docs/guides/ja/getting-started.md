---
title: はじめに
section: tutorial
order: 1
description: エッフェル塔をウェブページに描き、ほかの建物を同じ縮尺で並べます。
---

Tatemono Towers（建物）には、ブルジュ・ハリファからエッフェル塔までの実在の塔やビルと、自由の女神像、10階建てのビル、身長1.8mの人が、メートル単位で入っています。それぞれ縮尺どおりの SVG の図になり、同じ三角形から3Dモデルも作れます。

## 図を一つ描く

`unit` は、1メートルあたりのピクセル数です。1なら、エッフェル塔の高さは330ピクセルです。

```js
import { svgOf } from "@johnmorrisdotca/tatemono-towers";

const picture = svgOf("eiffel-tower", { unit: 1 });
console.log(picture.width, picture.height);
```

`picture.svg` は、`<svg>` 全体の文字列です。ページに入れるか、ファイルに書き出して使います。

図は、軽いモデル（`light`）から作るので、どの大きさでも軽くすみます。骨組みや窓の一つ一つまで描くには `detail: "full"` を指定します。その場合は数MBになることがあります。

## 同じ縮尺で並べる

`svgGroupOf` は、自分の図の指定した点に立つ `<g>` を返します。`x` は建物の中心、`y` は地面の位置です。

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

## ビルドなしのページで使う

```html
<div id="landmark"></div>
<script type="module">
  import { svgOf } from "https://cdn.jsdelivr.net/npm/@johnmorrisdotca/tatemono-towers/+esm";
  document.getElementById("landmark").innerHTML = svgOf("eiffel-tower", { unit: 1 }).svg;
</script>
```
