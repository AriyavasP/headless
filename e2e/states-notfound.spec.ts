import { test, expect } from "./fixtures";
import type { Page } from "@playwright/test";

async function expectNotFoundInShell(page: Page) {
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("ไม่พบหน้าที่ต้องการ");
  await expect(page.getByText("ลิงก์อาจไม่ถูกต้องหรือหน้านี้ถูกย้ายแล้ว")).toBeVisible();
  await expect(page.locator("main").getByRole("link", { name: "สินค้าทั้งหมด" })).toHaveAttribute("href", "/products/");
  await expect(page.locator("header")).toBeVisible();
  await expect(page.locator("footer")).toBeVisible();
  await expect(page.getByRole("button", { name: "ข้อความถัดไป", exact: true })).toBeVisible();
}

for (const value of ["4", "0", "-1", "abc", "1.5", "01", ""]) {
  test(`AC-020: /products/?page=${value} shows the 404 page`, async ({ page }) => {
    await page.goto(`/products/?page=${value}`);
    await expectNotFoundInShell(page);
  });
}

test("AC-020: repeated page parameter shows the 404 page", async ({ page }) => {
  await page.goto("/products/?page=1&page=2");
  await expectNotFoundInShell(page);
});

test("AC-020, AC-029: an invalid page parameter gives the 404 title on both routes", async ({ page }) => {
  for (const path of ["/products/?page=abc", "/product-category/skincare/?page=0"]) {
    await page.goto(path);
    await expect(page).toHaveTitle("ไม่พบหน้าที่ต้องการ | 1577shop");
  }
});

test("AC-020: a valid page still renders cards", async ({ page }) => {
  await page.goto("/products/?page=3");
  await expect(page.locator("main a[href^='/product/']").first()).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "ไม่พบหน้าที่ต้องการ" })).toHaveCount(0);
});

for (const path of [
  "/product-category/nope/",
  "/product/sample-001/",
  "/terms-and-conditions/",
  "/privacy/information",
  "/delivery/",
  "/nothing/",
]) {
  test(`AC-021: ${path} shows the 404 page with noindex`, async ({ page }) => {
    await page.goto(path);
    await expectNotFoundInShell(page);
    await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
    await expect(page.locator('meta[name="robots"]:not([content*="noindex"])')).toHaveCount(0);
  });
}
