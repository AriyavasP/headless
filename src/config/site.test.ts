import { afterEach, describe, expect, it } from "vitest";
import { isIndexableSite, siteUrl } from "./site";

const original = process.env.SITE_URL;
afterEach(() => {
  if (original === undefined) delete process.env.SITE_URL;
  else process.env.SITE_URL = original;
});

describe("site url", () => {
  it("defaults to the live shop, which may be indexed", () => {
    delete process.env.SITE_URL;
    expect(siteUrl()).toBe("https://www.1577shop.co.th");
    expect(isIndexableSite()).toBe(true);
  });

  it("uses the configured dev host and keeps it out of search engines", () => {
    process.env.SITE_URL = "https://cicd.1577shop.net/";
    expect(siteUrl()).toBe("https://cicd.1577shop.net");
    expect(isIndexableSite()).toBe(false);
  });

  it("falls back to the live shop for an invalid value", () => {
    process.env.SITE_URL = "not a url";
    expect(siteUrl()).toBe("https://www.1577shop.co.th");
  });
});
