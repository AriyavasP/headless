import { test, expect } from "./fixtures";

const links = [
  ["หน้าแรก", "/"],
  ["สินค้าทั้งหมด", "/products/"],
  ["ผลิตภัณฑ์บำรุงผิว", "/product-category/skincare/"],
  ["ผลิตภัณฑ์เพื่อสุขภาพ", "/product-category/product-health/"],
  ["ผลิตภัณฑ์อาหารเสริม", "/product-category/healthy/"],
  ["บทความ / รีวิวผลิตภัณฑ์", "https://www.1577shop.co.th/blogs"],
];
// the cart is a real link (see cart.spec.ts); these are still inert
const icons = ["ค้นหา", "รายการโปรด"];

test.beforeEach(async ({ page }) => {
  await page.goto("/nothing/");
});

test("AC-008: logo, menu order and targets, icons, badges", async ({ page }) => {
  await expect(page.locator("#site-logo")).toHaveAttribute("href", "/");
  const nav = page.locator("header nav a");
  await expect(nav).toHaveCount(6);
  for (const [i, [label, href]] of links.entries()) {
    await expect(nav.nth(i)).toHaveText(label);
    await expect(nav.nth(i)).toHaveAttribute("href", href);
  }
  for (const name of icons) {
    await expect(page.getByRole("button", { name, exact: true })).toBeVisible();
  }
  // The account icon is a live link now: it goes to the login page while signed out.
  await expect(page.getByRole("banner").getByRole("link", { name: "เข้าสู่ระบบ", exact: true })).toHaveAttribute("href", "/login/");
  await expect(page.getByRole("button", { name: "รายการโปรด", exact: true })).toContainText("0");
  const cart = page.getByRole("link", { name: "ตะกร้าสินค้า 0 ชิ้น", exact: true });
  await expect(cart).toHaveAttribute("href", "/cart/");
  await expect(cart).toContainText("0");
});

test("AC-012 and UX-010: icons are inert, focusable, default cursor", async ({ page }) => {
  const url = page.url();
  // Swiper adds its own classes once it has measured the bar; let it finish before the snapshot.
  await expect(page.locator(".swiper")).toHaveClass(/swiper-backface-hidden/);
  const html = await page.locator("body").innerHTML();
  for (const name of icons) {
    const button = page.getByRole("button", { name, exact: true });
    await expect(button).toHaveAttribute("aria-disabled", "true");
    await expect(button).toHaveCSS("cursor", "default");
    // force: Playwright treats aria-disabled as not enabled and would wait forever
    await button.click({ force: true });
    await button.focus();
    await expect(button).toBeFocused();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Space");
    await expect(button).toBeFocused();
  }
  expect(page.url()).toBe(url);
  expect(await page.locator("body").innerHTML()).toBe(html);
});

test("UX-013: skip link is the first tab stop and moves focus into main", async ({ page }) => {
  await page.keyboard.press("Tab");
  const skip = page.locator('a[href="#main"]');
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
  const width = await skip.evaluate((el) => parseFloat(getComputedStyle(el).outlineWidth));
  expect(width).toBeGreaterThanOrEqual(2);
  await page.keyboard.press("Enter");
  await expect(page.locator("#main")).toBeFocused();
});
