import { test, expect } from "./fixtures";

const cards = (page: import("@playwright/test").Page) => page.locator("main a[href^='/product/']");
const pager = (page: import("@playwright/test").Page) => page.getByRole("navigation", { name: "เลือกหน้า" });

test("AC-019: product-health shows เพื่อสุขภาพ with cards 16-20 and no pagination", async ({ page }) => {
  await page.goto("/product-category/product-health/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("เพื่อสุขภาพ");
  const links = cards(page);
  await expect(links).toHaveCount(5);
  for (let i = 0; i < 5; i++) {
    await expect(links.nth(i)).toHaveAttribute("href", `/product/sample-${String(i + 16).padStart(3, "0")}/`);
  }
  await expect(pager(page)).toHaveCount(0);
});

test("skincare shows 12 cards and a 2-page nav", async ({ page }) => {
  await page.goto("/product-category/skincare/");
  await expect(cards(page)).toHaveCount(12);
  const nav = pager(page);
  await expect(nav.getByRole("link", { name: "หน้า 1", exact: true })).toBeVisible();
  await expect(nav.getByRole("link", { name: "หน้า 2", exact: true })).toBeVisible();
  await expect(nav.getByRole("link", { name: "หน้า 3", exact: true })).toHaveCount(0);
});

test("UX-002: one click from /products/ to skincare via the header menu at 1280 px", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/products/");
  await page.getByRole("banner").getByRole("link", { name: "บำรุงผิว" }).click();
  await expect(page).toHaveURL(/\/product-category\/skincare\/$/);
});

test("UX-009: on healthy only the อาหารเสริม menu link is current", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/product-category/healthy/");
  const header = page.getByRole("banner");
  await expect(header.locator("a[aria-current='page']")).toHaveCount(1);
  await expect(header.getByRole("link", { name: "ผลิตภัณฑ์อาหารเสริม" })).toHaveAttribute("aria-current", "page");
});
