import { test, expect } from "./fixtures";

test("AC-001: GET /products/ is 200 and shows the mock product at position 1", async ({ request }) => {
  const response = await request.get("/products/");
  expect(response.status()).toBe(200);
  expect(await response.text()).toMatch(/สินค้าตัวอย่าง 1(?!\d)/);
});
