// Home page performance + layout audit at 360x800, Chrome channel, Slow-4G-ish + 4x CPU.
import { chromium } from "playwright";
import fs from "node:fs";

const BASE = process.env.BASE || "http://localhost:3217";
const out = {};
const browser = await chromium.launch({ channel: "chrome" });

async function run(label, { throttle }) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "th-TH" });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  if (throttle) {
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  }
  const bytes = { js: 0, css: 0, img: 0, font: 0, doc: 0, other: 0 };
  const imgs = [];
  cdp.on("Network.loadingFinished", () => {});
  const reqType = new Map();
  cdp.on("Network.responseReceived", (e) => reqType.set(e.requestId, { type: e.type, url: e.response.url }));
  cdp.on("Network.loadingFinished", (e) => {
    const r = reqType.get(e.requestId); if (!r) return;
    const k = r.type === "Script" ? "js" : r.type === "Stylesheet" ? "css" : r.type === "Image" ? "img" : r.type === "Font" ? "font" : r.type === "Document" ? "doc" : "other";
    bytes[k] += e.encodedDataLength;
    if (k === "img") imgs.push({ url: r.url.replace(BASE, ""), kb: Math.round(e.encodedDataLength / 1024) });
  });
  await page.addInitScript(() => {
    window.__m = { lcp: 0, lcpEl: "", cls: 0, shifts: [], longTasks: 0, tbt: 0 };
    new PerformanceObserver((l) => { for (const e of l.getEntries()) { window.__m.lcp = e.startTime; window.__m.lcpEl = e.element ? e.element.tagName + " " + (e.element.getAttribute("src") || e.element.textContent.slice(0, 40)) : e.url; } }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) { window.__m.cls += e.value; window.__m.shifts.push({ v: +e.value.toFixed(4), t: Math.round(e.startTime), src: (e.sources || []).map((s) => s.node && (s.node.id || s.node.className || s.node.nodeName)).map(String).map((x) => x.slice(0, 60)) }); } }).observe({ type: "layout-shift", buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) { window.__m.longTasks++; window.__m.tbt += Math.max(0, e.duration - 50); } }).observe({ type: "longtask", buffered: true });
  });
  const t0 = Date.now();
  await page.goto(BASE + "/", { waitUntil: "load", timeout: 120000 });
  const loadMs = Date.now() - t0;
  await page.waitForTimeout(3000);
  const nav = await page.evaluate(() => { const n = performance.getEntriesByType("navigation")[0]; const p = performance.getEntriesByName("first-contentful-paint")[0]; return { ttfb: Math.round(n.responseStart), domContentLoaded: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd), fcp: p ? Math.round(p.startTime) : null }; });
  // Scroll the whole page slowly so lazy content and shifts during scroll are recorded.
  const h = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < h; y += 600) { await page.evaluate((y) => window.scrollTo(0, y), y); await page.waitForTimeout(throttle ? 250 : 120); }
  await page.waitForTimeout(1500);
  const m = await page.evaluate(() => window.__m);
  const dom = await page.evaluate(() => ({ nodes: document.getElementsByTagName("*").length, scrollHeight: document.documentElement.scrollHeight, overflowX: document.documentElement.scrollWidth > innerWidth }));
  out[label] = { loadMs, nav, lcp: Math.round(m.lcp), lcpEl: m.lcpEl, cls: +m.cls.toFixed(4), shifts: m.shifts.slice(0, 12), longTasks: m.longTasks, tbt: Math.round(m.tbt), kb: Object.fromEntries(Object.entries(bytes).map(([k, v]) => [k, Math.round(v / 1024)])), imgCount: imgs.length, biggestImgs: imgs.sort((a, b) => b.kb - a.kb).slice(0, 8), dom };
  await ctx.close();
}

await run("fast", { throttle: false });
await run("mobile-throttled", { throttle: true });
await browser.close();
fs.writeFileSync("measure.json", JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2));
