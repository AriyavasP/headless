import { test, expect } from "./fixtures";
import type { Locator, Page } from "@playwright/test";

const h1 = (page: Page) => page.getByRole("heading", { level: 1 });
const priceRow = (page: Page) => h1(page).locator("xpath=following-sibling::div[1]");
const breadcrumb = (page: Page) => page.getByRole("navigation", { name: "เส้นทางนำทาง" });
const details = (page: Page) => page.locator("main dl");
const detailValue = (page: Page, label: string) =>
  details(page).locator("dt", { hasText: label }).locator("xpath=following-sibling::dd[1]");
const descriptionSection = (page: Page) =>
  page.locator("main section", { has: page.getByRole("heading", { level: 2, name: "รายละเอียดสินค้า" }) });
const tableContainer = (page: Page) => page.getByRole("group", { name: "ตารางในรายละเอียดสินค้า" });

async function box(locator: Locator) {
  const b = await locator.boundingBox();
  expect(b, "element has a box").not.toBeNull();
  return b!;
}

test("AC-001: sale product shows h1, red sale price, struck regular price and title", async ({ page }) => {
  await page.goto("/product/sample-002/");
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(h1(page)).toHaveText("สินค้าตัวอย่าง 2");
  await expect(page.locator("header")).toBeVisible();
  await expect(page.locator("footer")).toBeVisible();
  const sale = priceRow(page).getByText("฿990.00", { exact: true });
  await expect(sale).toHaveCSS("color", "rgb(198, 16, 16)");
  const del = priceRow(page).locator("del");
  await expect(del).toHaveText("฿1,290.00");
  await expect(del).toHaveCSS("text-decoration-line", "line-through");
  await expect(page).toHaveTitle("สินค้าตัวอย่าง 2 | 1577shop");
});

test("AC-002: regular-price product shows its price once and nothing struck through", async ({ page }) => {
  await page.goto("/product/sample-001/");
  await expect(priceRow(page)).toHaveText("฿1,790.00");
  expect(((await page.locator("main").innerText()).match(/฿1,790\.00/g) ?? []).length).toBe(1);
  await expect(page.locator("main del")).toHaveCount(0);
});

test("AC-003: breadcrumb lists home, first category and the current product", async ({ page }) => {
  await page.goto("/product/sample-001/");
  const items = breadcrumb(page).getByRole("listitem");
  await expect(items).toHaveCount(3);
  await expect(items.nth(0).getByRole("link")).toHaveText("หน้าแรก");
  await expect(items.nth(0).getByRole("link")).toHaveAttribute("href", "/");
  await expect(items.nth(1).getByRole("link")).toHaveText("บำรุงผิว");
  await expect(items.nth(1).getByRole("link")).toHaveAttribute("href", "/product-category/skincare/");
  await expect(items.nth(2)).toHaveText("สินค้าตัวอย่าง 1");
  await expect(items.nth(2).locator("a")).toHaveCount(0);
  await expect(items.nth(2).locator('[aria-current="page"]')).toHaveText("สินค้าตัวอย่าง 1");
});

test("AC-004: details list SKU, category link and brand as plain text", async ({ page }) => {
  await page.goto("/product/sample-001/");
  await expect(detailValue(page, "รหัสสินค้า")).toHaveText("MOCK-001");
  const category = detailValue(page, "หมวดหมู่").getByRole("link");
  await expect(category).toHaveText("บำรุงผิว");
  await expect(category).toHaveAttribute("href", "/product-category/skincare/");
  await expect(detailValue(page, "แบรนด์")).toHaveText("แบรนด์ตัวอย่าง");
  await expect(detailValue(page, "แบรนด์").locator("a")).toHaveCount(0);
});

test("AC-006, UX-010: out-of-stock label is a bordered pill in the price row, after the price", async ({ page }) => {
  await page.goto("/product/sample-006/");
  const row = priceRow(page);
  const label = row.getByText("สินค้าหมด", { exact: true });
  await expect(label).toBeVisible();
  await expect(row.getByText("฿1,090.00", { exact: true })).toBeVisible();
  await expect(row.locator("del")).toHaveText("฿1,190.00");
  await expect(label).toHaveCSS("border-top-width", "1px");
  await expect(label).toHaveCSS("border-top-style", "solid");
  expect(await row.innerText()).toMatch(/฿1,090\.00[\s\S]*฿1,190\.00[\s\S]*สินค้าหมด$/);
});

test("AC-007: activating the second card opens that product inside the shell", async ({ page }) => {
  await page.goto("/products/");
  await page.locator('main a[href="/product/sample-002/"]').click();
  await expect(page).toHaveURL(/\/product\/sample-002\/$/);
  await expect(h1(page)).toHaveText("สินค้าตัวอย่าง 2");
  await expect(page.getByRole("heading", { level: 1, name: "ไม่พบหน้าที่ต้องการ" })).toHaveCount(0);
  await expect(page.locator("header")).toBeVisible();
});

test("AC-012: short description up to 200 characters renders in full with markup", async ({ page }) => {
  await page.goto("/product/sample-001/");
  const info = h1(page).locator("xpath=..");
  await expect(info.locator("strong")).toHaveText("สูตรเข้มข้น");
  await expect(info.getByText("ครีมบำรุงผิวหน้า สูตรเข้มข้น ซึมไว ไม่เหนียวเหนอะหนะ")).toBeVisible();
  expect(await info.innerText()).not.toContain("<strong>");
  await expect(page.getByRole("button", { name: "ดูเพิ่มเติม" })).toHaveCount(0);
});

test("AC-016: description section renders heading, a 3-item list and the paragraph", async ({ page }) => {
  await page.goto("/product/sample-001/");
  const section = descriptionSection(page);
  await expect(section).toBeVisible();
  await expect(section.getByRole("heading", { name: "วิธีใช้" })).toBeVisible();
  await expect(section.locator("ul > li")).toHaveCount(3);
  await expect(section.locator("p")).toHaveText("เก็บในที่แห้งและไม่โดนแสงแดดโดยตรง");
  expect(await section.innerText()).not.toMatch(/<\/?[a-z][^>]*>/i);
});

for (const path of ["/product/nope/", "/product/SAMPLE-001/"]) {
  test(`AC-017: ${path} shows the 404 page with noindex`, async ({ page }) => {
    await page.goto(path);
    await expect(h1(page)).toHaveText("ไม่พบหน้าที่ต้องการ");
    await expect(page.locator("main").getByRole("link", { name: "สินค้าทั้งหมด" })).toHaveAttribute("href", "/products/");
    await expect(page.locator("header")).toBeVisible();
    await expect(page.locator("footer")).toBeVisible();
    await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
    await expect(page.locator('meta[name="robots"]:not([content*="noindex"])')).toHaveCount(0);
    await expect(page).toHaveTitle("ไม่พบหน้าที่ต้องการ | 1577shop");
  });
}

test("AC-023: product without brand and descriptions omits those parts", async ({ page }) => {
  await page.goto("/product/sample-004/");
  await expect(h1(page)).toHaveText("สินค้าตัวอย่าง 4");
  await expect(priceRow(page)).toHaveText("฿990.00");
  await expect(detailValue(page, "รหัสสินค้า")).toHaveText("MOCK-004");
  await expect(detailValue(page, "หมวดหมู่").getByRole("link")).toHaveText("บำรุงผิว");
  await expect(details(page).locator("dt", { hasText: "แบรนด์" })).toHaveCount(0);
  await expect(page.getByTestId("short-description")).toHaveCount(0);
  // RichText is the only element carrying the list-marker classes.
  await expect(page.locator('main [class*="[&_ul]:list-disc"]')).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 2, name: "รายละเอียดสินค้า" })).toHaveCount(0);
});

test("UX-001: h1 and price are above the fold at 360x800 and 1366x768", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/product/sample-001/");
  await expect(page.getByRole("button", { name: "ข้อความถัดไป", exact: true })).toBeVisible();
  for (const target of [h1(page), priceRow(page)]) {
    const b = await box(target);
    expect(b.y + b.height).toBeLessThanOrEqual(800);
  }

  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/product/sample-001/");
  for (const target of [h1(page), priceRow(page)]) {
    const b = await box(target);
    expect(b.y + b.height).toBeLessThanOrEqual(768);
  }
});

test("UX-002: one tap from the listing opens the product at the top; one tap back to the category", async ({ page }) => {
  await page.goto("/products/");
  await page.locator("main a[href^='/product/']").first().click();
  await expect(page).toHaveURL(/\/product\/sample-001\/$/);
  await expect(h1(page)).toHaveText("สินค้าตัวอย่าง 1");
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await breadcrumb(page).getByRole("link", { name: "บำรุงผิว" }).click();
  await expect(page).toHaveURL(/\/product-category\/skincare\/$/);
});

test("UX-011: order at 360 px and two-column geometry at 1280 px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/product/sample-001/");
  const shortDescription = h1(page).locator("xpath=..").getByText("ครีมบำรุงผิวหน้า", { exact: false });
  const ordered = [breadcrumb(page), h1(page), priceRow(page), shortDescription, details(page), descriptionSection(page)];
  let previousBottom = -1;
  for (const target of ordered) {
    const b = await box(target);
    expect(b.y).toBeGreaterThanOrEqual(previousBottom);
    previousBottom = b.y + b.height;
  }
  const handles = await Promise.all(ordered.map((l) => l.elementHandle()));
  for (let i = 1; i < handles.length; i++) {
    const follows = await page.evaluate(
      ([a, b]) => Boolean(a!.compareDocumentPosition(b!) & Node.DOCUMENT_POSITION_FOLLOWING),
      [handles[i - 1], handles[i]],
    );
    expect(follows, `element ${i} follows element ${i - 1} in the DOM`).toBe(true);
  }

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/product/sample-001/");
  const title = await box(h1(page));
  const info = await box(details(page));
  const section = await box(descriptionSection(page));
  // Content box is 1200 px wide (1280 minus 2 x 30 px); the info column starts right of its middle.
  expect(title.x).toBeGreaterThan(640);
  expect(info.x).toBeGreaterThan(640);
  expect(section.y).toBeGreaterThanOrEqual(info.y + info.height);
  expect(section.width).toBeGreaterThanOrEqual(1200 - 1);
});

test("UX-012: rich content keeps list markers, bounded inner headings, no table container without a table", async ({ page }) => {
  await page.goto("/product/sample-001/");
  const section = descriptionSection(page);
  const list = section.locator("ul");
  await expect(list).not.toHaveCSS("list-style-type", "none");
  expect(parseFloat(await list.evaluate((el) => getComputedStyle(el).paddingLeft))).toBeGreaterThan(0);
  const size = (l: Locator) => l.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  const inner = await size(section.getByRole("heading", { name: "วิธีใช้" }));
  const outer = await size(section.getByRole("heading", { level: 2, name: "รายละเอียดสินค้า" }));
  // The section heading is now 16 px by design (AC-021); inner headings keep RichText's 18 px, so they are no longer smaller.
  expect(outer).toBe(16);
  expect(inner).toBeLessThanOrEqual(18);
  await expect(tableContainer(page)).toHaveCount(0);
  await expect(section.locator("[tabindex]")).toHaveCount(0);
});

test("UX-012: the wide table scrolls inside a container that Tab reaches", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/product/sample-005/");
  const container = tableContainer(page);
  await expect(container).toHaveAttribute("tabindex", "0");
  await expect(container.locator("table td")).toHaveCount(8);
  expect(await container.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);

  await detailValue(page, "หมวดหมู่").getByRole("link").focus();
  let reached = false;
  for (let i = 0; i < 10 && !reached; i++) {
    await page.keyboard.press("Tab");
    reached = await container.evaluate((el) => el === document.activeElement);
  }
  expect(reached, "Tab reaches the table container").toBe(true);
});
