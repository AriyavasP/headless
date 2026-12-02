import { test, expect } from "./fixtures";

const NAME = "span.\\[overflow-wrap\\:anywhere\\]";
const cards = (page: import("@playwright/test").Page) => page.locator("main a[href^='/product/']");

test.describe("AC-014: card layout", () => {
  for (const [width, columns, padding] of [
    [360, 2, 7.5],
    [768, 3, 7.5],
    [1024, 4, 15],
    [1280, 4, 15],
  ] as const) {
    test(`${width}px: ${columns} columns, borderless square cards, 2-line titles`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/products/");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await page.evaluate(() => document.fonts.ready);

      const links = cards(page);
      await expect(links).toHaveCount(12);
      const xs = await links.evaluateAll((els) => [...new Set(els.slice(0, 12).map((el) => Math.round(el.getBoundingClientRect().x)))]);
      expect(xs.length).toBe(columns);

      const first = links.nth(0);
      const style = await first.evaluate((el) => {
        const s = getComputedStyle(el);
        return { bg: s.backgroundColor, border: s.borderTopWidth, radius: s.borderTopLeftRadius, shadow: s.boxShadow, pl: s.paddingLeft, pr: s.paddingRight };
      });
      expect(style.bg).toBe("rgba(0, 0, 0, 0)");
      expect(style.border).toBe("0px");
      expect(style.radius).toBe("0px");
      expect(style.shadow).toBe("none");
      expect(style.pl).toBe(`${padding}px`);
      expect(style.pr).toBe(`${padding}px`);

      const img = first.locator("img");
      const imgBox = (await img.boundingBox())!;
      expect(Math.abs(imgBox.width - imgBox.height)).toBeLessThanOrEqual(1);
      expect(await img.evaluate((el) => getComputedStyle(el).borderTopLeftRadius)).toBe("0px");
      expect(await img.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(255, 255, 255)");

      // Every title sits at the bottom of a two-line box, so the price tops of the first row line up.
      const priceTops = await links.evaluateAll((els, n) => els.slice(0, n).map((el) => Math.round(el.querySelector(":scope > span:last-child")!.getBoundingClientRect().top)), columns);
      expect(new Set(priceTops).size).toBe(1);

      const title = first.locator(NAME);
      const t = await title.evaluate((el) => {
        const s = getComputedStyle(el);
        return { size: s.fontSize, weight: s.fontWeight, line: s.lineHeight, align: s.textAlign, family: s.fontFamily, clamp: s.webkitLineClamp, h: el.parentElement!.clientHeight };
      });
      expect(t.size).toBe("15px");
      expect(t.weight).toBe("600");
      expect(t.line).toBe("22.5px");
      expect(t.align).toBe("center");
      expect(t.clamp).toBe("2");
      expect(t.h).toBeGreaterThanOrEqual(45);
      expect(t.family).toMatch(/^"?Noto Sans Thai/);
      expect(await page.evaluate(() => document.fonts.check("600 15px 'Noto Sans Thai'", "ก"))).toBe(true);

      // Position 3 has a 120-character name: still 2 lines, inside its card, name whole in the link name.
      const long = links.nth(2);
      const longTitle = long.locator(NAME);
      const text = (await longTitle.innerText()).trim();
      expect(text.length).toBe(120);
      expect(await longTitle.evaluate((el) => el.clientHeight)).toBeLessThanOrEqual(45);
      const lb = (await long.boundingBox())!;
      const tb = (await longTitle.boundingBox())!;
      expect(tb.x).toBeGreaterThanOrEqual(lb.x);
      expect(tb.x + tb.width).toBeLessThanOrEqual(lb.x + lb.width);
      expect(tb.y + tb.height).toBeLessThanOrEqual(lb.y + lb.height);
      await expect(long).toHaveAccessibleName(new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    });
  }
});

test("UX-006 / AC-014: the price is 10 px under the title text on every card, one-line titles included", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/products/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const gaps = await cards(page).evaluateAll((els) =>
    els.map((el) => {
      const title = el.querySelector("span.\\[overflow-wrap\\:anywhere\\]")!.getBoundingClientRect();
      const price = el.querySelector(":scope > span:last-child")!.getBoundingClientRect();
      return Math.round(price.top - title.bottom);
    }),
  );
  expect(gaps.length).toBe(12);
  for (const gap of gaps) expect(Math.abs(gap - 10)).toBeLessThanOrEqual(1);
});

test("AC-015: price block under the title, sale and regular price styles", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/products/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  const second = cards(page).nth(1);
  const sale = second.getByText("฿990.00", { exact: true });
  const del = second.locator("del");
  await expect(sale).toHaveCSS("font-weight", "600");
  await expect(sale).toHaveCSS("color", "rgb(198, 16, 16)");
  await expect(sale).toHaveCSS("font-size", "15px");
  await expect(del).toHaveText("฿1,290.00");
  await expect(del).toHaveCSS("font-weight", "400");
  await expect(del).toHaveCSS("color", "rgb(102, 102, 102)");
  await expect(del).toHaveCSS("font-size", "15px");
  await expect(del).toHaveCSS("text-decoration-line", "line-through");
  const sb = (await sale.boundingBox())!;
  const db = (await del.boundingBox())!;
  expect(Math.round(db.x - (sb.x + sb.width))).toBe(5);

  const title = (await second.locator(NAME).boundingBox())!;
  const price = (await second.locator(":scope > span:last-child").boundingBox())!;
  expect(Math.round(price.y - (title.y + title.height))).toBe(10);
  const card = (await second.boundingBox())!;
  const group = (await second.locator(":scope > span:last-child > span").boundingBox())!;
  expect(Math.abs(group.x + group.width / 2 - (card.x + card.width / 2))).toBeLessThanOrEqual(1);

  const first = cards(page).nth(0);
  const single = first.getByText("฿1,790.00", { exact: true });
  await expect(single).toHaveCount(1);
  await expect(single).toHaveCSS("font-weight", "600");
  await expect(single).toHaveCSS("color", "rgb(0, 30, 69)");
  await expect(first.locator("del")).toHaveCount(0);
  await expect(second).toHaveAccessibleName(/ราคาลดเหลือ\s*฿990\.00\s*ราคาปกติ\s*฿1,290\.00/);
});

for (const width of [360, 1280]) {
  test(`UX-006: 120-character name at ${width}px stays in 2 lines and opens the product page`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/products/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const card = cards(page).nth(2);
    const title = card.locator(NAME);
    const name = (await title.innerText()).trim();
    expect(await title.evaluate((el) => el.clientHeight)).toBeLessThanOrEqual(45);
    const cb = (await card.boundingBox())!;
    const tb = (await title.boundingBox())!;
    expect(tb.x + tb.width).toBeLessThanOrEqual(cb.x + cb.width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await card.click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  });
}

test.describe("AC-014: grid gaps", () => {
  for (const width of [360, 1280]) {
    test(`${width}px: row gap 30px, column gap 0`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/products/");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const grid = cards(page).first().locator("xpath=ancestor::ul[1]");
      await expect(grid).toHaveCSS("row-gap", "30px");
      await expect(grid).toHaveCSS("column-gap", "0px");
    });
  }
});

test.describe("AC-016: listing page header", () => {
  for (const [url, line] of [
    ["/products/", "แสดง 12 จาก 30 รายการ"],
    ["/products/?page=3", "แสดง 6 จาก 30 รายการ"],
    ["/product-category/product-health/", "แสดง 5 จาก 5 รายการ"],
  ] as const) {
    for (const [width, top] of [
      [360, 60],
      [1280, 80],
    ] as const) {
      test(`${url} at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(url);
        const h1 = page.getByRole("heading", { level: 1 });
        await expect(h1).toBeVisible();
        await page.evaluate(() => document.fonts.ready);
        await expect(h1).toHaveCSS("font-size", "26px");
        await expect(h1).toHaveCSS("font-weight", "600");
        await expect(h1).toHaveCSS("color", "rgb(0, 30, 69)");
        await expect(h1).toHaveCSS("text-align", "center");
        expect(await h1.evaluate((el) => getComputedStyle(el).fontFamily)).toMatch(/^"?Noto Sans Thai/);
        const band = h1.locator("..");
        await expect(band).toHaveCSS("padding-top", `${top}px`);
        const results = band.getByText(line, { exact: true });
        await expect(results).toHaveCount(1);
        await expect(results).toHaveCSS("font-size", "14px");
        await expect(results).toHaveCSS("color", "rgb(102, 102, 102)");
        const hb = (await h1.boundingBox())!;
        expect(Math.abs(hb.x + hb.width / 2 - width / 2)).toBeLessThanOrEqual(1);
      });
    }
  }
});

test("AC-017 / UX-010: pagination is one row at 360 on pages 1, 2 and 3", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  for (const n of [1, 2, 3]) {
    await page.goto(n === 1 ? "/products/" : `/products/?page=${n}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const nav = page.getByRole("navigation", { name: "เลือกหน้า" });
    const boxes = await nav.getByRole("link").evaluateAll((els) => els.map((e) => e.getBoundingClientRect()));
    expect(new Set(boxes.map((b) => Math.round(b.top))).size, `tops on page ${n}`).toBe(1);
    const list = (await nav.locator("ul").boundingBox())!;
    expect(list.height, `list height on page ${n}`).toBeLessThanOrEqual(boxes[0].height + 1);
    for (const b of boxes) {
      expect(b.height).toBeGreaterThanOrEqual(44);
      expect(b.width).toBeGreaterThanOrEqual(44);
    }
  }
  await expect(page.getByRole("link", { name: "ก่อนหน้า" })).toBeVisible();
});

test.describe("AC-017 / UX-010: pagination pills", () => {
  for (const [width, size] of [
    [360, 44],
    [1280, 40],
  ] as const) {
    test(`page 2 at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/products/?page=2");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const nav = page.getByRole("navigation", { name: "เลือกหน้า" });

      const current = nav.getByRole("link", { name: "หน้า 2", exact: true });
      await expect(current).toHaveAttribute("aria-current", "page");
      await expect(current).toHaveCSS("background-color", "rgb(0, 30, 69)");
      await expect(current).toHaveCSS("color", "rgb(255, 255, 255)");
      await expect(current).toHaveCSS("border-top-left-radius", "9999px");
      const cb = (await current.boundingBox())!;
      expect(Math.round(cb.width)).toBe(size);
      expect(Math.round(cb.height)).toBe(size);

      for (const name of ["หน้า 1", "หน้า 3"]) {
        const other = nav.getByRole("link", { name, exact: true });
        await expect(other).not.toHaveAttribute("aria-current", /.*/);
        await expect(other).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
        await expect(other).toHaveCSS("color", "rgb(0, 30, 69)");
        await expect(other).toHaveCSS("border-top-width", "1px");
        await expect(other).toHaveCSS("border-top-color", "rgb(230, 232, 235)");
        const ob = (await other.boundingBox())!;
        expect(Math.round(ob.width)).toBe(size);
        expect(Math.round(ob.height)).toBe(size);
      }

      const previous = nav.getByRole("link", { name: "ก่อนหน้า" });
      const next = nav.getByRole("link", { name: "ถัดไป" });
      await expect(previous).toHaveAttribute("href", "/products/");
      await expect(next).toHaveAttribute("href", "/products/?page=3");
      for (const link of [previous, next]) {
        await expect(link).toHaveCSS("border-top-left-radius", "9999px");
        await expect(link).toHaveCSS("border-top-width", "1px");
        const b = (await link.boundingBox())!;
        expect(Math.round(b.height)).toBe(size);
        expect(b.width).toBeGreaterThanOrEqual(44);
      }

      const row = (await nav.locator("ul").boundingBox())!;
      expect(row.x).toBeGreaterThanOrEqual(0);
      expect(row.width).toBeLessThanOrEqual(width === 360 ? 330 : 1280);
      expect(row.height).toBeLessThanOrEqual(size + 1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    });
  }
});
