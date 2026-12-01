import { test, expect } from "./fixtures";

test("AC-014: GET / is a temporary redirect to /products/", async ({ request }) => {
  const response = await request.get("/", { maxRedirects: 0 });
  expect(response.status()).toBe(307);
  expect(response.headers()["location"]).toMatch(/\/products\/$/);
});
