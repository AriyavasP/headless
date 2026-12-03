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
const SKINCARE = "สินค้าบำรุงผิว";
const HEALTH = "สินค้าเพื่อสุขภาพ";
// Best sellers in the data source's order: product ids 107, 102, 112, 101, 120, 105, 116, 109, 125, 103.
const BEST_SELLER_SLUGS = [7, 2, 12, 1, 20, 5, 16, 9, 25, 3].map(slug);
const SKINCARE_SLUGS = [1, 2, 3, 4, 5, 6, 7, 8].map(slug);
const HEALTH_SLUGS = [16, 17, 18, 19, 20].map(slug);
// Cooldown for Swiper's 200 ms slide transition.
const SETTLE_MS = 400;

function slug(position: number) {
  return `sample-${String(position).padStart(3, "0")}`;
}

// The h1 is hidden on `/`: the product sections stream in behind skeletons, so wait for all five carousels.
async function gotoHome(page: Page, size: Size = DESKTOP) {
  await page.setViewportSize(size);
  await page.goto("/");
  await expect(page.getByRole("link", { name: /^ช้อปเลย/ }).first()).toBeVisible();
  await expect(page.locator("#contact-heading")).toBeVisible();
  await expect(page.getByTestId("skeleton-card")).toHaveCount(0);
  await expect(page.locator("main").getByRole("button", { name: /^ถัดไป/ })).toHaveCount(5);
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

test("AC-010: no autoplay after 6 s and every banner image has a non-empty alt", async ({ page }) => {
  await gotoHome(page, PHONE);
  const section = region(page, BANNER_REGION);
  expect(await visibleBanners(section)).toEqual([0]);
  await page.waitForTimeout(6000);
  expect(await visibleBanners(section)).toEqual([0]);
  const images = section.locator("img");
  await expect(images).toHaveCount(4);
  for (let i = 0; i < 4; i++) {
    await expect(images.nth(i)).toHaveAttribute("alt", BANNER_ALTS[i]);
  }
});

for (const key of ["Enter", "Space"]) {
  test(`AC-011: at 360 one banner shows and ถัดไป / ก่อนหน้า with ${key} move one banner`, async ({ page }) => {
    await gotoHome(page, PHONE);
    const section = region(page, BANNER_REGION);
    expect(await visibleBanners(section)).toEqual([0]);
    await nextButton(section, BANNER_REGION).focus();
    await page.keyboard.press(key);
    await expect.poll(() => visibleBanners(section)).toEqual([1]);
    await previousButton(section, BANNER_REGION).focus();
    await page.keyboard.press(key);
    await expect.poll(() => visibleBanners(section)).toEqual([0]);
  });
}

test("AC-011: each banner is shown whole in a square box at 360", async ({ page }) => {
  await gotoHome(page, PHONE);
  const section = region(page, BANNER_REGION);
  for (let i = 0; i < 4; i++) {
    const image = bannerLink(section, i).locator("img");
    const imageBox = await box(image);
    expect(Math.abs(imageBox.width - imageBox.height)).toBeLessThanOrEqual(1);
    expect(imageBox.width).toBeGreaterThan(200);
    await expect(image).toHaveCSS("object-fit", "contain");
    expect(inside(imageBox, await box(bannerLink(section, i)))).toBe(true);
  }
});

for (const [width, count] of [[360, 1], [768, 2], [1024, 3], [1280, 3]] as const) {
  test(`AC-031: ${count} banner(s) per view at ${width}`, async ({ page }) => {
    await gotoHome(page, { width, height: 800 });
    const section = region(page, BANNER_REGION);
    expect(await visibleBanners(section)).toEqual([0, 1, 2].slice(0, count));
  });
}

test("AC-031: at 1280 three square banners, ถัดไป shows 2-4 and ends, ก่อนหน้า returns", async ({ page }) => {
  await gotoHome(page, DESKTOP);
  const section = region(page, BANNER_REGION);
  expect(await visibleBanners(section)).toEqual([0, 1, 2]);
  const tops: number[] = [];
  for (let i = 0; i < 3; i++) {
    const image = await box(bannerLink(section, i).locator("img"));
    expect(Math.abs(image.width - image.height)).toBeLessThanOrEqual(1);
    tops.push(image.y);
  }
  expect(Math.max(...tops) - Math.min(...tops)).toBeLessThan(1);
  await expect(previousButton(section, BANNER_REGION)).toBeDisabled();
  await expect(nextButton(section, BANNER_REGION)).toBeEnabled();

  await nextButton(section, BANNER_REGION).click();
  await expect.poll(() => visibleBanners(section)).toEqual([1, 2, 3]);
  await expect(nextButton(section, BANNER_REGION)).toBeDisabled();
  await expect(previousButton(section, BANNER_REGION)).toBeEnabled();
  expect(await activeElementName(page)).toBe(`ก่อนหน้า ${BANNER_REGION}`);

  await previousButton(section, BANNER_REGION).click();
  await expect.poll(() => visibleBanners(section)).toEqual([0, 1, 2]);
});

test("AC-031: the banner carousel is no taller than one banner (no empty band) at 1280", async ({ page }) => {
  await gotoHome(page, DESKTOP);
  const section = region(page, BANNER_REGION);
  const view = await box(viewport(section));
  const first = await box(bannerLink(section, 0));
  expect(view.height).toBeLessThanOrEqual(first.width + 2);
  expect(view.height).toBeLessThanOrEqual(460);
  expect(view.height).toBeGreaterThan(200);
});

test("AC-032: Tab to banner 4 at 1280 brings it fully into view without sideways scroll", async ({ page }) => {
  await gotoHome(page, DESKTOP);
  const section = region(page, BANNER_REGION);
  expect(await visibleBanners(section)).toEqual([0, 1, 2]);
  expect(await isFullyInside(bannerLink(section, 3), viewport(section))).toBe(false);
  await bannerLink(section, 0).focus();
  let reached = false;
  for (let i = 0; i < 6 && !reached; i++) {
    await page.keyboard.press("Tab");
    reached = await bannerLink(section, 3).evaluate((el) => el === document.activeElement);
  }
  expect(reached, "banner 4's link received focus").toBe(true);
  await page.waitForTimeout(SETTLE_MS);
  expect(await isFullyInside(bannerLink(section, 3), viewport(section))).toBe(true);
  const scrollWidth = await page.evaluate(() => document.scrollingElement!.scrollWidth);
  expect(scrollWidth).toBe(await page.evaluate(() => window.innerWidth));
});

test("AC-012: a banner link goes to /products/", async ({ page }) => {
  await gotoHome(page, DESKTOP);
  const section = region(page, BANNER_REGION);
  for (let i = 0; i < 4; i++) await expect(bannerLink(section, i)).toHaveAttribute("href", "/products/");
  await bannerLink(section, 0).click();
  await expect(page).toHaveURL(/\/products\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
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

test("AC-014: skincare shows the first 8 products and ดูทั้งหมด to the category", async ({ page }) => {
  await gotoHome(page);
  const section = region(page, SKINCARE);
  await expectCards(section, SKINCARE_SLUGS);
  await expect(section.getByRole("link", { name: "ดูทั้งหมด", exact: true })).toHaveAttribute("href", "/product-category/skincare/");
});

test("AC-015: health shows exactly 5 cards, no empty slides, and ดูทั้งหมด to the category", async ({ page }) => {
  await gotoHome(page);
  const section = region(page, HEALTH);
  await expectCards(section, HEALTH_SLUGS);
  await expect(section.locator(".swiper-slide")).toHaveCount(5);
  await expect(section.getByRole("link", { name: "ดูทั้งหมด", exact: true })).toHaveAttribute("href", "/product-category/product-health/");
});

test("AC-016: ถัดไป makes a card that was off-screen on the right visible", async ({ page }) => {
  await gotoHome(page);
  const section = region(page, SKINCARE);
  const fifth = cardLink(section, SKINCARE_SLUGS[4]);
  expect(await isFullyInside(fifth, viewport(section))).toBe(false);
  await nextButton(section, SKINCARE).click();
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
    for (let i = 0; i < 12 && !reached; i++) {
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
    expect(Math.abs(homeWidth - listingWidth)).toBeLessThanOrEqual(2);
  });
}

test("UX-013: with reduced motion a slide change lands within one frame", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await gotoHome(page, DESKTOP);
  const section = region(page, SKINCARE);
  const first = cardLink(section, SKINCARE_SLUGS[0]);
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
