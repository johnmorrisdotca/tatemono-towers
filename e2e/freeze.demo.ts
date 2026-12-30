// The 3D view must never ask a lot of the machine: nothing drawn when nothing moves or out of sight, no more graphics memory with each change, one frame at a
// time, and a canvas within its pixel budget on a large screen.
import { COUNT_SCRIPT, canvasSize, drainGpu, drawCounts, gpuObjects, readCounts, untilStill, withinPixelBudget } from "@johnmorrisdotca/kazoku-ui/testing";
import { expect, type Page, test } from "@playwright/test";

const still = { timeout: 90_000 };
const choose = async (page: Page, id: string): Promise<void> => {
  await page.locator(`#cards button[data-value="${id}"]`).evaluate((button: HTMLButtonElement) => button.click());
  await expect(page.locator("#facts-name")).not.toBeEmpty();
  await expect(page.locator("#scene[data-still]")).toBeAttached(still);
};
const turning = (page: Page, on: boolean): Promise<void> =>
  page.locator("#turn").evaluate((controls, on) => (controls as HTMLElement & { set(next: { turning: boolean }): void }).set({ turning: on }), on);
const atRest = async (page: Page): Promise<void> => {
  await untilStill(page, drawCounts, { quietMs: 1500, timeoutMs: 60_000 });
  const before = await readCounts(page);
  await page.waitForTimeout(1500);
  const after = await readCounts(page);
  expect(after.draws).toBe(before.draws);
  expect(after.rafRequests).toBe(before.rafRequests);
};

test("asks nothing of the machine that it does not need", async ({ page }) => {
  await page.addInitScript(COUNT_SCRIPT);
  // how many animation frames are waiting at once: one for the turn and one for the picture it asks for
  await page.addInitScript(() => {
    const request = window.requestAnimationFrame.bind(window);
    const waiting = new Set<number>();
    const seen = window as Window & { mostWaiting?: number };
    window.requestAnimationFrame = (run) => {
      const id = request((time) => {
        waiting.delete(id);
        run(time);
      });
      waiting.add(id);
      seen.mostWaiting = Math.max(seen.mostWaiting ?? 0, waiting.size);
      return id;
    };
  });
  await page.goto("/ten-storey-building/");
  await expect(page.locator("#scene[data-still]")).toBeAttached(still);
  await atRest(page);

  // a second round of the same changes takes no more graphics memory than the first
  const round = ["cn-tower", "merdeka-118", "ten-storey-building"];
  for (const id of round) await choose(page, id);
  await atRest(page);
  const first = await readCounts(page);
  for (let again = 0; again < 2; again++) for (const id of round) await choose(page, id);
  await atRest(page);
  const later = await readCounts(page);
  expect(later.contexts).toBe(first.contexts);
  expect(gpuObjects(later)).toBeLessThanOrEqual(gpuObjects(first));

  // turning draws; scrolled out of sight it draws nothing
  await turning(page, true);
  const before = (await readCounts(page)).draws;
  await expect.poll(async () => (await readCounts(page)).draws, still).toBeGreaterThan(before);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(1500);
  const hidden = (await readCounts(page)).draws;
  await page.waitForTimeout(1500);
  expect((await readCounts(page)).draws).toBe(hidden);
  await turning(page, false);
  await page.evaluate(() => window.scrollTo(0, 0));
  await atRest(page);
  expect(await page.evaluate(() => (window as Window & { mostWaiting?: number }).mostWaiting)).toBeLessThanOrEqual(2);
  await drainGpu(page);
});

test("the night windows move only when asked", async ({ page }) => {
  await page.addInitScript(COUNT_SCRIPT);
  await page.goto("/ten-storey-building/");
  const scene = page.locator("#scene");
  const windows = page.locator("#windows");
  await expect(scene).toHaveAttribute("data-still", "", still);
  await expect(windows).toBeHidden();
  await page.locator('#times [data-value="night"]').click();
  await expect(windows.locator('[data-value="offices"]')).toHaveAttribute("aria-pressed", "true");
  // Read the middle of the facade just after drawing, before the buffer is cleared.
  await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>("#scene")!;
    const gl = canvas.getContext("webgl2")!;
    const request = window.requestAnimationFrame.bind(window);
    let previous: Uint8Array | undefined;
    window.requestAnimationFrame = (run) => request((time) => {
      run(time);
      if (canvas.dataset.changed || canvas.hasAttribute("data-still")) return;
      const width = Math.floor(canvas.width / 3), height = Math.floor(canvas.height / 2);
      const pixels = new Uint8Array(width * height * 4);
      gl.readPixels(width, Math.floor(height / 2), width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      if (previous?.length === pixels.length) {
        for (let i = 0; i < pixels.length; i += 4) {
          if (previous[i]! > previous[i + 2]! + 60 && pixels[i + 2]! > pixels[i]! + 60) {
            canvas.dataset.changed = "true";
            return;
          }
        }
      }
      previous = pixels;
    });
  });
  await windows.locator('[data-value="moving"]').click();
  await expect(scene).not.toHaveAttribute("data-still", "", still);
  const before = (await readCounts(page)).draws;
  await expect.poll(async () => (await readCounts(page)).draws, still).toBeGreaterThan(before);
  await expect(scene).toHaveAttribute("data-changed", "true", still);
  await windows.locator('[data-value="off"]').click();
  await expect(scene).toHaveAttribute("data-still", "", still);
  await atRest(page);
  await windows.locator('[data-value="offices"]').click();
  await expect(scene).toHaveAttribute("data-still", "", still);
  await atRest(page);
});

test.describe("on a large screen", () => {
  test.use({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 2 });
  test("keeps the canvas within its budget", async ({ page }) => {
    await page.goto("/ten-storey-building/");
    await expect(page.locator("#scene[data-still]")).toBeAttached(still);
    expect(withinPixelBudget(await canvasSize(page))).toBe(true);
    await drainGpu(page);
  });
});
