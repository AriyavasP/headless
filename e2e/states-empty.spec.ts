import { test, expect } from "./fixtures";

test("AC-022: empty category shows the empty state", async ({ page }) => {
  await page.goto("/product-category/coming-soon/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("เร็วๆ นี้");
  await expect(page.getByText("หมวดหมู่นี้ยังไม่มีสินค้า")).toBeVisible();
  await expect(page.locator("main").getByRole("link", { name: "สินค้าทั้งหมด" })).toHaveAttribute("href", "/products/");
  await expect(page.locator("main a[href^='/product/']")).toHaveCount(0);
  await expect(page.locator("main nav")).toHaveCount(0);
});
