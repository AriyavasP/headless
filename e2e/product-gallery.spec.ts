import { test, expect } from "./fixtures";
import type { Locator, Page } from "@playwright/test";

const gallery = (page: Page) => page.getByRole("region", { name: "แกลเลอรีภาพสินค้า" });
const galleryBox = (page: Page) => gallery(page).getByTestId("gallery-box");
const previous = (page: Page) => gallery(page).getByRole("button", { name: "ภาพก่อนหน้า", exact: true });
const next = (page: Page) => gallery(page).getByRole("button", { name: "ภาพถัดไป", exact: true });
const thumbnail = (page: Page, n: number) =>
  gallery(page).getByRole("button", { name: `ภาพที่ ${n} จาก 4`, exact: true });
// Thumbnails reuse the same files, so slide images are looked up inside the main box only.
const slide = (page: Page, n: number) =>
  galleryBox(page).locator(`img[src="/mock/products/sample-005${n === 1 ? "" : `-${n}`}.webp"]`);

// Swiper adds this class when it initialises in the browser, i.e. once the buttons are wired up.
async function openSample005(page: Page) {
  await page.goto("/product/sample-005/");
  await expect(galleryBox(page).locator(".swiper-initialized")).toBeAttached();
}

async function box(locator: Locator) {
  const b = await locator.boundingBox();
  expect(b, "element has a box").not.toBeNull();
  return b!;
}

async function expectShowing(page: Page, n: number) {
  await expect(slide(page, n)).toBeInViewport();
  for (const other of [1, 2, 3, 4].filter((i) => i !== n)) {
    await expect(slide(page, other)).not.toBeInViewport();
  }
}

test("AC-008: four images show image 1, four named thumbnails, previous disabled and next enabled", async ({ page }) => {
  await openSample005(page);
  await expect(gallery(page)).toBeVisible();
  await expectShowing(page, 1);
  await expect(gallery(page).getByRole("button", { name: /^ภาพที่ \d+ จาก \d+$/ })).toHaveCount(4);
  for (const n of [1, 2, 3, 4]) await expect(thumbnail(page, n)).toBeVisible();
  await expect(thumbnail(page, 1)).toHaveAttribute("aria-current", "true");
  for (const n of [2, 3, 4]) await expect(thumbnail(page, n)).not.toHaveAttribute("aria-current");
  await expect(previous(page)).toBeDisabled();
  await expect(next(page)).toBeEnabled();
});

test("AC-009: next shows image 2, moves aria-current and enables previous", async ({ page }) => {
  await openSample005(page);
  await next(page).click();
  await expectShowing(page, 2);
  await expect(thumbnail(page, 2)).toHaveAttribute("aria-current", "true");
  await expect(thumbnail(page, 1)).not.toHaveAttribute("aria-current");
  await expect(previous(page)).toBeEnabled();
});

test("AC-010: thumbnail 4 shows image 4 and disables next", async ({ page }) => {
  await openSample005(page);
  await thumbnail(page, 4).click();
  await expectShowing(page, 4);
  await expect(thumbnail(page, 4)).toHaveAttribute("aria-current", "true");
  await expect(next(page)).toBeDisabled();
});

test("AC-011: a single image is shown without thumbnails or arrows", async ({ page }) => {
  await page.goto("/product/sample-001/");
  const image = galleryBox(page).locator("img");
  await expect(image).toHaveCount(1);
  await expect(image).toHaveAttribute("src", "/mock/products/sample-001.webp");
  await expect(image).toBeVisible();
  await expect(gallery(page).getByRole("button")).toHaveCount(0);
});

test("AC-022: no images shows a placeholder the size of a product image, without controls", async ({ page }) => {
  await page.goto("/product/sample-001/");
  const product = await box(galleryBox(page).locator("img"));

  await page.goto("/product/sample-004/");
  const placeholder = galleryBox(page).locator("img");
  await expect(placeholder).toHaveCount(1);
  await expect(placeholder).toHaveAttribute("src", "/mock/placeholder.svg");
  await expect(placeholder).toHaveAttribute("alt", "");
  await expect(gallery(page).getByRole("button")).toHaveCount(0);
  const b = await box(placeholder);
  expect(Math.abs(b.width - product.width)).toBeLessThanOrEqual(2);
  expect(Math.abs(b.height - product.height)).toBeLessThanOrEqual(2);
});

test("AC-027: every gallery control has its Thai accessible name", async ({ page }) => {
  await openSample005(page);
  const buttons = gallery(page).getByRole("button");
  const names = ["ภาพก่อนหน้า", "ภาพถัดไป", "ภาพที่ 1 จาก 4", "ภาพที่ 2 จาก 4", "ภาพที่ 3 จาก 4", "ภาพที่ 4 จาก 4"];
  await expect(buttons).toHaveCount(names.length);
  for (const [i, name] of names.entries()) await expect(buttons.nth(i)).toHaveAccessibleName(name);
});

test("UX-003: image 4 takes 1 tap by thumbnail and 3 taps by next", async ({ page }) => {
  await openSample005(page);
  await thumbnail(page, 4).click();
  await expectShowing(page, 4);

  await openSample005(page);
  for (const shown of [2, 3]) {
    await next(page).click();
    await expectShowing(page, shown);
  }
  await next(page).click();
  await expectShowing(page, 4);
});

test("UX-004: focus moves to the other arrow when Enter disables the focused one", async ({ page }) => {
  await openSample005(page);
  const status = gallery(page).getByRole("status");
  await next(page).focus();
  for (const n of [2, 3, 4]) {
    await page.keyboard.press("Enter");
    await expect(status).toHaveText(`ภาพที่ ${n} จาก 4`);
  }
  await expect(previous(page)).toBeFocused();
  await expect(next(page)).toBeDisabled();

  for (const n of [3, 2, 1]) {
    await page.keyboard.press("Enter");
    await expect(status).toHaveText(`ภาพที่ ${n} จาก 4`);
  }
  await expectShowing(page, 1);
  await expect(next(page)).toBeFocused();
  await expect(previous(page)).toBeDisabled();
});

test("UX-005: a polite status inside the gallery announces the shown image", async ({ page }) => {
  await openSample005(page);
  const status = gallery(page).getByRole("status");
  await expect(status).toHaveAttribute("aria-live", "polite");
  await next(page).click();
  await expectShowing(page, 2);
  await expect(status).toHaveText("ภาพที่ 2 จาก 4");
});

test("UX-006: at 360 px arrows and thumbnails are at least 44x44, thumbnails alt empty, main alt set", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await openSample005(page);
  for (const control of [previous(page), next(page), ...[1, 2, 3, 4].map((n) => thumbnail(page, n))]) {
    const b = await box(control);
    expect(b.width).toBeGreaterThanOrEqual(44);
    expect(b.height).toBeGreaterThanOrEqual(44);
  }
  for (const n of [1, 2, 3, 4]) await expect(thumbnail(page, n).locator("img")).toHaveAttribute("alt", "");
  await expect(slide(page, 1)).toHaveAttribute("alt", /\S/);
});

for (const width of [360, 1280]) {
  test(`UX-007: at ${width} px the gallery and placeholder boxes are the same square, stable while loading`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });

    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route("**/mock/products/sample-001.webp", async (route) => {
      await held;
      await route.fallback();
    });
    await page.goto("/product/sample-001/", { waitUntil: "domcontentloaded" });
    const image = galleryBox(page).locator("img");
    await expect(image).toBeAttached();
    expect(await image.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBe(0);
    const before = await box(galleryBox(page));
    release();
    await expect.poll(() => image.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
    const gallerySquare = await box(galleryBox(page));
    expect(gallerySquare.height).toBe(before.height);
    expect(Math.abs(gallerySquare.width - gallerySquare.height)).toBeLessThanOrEqual(2);

    await page.goto("/product/sample-004/");
    const placeholderSquare = await box(galleryBox(page));
    expect(Math.abs(placeholderSquare.width - placeholderSquare.height)).toBeLessThanOrEqual(2);
    expect(Math.abs(placeholderSquare.width - gallerySquare.width)).toBeLessThanOrEqual(2);
    expect(Math.abs(placeholderSquare.height - gallerySquare.height)).toBeLessThanOrEqual(2);
  });
}
