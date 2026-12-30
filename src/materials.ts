/**
 * One surface: its colour in sRGB and how it takes the light.
 *
 * @example
 * ```ts
 * import { type Material, MATERIALS } from "@johnmorrisdotca/tatemono-towers";
 *
 * const copper: Material = MATERIALS.copper;
 * console.log(copper.color);
 * ```
 */
export interface Material {
  color: string;
  roughness: number;
  metalness: number;
}

const of = (color: string, roughness = 0.85, metalness = 0): Material => ({ color, roughness, metalness });

/**
 * Every surface the landmarks are painted with, by name.
 *
 * @example
 * ```ts
 * import { MATERIALS } from "@johnmorrisdotca/tatemono-towers";
 *
 * console.log(MATERIALS.iron.color);
 * ```
 */
export const MATERIALS = {
  copper: of("#8fd0b6", 0.7, 0.05),
  copperDark: of("#538f7b", 0.65, 0.08),
  letter: of("#457868", 0.65, 0.08),
  gilt: of("#f0bd45", 0.35, 0.4),
  giltOld: of("#b59249", 0.42, 0.45),
  granite: of("#bdad9c"),
  graniteRough: of("#a89887", 0.95),
  graniteDark: of("#6d6156"),
  opening: of("#2e2a28", 0.6),
  fort: of("#9a9086", 0.95),
  paving: of("#b3aa9c", 0.95),
  lawn: of("#5c7a43", 1),
  ironLow: of("#8a6545", 0.6, 0.12),
  iron: of("#9a7452", 0.6, 0.12),
  ironHigh: of("#ab855f", 0.6, 0.12),
  ironDeck: of("#6b5442", 0.7, 0.1),
  antenna: of("#c9ccd0", 0.5, 0.4),
  plaster: of("#e3d8c6"),
  tile: of("#a96a52", 0.75),
  concrete: of("#c3bdb2"),
  roof: of("#6d7074", 0.9),
  frame: of("#43484f", 0.5, 0.4),
  glass: of("#4f6f86", 0.12, 0.35),
  glassLit: of("#d9c79a", 0.35, 0.1),
  rail: of("#9aa3aa", 0.4, 0.7),
  door: of("#7a5134", 0.6),
  leaf: of("#4f7a3c"),
  person: of("#c9d2dc", 0.8),
  // the faces of the tall towers
  glassSilver: of("#747e8c", 0.015, 0.95),
  glassBlue: of("#7593b8", 0.02, 0.92),
  glassGreen: of("#7ba8a0", 0.05, 0.92),
  glassBronze: of("#4a4a4c", 0.06, 0.9),
  glassJade: of("#55787b", 0.03, 0.9),
  glassAmber: of("#a39787", 0.05, 0.95),
  aluminium: of("#cdd1d5", 0.32, 0.9),
  steel: of("#c6c8ca", 0.26, 0.95),
  stainless: of("#e6e8e8", 0.36, 0.7),
  blackMetal: of("#2c2f33", 0.4, 0.6),
  anodized: of("#0c0e11", 0.88, 0),
  louvre: of("#737981", 0.45, 0.75),
  white: of("#e6e7e4", 0.55),
  blueWhite: of("#dde5ee", 0.45, 0.15),
  cladding: of("#a9b3ba", 0.5, 0.45),
  shaft: of("#c9ccce", 0.85, 0.05),
  glassPale: of("#93a19c", 0.05, 0.9),
  glassDeep: of("#3d68a4", 0.02, 0.93),
  glassDeck: of("#4a4a4c", 0.06, 0.9),
  limestone: of("#bfb3ad", 0.9),
  glassSmoke: of("#7c828a", 0.08, 0.85),
  red: of("#b4483a", 0.6),
  // the sandy limestone of the palace at Westminster, its iron roofs and its dials
  anston: of("#c2a174", 0.88),
  anstonShade: of("#96794f", 0.9),
  slateIron: of("#596170", 0.55, 0.3),
  clockBlue: of("#152a63", 0.5, 0.1),
  opal: of("#c2ccd4", 0.35),
  pyramid: of("#d3a96d", 0.95),
  pyramidDark: of("#c1985f", 0.95),
  pyramidPale: of("#d0ae7c", 0.9),
  marble: of("#ddd8cc", 0.6),
  marbleShade: of("#c3bcae", 0.75),
  marbleColumn: of("#d3ccbe", 0.55),
  marbleWall: of("#eae5d8", 0.65),
  marbleGrey: of("#8b8a86", 0.7),
  obelisk: of("#e2cfab", 0.7),
  obeliskBand: of("#dbc8a5", 0.7),
  obeliskLower: of("#e9e0cd", 0.7),
  lamp: of("#c8392e", 0.5),
  glassSage: of("#858e88", 0.34, 0.6),
  pyramidShadow: of("#64533c", 1),
  pyramidDust: of("#e0bd87", 1),
  pyramidJoint: of("#ae8d59", 1),
  pyramidSlope: of("#cfa56a", 0.95),
  pyramidSlopeDark: of("#b89058", 0.95),
  casing: of("#cbbc9c", 0.6),
  enamelGreen: of("#2f6b4c", 0.45, 0.1),
  // International Orange, the paint of the Golden Gate Bridge
  bridgeOrange: of("#c0362c", 0.55, 0.15),
  // the two colours of a tower painted for aircraft to see
  towerOrange: of("#f4500c", 0.55, 0.05),
  towerWhite: of("#e4e5e2", 0.5, 0.15),
  concreteWarm: of("#b0aa9c", 0.95),
  stoneTan: of("#a9876b", 0.85),
  stoneBrown: of("#7a5148", 0.7, 0.05),
  bandStone: of("#533a39", 0.75),
  enamelNavy: of("#18244a", 0.45, 0.05),
  ivory: of("#e6dcb6", 0.55),
  steelWarm: of("#ded5ca", 0.45, 0.45),
  steelShade: of("#a69d93", 0.55, 0.4),
  glassRuby: of("#a23862", 0.08, 0.7),
  // even glass with no blind showing, for walls that read as one sheet
  glassSlate: of("#617188", 0.03, 0.92),
  glassTeal: of("#2b535e", 0.025, 0.93),
  glassPearl: of("#b6c5d4", 0.04, 0.9),
  // the Taj Mahal's white Makrana marble, its recesses, the dark stone inlaid in it and its bronze finials
  tajMarble: of("#ece3cf", 0.55),
  tajShade: of("#d3cab6", 0.7),
  tajInlay: of("#8d8779", 0.6),
  tajBronze: of("#5f543c", 0.45, 0.5),
  tajScript: of("#a8a69e", 0.6),
  // the Colosseum's travertine, its brick and tufa, what is left of its white seats and the boards over part of its arena
  travertine: of("#fcba90", 0.9),
  travertineShade: of("#c6987a", 0.95),
  romanBrick: of("#b27d68", 0.95),
  romanBrickDark: of("#815d51", 0.95),
  tufa: of("#8b7b69", 1),
  romanSeat: of("#d9d3c6", 0.8),
  arenaBoards: of("#b39a72", 0.9),
  // the Sagrada Familia: the old weathered Nativity stone, the newer stone and the newest, and the glazed pinnacles, crosses and star
  // the Sydney Opera House: its two tiles, its ribs, the pink granite of the podium and the bronze-tinted glass
  operaTile: of("#f5ead0", 0.3),
  operaMatte: of("#e3d7bc", 0.65),
  operaRib: of("#b9ad99", 0.8),
  operaGranite: of("#b89a82", 0.8),
  operaQuay: of("#a68d76", 0.85),
  operaGlass: of("#5d666d", 0.08, 0.7),
  operaBronze: of("#5c4535", 0.45, 0.5),
  // Saint Basil's: its red brick and white stone, green copper roofs, gilding and painted domes
  basilBrick: of("#c97b66", 0.85),
  basilWhite: of("#e9e0d2", 0.75),
  basilRoof: of("#3f7f69", 0.5, 0.35),
  basilGold: of("#d8a23c", 0.28, 0.75),
  basilBlue: of("#3b7aa3", 0.45, 0.25),
  basilCream: of("#d9c797", 0.55, 0.15),
  basilGreen: of("#617b52", 0.45, 0.25),
  basilRed: of("#a93a2c", 0.5, 0.2),
  basilDark: of("#33463f", 0.45, 0.3),
  basilTent: of("#a94a32", 0.7),
  basilSage: of("#668a7b", 0.6, 0.1),
  basilSlate: of("#b0a29b", 0.65, 0.05),
  basilTeal: of("#3f735c", 0.55, 0.1),
  basilRose: of("#b44a3c", 0.55, 0.1),
  // Hagia Sophia: rose plaster and the red of its arches, grey stone, brick, lead and gilding
  parthenonMarble: of("#f2c696", 0.8),
  parthenonMarbleShade: of("#bd8d66", 0.85),
  parthenonWall: of("#d8bf96", 0.9),
  parthenonRock: of("#ae9373", 0.95),
  parthenonScrub: of("#77794a", 0.95),
  parthenonTree: of("#3f5236", 0.95),
  parthenonEarth: of("#c4ab7c", 0.95),
  parthenonDark: of("#4a3f31", 0.9),
  castilloStone: of("#c4c0b4", 0.92),
  castilloPale: of("#d6d2c5", 0.9),
  castilloDark: of("#98958c", 0.95),
  castilloRubble: of("#aca493", 0.95),
  castilloTemple: of("#d2c8b0", 0.9),
  castilloHole: of("#26221d", 0.9),
  gateStone: of("#e4c994", 0.88),
  gateStoneShade: of("#bda474", 0.9),
  gatePlaster: of("#ffe2a2", 0.85),
  gateCopper: of("#6fa18c", 0.6, 0.25),
  gateCopperDark: of("#4c7567", 0.65, 0.25),
  gateDark: of("#3a3a36", 0.5, 0.2),
  petraStone: of("#eeac86", 0.92),
  petraPale: of("#f9c9a3", 0.9),
  petraDeep: of("#c87b5b", 0.93),
  petraRock: of("#cc9b86", 0.95),
  petraBand: of("#ae8073", 0.95),
  petraShadow: of("#2c1d18", 0.95),
  chryslerBrick: of("#d9d6cd", 0.85),
  chryslerBrickDark: of("#85847f", 0.85),
  chryslerMarble: of("#ece9e0", 0.6),
  chryslerStone: of("#b9b6ae", 0.75),
  chryslerSteel: of("#e4e7e9", 0.22, 0.82),
  chryslerSteelDark: of("#aab0b5", 0.3, 0.78),
  chryslerGlass: of("#35414b", 0.15, 0.55),
  chryslerSash: of("#23272b", 0.6, 0.2),
  chryslerRoof: of("#77736c", 0.9),
  hagiaPink: of("#e9b49a", 0.9),
  hagiaCream: of("#ecd0b4", 0.92),
  hagiaRose: of("#d99a84", 0.92),
  hagiaWeather: of("#bda194", 0.93),
  hagiaRed: of("#ae563c", 0.9),
  hagiaStone: of("#d3ccbd", 0.85),
  hagiaBrick: of("#bd8066", 0.85),
  hagiaLead: of("#a9b4bd", 0.45, 0.35),
  hagiaLeadDark: of("#616b76", 0.5, 0.4),
  hagiaGold: of("#d5ac4c", 0.3, 0.75),
  hagiaGlass: of("#3e4650", 0.2, 0.4),
  // St. Peter's: pale and warm travertine, the lead of the domes and their pale ribs
  peterStone: of("#fde0bd", 0.85),
  peterTan: of("#ecbd96", 0.88),
  peterColumn: of("#fad8b6", 0.85),
  peterWarm: of("#dfa882", 0.88),
  peterDrum: of("#ddc29c", 0.88),
  peterLead: of("#a8adaf", 0.7, 0.15),
  peterRib: of("#e0ded6", 0.65, 0.1),
  peterRoof: of("#a99a89", 0.9),
  peterGold: of("#d2a94a", 0.3, 0.75),
  peterGlass: of("#54636f", 0.12, 0.6),
  peterDoor: of("#3f342b", 0.8),
  peterStatue: of("#c9c0ae", 0.85),
  peterClock: of("#e7e2d4", 0.6),
  // Marina Bay Sands: the curtain walls, the white stone ends, the balcony slabs, the metal hull of the SkyPark and its garden
  mbsGlass: of("#7b8b86", 0.16, 0.72),
  mbsGlassDark: of("#3f4b54", 0.08, 0.8),
  mbsFrame: of("#aeb4b6", 0.45, 0.5),
  mbsStone: of("#d9d6cf", 0.7),
  mbsSlab: of("#bab5aa", 0.75),
  mbsHull: of("#b4b7ba", 0.42, 0.5),
  mbsHullDark: of("#75787c", 0.45, 0.6),
  mbsDeck: of("#b9ad98", 0.85),
  mbsPool: of("#3f8f9a", 0.1, 0.3),
  mbsLeaf: of("#47603c", 0.9),
  mbsBox: of("#e6e4df", 0.6),
  mbsScreen: of("#a3b3a2", 0.35, 0.35),
  gaudiOld: of("#8a6e51", 0.95),
  gaudiDeep: of("#5e4d3b", 1),
  gaudiStone: of("#c6ab84", 0.9),
  gaudiPale: of("#dbc9a6", 0.85),
  gaudiRed: of("#a8412f", 0.45, 0.1),
  gaudiGold: of("#d9a83c", 0.35, 0.45),
  gaudiGreen: of("#5f7f4e", 0.7),
  gaudiCypress: of("#918f6b", 0.9),
  gaudiWhite: of("#eceae2", 0.3, 0.1),
  gaudiStar: of("#9fc0b4", 0.15, 0.7),
  glassCyan: of("#86b4cc", 0.04, 0.9),
  // even glass that takes the blue of a clear sky
  glassAzure: of("#62a8f0", 0.04, 0.85),
  // glass set back in a fold, grey-blue and even, holding little of the sky
  glassDusk: of("#47535f", 0.32, 0.5),
  // the light forms: flat colours, matched to what the full faces look like from far off
  farBronze: of("#4a4540", 0.8),
  farBronzeLine: of("#91867b", 0.8),
  farLimestone: of("#d7ccc6", 0.9),
  farWindow: of("#7c7f88", 0.8),
  farSky: of("#7f98c1", 0.8),
  farSkyLine: of("#8ea7d0", 0.8),
  farAzure: of("#4f84bc", 0.8),
  farAzureLine: of("#9dbbdc", 0.8),
  farSlate: of("#697283", 0.8),
  farSlateLine: of("#a5acb9", 0.8),
  farSilver: of("#666e7f", 0.8),
  farSilverLine: of("#a2a7b3", 0.8),
  farTeal: of("#42595f", 0.8),
  farTealLine: of("#7a8f96", 0.8),
  farSage: of("#7f8e95", 0.8),
  farSageLine: of("#98a4a9", 0.8),
  farNavy: of("#26477b", 0.8),
  farNavyLine: of("#405f96", 0.8),
  farStone: of("#cbb29a", 0.85),
  farBrown: of("#82594f", 0.8),
  farSandstone: of("#a98d75", 0.85),
  farJade: of("#6f948f", 0.8),
  farRuby: of("#a2506f", 0.8),
  farPetrol: of("#3a5965", 0.8),
  farPearl: of("#a3b5c8", 0.8),
  farPearlLine: of("#d3dce6", 0.8),
  farCyan: of("#85aac2", 0.8),
  farCyanLine: of("#c2d6e2", 0.8),
} as const satisfies Record<string, Material>;

/**
 * The name of one surface in `MATERIALS`.
 *
 * @example
 * ```ts
 * import { MATERIALS, type MaterialName } from "@johnmorrisdotca/tatemono-towers";
 *
 * const name: MaterialName = "granite";
 * console.log(MATERIALS[name].roughness);
 * ```
 */
export type MaterialName = keyof typeof MATERIALS;
