import { describe, expect, it } from "vitest";
import { filterLandmarks, LANDMARKS, landmarkOf, sortLandmarks } from "../src/index.ts";

const eiffel = landmarkOf("eiffel-tower");
const cn = landmarkOf("cn-tower");
const burj = landmarkOf("burj-khalifa");
const pyramid = landmarkOf("great-pyramid");
const example = landmarkOf("ten-storey-building");
const sample = [cn, pyramid, example, burj, eiffel] as const;

describe("filterLandmarks", () => {
  it.each(["  EiFFEL  ", "エッフェル塔", "Paris", "フランス", "France 1889", "１８８９", "towers", "塔"])("finds the Eiffel Tower by %s", (search) => {
    expect(filterLandmarks(LANDMARKS, { search })).toContain(eiffel);
  });

  it("looks up the work in either language", () => {
    for (const search of [example.from!.en, example.from!.ja]) expect(filterLandmarks(sample, { search })).toEqual([example]);
  });

  it("keeps the order and combines choices, counting a skyscraper with both tags only once", () => {
    expect(filterLandmarks(sample, { search: " ", kind: "towers" })).toEqual([cn, eiffel]);
    expect(filterLandmarks(sample, { search: "超高層ビル", kind: "skyscrapers", continent: "asia", status: "real" })).toEqual([burj]);
    expect(filterLandmarks(sample, { search: "monument", kind: "monuments", continent: "africa" })).toEqual([pyramid]);
    expect(filterLandmarks(sample, { status: "fictional", kind: "others" })).toEqual([example]);
    expect(filterLandmarks(sample, { status: "fictional", continent: "europe" })).toEqual([]);
    expect(filterLandmarks([{ ...cn, place: { en: "South Pole, Antarctica", ja: "南極点" } }], { continent: "antarctica" })).toHaveLength(1);
  });

  it("uses the architectural height, keeping exact limits unless the end is open", () => {
    const willis = landmarkOf("willis-tower");
    expect(filterLandmarks([willis], { heightFrom: 442.1, heightTo: 442.1 })).toEqual([willis]);
    expect(filterLandmarks(sample, { heightTo: 330, heightOpen: "to" })).toEqual([pyramid, example]);
    expect(filterLandmarks(sample, { heightFrom: 330, heightOpen: "from" })).toEqual([cn, burj]);
    expect(filterLandmarks(sample, { heightFrom: 350, heightTo: 300 })).toEqual([]);
  });

  it("includes both years and ancient dates, leaving out the undated example", () => {
    expect(filterLandmarks(sample, { yearFrom: 1889, yearTo: 1976 })).toEqual([cn, eiffel]);
    expect(filterLandmarks(sample, { yearTo: 1799 })).toEqual([pyramid]);
    expect(filterLandmarks(sample, { yearFrom: -3000, yearTo: -2000 })).toEqual([pyramid]);
    expect(filterLandmarks(sample)).toEqual(sample);
  });
});

describe("sortLandmarks", () => {
  it("orders a copy by the height on the card", () => {
    const willis = landmarkOf("willis-tower");
    const middle = { ...cn, height: 450, heights: { architectural: 450 } };
    const pair = Object.freeze([middle, willis]);
    expect(sortLandmarks(pair, "height")).toEqual([willis, middle]);
    expect(sortLandmarks(pair, "height", "desc")).toEqual([middle, willis]);
  });

  it("keeps unknown years last in both directions", () => {
    expect(sortLandmarks(sample, "year")).toEqual([pyramid, eiffel, cn, burj, example]);
    expect(sortLandmarks(sample, "year", "desc")).toEqual([burj, cn, eiffel, pyramid, example]);
  });

  it("uses the name in the chosen language", () => {
    const a = { ...cn, name: { en: "A", ja: "い" } };
    const b = { ...cn, name: { en: "B", ja: "あ" } };
    expect(sortLandmarks([b, a], "name", "asc", "en")).toEqual([a, b]);
    expect(sortLandmarks([b, a], "name", "asc", "ja")).toEqual([b, a]);
    expect(sortLandmarks([a, b], "name", "desc", "ja")).toEqual([a, b]);
  });
});

describe("dams", () => {
  it("are a kind of their own", () => {
    const dams = filterLandmarks(LANDMARKS, { kind: "dams" });
    expect(dams.map((one) => one.id)).toContain("hoover-dam");
    expect(dams.every((one) => one.tags.includes("dam"))).toBe(true);
  });
});
