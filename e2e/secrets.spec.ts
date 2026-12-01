import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test, expect } from "./fixtures";

const CANARIES = ["ck_canary", "cs_canary"];

function filesUnder(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? filesUnder(join(dir, entry.name)) : [join(dir, entry.name)],
  );
}

test.describe("AC-030: Woo keys never reach the browser", () => {
  test.skip(
    process.env.WOOCOMMERCE_CONSUMER_KEY !== "ck_canary" || process.env.WOOCOMMERCE_CONSUMER_SECRET !== "cs_canary",
    "run with WOOCOMMERCE_CONSUMER_KEY=ck_canary WOOCOMMERCE_CONSUMER_SECRET=cs_canary so the server is built with them",
  );

  test("no file under .next/static contains a canary", () => {
    const files = filesUnder(join(process.cwd(), ".next", "static"));
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const content = readFileSync(file, "latin1");
      for (const canary of CANARIES) {
        expect(content.includes(canary), `${canary} found in ${file}`).toBe(false);
      }
    }
  });

  for (const path of ["/products/", "/product-category/skincare/"]) {
    test(`no HTML response of ${path} contains a canary`, async ({ request }) => {
      const response = await request.get(path);
      expect(response.status()).toBe(200);
      const html = await response.text();
      for (const canary of CANARIES) {
        expect(html.includes(canary), `${canary} in ${path}`).toBe(false);
      }
    });
  }
});
