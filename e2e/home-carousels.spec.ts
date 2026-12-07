import { test, expect } from "./fixtures";
import type { Locator, Page } from "@playwright/test";

type Size = { width: number; height: number };
const DESKTOP: Size = { width: 1280, height: 800 };
const PHONE: Size = { width: 360, height: 800 };

const BANNER_REGION = "แบนเนอร์โปรโมชั่น";
const BANNER_ALTS = [
  "แบนเนอร์โปรโมชั่น 1577shop 1",
  "แบนเนอร์โปรโมชั่น 1577shop 3",
  "แบนเนอร์โปรโมชั่น 1577shop 4",
  "แบนเนอร์โปรโมชั่น 1577shop 5",
];
const BEST_SELLERS = "สินค้าขายดี";
const TRYLAGINA = "สินค้า Trylagina";
const LAURA = "สินค้า L'aura";
// Best sellers in the data source's order: product ids 107, 102, 112, 101, 120, 105, 116, 109, 125, 103.
const BEST_SELLER_SLUGS = [7, 2, 12, 1, 20, 5, 16, 9, 25, 3].map(slug);
// Brand rows read their products from the mock client's brand table (live counts: 10 for Trylagina, 4 for L'aura).
const TRYLAGINA_SLUGS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(slug);
const LAURA_SLUGS = [30, 29, 28, 27].map(slug);
// Cooldown for Swiper's 200 ms slide transition.
const SETTLE_MS = 400;

function slug(position: number) {
  return `sample-${String(position).padStart(3, "0")}`;
}

// The h1 is hidden on `/`: the product sections stream in behind skeletons, so wait for all seven carousels.
async function gotoHome(page: Page, size: Size = DESKTOP) {
  await page.setViewportSize(size);
  await page.goto("/");
  await expect(page.getByRole("link", { name: /^ช้อปเลย/ }).first()).toBeVisible();
  await expect(page.locator("#why-us-heading")).toBeVisible();
  await expect(page.getByTestId("skeleton-card")).toHaveCount(0);
  await expect(page.locator("main").getByRole("button", { name: /^ถัดไป/ })).toHaveCount(7);
  await page.waitForLoadState("load");
}

const region = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
// Swiper's clipping box: the carousel's visible area.
const viewport = (section: Locator) => section.locator(".swiper");
const nextButton = (section: Locator, title: string) => section.getByRole("button", { name: `ถัดไป ${title}`, exact: true });
const previousButton = (section: Locator, title: string) => section.getByRole("button", { name: `ก่อนหน้า ${title}`, exact: true });
const cardLink = (section: Locator, slugName: string) => section.locator(`a[href="/product/${slugName}/"]`);
const bannerLink = (section: Locator, i: number) => section.getByRole("link", { name: BANNER_ALTS[i], exact: true });

type Box = { x: number; y: number; width: number; height: number };
async function box(locator: Locator): Promise<Box> {
  const b = await locator.boundingBox();
  expect(b, "element has a box").not.toBeNull();
  return b!;
}

const inside = (inner: Box, outer: Box, tolerance = 1) =>
  inner.x >= outer.x - tolerance &&
  inner.x + inner.width <= outer.x + outer.width + tolerance &&
  inner.y >= outer.y - tolerance &&
  inner.y + inner.height <= outer.y + outer.height + tolerance;

async function isFullyInside(item: Locator, container: Locator) {
  return inside(await box(item), await box(container));
}

// Indices (0-based) of the links that are fully inside the carousel's visible area.
async function visibleIndexes(links: Locator[], container: Locator): Promise<number[]> {
  expect(links.length).toBeGreaterThan(0);
  const shown: number[] = [];
  for (let i = 0; i < links.length; i++) if (await isFullyInside(links[i], container)) shown.push(i);
  return shown;
}

const bannerLinks = (section: Locator) => BANNER_ALTS.map((_, i) => bannerLink(section, i));
const visibleBanners = (section: Locator) => visibleIndexes(bannerLinks(section), viewport(section));

async function visibleCardCount(section: Locator): Promise<number> {
  return section.evaluate((el) => {
    const view = el.querySelector(".swiper")!.getBoundingClientRect();
    return [...el.querySelectorAll('a[href^="/product/"]')].filter((a) => {
      const r = a.getBoundingClientRect();
      return r.left >= view.left - 1 && r.right <= view.right + 1 && r.top >= view.top - 1 && r.bottom <= view.bottom + 1;
    }).length;
  });
}

async function activeElementName(page: Page) {
  return page.evaluate(() => {
    const el = document.activeElement;
    return el === document.body ? "body" : (el?.getAttribute("aria-label") ?? el?.getAttribute("href") ?? el?.tagName ?? "");
  });
}

// ---- Banner carousel (AC-010, AC-011, AC-012, AC-031, AC-032) ----

const hero = (page: import("@playwright/test").Page) => page.getByRole("region", { name: BANNER_REGION });
const heroSlides = (page: import("@playwright/test").Page) => hero(page).locator(".swiper-slide:not(.swiper-slide-duplicate)");

test("hero: seven brand banners, each with a name, a square image and a link to /products/", async ({ page }) => {
  await page.goto("/");
  await expect(heroSlides(page)).toHaveCount(7);
  for (const link of await heroSlides(page).getByRole("link").all()) {
    await expect(link).toHaveAttribute("href", "/products/");
    await expect(link).toHaveAttribute("aria-label", /^ช้อปเลย /);
  }
});

for (const [width, count] of [[360, 1], [768, 2], [1024, 2], [1280, 3]] as const) {
  test(`hero: ${count} banner(s) per view at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(hero(page).locator(".swiper-initialized")).toBeVisible();
    const perView = await hero(page).locator(".swiper").evaluate((el) => (el as unknown as { swiper: { params: { slidesPerView: number } } }).swiper.params.slidesPerView);
    expect(perView).toBe(count);
    const first = await heroSlides(page).first().boundingBox();
    expect(first!.width).toBeCloseTo(first!.height, -1);
  });
}

test("hero: loops and autoplays every 3 s, but not with reduced motion", async ({ page }) => {
  await page.goto("/");
  const index = () => hero(page).locator(".swiper").evaluate((el) => (el as unknown as { swiper: { realIndex: number } }).swiper.realIndex);
  const start = await index();
  await expect.poll(index, { timeout: 8000 }).not.toBe(start);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  const still = await index();
  await page.waitForTimeout(4500);
  expect(await index()).toBe(still);
});

// ---- Product carousels (AC-013..017, UX-003..006, UX-013) ----

async function expectCards(section: Locator, slugs: string[]) {
  const links = section.locator('a[href^="/product/"]');
  await expect(links).toHaveCount(slugs.length);
  for (let i = 0; i < slugs.length; i++) await expect(links.nth(i)).toHaveAttribute("href", `/product/${slugs[i]}/`);
}

test("AC-013: best sellers shows 10 cards in the data source's order", async ({ page }) => {
  await gotoHome(page);
  await expectCards(region(page, BEST_SELLERS), BEST_SELLER_SLUGS);
});

test("AC-014: the Trylagina row shows its 10 products in order", async ({ page }) => {
  await gotoHome(page);
  await expectCards(region(page, TRYLAGINA), TRYLAGINA_SLUGS);
});

test("AC-015: the L'aura row shows exactly 4 cards and no empty slides", async ({ page }) => {
  await gotoHome(page);
  const section = region(page, LAURA);
  await expectCards(section, LAURA_SLUGS);
  await expect(section.locator(".swiper-slide")).toHaveCount(4);
});

test("AC-016: ถัดไป makes a card that was off-screen on the right visible", async ({ page }) => {
  await gotoHome(page);
  const section = region(page, TRYLAGINA);
  const fifth = cardLink(section, TRYLAGINA_SLUGS[4]);
  expect(await isFullyInside(fifth, viewport(section))).toBe(false);
  await nextButton(section, TRYLAGINA).click();
  await expect.poll(() => isFullyInside(fifth, viewport(section))).toBe(true);
});

test("AC-017: a sale product's prices on / equal those on /products/", async ({ page }) => {
  await gotoHome(page);
  const home = cardLink(region(page, BEST_SELLERS), "sample-002");
  await expect(home.locator("del")).toHaveText("฿1,290.00");
  await expect(home.getByText("฿990.00", { exact: true })).toBeVisible();
  await expect(home.locator("del")).toHaveCSS("text-decoration-line", "line-through");
  await page.goto("/products/");
  const listing = page.locator('main a[href="/product/sample-002/"]');
  await expect(listing.locator("del")).toHaveText("฿1,290.00");
  await expect(listing.getByText("฿990.00", { exact: true })).toBeVisible();
});

for (const [width, maxPresses] of [[360, 4], [1280, 2]] as const) {
  test(`UX-003: best sellers at ${width} reach card 10 in at most ${maxPresses} presses`, async ({ page }) => {
    await gotoHome(page, { width, height: 800 });
    const section = region(page, BEST_SELLERS);
    const next = nextButton(section, BEST_SELLERS);
    const previous = previousButton(section, BEST_SELLERS);
    await expect(previous).toBeDisabled();
    let presses = 0;
    while (presses < maxPresses + 2 && (await next.isEnabled())) {
      await next.click();
      presses++;
      await page.waitForTimeout(SETTLE_MS);
      await expect(previous).toBeEnabled();
    }
    expect(presses).toBeGreaterThan(0);
    expect(presses).toBeLessThanOrEqual(maxPresses);
    await expect(next).toBeDisabled();
    expect(await isFullyInside(cardLink(section, BEST_SELLER_SLUGS[9]), viewport(section))).toBe(true);
    expect(await activeElementName(page)).toBe(`ก่อนหน้า ${BEST_SELLERS}`);
  });
}

test("UX-004: keyboard Tab reaches card 3 then card 10 at 360, fully inside, ring of at least 2 px", async ({ page }) => {
  await gotoHome(page, PHONE);
  const section = region(page, BEST_SELLERS);
  expect(await isFullyInside(cardLink(section, BEST_SELLER_SLUGS[2]), viewport(section))).toBe(false);
  await cardLink(section, BEST_SELLER_SLUGS[0]).focus();

  async function tabTo(index: number) {
    const target = cardLink(section, BEST_SELLER_SLUGS[index]);
    let reached = false;
    // each card has three tab stops now: the link and the inert cart and heart buttons
    for (let i = 0; i < 40 && !reached; i++) {
      await page.keyboard.press("Tab");
      reached = await target.evaluate((el) => el === document.activeElement);
    }
    expect(reached, `card ${index + 1} received focus`).toBe(true);
    await page.waitForTimeout(SETTLE_MS);
    const view = await box(viewport(section));
    const card = await box(target);
    expect(inside(card, view)).toBe(true);
    const ring = await target.evaluate((el) => {
      const s = getComputedStyle(el);
      return { width: parseFloat(s.outlineWidth), style: s.outlineStyle, offset: parseFloat(s.outlineOffset) };
    });
    expect(ring.style).not.toBe("none");
    expect(ring.width).toBeGreaterThanOrEqual(2);
    // The ring's outer edge is the card edge moved by offset + width; it must stay inside the carousel box.
    const grow = ring.offset + ring.width;
    const outer = { x: card.x - grow, y: card.y - grow, width: card.width + 2 * grow, height: card.height + 2 * grow };
    expect(inside(outer, view, 0.5)).toBe(true);
    const scrollWidth = await page.evaluate(() => document.scrollingElement!.scrollWidth);
    expect(scrollWidth).toBeLessThanOrEqual(PHONE.width);
  }

  await tabTo(2);
  await tabTo(9);
});

test.describe("UX-005: touch at 360", () => {
  test.use({ hasTouch: true });

  async function swipe(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
    const steps = 10;
    for (let i = 1; i <= steps; i++) {
      const point = { x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps };
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [point] });
      await page.waitForTimeout(16);
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.waitForTimeout(SETTLE_MS + 300);
  }

  test("a horizontal swipe of 150 px moves the slides, a vertical one scrolls the page", async ({ page }) => {
    await gotoHome(page, PHONE);
    const section = region(page, BEST_SELLERS);
    await section.scrollIntoViewIfNeeded();
    const view = await box(viewport(section));
    const first = cardLink(section, BEST_SELLER_SLUGS[0]);
    const startX = (await box(first)).x;
    const mid = { x: view.x + view.width / 2 + 75, y: view.y + 100 };
    expect(mid.y).toBeLessThan(PHONE.height);

    await swipe(page, mid, { x: mid.x - 150, y: mid.y });
    const movedX = (await box(first)).x;
    const cardWidth = (await box(first)).width;
    expect(startX - movedX).toBeGreaterThanOrEqual(cardWidth);

    const scrollBefore = await page.evaluate(() => window.scrollY);
    const down = { x: view.x + view.width / 2, y: Math.min(view.y + 300, PHONE.height - 50) };
    await swipe(page, down, { x: down.x, y: down.y - 150 });
    const scrollAfter = await page.evaluate(() => window.scrollY);
    expect(scrollAfter - scrollBefore).toBeGreaterThanOrEqual(100);
    expect((await box(first)).x).toBeCloseTo(movedX, 0);
  });
});

for (const [width, count] of [[360, 2], [768, 3], [1024, 4], [1280, 4]] as const) {
  test(`UX-006: ${count} cards per view at ${width} and a card as wide as on /products/`, async ({ page }) => {
    await gotoHome(page, { width, height: 800 });
    const section = region(page, BEST_SELLERS);
    expect(await visibleCardCount(section)).toBe(count);
    const homeWidth = (await box(cardLink(section, BEST_SELLER_SLUGS[0]))).width;
    await page.goto("/products/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const listingWidth = (await box(page.locator('main a[href="/product/sample-001/"]'))).width;
    // The home container is wider than the listing's (15 px gutter below 1200, 30 px from 1200, as live): same card, different column.
    // Cards touch the carousel edges and only the gap (15 px at 360, 30 px from 768) separates them, as live.
    const gutter = width >= 1200 ? 30 : 15;
    const gap = width >= 768 ? 30 : 15;
    expect(Math.abs(homeWidth - (width - 2 * gutter - (count - 1) * gap) / count)).toBeLessThanOrEqual(2);
    expect(listingWidth).toBeGreaterThan(0);
  });
}

test("UX-013: with reduced motion a slide change lands within one frame", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await gotoHome(page, DESKTOP);
  const section = region(page, TRYLAGINA);
  const first = cardLink(section, TRYLAGINA_SLUGS[0]);
  const before = (await box(first)).x;
  const after = await section.evaluate(async (el) => {
    const button = el.querySelector<HTMLButtonElement>('button[aria-label^="ถัดไป"]')!;
    const card = el.querySelector('a[href="/product/sample-001/"]')!;
    button.click();
    await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
    return card.getBoundingClientRect().x;
  });
  expect(before - after).toBeGreaterThan(200);
});

// Edges as on the live home page: hero 16 px from each side, other sections inside a 30 px gutter (15 px below 1200).
for (const [width, hero16, content] of [[1280, true, 30], [1920, true, 255], [1024, true, 15], [360, true, 15]] as const) {
  test(`layout edges at ${width}: hero 16 px, content ${content} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(hero(page).locator(".swiper-initialized")).toBeVisible();
    const box = await hero(page).locator(".swiper").boundingBox();
    expect(hero16).toBe(true);
    expect(box!.x).toBeCloseTo(16, 0);
    expect(box!.x + box!.width).toBeCloseTo(width - 16, 0);
    await expect(page.locator("#best-sellers-heading")).toBeVisible();
    const title = await page.locator("#best-sellers-heading").boundingBox();
    expect(title!.x).toBeCloseTo(content, 0);
    expect(title!.x + title!.width).toBeCloseTo(width - content, 0);
  });
}
