import { test, expect } from "./fixtures";
import { company, legalLinks } from "../src/config/footer";

test.beforeEach(async ({ page }) => {
  await page.goto("/nothing/");
});

test("AC-013: company details, social links, legal links, copyright", async ({ page }) => {
  const footer = page.locator("footer");
  for (const text of [company.name, company.address, company.phone, company.email, company.copyright]) {
    await expect(footer).toContainText(text);
  }
  const social = footer.locator('a[target="_blank"]');
  await expect(social).toHaveCount(2);
  for (let i = 0; i < 2; i++) {
    const rel = (await social.nth(i).getAttribute("rel")) ?? "";
    expect(rel).toContain("noopener");
    expect(rel).toContain("noreferrer");
  }
  for (const { label, href } of legalLinks) {
    await expect(footer.getByRole("link", { name: label, exact: true })).toHaveAttribute("href", href);
  }
});

test("AC-013: footer has no form controls", async ({ page }) => {
  await expect(page.locator("footer form, footer input, footer textarea, footer select")).toHaveCount(0);
});
