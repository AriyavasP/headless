import { test, expect } from "./fixtures";

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/products/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("AC-001: body colours, size and line-height", async ({ page }) => {
  const body = await page.evaluate(() => {
    const s = getComputedStyle(document.body);
    return { bg: s.backgroundColor, color: s.color, size: s.fontSize, line: parseFloat(s.lineHeight) };
  });
  expect(body.bg).toBe("rgb(248, 250, 252)");
  expect(body.color).toBe("rgb(0, 30, 69)");
  expect(body.size).toBe("15px");
  expect(Math.abs(body.line - 25.71)).toBeLessThanOrEqual(0.1);
});

test("AC-002: font families, loaded faces, same-host font files", async ({ page }) => {
  const fonts = await page.evaluate(async () => {
    // Prompt is used by the footer headings built in a later task: probe it so its face is requested.
    const probe = document.createElement("span");
    probe.style.fontFamily = "var(--font-footer)";
    probe.style.fontWeight = "600";
    probe.textContent = "ทดสอบ";
    document.body.appendChild(probe);
    await document.fonts.ready;
    await Promise.all([
      document.fonts.load("400 15px 'IBM Plex Sans Thai Looped'", "ก"),
      document.fonts.load("600 15px 'IBM Plex Sans Thai Looped'", "ก"),
      document.fonts.load("600 15px 'Noto Sans Thai'", "ก"),
      document.fonts.load("600 15px 'Prompt'", "ก"),
    ]);
    const families = (el: Element) => getComputedStyle(el).fontFamily;
    const checks = ["400 15px 'IBM Plex Sans Thai Looped'", "600 15px 'IBM Plex Sans Thai Looped'", "600 15px 'Noto Sans Thai'", "600 15px 'Prompt'"].map((f) =>
      document.fonts.check(f, "ก"),
    );
    return {
      body: families(document.body),
      h1: families(document.querySelector("h1:not([hidden])") ?? document.body),
      footer: families(probe),
      checks,
    };
  });
  expect(fonts.body).toMatch(/^"?IBM Plex Sans Thai Looped/);
  expect(fonts.h1).toMatch(/^"?Noto Sans Thai/);
  expect(fonts.footer).toMatch(/^"?Prompt/);
  expect(fonts.checks).toEqual([true, true, true, true]);
});

test("utilities override the heading defaults", async ({ page }) => {
  await page.goto("/nothing/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const r = await page.evaluate(() => {
    const footerH2s = [...document.querySelectorAll("footer h2")].map((h) => {
      const s = getComputedStyle(h);
      return { family: s.fontFamily, weight: s.fontWeight };
    });
    const plain = document.createElement("h2");
    plain.textContent = "ทดสอบ";
    document.body.appendChild(plain);
    const s = getComputedStyle(plain);
    return { footerH2s, plain: { family: s.fontFamily, weight: s.fontWeight, line: parseFloat(s.lineHeight), size: parseFloat(s.fontSize) } };
  });
  expect(r.footerH2s.length).toBeGreaterThan(0);
  for (const h of r.footerH2s) {
    expect(h.family).toMatch(/^"?Prompt/);
    expect(h.weight).toBe("600");
  }
  expect(r.plain.family).toMatch(/^"?(IBM Plex Sans Thai Looped|Noto Sans Thai)/);
  expect(r.plain.weight).toBe("600");
  expect(r.plain.line).toBeCloseTo(r.plain.size * 1.4, 1);
});

for (const [width, x, w] of [
  [360, 15, 330],
  [1280, 40, 1200],
] as const) {
  test(`AC-003: listing content at ${width}px starts at x=${x}, width ${w}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/products/");
    const h1 = page.getByRole("heading", { level: 1 });
    await expect(h1).toBeVisible();
    const box = await h1.locator("../..").evaluate((el) => {
      const s = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return { x: r.x + parseFloat(s.paddingLeft), w: r.width - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) };
    });
    expect(box.x).toBe(x);
    expect(box.w).toBe(w);
  });
}

for (const path of ["/products/", "/product/sample-001/"]) {
  test(`AC-006: type rules on ${path} at 360px`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const bad = await page.evaluate(() => {
      const out: string[] = [];
      const visible = (el: Element) => {
        const r = el.getBoundingClientRect();
        const s = getComputedStyle(el);
        return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none";
      };
      for (const el of document.body.querySelectorAll("*")) {
        if (!visible(el)) continue;
        const own = [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim());
        if (!own) continue;
        const s = getComputedStyle(el);
        const size = parseFloat(s.fontSize);
        const line = parseFloat(s.lineHeight);
        const tag = el.tagName.toLowerCase();
        const name = `${tag}: ${el.textContent?.trim().slice(0, 30)}`;
        if (s.letterSpacing !== "normal") out.push(`${name} letter-spacing ${s.letterSpacing}`);
        if (/^h[1-6]$/.test(tag)) {
          if (Math.abs(line - size * 1.4) > 0.1) out.push(`${name} heading line-height ${line}/${size}`);
        } else if (!(line >= size * 1.5 - 0.01)) {
          out.push(`${name} line-height ${line}/${size}`);
        }
      }
      return out;
    });
    expect(bad).toEqual([]);
  });
}

test("AC-030: no horizontal overflow at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const scrollWidth = () => page.evaluate(() => document.documentElement.scrollWidth);
  for (const path of ["/products/", "/product/sample-005/"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await scrollWidth(), path).toBeLessThanOrEqual(320);
  }
  await page.goto("/products/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const hamburger = page.getByRole("button", { name: "เมนู", exact: true });
  await hamburger.click();
  await expect(hamburger).toHaveAttribute("aria-expanded", "true");
  expect(await scrollWidth(), "mobile menu open").toBeLessThanOrEqual(320);
});
