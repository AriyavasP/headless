import { test, expect } from "./fixtures";

const texts = ["ยินดีต้อนรับสู่ 1577shop", "ผลิตภัณฑ์เพื่อสุขภาพและความงาม", "รองรับการชำระเงินปลายทาง"];

test.beforeEach(async ({ page }) => {
  await page.goto("/nothing/");
});

const next = (page: import("@playwright/test").Page) => page.getByRole("button", { name: "ข้อความถัดไป", exact: true });
const prev = (page: import("@playwright/test").Page) => page.getByRole("button", { name: "ข้อความก่อนหน้า", exact: true });
const close = (page: import("@playwright/test").Page) => page.getByRole("button", { name: "ปิดประกาศ", exact: true });
const active = (page: import("@playwright/test").Page) => page.locator(".swiper-slide-active");
const hidden = (page: import("@playwright/test").Page, text: string) =>
  page.locator('.swiper-slide[aria-hidden="false"]', { hasText: text });

test("AC-006: next shows slide 2 and hides slide 1", async ({ page }) => {
  await expect(active(page)).toHaveText(texts[0]);
  await expect(hidden(page, texts[0]).first()).toBeAttached();
  await next(page).click();
  await expect(active(page)).toHaveText(texts[1]);
  await expect(hidden(page, texts[1]).first()).toBeAttached();
  await expect(hidden(page, texts[0])).toHaveCount(0);
});

test("loop: next from slide 3 shows slide 1, previous from slide 1 shows slide 3", async ({ page }) => {
  await next(page).click();
  await expect(active(page)).toHaveText(texts[1]);
  await next(page).click();
  await expect(active(page)).toHaveText(texts[2]);
  await next(page).click();
  await expect(active(page)).toHaveText(texts[0]);
  await prev(page).click();
  await expect(active(page)).toHaveText(texts[2]);
});

test("AC-007: close removes the bar, reload restores it, nothing stored", async ({ page }) => {
  await close(page).click();
  await expect(close(page)).toHaveCount(0);
  await expect(page.getByText(texts[0])).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
  expect(await page.evaluate(() => document.cookie)).toBe("");
  await page.reload();
  await expect(close(page)).toBeVisible();
});

test("UX-011: closing by keyboard moves focus to the logo", async ({ page }) => {
  await close(page).focus();
  await page.keyboard.press("Enter");
  await expect(close(page)).toHaveCount(0);
  await expect(page.locator("#site-logo")).toBeFocused();
});
