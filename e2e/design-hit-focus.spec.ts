import { test, expect, gotoProduct } from "./fixtures";
import type { Page } from "@playwright/test";

type Target = { label: string; x: number; y: number; w: number; h: number };

async function waitForShell(page: Page) {
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator(".swiper")).toHaveClass(/swiper-backface-hidden/);
}

// Every visible a / button / [role=button] that is not inside running text, as laid-out boxes.
async function targets(page: Page): Promise<Target[]> {
  return page.evaluate(() => {
    const out: Target[] = [];
    type Target = { label: string; x: number; y: number; w: number; h: number };
    for (const el of document.querySelectorAll<HTMLElement>("a, button, [role=button]")) {
      const r = el.getBoundingClientRect();
      if (r.width <= 1 || r.height <= 1) continue;
      if (!el.checkVisibility({ visibilityProperty: true })) continue;
      if (el.tagName === "A" && el.closest("p")) continue;
      // Covered by an overlay (the open mobile menu): not a target a finger can reach.
      const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      if (!top || !(el === top || el.contains(top) || top.contains(el))) continue;
      const label = (el.getAttribute("aria-label") ?? el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 40);
      out.push({ label: `${el.tagName.toLowerCase()} "${label}"`, x: r.x, y: r.y + window.scrollY, w: r.width, h: r.height });
    }
    return out;
  });
}

function expectSizes(list: Target[], minW: number, minH: number) {
  expect(list.length).toBeGreaterThan(0);
  for (const t of list) {
    expect(t.h, `${t.label} height`).toBeGreaterThanOrEqual(minH - 0.5);
    expect(t.w, `${t.label} width`).toBeGreaterThanOrEqual(minW - 0.5);
  }
}

function expectNoOverlap(list: Target[]) {
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i];
      const b = list[j];
      const overlapX = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
      const overlapY = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      expect(overlapX > 0.5 && overlapY > 0.5, `${a.label} overlaps ${b.label}`).toBe(false);
    }
  }
}

// Text links need only the height at 360; icon buttons and everything else need both sides.
function split(list: Target[]) {
  return {
    buttons: list.filter((t) => !t.label.startsWith("a ")),
    links: list.filter((t) => t.label.startsWith("a ")),
  };
}

async function sweep360(page: Page) {
  const { buttons, links } = split(await targets(page));
  expectSizes(buttons, 44, 44);
  expectSizes(links, 0, 44);
}

test("UX-001: /products/ at 360, every target is at least 44 px high and none overlap", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/products/");
  await waitForShell(page);
  await sweep360(page);
  expectNoOverlap(await targets(page));
});

test("UX-001: /product/sample-005/ at 360, every target is at least 44 px high and none overlap", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await gotoProduct(page, "/product/sample-005/");
  await expect(page.locator(".swiper").first()).toHaveClass(/swiper-backface-hidden/);
  await sweep360(page);
  expectNoOverlap(await targets(page));
});

test("UX-001, AC-011: the open mobile menu at 360, rows are at least 48 px high and none overlap", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/products/");
  await waitForShell(page);
  await page.getByRole("button", { name: "เมนู", exact: true }).click();
  await expect(page.locator("#mobile-menu a").first()).toBeVisible();
  for (const link of await page.locator("#mobile-menu a").all()) {
    expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(48);
  }
  await sweep360(page);
  expectNoOverlap(await targets(page));
});

test("UX-001, AC-011: /products/ at 1280, every target is at least 24 x 24 and none overlap", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/products/");
  await waitForShell(page);
  const list = await targets(page);
  expectSizes(list, 24, 24);
  expectNoOverlap(list);
});

test("AC-011: footer, breadcrumb, show-more and pagination links at 360 and 1280", async ({ page }) => {
  for (const [width, min] of [
    [360, 44],
    [1280, 24],
  ] as const) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/products/?page=2");
    await waitForShell(page);
    for (const loc of [page.locator("footer a"), page.getByRole("navigation", { name: /หน้า|page/i }).locator("a")]) {
      for (const link of await loc.all()) {
        // At 360 the footer columns are closed accordions: their links are not on screen.
        if (!(await link.isVisible())) continue;
        // Links inside a sentence are exempt from the target size rule (WCAG 2.5.8 inline exception).
        if ((await link.getAttribute("data-inline")) !== null) continue;
        const box = await link.boundingBox();
        expect(box?.height, `height at ${width}`).toBeGreaterThanOrEqual(min - 0.5);
        expect(box?.width, `width at ${width}`).toBeGreaterThanOrEqual(min === 44 ? 0 : min - 0.5);
      }
    }
  }
  await page.setViewportSize({ width: 360, height: 800 });
  await gotoProduct(page, "/product/sample-005/");
  const show = page.getByRole("button", { name: "ดูเพิ่มเติม" }).first();
  await expect(show).toBeVisible();
  expect((await show.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  for (const link of await page.getByRole("navigation", { name: /breadcrumb|เส้นทาง/i }).locator("a").all()) {
    expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  }
});

function lum(rgb: string) {
  const [r, g, b] = (rgb.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map((v) => {
    const c = Number(v) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function ratio(a: string, b: string) {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

for (const width of [360, 1280]) {
  test(`UX-002: focus rings on cards and footer links at ${width} are 2 px, 3:1, in the viewport and apart`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/products/");
    await waitForShell(page);

    const ring = () =>
      page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        const s = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        const off = parseFloat(s.outlineOffset) || 0;
        const w = parseFloat(s.outlineWidth) || 0;
        const grow = off + w;
        // Walk up to the first non-transparent background: what the ring is drawn on.
        let bg = "rgb(255, 255, 255)";
        for (let p = el.parentElement; p; p = p.parentElement) {
          const c = getComputedStyle(p).backgroundColor;
          if (c !== "rgba(0, 0, 0, 0)" && !c.endsWith(", 0)")) {
            bg = c;
            break;
          }
        }
        return {
          color: s.outlineColor,
          style: s.outlineStyle,
          width: w,
          bg,
          box: { x: r.x - grow, y: r.y - grow, w: r.width + 2 * grow, h: r.height + 2 * grow },
          inside: r.x - grow >= 0 && r.right + grow <= document.documentElement.clientWidth,
        };
      });

    const card = (n: number) => page.locator("main a[href^='/product/']").nth(n);
    const rings = [];
    await card(0).focus();
    await expect(card(0)).toBeFocused();
    rings.push(await ring());
    await page.keyboard.press("Tab");
    // Tab may land on a non-card control between cards; keep going until card 2 holds focus.
    for (let i = 0; i < 6 && !(await card(1).evaluate((el) => el === document.activeElement)); i++) {
      await page.keyboard.press("Tab");
    }
    await expect(card(1)).toBeFocused();
    rings.push(await ring());

    const footerLink = page.locator("footer a").first();
    await footerLink.focus();
    await expect(footerLink).toBeFocused();
    const footerRing = await ring();

    for (const r of [...rings, footerRing]) {
      expect(r.style).toBe("solid");
      expect(r.width).toBeGreaterThanOrEqual(2);
      expect(r.inside).toBe(true);
      expect(ratio(r.color, r.bg)).toBeGreaterThanOrEqual(3);
    }
    const [a, b] = rings.map((r) => r.box);
    const overlap = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 0.5 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 0.5;
    expect(overlap, "rings of card 1 and card 2 overlap").toBe(false);
  });
}
