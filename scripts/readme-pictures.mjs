// The README's pictures and the family's thumbnails, taken from the built demo: pnpm pictures.
import { takePictures } from "./readme-pictures-lib.mjs";

const drawn = async (page) => {
  await page.waitForSelector("#scene[data-still]", { timeout: 90_000 });
  await page.waitForSelector("#picture svg path", { state: "attached" });
  await page.waitForSelector("#cards .thumb svg");
  await page.waitForTimeout(400);
};

// the row scrolls on the page; a picture of all of it has to be drawn down to the room there is
const fitted = (page) =>
  page.evaluate(() => {
    const sheet = document.getElementById("to-scale");
    const svg = sheet.querySelector("svg");
    sheet.style.width = "100%";
    svg.removeAttribute("width");
    svg.removeAttribute("height");
    Object.assign(svg.style, { width: "100%", height: "auto" });
  });

await takePictures({
  shots: [
    { subject: "hero", views: ["desk", "phone"], url: "/burj-khalifa/?lang=en", height: 1064, prepare: drawn },
    { subject: "night", views: ["desk"], url: "/one-world-trade-center/?lang=en&time=night", prepare: drawn, target: "#view-model" },
    { subject: "skytree", views: ["desk"], url: "/tokyo-skytree/?lang=en", prepare: drawn, target: "#view-model" },
    { subject: "makkah", views: ["desk"], url: "/makkah-clock-royal-tower/?lang=en", prepare: drawn, target: "#view-model" },
    { subject: "petronas", views: ["desk"], url: "/petronas-towers/?lang=en", prepare: drawn, target: "#view-model" },
    { subject: "liberty", views: ["desk"], url: "/statue-of-liberty/?lang=en", prepare: drawn, target: "#view-model" },
    { subject: "line-up", views: ["desk"], url: "/line-up/?lang=en", ready: "#to-scale svg path", target: "#to-scale", prepare: fitted },
    { subject: "line-up", views: ["phone"], url: "/line-up/?lang=en", ready: "#to-scale svg path", target: "#lineup-scroll" },
    { subject: "embed", views: ["desk"], url: "/use/?lang=en", ready: "#panel svg", target: "#panel" },
  ],
  // the cards show every one of them; the small square icon shows one, which can still be made out
  thumbnail: {
    url: "/line-up/?lang=en&help=off",
    target: "#to-scale",
    label: "Tatemono Towers 建物",
    prepare: async (page, { icon }) => {
      if (icon) return;
      await page.waitForSelector("#to-scale svg path");
      await fitted(page);
    },
    icon: {
      url: "/eiffel-tower/?lang=en&help=off",
      target: "#picture svg",
      prepare: async (page) => {
        await drawn(page);
        await page.click('#shows [data-value="drawing"]');
        await page.waitForSelector("#picture svg path");
      },
    },
  },
});
