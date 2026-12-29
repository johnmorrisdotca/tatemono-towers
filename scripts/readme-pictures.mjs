// The README's pictures and the family's thumbnails, taken from the built demo: pnpm pictures.
import { takePictures } from "./readme-pictures-lib.mjs";

const drawn = async (page) => {
  await page.waitForSelector("#picture svg path");
  await page.waitForSelector("#cards .thumb svg");
  await page.waitForTimeout(400);
};
const tab = (name) => async (page) => {
  await page.click(`#tab-${name}`);
  await page.waitForTimeout(400);
};

await takePictures({
  shots: [
    { subject: "hero", views: ["desk", "phone"], height: 1064, prepare: drawn },
    { subject: "liberty", views: ["desk"], url: "/?lang=en&id=statue-of-liberty&view=three-quarter", prepare: drawn, target: ".chosen" },
    { subject: "building", views: ["desk"], url: "/?lang=en&id=ten-storey-building&view=three-quarter", prepare: drawn, target: ".chosen" },
    { subject: "line-up", views: ["desk", "phone"], url: "/?lang=en#lineup", ready: "#to-scale svg path", target: "#to-scale" },
    { subject: "sources", views: ["desk"], url: "/?lang=en#sources", ready: "#source-cards article", target: "#source-cards" },
    { subject: "embed", views: ["desk"], url: "/?lang=en#use", prepare: tab("use"), target: "#panel" },
  ],
  thumbnail: { url: "/?lang=en&help=off#lineup", ready: "#to-scale svg path", target: "#to-scale", label: "Tatemono Towers 建物" },
});
