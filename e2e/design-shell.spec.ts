import { test, expect } from "./fixtures";
import type { Page } from "@playwright/test";

const names = ["ข้อความก่อนหน้า", "ข้อความถัดไป", "ปิดประกาศ"];

async function measureBar(page: Page) {
  const close = page.getByRole("button", { name: "ปิดประกาศ", exact: true });
  await expect(close).toBeVisible();
  await expect(page.locator(".swiper")).toHaveClass(/swiper-backface-hidden/);
  const bar = close.locator("xpath=..");
  const slide = page.locator(".swiper-slide-active");
  const style = await bar.evaluate((el) => {
    const s = getComputedStyle(el);
    return { height: el.getBoundingClientRect().height, bg: s.backgroundColor, color: s.color, size: s.fontSize };
  });
  const slideStyle = await slide.evaluate((el) => {
    const s = getComputedStyle(el);
    return { color: s.color, size: s.fontSize, align: s.textAlign };
  });
  return { style, slideStyle };
}

async function expectHitAreas(page: Page, min: number) {
  for (const name of names) {
    const button = page.getByRole("button", { name, exact: true });
    const box = await button.boundingBox();
    expect(box?.width, name).toBeGreaterThanOrEqual(min);
    expect(box?.height, name).toBeGreaterThanOrEqual(min);
    await button.focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab");
    await expect(button).toBeFocused();
    const outline = await button.evaluate((el) => getComputedStyle(el).outlineColor);
    expect(outline, name).toBe("rgb(255, 255, 255)");
  }
}

test("AC-007: bar is 42 px high, navy, white 13 px centred text, 24 px hit areas at 1280", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/nothing/");
  const { style, slideStyle } = await measureBar(page);
  expect(style.height).toBe(42);
  expect(style.bg).toBe("rgb(0, 30, 69)");
  expect(style.color).toBe("rgb(255, 255, 255)");
  expect(style.size).toBe("13px");
  expect(slideStyle).toEqual({ color: "rgb(255, 255, 255)", size: "13px", align: "center" });
  await expectHitAreas(page, 24);
});

test("AC-007: bar is 44 px high with 44 px hit areas at 360", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/nothing/");
  const { style, slideStyle } = await measureBar(page);
  expect(style.height).toBe(44);
  expect(style.bg).toBe("rgb(0, 30, 69)");
  expect(style.size).toBe("13px");
  expect(slideStyle.align).toBe("center");
  await expectHitAreas(page, 44);
});

// Owner ruling 2026-12-07: the header copies the live site. White with a 1 px border in flow, then a
// fixed white bar with a soft shadow once the user has scrolled past it.
async function barStyle(page: Page) {
  return page.locator("header > div").evaluate((el) => {
    const s = getComputedStyle(el);
    return {
      bg: s.backgroundColor,
      border: s.borderBottomWidth,
      borderColour: s.borderBottomColor,
      shadow: s.boxShadow,
      position: s.position,
      top: Math.round(el.getBoundingClientRect().top),
      height: Math.round(el.getBoundingClientRect().height),
    };
  });
}

for (const [width, height] of [
  [360, 64],
  [1280, 70],
] as const) {
  test(`AC-008: header is white with a border in flow, then fixed with a shadow once scrolled, at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/nothing/");
    await expect(page.locator(".swiper")).toHaveClass(/swiper-backface-hidden/);

    const header = page.locator("header").first();
    await expect(header).toHaveAttribute("data-stuck", "false");
    const flow = await barStyle(page);
    expect(flow).toMatchObject({ bg: "rgb(255, 255, 255)", border: "1px", borderColour: "rgb(230, 232, 235)", shadow: "none", position: "static", height });
    const wrapperHeight = await header.evaluate((el) => el.getBoundingClientRect().height);
    expect(wrapperHeight).toBe(height);

    await page.evaluate(() => window.scrollTo(0, 400));
    await expect(header).toHaveAttribute("data-stuck", "true");
    await page.waitForTimeout(500); // the 0.35 s slide-in
    const stuck = await barStyle(page);
    // Tailwind's shadow utility prepends empty ring layers to computed box-shadow, so match the visible layer
    expect(stuck.shadow.endsWith("rgba(0, 0, 0, 0.08) 5px 0px 30px 0px")).toBe(true);
    expect(stuck).toMatchObject({ bg: "rgb(255, 255, 255)", border: "0px", position: "fixed", top: 0, height });
    // the in-flow wrapper keeps its height, so the page below does not jump
    expect(await header.evaluate((el) => el.getBoundingClientRect().height)).toBe(height);

    // it stays on the way back up, and returns to the flow at the top
    await page.evaluate(() => window.scrollTo(0, 200));
    await page.waitForTimeout(100);
    expect((await barStyle(page)).position).toBe("fixed");
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(header).toHaveAttribute("data-stuck", "false");
    expect((await barStyle(page)).position).toBe("static");
  });
}

test("AC-009: at 360 menu is left, logo centred, search and wishlist hidden, controls 44 px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/nothing/");
  await expect(page.locator(".swiper")).toHaveClass(/swiper-backface-hidden/);
  const header = page.locator("header");
  const menu = await header.getByRole("button", { name: "เมนู" }).boundingBox();
  const logo = await page.locator("#site-logo").boundingBox();
  expect(menu!.x + menu!.width).toBeLessThanOrEqual(logo!.x);
  expect(Math.abs(logo!.x + logo!.width / 2 - 180)).toBeLessThanOrEqual(2);
  for (const name of ["ค้นหา", "รายการโปรด"]) {
    const button = header.getByRole("button", { name, exact: true });
    await expect(button).toHaveCount(0);
    await expect(header.locator(`button[aria-label="${name}"]`)).toHaveCSS("display", "none");
  }
  const account = await header.getByRole("link", { name: "เข้าสู่ระบบ", exact: true }).boundingBox();
  const cart = await header.getByRole("link", { name: "ตะกร้าสินค้า 0 ชิ้น", exact: true }).boundingBox();
  expect(account!.x).toBeGreaterThan(logo!.x + logo!.width);
  expect(cart!.x).toBeGreaterThan(account!.x);
  for (const box of [menu, account, cart]) {
    expect(box!.width).toBeGreaterThanOrEqual(44);
    expect(box!.height).toBeGreaterThanOrEqual(44);
  }
});

test("AC-010: at 1280 the logo starts at the content edge and shows the logo image", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/nothing/");
  const logo = page.locator("#site-logo");
  await expect(logo.getByRole("img", { name: "1577shop" })).toBeVisible();
  const edge = await page.locator("header .container-header").evaluate((el) => {
    const s = getComputedStyle(el);
    return el.getBoundingClientRect().left + parseFloat(s.paddingLeft);
  });
  expect(Math.abs((await logo.boundingBox())!.x - edge)).toBeLessThanOrEqual(1);
});

// Owner ruling 2026-12-07: like live, the header has no max width, so on a wide window the logo and the
// icons stay 30 px from the window edges.
test("AC-010: at 2560 the logo and the last icon stay 30 px from the window edges", async ({ page }) => {
  await page.setViewportSize({ width: 2560, height: 800 });
  await page.goto("/nothing/");
  const logo = await page.locator("#site-logo").boundingBox();
  const icons = await page.locator("header").first().locator("a, button").all();
  const last = await icons[icons.length - 1].boundingBox();
  expect(Math.abs(logo!.x - 30)).toBeLessThanOrEqual(1);
  expect(Math.abs(2560 - (last!.x + last!.width) - 30)).toBeLessThanOrEqual(1);
});

test("AC-010: at 1280 order, nav link type, hover underline, icon sizes and badges", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/nothing/");
  await expect(page.locator(".swiper")).toHaveClass(/swiper-backface-hidden/);
  const header = page.locator("header");
  const nav = header.locator("nav a");
  const all = await nav.all();
  expect(all).toHaveLength(6);
  const logo = await page.locator("#site-logo").boundingBox();
  const navBoxes = await Promise.all(all.map((a) => a.boundingBox()));
  let prev = logo!.x + logo!.width;
  for (const box of navBoxes) {
    expect(box!.x).toBeGreaterThanOrEqual(prev);
    prev = box!.x + box!.width;
  }
  for (const name of ["ค้นหา", "บัญชีของฉัน", "รายการโปรด", "ตะกร้าสินค้า"]) {
    const control =
      name === "ตะกร้าสินค้า"
        ? header.getByRole("link", { name: "ตะกร้าสินค้า 0 ชิ้น", exact: true })
        : name === "บัญชีของฉัน"
          ? header.getByRole("link", { name: "เข้าสู่ระบบ", exact: true })
          : header.getByRole("button", { name, exact: true });
    const box = await control.boundingBox();
    expect(box!.x, name).toBeGreaterThanOrEqual(prev);
    prev = box!.x + box!.width;
    expect(box!.width, name).toBeGreaterThanOrEqual(40);
    expect(box!.height, name).toBeGreaterThanOrEqual(40);
  }
  const target = header.getByRole("link", { name: "สินค้าทั้งหมด", exact: true });
  await target.hover();
  const style = await target.evaluate((el) => {
    const s = getComputedStyle(el);
    return { size: s.fontSize, weight: s.fontWeight, family: s.fontFamily, color: s.color, line: s.textDecorationLine };
  });
  expect(style.size).toBe("15px");
  expect(style.weight).toBe("600");
  expect(style.family).toMatch(/Noto/);
  expect(style.color).toBe("rgb(0, 30, 69)");
  expect(style.line).toBe("underline");
  for (const name of ["รายการโปรด", "ตะกร้าสินค้า"]) {
    const badge = (
      name === "ตะกร้าสินค้า"
        ? header.getByRole("link", { name: "ตะกร้าสินค้า 0 ชิ้น", exact: true })
        : header.getByRole("button", { name, exact: true })
    ).locator("span");
    const box = await badge.boundingBox();
    expect([box!.width, box!.height]).toEqual([18, 18]);
    const b = await badge.evaluate((el) => {
      const s = getComputedStyle(el);
      return { bg: s.backgroundColor, color: s.color, size: s.fontSize, text: el.textContent };
    });
    expect(b).toEqual({ bg: "rgb(116, 206, 226)", color: "rgb(0, 22, 51)", size: "10px", text: "0" });
  }
});

const footerHeadings = ["ช่องทางการติดต่อ", "ผ่านการรับรองโดย", "บริการลูกค้า", "1577 Infinite", "ติดตามโปรโมชั่นพิเศษ"];

test("AC-012: at 1280 footer is flat, four columns, headings Noto Sans Thai 600 navy, links and copyright row", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/nothing/");
  await page.evaluate(() => document.fonts.ready);
  const footer = page.locator("footer");
  const style = await footer.evaluate((el) => {
    const s = getComputedStyle(el);
    return { bg: s.backgroundColor, top: s.borderTopWidth, bottom: s.borderBottomWidth };
  });
  expect(style).toEqual({ bg: "rgba(0, 0, 0, 0)", top: "0px", bottom: "0px" });
  const boxes = [];
  for (const name of footerHeadings) {
    const heading = footer.getByRole("heading", { name, exact: true });
    const h = await heading.evaluate((el) => {
      const s = getComputedStyle(el);
      return { size: s.fontSize, weight: s.fontWeight, color: s.color, family: s.fontFamily };
    });
    expect(h.size, name).toBe("16px");
    expect(h.weight, name).toBe("600");
    expect(h.color, name).toBe("rgb(0, 30, 69)");
    expect(h.family, name).toMatch(/^"?Noto Sans Thai/);
    boxes.push(await heading.boundingBox());
  }
  // contact, service, infinite and follow are side by side; "ผ่านการรับรองโดย" sits under the contact heading
  expect(boxes[2]!.x).toBeGreaterThan(boxes[0]!.x + 100);
  expect(boxes[3]!.x).toBeGreaterThan(boxes[2]!.x + 100);
  expect(boxes[4]!.x).toBeGreaterThan(boxes[3]!.x + 100);
  expect(Math.abs(boxes[0]!.y - boxes[2]!.y)).toBeLessThanOrEqual(1);
  expect(Math.abs(boxes[0]!.y - boxes[4]!.y)).toBeLessThanOrEqual(1);
  await expect(footer.getByRole("heading")).toHaveCount(5);
  const link = footer.getByRole("link", { name: "การจัดส่งสินค้า", exact: true });
  expect(await link.evaluate((el) => ({ size: getComputedStyle(el).fontSize, color: getComputedStyle(el).color }))).toEqual({
    size: "14px",
    color: "rgb(68, 68, 68)",
  });
  await link.hover();
  await expect(link).toHaveCSS("text-decoration-line", "underline");
  // the copyright row: a 1 px rule above the copyright and the payment logos
  const copyright = footer.locator("p", { hasText: "สงวนลิขสิทธิ์" });
  expect(
    await copyright.locator("..").evaluate((el) => {
      const s = getComputedStyle(el);
      return { width: s.borderTopWidth, color: s.borderTopColor };
    }),
  ).toEqual({ width: "1px", color: "rgb(230, 232, 235)" });
  const all = footer.getByRole("link");
  for (const a of await all.all()) {
    if ((await a.getAttribute("data-inline")) !== null) continue; // inside a sentence: exempt (WCAG 2.5.8)
    const box = await a.boundingBox();
    expect(box!.width).toBeGreaterThanOrEqual(24);
    expect(box!.height).toBeGreaterThanOrEqual(24);
  }
});

test("AC-013: at 360 footer is one column, groups stacked in order, service columns are closed accordions; links 44 px high", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/nothing/");
  const footer = page.locator("footer");
  const groups = footer.locator("section");
  await expect(groups).toHaveCount(4);
  const rects = await groups.evaluateAll((els) => els.map((el) => el.getBoundingClientRect()).map((r) => ({ x: r.x, top: r.top, bottom: r.bottom })));
  for (let i = 1; i < rects.length; i++) {
    expect(rects[i].x).toBe(rects[0].x);
    expect(rects[i].top).toBeGreaterThanOrEqual(rects[i - 1].bottom - 1);
  }
  const order = await footer.getByRole("heading").allTextContents();
  expect(order).toEqual(footerHeadings);
  // closed: the service links are not on screen; opening shows them
  const service = footer.getByRole("button", { name: "บริการลูกค้า" });
  await expect(service).toHaveAttribute("aria-expanded", "false");
  await expect(footer.getByRole("link", { name: "ติดต่อเรา", exact: true })).toBeHidden();
  await service.click();
  await expect(service).toHaveAttribute("aria-expanded", "true");
  await expect(footer.getByRole("link", { name: "ติดต่อเรา", exact: true })).toBeVisible();
  for (const a of await footer.locator("a").all()) {
    if (!(await a.isVisible())) continue;
    if ((await a.getAttribute("data-inline")) !== null) continue; // inside a sentence: exempt (WCAG 2.5.8)
    expect((await a.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
});

test("AC-011: at 360 mobile menu rows are at least 48 px high", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/nothing/");
  await expect(page.locator(".swiper")).toHaveClass(/swiper-backface-hidden/);
  await page.getByRole("button", { name: "เมนู", exact: true }).click();
  const rows = page.locator("#mobile-menu li a");
  expect(await rows.count()).toBeGreaterThan(0);
  for (const row of await rows.all()) {
    expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(48);
    expect(await row.evaluate((el) => getComputedStyle(el).fontWeight)).toBe("600");
  }
});
