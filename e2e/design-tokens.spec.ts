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
