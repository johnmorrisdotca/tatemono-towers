import "@johnmorrisdotca/kazoku-ui/embed-panel/define";
import "@johnmorrisdotca/kazoku-ui/view-controls/define";
import { boundsOf, LANDMARKS, type Landmark, meshOf, PERSON, svgGroupOf, svgOf } from "../src/index.ts";
import { embedCode, readChoice, type Side } from "./code.ts";
import { type Viewer, type View, viewer } from "./viewer.ts";
import { importLine, type Language, VIEW_WORDS, type Word, WORDS } from "./words.ts";

declare const __VERSION__: string;
declare const familyLanguage: (options: { id: string; words: typeof WORDS; onChange: (lang: Language) => void }) => { lang: Language };

const byId = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
const element = <K extends keyof HTMLElementTagNameMap>(tag: K, properties: Partial<HTMLElementTagNameMap[K]> = {}): HTMLElementTagNameMap[K] => Object.assign(document.createElement(tag), properties);

const ids = LANDMARKS.map((one) => one.id);
// A landmark has an address of its own, eiffel-tower/, and every page of the site can be opened under one.
const inPath = (): string | undefined => location.pathname.split("/").findLast((part) => ids.includes(part));
let { view } = readChoice(location.search, ids);
let id = inPath() ?? readChoice("", ids).id;
let lang: Language = "en";
const word = (key: Word): string => WORDS[lang][key];
const chosen = (): Landmark => LANDMARKS.find((one) => one.id === id)!;
const metres = (height: number): string => `${height} m`;

// The turntable. Without WebGL the drawing, the code and the line-up still work.
const canvas = byId<HTMLCanvasElement>("scene");
const controls = byId("turn") as HTMLElement & { set(next: Partial<View>): void; state: View };
let turntable: Viewer | undefined;
try {
  turntable = viewer(canvas);
} catch {
  canvas.hidden = true;
  controls.hidden = true;
  byId("no3d").hidden = false;
}
controls.addEventListener("kazoku-viewchange", (event) => turntable?.look((event as CustomEvent<View>).detail));
const TURNS: Record<Side, number> = { front: 0, "three-quarter": -35, right: -90, back: 180, left: 90 };
const turnTo = (side: Side): void => {
  controls.set({ yaw: TURNS[side], tilt: -8, zoom: 1, panX: 0, panY: 0 });
  turntable?.look(controls.state);
};

function facts(): void {
  const one = chosen();
  const rows: [Word, string][] = [
    ["heightLabel", metres(one.height)],
    ["place", one.place[lang]],
    ...(one.year ? ([["finished", String(one.year)]] as [Word, string][]) : []),
    ["licence", one.shape.licence[lang]],
    ["credit", one.shape.credit[lang]],
    ["basedOn", one.shape.basedOn[lang]],
    ["heightFrom", one.heightSource[lang]],
  ];
  byId("facts-name").textContent = one.name[lang];
  byId("facts").replaceChildren(
    ...rows.map(([key, value]) => {
      const row = element("div");
      row.append(element("dt", { textContent: word(key) }), element("dd", { textContent: value }));
      return row;
    }),
  );
}

function drawing(): void {
  const one = chosen();
  byId("picture").innerHTML = svgOf(id, { unit: 440 / one.height, view }).svg;
  byId("picture").firstElementChild!.setAttribute("aria-label", one.name[lang]);
  const lines = importLine(id, view);
  byId("import").textContent = lines;
  byId("copy").setAttribute("data-family-copy", lines);
  for (const button of document.querySelectorAll<HTMLButtonElement>("#sides button")) button.setAttribute("aria-pressed", String(button.dataset.value === view));
}

function keepAddress(): void {
  const address = new URL(`${id}/`, document.baseURI);
  address.search = location.search;
  if (view === "front") address.searchParams.delete("view");
  else address.searchParams.set("view", view);
  history.replaceState(history.state, "", address);
}

function choose(next: string): void {
  id = next;
  for (const card of document.querySelectorAll<HTMLButtonElement>("#cards button")) card.setAttribute("aria-pressed", String(card.dataset.value === id));
  canvas.setAttribute("aria-label", chosen().name[lang]);
  turntable?.show(id);
  drawing();
  facts();
}

for (const card of document.querySelectorAll<HTMLButtonElement>("#cards button")) {
  const one = LANDMARKS.find((landmark) => landmark.id === card.dataset.value)!;
  card.querySelector(".thumb")!.innerHTML = svgOf(one.id, { unit: 96 / one.height, margin: 1 }).svg;
  card.querySelector(".thumb svg")!.setAttribute("aria-hidden", "true");
  card.addEventListener("click", () => {
    choose(one.id);
    keepAddress();
  });
}
document.addEventListener("family-tab", (event) => {
  if ((event as CustomEvent<{ tab: string }>).detail.tab === "browse") keepAddress();
});
addEventListener("popstate", () => {
  const there = inPath();
  if (there && there !== id) choose(there);
});
for (const [value] of VIEW_WORDS)
  byId("sides")
    .querySelector(`[data-value="${value}"]`)!
    .addEventListener("click", () => {
      view = value;
      drawing();
      turnTo(value);
      keepAddress();
    });
byId("save").addEventListener("click", () => {
  const svg = svgOf(id, { unit: 1200 / chosen().height, view, detail: "light" }).svg;
  const link = element("a", { href: URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" })), download: `${id}-${view}.svg` });
  link.click();
  URL.revokeObjectURL(link.href);
});

// The line-up: everything up to the chosen height at one scale, beside a person.
const everything = [PERSON, ...LANDMARKS];
const fitButtons = [...document.querySelectorAll<HTMLButtonElement>("#fit button")];
let upTo = Number(fitButtons.at(-1)!.dataset.value);
const sheet = byId("to-scale");
const widthOf = (one: Landmark): number => {
  const { min, max } = boundsOf(meshOf(one.id, "light"));
  return max[0] - min[0];
};

function lineup(): void {
  const total = sheet.clientWidth;
  if (!total) return;
  const shown = everything.filter((one) => one.height <= upTo);
  const tallest = Math.max(...shown.map((one) => one.height));
  const gap = 8;
  const narrowest = Math.min(96, (total - gap * (shown.length - 1)) / shown.length);
  const plot = Math.min(520, Math.max(320, total * 0.62));
  const widths = shown.map(widthOf);
  const head = 40;
  let unit = (plot - head) / tallest;
  const slotsAt = (scale: number) => widths.map((width) => Math.max(narrowest, width * scale));
  const wide = (scale: number) => slotsAt(scale).reduce((sum, slot) => sum + slot, gap * (shown.length - 1));
  while (wide(unit) > total + 0.5) unit *= Math.max(0.9, total / wide(unit) - 0.005);
  const slots = slotsAt(unit);
  const ground = plot - 6;
  let x = (total - wide(unit)) / 2;
  let art = "";
  shown.forEach((one, i) => {
    const middle = x + slots[i]! / 2;
    art += svgGroupOf(one.id, { x: middle, y: ground, unit }).svg;
    // at this scale a person is a few pixels high: an arrow says where
    if (one.id === PERSON.id) {
      const top = ground - one.height * unit - 4;
      art += `<path d="M${middle} ${top - 22}V${top}m-4 -6l4 6 4-6" fill="none" stroke="currentColor" stroke-width="1.5"/>`;
    }
    x += slots[i]! + gap;
  });
  sheet.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${plot}" width="${total}" height="${plot}" aria-hidden="true">${art}<path d="M0 ${ground + 0.5}H${total}" stroke="currentColor" stroke-opacity=".35"/></svg>`;
  const names = byId("to-scale-names");
  names.style.gridTemplateColumns = slots.map((slot) => `${slot}px`).join(" ");
  names.style.columnGap = `${gap}px`;
  names.replaceChildren(
    ...shown.map((one) => {
      const cell = element("li");
      cell.append(element("strong", { textContent: one.id === PERSON.id ? word("person") : one.name[lang] }), element("span", { textContent: metres(one.height) }));
      return cell;
    }),
  );
  byId("left-out").hidden = shown.length === everything.length;
  for (const button of fitButtons) button.setAttribute("aria-pressed", String(Number(button.dataset.value) === upTo));
}
for (const button of fitButtons)
  button.addEventListener("click", () => {
    upTo = Number(button.dataset.value);
    lineup();
  });
let laidOut = 0;
new ResizeObserver(() => {
  if (sheet.clientWidth !== laidOut) {
    laidOut = sheet.clientWidth;
    lineup();
  }
}).observe(sheet);

function sources(): void {
  byId("source-cards").replaceChildren(
    ...LANDMARKS.map((one) => {
      const card = element("article", { className: "fam-panel" });
      const list = element("dl");
      for (const [key, value] of [
        ["credit", one.shape.credit[lang]],
        ["basedOn", one.shape.basedOn[lang]],
        ["licence", one.shape.licence[lang]],
        ["heightFrom", one.heightSource[lang]],
      ] as const) {
        const row = element("div");
        row.append(element("dt", { textContent: word(key) }), element("dd", { textContent: value }));
        list.append(row);
      }
      card.append(element("h3", { textContent: one.name[lang] }), list);
      return card;
    }),
  );
}

// The embed panel on the "use" tab.
const panel = byId("panel") as HTMLElement & {
  items: { id: string; label: string }[];
  value: string;
  generate: (context: { kind: string; size: number; preview: boolean }) => string;
  preview: (context: { kind: string; size: number }) => Node;
  update(): void;
};
panel.generate = ({ kind, size, preview }) => embedCode(kind, { id: panel.value || id, view: "front" }, size, __VERSION__, preview ? "" : undefined);
panel.preview = ({ size }) => {
  const one = LANDMARKS.find((landmark) => landmark.id === (panel.value || id))!;
  const picture = svgOf(one.id, { unit: size / one.height });
  const box = element("div");
  box.innerHTML = picture.svg;
  // the panel sizes every svg in it as an icon
  (box.firstElementChild as SVGElement).style.cssText = `width: ${(picture.width * size) / picture.height}px; height: ${size}px`;
  return box;
};
panel.addEventListener("kazoku-embedchange", () => panel.update());

function words(next: Language): void {
  lang = next;
  for (const card of document.querySelectorAll<HTMLButtonElement>("#cards button")) {
    const one = LANDMARKS.find((landmark) => landmark.id === card.dataset.value)!;
    card.querySelector(".card-name")!.textContent = one.name[lang];
  }
  panel.items = LANDMARKS.map((one) => ({ id: one.id, label: one.name[lang] }));
  choose(id);
  lineup();
  sources();
}

const language = familyLanguage({ id: "tatemono-towers", words: WORDS, onChange: words });
turnTo(view);
words(language.lang);
panel.value = id;
