import { type Drawing, type Landmark, LANDMARKS, svgOf, type ViewName } from "@johnmorrisdotca/tatemono-towers";

const view: ViewName = "three-quarter";
export const drawings: Drawing[] = LANDMARKS.map((one: Landmark) => svgOf(one.id, { unit: 200 / one.height, view }));
