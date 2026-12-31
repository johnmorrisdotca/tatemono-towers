import { filterLandmarks, LANDMARKS, type Landmark, type LandmarkFilters, sortLandmarks } from "../src/index.ts";
import { type Language, type Word, WORDS } from "./words.ts";

const fields = ["kind", "status", "continent", "height", "built"] as const;
type Field = (typeof fields)[number];
type Choice = { value: string; label: Word; options: LandmarkFilters };
const choices: Record<Field, Choice[]> = {
  kind: (["towers", "skyscrapers", "monuments", "dams"] as const).map((kind) => ({ value: kind, label: kind, options: { kind } })),
  status: (["real", "future", "cancelled", "fictional"] as const).map((status) => ({ value: status, label: status, options: { status } })),
  continent: (["africa", "asia", "europe", "northAmerica", "southAmerica", "oceania", "antarctica"] as const).map((continent) => ({ value: continent, label: continent, options: { continent } })),
  height: [
    { value: "under100", label: "under100", options: { heightTo: 100, heightOpen: "to" } },
    { value: "100-300", label: "to300", options: { heightFrom: 100, heightTo: 300, heightOpen: "to" } },
    { value: "300-600", label: "to600", options: { heightFrom: 300, heightTo: 600 } },
    { value: "over600", label: "over600", options: { heightFrom: 600, heightOpen: "from" } },
  ],
  built: [
    { value: "before1800", label: "before1800", options: { yearTo: 1799 } },
    { value: "1800-1899", label: "from1800", options: { yearFrom: 1800, yearTo: 1899 } },
    { value: "1900-1999", label: "from1900", options: { yearFrom: 1900, yearTo: 1999 } },
    { value: "2000-", label: "from2000", options: { yearFrom: 2000 } },
  ],
};
const sorts = ["height", "year", "name"] as const;
const drawings: Record<string, string> = { all: "eiffel-tower", towers: "cn-tower", skyscrapers: "burj-khalifa", monuments: "statue-of-liberty", dams: "hoover-dam" };
const byId = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
const button = (): HTMLButtonElement => Object.assign(document.createElement("button"), { type: "button", className: "fam-button" });

function range(field: "height" | "built", value: string): LandmarkFilters {
  const [from, to] = value.split("..").map((part) => (part ? Number(part) : undefined));
  return field === "height" ? { heightFrom: from, heightTo: to } : { yearFrom: from, yearTo: to };
}

export function filterBar(show: (matches: Landmark[]) => void) {
  const bar = byId("filter-bar");
  const find = byId<HTMLInputElement>("find");
  const filters = byId("filters");
  const panel = byId("filter-panel");
  const active = byId("active-filters");
  const reverse = byId("reverse");
  const selected: Record<Field, string> = { kind: "", status: "", continent: "", height: "", built: "" };
  let sort: (typeof sorts)[number] = "height";
  let explicitSort = false;
  let descending = false;
  let lang: Language = "en";
  const word = (key: Word): string => WORDS[lang][key];
  const preset = (field: Field): Choice | undefined => choices[field].find((item) => item.value === selected[field]);
  const bounds = (field: Field): HTMLInputElement[] => [...byId(field).querySelectorAll<HTMLInputElement>("input")];

  function change(): void {
    const address = new URL(location.href);
    const order = descending ? `-${sort}` : sort;
    const values = { q: find.value, ...selected, sort: explicitSort ? order : "" };
    for (const [key, value] of Object.entries(values)) {
      if (value) address.searchParams.set(key, value);
      else address.searchParams.delete(key);
    }
    history.replaceState(history.state, "", address);
    render();
  }

  function select(field: Field, value: string): void {
    selected[field] = value;
    const parts = value.split("..");
    bounds(field).forEach((input, i) => {
      input.value = parts.length === 2 ? parts[i] : "";
    });
  }

  const buttons = fields.flatMap((field) => {
    const any: Choice = { value: "", label: field === "kind" ? "all" : "any", options: {} };
    const items = [any, ...choices[field]].map((item) => {
      const control = button();
      control.dataset.value = item.value || "all";
      const name = document.createElement("span");
      name.dataset.labelJa = WORDS.ja[item.label];
      const count = document.createElement("span");
      count.className = "choice-count";
      if (field === "kind") {
        const art = document.querySelector(`#cards [data-value="${drawings[item.value || "all"]}"] .thumb`);
        if (art) control.append(art.cloneNode(true));
      }
      control.append(name, count);
      control.addEventListener("click", () => {
        select(field, item.value);
        change();
      });
      return { field, item, control, name, count };
    });
    byId(field).prepend(...items.map(({ control }) => control));
    return items;
  });
  for (const field of ["height", "built"] as const) {
    const inputs = bounds(field);
    for (const input of inputs)
      input.addEventListener("input", () => {
        const parts = inputs.map((box) => (Number.isFinite(box.valueAsNumber) ? String(box.valueAsNumber) : ""));
        selected[field] = parts.some(Boolean) ? parts.join("..") : "";
        change();
      });
  }
  const sortButtons = sorts.map((key) => {
    const control = byId("sort").querySelector<HTMLButtonElement>(`[data-value="${key}"]`)!;
    control.addEventListener("click", () => {
      sort = key;
      explicitSort = true;
      change();
    });
    return control;
  });
  reverse.addEventListener("click", () => {
    descending = !descending;
    explicitSort = true;
    change();
  });
  const fits = [...byId("fit").querySelectorAll<HTMLButtonElement>("button")];
  const limit = (control: HTMLButtonElement): string => (control === fits.at(-1) ? "" : `..${control.dataset.value}`);
  for (const control of fits)
    control.addEventListener("click", () => {
      select("height", limit(control));
      change();
    });
  filters.addEventListener("click", () => {
    panel.hidden = !panel.hidden;
    filters.setAttribute("aria-expanded", String(!panel.hidden));
  });
  find.addEventListener("input", change);
  byId("clear-filters").addEventListener("click", () => {
    find.value = "";
    for (const field of fields) select(field, "");
    change();
    find.focus();
  });

  function chip(field: Field | "q", text: string): void {
    const remove = button();
    remove.textContent = `${text} ×`;
    remove.setAttribute("aria-label", word("removeFilter").replace("{filter}", () => text));
    remove.addEventListener("click", () => {
      if (field === "q") find.value = "";
      else select(field, "");
      change();
      (active.querySelector("button") ?? find).focus();
    });
    active.append(remove);
  }

  function render(): void {
    const options: Record<Field, LandmarkFilters> = { kind: {}, status: {}, continent: {}, height: {}, built: {} };
    active.replaceChildren();
    if (find.value.trim()) chip("q", find.value.trim());
    for (const field of fields) {
      if (!selected[field]) continue;
      const item = preset(field);
      if (item) {
        options[field] = item.options;
        chip(field, word(item.label));
      } else if (field === "height" || field === "built") {
        options[field] = range(field, selected[field]);
        const label = word(field === "height" ? "heightLabel" : "built");
        const [from, to] = selected[field].split("..");
        const span = from && to ? `${from}–${to}` : from ? `≥ ${from}` : `≤ ${to}`;
        chip(field, `${label} ${span}${field === "height" ? " m" : ""}`);
      }
    }
    const n = active.childElementCount;
    active.hidden = !n;
    filters.textContent = n ? `${word("filters")} (${n})` : word("filters");
    const found = filterLandmarks(LANDMARKS, { search: find.value });
    const matches = (parts: Record<Field, LandmarkFilters>): Landmark[] =>
      filterLandmarks(found, { ...parts.kind, ...parts.status, ...parts.continent, ...parts.height, ...parts.built });
    const results = matches(options);
    for (const { field, item, control, name, count } of buttons) {
      const total = matches({ ...options, [field]: item.options }).length;
      name.textContent = word(item.label);
      count.textContent = String(total);
      control.disabled = !total;
      control.setAttribute("aria-pressed", String(selected[field] === item.value));
    }
    for (const control of sortButtons) control.setAttribute("aria-pressed", String(control.dataset.value === sort));
    reverse.textContent = descending ? `↓ ${word("descending")}` : `↑ ${word("ascending")}`;
    reverse.setAttribute("aria-pressed", String(descending));
    for (const control of fits) {
      const value = limit(control);
      control.setAttribute("aria-pressed", String(selected.height === value));
      control.disabled = !matches({ ...options, height: value ? range("height", value) : {} }).length;
    }
    const uncapped = { ...options.height, heightTo: undefined };
    byId("left-out").hidden = !results.length || options.height.heightTo === undefined || matches({ ...options, height: uncapped }).length === results.length;
    byId("result-count").textContent = word("count").replace("{shown}", String(results.length)).replace("{total}", String(LANDMARKS.length));
    byId("none").hidden = results.length > 0;
    show(sortLandmarks(results, sort, descending ? "desc" : "asc", lang));
  }

  function restore(): void {
    const params = new URLSearchParams(location.search);
    find.value = params.get("q") ?? "";
    for (const field of fields) {
      const value = params.get(field) ?? "";
      const parts = value.split("..");
      const custom = (field === "height" || field === "built") && parts.length === 2 && parts.some(Boolean) && parts.every((part) => !part || Number.isFinite(Number(part)));
      select(field, custom || choices[field].some((item) => item.value === value) ? value : "");
    }
    const order = params.get("sort");
    const key = sorts.find((item) => item === order || `-${item}` === order);
    explicitSort = !!key;
    sort = key ?? "height";
    descending = explicitSort ? order === `-${sort}` : !byId("line-up").hidden;
  }

  function place(): void {
    const lineup = !byId("line-up").hidden;
    const tab = byId(lineup ? "line-up" : "browse");
    if (bar.parentElement !== tab) tab.prepend(bar);
    if (!explicitSort && descending !== lineup) {
      descending = lineup;
      render();
    }
  }
  restore();
  place();
  return {
    place,
    restore() {
      restore();
      render();
    },
    language(next: Language) {
      lang = next;
      render();
    },
  };
}
