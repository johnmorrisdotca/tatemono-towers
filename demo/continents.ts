import type { Landmark } from "../src/index.ts";

export type Continent = "africa" | "asia" | "europe" | "northAmerica" | "southAmerica" | "oceania" | "antarctica";

// by the country a place ends with
const COUNTRIES: Record<Continent, string> = {
  africa: "Egypt|Morocco|Mali|Kenya|Ethiopia|South Africa|Ivory Coast|Senegal",
  asia: "China|India|Japan|Jordan|Malaysia|Saudi Arabia|Singapore|South Korea|Taiwan|Turkey|United Arab Emirates|Cambodia|Myanmar|Thailand|Indonesia|Iran|Kazakhstan|Kuwait|North Korea|Azerbaijan",
  europe: "France|Germany|Greece|Italy|Russia|Spain|United Kingdom|Vatican City|Belgium|Iceland|Norway|Ukraine",
  northAmerica: "Canada|Mexico|United States|Cuba|Guatemala",
  southAmerica: "Argentina|Brazil|Chile|Colombia|Peru",
  oceania: "Australia|New Zealand|Tonga",
  antarctica: "Antarctica",
};

export const continentOf = (one: Landmark): Continent | undefined => {
  const country = one.place.en.split(", ").at(-1)!;
  return (Object.keys(COUNTRIES) as Continent[]).find((key) => COUNTRIES[key].split("|").includes(country));
};
