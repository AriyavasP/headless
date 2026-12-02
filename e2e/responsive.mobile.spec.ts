import { test, expect } from "./fixtures";

const NAME = "span.\\[overflow-wrap\\:anywhere\\]";

test("AC-028, UX-006: no horizontal scroll at 360 and the 120-character name is clamped to 2 lines and its link name is whole", async ({ page }) => {
  await page.goto("/products/");
  await expect(page.getByRole("button", { name: "เมนู", exact: true })).toHaveAttribute("aria-expanded", "false");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);

  const card = page.locator("main a[href^='/product/']").nth(2);
  const name = card.locator(NAME);
  expect((await name.innerText()).trim().length).toBe(120);
  const fit = await name.evaluate((el) => ({
    clamp: getComputedStyle(el).webkitLineClamp,
    lines: Math.round(el.clientHeight / parseFloat(getComputedStyle(el).lineHeight)),
  }));
  expect(fit.clamp).toBe("2");
  expect(fit.lines).toBeLessThanOrEqual(2);
  await expect(card).toHaveAccessibleName(new RegExp((await name.textContent())!.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));

  const cardBox = (await card.boundingBox())!;
  const nameBox = (await name.boundingBox())!;
  expect(nameBox.x).toBeGreaterThanOrEqual(cardBox.x);
  expect(nameBox.x + nameBox.width).toBeLessThanOrEqual(cardBox.x + cardBox.width);
  expect(nameBox.y + nameBox.height).toBeLessThanOrEqual(cardBox.y + cardBox.height);
});

test("UX-004: h1 and the first card image start inside 800 px at 360x800", async ({ page }) => {
  await page.goto("/products/");
  const h1 = (await page.getByRole("heading", { level: 1 }).boundingBox())!;
  const img = (await page.locator("main a[href^='/product/'] img").first().boundingBox())!;
  expect(h1.y + h1.height).toBeLessThanOrEqual(800);
  expect(img.y).toBeLessThan(800);
});

test.describe("reduced motion at 320x640", () => {
  test.use({ viewport: { width: 320, height: 640 }, reducedMotion: "reduce" });

  test("UX-015: no overflow, skeleton and menu do not animate", async ({ page }) => {
    await page.goto("/products/");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

    await page.getByRole("button", { name: "เมนู", exact: true }).tap();
    const menu = page.locator("#mobile-menu");
    await expect(menu).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    const menuMotion = await menu.evaluate((el) => {
      const s = getComputedStyle(el);
      return { animation: s.animationName, transition: s.transitionDuration };
    });
    expect(menuMotion.animation).toBe("none");
    expect(menuMotion.transition.split(",").every((d) => parseFloat(d) === 0)).toBe(true);

    await page.goto("/product-category/mock-slow/", { waitUntil: "commit" });
    const card = page.getByTestId("skeleton-card").first();
    await expect(card).toBeVisible();
    expect(await card.evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
    await expect(page.locator("main a[href^='/product/']")).toHaveCount(3, { timeout: 10000 });
  });
});
