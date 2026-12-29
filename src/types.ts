import type { Mesh } from "./mesh.ts";

/** `light` for a line-up, where the thing is small on screen; `full` for a close look. */
export type Detail = "light" | "full";

export interface Words {
  en: string;
  ja: string;
}

export interface Landmark {
  id: string;
  name: Words;
  place: Words;
  /** The year it was opened or finished; 0 for a thing that is not one real building. */
  year: number;
  /** Metres from the ground to its highest point. */
  height: number;
  heightSource: Words;
  /** What its shape is made from, and on what terms. */
  shape: { licence: Words; credit: Words; basedOn: Words };
  tags: string[];
  build: (detail: Detail) => Mesh;
}
