import { sortLandmarks } from "./filter.ts";
import { burjKhalifa } from "./landmarks/burj-khalifa.ts";
import { cantonTower } from "./landmarks/canton-tower.ts";
import { citicTower } from "./landmarks/citic-tower.ts";
import { cnTower } from "./landmarks/cn-tower.ts";
import { greatPyramid } from "./landmarks/great-pyramid.ts";
import { leaningTowerOfPisa } from "./landmarks/leaning-tower-of-pisa.ts";
import { washingtonMonument } from "./landmarks/washington-monument.ts";
import { internationalCommerceCentre } from "./landmarks/international-commerce-centre.ts";
import { centralParkTower } from "./landmarks/central-park-tower.ts";
import { spaceNeedle } from "./landmarks/space-needle.ts";
import { goldenGateBridge } from "./landmarks/golden-gate-bridge.ts";
import { wuhanGreenlandCenter } from "./landmarks/wuhan-greenland-center.ts";
import { tianjinCtfFinanceCentre } from "./landmarks/tianjin-ctf-finance-centre.ts";
import { eiffel } from "./landmarks/eiffel.ts";
import { elizabethTower } from "./landmarks/elizabeth-tower.ts";
import { guangzhouCtfFinanceCentre } from "./landmarks/guangzhou-ctf-finance-centre.ts";
import { lakhtaCenter } from "./landmarks/lakhta-center.ts";
import { liberty } from "./landmarks/liberty.ts";
import { person } from "./landmarks/person.ts";
import { tenStorey } from "./landmarks/tenstorey.ts";
import { tokyoSkytree } from "./landmarks/tokyo-skytree.ts";
import { tokyoTower } from "./landmarks/tokyo-tower.ts";
import { willisTower } from "./landmarks/willis-tower.ts";
import { oneWorldTradeCenter } from "./landmarks/one-world-trade-center.ts";
import { lotteWorldTower } from "./landmarks/lotte-world-tower.ts";
import { pingAnFinanceCenter } from "./landmarks/ping-an-finance-center.ts";
import { ostankinoTower } from "./landmarks/ostankino-tower.ts";
import { orientalPearlTower } from "./landmarks/oriental-pearl-tower.ts";
import { empireStateBuilding } from "./landmarks/empire-state-building.ts";
import { taipei101 } from "./landmarks/taipei-101.ts";
import { petronasTowers } from "./landmarks/petronas-towers.ts";
import { shanghaiTower } from "./landmarks/shanghai-tower.ts";
import { shanghaiWorldFinancialCenter } from "./landmarks/shanghai-world-financial-center.ts";
import { makkahClockRoyalTower } from "./landmarks/makkah-clock-royal-tower.ts";
import { merdeka118 } from "./landmarks/merdeka-118.ts";
import { tajMahal } from "./landmarks/taj-mahal.ts";
import { colosseum } from "./landmarks/colosseum.ts";
import { sagradaFamilia } from "./landmarks/sagrada-familia.ts";
import { sydneyOperaHouse } from "./landmarks/sydney-opera-house.ts";
import { saintBasilsCathedral } from "./landmarks/saint-basils-cathedral.ts";
import { marinaBaySands } from "./landmarks/marina-bay-sands.ts";
import { hagiaSophia } from "./landmarks/hagia-sophia.ts";
import { parthenon } from "./landmarks/parthenon.ts";
import { elCastillo } from "./landmarks/el-castillo.ts";
import { stPetersBasilica } from "./landmarks/st-peters-basilica.ts";
import { brandenburgGate } from "./landmarks/brandenburg-gate.ts";
import { petraTreasury } from "./landmarks/petra-treasury.ts";
import { chryslerBuilding } from "./landmarks/chrysler-building.ts";
import { theShard } from "./landmarks/the-shard.ts";
import { burjAlArab } from "./landmarks/burj-al-arab.ts";
import { gatewayArch } from "./landmarks/gateway-arch.ts";
import { arcDeTriomphe } from "./landmarks/arc-de-triomphe.ts";
import { himejiCastle } from "./landmarks/himeji-castle.ts";
import { towerBridge } from "./landmarks/tower-bridge.ts";
import { kamakuraBuddha } from "./landmarks/kamakura-buddha.ts";
import { stonehenge } from "./landmarks/stonehenge.ts";
import { calgaryTower } from "./landmarks/calgary-tower.ts";
import { louvrePyramid } from "./landmarks/louvre-pyramid.ts";
import { notreDame } from "./landmarks/notre-dame.ts";
import { jeddahTower } from "./landmarks/jeddah-tower.ts";
import { baradDur } from "./landmarks/barad-dur.ts";
import { theIllinois } from "./landmarks/the-illinois.ts";
import { hassanIiMosque } from "./landmarks/hassan-ii-mosque.ts";
import { hogwarts } from "./landmarks/hogwarts.ts";
import { machuPicchu } from "./landmarks/machu-picchu.ts";
import { chicagoSpire } from "./landmarks/chicago-spire.ts";
import { avengersTower } from "./landmarks/avengers-tower.ts";
import { skyTowerAuckland } from "./landmarks/sky-tower-auckland.ts";
import { ryugyongHotel } from "./landmarks/ryugyong-hotel.ts";
import { tatlinsTower } from "./landmarks/tatlins-tower.ts";
import { emeraldCity } from "./landmarks/emerald-city.ts";
import { kuwaitTowers } from "./landmarks/kuwait-towers.ts";
import { cathedralOfBrasilia } from "./landmarks/cathedral-of-brasilia.ts";
import { skyMileTower } from "./landmarks/sky-mile-tower.ts";
import { greatMosqueOfMecca } from "./landmarks/great-mosque-of-mecca.ts";
import { hooverDam } from "./landmarks/hoover-dam.ts";
import { kurobeDam } from "./landmarks/kurobe-dam.ts";
import { contraDam } from "./landmarks/contra-dam.ts";
import { karibaDam } from "./landmarks/kariba-dam.ts";
import { danielJohnsonDam } from "./landmarks/daniel-johnson-dam.ts";
import { itaipuDam } from "./landmarks/itaipu-dam.ts";
import { threeGorgesDam } from "./landmarks/three-gorges-dam.ts";
import { grandCouleeDam } from "./landmarks/grand-coulee-dam.ts";
import { jinpingIDam } from "./landmarks/jinping-i-dam.ts";
import { aswanHighDam } from "./landmarks/aswan-high-dam.ts";
import { pantheon } from "./landmarks/pantheon.ts";
import { hallOfSupremeHarmony } from "./landmarks/hall-of-supreme-harmony.ts";
import { angkorWat } from "./landmarks/angkor-wat.ts";
import { palaceOfWestminster } from "./landmarks/palace-of-westminster.ts";
import { theStrat } from "./landmarks/the-strat.ts";
import { parisLasVegasEiffelTower } from "./landmarks/paris-las-vegas-eiffel-tower.ts";
import { luxorLasVegas } from "./landmarks/luxor-las-vegas.ts";
import { sydneyHarbourBridge } from "./landmarks/sydney-harbour-bridge.ts";
import { akashiKaikyoBridge } from "./landmarks/akashi-kaikyo-bridge.ts";
import { ahuTongariki } from "./landmarks/ahu-tongariki.ts";
import { christTheRedeemer } from "./landmarks/christ-the-redeemer.ts";
import { greatWallAtMutianyu } from "./landmarks/great-wall-at-mutianyu.ts";
import { neuschwanstein } from "./landmarks/neuschwanstein.ts";
import { blueMosque } from "./landmarks/blue-mosque.ts";
import { grandPalaceBangkok } from "./landmarks/grand-palace-bangkok.ts";
import { buckinghamPalace } from "./landmarks/buckingham-palace.ts";
import { berlinTvTower } from "./landmarks/berlin-tv-tower.ts";
import { sydneyTower } from "./landmarks/sydney-tower.ts";
import { klTower } from "./landmarks/kl-tower.ts";
import { nSeoulTower } from "./landmarks/n-seoul-tower.ts";
import { reunionTower } from "./landmarks/reunion-tower.ts";
import { euromast } from "./landmarks/euromast.ts";
import { harbourCentre } from "./landmarks/harbour-centre.ts";
import type { Mesh } from "./mesh.ts";
import { type Angle, drawMesh, type Drawing, type Placing, type ViewName, VIEWS } from "./svg.ts";
import type { Detail, Landmark } from "./types.ts";

export { filterLandmarks, type LandmarkFilters, sortLandmarks } from "./filter.ts";
export { MATERIALS, type Material, type MaterialName } from "./materials.ts";
export { boundsOf, flatten, type Group, type Mesh, triangleCount, type Vec3 } from "./mesh.ts";
export { SHOWN_NAME } from "./name.ts";
export type { Detail, Landmark, Setting, Surroundings, Words } from "./types.ts";
export { type Angle, drawMesh, type Drawing, type Placing, type ViewName, VIEWS };

/**
 * Every landmark, shortest first by the height it is known by: to its architectural top, where it has one.
 *
 * @example
 * ```ts
 * import { LANDMARKS } from "@johnmorrisdotca/tatemono-towers";
 *
 * for (const one of LANDMARKS) console.log(one.id, one.height);
 * ```
 */
export const LANDMARKS: readonly Landmark[] = sortLandmarks([tenStorey, wuhanGreenlandCenter, centralParkTower, spaceNeedle, internationalCommerceCentre, tianjinCtfFinanceCentre, washingtonMonument, leaningTowerOfPisa, greatPyramid, liberty, elizabethTower, eiffel, tokyoTower, burjKhalifa, cnTower, tokyoSkytree, willisTower, oneWorldTradeCenter, empireStateBuilding, taipei101, petronasTowers, orientalPearlTower, shanghaiWorldFinancialCenter, makkahClockRoyalTower, cantonTower, shanghaiTower, merdeka118, lotteWorldTower, pingAnFinanceCenter, ostankinoTower, lakhtaCenter, citicTower, guangzhouCtfFinanceCentre, goldenGateBridge, tajMahal, colosseum, sagradaFamilia, sydneyOperaHouse, saintBasilsCathedral, marinaBaySands, hagiaSophia, parthenon, elCastillo, stPetersBasilica, brandenburgGate, petraTreasury, chryslerBuilding, theShard, burjAlArab, gatewayArch, arcDeTriomphe, himejiCastle, towerBridge, kamakuraBuddha, stonehenge, calgaryTower, louvrePyramid, notreDame, jeddahTower, baradDur, theIllinois, hassanIiMosque, hogwarts, machuPicchu, chicagoSpire, avengersTower, skyTowerAuckland, ryugyongHotel, tatlinsTower, emeraldCity, kuwaitTowers, cathedralOfBrasilia, skyMileTower, greatMosqueOfMecca, hooverDam, kurobeDam, contraDam, karibaDam, danielJohnsonDam, itaipuDam, threeGorgesDam, grandCouleeDam, jinpingIDam, aswanHighDam, pantheon, hallOfSupremeHarmony, angkorWat, palaceOfWestminster, theStrat, parisLasVegasEiffelTower, luxorLasVegas, sydneyHarbourBridge, akashiKaikyoBridge, ahuTongariki, christTheRedeemer, greatWallAtMutianyu, neuschwanstein, blueMosque, grandPalaceBangkok, buckinghamPalace, berlinTvTower, sydneyTower, klTower, nSeoulTower, reunionTower, euromast, harbourCentre], "height");

/**
 * A 1.8 m person to stand beside them for scale: not a landmark, but built and drawn the same way.
 *
 * @example
 * ```ts
 * import { PERSON, svgGroupOf } from "@johnmorrisdotca/tatemono-towers";
 *
 * console.log(svgGroupOf(PERSON.id, { x: 10, y: 100, unit: 20 }).height);
 * ```
 */
export const PERSON: Landmark = person;

const meshes = new Map<string, Mesh>();

/**
 * The landmark with this id, or the person. An id that is not known throws.
 *
 * @param id - `ten-storey-building`, `statue-of-liberty`, `eiffel-tower` or `person`.
 * @returns Its record.
 * @example
 * ```ts
 * import { landmarkOf } from "@johnmorrisdotca/tatemono-towers";
 *
 * console.log(landmarkOf("eiffel-tower").name.ja);
 * ```
 */
export function landmarkOf(id: string): Landmark {
  const found = [person, ...LANDMARKS].find((one) => one.id === id);
  if (!found) throw new Error(`no landmark "${id}"`);
  return found;
}

/**
 * The triangles of a landmark, built once and kept. Metres, y up, the ground at 0, the front towards +z.
 *
 * @param id - A landmark's id.
 * @param detail - `full` unless you ask for `light`.
 * @returns The mesh. It is shared: do not change it.
 * @example
 * ```ts
 * import { meshOf } from "@johnmorrisdotca/tatemono-towers";
 *
 * console.log(meshOf("statue-of-liberty", "light").groups.length);
 * ```
 */
export function meshOf(id: string, detail: Detail = "full"): Mesh {
  const key = `${id}:${detail}`;
  let mesh = meshes.get(key);
  if (!mesh) {
    mesh = landmarkOf(id).build(detail);
    meshes.set(key, mesh);
  }
  return mesh;
}

/**
 * How a landmark is to be drawn: a place and a scale, and optionally the side seen and the detail.
 *
 * @example
 * ```ts
 * import { type DrawOptions, svgGroupOf } from "@johnmorrisdotca/tatemono-towers";
 *
 * const options: DrawOptions = { x: 100, y: 400, unit: 1, detail: "light" };
 * console.log(svgGroupOf("eiffel-tower", options).height);
 * ```
 */
export interface DrawOptions extends Placing {
  /** Left out: `light`, whatever the size. `full` is every bar and pane, and can be megabytes. */
  detail?: Detail;
}

/**
 * A landmark as an SVG `<g>`, standing on the point given, at the scale given: to put into a drawing of your own, such as a line-up to scale.
 *
 * @param id - A landmark's id.
 * @param options - The point, the pixels for a metre, the side and the detail.
 * @returns The group and how far it reaches.
 * @example
 * ```ts
 * import { svgGroupOf } from "@johnmorrisdotca/tatemono-towers";
 *
 * const tower = svgGroupOf("eiffel-tower", { x: 100, y: 340, unit: 1 });
 * console.log(`<svg viewBox="0 0 200 340">${tower.svg}</svg>`.length);
 * ```
 */
export function svgGroupOf(id: string, options: DrawOptions): Drawing {
  return drawMesh(meshOf(id, options.detail ?? "light"), options);
}

/**
 * A landmark as a whole SVG picture of its own, `unit` pixels to a metre.
 *
 * @param id - A landmark's id.
 * @param options - `unit` is the pixels for a metre; `view`, `detail` and `margin` are optional. `detail` is `light` unless `full` is asked for.
 * @returns The picture, with its size in pixels.
 * @example
 * ```ts
 * import { svgOf } from "@johnmorrisdotca/tatemono-towers";
 *
 * const picture = svgOf("statue-of-liberty", { unit: 4 });
 * console.log(picture.width, picture.height);
 * ```
 */
export function svgOf(id: string, options: { unit: number; view?: ViewName | Angle; detail?: Detail; margin?: number }): Drawing {
  const landmark = landmarkOf(id);
  const { margin = 4 } = options;
  const first = svgGroupOf(id, { ...options, x: 0, y: 0 });
  const tall = first.height;
  const width = Math.ceil(first.width + margin * 2);
  const height = Math.ceil(tall + margin * 2);
  // seen from above, the ground at the front reaches below the row it stands on
  const elevation = typeof options.view === "object" ? (options.view.el ?? 0) : 0;
  const drop = elevation ? first.height - landmark.height * options.unit : 0;
  const placed = svgGroupOf(id, { ...options, x: margin + first.left, y: margin + tall - Math.max(0, drop) });
  const label = landmark.name.en.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  return { ...placed, width, height, svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${label}">${placed.svg}</svg>` };
}
