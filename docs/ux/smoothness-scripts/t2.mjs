import { chromium } from "playwright";
const BASE = "http://localhost:3217";
const b = await chromium.launch({ channel: "chrome" });
const ctx = await b.newContext({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const p = await ctx.newPage();
const out = [];
await p.goto(BASE + "/", { waitUntil: "networkidle" });
// Hidden cart drawer: is it reachable by keyboard / screen reader while closed?
out.push("closed drawer: " + JSON.stringify(await p.evaluate(() => { const h = [...document.querySelectorAll("h2")].find((e) => e.textContent.trim() === "ตะกร้าสินค้า"); if (!h) return null; const d = h.closest('[role="dialog"],aside,div'); let a = h; while (a && !a.hasAttribute("inert") && a.getAttribute("aria-hidden") !== "true" && !(getComputedStyle(a).visibility === "hidden")) a = a.parentElement; const r = h.getBoundingClientRect(); return { inertOrHidden: !!a, x: Math.round(r.left), visibility: getComputedStyle(h).visibility }; })));
const sec = p.locator("section", { has: p.getByRole("heading", { name: "สินค้าขายดี", exact: true }) }).first();
const add = sec.getByRole("button", { name: /หยิบใส่ตะกร้า/ }).first();
out.push("add buttons in best sellers: " + (await sec.getByRole("button", { name: /หยิบใส่ตะกร้า/ }).count()));
await add.scrollIntoViewIfNeeded();
const badge = () => p.locator('a[aria-label^="ตะกร้าสินค้า"]').first().getAttribute("aria-label");
out.push("badge before: " + (await badge()));
let t0 = Date.now();
await add.tap();
const states = [];
for (let i = 0; i < 30; i++) { await p.waitForTimeout(100); const s = await p.evaluate(() => ({ btn: document.activeElement?.textContent?.trim().slice(0, 20), drawer: [...document.querySelectorAll('[role="dialog"]')].some((d) => { const r = d.getBoundingClientRect(); return r.width > 0 && r.left < innerWidth && r.right > 0 && getComputedStyle(d).visibility !== "hidden"; }) })); states.push(s.drawer); if (s.drawer) { out.push(`drawer visible after ~${Date.now() - t0}ms`); break; } }
await p.waitForTimeout(1500);
out.push("badge after: " + (await badge()));
await p.screenshot({ path: "shots/22-home-add.png" });
// close drawer and open product page
await p.keyboard.press("Escape"); await p.waitForTimeout(500);
const card = sec.locator('a[href^="/product/"]').first();
await card.scrollIntoViewIfNeeded();
t0 = Date.now();
await card.tap();
await p.waitForURL(/\/product\//, { timeout: 30000 });
const tUrl = Date.now() - t0;
await p.getByRole("heading", { level: 1 }).first().waitFor({ state: "visible" });
out.push(`card tap -> url change ${tUrl}ms, h1 visible ${Date.now() - t0}ms`);
const ay = await p.getByRole("button", { name: /หยิบใส่ตะกร้า/ }).first().evaluate((e) => Math.round(e.getBoundingClientRect().top));
out.push(`product page add-to-cart top=${ay}px (viewport 800)`);
const stickyBuy = await p.evaluate(() => [...document.querySelectorAll("button,a")].filter((e) => /หยิบใส่ตะกร้า|ซื้อเลย/.test(e.textContent) && getComputedStyle(e.closest("div")).position === "fixed").length);
out.push("sticky buy bar on product page: " + stickyBuy);
await p.screenshot({ path: "shots/23-product-page.png" });
// back to home: is scroll position restored?
await p.evaluate(() => scrollTo(0, 0));
await p.goBack(); await p.waitForTimeout(1500);
out.push("back to home scrollY=" + (await p.evaluate(() => scrollY)));
// search on /products/ at 360
await p.goto(BASE + "/products/", { waitUntil: "networkidle" });
out.push("search input on /products/ at 360: " + (await p.locator('input[name="q"]:visible, input[type="search"]:visible').count()));
console.log(out.join("\n"));
await b.close();
