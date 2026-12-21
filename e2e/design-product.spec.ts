import { test, expect, gotoProduct } from "./fixtures";
import type { Page } from "@playwright/test";

const h1 = (page: Page) => page.getByRole("heading", { level: 1 });
const priceRow = (page: Page) => h1(page).locator("xpath=following-sibling::div[1]");
const descriptionSection = (page: Page) =>
  page.locator("main section", { has: page.getByRole("heading", { level: 2, name: "รายละเอียดสินค้า" }) });
const galleryBox = (page: Page) => page.getByTestId("gallery-box");

async function open(page: Page, width: number, path: string) {
  await page.setViewportSize({ width, height: 800 });
  await gotoProduct(page, path);
  await page.evaluate(() => document.fonts.ready);
}

test.describe("AC-018: gallery box", () => {
  test("360: 360 x 360, flush, no radius, no border, white", async ({ page }) => {
    await open(page, 360, "/product/sample-001/");
    const box = (await galleryBox(page).boundingBox())!;
    expect(box.x).toBeCloseTo(0, 0);
    expect(box.width).toBeCloseTo(360, 0);
    expect(box.height).toBeCloseTo(360, 0);
    await expect(galleryBox(page)).toHaveCSS("border-top-left-radius", "0px");
    await expect(galleryBox(page)).toHaveCSS("border-top-width", "0px");
    await expect(galleryBox(page)).toHaveCSS("background-color", "rgb(255, 255, 255)");
  });

  test("1280: 600 x 600, radius 5, info column 30 px right of it and at most 570 wide", async ({ page }) => {
    await open(page, 1280, "/product/sample-001/");
    const box = (await galleryBox(page).boundingBox())!;
    expect(box.width).toBeCloseTo(600, 0);
    expect(box.height).toBeCloseTo(600, 0);
    await expect(galleryBox(page)).toHaveCSS("border-top-left-radius", "5px");
    await expect(galleryBox(page)).toHaveCSS("border-top-width", "0px");
    await expect(galleryBox(page)).toHaveCSS("background-color", "rgb(255, 255, 255)");
    const info = (await h1(page).locator("xpath=..").boundingBox())!;
    expect(Math.abs(info.x - (box.x + box.width) - 30)).toBeLessThanOrEqual(1);
    expect(info.width).toBeLessThanOrEqual(570);
  });
});

for (const [width, titleSize, saleSize] of [
  [360, "26px", "24px"],
  [1280, "22px", "26px"],
] as const) {
  test(`AC-019: ${width}px title and price row`, async ({ page }) => {
    await open(page, width, "/product/sample-002/");
    await expect(h1(page)).toHaveCSS("font-size", titleSize);
    await expect(h1(page)).toHaveCSS("font-weight", "600");
    await expect(h1(page)).toHaveCSS("color", "rgb(0, 30, 69)");
    expect(await h1(page).evaluate((el) => getComputedStyle(el).fontFamily)).toMatch(/^"?Noto Sans Thai/);

    const sale = priceRow(page).getByText("฿990.00", { exact: true });
    await expect(sale).toHaveCSS("font-size", saleSize);
    await expect(sale).toHaveCSS("font-weight", "600");
    await expect(sale).toHaveCSS("color", "rgb(198, 16, 16)");

    const regular = priceRow(page).locator("del");
    await expect(regular).toHaveText("฿1,290.00");
    await expect(regular).toHaveCSS("font-size", "18px");
    await expect(regular).toHaveCSS("font-weight", "400");
    await expect(regular).toHaveCSS("color", "rgb(102, 102, 102)");
    await expect(regular).toHaveCSS("text-decoration-line", "line-through");
    const a = (await sale.boundingBox())!;
    const b = (await regular.boundingBox())!;
    expect(Math.abs(b.x - (a.x + a.width) - 5)).toBeLessThanOrEqual(2);
  });
}

test("AC-019: the out-of-stock label keeps its border and sits after the prices", async ({ page }) => {
  await open(page, 1280, "/product/sample-006/");
  const label = priceRow(page).getByText("สินค้าหมด", { exact: true });
  await expect(label).toHaveCSS("border-top-width", "1px");
  const price = (await priceRow(page).locator("span").first().boundingBox())!;
  const l = (await label.boundingBox())!;
  expect(l.x).toBeGreaterThan(price.x + price.width - 1);
});

test("AC-021: meta rows and description section", async ({ page }) => {
  await open(page, 1280, "/product/sample-001/");
  const dl = page.locator("main dl");
  await expect(dl.locator("dt").first()).toHaveCSS("font-weight", "600");
  await expect(dl.locator("dt").first()).toHaveCSS("font-size", "15px");
  await expect(dl.locator("dd").first()).toHaveCSS("font-weight", "400");
  await expect(dl.locator("dd").first()).toHaveCSS("font-size", "15px");

  const section = page.locator("main section", { has: page.getByRole("heading", { level: 2, name: "รายละเอียดสินค้า" }) });
  const heading = section.getByRole("heading", { level: 2, name: "รายละเอียดสินค้า" });
  await expect(heading).toHaveCSS("font-size", "16px");
  await expect(heading).toHaveCSS("font-weight", "600");
  await expect(heading).toHaveCSS("color", "rgb(0, 30, 69)");
  expect(await heading.evaluate((el) => getComputedStyle(el).fontFamily)).toMatch(/^"?Noto Sans Thai/);
  await expect(section).toHaveCSS("border-top-width", "1px");
  await expect(section).toHaveCSS("border-bottom-width", "1px");
  await expect(section).toHaveCSS("border-top-color", "rgb(230, 232, 235)");
  await expect(section).toHaveCSS("border-bottom-color", "rgb(230, 232, 235)");
  await expect(section.locator("ul").first()).toBeVisible();
});

const addBtn = (page: Page) => page.getByRole("button", { name: "หยิบใส่ตะกร้า", exact: true });
const buyBtn = (page: Page) => page.getByRole("button", { name: "ซื้อเลย", exact: true });

for (const width of [360, 1280]) {
  test(`AC-020 / UX-007: ${width}px action buttons`, async ({ page }) => {
    await open(page, width, "/product/sample-001/");
    const a = (await addBtn(page).boundingBox())!;
    const b = (await buyBtn(page).boundingBox())!;
    expect(Math.abs(b.y - (a.y + a.height) - 10)).toBeLessThanOrEqual(1);
    expect(Math.abs(a.x - b.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(a.width - b.width)).toBeLessThanOrEqual(1);
    expect(a.height).toBeGreaterThanOrEqual(50);
    expect(b.height).toBeGreaterThanOrEqual(50);
    if (width === 360) expect(Math.abs(a.width - 330)).toBeLessThanOrEqual(1);
    else {
      const info = (await h1(page).locator("xpath=..").boundingBox())!;
      expect(Math.abs(a.width - info.width)).toBeLessThanOrEqual(1);
      expect(a.width).toBeLessThanOrEqual(570);
    }

    for (const btn of [addBtn(page), buyBtn(page)]) {
      await expect(btn).toHaveCSS("border-top-left-radius", "9999px");
      await expect(btn).toHaveCSS("font-size", "15px");
      await expect(btn).toHaveCSS("font-weight", "600");
      await expect(btn).toHaveCSS("opacity", "1");
      await expect(btn).toHaveCSS("cursor", "default");
    }
    // add-to-cart works; buy-now stays inert and says why
    await expect(addBtn(page)).toHaveAttribute("aria-disabled", "false");
    await expect(buyBtn(page)).toHaveAttribute("aria-disabled", "true");
    const id = await buyBtn(page).getAttribute("aria-describedby");
    await expect(page.locator(`#${id}`)).toHaveText("ยังสั่งซื้อออนไลน์ไม่ได้ในตอนนี้");
    await expect(page.locator(`#${id}`)).toBeVisible();
    await expect(addBtn(page)).toHaveCSS("background-color", "rgb(0, 30, 69)");
    await expect(addBtn(page)).toHaveCSS("color", "rgb(255, 255, 255)");
    await expect(buyBtn(page)).toHaveCSS("background-color", "rgb(116, 206, 226)");
    await expect(buyBtn(page)).toHaveCSS("color", "rgb(0, 22, 51)");
    await expect(page.locator("main").getByRole("button", { name: /รายการโปรด|wishlist/i })).toHaveCount(0);

    const url = page.url();
    await addBtn(page).focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Space");
    await expect(addBtn(page)).toHaveCSS("outline-style", "solid");
    await page.keyboard.press("Tab");
    await expect(buyBtn(page)).toBeFocused();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Space");
    await expect(buyBtn(page)).toHaveCSS("outline-style", "solid");
    expect(page.url()).toBe(url);
  });
}

const breadcrumb = (page: Page) => page.getByRole("navigation", { name: "เส้นทางนำทาง" });

test("AC-021: breadcrumb is left-aligned, 14 px, grey separators, navy links, muted current page", async ({ page }) => {
  await open(page, 1280, "/product/sample-001/");
  const nav = breadcrumb(page);
  await expect(nav).toHaveCSS("font-size", "14px");
  const first = nav.getByRole("link").first();
  await expect(first).toHaveCSS("color", "rgb(0, 30, 69)");
  await expect(nav.locator("[aria-current='page']")).toHaveCSS("color", "rgb(102, 102, 102)");
  const sep = await nav.locator("li").nth(1).evaluate((el) => getComputedStyle(el, "::before").borderTopColor);
  expect(sep).toBe("rgb(102, 102, 102)");
  const navBox = (await nav.boundingBox())!;
  const firstBox = (await first.boundingBox())!;
  expect(firstBox.x - navBox.x).toBeLessThanOrEqual(1);
});

for (const [width, min] of [[360, 44], [1280, 24]] as const) {
  test(`AC-011: ${width}: breadcrumb links and the show-more toggle are at least ${min} px high`, async ({ page }) => {
    await open(page, width, "/product/sample-005/");
    for (const link of await breadcrumb(page).getByRole("link").all()) {
      const box = (await link.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(min);
      expect(box.width).toBeGreaterThanOrEqual(24);
    }
    const box = (await page.getByRole("button", { name: "แสดงเพิ่ม", exact: true }).boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(min);
    expect(box.width).toBeGreaterThanOrEqual(24);
  });
}

test("UX-008: sample-001 description headings are 15 px, weight 600 or more, 15 px above, smaller than the section heading; ul keeps markers", async ({ page }) => {
  await open(page, 1280, "/product/sample-001/");
  const section = descriptionSection(page);
  const outer = await section
    .getByRole("heading", { level: 2, name: "รายละเอียดสินค้า" })
    .evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  const inner = await section.locator("div h1, div h2, div h3, div h4, div h5, div h6").evaluateAll((els) =>
    els.map((el) => {
      const s = getComputedStyle(el);
      return { size: parseFloat(s.fontSize), weight: parseInt(s.fontWeight, 10), top: parseFloat(s.marginTop) };
    }),
  );
  expect(inner.length).toBeGreaterThan(0);
  for (const h of inner) {
    expect(h.size).toBe(15);
    expect(h.size).toBeLessThan(outer);
    expect(h.weight).toBeGreaterThanOrEqual(600);
    expect(h.top).toBeGreaterThanOrEqual(15);
  }
  await expect(section.locator("ul")).toHaveCSS("list-style-type", "disc");
});

test("UX-008: sample-005 wide table is still a focusable scroll container", async ({ page }) => {
  await open(page, 1280, "/product/sample-005/");
  const container = descriptionSection(page).getByRole("group");
  await expect(container).toHaveAttribute("tabindex", "0");
  await expect(container).toHaveCSS("overflow-x", "auto");
});

for (const [width, radius] of [[360, "0px"], [1280, "5px"]] as const) {
  test(`AC-028: loading skeleton at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/product/mock-slow/", { waitUntil: "commit" });
    const block = page.getByTestId("skeleton-gallery");
    await expect(block).toBeVisible();
    await expect(page.locator('[aria-busy="true"]')).toBeVisible();
    await expect(block).toHaveCSS("border-top-width", "0px");
    await expect(block).toHaveCSS("border-top-left-radius", radius);
    await expect(block).toHaveCSS("background-color", "rgb(230, 232, 235)");
    const box = (await block.boundingBox())!;
    expect(Math.abs(box.width - box.height)).toBeLessThanOrEqual(1);
  });
}
