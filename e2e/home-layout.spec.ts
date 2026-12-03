import { test, expect } from "./fixtures";
import type { Locator, Page } from "@playwright/test";

const NAVY = "rgb(0, 30, 69)";
const BORDER = "rgb(230, 232, 235)";
const HERO_LABELS = ["โปรโมชั่นแนะนำ 1", "โปรโมชั่นแนะนำ 2", "โปรโมชั่นแนะนำ 3"];
const TILES = [
  { label: "ผลิตภัณฑ์บำรุงผิว", href: "/product-category/skincare/" },
  { label: "ผลิตภัณฑ์เพื่อสุขภาพ", href: "/product-category/product-health/" },
  { label: "ผลิตภัณฑ์อาหารเสริม", href: "/product-category/healthy/" },
];
const SIZES = [
  { width: 360, height: 800 },
  { width: 1280, height: 800 },
];

// The h1 is hidden on `/`: the first hero link marks the page as rendered; load settles the images.
async function gotoHome(page: Page, size = { width: 1280, height: 800 }) {
  await page.setViewportSize(size);
  await page.goto("/");
  await expect(page.getByRole("link", { name: /^ช้อปเลย/ }).first()).toBeVisible();
  await expect(page.locator("#contact-heading")).toBeVisible();
  // The product sections stream in behind skeletons: banner + best sellers + 3 categories = 5 carousels.
  await expect(page.getByTestId("skeleton-card")).toHaveCount(0);
  await expect(page.locator("main").getByRole("button", { name: /^ถัดไป/ })).toHaveCount(5);
  await page.waitForLoadState("load");
}

const heroLink = (page: Page, i: number) => page.locator("main").getByRole("link", { name: `ช้อปเลย ${HERO_LABELS[i]}`, exact: true });
const tileLink = (page: Page, i: number) => page.locator("main").getByRole("link", { name: `ช้อปเลย ${TILES[i].label}`, exact: true });

type Box = { x: number; y: number; width: number; height: number };
async function box(locator: Locator): Promise<Box> {
  const b = await locator.boundingBox();
  expect(b, "element has a box").not.toBeNull();
  return b!;
}

// Every visible a / button / summary in main with its box and name.
async function targets(page: Page) {
  const list = await page.locator("main").evaluate((main) =>
    [...main.querySelectorAll("a, button, summary")].flatMap((el) => {
      const r = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      if (r.width === 0 || r.height === 0 || style.visibility === "hidden" || style.display === "none") return [];
      const name = el.getAttribute("aria-label") ?? (el.textContent ?? "").trim().slice(0, 40);
      return [{ name, x: r.x + window.scrollX, y: r.y + window.scrollY, width: r.width, height: r.height }];
    }),
  );
  expect(list.length).toBeGreaterThan(0);
  return list;
}

test("AC-006: three equal hero cards on one row at 1280, each with an image and a pill", async ({ page }) => {
  await gotoHome(page);
  const boxes = [];
  for (let i = 0; i < 3; i++) {
    const link = heroLink(page, i);
    await expect(link.locator("img")).toBeVisible();
    await expect(link.getByText("ช้อปเลย", { exact: true })).toBeVisible();
    boxes.push(await box(link));
  }
  for (const b of boxes) {
    expect(Math.abs(b.y - boxes[0].y)).toBeLessThan(1);
    expect(Math.abs(b.width - boxes[0].width)).toBeLessThanOrEqual(1);
  }
  expect(boxes[1].x).toBeGreaterThan(boxes[0].x + boxes[0].width - 1);
  expect(boxes[2].x).toBeGreaterThan(boxes[1].x + boxes[1].width - 1);
});

test("AC-007: each hero link goes to /products/", async ({ page }) => {
  await gotoHome(page);
  for (let i = 0; i < 3; i++) {
    await expect(heroLink(page, i)).toHaveAttribute("href", "/products/");
  }
  for (let i = 0; i < 3; i++) {
    await gotoHome(page);
    await heroLink(page, i).click();
    await expect(page).toHaveURL(/\/products\/$/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
});

test("AC-008/009: three category tiles with image, pill and the right href", async ({ page }) => {
  await gotoHome(page);
  for (let i = 0; i < 3; i++) {
    const link = tileLink(page, i);
    await expect(link.locator("img")).toBeVisible();
    await expect(link.getByText("ช้อปเลย", { exact: true })).toBeVisible();
    await expect(link).toHaveAttribute("href", TILES[i].href);
  }
  for (let i = 0; i < 3; i++) {
    await gotoHome(page);
    await tileLink(page, i).click();
    await expect(page).toHaveURL(new RegExp(`${TILES[i].href}$`));
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
});

for (const size of SIZES) {
  test(`AC-028: no horizontal overflow at ${size.width}`, async ({ page }) => {
    await gotoHome(page, size);
    const scrollWidth = await page.evaluate(() => document.scrollingElement!.scrollWidth);
    expect(scrollWidth).toBeLessThanOrEqual(size.width);
  });

  test(`AC-028: target sizes at ${size.width}`, async ({ page }) => {
    await gotoHome(page, size);
    const min = size.width < 1024 ? 44 : 24;
    const small = (await targets(page)).filter((t) => t.height < min - 0.5);
    expect(small, `targets below ${min}px high`).toEqual([]);
  });

  test(`UX-002: no two targets overlap at ${size.width}`, async ({ page }) => {
    await gotoHome(page, size);
    const list = await targets(page);
    const overlaps: string[] = [];
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i];
        const b = list[j];
        const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
        const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
        if (w > 0.5 && h > 0.5) overlaps.push(`${a.name} | ${b.name}`);
      }
    }
    expect(overlaps).toEqual([]);
  });

  test(`UX-002: controls in one row are 10 px apart at ${size.width}`, async ({ page }) => {
    await gotoHome(page, size);
    // Every carousel has a "ถัดไป …" button; its parent is the controls row.
    const nexts = page.locator("main").getByRole("button", { name: /^ถัดไป/ });
    const rows = await nexts.count();
    expect(rows).toBe(5);
    for (let r = 0; r < rows; r++) {
      const row = nexts.nth(r).locator("xpath=..");
      const items = row.locator("> a, > button");
      const n = await items.count();
      expect(n).toBeGreaterThanOrEqual(2);
      const boxes: Box[] = [];
      for (let i = 0; i < n; i++) boxes.push(await box(items.nth(i)));
      boxes.sort((a, b) => a.x - b.x);
      for (let i = 1; i < boxes.length; i++) {
        expect(boxes[i].x - (boxes[i - 1].x + boxes[i - 1].width), `row ${r} gap ${i}`).toBeGreaterThanOrEqual(9.5);
      }
    }
  });
}

test("AC-029: every image has width and height; the first hero image is eager", async ({ page }) => {
  await gotoHome(page);
  const imgs = await page.locator("main img").evaluateAll((els) =>
    els.map((el) => ({
      src: el.getAttribute("src"),
      width: el.getAttribute("width"),
      height: el.getAttribute("height"),
      loading: el.getAttribute("loading"),
    })),
  );
  expect(imgs.length).toBeGreaterThan(10);
  for (const img of imgs) {
    expect(Number(img.width), `${img.src} width`).toBeGreaterThan(0);
    expect(Number(img.height), `${img.src} height`).toBeGreaterThan(0);
  }
  const first = heroLink(page, 0).locator("img");
  await expect(first).toHaveAttribute("loading", "eager");
  const loaded = await first.evaluate((el) => (el as HTMLImageElement).complete && (el as HTMLImageElement).naturalWidth > 0);
  expect(loaded).toBe(true);
});

for (const size of SIZES) {
  test(`UX-010: one Tab stop per hero and tile card, names and navy ring at ${size.width}`, async ({ page }) => {
    await gotoHome(page, size);
    const groups = [
      { name: "hero", link: (i: number) => heroLink(page, i), labels: HERO_LABELS },
      { name: "tile", link: (i: number) => tileLink(page, i), labels: TILES.map((t) => t.label) },
    ];
    for (const group of groups) {
      for (let i = 0; i < 3; i++) {
        const link = group.link(i);
        const name = (await link.getAttribute("aria-label")) ?? "";
        expect(name.startsWith("ช้อปเลย")).toBe(true);
        expect(name.split(group.labels[i]).length - 1, `${group.name} ${i} label count`).toBe(1);
        await expect(link.locator("a, button, [tabindex]")).toHaveCount(0);
      }
      await group.link(0).focus();
      for (let i = 0; i < 3; i++) {
        if (i > 0) await page.keyboard.press("Tab");
        const link = group.link(i);
        await expect(link, `${group.name} ${i} is the next Tab stop`).toBeFocused();
        await page.keyboard.press("Shift+Tab");
        await page.keyboard.press("Tab");
        await expect(link).toBeFocused();
        const ring = await link.evaluate((el) => {
          const s = getComputedStyle(el);
          return { width: s.outlineWidth, style: s.outlineStyle, color: s.outlineColor, offset: s.outlineOffset };
        });
        expect(ring).toEqual({ width: "2px", style: "solid", color: NAVY, offset: "2px" });
      }
    }
  });

  test(`UX-010: each banner link is one Tab stop at ${size.width}`, async ({ page }) => {
    await gotoHome(page, size);
    const links = page.getByRole("region", { name: "แบนเนอร์โปรโมชั่น" }).getByRole("link");
    expect(await links.count()).toBe(4);
    for (let i = 0; i < 4; i++) {
      await expect(links.nth(i).locator("a, button, [tabindex]")).toHaveCount(0);
      await expect(links.nth(i).locator("img")).toHaveCount(1);
    }
  });
}

test("UX-012: why-us items are plain rules, stacked at 360 and one row at 1280", async ({ page }) => {
  for (const size of SIZES) {
    await gotoHome(page, size);
    const items = page.locator("main section[aria-labelledby='why-us-heading'] li");
    await expect(items).toHaveCount(3);
    const styles = await items.evaluateAll((els) =>
      els.map((el) => {
        const s = getComputedStyle(el);
        const sides = ["Top", "Right", "Bottom", "Left"].map((side) => ({
          width: s.getPropertyValue(`border-${side.toLowerCase()}-width`),
          color: s.getPropertyValue(`border-${side.toLowerCase()}-color`),
        }));
        return {
          bg: s.backgroundColor,
          radius: s.borderRadius,
          shadow: s.boxShadow,
          sides,
        };
      }),
    );
    for (const s of styles) {
      expect(s.bg).toBe("rgba(0, 0, 0, 0)");
      expect(s.radius).toBe("0px");
      expect(s.shadow).toBe("none");
      for (const side of s.sides) {
        expect(["0px", "1px"]).toContain(side.width);
        if (side.width === "1px") expect(side.color).toBe(BORDER);
      }
    }
    const boxes = [await box(items.nth(0)), await box(items.nth(1)), await box(items.nth(2))];
    if (size.width === 360) {
      expect(boxes[1].y).toBeGreaterThan(boxes[0].y + boxes[0].height - 1);
      expect(boxes[2].y).toBeGreaterThan(boxes[1].y + boxes[1].height - 1);
      expect(Math.abs(boxes[1].x - boxes[0].x)).toBeLessThan(1);
    } else {
      expect(Math.abs(boxes[1].y - boxes[0].y)).toBeLessThan(1);
      expect(Math.abs(boxes[2].y - boxes[0].y)).toBeLessThan(1);
      expect(boxes[1].x).toBeGreaterThan(boxes[0].x + boxes[0].width - 1);
      expect(boxes[2].x).toBeGreaterThan(boxes[1].x + boxes[1].width - 1);
    }
  }
});
