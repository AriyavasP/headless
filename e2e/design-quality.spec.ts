import { test, expect, gotoProduct } from "./fixtures";
import type { Page } from "@playwright/test";

type Box = { w: number; h: number };
type Point = { x: number; y: number };

async function waitForShell(page: Page) {
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator(".swiper").first()).toHaveClass(/swiper-backface-hidden/);
}

// Holds every request that matches until release() is called; then they go on to the host guard.
async function hold(page: Page, match: (path: string) => boolean) {
  let release = () => {};
  const released = new Promise<void>((resolve) => (release = resolve));
  const held: string[] = [];
  await page.route(
    (url) => match(url.pathname),
    async (route) => {
      held.push(route.request().url());
      await released;
      await route.fallback();
    },
  );
  return { held, release };
}

// Document-relative position of the visible h1, so scrolling does not count as movement.
async function h1Position(page: Page): Promise<Point> {
  return page.getByRole("heading", { level: 1 }).evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.x + window.scrollX, y: r.y + window.scrollY };
  });
}

// ---------------------------------------------------------------------------------------------
// UX-003: every visible text element against its effective background.

type Contrast = { label: string; ratio: number; min: number; fg: string; bg: string };
type Sweep = { checked: Contrast[]; failing: Contrast[]; unknownBackground: string[]; regions: Record<string, number> };

async function contrastSweep(page: Page): Promise<Sweep> {
  return page.evaluate(() => {
    type Rgba = [number, number, number, number];
    type Contrast = { label: string; ratio: number; min: number; fg: string; bg: string };

    const parse = (c: string): Rgba => {
      const n = (c.match(/[\d.]+/g) ?? []).map(Number);
      return [n[0] ?? 0, n[1] ?? 0, n[2] ?? 0, n[3] ?? 1];
    };
    const over = (top: Rgba, below: Rgba): Rgba => {
      const a = top[3];
      return [top[0] * a + below[0] * (1 - a), top[1] * a + below[1] * (1 - a), top[2] * a + below[2] * (1 - a), 1];
    };
    const lum = (c: Rgba) => {
      const [r, g, b] = c.slice(0, 3).map((v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const rgb = (c: Rgba) => `rgb(${c.slice(0, 3).map(Math.round).join(", ")})`;

    const checked: Contrast[] = [];
    const unknownBackground: string[] = [];
    const regions: Record<string, number> = { footer: 0, results: 0, breadcrumb: 0, struck: 0 };

    for (const el of document.body.querySelectorAll<HTMLElement>("*")) {
      if (el.closest("svg, script, style, noscript")) continue;
      const ownText = [...el.childNodes]
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent ?? "")
        .join("")
        .trim();
      if (!ownText) continue;
      const r = el.getBoundingClientRect();
      // sr-only texts are 1 px boxes: not visible text.
      if (r.width <= 1 || r.height <= 1) continue;
      if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;

      const style = getComputedStyle(el);
      const label = `${el.tagName.toLowerCase()} "${ownText.replace(/\s+/g, " ").slice(0, 40)}"`;

      // Background layers from the element outwards, up to the first opaque one; the canvas is white.
      const layers: Rgba[] = [];
      let opacity = 1;
      let image = false;
      for (let p: HTMLElement | null = el; p; p = p.parentElement) {
        const s = getComputedStyle(p);
        if (s.backgroundImage !== "none") image = true;
        const bg = parse(s.backgroundColor);
        if (bg[3] > 0) layers.push(bg);
        if (bg[3] >= 1) break;
        opacity *= Number(s.opacity);
      }
      if (image) {
        unknownBackground.push(label);
        continue;
      }
      let bg: Rgba = [255, 255, 255, 1];
      for (const layer of layers.reverse()) bg = over(layer, bg);
      const color = parse(style.color);
      const fg = over([color[0], color[1], color[2], color[3] * opacity * Number(style.opacity)], bg);

      const [hi, lo] = [lum(fg), lum(bg)].sort((a, b) => b - a);
      const ratio = (hi + 0.05) / (lo + 0.05);
      const min = parseFloat(style.fontSize) >= 24 ? 3 : 4.5;
      checked.push({ label, ratio: Math.round(ratio * 100) / 100, min, fg: rgb(fg), bg: rgb(bg) });

      if (el.closest("footer")) regions.footer++;
      if (/^แสดง \d+ จาก \d+ รายการ$/.test(ownText)) regions.results++;
      if (el.closest('nav[aria-label="เส้นทางนำทาง"]')) regions.breadcrumb++;
      if (el.closest("del")) regions.struck++;
    }

    return { checked, failing: checked.filter((c) => c.ratio < c.min), unknownBackground, regions };
  });
}

const contrastPages: { path: string; product?: boolean; must: string[] }[] = [
  { path: "/products/", must: ["footer", "results", "struck"] },
  { path: "/product/sample-002/", product: true, must: ["footer", "breadcrumb", "struck"] },
  { path: "/product/sample-006/", product: true, must: ["footer", "breadcrumb", "struck"] },
  { path: "/product-category/mock-error/", must: ["footer"] },
  { path: "/nothing/", must: ["footer"] },
];

for (const { path, product, must } of contrastPages) {
  test(`UX-003: ${path} at 360, every visible text is at least 4.5:1 (3:1 from 24 px)`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    if (product) await gotoProduct(page, path);
    else await page.goto(path);
    await waitForShell(page);

    const sweep = await contrastSweep(page);
    expect(sweep.checked.length).toBeGreaterThan(10);
    expect(sweep.unknownBackground, "text over a background image cannot be measured").toEqual([]);
    for (const region of must) expect(sweep.regions[region], `${region} texts checked`).toBeGreaterThan(0);
    expect(sweep.failing, "text below the contrast minimum").toEqual([]);
  });
}

// ---------------------------------------------------------------------------------------------
// UX-004: square image boxes before and after the photos, layout shift and h1 movement on Fast 3G.

// Chrome DevTools' "Fast 3G" preset.
const FAST_3G = { offline: false, latency: 562.5, downloadThroughput: (1.6 * 1024 * 1024 * 0.9) / 8, uploadThroughput: (750 * 1024 * 0.9) / 8 };

const shiftPages = [
  { path: "/products/", boxes: "main a[href^='/product/'] img" },
  { path: "/product/sample-001/", boxes: "[data-testid=gallery-box]" },
];

for (const { path, boxes } of shiftPages) {
  test(`UX-004: ${path} at 360 on Fast 3G, image boxes stay square, shift at most 0.02, h1 moves at most 2 px`, async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width: 360, height: 800 });
    await page.addInitScript(() => {
      const w = window as unknown as { __shift: number };
      w.__shift = 0;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
          if (!entry.hadRecentInput) w.__shift += entry.value;
        }
      }).observe({ type: "layout-shift", buffered: true });
    });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", FAST_3G);
    const photos = await hold(page, (p) => p.startsWith("/mock/"));

    try {
      // The load event waits for the held photos, so only wait for the document and the visible h1.
      await page.goto(path, { waitUntil: "domcontentloaded" });
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const h1Before = await h1Position(page);

      const measure = () =>
        page.locator(boxes).evaluateAll((els) =>
          els.map((el) => {
            const r = el.getBoundingClientRect();
            return { w: r.width, h: r.height };
          }),
        );
      const before: Box[] = await measure();
      expect(before.length).toBeGreaterThan(0);
      const pending = await page.locator(`${boxes}, ${boxes} img`).evaluateAll((els) =>
        els.filter((el): el is HTMLImageElement => el instanceof HTMLImageElement && el.naturalWidth === 0).length,
      );
      expect(pending, "photos still loading when the boxes are first measured").toBeGreaterThan(0);
      for (const b of before) {
        expect(b.w).toBeGreaterThan(100);
        expect(Math.abs(b.w - b.h), `box ${b.w} x ${b.h} is square before the photo`).toBeLessThanOrEqual(1);
      }

      photos.release();
      // Bring every lazy photo into range and wait until it has arrived.
      for (const img of await page.locator(`${boxes}, ${boxes} img`).all()) {
        if (!(await img.evaluate((el) => el instanceof HTMLImageElement))) continue;
        await img.evaluate((el) => el.scrollIntoView({ block: "center" }));
        await expect.poll(() => img.evaluate((el) => (el as HTMLImageElement).complete && (el as HTMLImageElement).naturalWidth > 0), { timeout: 30000 }).toBe(true);
      }
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));

      const after: Box[] = await measure();
      expect(after.length).toBe(before.length);
      after.forEach((b, i) => {
        expect(Math.abs(b.w - before[i].w), `box ${i} width after the photo`).toBeLessThanOrEqual(0.5);
        expect(Math.abs(b.h - before[i].h), `box ${i} height after the photo`).toBeLessThanOrEqual(0.5);
      });

      const h1After = await h1Position(page);
      expect(Math.abs(h1After.x - h1Before.x), "h1 horizontal move").toBeLessThanOrEqual(2);
      expect(Math.abs(h1After.y - h1Before.y), "h1 vertical move").toBeLessThanOrEqual(2);

      const shift = await page.evaluate(() => (window as unknown as { __shift: number }).__shift);
      expect(shift, "layout shift score").toBeLessThanOrEqual(0.02);
    } finally {
      photos.release();
    }
  });
}

// ---------------------------------------------------------------------------------------------
// UX-009: fonts blocked at 320, nothing clipped in the fallback, h1 steady when the fonts arrive.

async function clipped(page: Page) {
  return page.evaluate(() => {
    const out: string[] = [];
    const cardTitles = [...document.querySelectorAll<HTMLElement>("main a[href^='/product/'] > span:first-of-type")];
    const others = [...document.querySelectorAll<HTMLElement>("h1, h2, h3, h4, h5, h6, button, [role=button]")];
    for (const el of [...cardTitles, ...others]) {
      const r = el.getBoundingClientRect();
      if (r.width <= 1 || r.height <= 1) continue;
      if (!el.checkVisibility({ visibilityProperty: true })) continue;
      const s = getComputedStyle(el);
      if (s.display === "inline") continue;
      const label = `${el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 40)}"`;
      if (el.scrollWidth > el.clientWidth + 1) out.push(`${label} width ${el.scrollWidth} > ${el.clientWidth}`);
      // 2 px slack: Thai glyph boxes reach about 1.6 px past the 1.4 heading line box in both the web and the
      // fallback font (h1 38 vs 36.4) without being cut; a wrapped extra line overflows by a whole line.
      const clamped = s.webkitLineClamp !== "none" && s.webkitLineClamp !== "";
      if (!clamped && el.scrollHeight > el.clientHeight + 2) out.push(`${label} height ${el.scrollHeight} > ${el.clientHeight}`);
    }
    return { out, cards: cardTitles.length, checked: cardTitles.length + others.length };
  });
}

for (const path of ["/products/", "/product/sample-001/"]) {
  test(`UX-009: ${path} at 320 with the fonts blocked reads in the fallback, h1 steady when they arrive`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    // next/font serves the three families from the app's own host; block those files, not foreign requests.
    const fonts = await hold(page, (p) => p.startsWith("/_next/static/media/") && p.endsWith(".woff2"));

    try {
      // Preloaded fonts hold back the load event, so wait for the document and the visible h1 only.
      await page.goto(path, { waitUntil: "domcontentloaded" });
      await waitForShell(page);
      expect(fonts.held.length, "font requests blocked").toBeGreaterThan(0);
      const loaded = await page.evaluate(() => [...document.fonts].filter((f) => f.status === "loaded" && !/fallback/i.test(f.family)).map((f) => f.family));
      expect(loaded, "web fonts loaded although blocked").toEqual([]);

      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
      const result = await clipped(page);
      if (path === "/products/") expect(result.cards).toBeGreaterThan(0);
      expect(result.checked).toBeGreaterThan(0);
      expect(result.out, "clipped titles, labels or headings in the fallback font").toEqual([]);
      const h1Before = await h1Position(page);

      fonts.release();
      await expect
        .poll(() => page.evaluate(() => [...document.fonts].some((f) => f.status === "loaded" && !/fallback/i.test(f.family))))
        .toBe(true);
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));

      const h1After = await h1Position(page);
      expect(Math.abs(h1After.x - h1Before.x), "h1 horizontal move").toBeLessThanOrEqual(2);
      expect(Math.abs(h1After.y - h1Before.y), "h1 vertical move").toBeLessThanOrEqual(2);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    } finally {
      fonts.release();
    }
  });
}
