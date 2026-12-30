// What the embed panel writes, and what the embed page reads from its address.
import type { Landmark } from "../src/index.ts";
import { SITE } from "./words.ts";

/** The height a landmark is known by: to its architectural top, where it has one. */
export const officialHeight = (one: Landmark): number => one.heights?.architectural ?? one.height;

export const VIEW_NAMES = ["front", "three-quarter", "right", "back", "left"] as const;
export type Side = (typeof VIEW_NAMES)[number];

export interface Choice {
  id: string;
  view: Side;
}

export function readChoice(search: string, ids: readonly string[]): Choice {
  const query = new URLSearchParams(search);
  const id = query.get("id") ?? "";
  const view = query.get("view") as Side;
  return { id: ids.includes(id) ? id : "eiffel-tower", view: VIEW_NAMES.includes(view) ? view : "front" };
}

const side = (view: Side): string => (view === "front" ? "" : `, view: "${view}"`);

/** The code of one tab of the panel. `size` is the height of the drawing, or the width of the frame, in pixels. */
export function embedCode(kind: string, choice: Choice, size: number, version: string, address: string = SITE): string {
  const source = `embed.html?id=${choice.id}${choice.view === "front" ? "" : `&view=${choice.view}`}`;
  if (kind === "iframe") return `<iframe src="${address}${source.replaceAll("&", "&amp;")}" title="${choice.id}"\n  width="${size}" height="${Math.round(size * 1.4)}" loading="lazy" style="border: 0"></iframe>`;
  const draw = (from: string): string =>
    `import { svgOf } from "${from}";\n\nconst picture = document.getElementById("landmark");\npicture.innerHTML = svgOf("${choice.id}", { unit: 4${side(choice.view)} }).svg;\npicture.firstChild.setAttribute("height", "${size}");\npicture.firstChild.removeAttribute("width");`;
  if (kind === "module") return draw("@johnmorrisdotca/tatemono-towers");
  return `<div id="landmark"></div>\n<script type="module">\n${draw(`https://cdn.jsdelivr.net/npm/@johnmorrisdotca/tatemono-towers@${version}/+esm`)}\n</script>`;
}

export const WEATHER_NAMES = ["clear", "clouds", "low", "overcast"] as const;
export const TIME_NAMES = ["day", "golden", "dusk", "night"] as const;
export type TimeName = (typeof TIME_NAMES)[number];

/** The light the model is shown in, as the address tells it. What it leaves out is left unset. */
export interface AddressMood {
  time?: TimeName;
  hour?: number;
  lamps?: boolean;
  brightness?: number;
  weather?: (typeof WEATHER_NAMES)[number];
  surroundings?: boolean;
}

export function readMood(search: string): AddressMood {
  const query = new URLSearchParams(search);
  const mood: AddressMood = {};
  const time = query.get("time") as TimeName;
  if (TIME_NAMES.includes(time)) mood.time = time;
  const number = (key: string, low: number, high: number): number | undefined => {
    const value = Number(query.get(key) ?? Number.NaN);
    return value >= low && value <= high ? value : undefined;
  };
  const hour = number("hour", 0, 24);
  if (hour !== undefined) mood.hour = hour;
  const brightness = number("brightness", 0.5, 1.5);
  if (brightness !== undefined) mood.brightness = brightness;
  const lights = query.get("lights");
  if (lights === "on" || lights === "off") mood.lamps = lights === "on";
  const sky = query.get("sky") as (typeof WEATHER_NAMES)[number];
  if (WEATHER_NAMES.includes(sky)) mood.weather = sky;
  const around = query.get("surroundings");
  if (around === "on" || around === "off") mood.surroundings = around === "on";
  return mood;
}

export function writeMood(query: URLSearchParams, mood: AddressMood): void {
  const values: [string, string | number | undefined][] = [
    ["time", mood.time],
    ["hour", mood.hour],
    ["lights", mood.lamps === undefined ? undefined : mood.lamps ? "on" : "off"],
    ["brightness", mood.brightness === 1 ? undefined : mood.brightness],
    ["sky", mood.weather],
    ["surroundings", mood.surroundings === undefined ? undefined : mood.surroundings ? "on" : "off"],
  ];
  for (const [key, value] of values)
    if (value === undefined) query.delete(key);
    else query.set(key, String(value));
}
