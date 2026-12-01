import { test, expect } from "./fixtures";

const cards = (page: import("@playwright/test").Page) => page.locator("main a[href^='/product/']");
const pager = (page: import("@playwright/test").Page) => page.getByRole("navigation", { name: "เลือกหน้า" });

test("AC-017: page 1 lists pages 1-3, marks 1 current, has ถัดไป and no ก่อนหน้า", async ({ page }) => {
  await page.goto("/products/");
  const nav = pager(page);
  for (const n of [1, 2, 3]) await expect(nav.getByRole("link", { name: `หน้า ${n}`, exact: true })).toBeVisible();
  await expect(nav.getByRole("link", { name: "หน้า 1", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(nav.getByRole("link", { name: "ถัดไป" })).toHaveAttribute("href", "/products/?page=2");
  await expect(nav.getByRole("link", { name: "ก่อนหน้า" })).toHaveCount(0);
});

test("AC-018: ถัดไป opens page 2 with cards 13-24 and ก่อนหน้า back to /products/", async ({ page }) => {
  await page.goto("/products/");
  await pager(page).getByRole("link", { name: "ถัดไป" }).click();
  await expect(page).toHaveURL(/\/products\/\?page=2$/);
  const links = cards(page);
  await expect(links).toHaveCount(12);
  for (let i = 0; i < 12; i++) {
    await expect(links.nth(i)).toHaveAttribute("href", `/product/sample-${String(i + 13).padStart(3, "0")}/`);
  }
  const nav = pager(page);
  await expect(nav.getByRole("link", { name: "หน้า 2", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(nav.getByRole("link", { name: "ก่อนหน้า" })).toHaveAttribute("href", "/products/");
});

test("AC-017: page 3 is one click from page 1, shows 6 cards and has no ถัดไป", async ({ page }) => {
  await page.goto("/products/");
  await pager(page).getByRole("link", { name: "หน้า 3", exact: true }).click();
  await expect(page).toHaveURL(/\/products\/\?page=3$/);
  await expect(cards(page)).toHaveCount(6);
  await expect(pager(page).getByRole("link", { name: "ถัดไป" })).toHaveCount(0);
});

test("UX-003: after ถัดไป the page is scrolled to the top and the h1 is in view", async ({ page }) => {
  await page.goto("/products/");
  const next = pager(page).getByRole("link", { name: "ถัดไป" });
  await next.scrollIntoViewIfNeeded();
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await next.click();
  await expect(page).toHaveURL(/\/products\/\?page=2$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});
