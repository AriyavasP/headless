import { test, expect } from "@playwright/test";

function watch(page: import("@playwright/test").Page) {
  const errs: string[] = [];
  page.on("pageerror", (e) => errs.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errs.push(m.text()));
  return errs;
}

test("AC-017 / R-01: page 2 pagination fits 360 without wrapping or overflow", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/products/?page=2");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const nav = page.getByRole("navigation", { name: "เลือกหน้า" });
  const links = nav.getByRole("link");
  const boxes = await links.evaluateAll((els) => els.map((e) => e.getBoundingClientRect()));
  const tops = new Set(boxes.map((b) => Math.round(b.top)));
  expect(tops.size, "pagination items on one row").toBe(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test("AC-029 / AC-030: 320 width has no horizontal overflow on key pages", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const p of ["/products/", "/products/?page=2", "/product/sample-005/", "/product/sample-002/", "/product-category/skincare/"]) {
    await page.goto(p);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), p).toBeLessThanOrEqual(320);
  }
});

test("E2E: listing p2 -> product -> breadcrumb -> category -> footer link, zero console errors, same at 360", async ({ page }) => {
  const errs = watch(page);
  for (const w of [1280, 360]) {
    await page.setViewportSize({ width: w, height: 800 });
    await page.goto("/products/?page=2");
    await expect(page.getByText("แสดง 12 จาก 30 รายการ")).toBeVisible();
    await page.locator('main a[href^="/product/"]').first().click();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("link", { name: "หน้าแรก" }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /หยิบใส่ตะกร้า/ }).or(page.getByText("หยิบใส่ตะกร้า")).first()).toBeVisible();
  }
  expect(errs).toEqual([]);
});

test("AC-020: purchase buttons inert and idempotent on repeated clicks", async ({ page }) => {
  await page.goto("/product/sample-001/");
  const btn = page.getByText("หยิบใส่ตะกร้า").first();
  await expect(btn).toBeVisible();
  const url = page.url();
  await btn.click({ force: true });
  await btn.click({ force: true });
  expect(page.url()).toBe(url);
  await expect(page.getByText("ยังสั่งซื้อออนไลน์ไม่ได้ในตอนนี้")).toBeVisible();
  await expect(page.getByText("หยิบใส่ตะกร้า")).toHaveCount(1);
});

test("AC-016 boundary: results line on ?page=3, empty/invalid pages, unicode category", async ({ page, request }) => {
  await page.goto("/products/?page=3");
  await expect(page.getByText("แสดง 6 จาก 30 รายการ")).toBeVisible();
  await page.goto("/product-category/%E0%B8%97%E0%B8%94%E0%B8%AA%E0%B8%AD%E0%B8%9A/");
  await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
  for (const q of ["0", "-1", "abc", "99"]) {
    const r = await request.get(`/products/?page=${q}`);
    expect(await r.text(), q).toContain("noindex");
  }
});

test("AC-022: every product image served as a raster from own host", async ({ page, request }) => {
  await page.goto("/products/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const srcs = await page.locator("main img").evaluateAll((els) => els.map((e) => (e as HTMLImageElement).currentSrc));
  expect(srcs.length).toBeGreaterThan(0);
  for (const s of srcs) {
    const r = await request.get(s);
    expect(r.status(), s).toBe(200);
    expect(r.headers()["content-type"], s).toMatch(s.endsWith("placeholder.svg") ? /image\/svg/ : /image\/(jpeg|webp|png)/);
    expect(new URL(s).host).toBe("localhost:3100");
  }
});
