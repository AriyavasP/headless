import { test, expect } from "./fixtures";
import type { Page } from "@playwright/test";

const names = ["ข้อความก่อนหน้า", "ข้อความถัดไป", "ปิดประกาศ"];

async function measureBar(page: Page) {
  const close = page.getByRole("button", { name: "ปิดประกาศ", exact: true });
  await expect(close).toBeVisible();
  await expect(page.locator(".swiper")).toHaveClass(/swiper-backface-hidden/);
  const bar = close.locator("xpath=..");
  const slide = page.locator(".swiper-slide-active");
  const style = await bar.evaluate((el) => {
    const s = getComputedStyle(el);
    return { height: el.getBoundingClientRect().height, bg: s.backgroundColor, color: s.color, size: s.fontSize };
  });
  const slideStyle = await slide.evaluate((el) => {
    const s = getComputedStyle(el);
    return { color: s.color, size: s.fontSize, align: s.textAlign };
  });
  return { style, slideStyle };
}

async function expectHitAreas(page: Page, min: number) {
  for (const name of names) {
    const button = page.getByRole("button", { name, exact: true });
    const box = await button.boundingBox();
    expect(box?.width, name).toBeGreaterThanOrEqual(min);
    expect(box?.height, name).toBeGreaterThanOrEqual(min);
    await button.focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab");
    await expect(button).toBeFocused();
    const outline = await button.evaluate((el) => getComputedStyle(el).outlineColor);
    expect(outline, name).toBe("rgb(255, 255, 255)");
  }
}

test("AC-007: bar is 42 px high, navy, white 13 px centred text, 24 px hit areas at 1280", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/nothing/");
  const { style, slideStyle } = await measureBar(page);
  expect(style.height).toBe(42);
  expect(style.bg).toBe("rgb(0, 30, 69)");
  expect(style.color).toBe("rgb(255, 255, 255)");
  expect(style.size).toBe("13px");
  expect(slideStyle).toEqual({ color: "rgb(255, 255, 255)", size: "13px", align: "center" });
  await expectHitAreas(page, 24);
});

test("AC-007: bar is 44 px high with 44 px hit areas at 360", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/nothing/");
  const { style, slideStyle } = await measureBar(page);
  expect(style.height).toBe(44);
  expect(style.bg).toBe("rgb(0, 30, 69)");
  expect(style.size).toBe("13px");
  expect(slideStyle.align).toBe("center");
  await expectHitAreas(page, 44);
});
