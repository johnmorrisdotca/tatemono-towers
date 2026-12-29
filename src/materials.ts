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
  copper: of("#6fb3a0", 0.7, 0.05),
  copperDark: of("#3f7569", 0.65, 0.08),
  letter: of("#35655a", 0.65, 0.08),
  gilt: of("#f0bd45", 0.35, 0.4),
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
  glassSilver: of("#8fa6ba", 0.08, 0.55),
  glassBlue: of("#5f85a8", 0.08, 0.5),
  glassGreen: of("#649490", 0.08, 0.45),
  glassBronze: of("#3b3a38", 0.12, 0.5),
  aluminium: of("#c3c9ce", 0.35, 0.65),
  steel: of("#a7adb3", 0.3, 0.7),
  blackMetal: of("#27292c", 0.45, 0.5),
  white: of("#e6e9ec", 0.6, 0.1),
  limestone: of("#d2c8b2", 0.9),
  red: of("#b4483a", 0.6),
  concreteWarm: of("#b2a896", 0.9),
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
