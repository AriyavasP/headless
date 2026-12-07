import { test, expect } from "./fixtures";
import type { Locator, Page } from "@playwright/test";

type Size = { width: number; height: number };
const DESKTOP: Size = { width: 1280, height: 800 };
const PHONE: Size = { width: 360, height: 800 };

const QUESTIONS = [
  "สามารถชำระเงินปลายทางได้หรือไม่ ?",
  "ช่องทางการชำระเงินมีอะไรบ้าง ?",
  "อยู่ต่างประเทศจัดส่งหรือไม่ ?",
  "ระยะเวลาในการจัดส่งใช้เวลากี่วัน ?",
];
const ANSWER_STARTS = [
  "สามารถชำระเงินปลายทางได้ทั่วประเทศไทย",
  "ลูกค้าสามารถเลือกวิธีการชำระเงินที่สะดวก",
  "เรามีบริการจัดส่งไปยังต่างประเทศ",
  "กรุงเทพฯ และ ปริมณฑล",
];
const WHY_US = [
  { title: "ส่งฟรีทั่วประเทศไทย", text: "ส่งฟรีทุกคำสั่งซื้อในประเทศ" },
  { title: "ปลอดภัยทุกขั้นตอน", text: "สินค้าสะอาดจนถึงมือคุณ" },
  { title: "ของแท้ 100%", text: "มั่นใจได้สินค้าคุณภาพ" },
];

// The h1 is hidden on `/`: the product sections stream in behind skeletons, so wait for all seven carousels.
async function gotoHome(page: Page, size: Size = DESKTOP) {
  await page.setViewportSize(size);
  await page.goto("/");
  await expect(page.getByRole("link", { name: /^ช้อปเลย/ }).first()).toBeVisible();
  await expect(page.locator("#contact-heading")).toBeVisible();
  await expect(page.getByTestId("skeleton-card")).toHaveCount(0);
  await expect(page.locator("main").getByRole("button", { name: /^ถัดไป/ })).toHaveCount(7);
  await page.waitForLoadState("load");
}

// The footer has its own contact h2, so every region is looked up inside main.
const region = (page: Page, name: string) => page.locator("main").getByRole("region", { name, exact: true });
const summaries = (faq: Locator) => faq.locator("summary");
const answer = (faq: Locator, i: number) => faq.locator("details").nth(i).locator("p");
const plusIcon = (faq: Locator, i: number) => summaries(faq).nth(i).locator("svg").first();
const minusIcon = (faq: Locator, i: number) => summaries(faq).nth(i).locator("svg").last();

for (const [name, size] of [["360", PHONE], ["1280", DESKTOP]] as const) {
  test.describe(`FAQ at ${name}`, () => {
    test(`AC-018: four questions are shown and all four answers are hidden at ${name}`, async ({ page }) => {
      await gotoHome(page, size);
      const faq = region(page, "คำถามที่พบบ่อย");
      await expect(summaries(faq)).toHaveCount(4);
      for (let i = 0; i < 4; i++) {
        await expect(summaries(faq).nth(i)).toBeVisible();
        await expect(summaries(faq).nth(i)).toContainText(QUESTIONS[i]);
        await expect(answer(faq, i)).toBeHidden();
        await expect(plusIcon(faq, i)).toBeVisible();
        await expect(minusIcon(faq, i)).toBeHidden();
      }
    });

    test(`AC-019 / UX-009: click, click, Space keep answers 1, 2, 3 open; mark, focus and scroll hold at ${name}`, async ({ page }) => {
      await gotoHome(page, size);
      const faq = region(page, "คำถามที่พบบ่อย");
      await summaries(faq).first().scrollIntoViewIfNeeded();
      for (let i = 0; i < 4; i++) {
        const h = (await summaries(faq).nth(i).boundingBox())!.height;
        expect(h, `row ${i + 1} height`).toBeGreaterThanOrEqual(44);
      }

      // Activating a question must not move the page: each row is scrolled into view first, then the scroll
      // position is compared before and after the activation.
      const scrollY = () => page.evaluate(() => window.scrollY);
      await summaries(faq).nth(0).scrollIntoViewIfNeeded();
      const before0 = await scrollY();
      await summaries(faq).nth(0).click();
      expect(await scrollY(), "scroll after the first click").toBe(before0);
      await expect(answer(faq, 0)).toBeVisible();
      await expect(answer(faq, 0)).toContainText(ANSWER_STARTS[0]);
      await expect(plusIcon(faq, 0)).toBeHidden();
      await expect(minusIcon(faq, 0)).toBeVisible();
      await expect(summaries(faq).nth(0)).toBeFocused();

      await summaries(faq).nth(1).scrollIntoViewIfNeeded();
      const before1 = await scrollY();
      await summaries(faq).nth(1).click();
      expect(await scrollY(), "scroll after the second click").toBe(before1);
      await expect(answer(faq, 1)).toBeVisible();
      await expect(answer(faq, 0), "first answer stays open").toBeVisible();
      await expect(summaries(faq).nth(1)).toBeFocused();

      await summaries(faq).nth(2).scrollIntoViewIfNeeded();
      await summaries(faq).nth(2).focus();
      const before2 = await scrollY();
      await page.keyboard.press("Space");
      expect(await scrollY(), "scroll after Space").toBe(before2);
      await expect(answer(faq, 2)).toBeVisible();
      await expect(answer(faq, 0)).toBeVisible();
      await expect(answer(faq, 1)).toBeVisible();
      await expect(answer(faq, 3)).toBeHidden();
      await expect(summaries(faq).nth(2)).toBeFocused();
      await expect(minusIcon(faq, 2)).toBeVisible();
      await expect(plusIcon(faq, 2)).toBeHidden();
    });

    test(`AC-019: Enter on a question shows its answer at ${name}`, async ({ page }) => {
      await gotoHome(page, size);
      const faq = region(page, "คำถามที่พบบ่อย");
      await summaries(faq).nth(3).focus();
      await page.keyboard.press("Enter");
      await expect(answer(faq, 3)).toBeVisible();
      await expect(answer(faq, 3)).toContainText(ANSWER_STARTS[3]);
      await expect(answer(faq, 0)).toBeHidden();
    });
  });
}

for (const [name, size] of [["360", PHONE], ["1280", DESKTOP]] as const) {
  test(`AC-020: three why-us items, each with a title and a one-line description at ${name}`, async ({ page }) => {
    await gotoHome(page, size);
    const items = region(page, "ทำไมต้องซื้อกับเรา ?").getByRole("listitem");
    await expect(items).toHaveCount(3);
    for (let i = 0; i < 3; i++) {
      const item = items.nth(i);
      await expect(item.getByRole("heading", { level: 3 })).toHaveText(WHY_US[i].title);
      const text = item.locator("p");
      await expect(text).toHaveText(WHY_US[i].text);
      const { height, line } = await text.evaluate((el) => ({
        height: el.getBoundingClientRect().height,
        line: parseFloat(getComputedStyle(el).lineHeight),
      }));
      expect(height, "description fits one line").toBeLessThanOrEqual(line + 1);
    }
  });
}

test("AC-021: company name, address, tel and mailto links and social links equal the footer data", async ({ page }) => {
  await gotoHome(page, DESKTOP);
  const contact = region(page, "ติดต่อเรา");
  await expect(contact.getByText("บริษัท 1577 อินฟินิท จำกัด", { exact: true })).toBeVisible();
  await expect(contact.getByText("เลขที่ 111 ถนนประเสริฐมนูกิจ แขวงคลองกุ่ม เขตบึงกุ่ม กรุงเทพมหานคร 10240", { exact: true })).toBeVisible();
  await expect(contact.getByRole("link", { name: "Contact Center Number 1577", exact: true })).toHaveAttribute("href", "tel:1577");
  await expect(contact.getByRole("link", { name: "info@1577shop.co.th", exact: true })).toHaveAttribute("href", "mailto:info@1577shop.co.th");
  await expect(contact.getByRole("link", { name: "LINE", exact: true })).toHaveAttribute("href", "https://lin.ee/lIky2zN");
  await expect(contact.getByRole("link", { name: "Facebook", exact: true })).toHaveAttribute("href", "https://www.facebook.com/1577shop");
  await expect(contact.getByRole("link", { name: "Instagram", exact: true })).toHaveAttribute("href", "https://www.instagram.com/1577shop_official");
  await expect(contact.getByRole("link", { name: "TikTok", exact: true })).toHaveAttribute("href", "https://www.tiktok.com/@1577shop");
  await expect(contact.getByRole("link")).toHaveCount(6);
});
