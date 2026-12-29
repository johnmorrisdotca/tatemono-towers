// Tatemono Towers in the family's list, until Kazoku UI's own list has it: everything that writes a header, a footer or a README block imports this first.
import { FAMILY, FAMILY_GROUPS, FAMILY_NOT_ON_NPM, FAMILY_PITCH, FAMILY_PITCH_JA, FAMILY_SLOGAN, FAMILY_SLOGAN_JA } from "@johnmorrisdotca/kazoku-ui/family-template";

export const ID = "tatemono-towers";

if (!FAMILY.some((one) => one.id === ID)) {
  FAMILY.push({ id: ID, name: "Tatemono Towers", kana: "建物" });
  const group = FAMILY_GROUPS.find((one) => one.id === "drawings")!;
  group.members = [...group.members, ID].sort();
  FAMILY_SLOGAN[ID] = "Real towers and buildings, to scale";
  FAMILY_SLOGAN_JA[ID] = "実物の塔や建物を、同じ縮尺で";
  FAMILY_PITCH[ID] = "Towers and buildings in metres, as 3D models and to-scale drawings.";
  FAMILY_PITCH_JA[ID] = "塔や建物を、メートル単位の3Dモデルと縮尺どおりの図にしたもの。";
  FAMILY_NOT_ON_NPM.push(ID);
}
