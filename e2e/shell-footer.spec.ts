import { test, expect } from "./fixtures";
import { certifications, company, infiniteLinks, serviceLinks, socialLinks } from "../src/config/footer";

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/nothing/");
});

test("AC-013: company details, map link, social links, certifications, copyright", async ({ page }) => {
  const footer = page.locator("footer");
  for (const text of [company.name, company.address, company.phoneLabel, company.email, company.copyright]) {
    await expect(footer).toContainText(text);
  }
  await expect(footer.getByRole("link", { name: company.mapLabel })).toHaveAttribute("href", company.mapHref);
  await expect(footer.getByRole("link", { name: company.phoneLabel })).toHaveAttribute("href", "tel:1577");
  for (const social of socialLinks) {
    const link = footer.getByRole("link", { name: social.label, exact: true });
    await expect(link).toHaveAttribute("href", social.href);
    await expect(link).toHaveAttribute("target", "_blank");
  }
  for (const cert of certifications) {
    await expect(footer.locator(`a[href="${cert.href}"]`)).toHaveCount(1);
  }
  const external = footer.locator('a[target="_blank"]');
  expect(await external.count()).toBe(1 + socialLinks.length + certifications.length);
  for (const a of await external.all()) {
    const rel = (await a.getAttribute("rel")) ?? "";
    expect(rel).toContain("noopener");
    expect(rel).toContain("noreferrer");
  }
});

test("AC-013: service and 1577 Infinite links carry the live paths", async ({ page }) => {
  const footer = page.locator("footer");
  for (const { label, href } of [...serviceLinks, ...infiniteLinks]) {
    await expect(footer.locator(`a[href="${href}"]`, { hasText: label }).first()).toBeVisible();
  }
});

test("AC-013: newsletter box is present as on the live site (look only, submitting does nothing)", async ({ page }) => {
  const form = page.locator("footer form");
  await expect(form).toHaveCount(1);
  await expect(form.getByPlaceholder("พิมพ์อีเมลที่นี่...")).toBeVisible();
  await expect(form.getByRole("button", { name: "ลงทะเบียน" })).toBeVisible();
  await form.getByPlaceholder("พิมพ์อีเมลที่นี่...").fill("a@b.co");
  await form.getByRole("button", { name: "ลงทะเบียน" }).click();
  expect(page.url()).toContain("/nothing/");
});
