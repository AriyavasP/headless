import { test, expect } from "./fixtures";
import type { Page } from "@playwright/test";

const RETRY = "ลองอีกครั้ง";
const RETRY_PENDING = "กำลังลองอีกครั้ง…";
const LEAKS = ["mock upstream failure", "9001", "prices", "WooError", "MappingError"];
const REFRESH_DELAY_MS = 1500;

async function expectErrorInShell(page: Page) {
  const alert = page.locator("main").getByRole("alert");
  await expect(alert.getByRole("heading", { level: 1 })).toHaveText("โหลดสินค้าไม่สำเร็จ");
  await expect(alert.getByText("ระบบโหลดรายการสินค้าไม่ได้ในตอนนี้ ลองอีกครั้งได้เลย")).toBeVisible();
  await expect(alert.getByRole("button", { name: RETRY, exact: true })).toBeVisible();
  await expect(page.locator("header")).toBeVisible();
  await expect(page.locator("footer")).toBeVisible();
  await expect(page.getByTestId("skeleton-card")).toHaveCount(0);
  await expect(page.locator("main a[href^='/product/']")).toHaveCount(0);

  const text = await page.locator("body").innerText();
  for (const leak of LEAKS) expect(text).not.toContain(leak);
  expect(text).not.toMatch(/^\s*at /m);
}

for (const path of ["/product-category/mock-error/", "/product-category/mock-malformed/"]) {
  test(`AC-024, AC-026: ${path} shows the error state inside the shell`, async ({ page }) => {
    await page.goto(path);
    await expectErrorInShell(page);
  });
}

test("AC-025, UX-012: retry requests the page again once and shows the error again", async ({ page }) => {
  const path = "/product-category/mock-error/";
  const pageRequests: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === path) pageRequests.push(`${request.resourceType()} ${request.url()}`);
  });

  await page.goto(path, { waitUntil: "networkidle" });
  await expectErrorInShell(page);

  await page.route(
    (url) => url.pathname === path,
    async (route) => {
      await new Promise((resolve) => setTimeout(resolve, REFRESH_DELAY_MS));
      await route.fallback();
    },
  );

  const main = page.locator("main");
  for (let attempt = 1; attempt <= 2; attempt++) {
    const before = pageRequests.length;
    await main.getByRole("button", { name: RETRY, exact: true }).click();

    const pending = main.getByRole("button", { name: RETRY_PENDING, exact: true });
    await expect(pending).toHaveAttribute("aria-disabled", "true");
    await expect.poll(() => pageRequests.length).toBe(before + 1);
    // Forced: Playwright treats aria-disabled as not actionable, but a visitor can still activate it.
    await pending.click({ force: true });

    await expect(main.getByRole("button", { name: RETRY, exact: true })).toBeVisible({ timeout: 10000 });
    await expectErrorInShell(page);
    await expect(main.getByRole("button", { name: RETRY, exact: true })).toBeFocused();
    expect(pageRequests.slice(before), `attempt ${attempt}`).toHaveLength(1);
  }
});
