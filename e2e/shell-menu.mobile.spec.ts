import { test, expect } from "./fixtures";

const labels = ["หน้าแรก", "สินค้าทั้งหมด", "ผลิตภัณฑ์บำรุงผิว", "ผลิตภัณฑ์เพื่อสุขภาพ", "ผลิตภัณฑ์อาหารเสริม", "บทความ / รีวิวผลิตภัณฑ์"];

test.beforeEach(async ({ page }) => {
  await page.goto("/products/");
});

function hamburger(page: import("@playwright/test").Page) {
  return page.getByRole("button", { name: "เมนู", exact: true });
}
function links(page: import("@playwright/test").Page) {
  return page.locator("#mobile-menu a");
}

test("AC-009: links are hidden until the hamburger is activated", async ({ page }) => {
  await expect(links(page)).toHaveCount(0);
  await expect(page.getByRole("link", { name: "ผลิตภัณฑ์บำรุงผิว", exact: true })).toBeHidden();
  await hamburger(page).tap();
  await expect(hamburger(page)).toHaveAttribute("aria-expanded", "true");
  await expect(links(page)).toHaveText(labels);
  for (const link of await links(page).all()) await expect(link).toBeVisible();
});

test("AC-010: ปิดเมนู closes the menu and focuses the hamburger", async ({ page }) => {
  await hamburger(page).tap();
  await page.getByRole("button", { name: "ปิดเมนู", exact: true }).tap();
  await expect(links(page)).toHaveCount(0);
  await expect(hamburger(page)).toHaveAttribute("aria-expanded", "false");
  await expect(hamburger(page)).toBeFocused();
});

test("UX-008: Esc closes, rows are >= 48 px, body does not scroll while open", async ({ page }) => {
  await hamburger(page).tap();
  await expect(page.getByRole("button", { name: "ปิดเมนู", exact: true })).toBeFocused();
  for (const link of await links(page).all()) {
    expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(48);
  }
  expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).toBe("hidden");
  await page.keyboard.press("Escape");
  await expect(links(page)).toHaveCount(0);
  await expect(hamburger(page)).toHaveAttribute("aria-expanded", "false");
  await expect(hamburger(page)).toBeFocused();
  expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).not.toBe("hidden");
});

test("AC-011 and UX-002: บำรุงผิว is reached in 2 taps and the menu closes", async ({ page }) => {
  let taps = 0;
  await hamburger(page).tap();
  taps++;
  await links(page).filter({ hasText: "บำรุงผิว" }).tap();
  taps++;
  await expect(page).toHaveURL(/\/product-category\/skincare\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("บำรุงผิว");
  await expect(links(page)).toHaveCount(0);
  await expect(hamburger(page)).toHaveAttribute("aria-expanded", "false");
  expect(taps).toBe(2);
});

test("UX-009: only the current route link is marked and underlined", async ({ page }) => {
  await hamburger(page).tap();
  const current = page.locator('#mobile-menu a[aria-current="page"]');
  await expect(current).toHaveCount(1);
  await expect(current).toHaveText("สินค้าทั้งหมด");
  expect(await current.evaluate((el) => getComputedStyle(el).textDecorationLine)).toContain("underline");
});

test.describe("UX-015: reduced motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("the panel animates nothing", async ({ page }) => {
    await hamburger(page).tap();
    const style = await page.locator("#mobile-menu").evaluate((el) => {
      const s = getComputedStyle(el);
      return { animation: s.animationName, transition: s.transitionDuration };
    });
    expect(style.animation).toBe("none");
    expect(style.transition).toBe("0s");
  });
});

test("UX-008: crossing 1024 px closes the open menu and unlocks scrolling", async ({ page }) => {
  await hamburger(page).tap();
  await expect(hamburger(page)).toHaveAttribute("aria-expanded", "true");
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.locator('button[aria-controls="mobile-menu"]')).not.toHaveAttribute("aria-expanded", "true");
  expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).not.toBe("hidden");
});
