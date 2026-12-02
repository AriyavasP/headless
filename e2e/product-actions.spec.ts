import { test, expect, gotoProduct } from "./fixtures";
import type { Page } from "@playwright/test";

const NOTE = "ยังสั่งซื้อออนไลน์ไม่ได้ในตอนนี้";
const add = (page: Page) => page.getByRole("button", { name: "หยิบใส่ตะกร้า", exact: true });
const buy = (page: Page) => page.getByRole("button", { name: "ซื้อเลย", exact: true });
const area = (page: Page) => page.locator("main");

test("AC-005: sample-001 buttons are inert and nothing else buy-related appears", async ({ page }) => {
  const requests: string[] = [];
  await page.goto("/product/sample-001/", { waitUntil: "networkidle" }); // let link prefetches finish
  const url = page.url();
  const before = await area(page).innerText();
  page.on("request", (r) => requests.push(r.url()));

  for (const b of [add(page), buy(page)]) {
    await expect(b).toHaveAttribute("aria-disabled", "true");
    await b.click({ force: true }); // Playwright treats aria-disabled as not enabled
  }
  expect(requests).toEqual([]);
  expect(page.url()).toBe(url);
  expect(await area(page).innerText()).toBe(before);

  await expect(area(page).getByText("สินค้าหมด")).toHaveCount(0);
  await expect(area(page).getByRole("button", { name: /รายการโปรด|wishlist/i })).toHaveCount(0);
  await expect(area(page).getByText(/คูปอง/)).toHaveCount(0);
  await expect(area(page).getByRole("button")).toHaveCount(2); // only the two buttons, no wishlist beside them
  await expect(area(page).locator("input[type=number]")).toHaveCount(0);
});

test("AC-006: sample-006 out of stock still shows both inert buttons, label and price", async ({ page }) => {
  await gotoProduct(page, "/product/sample-006/");
  await expect(add(page)).toHaveAttribute("aria-disabled", "true");
  await expect(buy(page)).toHaveAttribute("aria-disabled", "true");
  await expect(area(page).getByText("สินค้าหมด", { exact: true })).toBeVisible();
  await expect(area(page).getByText("฿").first()).toBeVisible();
});

test("UX-009: keyboard, sizes, describedby and cursor at 360 px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await gotoProduct(page, "/product/sample-001/");
  const url = page.url();

  for (const b of [add(page), buy(page)]) {
    const box = await b.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(50);
    expect(box!.width).toBeGreaterThanOrEqual(360 - 32 - 1);
    expect(await b.evaluate((el) => getComputedStyle(el).cursor)).toBe("default");
    const id = await b.getAttribute("aria-describedby");
    await expect(page.locator(`#${id}`)).toHaveText(NOTE);
    await expect(page.locator(`#${id}`)).toBeVisible();
  }

  await add(page).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Space");
  await expect(add(page)).toBeFocused();
  expect(await add(page).evaluate((el) => getComputedStyle(el).outlineStyle)).toBe("solid");
  await page.keyboard.press("Tab");
  await expect(buy(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Space");
  expect(await buy(page).evaluate((el) => getComputedStyle(el).outlineStyle)).toBe("solid");
  expect(page.url()).toBe(url);
});

test("UX-001: h1, price and buttons inside 768 px at 1366x768", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await gotoProduct(page, "/product/sample-001/");
  for (const l of [page.getByRole("heading", { level: 1 }), add(page), buy(page)]) {
    const box = await l.boundingBox();
    expect(box!.y + box!.height).toBeLessThanOrEqual(768);
  }
  const price = await area(page).getByText("฿").first().boundingBox();
  expect(price!.y + price!.height).toBeLessThanOrEqual(768);
});

for (const width of [360, 1280]) {
  test(`UX-011: order of parts at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await gotoProduct(page, "/product/sample-005/");
    const y = async (l: ReturnType<Page["locator"]>) => (await l.boundingBox())!;
    const h1 = await y(page.getByRole("heading", { level: 1 }));
    const price = await y(area(page).getByText("฿").first());
    const a = await y(add(page));
    const short = await y(page.locator("#short-description"));
    const heading = await y(page.getByRole("heading", { name: "รายละเอียดสินค้า", level: 2 }));
    const gallery = await y(page.getByRole("region", { name: "แกลเลอรีภาพสินค้า" }));
    const crumb = await y(page.getByRole("navigation", { name: "เส้นทางนำทาง" }));

    const ordered = [
      page.getByRole("navigation", { name: "เส้นทางนำทาง" }),
      page.getByRole("region", { name: "แกลเลอรีภาพสินค้า" }),
      page.getByRole("heading", { level: 1 }),
      area(page).getByText("฿").first(),
      add(page),
      page.locator("#short-description"),
      page.getByRole("heading", { name: "รายละเอียดสินค้า", level: 2 }),
    ];
    const handles = await Promise.all(ordered.map((l) => l.elementHandle()));
    for (let i = 1; i < handles.length; i++) {
      const follows = await page.evaluate(
        ([a, b]) => Boolean(a!.compareDocumentPosition(b!) & Node.DOCUMENT_POSITION_FOLLOWING),
        [handles[i - 1], handles[i]],
      );
      expect(follows, `element ${i} follows element ${i - 1} in the DOM`).toBe(true);
    }

    expect(price.y).toBeGreaterThan(h1.y);
    expect(a.y).toBeGreaterThan(price.y);
    expect(short.y).toBeGreaterThan(a.y);
    expect(heading.y).toBeGreaterThan(short.y);
    expect(gallery.y).toBeGreaterThan(crumb.y);
    if (width === 360) {
      expect(h1.y).toBeGreaterThan(gallery.y + gallery.height - 1);
    } else {
      expect(gallery.x + gallery.width).toBeLessThanOrEqual(h1.x);
      const section = await y(page.locator("section", { has: page.getByRole("heading", { name: "รายละเอียดสินค้า", level: 2 }) }));
      expect(section.width).toBeGreaterThanOrEqual(1200 - 1);
      expect(section.y).toBeGreaterThan(a.y);
    }
  });
}
