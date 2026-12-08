import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const pagesDir = join(process.cwd(), "src/content/pages");

type PageTitles = Record<string, string>;

describe("content pages", () => {
  it("has non-empty html files for titled pages except the cookies policy", async () => {
    const titles = JSON.parse(
      await readFile(join(pagesDir, "_titles.json"), "utf8"),
    ) as PageTitles;

    const keys = Object.keys(titles).filter(
      (key) => key !== "privacy/cookies-policy",
    );

    for (const key of keys) {
      const html = await readFile(
        join(pagesDir, `${key.replace(/\//g, "__")}.html`),
        "utf8",
      );

      expect(html.trim().length).toBeGreaterThan(0);
    }
  });
});
