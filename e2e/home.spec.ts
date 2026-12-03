import { test, expect } from "./fixtures";
import type { Page } from "@playwright/test";

const TITLE = "1577shop | ผลิตภัณฑ์เพื่อสุขภาพและความงาม";
const H2_ORDER = [
  "สินค้าขายดี",
  "เลือกช้อปผ่านหมวดหมู่",
  "สินค้าบำรุงผิว",
  "สินค้าเพื่อสุขภาพ",
  "สินค้าอาหารเสริม",
  "คำถามที่พบบ่อย",
  "ทำไมต้องซื้อกับเรา ?",
  "ช่องทางการติดต่อ",
];

// The home page has no h1 to wait for (it is hidden): the first hero link marks the page as rendered.
async function gotoHome(page: Page, path = "/") {
  await page.goto(path);
  await expect(page.getByRole("link", { name: /^ช้อปเลย/ }).first()).toBeVisible();
  await expect(page.locator("#contact-heading")).toBeVisible();
}

async function h2Texts(page: Page) {
  return (await page.locator("main h2").allInnerTexts()).map((t) => t.trim());
}

test("AC-001/005: GET / and GET /?foo=bar are 200 without Location, twice, same headings", async ({ request }) => {
  for (let i = 0; i < 2; i++) {
    const r = await request.get("/", { maxRedirects: 0 });
    expect(r.status()).toBe(200);
    expect(r.headers()["location"]).toBeUndefined();
  }
  const plain = await request.get("/", { maxRedirects: 0 });
  const query = await request.get("/?foo=bar", { maxRedirects: 0 });
  expect(query.status()).toBe(200);
  expect(query.headers()["location"]).toBeUndefined();
  const headings = (html: string) => [...html.matchAll(/<h2[^>]*>(.*?)<\/h2>/gs)].map((m) => m[1].replace(/<[^>]+>/g, "").trim());
  const fromPlain = headings(await plain.text());
  expect(fromPlain.length).toBeGreaterThanOrEqual(H2_ORDER.length);
  expect(headings(await query.text())).toEqual(fromPlain);
});

test("AC-001: title, one visually hidden h1 with the shop name", async ({ page }) => {
  await gotoHome(page);
  await expect(page).toHaveTitle(TITLE);
  const h1 = page.locator("main h1");
  await expect(h1).toHaveCount(1);
  await expect(h1).toHaveText("1577shop");
  const box = await h1.boundingBox();
  expect(box === null || (box.width <= 1 && box.height <= 1)).toBe(true);
});

test("AC-002: header current-page cue, banner and footer present", async ({ page }) => {
  await gotoHome(page);
  const header = page.getByRole("banner");
  await expect(header).toBeVisible();
  await expect(header.getByRole("link", { name: "หน้าแรก" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("contentinfo")).toBeVisible();
  await expect(page.getByRole("region", { name: "แบนเนอร์โปรโมชั่น" })).toBeVisible();
});

test("AC-003: section headings in order, hero cards have none", async ({ page }) => {
  await gotoHome(page);
  expect(await h2Texts(page)).toEqual(H2_ORDER);
  // The three hero cards come first, then the banner region: both sit above the best-sellers heading.
  const heroTop = (await page.getByRole("link", { name: /^ช้อปเลย/ }).first().boundingBox())!.y;
  const bannerTop = (await page.getByRole("region", { name: "แบนเนอร์โปรโมชั่น" }).boundingBox())!.y;
  const bestTop = (await page.locator("main").getByRole("heading", { level: 2, name: "สินค้าขายดี" }).boundingBox())!.y;
  expect(heroTop).toBeLessThan(bannerTop);
  expect(bannerTop).toBeLessThan(bestTop);
});

test("AC-004: a context with no cookies sees the whole page", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL });
  const page = await context.newPage();
  expect(await context.cookies()).toEqual([]);
  await gotoHome(page);
  expect(await h2Texts(page)).toEqual(H2_ORDER);
  await expect(page.locator("main").locator("a[href^='/product/']").first()).toBeVisible();
  await context.close();
});

test("page has no console error", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  await gotoHome(page);
  expect(errors).toEqual([]);
});

test("UX-001: first screen at 360", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await gotoHome(page);
  const links = page.getByRole("link", { name: /^ช้อปเลย/ });
  const pill = links.first().getByText("ช้อปเลย", { exact: true });
  const pillBox = (await pill.boundingBox())!;
  expect(pillBox.y).toBeGreaterThanOrEqual(0);
  expect(pillBox.y + pillBox.height).toBeLessThanOrEqual(800);
  const third = (await links.nth(2).boundingBox())!;
  expect(third.y + third.height).toBeLessThanOrEqual(900);
  const best = (await page.locator("main").getByRole("heading", { level: 2, name: "สินค้าขายดี" }).boundingBox())!;
  expect(best.y).toBeLessThanOrEqual(1600);
});

test("UX-001: first screen at 1280", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await gotoHome(page);
  const links = page.getByRole("link", { name: /^ช้อปเลย/ });
  for (let i = 0; i < 3; i++) {
    const box = (await links.nth(i).boundingBox())!;
    expect(box.y, `hero card ${i} top`).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height, `hero card ${i} bottom`).toBeLessThanOrEqual(800);
  }
  const banner = (await page.getByRole("region", { name: "แบนเนอร์โปรโมชั่น" }).boundingBox())!;
  expect(banner.y).toBeLessThan(800);
  const best = (await page.locator("main").getByRole("heading", { level: 2, name: "สินค้าขายดี" }).boundingBox())!;
  expect(best.y).toBeLessThanOrEqual(1600);
});
