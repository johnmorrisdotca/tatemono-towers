import type { Landmark } from "./types.ts";

export type Continent = "africa" | "asia" | "europe" | "northAmerica" | "southAmerica" | "oceania" | "antarctica";

// by the country a place ends with, or the second of two on a border
const COUNTRIES: Record<Continent, string> = {
  africa: "Egypt|Morocco|Mali|Kenya|Ethiopia|South Africa|Ivory Coast|Senegal|Zambia|Zimbabwe|Algeria|Tunisia|Nigeria|Ghana|Tanzania|Mozambique",
  asia: "China|India|Japan|Jordan|Malaysia|Saudi Arabia|Singapore|South Korea|Taiwan|Turkey|United Arab Emirates|Cambodia|Myanmar|Thailand|Indonesia|Iran|Kazakhstan|Kuwait|North Korea|Azerbaijan",
  europe: "France|Germany|Greece|Italy|Russia|Spain|United Kingdom|Vatican City|Belgium|Iceland|Norway|Ukraine|Switzerland|Austria|Netherlands|Poland|Portugal|Czechia|Hungary|Romania|Sweden|Denmark|Finland|Ireland",
  northAmerica: "Canada|Mexico|United States|Cuba|Guatemala",
  southAmerica: "Argentina|Brazil|Chile|Colombia|Peru|Paraguay|Uruguay|Ecuador|Bolivia|Venezuela",
  oceania: "Australia|New Zealand|Tonga",
  antarctica: "Antarctica",
};

export const continentOf = (one: Landmark): Continent | undefined => {
  const country = one.place.en.split(/, | and /).at(-1)!;
  return (Object.keys(COUNTRIES) as Continent[]).find((key) => COUNTRIES[key].split("|").includes(country));
};
