import { test, expect } from "./fixtures";

test("UX-011: the three bar controls are at least 44x44 at 360 px", async ({ page }) => {
  await page.goto("/nothing/");
  for (const name of ["ข้อความก่อนหน้า", "ข้อความถัดไป", "ปิดประกาศ"]) {
    const box = await page.getByRole("button", { name, exact: true }).boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(44);
    expect(box?.height).toBeGreaterThanOrEqual(44);
  }
});
