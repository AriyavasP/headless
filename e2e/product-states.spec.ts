import { test, expect } from "./fixtures";
import type { Page } from "@playwright/test";

const RETRY = "ลองอีกครั้ง";

async function size(page: Page, testId: string) {
  const box = await page.getByTestId(testId).boundingBox();
  if (!box) throw new Error(`${testId} has no box`);
  return box;
}

async function expectErrorInShell(page: Page) {
  const alert = page.locator("main").getByRole("alert");
  await expect(alert.getByRole("heading", { level: 1 })).toHaveText("โหลดสินค้าไม่สำเร็จ");
  await expect(alert.getByText("ระบบโหลดรายการสินค้าไม่ได้ในตอนนี้ ลองอีกครั้งได้เลย")).toBeVisible();
  await expect(alert.getByRole("button", { name: RETRY, exact: true })).toBeVisible();
  await expect(page.locator("header")).toBeVisible();
  await expect(page.locator("footer")).toBeVisible();
  await expect(page.getByTestId("gallery-box")).toHaveCount(0);

  const text = await page.locator("body").innerText();
  for (const leak of ["mock upstream failure", "MOCK-BAD", "Malformed sample", "WooError", "MappingError", "9001"]) {
    expect(text).not.toContain(leak);
  }
  expect(text).not.toMatch(/^\s*at /m);
}

test("AC-018: slow product shows the skeleton in the shell, then the product replaces it", async ({ page }) => {
  await page.goto("/product/mock-slow/", { waitUntil: "commit" });
  const busy = page.locator('[aria-busy="true"]');
  await expect(busy).toBeVisible();
  await expect(page.getByTestId("skeleton-gallery")).toBeVisible();
  await expect(page.getByRole("banner")).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("กำลังโหลดสินค้า");

  await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 10000 });
  await expect(page.getByTestId("gallery-box")).toBeVisible();
  await expect(page.getByTestId("skeleton-gallery")).toHaveCount(0);
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
});

test("UX-013: the skeleton under reduced motion has every block, a status and no animation", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/product/mock-slow/", { waitUntil: "commit" });
  const busy = page.locator('[aria-busy="true"]');
  await expect(busy).toBeVisible();
  await expect(busy.getByRole("status")).toHaveText("กำลังโหลดสินค้า");
  await expect(page.getByTestId("skeleton-gallery")).toBeVisible();

  const heights = await busy.locator("div[class*='h-[50px]']").evaluateAll((els) =>
    els.map((el) => el.getBoundingClientRect().height),
  );
  expect(heights).toEqual([50, 50]);
  // breadcrumb bar, gallery, thumbnail bar, 2 title bars, price bar, 2 buttons, 3 text bars, description heading bar
  await expect(busy.locator("div[class*='bg-border']")).toHaveCount(12);

  const animationNames = await busy.locator("div[class*='animate-pulse']").evaluateAll((els) =>
    els.map((el) => getComputedStyle(el).animationName),
  );
  expect(animationNames).toEqual(["none"]);
});

for (const width of [360, 1280]) {
  test(`UX-007: at ${width} px the skeleton gallery block is square and matches the gallery box`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/product/mock-slow/", { waitUntil: "commit" });
    await expect(page.getByTestId("skeleton-gallery")).toBeVisible();
    const skeleton = await size(page, "skeleton-gallery");
    expect(Math.abs(skeleton.width - skeleton.height)).toBeLessThanOrEqual(2);

    await expect(page.getByTestId("gallery-box")).toBeVisible({ timeout: 10000 });
    const gallery = await size(page, "gallery-box");
    expect(Math.abs(skeleton.width - gallery.width)).toBeLessThanOrEqual(2);
    expect(Math.abs(skeleton.height - gallery.height)).toBeLessThanOrEqual(2);
  });
}

for (const slug of ["mock-error", "mock-malformed"]) {
  test(`AC-019, AC-021: /product/${slug}/ shows the error state inside the shell`, async ({ page }) => {
    await page.goto(`/product/${slug}/`);
    await expectErrorInShell(page);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  });
}

test("AC-020: retry requests the page again, the error shows again and the button still works", async ({ page }) => {
  const path = "/product/mock-error/";
  const documentRequests: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === path) documentRequests.push(request.resourceType());
  });

  await page.goto(path, { waitUntil: "networkidle" });
  await expectErrorInShell(page);

  const main = page.locator("main");
  for (let attempt = 1; attempt <= 2; attempt++) {
    const before = documentRequests.length;
    await main.getByRole("button", { name: RETRY, exact: true }).click();
    await expect.poll(() => documentRequests.length).toBeGreaterThan(before);
    await expect(main.getByRole("button", { name: RETRY, exact: true })).toBeVisible({ timeout: 10000 });
    await expectErrorInShell(page);
  }
});
