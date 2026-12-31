import { type Continent, continentOf } from "./continents.ts";
import type { Landmark, Words } from "./types.ts";

type Kind = "towers" | "skyscrapers" | "monuments" | "dams" | "others";
const kindOf = (one: Landmark): Kind => (one.tags.includes("dam") ? "dams" : one.tags.includes("skyscraper") ? "skyscrapers" : one.tags.includes("tower") ? "towers" : one.tags.includes("monument") ? "monuments" : "others");
const kinds: Record<Kind, string> = {
  towers: "towers 塔 タワー",
  skyscrapers: "skyscrapers 超高層ビル",
  monuments: "monuments モニュメント 記念碑",
  dams: "dams ダム",
  others: "examples 見本",
};

export const officialHeight = (one: Landmark): number => one.heights?.architectural ?? one.height;

/**
 * Limits in metres and calendar years. Both ends are included unless heightOpen names an end to leave out.
 *
 * @example
 * ```ts
 * import type { LandmarkFilters } from "@johnmorrisdotca/tatemono-towers";
 *
 * const options: LandmarkFilters = { kind: "towers", heightFrom: 300, yearTo: 1999 };
 * ```
 */
export interface LandmarkFilters {
  search?: string;
  kind?: Kind;
  status?: Landmark["status"];
  continent?: Continent;
  heightFrom?: number;
  heightTo?: number;
  heightOpen?: "from" | "to";
  yearFrom?: number;
  yearTo?: number;
}

/**
 * Keep the landmarks that match every choice, in their original order. Search both languages.
 * A year range leaves out landmarks with no date. Heights use the architectural top where known.
 *
 * @param landmarks The landmarks to choose from.
 * @param options The choices; one left out keeps everything.
 * @returns A new list of those that match.
 * @example
 * ```ts
 * import { filterLandmarks, LANDMARKS } from "@johnmorrisdotca/tatemono-towers";
 *
 * const tall = filterLandmarks(LANDMARKS, { search: "Japan", heightFrom: 300 });
 * console.log(tall.map((one) => one.name.en));
 * ```
 */
export function filterLandmarks(landmarks: readonly Landmark[], options: LandmarkFilters = {}): Landmark[] {
  const { kind, status, continent, heightFrom, heightTo, heightOpen, yearFrom, yearTo } = options;
  const terms = options.search?.normalize("NFKC").trim().toLowerCase().split(/\s+/);
  return landmarks.filter((one) => {
    if (kind && kindOf(one) !== kind) return false;
    if (status && one.status !== status) return false;
    if (continent && continentOf(one) !== continent) return false;
    const height = officialHeight(one);
    if (heightFrom !== undefined && (height < heightFrom || (heightOpen === "from" && height === heightFrom))) return false;
    if (heightTo !== undefined && (height > heightTo || (heightOpen === "to" && height === heightTo))) return false;
    if (yearFrom !== undefined && (!one.year || one.year < yearFrom)) return false;
    if (yearTo !== undefined && (!one.year || one.year > yearTo)) return false;
    if (!terms?.[0]) return true;
    const text = [one.name.en, one.name.ja, one.place.en, one.place.ja, one.from?.en, one.from?.ja, one.year || "", kinds[kindOf(one)]].join(" ").normalize("NFKC").toLowerCase();
    return terms.every((term) => text.includes(term));
  });
}

/**
 * Order a copy by architectural height, year or name in the chosen language. Undated landmarks come last by year.
 *
 * @param landmarks The landmarks to order; the list itself is not changed.
 * @param by What to order by.
 * @param direction Lowest first (`asc`) or highest first (`desc`).
 * @param language The language names are compared in.
 * @returns A new list in that order.
 * @example
 * ```ts
 * import { LANDMARKS, sortLandmarks } from "@johnmorrisdotca/tatemono-towers";
 *
 * const newest = sortLandmarks(LANDMARKS, "year", "desc", "en");
 * console.log(newest[0]?.name.en);
 * ```
 */
export function sortLandmarks(landmarks: readonly Landmark[], by: "height" | "year" | "name", direction: "asc" | "desc" = "asc", language: keyof Words = "en"): Landmark[] {
  const sign = direction === "asc" ? 1 : -1;
  return [...landmarks].sort((a, b) => {
    if (by === "name") return sign * a.name[language].localeCompare(b.name[language], language);
    if (by === "height") return sign * (officialHeight(a) - officialHeight(b));
    if (!a.year || !b.year) return Number(!a.year) - Number(!b.year);
    return sign * (a.year - b.year);
  });
}
