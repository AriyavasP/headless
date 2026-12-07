import { expect, test } from "@playwright/test";

function appUrl(path: string): string {
  const baseURL = test.info().project.use.baseURL;
  if (!baseURL) {
    throw new Error("baseURL is required for auth e2e tests");
  }
  return new URL(path, baseURL).toString();
}

test.describe("auth login", () => {
  test("mock login flow updates account header link and supports sign out", async ({
    page,
  }) => {
    await page.goto("/");

    const signInLink = page.getByRole("link", { name: "เข้าสู่ระบบ" });
    await expect(signInLink).toHaveAttribute("href", "/login/");
    await signInLink.click();

    await expect(page).toHaveURL(appUrl("/login/"));
    await expect(
      page.getByRole("heading", { name: "เข้าสู่ระบบ" }),
    ).toBeVisible();

    await page
      .getByRole("button", { name: "เข้าสู่ระบบด้วยบัญชีทดสอบ" })
      .click();

    await expect(page).toHaveURL(appUrl("/"));
    await page.getByRole("link", { name: "บัญชีของฉัน" }).click();
    await expect(page).toHaveURL(appUrl("/account/"));
    await expect(
      page.getByRole("heading", { name: "บัญชีของฉัน" }),
    ).toBeVisible();
    await expect(page.getByText("สวัสดี", { exact: false })).toBeVisible();
    await expect(
      page.getByRole("button", { name: "ออกจากระบบ" }),
    ).toBeVisible();

    const signedInAccountLink = page.getByRole("link", {
      name: "บัญชีของฉัน",
    });
    await expect(signedInAccountLink).toHaveAttribute("href", "/account/");

    await page.getByRole("button", { name: "ออกจากระบบ" }).click();

    await expect(page).toHaveURL(appUrl("/"));
    await expect(
      page.getByRole("link", { name: "เข้าสู่ระบบ" }),
    ).toHaveAttribute("href", "/login/");
  });

  test("signed out account page redirects to login", async ({ page }) => {
    await page.goto("/account/");

    await expect(page).toHaveURL(/\/login\/\?redirect=%2Faccount%2F$/);
    await expect(
      page.getByRole("heading", { name: "เข้าสู่ระบบ" }),
    ).toBeVisible();
  });

  test("invalid callback state shows the invalid-state alert", async ({
    page,
  }) => {
    await page.goto("/auth/callback/?state=bad&code=x");

    await expect(page).toHaveURL(appUrl("/login/?error=invalid_state"));
    const alert = page.getByRole("alert").filter({ hasText: "สถานะการเข้าสู่ระบบไม่ถูกต้อง" });
    await expect(alert).toBeVisible();
    await expect(alert).toContainText("สถานะการเข้าสู่ระบบไม่ถูกต้อง");
  });

  test("open redirect target falls back to the site root", async ({ page }) => {
    await page.goto("/login/?redirect=//evil.com");

    await page
      .getByRole("button", { name: "เข้าสู่ระบบด้วยบัญชีทดสอบ" })
      .click();

    await expect(page).toHaveURL(appUrl("/"));
    await expect(page).not.toHaveURL(/evil\.com/);
    expect(new URL(page.url()).origin).toBe(new URL(appUrl("/")).origin);
  });
});
