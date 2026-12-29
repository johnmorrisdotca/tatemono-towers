import { LANDMARKS, svgOf } from "@johnmorrisdotca/tatemono-towers";

document.getElementById("landmarks").innerHTML = LANDMARKS.map((one) => svgOf(one.id, { unit: 300 / one.height }).svg).join("");
