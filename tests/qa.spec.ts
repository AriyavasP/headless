import { test, expect } from "@playwright/test";

test("UX-001 own check: each card has exactly one link", async ({ page }) => {
  await page.goto("/products/");
  const items = page.locator("main ul > li:has(a[href^='/product/'])");
  await expect(items).toHaveCount(12);
  for (const li of await items.all()) await expect(li.locator("a")).toHaveCount(1);
});

test("AC-021 own check: noindex present, no robots tag lacking noindex, shell present", async ({ page }) => {
  for (const p of ["/product-category/nope/", "/product/sample-001/", "/terms-and-conditions/", "/nothing/"]) {
    await page.goto(p);
    await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
    await expect(page.locator('meta[name="robots"]:not([content*="noindex"])')).toHaveCount(0);
    await expect(page.getByRole("banner")).toBeVisible();
    await expect(page.getByRole("contentinfo")).toBeVisible();
    await expect(page.getByRole("link", { name: "สินค้าทั้งหมด" }).first()).toBeVisible();
  }
});

test("AC-020 page param partition", async ({ request }) => {
  for (const q of ["4", "0", "-1", "abc", "1.5", "01", "", "%2B1", "1e1", "99999999999999999999", "1&page=2"]) {
    const r = await request.get(`/products/?page=${q}`);
    const html = await r.text();
    expect(html, `page=${q}`).toContain('content="noindex"');
  }
  for (const q of ["", "1", "2", "3"]) {
    const r = await request.get(q ? `/products/?page=${q}` : "/products/");
    expect(await r.text(), `page=${q}`).not.toContain('content="noindex"');
  }
});

test("AC-014 redirect 307 and idempotent", async ({ request }) => {
  for (let i = 0; i < 2; i++) {
    const r = await request.get("/", { maxRedirects: 0 });
    expect(r.status()).toBe(307);
    expect(r.headers()["location"]).toMatch(/\/products\/$/);
  }
});

test("AC-024/026 error states hide internals", async ({ page }) => {
  for (const s of ["mock-error", "mock-malformed"]) {
    await page.goto(`/product-category/${s}/`);
    await expect(page.getByRole("button", { name: "ลองอีกครั้ง" })).toBeVisible();
    const body = await page.locator("body").innerText();
    expect(body).not.toMatch(/Error|stack|at .*\(|MappingError|WooError|9001/);
    await expect(page.locator("main li a[href^='/product/']")).toHaveCount(0);
  }
});

test("empty state and unicode/long slug robustness", async ({ request }) => {
  for (const p of ["/product-category/%E0%B8%97%E0%B8%94%E0%B8%AA%E0%B8%AD%E0%B8%9A/", "/product-category/" + "a".repeat(5000) + "/", "/product-category/%00/", "/product-category/..%2f..%2fetc/"]) {
    const r = await request.get(p);
    expect(r.status(), p).toBeLessThan(500);
    expect(await r.text()).toContain("noindex");
  }
});

test("AC-012 inert icons keep URL", async ({ page }) => {
  await page.goto("/products/");
  for (const n of ["ค้นหา", "บัญชีของฉัน", "รายการโปรด", "ตะกร้าสินค้า"]) {
    const c = page.getByRole("button", { name: new RegExp(n) }).or(page.getByRole("link", { name: new RegExp(n) })).first();
    await expect(c).toHaveAttribute("aria-disabled", "true");
    await c.click({ force: true });
    await expect(page).toHaveURL(/\/products\/$/);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
});

test("no console errors on listing and 404", async ({ page }) => {
  const errs: string[] = [];
  page.on("pageerror", (e) => errs.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errs.push(m.text()));
  for (const p of ["/products/", "/products/?page=3", "/product-category/coming-soon/", "/nothing/"]) {
    await page.goto(p);
    await page.waitForLoadState("load");
  }
  expect(errs.filter((e) => !/404/.test(e))).toEqual([]);
});
