# Tatemono Towers / 建物タワーズ

Real towers, monuments and buildings in metres. One description of each gives a 3D mesh and a to-scale SVG drawing, so the two always agree. No dependencies; `three` is needed only for the 3D entry.

実在の塔、記念建造物、建物をメートル単位で作るパッケージです。ひとつの定義から3Dのメッシュと縮尺どおりのSVGの図ができるので、二つがずれることはありません。ほかのパッケージには依存しません。3Dを使うときだけ `three` が必要です。

## What is in it / 入っているもの

| id | Height / 高さ | English | 日本語 |
| --- | --- | --- | --- |
| `ten-storey-building` | 30 m | Ten-storey building | 10階建てのビル |
| `statue-of-liberty` | 92.99 m | Statue of Liberty | 自由の女神像 |
| `eiffel-tower` | 330 m | Eiffel Tower | エッフェル塔 |

There is also `person`, a 1.8 m figure to stand beside them.

大きさの目安として、身長1.8mの人 `person` もあります。

## Drawing / 図を描く

```ts
import { LANDMARKS, svgGroupOf, svgOf } from "@johnmorrisdotca/tatemono-towers";

// a whole picture, 4 pixels to a metre
const picture = svgOf("eiffel-tower", { unit: 4 }).svg;

// a <g> to place in your own drawing: x is the middle of the thing, y is the ground
const liberty = svgGroupOf("statue-of-liberty", { x: 300, y: 600, unit: 4 });
```

`view` is `front`, `three-quarter`, `left`, `right`, `back` or `{ az, el }` in degrees. `detail` is `light` or `full`; left out, a thing over 700 pixels high is drawn in full.

`view` は `front`、`three-quarter`、`left`、`right`、`back`、または角度の `{ az, el }` です。`detail` は `light`(軽い)か `full`(細かい)です。指定しないと、高さが700ピクセルを超えるときは `full` になります。

## 3D / 3Dで使う

```ts
import { objectOf } from "@johnmorrisdotca/tatemono-towers/three";

scene.add(objectOf("statue-of-liberty", "full"));
```

Metres, y up, the ground at 0, the front towards +z. `meshOf(id, detail)` gives the plain positions, normals, shades and indices, one group for each material.

単位はメートル、y軸が上、地面が0、正面は+z方向です。`meshOf(id, detail)` は、素材ごとの座標、法線、明るさ、インデックスをそのまま返します。

## Sources / 出典

[NOTICE.md](NOTICE.md) says what each shape is made from. MIT licence.

それぞれの形のもとは [NOTICE.md](NOTICE.md) にあります。MITライセンスです。
