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
