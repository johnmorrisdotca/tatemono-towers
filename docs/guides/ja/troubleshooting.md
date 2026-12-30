---
title: 困ったときは
section: troubleshooting
order: 4
description: 図が表示されない、ファイルが大きい、モデルが暗い、というときの対処法です。
---

## 図が表示されない

`svgOf` はオブジェクトを返します。文字列は、その中の `svg` です。

```js
import { svgOf } from "@johnmorrisdotca/tatemono-towers";

console.log(svgOf("eiffel-tower", { unit: 1 }).svg.slice(0, 4));
```

## SVG が大きい

図は、たくさんの小さな面でできています。`detail: "full"` を指定しなければ、軽いモデルから描きます。画面で小さく見せるものには指定しないでください。何度も描くときは、結果を保存して使い回してください。同じモデルでも、小さく描いた図は大きく描いた図より軽くなります。

## 3Dモデルが暗い

モデルには色だけがあり、光はありません。シーンに空の光と太陽の光を加え、トーンマッピングを設定してください。

## 存在しない id

`landmarkOf`、`meshOf`、図を描く関数は、存在しない id を渡すとエラーになります。id は `LANDMARKS` にあります。`person` も使えます。
