<p align="center"><a href="https://johnmorrisdotca.github.io/tatemono-towers/"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/johnmorrisdotca/tatemono-towers/main/docs/images/thumbnail-dark.png"><img src="https://raw.githubusercontent.com/johnmorrisdotca/tatemono-towers/main/docs/images/thumbnail.png" alt="Towers and buildings drawn to one scale, Burj Khalifa first, with a person beside it" width="1200"></picture></a></p>

# Tatemono Towers <sub>建物</sub> — real towers and buildings, to scale

**Real towers and buildings, to scale, in metres. / 実在の塔や建物を、同じ縮尺で。単位はメートルです。**

Burj Khalifa, Merdeka 118, Tokyo Skytree, the CN Tower, the Eiffel Tower and more of the world's tallest, with the Statue of Liberty, a ten-storey building and a 1.8 m person for scale. One description of each gives a 3D mesh and a to-scale SVG drawing, so the two always agree. Some are still being built, were cancelled or come from stories, and each one says which. No dependencies; `three` is needed only for the 3D entry.

ブルジュ・ハリファ、ムルデカ118、東京スカイツリー、CNタワー、エッフェル塔など、世界の高い塔やビルを収録しています。大きさの目安として、自由の女神像、10階建てのビル、身長1.8mの人も入っています。どれも一つの定義から3Dのメッシュと縮尺どおりの SVG の図ができるので、二つがずれることはありません。建設中のもの、計画が中止になったもの、物語に出てくるものもあり、どれに当たるかを一つずつ記しています。ほかのパッケージには依存しません。3Dを使うときだけ `three` が必要です。

[![CI](https://github.com/johnmorrisdotca/tatemono-towers/actions/workflows/ci.yml/badge.svg)](https://github.com/johnmorrisdotca/tatemono-towers/actions/workflows/ci.yml)
[![licence](https://img.shields.io/badge/licence-MIT-2f5d4a)](LICENSE)
![dependencies](https://img.shields.io/badge/dependencies-0-2f5d4a)
![TypeScript](https://img.shields.io/badge/TypeScript-types%20included-2f5d4a)

[Play the demo →](https://johnmorrisdotca.github.io/tatemono-towers/) · [Documentation](https://johnmorrisdotca.github.io/tatemono-towers/docs/) · [Getting started](docs/guides/getting-started.md) · [API reference](https://johnmorrisdotca.github.io/tatemono-towers/api.html)

<p align="center">
<picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/johnmorrisdotca/tatemono-towers/main/docs/images/hero-desk-dark.webp"><img src="https://raw.githubusercontent.com/johnmorrisdotca/tatemono-towers/main/docs/images/hero-desk-light.webp" alt="The demo on a desk: Burj Khalifa in 3D, with a search, groups and cards to choose a landmark beside it" width="640"></picture>
<em>On a desk: choose a landmark, turn it, or see it as a drawing.</em>
</p>
<p align="center">
<picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/johnmorrisdotca/tatemono-towers/main/docs/images/night-desk-dark.webp"><img src="https://raw.githubusercontent.com/johnmorrisdotca/tatemono-towers/main/docs/images/night-desk-light.webp" alt="One World Trade Center at night in the demo, with its office lights on and the city lit around it" width="640"></picture>
<em>After dark: the offices light up, and each landmark has its own night lights.</em>
</p>
<p align="center">
<picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/johnmorrisdotca/tatemono-towers/main/docs/images/hero-phone-dark.webp"><img src="https://raw.githubusercontent.com/johnmorrisdotca/tatemono-towers/main/docs/images/hero-phone-light.webp" alt="The demo on a phone, with Burj Khalifa in 3D and its height under it" width="260"></picture>
<em>On a phone, the model comes first and the choices follow.</em>
</p>

## In 30 seconds / 30秒で始める

```sh
npm install @johnmorrisdotca/tatemono-towers
```

```js
import { svgOf } from "@johnmorrisdotca/tatemono-towers";

const picture = svgOf("eiffel-tower", { unit: 1 }); // 1 pixel to a metre
console.log(picture.height); // about 330
```

In a page, without a build:

ビルドなしで、ページに直接置くこともできます。

```html
<div id="landmark"></div>
<script type="module">
  import { svgOf } from "https://cdn.jsdelivr.net/npm/@johnmorrisdotca/tatemono-towers@0/+esm";
  document.getElementById("landmark").innerHTML = svgOf("eiffel-tower", { unit: 1 }).svg;
</script>
```

## Who it is for / こんな人に

- **Comparing sizes** — a page that says something is "as tall as the Eiffel Tower" can show it, to scale. / **大きさを比べたい人**：「エッフェル塔と同じ高さ」という話を、縮尺どおりの図で見せられます。
- **Teachers** — a line-up with a person in it says more than a number. / **先生**：人を並べた図は、数字よりも大きさが伝わります。
- **three.js scenes** — landmarks in metres that stand on the ground at the right size. / **three.js で作る人**：地面の上に正しい大きさで置けるモデルです。
- **Games and maps** — small SVG drawings for a card or a marker. / **ゲームや地図を作る人**：カードや目印に使える小さな SVG の図です。

## Features / できること

- Heights in metres, each with [its source](#where-it-comes-from-and-where-it-is-used--由来と使われている場所). / 高さはメートル単位で、それぞれ出典があります。
- A to-scale [SVG drawing](#use-it-in-your-project--プロジェクトで使う) from five sides or any angle. / 5つの向きや好きな角度から描ける、縮尺どおりの SVG の図。
- A [3D mesh](#in-threejs--threejs-で使う) for three.js, or the plain numbers for anything else. / three.js 用の3Dメッシュ。ほかで使うための数値データもあります。
- Two levels of detail, `light` for a line-up and `full` for a close look. / 細かさは2段階で、並べて見る用の `light` と、近くで見る用の `full` があります。
- Names, places, licences and credits in English and Japanese. / 名前、場所、ライセンス、クレジットは英語と日本語の両方。
- Day, golden hour, dusk and night in three.js, with each landmark's lights after dark. / three.js では、昼、ゴールデンアワー、夕暮れ、夜を選べます。日が暮れると、建物ごとの照明がつきます。
- Something to stand in: a city, a square, a garden, grass, sand, rock or water. / 周りの景色として、街、広場、庭、芝生、砂漠、岩場、水面の中から、建物に合うものが表示されます。

### What's in it / 入っているもの

| id | Height / 高さ | English | 日本語 |
| --- | --- | --- | --- |
| `the-illinois` | 1758.7 m | The Illinois | ザ・イリノイ |
| `sky-mile-tower` | 1700 m | Sky Mile Tower | スカイマイルタワー |
| `jeddah-tower` | 1008 m | Jeddah Tower | ジッダ・タワー |
| `burj-khalifa` | 828 m (tip 829.8 m) | Burj Khalifa | ブルジュ・ハリファ |
| `barad-dur` | 720 m | Barad-dûr | バラド＝ドゥーア |
| `merdeka-118` | 678.9 m (tip 680.5 m) | Merdeka 118 | ムルデカ118 |
| `tokyo-skytree` | 634 m | Tokyo Skytree | 東京スカイツリー |
| `shanghai-tower` | 632 m | Shanghai Tower | 上海タワー |
| `chicago-spire` | 610 m | Chicago Spire | シカゴ・スパイア |
| `canton-tower` | 604 m | Canton Tower | 広州塔 |
| `makkah-clock-royal-tower` | 601 m | Makkah Clock Royal Tower | マッカ・ロイヤル・クロックタワー |
| `ping-an-finance-center` | 599.1 m | Ping An Finance Center | 平安国際金融センター |
| `lotte-world-tower` | 554.5 m (tip 555.7 m) | Lotte World Tower | ロッテワールドタワー |
| `cn-tower` | 553.3 m | CN Tower | CNタワー |
| `one-world-trade-center` | 541.3 m (tip 546.2 m) | One World Trade Center | ワン・ワールドトレードセンター |
| `ostankino-tower` | 540.1 m | Ostankino Tower | オスタンキノ・タワー |
| `guangzhou-ctf-finance-centre` | 530 m | Guangzhou CTF Finance Centre | 広州周大福金融中心 |
| `tianjin-ctf-finance-centre` | 530 m (tip 530.4 m) | Tianjin CTF Finance Centre | 天津周大福金融中心 |
| `citic-tower` | 527.7 m | CITIC Tower | 中信タワー |
| `taipei-101` | 508 m | Taipei 101 | 台北101 |
| `shanghai-world-financial-center` | 492 m (tip 494.3 m) | Shanghai World Financial Center | 上海環球金融中心 |
| `international-commerce-centre` | 484 m | International Commerce Centre | 環球貿易広場 |
| `wuhan-greenland-center` | 475.6 m | Wuhan Greenland Center | 武漢グリーンランドセンター |
| `central-park-tower` | 472.4 m | Central Park Tower | セントラルパークタワー |
| `oriental-pearl-tower` | 468 m | Oriental Pearl Tower | 東方明珠電視塔 |
| `lakhta-center` | 462 m | Lakhta Center | ラフタ・センター |
| `petronas-towers` | 451.9 m | Petronas Towers | ペトロナスツインタワー |
| `willis-tower` | 442.1 m (tip 527 m) | Willis Tower | ウィリス・タワー |
| `avengers-tower` | 424 m | Avengers Tower | アベンジャーズ・タワー |
| `kl-tower` | 421 m | KL Tower | KLタワー |
| `tatlins-tower` | 400 m | Tatlin's Tower | タトリンの塔 |
| `empire-state-building` | 381 m (tip 443.2 m) | Empire State Building | エンパイアステートビル |
| `berlin-tv-tower` | 368 m | Berlin TV Tower | ベルリンテレビ塔 |
| `the-strat` | 350.2 m | The Strat | ザ・ストラット |
| `tokyo-tower` | 333 m | Tokyo Tower | 東京タワー |
| `ryugyong-hotel` | 330.02 m | Ryugyong Hotel | 柳京ホテル |
| `eiffel-tower` | 330 m | Eiffel Tower | エッフェル塔 |
| `sky-tower-auckland` | 328 m | Sky Tower | スカイタワー |
| `burj-al-arab` | 321 m | Burj Al Arab | ブルジュ・アル・アラブ |
| `chrysler-building` | 319 m | Chrysler Building | クライスラービル |
| `the-shard` | 309.6 m | The Shard | ザ・シャード |
| `sydney-tower` | 309 m | Sydney Tower | シドニー・タワー |
| `jinping-i-dam` | 305 m | Jinping-I Dam | 錦屏第一ダム |
| `akashi-kaikyo-bridge` | 271.8 m | Akashi Kaikyo Bridge | 明石海峡大橋 |
| `n-seoul-tower` | 236.7 m | N Seoul Tower | Nソウルタワー |
| `golden-gate-bridge` | 227.4 m | Golden Gate Bridge | ゴールデン・ゲート・ブリッジ |
| `hoover-dam` | 221.4 m | Hoover Dam | フーバーダム |
| `contra-dam` | 220 m | Contra Dam | コントラダム |
| `daniel-johnson-dam` | 214 m | Daniel-Johnson Dam | ダニエル・ジョンソン・ダム |
| `hassan-ii-mosque` | 210 m | Hassan II Mosque | ハッサン2世モスク |
| `marina-bay-sands` | 207 m | Marina Bay Sands | マリーナベイ・サンズ |
| `itaipu-dam` | 196 m | Itaipu Dam | イタイプダム |
| `gateway-arch` | 192 m | Gateway Arch | ゲートウェイ・アーチ |
| `calgary-tower` | 190.8 m | Calgary Tower | カルガリータワー |
| `kuwait-towers` | 187 m | Kuwait Towers | クウェート・タワー |
| `kurobe-dam` | 186 m | Kurobe Dam | 黒部ダム |
| `euromast` | 186 m | Euromast | ユーロマスト |
| `space-needle` | 184.4 m | Space Needle | スペースニードル |
| `three-gorges-dam` | 181 m | Three Gorges Dam | 三峡ダム |
| `sagrada-familia` | 172.5 m | Sagrada Família | サグラダ・ファミリア |
| `reunion-tower` | 171 m | Reunion Tower | リユニオン・タワー |
| `washington-monument` | 169.05 m | Washington Monument | ワシントン記念塔 |
| `grand-coulee-dam` | 167.6 m | Grand Coulee Dam | グランドクーリーダム |
| `paris-las-vegas-eiffel-tower` | 164.592 m | Eiffel Tower, Paris Las Vegas | パリス・ラスベガスのエッフェル塔 |
| `harbour-centre` | 147 m | Vancouver Lookout at Harbour Centre | ハーバーセンターのバンクーバー展望台 |
| `great-mosque-of-mecca` | 139 m | Great Mosque of Mecca | メッカの大モスク |
| `great-pyramid` | 138.5 m | Great Pyramid of Giza | ギザの大ピラミッド |
| `hogwarts` | 138 m | Hogwarts | ホグワーツ |
| `st-peters-basilica` | 133.3 m | St. Peter's Basilica | サン・ピエトロ大聖堂 |
| `sydney-harbour-bridge` | 130 m | Sydney Harbour Bridge | シドニー・ハーバーブリッジ |
| `kariba-dam` | 128 m | Kariba Dam | カリバダム |
| `aswan-high-dam` | 111 m | Aswan High Dam | アスワン・ハイ・ダム |
| `luxor-las-vegas` | 108.8136 m | Luxor Las Vegas | ルクソール・ラスベガス |
| `emerald-city` | 108 m | Emerald City | エメラルドの都 |
| `palace-of-westminster` | 98.5 m | Palace of Westminster | ウェストミンスター宮殿 |
| `elizabeth-tower` | 96 m | Elizabeth Tower (Big Ben) | エリザベス・タワー（ビッグ・ベン） |
| `notre-dame` | 96 m | Notre-Dame de Paris | パリのノートルダム大聖堂 |
| `statue-of-liberty` | 92.99 m | Statue of Liberty | 自由の女神像 |
| `taj-mahal` | 73 m | Taj Mahal | タージ・マハル |
| `sydney-opera-house` | 67 m | Sydney Opera House | シドニー・オペラハウス |
| `saint-basils-cathedral` | 65 m | Saint Basil's Cathedral | 聖ワシリイ大聖堂 |
| `tower-bridge` | 65 m | Tower Bridge | タワーブリッジ |
| `angkor-wat` | 65 m | Angkor Wat | アンコール・ワット |
| `neuschwanstein` | 65 m | Neuschwanstein Castle | ノイシュヴァンシュタイン城 |
| `blue-mosque` | 64 m | Blue Mosque | ブルーモスク |
| `hagia-sophia` | 60 m | Hagia Sophia | アヤソフィア |
| `pantheon` | 58 m | Pantheon | パンテオン |
| `leaning-tower-of-pisa` | 56.67 m | Leaning Tower of Pisa | ピサの斜塔 |
| `arc-de-triomphe` | 49.54 m | Arc de Triomphe | 凱旋門 |
| `colosseum` | 48 m | Colosseum | コロッセオ |
| `himeji-castle` | 46.4 m | Himeji Castle | 姫路城 |
| `grand-palace-bangkok` | 45 m | Grand Palace | 王宮 |
| `cathedral-of-brasilia` | 42 m | Cathedral of Brasília | ブラジリア大聖堂 |
| `petra-treasury` | 39.1 m | The Treasury at Petra | ペトラの宝物殿 |
| `christ-the-redeemer` | 38 m | Christ the Redeemer | コルコバードのキリスト像 |
| `ten-storey-building` | 30 m | Ten-storey building | 10階建てのビル |
| `el-castillo` | 30 m | El Castillo, Chichen Itza | チチェン・イッツァのエル・カスティーヨ |
| `hall-of-supreme-harmony` | 30 m | Hall of Supreme Harmony | 太和殿 |
| `brandenburg-gate` | 26 m | Brandenburg Gate | ブランデンブルク門 |
| `buckingham-palace` | 24 m | Buckingham Palace | バッキンガム宮殿 |
| `louvre-pyramid` | 21.6 m | Louvre Pyramid | ルーヴル・ピラミッド |
| `parthenon` | 18 m | Parthenon | パルテノン神殿 |
| `machu-picchu` | 16.8 m | Machu Picchu | マチュ・ピチュ |
| `kamakura-buddha` | 13.35 m | Great Buddha of Kamakura | 鎌倉大仏 |
| `ahu-tongariki` | 10.6 m | Ahu Tongariki | アフ・トンガリキ |
| `great-wall-at-mutianyu` | 8.5 m | Great Wall of China (Mutianyu) | 万里の長城（慕田峪） |
| `stonehenge` | 7.3 m | Stonehenge | ストーンヘンジ |
| `person` | 1.8 m | Person | 人 |

A height is the official one. Where antennas reach higher, the tip is given too, and the model and drawing stand to the tip.

高さは公式の数字です。アンテナがそれより高い場合は先端の高さ（tip）も書いています。モデルと図は先端までの高さです。

<table>
<tr>
<td><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/johnmorrisdotca/tatemono-towers/main/docs/images/skytree-desk-dark.webp"><img src="https://raw.githubusercontent.com/johnmorrisdotca/tatemono-towers/main/docs/images/skytree-desk-light.webp" alt="Tokyo Skytree in 3D, with its lattice and two observation decks" width="420"></picture><br><em>Tokyo Skytree, 634 m.</em></td>
<td><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/johnmorrisdotca/tatemono-towers/main/docs/images/makkah-desk-dark.webp"><img src="https://raw.githubusercontent.com/johnmorrisdotca/tatemono-towers/main/docs/images/makkah-desk-light.webp" alt="The Makkah Clock Royal Tower in 3D, with its clock faces and the lower towers round it" width="420"></picture><br><em>Makkah Clock Royal Tower, 601 m.</em></td>
</tr>
<tr>
<td><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/johnmorrisdotca/tatemono-towers/main/docs/images/petronas-desk-dark.webp"><img src="https://raw.githubusercontent.com/johnmorrisdotca/tatemono-towers/main/docs/images/petronas-desk-light.webp" alt="The two Petronas Towers in 3D, joined by their bridge" width="420"></picture><br><em>Petronas Towers, 451.9 m.</em></td>
<td><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/johnmorrisdotca/tatemono-towers/main/docs/images/liberty-desk-dark.webp"><img src="https://raw.githubusercontent.com/johnmorrisdotca/tatemono-towers/main/docs/images/liberty-desk-light.webp" alt="The Statue of Liberty on its pedestal and star-shaped fort, in 3D" width="420"></picture><br><em>The Statue of Liberty, with pedestal and fort.</em></td>
</tr>
<tr>
<td colspan="2"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/johnmorrisdotca/tatemono-towers/main/docs/images/line-up-desk-dark.webp"><img src="https://raw.githubusercontent.com/johnmorrisdotca/tatemono-towers/main/docs/images/line-up-desk-light.webp" alt="The line-up: the tallest towers standing on one ground line, with a person beside the first" width="640"></picture><br><em>All at one scale, the tallest first, beside a person.</em></td>
</tr>
<tr>
<td colspan="2"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/johnmorrisdotca/tatemono-towers/main/docs/images/embed-desk-dark.webp"><img src="https://raw.githubusercontent.com/johnmorrisdotca/tatemono-towers/main/docs/images/embed-desk-light.webp" alt="The panel that writes the code to put a landmark in your own page, with a preview" width="640"></picture><br><em>Pick a landmark and a size, and copy the code.</em></td>
</tr>
</table>

Phone line-up / スマートフォンの「並べて比べる」画面:

<p align="center">
<picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/johnmorrisdotca/tatemono-towers/main/docs/images/line-up-phone-dark.webp"><img src="https://raw.githubusercontent.com/johnmorrisdotca/tatemono-towers/main/docs/images/line-up-phone-light.webp" alt="The same line-up at the width of a phone screen" width="260"></picture>
<em>The line-up fits a narrow screen too.</em>
</p>

## Use it in your project / プロジェクトで使う

### Install / インストール

```sh
npm install @johnmorrisdotca/tatemono-towers
pnpm add @johnmorrisdotca/tatemono-towers
yarn add @johnmorrisdotca/tatemono-towers
```

A page with no bundler loads it from a CDN, `https://cdn.jsdelivr.net/npm/@johnmorrisdotca/tatemono-towers@0/+esm`, or from unpkg.

バンドラーを使わないページでは、CDN（jsDelivr か unpkg）から読み込みます。

### Install under another name / 別の名前でインストールする

```sh
npm install landmarks@npm:@johnmorrisdotca/tatemono-towers
```

```ts no-check
import { svgOf } from "landmarks";
```

### On a server / サーバーで使う

The drawings are plain strings, made without a browser.

図はただの文字列で、ブラウザーなしで作れます。

```js
import { writeFileSync } from "node:fs";
import { svgOf } from "@johnmorrisdotca/tatemono-towers";

writeFileSync("statue.svg", svgOf("statue-of-liberty", { unit: 4 }).svg);
```

### With a bundler and TypeScript / バンドラーと TypeScript

Vite and webpack need nothing special, and the types come with the package. There is no element or framework component: a drawing is a string that React, Vue, Svelte or Angular can show like any other markup.

Vite や webpack では特別な設定はいりません。型定義もパッケージに入っています。カスタム要素やフレームワーク用の部品はありません。図は文字列なので、React、Vue、Svelte、Angular のどれでも表示できます。

### The Sunken City / 沈んだ街

[The Sunken City](docs/guides/pages-and-bundlers.md) has sixteen blocks with streets, eight kinds of buildings, a park and a fountain. Import `city` from `./places/city` and use `loadDivePlace` from `./three` for a close or distant view. The mesh includes collision boxes and clear paths through the streets and shops.

[沈んだ街](docs/guides/ja/pages-and-bundlers.md)には16の街区があり、道、8種類の建物、公園、噴水があります。`./places/city` から `city` を読み込み、`./three` の `loadDivePlace` で近くから見るか遠くから見るかを選びます。メッシュには衝突判定用の箱と、道や店の中を通れるルートが付いています。

### In three.js / three.js で使う

```js
import { objectOf } from "@johnmorrisdotca/tatemono-towers/three";

const tower = objectOf("eiffel-tower", "full");
console.log(tower.children.length); // one mesh for each material
```

Metres, y up, the ground at 0, the front towards +z. `meshOf(id, detail)` gives the plain positions, normals, shades and indices.

単位はメートル、y軸が上、地面が0、正面は+z方向です。`meshOf(id, detail)` で座標などの数値がそのまま取れます。

### A picture in the windows / 窓に絵を映す

`windowsOf(id)` gives the number of windows around the widest floor, the number of floors with windows and the height in metres. It returns `undefined` without glass. `lightWindows` takes a texture of any size. Its left edge starts at the front (+z) and runs around towards +x. The bottom is at ground level and the top reaches the highest window. Each window takes one colour. Black leaves it dark. Update the same texture with `needsUpdate`, or pass `null` to bring back the office lights. You can share the texture between buildings and dispose of it yourself.

`windowsOf(id)` で、いちばん広い階の窓の数、窓のある階の数、一番上の窓までの高さ（メートル）がわかります。ガラスがないときは `undefined` を返します。`lightWindows` には好きな大きさのテクスチャを渡せます。絵の左端を建物の正面（+z）に合わせ、+x 方向に建物を一周するように絵を巻き付けます。絵の下端は地面の高さ、上端はいちばん上の窓の高さに合います。それぞれの窓には絵の色が1色ずつ映り、黒い部分に当たる窓は暗いままです。同じテクスチャを更新したら `needsUpdate` を設定します。`null` を渡すとオフィスの明かりに戻ります。テクスチャは複数の建物で共有でき、使い終わったら自分で破棄します。

```js
import { DataTexture } from "three";
import { lightWindows, objectOf, windowsOf } from "@johnmorrisdotca/tatemono-towers/three";

const id = "ten-storey-building";
const building = objectOf(id);
const { columns, floors } = windowsOf(id);
const pixels = new Uint8Array(columns * floors * 4);
const picture = new DataTexture(pixels, columns, floors);
lightWindows(building, picture, { strength: 1 });

function stripe(row) {
  pixels.fill(0);
  for (let x = 0; x < columns; x++) pixels.set([40, 180, 255, 255], 4 * (row * columns + x));
  picture.needsUpdate = true;
}
stripe(0);
```

### In an iframe / iframe で使う

```html
<iframe src="https://johnmorrisdotca.github.io/tatemono-towers/embed.html?id=eiffel-tower" title="Eiffel Tower"
  width="240" height="336" loading="lazy" style="border: 0"></iframe>
```

The address takes `id`, `view` and `lang`.

アドレスには `id`、`view`、`lang` を指定できます。

## Examples / 使用例

### The height of each / それぞれの高さ

```js
import { LANDMARKS } from "@johnmorrisdotca/tatemono-towers";

for (const one of LANDMARKS) console.log(one.name.en, one.height);
```

### From another side / ほかの向きから

```js
import { svgOf } from "@johnmorrisdotca/tatemono-towers";

console.log(svgOf("eiffel-tower", { unit: 1, view: "three-quarter" }).width);
console.log(svgOf("eiffel-tower", { unit: 1, view: { az: 20, el: 10 } }).width);
```

### Two side by side, to scale / 同じ縮尺で二つ並べる

```js
import { svgGroupOf } from "@johnmorrisdotca/tatemono-towers";

const building = svgGroupOf("ten-storey-building", { x: 30, y: 340, unit: 1 });
const tower = svgGroupOf("eiffel-tower", { x: 160, y: 340, unit: 1 });
const picture = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 350">${building.svg}${tower.svg}</svg>`;
console.log(picture.length > 0);
```

### A person for scale / 大きさの目安になる人

```js
import { PERSON, svgGroupOf } from "@johnmorrisdotca/tatemono-towers";

console.log(svgGroupOf(PERSON.id, { x: 10, y: 100, unit: 40 }).height); // about 72
```

### Credits beside a drawing / 図に添えるクレジット

```js
import { landmarkOf } from "@johnmorrisdotca/tatemono-towers";

const { name, shape } = landmarkOf("statue-of-liberty");
console.log(`${name.en}: ${shape.credit.en}. ${shape.licence.en}.`);
console.log(`${name.ja}：${shape.credit.ja}。`);
```

### Where it stands / 建っている場所

Every real building carries `at`, the middle of its foot in degrees of WGS 84, and `turn`, the compass bearing its front (+z) really looks, in degrees clockwise from north. To stand a model on a map, put it at `at` and turn its +z towards `turn`. The ten-storey building and the person have neither.

実在する建物には、足元の中心の経度と緯度（WGS 84、度）を表す `at` と、モデルの正面（+z）が実際に向いている方角を北から時計回りの度で表す `turn` があります。地図に置くときは、`at` の位置に合わせて、+z を `turn` の方角に向けます。10階建てのビルと人にはありません。

```js
import { landmarkOf } from "@johnmorrisdotca/tatemono-towers";

const { at, turn } = landmarkOf("washington-monument");
console.log(at.lon, at.lat); // -77.0353 38.8894
console.log(turn); // 90: its front, +z, looks due east
```

### The size of a mesh / メッシュの大きさ

```js
import { boundsOf, meshOf, triangleCount } from "@johnmorrisdotca/tatemono-towers";

const mesh = meshOf("eiffel-tower", "light");
console.log(triangleCount(mesh), boundsOf(mesh).max[1]);
```

## API

| Import / 読み込み元 | What it holds / 内容 |
| --- | --- |
| `@johnmorrisdotca/tatemono-towers` | Landmarks, meshes and drawings / 建物、メッシュ、図 |
| `@johnmorrisdotca/tatemono-towers/three` | three.js objects / three.js のオブジェクト |

| Call / 呼び出し | What it does / はたらき |
| --- | --- |
| `svgOf(id, options)` | A whole SVG picture / SVG の図まるごと一枚 |
| `svgGroupOf(id, options)` | A `<g>` placed in your drawing / 自分の図に置く `<g>` |
| `meshOf(id, detail)` | The triangles / 三角形のデータ |
| `objectOf(id, detail)` | A three.js group / three.js の Group |
| `landmarkOf(id)` | The record: name, height, credits / 名前、高さ、クレジットの記録 |

The [full reference](https://johnmorrisdotca.github.io/tatemono-towers/api.html) has every export. / すべてのエクスポートは [API の一覧](https://johnmorrisdotca.github.io/tatemono-towers/api.html)（英語）にあります。

## Theming / 見た目の調整

The colours are in `MATERIALS`, one for each surface. A drawing is filled paths with those colours, lit from over the viewer's left shoulder; there is no option to change them yet. The demo's sky is the page's own CSS, light or dark.

色は素材ごとに `MATERIALS` で定義しています。図は、その色で塗ったパスでできていて、見る人の左上から光が当たるように描いています。色を変える設定は、まだありません。デモの空の色はページの CSS で決めていて、ライト表示とダーク表示があります。

## Limits / できないこと

- Fine carving, most lettering, logos and the buildings around each one are simplified or left out. / 細かい彫刻、ほとんどの文字、ロゴ、周りの建物は、簡単にするか省いています。
- The shapes are drawings for comparing and looking, not surveys. / 形は比べたり眺めたりするためのもので、測量図ではありません。
- A drawing is made from the `light` model unless you ask for `detail: "full"`, which has every bar and pane and can be several megabytes. / 図は `light` のモデルから作ります。`detail: "full"` を指定すると、骨組みや窓の一つ一つまで描きますが、数MBになることがあります。
- After dark the Eiffel Tower is a plain golden glow without the sparkle; the company that runs it claims rights over pictures of its night lighting. / このパッケージでは、夜のエッフェル塔は金色に光るだけで、点滅する演出は再現していません。塔の運営会社は、夜のライトアップの画像の権利を主張しています。
- The surroundings are made up to suit each place; they are not a map of it. / 周りの景色はその場所らしく作ったもので、実際の地図ではありません。

## Accessibility / アクセシビリティ

`svgOf` gives each picture `role="img"` and the landmark's English name as its label; set your own for another language. In the demo, every choice is a button that works from the keyboard, the 3D view takes the arrow keys, nothing moves unless asked, and each tab is checked at a phone's width. The 3D view itself says only the landmark's name to a screen reader.

`svgOf` の図には `role="img"` と、英語の名前のラベルが付きます。ほかの言語にする場合は、自分で付けてください。デモの選択肢はすべて、キーボードで操作できるボタンです。3Dの表示は矢印キーで動かせます。操作しないかぎり、何も動きません。どのタブも、スマートフォンの幅で確認しています。3Dの表示は、スクリーンリーダーには建物の名前だけを伝えます。

## Browser support / 対応ブラウザー

Any current browser draws the SVG. The 3D view needs WebGL 2. Node 22 or later for scripts.

SVG の図は、最近のブラウザーならどれでも表示できます。3Dの表示には WebGL 2 が必要です。スクリプトで使う場合は Node 22 以上が必要です。

## Languages / 言語

Names, places and credits come in English and Japanese. The demo and the guides switch between the two; add `?lang=ja` to an address.

名前、場所、クレジットは英語と日本語があります。デモとガイドは切り替えられます。アドレスに `?lang=ja` を付けると、日本語で表示します。

## Roadmap / 今後の予定

More towers and buildings. Real ones are traced from pictures and drawings of them. Nothing goes into the package that others could not reuse, and no company logos.

塔や建物を増やす予定です。実在の建物は、写真や図面をなぞって作ります。ほかの人が再利用できないものや、会社のロゴは、パッケージに入れません。

## Architecture / 構成

`src/landmarks/` has one file for each landmark, which builds triangles with `src/mesh.ts`. `src/svg.ts` draws those triangles flat, and `src/three.ts` hands them to three.js. `demo/` is the page and `scripts/` builds it.

`src/landmarks/` に建物ごとのファイルがあり、`src/mesh.ts` で三角形を組み立てます。`src/svg.ts` はそれを平らに描き、`src/three.ts` は three.js に渡します。`demo/` はページで、`scripts/` がそれを作ります。

<a name="the-name"></a>

## The name / 名前

建物 (*tatemono*) is Japanese for a building.

「建物」は、家やビルなど、建てられた物のことです。

## Where it comes from, and where it is used / 由来と使われている場所

The Eiffel Tower follows plate I of Gustave Eiffel's book of 1900, and the Statue of Liberty the measured drawings HAER NY-138, both in the public domain. The newer towers are traced from photographs, architects' drawings and engineers' papers, and their heights come mostly from the Council on Tall Buildings and Urban Habitat. No photograph or drawing is in the package. The Sunken City, the ten-storey building and the person are our own designs. [NOTICE.md](NOTICE.md) names every source with its author and licence, and [docs/open-sources.md](docs/open-sources.md) says what else was looked at.

エッフェル塔はギュスターヴ・エッフェルの1900年の本の図版Iに、自由の女神像は実測図 HAER NY-138 に合わせています。どちらもパブリックドメインです。そのほかの塔は、写真や設計図をなぞり、構造の論文ももとにして作りました。高さの多くは、高層建築の記録を管理する団体 CTBUH の数字です。写真や図面はパッケージに入っていません。沈んだ街、10階建てのビル、人は独自のデザインです。出典は、作者とライセンスを付けてすべて [NOTICE.md](NOTICE.md) に書いています。ほかに調べた資料は [docs/open-sources.md](docs/open-sources.md)（英語）を見てください。

### Used by / 利用例

Nothing yet. / まだありません。

### The family / ファミリー

<!-- family:start (made by kazoku-family-readme from @johnmorrisdotca/kazoku-ui/family-template; change that, not this) -->
Tatemono Towers is one of a family of small packages, all made for the same site. [See them all](https://johnmorrisdotca.github.io/).
Each is at [github.com/johnmorrisdotca](https://github.com/johnmorrisdotca) or [github.com/spxis](https://github.com/spxis). Each is MIT unless it says otherwise.

Tatemono Towers は、同じサイトのために作られた小さなパッケージのファミリーの一つです。すべてのパッケージは[一覧ページ](https://johnmorrisdotca.github.io/)で見られます。どのパッケージも上の2つのアカウントのどちらかにあります。特に書かれていなければ、ライセンスは MIT です。

**Drawings / 図とイラスト**

- [Chizu](https://github.com/johnmorrisdotca/chizu) (地図), [demo](https://johnmorrisdotca.github.io/chizu/): maps of the world and its regions.
  世界と各地域の地図。
- [Dougu Sports](https://github.com/johnmorrisdotca/dougu-sports) (道具), [demo](https://johnmorrisdotca.github.io/dougu-sports/): sports emblems and gear as SVG.
  SVG のスポーツのエンブレムと用具。
- [Fuda Cards](https://github.com/johnmorrisdotca/fuda-cards) (札), [demo](https://johnmorrisdotca.github.io/fuda-cards/): frames for collectible cards.
  コレクション用のカード枠。
- [Hako Devices](https://github.com/johnmorrisdotca/hako-devices) (箱), [demo](https://johnmorrisdotca.github.io/hako-devices/): computer, phone and console drawings.
  コンピューター、携帯電話、ゲーム機の図。
- [Hata](https://github.com/johnmorrisdotca/hata) (旗), [demo](https://johnmorrisdotca.github.io/hata/): flags as SVG.
  SVG の旗。
- [Kamon Crests](https://github.com/johnmorrisdotca/kamon-crests) (家紋), [demo](https://johnmorrisdotca.github.io/kamon-crests/): Japanese family crests as SVG.
  日本の家紋を SVG で。
- [Koyomi Calendars](https://github.com/johnmorrisdotca/koyomi-calendars) (暦), [demo](https://johnmorrisdotca.github.io/koyomi-calendars/): calendar icons and calendars as SVG.
  SVG のカレンダーアイコンと月間カレンダー。
- [Kyogijo Stadiums](https://github.com/johnmorrisdotca/kyogijo-stadiums) (競技場), [demo](https://johnmorrisdotca.github.io/kyogijo-stadiums/): sports venues drawn to scale.
  縮尺どおりに描いた競技場。
- [Senshu Jerseys](https://github.com/johnmorrisdotca/senshu-jerseys) (選手), [demo](https://johnmorrisdotca.github.io/senshu-jerseys/): sports jerseys and kits as SVG.
  SVG のスポーツ用ジャージとユニフォーム。
- [Taisen Brackets](https://github.com/johnmorrisdotca/taisen-brackets) (対戦), [demo](https://johnmorrisdotca.github.io/taisen-brackets/): tournament brackets as SVG.
  SVG のトーナメント表。
- [Tatemono Towers](https://github.com/johnmorrisdotca/tatemono-towers) (建物), [demo](https://johnmorrisdotca.github.io/tatemono-towers/): towers and buildings drawn to scale. Not on npm yet.
  縮尺どおりに描いた塔や建物。npm ではまだ公開していません。

**Games / ゲーム**

- [Domino](https://github.com/johnmorrisdotca/domino) (ドミノ), [demo](https://johnmorrisdotca.github.io/domino/): dominoes and Mexican Train.
  ドミノとメキシカントレイン。
- [Gunjin](https://github.com/johnmorrisdotca/gunjin) (軍人), [demo](https://johnmorrisdotca.github.io/gunjin/): hidden-rank strategy games.
  駒の階級を隠して遊ぶ戦略ゲーム。
- [Hitotsu](https://github.com/johnmorrisdotca/hitotsu) (一つ), [demo](https://johnmorrisdotca.github.io/hitotsu/): a coloured-card shedding game.
  色つきのカードを出し切るゲーム。
- [Houseki](https://github.com/johnmorrisdotca/houseki) (宝石), [demo](https://johnmorrisdotca.github.io/houseki/): gem matching puzzles.
  宝石をそろえるパズル。
- [Jarajara](https://github.com/johnmorrisdotca/jarajara) (ジャラジャラ), [demo](https://johnmorrisdotca.github.io/jarajara/): mahjong tiles as SVG.
  SVG の麻雀牌。
- [Jirai](https://github.com/johnmorrisdotca/jirai) (地雷), [demo](https://johnmorrisdotca.github.io/jirai/): minesweeper with no guessing.
  当てずっぽうに頼らず解けるマインスイーパー。
- [Karakuri](https://github.com/johnmorrisdotca/karakuri) (からくり), [demo](https://johnmorrisdotca.github.io/karakuri/): eight hyper-casual puzzles.
  手軽に遊べる8種類のパズル。
- [Kazu](https://github.com/johnmorrisdotca/kazu) (数), [demo](https://johnmorrisdotca.github.io/kazu/): Sudoku and other number puzzles.
  ナンプレなどの数字パズル。
- [Korokoro](https://github.com/johnmorrisdotca/korokoro) (コロコロ), [demo](https://johnmorrisdotca.github.io/korokoro/): dice and their odds.
  ダイスと出目の確率。
- [Kumimoji](https://github.com/johnmorrisdotca/kumimoji) (組み文字), [demo](https://johnmorrisdotca.github.io/kumimoji/): a fast crossword tile game.
  文字タイルをクロスワードのように並べて速さを競うゲーム。
- [Kyuubu](https://github.com/johnmorrisdotca/kyuubu) (キューブ), [demo](https://johnmorrisdotca.github.io/kyuubu/): a cube puzzle, 2×2 to 7×7.
  回して遊ぶキューブパズル（2×2〜7×7）。
- [Meikyuu](https://github.com/johnmorrisdotca/meikyuu) (迷宮), [demo](https://johnmorrisdotca.github.io/meikyuu/): mazes on grids of many shapes.
  さまざまな形のマスで作る迷路。
- [Narabe](https://github.com/johnmorrisdotca/narabe) (並べ), [demo](https://johnmorrisdotca.github.io/narabe/): abstract board games on one engine.
  一つのエンジンで動くアブストラクトゲーム。
- [Sugoroku](https://github.com/johnmorrisdotca/sugoroku) (双六), [demo](https://johnmorrisdotca.github.io/sugoroku/): backgammon and its variants.
  バックギャモンとその派生ルール。
- [Suido](https://github.com/johnmorrisdotca/suido) (水道), [demo](https://johnmorrisdotca.github.io/suido/): a pipe puzzle.
  パイプをつなぐパズル。
- [Tenka](https://github.com/johnmorrisdotca/tenka) (天下), [demo](https://johnmorrisdotca.github.io/tenka/): a conquest game on a real map.
  実際の地図で遊ぶ征服ゲーム。
- [Tobiishi](https://github.com/johnmorrisdotca/tobiishi) (飛び石), [demo](https://johnmorrisdotca.github.io/tobiishi/): peg solitaire.
  ペグ・ソリティア。
- [Toranpu](https://github.com/johnmorrisdotca/toranpu) (トランプ), [demo](https://johnmorrisdotca.github.io/toranpu/): playing cards and solitaire.
  トランプとソリティア。
- [Tsunagi](https://github.com/johnmorrisdotca/tsunagi) (繋ぎ), [demo](https://johnmorrisdotca.github.io/tsunagi/): a connect-the-pairs puzzle.
  線をつなぐ論理パズル。

**Look-ups / 辞典・データ**

- [Bushu](https://github.com/johnmorrisdotca/bushu) (部首), [demo](https://johnmorrisdotca.github.io/bushu/): find a kanji by its parts.
  漢字を部品から探す。
- [Darekana](https://github.com/johnmorrisdotca/darekana) (誰かな), [demo](https://johnmorrisdotca.github.io/darekana/): Japanese family names looked up.
  日本の名字を調べる。
- [Jisho](https://github.com/johnmorrisdotca/jisho) (辞書), [demo](https://johnmorrisdotca.github.io/jisho/): Japanese words and kanji.
  日本語の単語と漢字。
- [Kinshu](https://github.com/johnmorrisdotca/kinshu) (金種), [demo](https://johnmorrisdotca.github.io/kinshu/): currencies, cash and exchange rates.
  通貨、現金、為替レート。
- [Kotoba](https://github.com/johnmorrisdotca/kotoba) (言葉), [demo](https://johnmorrisdotca.github.io/kotoba/): word lists and word-game rules.
  単語リストとことば遊びのルール。
- [Kuni](https://github.com/johnmorrisdotca/kuni) (国), [demo](https://johnmorrisdotca.github.io/kuni/): countries and their regions.
  世界の国と行政区画。
- [Meigen Sports](https://github.com/johnmorrisdotca/meigen-sports) (名言), [demo](https://johnmorrisdotca.github.io/meigen-sports/): sports quotations and history.
  スポーツの名言と歴史。
- [Nanori](https://github.com/johnmorrisdotca/nanori) (名乗り), [demo](https://johnmorrisdotca.github.io/nanori/): Japanese names for test data.
  テストデータ用の日本人の名前。

**Text tools / テキストツール**

- [Address Plus](https://github.com/johnmorrisdotca/address-plus) (アドレスプラス), [demo](https://johnmorrisdotca.github.io/address-plus/): address parsing and formatting.
  住所の解析と整形。
- [Dokokana](https://github.com/johnmorrisdotca/dokokana) (どこかな), [demo](https://johnmorrisdotca.github.io/dokokana/): Japanese name search.
  日本人の名前の検索。
- [Hikidashi](https://github.com/johnmorrisdotca/hikidashi) (引き出し), [demo](https://johnmorrisdotca.github.io/hikidashi/): tools for Japanese text.
  日本語の文章に使える小さなツール。
- [Kirimoji](https://github.com/johnmorrisdotca/kirimoji) (切り文字), [demo](https://johnmorrisdotca.github.io/kirimoji/): a Japanese word splitter, with readings.
  日本語の文章の分かち書きと読み。
- [Korasiku](https://github.com/johnmorrisdotca/korasiku) (コラシック), [demo](https://johnmorrisdotca.github.io/korasiku/): many terms found in a text at once.
  文章の中の多くの語をまとめて検索。
- [Ludishtein](https://github.com/johnmorrisdotca/ludishtein) (ルーディシュタイン), [demo](https://johnmorrisdotca.github.io/ludishtein/): the closest word in a list.
  いちばん近い単語の検索。

**Developer tools / 開発ツール**

- [REST in Pieces](https://github.com/spxis/rest-in-pieces) (レスト・イン・ピーシーズ), [demo](https://spxis.github.io/rest-in-pieces/): seeded test data and REST APIs.
  シード値で再現できるテストデータと REST API。
- [SumiLabu Client](https://github.com/johnmorrisdotca/sumilabu-client) (スミラブ・クライアント), [demo](https://johnmorrisdotca.github.io/sumilabu-client/): a ticket and telemetry client.
  チケットとテレメトリーのクライアント。
- [Tane](https://github.com/johnmorrisdotca/tane) (種), [demo](https://johnmorrisdotca.github.io/tane/): seeded random numbers.
  シード値で再現できる乱数。

**Fonts / フォント**

- [Asanova](https://github.com/johnmorrisdotca/asanova) (アサノヴァ), [demo](https://johnmorrisdotca.github.io/asanova/): a single-case Latin and kana display font.
  欧文大文字とかなの見出し用書体。
- [Dotastra](https://github.com/johnmorrisdotca/dotastra) (ドタストラ), [demo](https://johnmorrisdotca.github.io/dotastra/): an alphabet of bars and dots.
  棒と点だけのアルファベットのフォント。
- [Kamon Font](https://github.com/johnmorrisdotca/kamon-font) (家紋フォント), [demo](https://johnmorrisdotca.github.io/kamon-font/): Japanese family crests as a font.
  日本の家紋を収録したフォント。
- [Microma JP](https://github.com/johnmorrisdotca/michroma-jp) (ミクロマ), [demo](https://johnmorrisdotca.github.io/michroma-jp/): a wide Latin and kana display font.
  横長の欧文・かなの見出し用書体。
- [Moji Editor](https://github.com/johnmorrisdotca/moji-editor) (文字エディター), [demo](https://johnmorrisdotca.github.io/moji-editor/): an open-source glyph editor.
  フォントの字形を描くオープンソースのエディター。

**Space Program X**

- [Chikyu Earth](https://github.com/johnmorrisdotca/chikyu-earth) (地球), [demo](https://johnmorrisdotca.github.io/chikyu-earth/): a line-drawn globe.
  線画の地球儀。
- [Hoshi Stars](https://github.com/johnmorrisdotca/hoshi-stars) (星), [demo](https://johnmorrisdotca.github.io/hoshi-stars/): stars, constellations and sky maps.
  恒星、星座、星図。
- [Uchusen Rockets](https://github.com/johnmorrisdotca/uchusen-rockets) (宇宙船), [demo](https://johnmorrisdotca.github.io/uchusen-rockets/): rocket drawings and 3D views.
  ロケットの図と3D表示。
- [Wakusei Planets](https://github.com/johnmorrisdotca/wakusei-planets) (惑星), [demo](https://johnmorrisdotca.github.io/wakusei-planets/): the Sun, planets and moons.
  太陽、惑星、衛星。


**This package is Tatemono Towers.** All the demos share one header and footer and link to each other.

**このパッケージは Tatemono Towers です。** デモはすべて同じヘッダーとフッターを使っていて、どのデモからもほかのデモに移れます。
<!-- family:end -->

## Development / 開発

```sh
pnpm install
pnpm check
pnpm test:freeze
pnpm site && node scripts/serve.mjs 6600
pnpm pictures
```

`pnpm check` runs lint, types, every example, the tests with their coverage floor, the guides and this README. `pnpm test:freeze` checks that the 3D view draws nothing when nothing moves. `pnpm pictures` retakes the pictures above.

`pnpm check` は、lint、型チェック、すべての使用例、テストとカバレッジの下限、ガイド、この README を確かめます。`pnpm test:freeze` は、何も動いていないときに3Dの表示が描き直されないことを確かめます。`pnpm pictures` は上の画像を撮り直します。

## Contributing / 貢献

Open an issue. A new landmark names what it was traced or copied from, in its record and in NOTICE.md; [AGENTS.md](AGENTS.md) has the rules.

問題や提案は issue へどうぞ。新しい建物を作るときは、なぞった元やコピーした元を、建物の記録と NOTICE.md に書いてください。決まりは [AGENTS.md](AGENTS.md)（英語）にあります。

## Changes / 変更履歴

See [CHANGELOG.md](CHANGELOG.md).

[CHANGELOG.md](CHANGELOG.md) を見てください。

## Licence / ライセンス

MIT, code and shapes. See [LICENSE](LICENSE).

コードも形も MIT ライセンスです。[LICENSE](LICENSE) を見てください。
