import { expect, test, type Page } from "@playwright/test";

function expectNoCredentialsInUrl(
  url: string,
  email: string,
  password: string,
): void {
  expect(url).not.toContain(email);
  expect(url).not.toContain(password);
  expect(url).not.toContain(encodeURIComponent(email));
  expect(url).not.toContain(encodeURIComponent(password));
}

async function signOut(page: Page): Promise<void> {
  await page.goto("/account/");
  const button = page
    .getByRole("button", { name: /ออกจากระบบ|logout|sign out/i })
    .first();

  if (await button.isVisible().catch(() => false)) {
    await button.click();
  } else {
    await page
      .getByRole("link", { name: /ออกจากระบบ|logout|sign out/i })
      .first()
      .click();
  }

  await page.waitForURL((url) => url.pathname === "/");
}

test("password registration and login flow", async ({ page }) => {
  const email = `user${Date.now()}@example.com`;
  const password = "password123";

  await page.goto("/register/");
  await page.locator("main").getByLabel("อีเมล").fill(email);
  await page.locator("main").getByLabel("รหัสผ่าน").fill(password);
  await page.getByRole("button", { name: "สมัครสมาชิก", exact: true }).click();

  await expect(page.locator('a[href="/account/"]').first()).toBeVisible();
  expectNoCredentialsInUrl(page.url(), email, password);

  await signOut(page);

  await page.goto("/login/");
  await page.locator("main").getByLabel("อีเมล").fill(email);
  await page.locator("main").getByLabel("รหัสผ่าน").fill(password);
  await page.getByRole("button", { name: "เข้าสู่ระบบ", exact: true }).click();

  await expect(page.locator('a[href="/account/"]').first()).toBeVisible();
  expectNoCredentialsInUrl(page.url(), email, password);

  await signOut(page);

  await page.goto("/login/");
  await page.locator("main").getByLabel("อีเมล").fill(email);
  await page.locator("main").getByLabel("รหัสผ่าน").fill("wrong-password");
  await page.getByRole("button", { name: "เข้าสู่ระบบ", exact: true }).click();

  await expect(page.locator("main").getByRole("alert")).toContainText(
    "อีเมลหรือรหัสผ่านไม่ถูกต้อง",
  );
  expectNoCredentialsInUrl(page.url(), email, "wrong-password");

  await page.goto("/register/");
  await page.locator("main").getByLabel("อีเมล").fill(email);
  await page.locator("main").getByLabel("รหัสผ่าน").fill(password);
  await page.getByRole("button", { name: "สมัครสมาชิก", exact: true }).click();

  await expect(page.locator("main").getByRole("alert")).toContainText(
    "สมัครสมาชิกไม่สำเร็จ",
  );
  expectNoCredentialsInUrl(page.url(), email, password);
});
