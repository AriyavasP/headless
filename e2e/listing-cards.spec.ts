import { test, expect } from "./fixtures";

const cards = (page: import("@playwright/test").Page) => page.locator("main a[href^='/product/']");

// Matches an accessible name that contains `text` exactly once.
const containsOnce = (text: string) => {
  const t = text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`^(?:(?!${t}).)*${t}(?:(?!${t}).)*$`, "s");
};

test("AC-001, AC-015: listing shows h1 and 12 cards in mock order", async ({ page }) => {
  const response = await page.goto("/products/");
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("สินค้าทั้งหมด");
  const links = cards(page);
  await expect(links).toHaveCount(12);
  for (let i = 0; i < 12; i++) {
    await expect(links.nth(i)).toHaveAttribute("href", `/product/sample-${String(i + 1).padStart(3, "0")}/`);
    const name = (await links.nth(i).locator("span.\\[overflow-wrap\\:anywhere\\]").innerText()).trim();
    await expect(links.nth(i)).toHaveAccessibleName(containsOnce(name));
  }
  const first = links.nth(0);
  expect(((await first.innerText()).match(/฿1,790\.00/g) ?? []).length).toBe(1);
  await expect(first.locator("del")).toHaveCount(0);
});

test("AC-016: position 2 shows sale price and struck-through regular price", async ({ page }) => {
  await page.goto("/products/");
  const second = cards(page).nth(1);
  const sale = second.getByText("฿990.00", { exact: true });
  await expect(sale).toHaveCSS("color", "rgb(192, 40, 30)");
  const del = second.locator("del");
  await expect(del).toHaveText("฿1,290.00");
  await expect(del).toHaveCSS("text-decoration-line", "line-through");
});

test("AC-027: product without images shows the placeholder at the same size", async ({ page }) => {
  await page.goto("/products/");
  const fourth = cards(page).nth(3);
  const img = fourth.locator("img");
  await expect(img).toHaveAttribute("src", /\/mock\/placeholder\.svg$/);
  const name = (await fourth.locator("span.\\[overflow-wrap\\:anywhere\\]").innerText()).trim();
  await expect(img).toHaveAttribute("alt", "");
  await expect(fourth).toHaveAccessibleName(containsOnce(name));
  const a = await img.boundingBox();
  const b = await cards(page).nth(0).locator("img").boundingBox();
  expect(a?.width).toBeCloseTo(b!.width, 0);
  expect(a?.height).toBeCloseTo(b!.height, 0);
});

test("UX-001: one link per card, named with product name and price", async ({ page }) => {
  await page.goto("/products/");
  const items = page.locator("main ul > li:has(a[href^='/product/'])");
  await expect(items).toHaveCount(12);
  for (const li of await items.all()) await expect(li.locator("a")).toHaveCount(1);
  await expect(page.getByRole("link", { name: /฿1,790\.00/ }).first()).toBeVisible();
  const name = (await cards(page).nth(0).locator("span.\\[overflow-wrap\\:anywhere\\]").innerText()).trim();
  await expect(page.getByRole("link", { name: new RegExp(`${name}.*฿1,790\\.00`) })).toHaveCount(1);
  await expect(cards(page).nth(0)).toHaveAccessibleName(containsOnce(name));
});

test("UX-007: hidden words precede the sale and regular prices", async ({ page }) => {
  await page.goto("/products/");
  const link = cards(page).nth(1);
  await expect(link).toHaveAccessibleName(/ราคาลดเหลือ\s*฿990\.00\s*ราคาปกติ\s*฿1,290\.00/);
});

test("AC-029: page 2 has lang th and the page title", async ({ page }) => {
  await page.goto("/products/?page=2");
  await expect(page.locator("html")).toHaveAttribute("lang", "th");
  await expect(page).toHaveTitle("สินค้าทั้งหมด (หน้า 2) | 1577shop");
});
