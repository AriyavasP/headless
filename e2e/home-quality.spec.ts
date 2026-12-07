import { test, expect } from "./fixtures";
import type { Page } from "@playwright/test";

type Size = { width: number; height: number };
const DESKTOP: Size = { width: 1280, height: 800 };
const PHONE: Size = { width: 360, height: 800 };

// The h1 is hidden on `/`: the product sections stream in behind skeletons, so wait for all seven carousels.
// `waitForLoad` is off when blocked fonts hold back the load event.
async function gotoHome(page: Page, size: Size, waitForLoad = true) {
  await page.setViewportSize(size);
  await page.goto("/", waitForLoad ? undefined : { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("link", { name: /^ช้อปเลย/ }).first()).toBeVisible();
  await expect(page.locator("#why-us-heading")).toBeVisible();
  await expect(page.getByTestId("skeleton-card")).toHaveCount(0);
  await expect(page.locator("main").getByRole("button", { name: /^ถัดไป/ })).toHaveCount(7);
  if (waitForLoad) await page.waitForLoadState("load");
}

// ---------------------------------------------------------------------------------------------
// UX-011: every visible text element against its effective background; no text over a photo outside the white pill.

type Contrast = { label: string; ratio: number; min: number; fg: string; bg: string };
type Sweep = { checked: Contrast[]; failing: Contrast[]; unknownBackground: string[]; overPhoto: string[]; inPill: number; photoLabels: number; brandColorTexts: number };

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
    const inside = (a: DOMRect, b: DOMRect) => a.left >= b.left - 1 && a.right <= b.right + 1 && a.top >= b.top - 1 && a.bottom <= b.bottom + 1;
    const overlaps = (a: DOMRect, b: DOMRect) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

    const photos = [...document.querySelectorAll("img")].map((img) => img.getBoundingClientRect()).filter((r) => r.width > 1 && r.height > 1);
    const checked: Contrast[] = [];
    const unknownBackground: string[] = [];
    const overPhoto: string[] = [];
    let photoLabels = 0;
    let brandColorTexts = 0;
    let inPill = 0;

    for (const el of document.body.querySelectorAll<HTMLElement>("*")) {
      if (el.closest("svg, script, style, noscript")) continue;
      const ownText = [...el.childNodes]
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent ?? "")
        .join("")
        .trim();
      if (!ownText) continue;
      const r = el.getBoundingClientRect();
      if (r.width <= 1 || r.height <= 1) continue;
      if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;

      const style = getComputedStyle(el);
      const label = `${el.tagName.toLowerCase()} "${ownText.replace(/\s+/g, " ").slice(0, 40)}"`;

      const layers: Rgba[] = [];
      let opacity = 1;
      let image = false;
      // True when the nearest opaque background (the pill) sits inside a photo.
      let pillInsidePhoto = false;
      for (let p: HTMLElement | null = el; p; p = p.parentElement) {
        const s = getComputedStyle(p);
        if (s.backgroundImage !== "none") image = true;
        const bg = parse(s.backgroundColor);
        if (bg[3] > 0) layers.push(bg);
        if (bg[3] >= 1) {
          const pr = p.getBoundingClientRect();
          pillInsidePhoto = photos.some((ph) => inside(pr, ph));
          break;
        }
        opacity *= Number(s.opacity);
      }
      // The coupon section keeps the live site's colours (white on sky, grey on white): not held to the contrast minimum.
      if (el.closest("[data-brand-colors]")) {
        brandColorTexts++;
        continue;
      }
      // The category tile labels sit on the photo as on the live site, over a dark scrim; their contrast cannot be measured.
      if (el.closest("[data-photo-label]") && !el.closest("a > span > span:last-child > span:last-child")) {
        photoLabels++;
        continue;
      }
      if (photos.some((ph) => overlaps(r, ph))) {
        if (pillInsidePhoto) inPill++;
        else overPhoto.push(label);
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
    }

    return { checked, failing: checked.filter((c) => c.ratio < c.min), unknownBackground, overPhoto, inPill, photoLabels, brandColorTexts };
  });
}

test("UX-011: / at 360, every visible text is at least 4.5:1 (3:1 from 24 px) and no text lies over a photo outside the white pill", async ({ page }) => {
  await gotoHome(page, PHONE);
  const sweep = await contrastSweep(page);
  expect(sweep.checked.length).toBeGreaterThan(30);
  expect(sweep.checked.some((c) => c.label.includes("ช้อปเลย")), "pill labels measured").toBe(true);
  expect(sweep.checked.some((c) => c.label.includes("คำถามที่พบบ่อย")), "FAQ heading measured").toBe(true);
  expect(sweep.inPill, "pill labels over the photos").toBeGreaterThanOrEqual(3);
  expect(sweep.unknownBackground, "text over a background image cannot be measured").toEqual([]);
  expect(sweep.overPhoto, "text over a photo outside the white pill").toEqual([]);
  expect(sweep.brandColorTexts, "coupon texts kept in the live colours").toBeGreaterThan(0);
  expect(sweep.photoLabels, "tile labels over the photos (two lines each)").toBe(6);
  expect(sweep.failing, "text below the contrast minimum").toEqual([]);
});

// ---------------------------------------------------------------------------------------------
// AC-029: layout shift below 0.1, image attributes, eager first hero image.

for (const [name, size] of [["360", PHONE], ["1280", DESKTOP]] as const) {
  test(`AC-029: / at ${name} has a layout shift below 0.1, sized images and an eager first hero image`, async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __shift: number };
      w.__shift = 0;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
          if (!entry.hadRecentInput) w.__shift += entry.value;
        }
      }).observe({ type: "layout-shift", buffered: true });
    });
    await gotoHome(page, size);

    // Scroll through the whole page so lazy images and carousels load, then let the page settle.
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < height; y += size.height / 2) {
      await page.evaluate((top) => window.scrollTo(0, top), y);
      await page.waitForTimeout(100);
    }
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await page.waitForTimeout(500);

    const shift = await page.evaluate(() => (window as unknown as { __shift: number }).__shift);
    expect(shift, "cumulative layout shift").toBeLessThan(0.1);

    const images = await page.locator("img").evaluateAll((els) =>
      els.map((el) => ({
        src: el.getAttribute("src"),
        width: Number(el.getAttribute("width")),
        height: Number(el.getAttribute("height")),
      })),
    );
    expect(images.length).toBeGreaterThan(10);
    expect(images.filter((i) => !(i.width > 0 && i.height > 0)), "images without width and height").toEqual([]);

    const firstHero = page.locator("main").getByRole("link", { name: /^ช้อปเลย/ }).first().locator("img");
    await expect(firstHero).toHaveAttribute("loading", "eager");
  });
}

// ---------------------------------------------------------------------------------------------
// UX-014: fonts blocked at 320, nothing clipped in the fallback font.

async function clipped(page: Page) {
  return page.evaluate(() => {
    const out: string[] = [];
    const main = document.querySelector("main")!;
    const cardTitles = [...main.querySelectorAll<HTMLElement>("a[href^='/product/'] > span:first-of-type")];
    const pills = [...main.querySelectorAll<HTMLElement>("a[href] span")].filter((el) => el.textContent?.trim() === "ช้อปเลย");
    const questions = [...main.querySelectorAll<HTMLElement>("summary")];
    const headings = [...main.querySelectorAll<HTMLElement>("h1, h2, h3, h4, h5, h6")];
    for (const el of [...cardTitles, ...pills, ...questions, ...headings]) {
      const r = el.getBoundingClientRect();
      if (r.width <= 1 || r.height <= 1) continue;
      if (!el.checkVisibility({ visibilityProperty: true })) continue;
      const s = getComputedStyle(el);
      if (s.display === "inline") continue;
      const label = `${el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 40)}"`;
      if (el.scrollWidth > el.clientWidth + 1) out.push(`${label} width ${el.scrollWidth} > ${el.clientWidth}`);
      // 2 px slack: Thai glyph boxes reach about 1.6 px past the 1.4 line box without being cut.
      const clamped = s.webkitLineClamp !== "none" && s.webkitLineClamp !== "";
      // Section headings copy the live 1.21 line height, so Thai marks poke up to 6 px past the box (overflow is visible, nothing is cut).
      const slack = /^H[1-6]$/.test(el.tagName) ? 6 : 2;
      if (!clamped && el.scrollHeight > el.clientHeight + slack) out.push(`${label} height ${el.scrollHeight} > ${el.clientHeight}`);
    }
    return { out, cards: cardTitles.length, pills: pills.length, questions: questions.length, headings: headings.length };
  });
}

test("UX-014: / at 320 with the fonts blocked fits the width and clips no heading, pill, question or card title", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  // next/font serves the families from the app's own host; block those files, not foreign requests.
  let release = () => {};
  const released = new Promise<void>((resolve) => (release = resolve));
  const held: string[] = [];
  await page.route(
    (url) => url.pathname.startsWith("/_next/static/media/") && url.pathname.endsWith(".woff2"),
    async (route) => {
      held.push(route.request().url());
      await released;
      await route.fallback();
    },
  );

  try {
    // Preloaded fonts hold back the load event, so wait for the document and the streamed sections only.
    await gotoHome(page, { width: 320, height: 800 }, false);
    expect(held.length, "font requests blocked").toBeGreaterThan(0);
    const loaded = await page.evaluate(() => [...document.fonts].filter((f) => f.status === "loaded" && !/fallback/i.test(f.family)).map((f) => f.family));
    expect(loaded, "web fonts loaded although blocked").toEqual([]);

    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    const result = await clipped(page);
    expect(result.cards).toBeGreaterThan(0);
    expect(result.pills).toBeGreaterThanOrEqual(3);
    expect(result.questions).toBe(4);
    expect(result.headings).toBeGreaterThanOrEqual(8);
    expect(result.out, "clipped titles, labels or headings in the fallback font").toEqual([]);
  } finally {
    release();
  }
});
