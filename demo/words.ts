// Every word of the page's own, in both languages. The build writes the English into the page and the page switches it.
export const SITE = "https://johnmorrisdotca.github.io/tatemono-towers/";
export const REPO = "https://github.com/johnmorrisdotca/tatemono-towers";

export const TEXTS = {
  en: {
    name: "Tatemono Towers",
    what: "Real towers and buildings, to scale",
    description: "The Eiffel Tower, the Statue of Liberty and a ten-storey building in metres, as 3D models and to-scale drawings you can put in your own page.",
  },
  ja: { name: "建物 Tatemono Towers", what: "実物の塔や建物を、同じ縮尺で", description: "エッフェル塔、自由の女神像、10階建てのビルを、メートル単位の3Dモデルと縮尺どおりの図にしました。自分のページにも置けます。" },
};

export const WORDS = {
  en: {
    pitch: "Real towers and buildings in metres, as 3D models and to-scale drawings.",
    name: "“建物” (tatemono) is Japanese for a building.",
    nameLink: "About the name",
    lineupTab: "Line-up",
    sourcesTab: "Sources",
    choose: "Choose a landmark",
    model: "3D model",
    turnHint: "Drag to turn it. Pinch or scroll to zoom.",
    no3d: "This browser cannot show 3D. The drawing still works.",
    drawing: "Drawing",
    side: "Side",
    front: "Front",
    threeQuarter: "Three-quarter",
    right: "Right",
    back: "Back",
    left: "Left",
    saveSvg: "Save SVG",
    code: "Use it in your code",
    copy: "Copy",
    heightLabel: "Height",
    place: "Place",
    finished: "Finished",
    licence: "Licence",
    credit: "Credit",
    basedOn: "Made from",
    heightFrom: "Height from",
    lineupLede: "All at one scale, beside a person 1.8 m tall.",
    fit: "Show up to",
    leftOut: "Taller ones are left out, so the small ones can be seen.",
    person: "Person",
    sourcesLede: "What each shape is made from, and where each height comes from.",
    rule: "Every shape was made for this package: traced from pictures and drawings of the real thing, or our own design.",
    notice: "Notice and licence",
    looked: "Open sources looked at",
    guides: "Guides",
    useLede: "Put a landmark in your own page.",
    preview: "Preview",
  },
  ja: {
    pitch: "実物の塔や建物を、メートル単位の3Dモデルと縮尺どおりの図にしました。",
    name: "「建物」は、家やビルなど、建てられた物のことです。",
    nameLink: "名前について",
    lineupTab: "並べて比べる",
    sourcesTab: "出典",
    choose: "建物を選ぶ",
    model: "3Dモデル",
    turnHint: "ドラッグで回せます。ピンチやスクロールで拡大・縮小できます。",
    no3d: "このブラウザーでは3Dを表示できません。図は見られます。",
    drawing: "図",
    side: "向き",
    front: "正面",
    threeQuarter: "斜め",
    right: "右",
    back: "後ろ",
    left: "左",
    saveSvg: "SVGを保存",
    code: "コードで使う",
    copy: "コピー",
    heightLabel: "高さ",
    place: "場所",
    finished: "完成",
    licence: "ライセンス",
    credit: "クレジット",
    basedOn: "もとにしたもの",
    heightFrom: "高さの出典",
    lineupLede: "すべて同じ縮尺です。身長1.8mの人も並んでいます。",
    fit: "表示する高さ",
    leftOut: "小さいものが見えるように、これより高いものは外しています。",
    person: "人",
    sourcesLede: "それぞれの形のもとになった資料と、高さの出典です。",
    rule: "形はすべて、このパッケージで作りました。実物の写真や図面をなぞったものと、独自のデザインがあります。",
    notice: "出典とライセンス",
    looked: "調べた公開資料",
    guides: "ガイド",
    useLede: "自分のページに建物の図を置けます。",
    preview: "プレビュー",
  },
};

export type Language = keyof typeof WORDS;
export type Word = keyof (typeof WORDS)["en"];

export const CREDITS = {
  en: "Shapes made for this package: traced from pictures and drawings of the real buildings, or our own designs.",
  ja: "形は、実物の建物の写真や図面をなぞったものと、独自のデザインです。",
};

export const VIEW_WORDS = [
  ["front", "front"],
  ["three-quarter", "threeQuarter"],
  ["right", "right"],
  ["back", "back"],
  ["left", "left"],
] as const;

/** The lines a person copies to draw this landmark from this side. */
export const importLine = (id: string, view: string): string =>
  `import { svgOf } from "@johnmorrisdotca/tatemono-towers";\nconst picture = svgOf("${id}", { unit: 4${view === "front" ? "" : `, view: "${view}"`} }).svg;`;
