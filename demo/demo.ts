import "@johnmorrisdotca/kazoku-ui/choice-buttons/define";
import "@johnmorrisdotca/kazoku-ui/embed-panel/define";
import "@johnmorrisdotca/kazoku-ui/search-box/define";
import "@johnmorrisdotca/kazoku-ui/view-controls/define";
import { boundsOf, LANDMARKS, type Landmark, meshOf, PERSON, svgGroupOf, svgOf } from "../src/index.ts";
import { continentOf } from "./continents.ts";
import { HOURS } from "../src/weather.ts";
import { type AddressMood, embedCode, officialHeight, readChoice, readMood, type Side, type TimeName, writeMood } from "./code.ts";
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
type Kind = "towers" | "skyscrapers" | "monuments" | "others";
const KINDS: readonly Kind[] = ["towers", "skyscrapers", "monuments", "others"];
const kindOf = (one: Landmark): Kind => (one.tags.includes("skyscraper") ? "skyscrapers" : one.tags.includes("tower") ? "towers" : one.tags.includes("monument") ? "monuments" : "others");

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
// The light: what the address names, and for the rest a day whose sky is clear on one visit and clouded on the next.
let asked: AddressMood = readMood(location.search);
const remembered = "tatemono-sky";
const visit = ((): "clear" | "clouds" => {
  try {
    const next = localStorage.getItem(remembered) === "clouds" ? "clear" : "clouds";
    localStorage.setItem(remembered, next);
    return next;
  } catch {
    return "clouds";
  }
})();
const hourOf = (): number => asked.hour ?? HOURS[asked.time ?? "day"];
// the name of the part of the day an hour falls in, for the buttons
const timeOf = (hour: number): TimeName => (hour < 5.5 || hour >= 19.25 ? "night" : hour < 6.5 || hour >= 17.9 ? "dusk" : hour < 7.75 || hour >= 16.5 ? "golden" : "day");
const hourSlider = byId<HTMLInputElement>("hour");
const brightSlider = byId<HTMLInputElement>("bright");
const press = (group: string, value: string): void => {
  for (const button of document.querySelectorAll<HTMLButtonElement>(`#${group} button`)) button.setAttribute("aria-pressed", String(button.dataset.value === value));
};
function mood(): void {
  const hour = hourOf();
  const weather = asked.weather ?? visit;
  press("times", timeOf(hour));
  press("skies", weather);
  press("lamps", (asked.lamps ?? (hour >= 17.9 || hour < 6.5)) ? "on" : "off");
  press("around", (asked.surroundings ?? true) ? "on" : "off");
  hourSlider.value = String(hour);
  const minutes = Math.round((hour % 1) * 60);
  byId("clock").textContent = `${Math.floor(hour) % 24}:${String(minutes).padStart(2, "0")}`;
  brightSlider.value = String(asked.brightness ?? 1);
  turntable?.feel({ hour, lamps: asked.lamps, brightness: asked.brightness ?? 1, weather, surroundings: asked.surroundings ?? true });
}
const choice = (next: AddressMood): void => {
  asked = { ...asked, ...next };
  const address = new URL(location.href);
  writeMood(address.searchParams, asked);
  history.replaceState(history.state, "", address);
  mood();
};
const onPress = (group: string, run: (value: string) => void): void => {
  for (const button of document.querySelectorAll<HTMLButtonElement>(`#${group} button`)) button.addEventListener("click", () => run(button.dataset.value!));
};
onPress("times", (value) => {
  // a named time takes the slider's hour and the lamps' own choice with it
  delete asked.hour;
  delete asked.lamps;
  choice({ time: value as TimeName });
});
onPress("skies", (value) => choice({ weather: value as NonNullable<AddressMood["weather"]> }));
onPress("lamps", (value) => choice({ lamps: value === "on" }));
onPress("around", (value) => choice({ surroundings: value === "on" }));
hourSlider.addEventListener("input", () => {
  delete asked.time;
  choice({ hour: Number(hourSlider.value) });
});
brightSlider.addEventListener("input", () => choice({ brightness: Number(brightSlider.value) }));

const TURNS: Record<Side, number> = { front: 0, "three-quarter": -35, right: -90, back: 180, left: 90 };
const turnTo = (side: Side): void => {
  controls.set({ yaw: TURNS[side], tilt: 0, zoom: 1, panX: 0, panY: 0 });
  turntable?.look(controls.state);
};

function facts(): void {
  const one = chosen();
  const official = officialHeight(one);
  const tip = one.height === official ? "" : metres(one.height);
  const rows: [Word, string][] = [
    ["heightLabel", metres(official)],
    ...(tip ? ([["tipLabel", tip]] as [Word, string][]) : []),
    ["place", one.place[lang]],
    ["status", word(one.status)],
    ...(one.statusNote ? ([["statusNote", one.statusNote[lang]]] as [Word, string][]) : []),
    ...(one.from ? ([["from", one.from[lang]]] as [Word, string][]) : []),
    ...(one.lost ? ([["lost", one.lost < 0 ? word("beforeYears").replace("{year}", String(-one.lost)) : String(one.lost)]] as [Word, string][]) : []),
    ...(one.year ? ([["finished", one.year < 0 ? word("beforeYears").replace("{year}", String(-one.year)) : String(one.year)]] as [Word, string][]) : []),
    ["licence", one.shape.licence[lang]],
    ["credit", one.shape.credit[lang]],
    ["basedOn", one.shape.basedOn[lang]],
    ["heightFrom", one.heightSource[lang]],
  ];
  byId("facts-name").textContent = one.name[lang];
  byId("summary").textContent = `${metres(official)} · ${one.place[lang]} · ${word(one.status)}`;
  byId("tip").textContent = tip ? `${word("tipLabel")}: ${tip}` : "";
  byId("tip").hidden = !tip;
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

// The chooser: its cards scroll inside their own block, and the page stays where it is.
const grid = byId("cards");
const cards = [...grid.querySelectorAll<HTMLButtonElement>("button")];
const kinds = byId("kind") as HTMLElement & { value: string };
const states = byId("status") as HTMLElement & { value: string };
const lands = byId("continent") as HTMLElement & { value: string };
const rows = [kinds, states, lands];
const picked = [ "all", "all", "all" ];
const sift = (): void => {
  const [kind, status, continent] = picked;
  for (const card of cards) {
    const one = LANDMARKS.find((landmark) => landmark.id === card.dataset.value)!;
    card.hidden = (kind !== "all" && kindOf(one) !== kind) || (status !== "all" && one.status !== status) || (continent !== "all" && continentOf(one) !== continent);
  }
  byId("none").hidden = cards.some((card) => !card.hidden);
};
// the block's top edge always falls between two rows: near the end of the list, room is added below so that it still can
const bringIntoView = (): void => {
  const card = cards.find((one) => one.dataset.value === id)!;
  if (card.hidden || !grid.clientHeight) return;
  grid.style.paddingBottom = "";
  const edge = cards.find((one) => !one.hidden)!.offsetTop;
  const least = card.offsetTop + card.offsetHeight + edge - grid.clientHeight;
  const top = least <= 0 ? 0 : cards.find((one) => !one.hidden && one.offsetTop - edge >= least)!.offsetTop - edge;
  const room = grid.scrollHeight - grid.clientHeight;
  if (top > room) grid.style.paddingBottom = `${edge + top - room}px`;
  grid.scrollTop = top;
};
new ResizeObserver(bringIntoView).observe(grid);
rows.forEach((row, i) => {
  row.addEventListener("kazoku-choicechange", (event) => {
    picked[i] = (event as CustomEvent<{ value: string }>).detail.value;
    sift();
    grid.scrollTop = 0;
    bringIntoView();
  });
});

const find = byId("find") as HTMLElement & {
  source: (query: string, context: { group: string }) => { id: string; label: string; total: number; rows: { id: string; label: string; detail: string }[] }[];
  clear(): void;
};
find.source = (query, { group }) => {
  const sought = query.trim().toLocaleLowerCase();
  const found = LANDMARKS.filter((one) => [one.name.en, one.name.ja, one.place.en, one.place.ja].join("\n").toLocaleLowerCase().includes(sought));
  return KINDS.flatMap((kind) => {
    const rows = found.filter((one) => kindOf(one) === kind).map((one) => ({ id: one.id, label: one.name[lang], detail: `${metres(officialHeight(one))} · ${one.place[lang]}` }));
    return rows.length ? [{ id: kind, label: word(kind), total: rows.length, rows: !group || group === kind ? rows : [] }] : [];
  });
};
find.addEventListener("kazoku-search-pick", (event) => {
  const picked = (event as CustomEvent<{ id: string }>).detail.id;
  find.clear();
  if (cards.find((card) => card.dataset.value === picked)!.hidden) {
    rows.forEach((row, i) => {
      row.value = picked[i] = "all";
    });
    sift();
  }
  choose(picked);
  keepAddress();
});

// The picture area holds the model or the drawing.
function showAs(next: string): void {
  for (const button of document.querySelectorAll<HTMLButtonElement>("#shows button")) button.setAttribute("aria-pressed", String(button.dataset.value === next));
  for (const part of ["view", "tools"])
    for (const name of ["model", "drawing"]) byId(`${part}-${name}`).hidden = name !== next;
}
for (const button of document.querySelectorAll<HTMLButtonElement>("#shows button")) button.addEventListener("click", () => showAs(button.dataset.value!));

function choose(next: string): void {
  id = next;
  for (const card of cards) card.setAttribute("aria-pressed", String(card.dataset.value === id));
  bringIntoView();
  canvas.setAttribute("aria-label", chosen().name[lang]);
  turntable?.show(id);
  drawing();
  facts();
}

// a bridge is ten times as long as it is high: on its card and in the line-up it stands end on, at the same scale, so it does not dwarf the rest
const spanOf = (one: Landmark): { wide: number; view: "front" | "right" } => {
  const { min, max } = boundsOf(meshOf(one.id, "light"));
  return max[0] - min[0] > 3 * one.height ? { wide: max[2] - min[2], view: "right" } : { wide: max[0] - min[0], view: "front" };
};

for (const card of cards) {
  const one = LANDMARKS.find((landmark) => landmark.id === card.dataset.value)!;
  card.querySelector(".thumb")!.innerHTML = svgOf(one.id, { unit: 96 / one.height, margin: 1, view: spanOf(one).view }).svg;
  card.querySelector(".thumb svg")!.setAttribute("aria-hidden", "true");
  const mark = element("small", { className: "state" });
  mark.dataset.say = one.status;
  mark.textContent = word(one.status);
  card.append(mark);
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
const fitButtons = [...document.querySelectorAll<HTMLButtonElement>("#fit button")];
let upTo = Number(fitButtons.at(-1)!.dataset.value);
const sheet = byId("to-scale");
const scroller = byId("lineup-scroll");
function lineup(): void {
  const room = scroller.clientWidth;
  if (!room) return;
  // the tallest first, with the person beside it, down to the smallest
  const shown = LANDMARKS.filter((one) => one.height <= upTo).sort((a, b) => officialHeight(b) - officialHeight(a));
  shown.splice(1, 0, PERSON);
  const tallest = Math.max(...shown.map((one) => one.height));
  // each has room for its whole name: when they no longer fit, the row scrolls sideways
  const [gap, narrowest] = room < 560 ? [4, 86] : [6, 88];
  // the names under the picture stay on the first screen where they can
  const plot = Math.max(260, Math.min(520, innerHeight - (sheet.getBoundingClientRect().top + scrollY) - 120));
  const unit = (plot - 40) / tallest;
  const slots = shown.map((one) => Math.ceil(Math.max(narrowest, spanOf(one).wide * unit)));
  // when they do not all fit, the ones first seen share the room so that the next one shows by half: a sign that there is more, never a stray letter
  if (slots.reduce((sum, slot) => sum + slot, gap * (shown.length - 1)) > room) {
    let [seen, taken] = [0, 0];
    while (taken + slots[seen]! + gap + slots[seen + 1]! / 2 <= room) taken += slots[seen++]! + gap;
    const spare = Math.floor(room - taken - slots[seen]! / 2);
    for (let i = 0; i < seen; i++) slots[i]! += Math.floor(spare / seen) + (i < spare % seen ? 1 : 0);
  }
  const wide = slots.reduce((sum, slot) => sum + slot, gap * (shown.length - 1));
  const total = Math.max(room, wide);
  const ground = plot - 6;
  let x = (total - wide) / 2;
  let art = "";
  shown.forEach((one, i) => {
    const middle = x + slots[i]! / 2;
    art += svgGroupOf(one.id, { x: middle, y: ground, unit, view: spanOf(one).view }).svg;
    // at this scale a person is a few pixels high: an arrow says where
    if (one.id === PERSON.id) {
      const top = ground - one.height * unit - 4;
      art += `<path d="M${middle} ${top - 22}V${top}m-4 -6l4 6 4-6" fill="none" stroke="currentColor" stroke-width="1.5"/>`;
    }
    x += slots[i]! + gap;
  });
  sheet.style.width = `${total}px`;
  sheet.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${plot}" width="${total}" height="${plot}" aria-hidden="true">${art}<path d="M0 ${ground + 0.5}H${total}" stroke="currentColor" stroke-opacity=".35"/></svg>`;
  const names = byId("to-scale-names");
  names.style.width = `${total}px`;
  names.style.gridTemplateColumns = slots.map((slot) => `${slot}px`).join(" ");
  names.style.columnGap = `${gap}px`;
  names.replaceChildren(
    ...shown.map((one) => {
      const cell = element("li");
      cell.append(element("strong", { textContent: one.id === PERSON.id ? word("person") : one.name[lang] }), element("span", { textContent: metres(officialHeight(one)) }));
      if (officialHeight(one) !== one.height) cell.append(element("span", { textContent: `${word("tipShort")} ${metres(one.height)}` }));
      return cell;
    }),
  );
  byId("left-out").hidden = shown.length > LANDMARKS.length;
  byId("sideways").hidden = wide <= room;
  for (const button of fitButtons) button.setAttribute("aria-pressed", String(Number(button.dataset.value) === upTo));
}
for (const button of fitButtons)
  button.addEventListener("click", () => {
    upTo = Number(button.dataset.value);
    scroller.scrollLeft = 0;
    lineup();
  });
let laidOut = 0;
new ResizeObserver(() => {
  if (scroller.clientWidth !== laidOut) {
    laidOut = scroller.clientWidth;
    lineup();
  }
}).observe(scroller);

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
  for (const card of cards) {
    const one = LANDMARKS.find((landmark) => landmark.id === card.dataset.value)!;
    card.querySelector(".card-name")!.textContent = one.name[lang];
  }
  kinds.setAttribute("lang", lang);
  kinds.setAttribute("label", word("kind"));
  find.setAttribute("lang", lang);
  find.setAttribute("placeholder", word("find"));
  find.clear();
  panel.items = LANDMARKS.map((one) => ({ id: one.id, label: one.name[lang] }));
  choose(id);
  lineup();
  sources();
}

const language = familyLanguage({ id: "tatemono-towers", words: WORDS, onChange: words });
turnTo(view);
mood();
words(language.lang);
panel.value = id;
