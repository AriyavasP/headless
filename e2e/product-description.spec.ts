import { test, expect, gotoProduct } from "./fixtures";
import type { Locator, Page } from "@playwright/test";

const shortText = (page: Page) => page.locator("#short-description");
const toggle = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

async function heights(locator: Locator) {
  return locator.evaluate((el) => ({ visible: el.clientHeight, full: el.scrollHeight }));
}

test("AC-013: sample-005 short description is collapsed with a ดูเพิ่มเติม button", async ({ page }) => {
  await gotoProduct(page, "/product/sample-005/");
  const { visible, full } = await heights(shortText(page));
  expect(visible).toBeLessThan(full);
  await expect(toggle(page, "ดูเพิ่มเติม")).toHaveAttribute("aria-expanded", "false");
});

test("AC-014 and AC-015: the toggle expands and collapses the text", async ({ page }) => {
  await gotoProduct(page, "/product/sample-005/");
  await toggle(page, "ดูเพิ่มเติม").click();
  const open = await heights(shortText(page));
  expect(open.visible).toBe(open.full);
  await expect(toggle(page, "ดูน้อยลง")).toHaveAttribute("aria-expanded", "true");

  await toggle(page, "ดูน้อยลง").click();
  const closed = await heights(shortText(page));
  expect(closed.visible).toBeLessThan(closed.full);
  await expect(toggle(page, "ดูเพิ่มเติม")).toHaveAttribute("aria-expanded", "false");
});

test("UX-008: collapsed at most 4 lines, button at least 44 px high, focus stays on the button", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await gotoProduct(page, "/product/sample-005/");
  const lineHeight = await shortText(page).evaluate((el) => parseFloat(getComputedStyle(el).lineHeight));
  const { visible } = await heights(shortText(page));
  // line-clamp counts the 12 px gap between paragraphs (mt-3) inside the 4 lines; sample-005 clamps across two paragraphs.
  expect(visible).toBeLessThanOrEqual(4 * lineHeight + 12 + 2);
  // The box is clipped at 4 lines + one 12 px gap, so no part of a fifth line shows.
  await expect(shortText(page)).toHaveCSS("overflow", "hidden");
  expect(visible).toBeLessThanOrEqual(4 * lineHeight + 12);

  const button = toggle(page, "ดูเพิ่มเติม");
  const box = await button.boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(44);

  await button.focus();
  await page.keyboard.press("Enter");
  await expect(toggle(page, "ดูน้อยลง")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(toggle(page, "ดูเพิ่มเติม")).toBeFocused();
});

test("AC-012: sample-001 has no ดูเพิ่มเติม button", async ({ page }) => {
  await gotoProduct(page, "/product/sample-001/");
  await expect(page.getByRole("button", { name: "ดูเพิ่มเติม" })).toHaveCount(0);
});
