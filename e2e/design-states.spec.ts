import { test, expect } from "./fixtures";
import type { Locator, Page } from "@playwright/test";

async function expectStateStyle(page: Page, action: Locator) {
  const heading = page.getByRole("heading", { level: 1 });
  await expect(heading).toBeVisible();
  const h = await heading.evaluate((el) => {
    const s = getComputedStyle(el);
    return { size: s.fontSize, weight: s.fontWeight, color: s.color, align: s.textAlign };
  });
  expect(h).toEqual({ size: "26px", weight: "600", color: "rgb(0, 30, 69)", align: "center" });

  const message = await heading.locator("xpath=following-sibling::p[1]").evaluate((el) => getComputedStyle(el).textAlign);
  expect(message).toBe("center");

  await expect(action).toHaveCount(1);
  const a = await action.evaluate((el) => {
    const s = getComputedStyle(el);
    return { bg: s.backgroundColor, color: s.color, size: s.fontSize, weight: s.fontWeight, radius: parseFloat(s.borderTopLeftRadius), height: el.getBoundingClientRect().height };
  });
  expect(a.bg).toBe("rgb(0, 30, 69)");
  expect(a.color).toBe("rgb(255, 255, 255)");
  expect(a.size).toBe("15px");
  expect(a.weight).toBe("600");
  expect(a.radius).toBeGreaterThanOrEqual(25);
  expect(a.height).toBeGreaterThanOrEqual(50);
}

test("AC-025: empty category state style", async ({ page }) => {
  await page.goto("/product-category/coming-soon/");
  await expectStateStyle(page, page.locator("main").getByRole("link", { name: "สินค้าทั้งหมด" }));
});

test("AC-026: error state style", async ({ page }) => {
  await page.goto("/product-category/mock-error/");
  await expectStateStyle(page, page.locator("main").getByRole("button", { name: "ลองอีกครั้ง", exact: true }));
});

for (const path of ["/nothing/", "/product/nope/", "/products/?page=9"]) {
  test(`AC-027: ${path} 404 style, noindex and link stay`, async ({ page }) => {
    await page.goto(path);
    await expectStateStyle(page, page.locator("main").getByRole("link", { name: "สินค้าทั้งหมด" }));
    await expect(page.locator("main").getByRole("link", { name: "สินค้าทั้งหมด" })).toHaveAttribute("href", "/products/");
    await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
  });
}

for (const width of [360, 1280]) {
  test(`AC-024: loading skeleton at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/product-category/mock-slow/", { waitUntil: "commit" });

    const grid = page.locator('ul[aria-busy="true"]');
    await expect(grid).toBeVisible();
    const blocks = page.getByTestId("skeleton-card").locator("> div:first-child");
    await expect(blocks).toHaveCount(12);
    await expect(blocks.first()).toHaveCSS("background-color", "rgb(230, 232, 235)");
    const looks = await blocks.evaluateAll((els) =>
      els.map((el) => {
        const s = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return { bg: s.backgroundColor, radius: s.borderTopLeftRadius, square: Math.abs(r.width - r.height) <= 1 };
      }),
    );
    for (const look of looks) expect(look).toEqual({ bg: "rgb(230, 232, 235)", radius: "0px", square: true });

    await expect(grid).toHaveCSS("row-gap", "30px");
    await expect(grid).toHaveCSS("column-gap", "0px");
    const xs = await page.getByTestId("skeleton-card").evaluateAll((els) => [...new Set(els.map((el) => Math.round(el.getBoundingClientRect().x)))]);
    expect(xs.length).toBe(width === 360 ? 2 : 4);

    const bar = page.locator('div[aria-hidden="true"].animate-pulse').first();
    expect((await bar.boundingBox())?.height).toBe(26);
    await expect(grid.locator("li").first()).toHaveCSS("animation-name", "none");

    const barTop = (await bar.boundingBox())!.y;
    const heading = page.getByRole("heading", { level: 1 });
    await expect(heading).toBeVisible({ timeout: 10000 });
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
    const h1Top = (await heading.boundingBox())!.y;
    expect(Math.abs(h1Top - barTop)).toBeLessThanOrEqual(2);
  });
}
