import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

function watchErrors(page: Page) {
  const errs: string[] = [];
  page.on("pageerror", (e) => errs.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errs.push(m.text()));
  return errs;
}

async function ready(page: Page) {
  await expect(page.locator("#contact-heading")).toBeVisible();
  await expect(page.getByTestId("skeleton-card")).toHaveCount(0);
  await expect(page.locator("main").getByRole("button", { name: /^ถัดไป/ })).toHaveCount(5);
  await page.waitForLoadState("load");
}

const bestSellers = (page: Page) => page.getByRole("region", { name: "สินค้าขายดี", exact: true });

test("E2E AC-013/016/012: land on /, flip best sellers, open a product, go back to / with the page intact", async ({ page }) => {
  const errs = watchErrors(page);
  await page.goto("/");
  await ready(page);
  const section = bestSellers(page);
  await section.getByRole("button", { name: "ถัดไป สินค้าขายดี", exact: true }).click();
  await expect(section.getByRole("button", { name: "ก่อนหน้า สินค้าขายดี", exact: true })).toBeEnabled();
  await section.locator('a[href="/product/sample-002/"]').click();
  await expect(page).toHaveURL(/\/product\/sample-002\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText("฿990.00").first()).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/localhost:3100\/$/);
  await ready(page);
  await expect(page.getByRole("heading", { level: 2, name: "คำถามที่พบบ่อย" })).toBeVisible();
  await expect(page.getByRole("link", { name: "หน้าแรก" }).first()).toHaveAttribute("aria-current", "page");
  expect(errs).toEqual([]);
});

test("E2E AC-008/009: category tile -> listing -> breadcrumb/logo back to /", async ({ page }) => {
  const errs = watchErrors(page);
  await page.goto("/");
  await ready(page);
  const tiles = page.getByRole("region", { name: "เลือกช้อปผ่านหมวดหมู่", exact: true });
  const hrefs = ["/product-category/skincare/", "/product-category/product-health/", "/product-category/healthy/"];
  for (const h of hrefs) await expect(tiles.locator(`a[href="${h}"]`)).toHaveCount(1);
  await tiles.locator(`a[href="${hrefs[0]}"]`).click();
  await expect(page).toHaveURL(/\/product-category\/skincare\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator('main a[href="/product/sample-001/"]').first()).toBeVisible();
  await page.getByRole("link", { name: "หน้าแรก" }).first().click();
  await expect(page).toHaveURL(/localhost:3100\/$/);
  await ready(page);
  expect(errs).toEqual([]);
});

test("E2E AC-007/012: banner click lands on /products/ listing", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  await page.getByRole("link", { name: "ช้อปเลย แบนเนอร์โปรโมชั่น 1577shop 1" }).click();
  await expect(page).toHaveURL(/\/products\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("AC-005 / idempotency: odd query strings give the same 200 page", async ({ request }) => {
  const base = await (await request.get("/", { maxRedirects: 0 })).text();
  for (const q of ["?foo=bar", "?page=2", "?q=" + encodeURIComponent("สบู่ <script>"), "?" + "a=".repeat(2000)]) {
    const r = await request.get("/" + q, { maxRedirects: 0 });
    expect(r.status(), q.slice(0, 30)).toBe(200);
    expect(r.headers()["location"]).toBeUndefined();
    const h = await r.text();
    expect(h).toContain("คำถามที่พบบ่อย");
    expect(h).not.toContain("<script>alert");
    expect(h.match(/<h1/g)?.length).toBe(base.match(/<h1/g)?.length);
  }
});

test("AC-001/004: no cookie, no login: no Set-Cookie requirement, title exact, one h1", async ({ request }) => {
  const r = await request.get("/", { maxRedirects: 0, headers: { cookie: "" } });
  const html = await r.text();
  expect(r.status()).toBe(200);
  expect(html).toContain("<title>1577shop | ผลิตภัณฑ์เพื่อสุขภาพและความงาม</title>");
  expect(html.match(/<h1[ >]/g)?.length).toBe(1);
  for (const t of ["เข้าสู่ระบบก่อน", "ไม่มีสิทธิ์"]) expect(html).not.toContain(t);
});

test("non-GET methods on / do not 500", async ({ request }) => {
  for (const m of ["post", "put", "delete"] as const) {
    const r = await request[m]("/", { maxRedirects: 0 });
    expect(r.status(), m).toBeLessThan(500);
  }
});

test("AC-027: / makes no request to another host and no console error at 360 and 1280", async ({ page }) => {
  for (const w of [360, 1280]) {
    await page.setViewportSize({ width: w, height: 800 });
    const urls: string[] = [];
    const errs = watchErrors(page);
    page.on("request", (r) => urls.push(r.url()));
    await page.goto("/");
    await ready(page);
    expect(urls.length).toBeGreaterThan(5);
    expect(urls.filter((u) => new URL(u).host !== "localhost:3100")).toEqual([]);
    expect(errs).toEqual([]);
  }
});
