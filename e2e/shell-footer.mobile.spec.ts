import { test, expect } from "./fixtures";

test("AC-013: phone and email links are at least 44 px tall", async ({ page }) => {
  await page.goto("/nothing/");
  for (const selector of ['footer a[href^="tel:"]', 'footer a[href^="mailto:"]']) {
    expect((await page.locator(selector).boundingBox())?.height).toBeGreaterThanOrEqual(44);
  }
});
