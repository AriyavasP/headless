import { test, expect } from "./fixtures";

// AC-002: the host guard in fixtures.ts aborts and fails on any request to another host.
for (const path of ["/", "/products/", "/product-category/skincare/"]) {
  test(`AC-002: ${path} loads every resource from the app's own host`, async ({ page, baseURL }) => {
    const appHost = new URL(baseURL ?? "http://localhost:3100").host;
    const urls: string[] = [];
    page.on("request", (request) => urls.push(request.url()));

    // "networkidle" never fires: the card links prefetch /product/<slug>/ and those RSC requests may stay pending.
    await page.goto(path, { waitUntil: "load" });
    await page.waitForTimeout(1000);

    expect(urls.length).toBeGreaterThan(1);
    expect(urls.some((url) => /\/_next\/static\//.test(url))).toBe(true);
    if (path === "/") {
      expect(urls.some((url) => /\/home\//.test(url))).toBe(true);
    } else {
      expect(urls.some((url) => /\/mock\/products\//.test(url))).toBe(true);
    }
    for (const url of urls) {
      expect(new URL(url).host, url).toBe(appHost);
    }
  });
}
