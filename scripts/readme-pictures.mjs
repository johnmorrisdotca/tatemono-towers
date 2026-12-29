// The README's pictures and the family's thumbnails, taken from the built demo: pnpm pictures.
import { takePictures } from "./readme-pictures-lib.mjs";

const drawn = async (page) => {
  await page.waitForSelector('#scene[data-detail="full"]', { timeout: 60_000 });
  await page.waitForSelector("#picture svg path", { state: "attached" });
  await page.waitForSelector("#cards .thumb svg");
  await page.waitForTimeout(400);
};

await takePictures({
  shots: [
    { subject: "hero", views: ["desk", "phone"], height: 1064, prepare: drawn },
    { subject: "liberty", views: ["desk"], url: "/statue-of-liberty/?lang=en&view=three-quarter", prepare: drawn, target: ".browse" },
    { subject: "building", views: ["desk"], url: "/ten-storey-building/?lang=en&view=three-quarter", prepare: drawn, target: ".browse" },
    { subject: "line-up", views: ["desk", "phone"], url: "/line-up/?lang=en", ready: "#to-scale svg path", target: "#to-scale" },
    { subject: "sources", views: ["desk"], url: "/sources/?lang=en", ready: "#source-cards article", target: "#source-cards" },
    { subject: "embed", views: ["desk"], url: "/use/?lang=en", ready: "#panel svg", target: "#panel" },
  ],
  thumbnail: { url: "/line-up/?lang=en&help=off", ready: "#to-scale svg path", target: "#to-scale", label: "Tatemono Towers 建物" },
});
