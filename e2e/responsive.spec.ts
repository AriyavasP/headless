import { test, expect } from "./fixtures";

const NAME = "span.\\[overflow-wrap\\:anywhere\\]";

test("UX-004: the whole first row of images is visible at 1366x768", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/products/");
  const images = page.locator("main a[href^='/product/'] img");
  for (let i = 0; i < 4; i++) {
    const box = await images.nth(i).boundingBox();
    expect(box!.y + box!.height).toBeLessThanOrEqual(768);
  }
});

for (const [width, columns] of [
  [360, 2],
  [768, 3],
  [1024, 4],
] as const) {
  test(`UX-005: ${columns} columns with equal-height cards at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/products/");
    const cards = page.locator("main a[href^='/product/']");
    await expect(cards).toHaveCount(12);
    const rows = await cards.evaluateAll((els, nameSel) => {
      return els.map((el) => {
        const box = el.getBoundingClientRect();
        const price = el.querySelector(`${nameSel} + span`)!.getBoundingClientRect();
        return { top: Math.round(box.top + window.scrollY), height: box.height, priceBottom: price.bottom - box.top };
      });
    }, NAME);
    const tops = [...new Set(rows.map((r) => r.top))];
    expect(rows.filter((r) => r.top === tops[0]).length).toBe(columns);
    for (const top of tops) {
      const row = rows.filter((r) => r.top === top);
      expect(row.length).toBe(columns);
      for (const r of row) {
        expect(r.height).toBeCloseTo(row[0].height, 0);
        expect(r.priceBottom).toBeCloseTo(row[0].priceBottom, 0);
      }
    }
  });
}
