import { describe, expect, it } from "vitest";
import { parsePopup, safeStorefrontPath } from "./popup";

const valid = { id: "12-1700000000", imageUrl: "https://shop.example/wp-content/uploads/a.webp", width: 1376, height: 768, alt: "โปรโมชัน", link: "/products/" };

describe("parsePopup", () => {
  it("accepts what the plugin sends", () => {
    expect(parsePopup(valid)).toEqual({ ...valid, imageUrl: "https://shop.example/wp-content/uploads/a.webp" });
  });

  it("accepts an image on this site", () => {
    expect(parsePopup({ ...valid, imageUrl: "/wp-content/uploads/a.webp" })?.imageUrl).toBe("/wp-content/uploads/a.webp");
  });

  it("means no popup when the plugin sends null, or anything unusable", () => {
    for (const raw of [null, undefined, "x", 5, [], {}, { ...valid, id: "" }, { ...valid, imageUrl: "" }, { ...valid, width: 0 }, { ...valid, height: -1 }, { ...valid, width: 1.5 }, { ...valid, width: "1376" }]) {
      expect(parsePopup(raw)).toBeNull();
    }
  });

  it("refuses image addresses that are not http(s) or same-site", () => {
    for (const imageUrl of ["javascript:alert(1)", "data:image/png;base64,AAAA", "//evil.example/a.png", "ftp://x/a.png", "not a url"]) {
      expect(parsePopup({ ...valid, imageUrl })).toBeNull();
    }
  });

  it("keeps the link on the storefront", () => {
    expect(parsePopup({ ...valid, link: "https://evil.example" })?.link).toBe("/products/");
    expect(parsePopup({ ...valid, link: "//evil.example" })?.link).toBe("/products/");
    expect(parsePopup({ ...valid, link: undefined })?.link).toBe("/products/");
    expect(parsePopup({ ...valid, link: "/product-category/skincare/" })?.link).toBe("/product-category/skincare/");
  });

  it("trims a missing or long alt", () => {
    expect(parsePopup({ ...valid, alt: undefined })?.alt).toBe("");
    expect(parsePopup({ ...valid, alt: "ก".repeat(500) })?.alt).toHaveLength(200);
  });
});

describe("safeStorefrontPath", () => {
  it("allows storefront paths with a query", () => {
    expect(safeStorefrontPath("/products/?brands=trylagina")).toBe("/products/?brands=trylagina");
  });

  it("replaces anything that could leave the site or run code", () => {
    for (const value of ["javascript:alert(1)", "/\\evil.example", '/x"onclick="y', "/a b", "products", "", "   ", 5, null]) {
      expect(safeStorefrontPath(value)).toBe("/products/");
    }
  });
});
