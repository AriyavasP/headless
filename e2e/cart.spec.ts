import { expect, test } from "@playwright/test";

test("cart: add, change quantity, coupon, remove, empty", async ({ page }) => {
  await page.goto("/product/sample-001/");
  await page.getByRole("button", { name: "หยิบใส่ตะกร้า", exact: true }).click();
  await expect(page.getByRole("banner").getByRole("link", { name: "ตะกร้าสินค้า 1 ชิ้น" })).toBeVisible();

  await page.getByRole("link", { name: "ดูตะกร้าสินค้า" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "ตะกร้าสินค้า" })).toBeVisible();
  const items = page.getByRole("region", { name: "รายการสินค้า" });
  await expect(items.getByRole("listitem")).toHaveCount(1);

  await page.getByRole("button", { name: /^เพิ่มจำนวน/ }).click();
  await expect(items.getByText("฿3,580.00")).toBeVisible();
  await expect(page.getByRole("banner").getByRole("link", { name: "ตะกร้าสินค้า 2 ชิ้น" })).toBeVisible();

  await page.getByLabel("โค้ดส่วนลด").fill("WRONG");
  await page.getByRole("button", { name: "ใช้โค้ด" }).click();
  await expect(page.getByText("โค้ดส่วนลดไม่ถูกต้อง")).toBeVisible();

  await page.getByLabel("โค้ดส่วนลด").fill("MOCK10");
  await page.getByRole("button", { name: "ใช้โค้ด" }).click();
  await expect(page.getByText("฿3,222.00")).toBeVisible();

  await page.reload();
  await expect(page.getByText("฿3,222.00")).toBeVisible();

  await page.getByRole("button", { name: /^ลบสินค้า/ }).click();
  await expect(page.getByText("ตะกร้าสินค้ายังว่างอยู่")).toBeVisible();
  await expect(page.getByRole("banner").getByRole("link", { name: "ตะกร้าสินค้า 0 ชิ้น" })).toBeVisible();
});

test("cart: add from a product card at 360 px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  const add = page.getByRole("button", { name: /^หยิบใส่ตะกร้า / }).filter({ visible: true }).first();
  await add.scrollIntoViewIfNeeded();
  await add.click();
  await expect(page.getByRole("banner").getByRole("link", { name: "ตะกร้าสินค้า 1 ชิ้น" })).toBeVisible();
});
