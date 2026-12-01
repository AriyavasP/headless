import { test, expect } from "./fixtures";

test("AC-023: slow category shows a skeleton, then cards replace it", async ({ page }) => {
  await page.goto("/product-category/mock-slow/", { waitUntil: "commit" });
  const busy = page.locator('[aria-busy="true"]');
  await expect(busy).toBeVisible();
  await expect(page.getByTestId("skeleton-card")).toHaveCount(12);
  await expect(page.getByRole("banner")).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("กำลังโหลดสินค้า");

  await expect(page.locator("main a[href^='/product/']")).toHaveCount(3, { timeout: 10000 });
  await expect(page.getByTestId("skeleton-card")).toHaveCount(0);
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
});
