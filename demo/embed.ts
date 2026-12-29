import { LANDMARKS, svgOf } from "../src/index.ts";
import { officialHeight, readChoice } from "./code.ts";

const { id, view } = readChoice(location.search, LANDMARKS.map((one) => one.id));
const lang = (new URLSearchParams(location.search).get("lang") ?? navigator.language).toLowerCase().startsWith("ja") ? "ja" : "en";
document.documentElement.lang = lang;
const one = LANDMARKS.find((landmark) => landmark.id === id)!;
const picture = document.getElementById("picture")!;
picture.innerHTML = svgOf(id, { unit: 600 / one.height, view }).svg;
picture.firstElementChild!.setAttribute("aria-label", one.name[lang]);
document.getElementById("name")!.textContent = `${one.name[lang]} ${officialHeight(one)} m`;
