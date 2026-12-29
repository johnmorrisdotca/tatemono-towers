// The README's pictures and the family's thumbnails, taken from the built demo: pnpm pictures.
import { takePictures } from "./readme-pictures-lib.mjs";

const drawn = async (page) => {
  await page.waitForSelector("#scene[data-still]", { timeout: 90_000 });
  await page.waitForSelector("#picture svg path", { state: "attached" });
  await page.waitForSelector("#cards .thumb svg");
  await page.waitForTimeout(400);
};

await takePictures({
  shots: [
    { subject: "hero", views: ["desk", "phone"], url: "/burj-khalifa/?lang=en", height: 1064, prepare: drawn },
    { subject: "skytree", views: ["desk"], url: "/tokyo-skytree/?lang=en", prepare: drawn, target: "#view-model" },
    { subject: "makkah", views: ["desk"], url: "/makkah-clock-royal-tower/?lang=en", prepare: drawn, target: "#view-model" },
    { subject: "petronas", views: ["desk"], url: "/petronas-towers/?lang=en", prepare: drawn, target: "#view-model" },
    { subject: "liberty", views: ["desk"], url: "/statue-of-liberty/?lang=en", prepare: drawn, target: "#view-model" },
    { subject: "line-up", views: ["desk", "phone"], url: "/line-up/?lang=en", ready: "#to-scale svg path", target: "#to-scale" },
    { subject: "embed", views: ["desk"], url: "/use/?lang=en", ready: "#panel svg", target: "#panel" },
  ],
  thumbnail: { url: "/line-up/?lang=en&help=off", ready: "#to-scale svg path", target: "#to-scale", label: "Tatemono Towers 建物" },
});
