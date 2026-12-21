import { test, expect } from "./fixtures";
import type { Locator, Page } from "@playwright/test";

const THAI = /[฀-๿]/;

test("AC-026: sample-005 loads every resource from the app's own host", async ({ page, baseURL }) => {
  const appHost = new URL(baseURL ?? "http://localhost:3100").host;
  const urls: string[] = [];
  page.on("request", (request) => urls.push(request.url()));

  // Wait for load plus one settle so late requests (prefetches, images) are recorded.
  await page.goto("/product/sample-005/", { waitUntil: "load" });
  await page.waitForTimeout(1000);

  expect(urls.length).toBeGreaterThan(1);
  expect(urls.some((url) => /\/_next\/static\//.test(url))).toBe(true);
  expect(urls.some((url) => /\/mock\/products\/sample-005/.test(url))).toBe(true);
  for (const url of urls) {
    expect(new URL(url).host, url).toBe(appHost);
  }
});

// Name of a control as a screen reader gets it, for the controls this page builds (aria-label or text).
const accessibleName = (control: Locator) =>
  control.evaluate((el) => (el.getAttribute("aria-label") ?? el.textContent ?? "").trim());

for (const slug of ["sample-001", "sample-005"]) {
  test(`AC-027: ${slug} has one h1 and Thai names on every gallery, show-more and action control`, async ({ page }) => {
    await page.goto(`/product/${slug}/`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.locator("h1")).toHaveCount(1);

    const controls = page.getByRole("region", { name: "แกลเลอรีภาพสินค้า" }).getByRole("button");
    // sample-005 has 2 arrows and 4 thumbnails; sample-001 has one image and no controls.
    await expect(controls).toHaveCount(slug === "sample-005" ? 6 : 0);
    const buttons = [
      ...(await controls.all()),
      page.getByRole("button", { name: "หยิบใส่ตะกร้า", exact: true }),
      page.getByRole("button", { name: "ซื้อเลย", exact: true }),
    ];
    if (slug === "sample-005") buttons.push(page.getByRole("button", { name: "แสดงเพิ่ม", exact: true }));

    for (const control of buttons) {
      await expect(control).toHaveCount(1);
      expect(await accessibleName(control)).toMatch(THAI);
    }
  });
}

type Rgb = [number, number, number];

// Foreground colour and effective background (first opaque ancestor background, else white) from rendered styles.
async function colours(locator: Locator, property: "color" | "borderTopColor" = "color") {
  return locator.evaluate((el, prop) => {
    const parse = (value: string): number[] => (value.match(/[\d.]+/g) ?? []).map(Number);
    const fg = parse(getComputedStyle(el)[prop]);
    let bg = [255, 255, 255];
    for (let node: Element | null = el; node; node = node.parentElement) {
      const c = parse(getComputedStyle(node).backgroundColor);
      if (c.length >= 3 && (c.length === 3 || c[3] > 0)) {
        bg = c;
        break;
      }
    }
    return { fg: fg.slice(0, 3) as Rgb, bg: bg.slice(0, 3) as Rgb };
  }, property);
}

function contrast(a: Rgb, b: Rgb) {
  const lum = ([r, g, bl]: Rgb) => {
    const [R, G, B] = [r, g, bl].map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * R + 0.7152 * G + 0.0722 * B;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

async function expectRatio(locator: Locator, min: number, property?: "color" | "borderTopColor") {
  await expect(locator).toBeVisible();
  const { fg, bg } = await colours(locator, property);
  expect(contrast(fg, bg), `${fg} on ${bg}`).toBeGreaterThanOrEqual(min);
}

const main = (page: Page) => page.locator("main");

for (const slug of ["sample-002", "sample-006"]) {
  test(`UX-014: ${slug} button, price, muted and border pairs meet their contrast`, async ({ page }) => {
    await page.goto(`/product/${slug}/`);
    await expectRatio(page.getByRole("button", { name: "หยิบใส่ตะกร้า", exact: true }), 4.5);
    await expectRatio(page.getByRole("button", { name: "ซื้อเลย", exact: true }), 4.5);
    await expectRatio(page.getByRole("navigation", { name: "เส้นทางนำทาง" }).locator("[aria-current=page]"), 4.5);
    const productInfo = main(page).locator("h1").locator("xpath=..");
    await expectRatio(productInfo.locator("del").first(), 4.5);
    if (slug === "sample-002") {
      await expectRatio(main(page).locator("span.text-sale"), 4.5);
    } else {
      await expectRatio(main(page).getByText("สินค้าหมด", { exact: true }), 4.5, "color");
      await expectRatio(main(page).getByText("สินค้าหมด", { exact: true }), 3, "borderTopColor");
    }
  });
}
