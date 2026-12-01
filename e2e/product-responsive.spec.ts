import { test, expect } from "./fixtures";
import type { Page } from "@playwright/test";

const scrollWidth = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth);

test.describe("360x800", () => {
  test.use({ viewport: { width: 360, height: 800 } });

  test("AC-024: sample-003 with a 120-character name stays inside 360 px", async ({ page }) => {
    await page.goto("/product/sample-003/");
    const h1 = page.getByRole("heading", { level: 1 });
    await expect(h1).toBeVisible();
    expect(await scrollWidth(page)).toBeLessThanOrEqual(360);
    const box = await h1.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(360);
    // The whole name wraps inside the box instead of running past its right edge.
    expect(await h1.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  });

  test("AC-025: sample-005 wide table and 1200 px image stay inside 360 px", async ({ page }) => {
    await page.goto("/product/sample-005/");
    await expect(page.getByRole("heading", { level: 2, name: "รายละเอียดสินค้า" })).toBeVisible();
    expect(await scrollWidth(page)).toBeLessThanOrEqual(360);
  });
});

test.describe("320x640", () => {
  test.use({ viewport: { width: 320, height: 640 } });

  for (const slug of ["sample-003", "sample-005"]) {
    test(`UX-015: ${slug} has no sideways overflow at 320 px and the breadcrumb is not clipped`, async ({ page }) => {
      await page.goto(`/product/${slug}/`);
      const crumb = page.getByRole("navigation", { name: "เส้นทางนำทาง" });
      await expect(crumb).toBeVisible();
      expect(await scrollWidth(page)).toBeLessThanOrEqual(320);
      const current = crumb.locator("[aria-current=page]");
      const box = await current.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(320);
      expect(await current.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    });
  }
});
