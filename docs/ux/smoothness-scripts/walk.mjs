// Walk core shopper tasks at 360x800 and record taps, scroll distance and what happens.
import { chromium } from "playwright";
import fs from "node:fs";

const BASE = process.env.BASE || "http://localhost:3217";
const browser = await chromium.launch({ channel: "chrome" });
const res = {};
const shot = (p, n) => p.screenshot({ path: `shots/${n}.png` });
fs.mkdirSync("shots", { recursive: true });

async function newPage() {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "th-TH" });
  const page = await ctx.newPage();
  await page.goto(BASE + "/", { waitUntil: "networkidle" });
  return { ctx, page };
}

// Section map: where each h2 / region starts, in screens (800 px) from top.
{
  const { ctx, page } = await newPage();
  await shot(page, "00-first-screen");
  res.firstScreen = await page.evaluate(() => {
    const vis = [...document.querySelectorAll("a,button,h2,img")].filter((e) => { const r = e.getBoundingClientRect(); return r.top < 800 && r.bottom > 0 && r.width > 0; });
    return vis.map((e) => `${e.tagName} ${(e.getAttribute("aria-label") || e.textContent || e.getAttribute("src") || "").trim().slice(0, 50)} @${Math.round(e.getBoundingClientRect().top)}`);
  });
  res.sections = await page.evaluate(() => [...document.querySelectorAll("main h2, main section[aria-label]")].map((e) => ({ t: (e.textContent || e.getAttribute("aria-label")).trim().slice(0, 40), y: Math.round(e.getBoundingClientRect().top + scrollY), screens: +((e.getBoundingClientRect().top + scrollY) / 800).toFixed(1) })));
  res.pageHeight = await page.evaluate(() => document.documentElement.scrollHeight);
  res.cards = await page.evaluate(() => document.querySelectorAll('main a[href^="/product/"]').length);
  // Sticky header after scroll
  await page.evaluate(() => scrollTo(0, 3000)); await page.waitForTimeout(400);
  res.stickyAfterScroll = await page.evaluate(() => document.querySelector("header[data-stuck]")?.getAttribute("data-stuck"));
  await shot(page, "01-scrolled-3000");
  // Hero autoplay: does the visible slide change by itself on mobile?
  await page.evaluate(() => scrollTo(0, 0));
  const active = () => page.evaluate(() => document.querySelector('section[aria-label="แบนเนอร์โปรโมชั่น"] .swiper-slide-active a')?.getAttribute("aria-label"));
  const a1 = await active(); await page.waitForTimeout(4200); const a2 = await active();
  res.heroAutoplay = { before: a1, after4s: a2, autoplays: a1 !== a2 };
  // back-to-top control?
  res.backToTop = await page.evaluate(() => !![...document.querySelectorAll("a,button")].find((e) => /ขึ้นด้านบน|top|กลับด้านบน/i.test(e.getAttribute("aria-label") || e.textContent || "")));
  await ctx.close();
}

// T1: collect a coupon as a guest
{
  const { ctx, page } = await newPage();
  const steps = [];
  const btn = page.locator('#coupon-heading').locator("xpath=ancestor::section").getByRole("button").first();
  const y = await btn.evaluate((e) => Math.round(e.getBoundingClientRect().top + scrollY)).catch(() => null);
  steps.push(`coupon button at y=${y} (${y ? (y / 800).toFixed(1) : "?"} screens down)`);
  if (y) {
    await btn.scrollIntoViewIfNeeded(); await shot(page, "10-coupon-section");
    const label = (await btn.textContent())?.trim();
    const t0 = Date.now();
    await btn.tap();
    await page.waitForTimeout(2500);
    steps.push(`tap "${label}" -> url ${page.url().replace(BASE, "")} after ${Date.now() - t0}ms`);
    steps.push(`dialog open: ${await page.locator('[role="dialog"]:visible, dialog[open]').count()}`);
    await shot(page, "11-after-collect-tap");
  }
  res.T1_collectCoupon = steps;
  await ctx.close();
}

// T2: best seller -> product page -> add to cart
{
  const { ctx, page } = await newPage();
  const steps = [];
  const sec = page.locator("section", { has: page.getByRole("heading", { name: /ขายดี/ }) }).first();
  const card = sec.locator('a[href^="/product/"]').first();
  const y = await card.evaluate((e) => Math.round(e.getBoundingClientRect().top + scrollY)).catch(() => null);
  steps.push(`first best-seller card at y=${y} (${y ? (y / 800).toFixed(1) : "?"} screens)`);
  const cardButtons = await sec.locator("li").first().getByRole("button").evaluateAll((b) => b.map((x) => x.getAttribute("aria-label") || x.textContent.trim()));
  steps.push(`buttons on card: ${JSON.stringify(cardButtons)}`);
  await card.scrollIntoViewIfNeeded();
  let t0 = Date.now();
  await card.tap();
  await page.getByRole("heading", { level: 1 }).waitFor({ timeout: 30000 });
  steps.push(`tap card -> ${page.url().replace(BASE, "")} h1 visible after ${Date.now() - t0}ms`);
  await shot(page, "20-product-page");
  const add = page.getByRole("button", { name: /หยิบใส่ตะกร้า/ }).first();
  const ay = await add.evaluate((e) => Math.round(e.getBoundingClientRect().top)).catch(() => null);
  steps.push(`add-to-cart top on product page = ${ay}px (fold 800)`);
  if (ay !== null) {
    await add.scrollIntoViewIfNeeded();
    t0 = Date.now();
    await add.tap();
    await page.locator('[role="dialog"]:visible, aside:visible').first().waitFor({ timeout: 15000 }).catch(() => {});
    steps.push(`tap add -> feedback after ${Date.now() - t0}ms, drawer/dialog: ${await page.locator('[role="dialog"]:visible').count()}`);
    await page.waitForTimeout(1200);
    await shot(page, "21-after-add");
  }
  res.T2_bestSellerToCart = steps;
  await ctx.close();
}

// T3: find a category / brand from the menu
{
  const { ctx, page } = await newPage();
  const steps = [];
  const menuBtn = page.getByRole("button", { name: /เมนู|menu/i }).first();
  steps.push(`menu button count ${await page.getByRole("button", { name: /เมนู|menu/i }).count()}`);
  await menuBtn.tap(); await page.waitForTimeout(800);
  await shot(page, "30-menu-open");
  steps.push(`menu links: ${JSON.stringify(await page.locator('[role="dialog"] a:visible, nav:visible a').evaluateAll((a) => a.map((x) => x.textContent.trim()).filter(Boolean).slice(0, 25)))}`);
  res.T3_menu = steps;
  await ctx.close();
}

// T4: search
{
  const { ctx, page } = await newPage();
  const steps = [];
  const s = page.getByRole("button", { name: /ค้นหา/ }).first();
  const headerVisible = await s.isVisible().catch(() => false);
  steps.push(`header search button visible at 360: ${headerVisible}`);
  if (headerVisible) await s.tap(); else { await page.getByRole("button", { name: /เมนู/ }).first().tap(); steps.push("opened menu to look for search (+1 tap)"); }
  await page.waitForTimeout(800);
  const input = page.locator('input[name="q"]:visible, input[type="search"]:visible').first();
  steps.push(`search inputs visible ${await page.locator('input[name="q"]:visible').count()}`);
  steps.push(`input visible ${await input.isVisible().catch(() => false)} focused ${await input.evaluate((e) => e === document.activeElement).catch(() => false)}`);
  await input.fill("ครีม").catch(() => {});
  await page.waitForTimeout(1500);
  await shot(page, "40-search-typed");
  steps.push(`live suggestions: ${await page.locator('[role="listbox"] [role="option"], [data-testid*="suggest"] a').count()}`);
  const t0 = Date.now();
  await input.press("Enter").catch(() => {});
  await page.waitForLoadState("networkidle").catch(() => {});
  steps.push(`enter -> ${page.url().replace(BASE, "")} after ${Date.now() - t0}ms`);
  await shot(page, "41-search-results");
  res.T4_search = steps;
  await ctx.close();
}

await browser.close();
fs.writeFileSync("walk.json", JSON.stringify(res, null, 2));
console.log(JSON.stringify(res, null, 2));
