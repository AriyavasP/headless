import { describe, expect, it } from "vitest";
import images from "./home-images.json";
import { categorySections, categoryTiles, faqs, heroSlides, usps } from "./home";

const files = new Set(images.map((i) => i.file));
const allImages = [
  ...heroSlides.map((c) => c.image),
  ...categoryTiles.map((t) => t.image),
];

describe("home config", () => {
  it("has the expected counts", () => {
    expect(heroSlides).toHaveLength(7);
    expect(categoryTiles).toHaveLength(3);
    expect(categorySections).toHaveLength(3);
    expect(faqs).toHaveLength(4);
    expect(usps).toHaveLength(3);
  });

  it("gives every banner a non-empty alt", () => {
    for (const b of heroSlides) expect(b.image.alt.trim()).not.toBe("");
  });

  it("keeps every banner square so it fits its box whole", () => {
    for (const b of heroSlides) expect(b.image.width).toBe(b.image.height);
  });

  it("uses only files listed in home-images.json with positive integer sizes", () => {
    for (const img of allImages) {
      expect(files.has(img.file)).toBe(true);
      expect(Number.isInteger(img.width) && img.width > 0).toBe(true);
      expect(Number.isInteger(img.height) && img.height > 0).toBe(true);
    }
  });

  it("links tiles and sections to the category paths", () => {
    const paths = ["/product-category/skincare/", "/product-category/product-health/", "/product-category/healthy/"];
    expect(categoryTiles.map((t) => t.href)).toEqual(paths);
    expect(categorySections.map((s) => s.href)).toEqual(paths);
    expect(categorySections.map((s) => s.slug)).toEqual(["skincare", "product-health", "healthy"]);
  });

  it("orders the section titles as the requirements do", () => {
    expect(categorySections.map((s) => s.title)).toEqual(["สินค้าบำรุงผิว", "สินค้าเพื่อสุขภาพ", "สินค้าอาหารเสริม"]);
  });

  it("keeps hero and banner links inside the site", () => {
    for (const c of heroSlides) expect(c.href.startsWith("/")).toBe(true);
  });
});
