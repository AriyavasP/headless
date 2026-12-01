import { test, expect } from "./fixtures";
import type { Page } from "@playwright/test";

const RASTER = /^image\/(jpeg|webp|png)/;
const PAGES = ["/products/", "/products/?page=2", "/products/?page=3"];

// Every product image src on the three listing pages (card images), in listing order.
async function cardSources(page: Page): Promise<string[]> {
  const sources: string[] = [];
  for (const path of PAGES) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    sources.push(...(await page.locator("main a[href^='/product/'] img").evaluateAll((els) => els.map((e) => e.getAttribute("src") ?? ""))));
  }
  return sources;
}

async function naturalSize(page: Page, src: string) {
  return page.evaluate(
    (url) =>
      new Promise<{ w: number; h: number }>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
        img.onerror = () => reject(new Error(`cannot load ${url}`));
        img.src = url;
      }),
    src,
  );
}

test("AC-022: every mock photo is a real raster from the app's host, 600-1200 px, at most 200 KB", async ({ page }) => {
  const sources = await cardSources(page);
  expect(sources).toHaveLength(30);
  const photos = sources.filter((s) => !s.endsWith("placeholder.svg"));
  expect(photos).toHaveLength(29);
  expect(sources.filter((s) => s.endsWith("placeholder.svg"))).toHaveLength(1);

  await page.goto("/product/sample-005/");
  const gallery = page.getByRole("region", { name: "แกลเลอรีภาพสินค้า" });
  await expect(gallery.getByTestId("gallery-box").locator(".swiper-initialized")).toBeAttached();
  const gallerySources = await gallery.getByTestId("gallery-box").locator("img").evaluateAll((els) => els.map((e) => e.getAttribute("src") ?? ""));
  expect(new Set(gallerySources).size).toBe(4);

  for (const src of new Set([...photos, ...gallerySources])) {
    const response = await page.request.get(src);
    expect(response.status(), src).toBe(200);
    expect(response.headers()["content-type"], src).toMatch(RASTER);
    expect((await response.body()).length, src).toBeLessThanOrEqual(200 * 1024);
    const { w, h } = await naturalSize(page, src);
    expect(Math.max(w, h), src).toBeGreaterThanOrEqual(600);
    expect(Math.max(w, h), src).toBeLessThanOrEqual(1200);
  }
});

test("AC-022: position 4 still shows placeholder.svg", async ({ page }) => {
  await page.goto("/product/sample-004/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("region", { name: "แกลเลอรีภาพสินค้า" }).locator("img")).toHaveAttribute("src", "/mock/placeholder.svg");
});

test("UX-005: at least 85 % of every card photo stays visible under a cover crop, else the card uses contain", async ({ page }) => {
  const first = await cardSources(page);
  for (const src of first.filter((s) => !s.endsWith("placeholder.svg"))) {
    const { w, h } = await naturalSize(page, src);
    // The card image box is square, so cover keeps min/max of the natural sides.
    expect(Math.min(w, h) / Math.max(w, h), src).toBeGreaterThanOrEqual(0.85);
  }
});
