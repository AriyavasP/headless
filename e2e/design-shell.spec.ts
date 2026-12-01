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

async function headerStyle(page: Page) {
  return page.locator("header").evaluate((el) => {
    const s = getComputedStyle(el);
    return {
      bg: s.backgroundColor,
      border: s.borderBottomWidth,
      shadow: s.boxShadow,
      height: el.getBoundingClientRect().height,
    };
  });
}

for (const [width, height] of [
  [360, 64],
  [1280, 70],
] as const) {
  test(`AC-008: header is flat, ${height} px high and not sticky at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/nothing/");
    await expect(page.locator(".swiper")).toHaveClass(/swiper-backface-hidden/);
    const style = await headerStyle(page);
    expect(style).toEqual({ bg: "rgba(0, 0, 0, 0)", border: "0px", shadow: "none", height });
    await page.evaluate(() => window.scrollTo(0, 300));
    const top = await page.locator("header").evaluate((el) => el.getBoundingClientRect().top);
    expect(top).toBeLessThan(0);
  });
}

test("AC-009: at 360 menu is left, logo centred, search and wishlist hidden, controls 44 px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/nothing/");
  await expect(page.locator(".swiper")).toHaveClass(/swiper-backface-hidden/);
  const header = page.locator("header");
  const menu = await header.getByRole("button", { name: "เมนู" }).boundingBox();
  const logo = await page.locator("#site-logo").boundingBox();
  expect(menu!.x + menu!.width).toBeLessThanOrEqual(logo!.x);
  expect(Math.abs(logo!.x + logo!.width / 2 - 180)).toBeLessThanOrEqual(2);
  for (const name of ["ค้นหา", "รายการโปรด"]) {
    const button = header.getByRole("button", { name, exact: true });
    await expect(button).toHaveCount(0);
    await expect(header.locator(`button[aria-label="${name}"]`)).toHaveCSS("display", "none");
  }
  const account = await header.getByRole("button", { name: "บัญชีของฉัน", exact: true }).boundingBox();
  const cart = await header.getByRole("button", { name: "ตะกร้าสินค้า", exact: true }).boundingBox();
  expect(account!.x).toBeGreaterThan(logo!.x + logo!.width);
  expect(cart!.x).toBeGreaterThan(account!.x);
  for (const box of [menu, account, cart]) {
    expect(box!.width).toBeGreaterThanOrEqual(44);
    expect(box!.height).toBeGreaterThanOrEqual(44);
  }
});

test("AC-010: at 1280 order, nav link type, hover underline, icon sizes and badges", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/nothing/");
  await expect(page.locator(".swiper")).toHaveClass(/swiper-backface-hidden/);
  const header = page.locator("header");
  const nav = header.locator("nav a");
  const all = await nav.all();
  expect(all).toHaveLength(5);
  const logo = await page.locator("#site-logo").boundingBox();
  const navBoxes = await Promise.all(all.map((a) => a.boundingBox()));
  let prev = logo!.x + logo!.width;
  for (const box of navBoxes) {
    expect(box!.x).toBeGreaterThanOrEqual(prev);
    prev = box!.x + box!.width;
  }
  for (const name of ["ค้นหา", "บัญชีของฉัน", "รายการโปรด", "ตะกร้าสินค้า"]) {
    const box = await header.getByRole("button", { name, exact: true }).boundingBox();
    expect(box!.x, name).toBeGreaterThanOrEqual(prev);
    prev = box!.x + box!.width;
    expect(box!.width, name).toBeGreaterThanOrEqual(40);
    expect(box!.height, name).toBeGreaterThanOrEqual(40);
  }
  const target = header.getByRole("link", { name: "สินค้าทั้งหมด", exact: true });
  await target.hover();
  const style = await target.evaluate((el) => {
    const s = getComputedStyle(el);
    return { size: s.fontSize, weight: s.fontWeight, family: s.fontFamily, color: s.color, line: s.textDecorationLine };
  });
  expect(style.size).toBe("15px");
  expect(style.weight).toBe("600");
  expect(style.family).toMatch(/Noto/);
  expect(style.color).toBe("rgb(0, 30, 69)");
  expect(style.line).toBe("underline");
  for (const name of ["รายการโปรด", "ตะกร้าสินค้า"]) {
    const badge = header.getByRole("button", { name, exact: true }).locator("span");
    const box = await badge.boundingBox();
    expect([box!.width, box!.height]).toEqual([18, 18]);
    const b = await badge.evaluate((el) => {
      const s = getComputedStyle(el);
      return { bg: s.backgroundColor, color: s.color, size: s.fontSize, text: el.textContent };
    });
    expect(b).toEqual({ bg: "rgb(116, 206, 226)", color: "rgb(0, 22, 51)", size: "10px", text: "0" });
  }
});
