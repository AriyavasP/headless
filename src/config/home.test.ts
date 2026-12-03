import { describe, expect, it } from "vitest";
import images from "./home-images.json";
import { banners, categorySections, categoryTiles, faqs, heroCards, usps } from "./home";

const files = new Set(images.map((i) => i.file));
const allImages = [
  ...heroCards.map((c) => c.image),
  ...banners.map((b) => b.image),
  ...categoryTiles.map((t) => t.image),
];

describe("home config", () => {
  it("has the expected counts", () => {
    expect(heroCards).toHaveLength(3);
    expect(banners.length).toBe(7);
    expect(categoryTiles).toHaveLength(3);
    expect(categorySections).toHaveLength(3);
    expect(faqs).toHaveLength(4);
    expect(usps).toHaveLength(3);
  });

  it("gives every banner a non-empty alt", () => {
    for (const b of banners) expect(b.image.alt.trim()).not.toBe("");
  });

  it("lists the seven banners in the reference order with hrefs and alts", () => {
    expect(banners.map((b) => b.image.file)).toEqual([
      "hero-1.webp",
      "hero-2.webp",
      "banner-1.webp",
      "banner-3.webp",
      "banner-4.webp",
      "hero-3.webp",
      "banner-5.webp",
    ]);
    for (const b of banners) expect(b.href).toBe("/products/");
    expect(banners.map((b) => b.image.alt)).toEqual([
      "แบนเนอร์โปรโมชั่น 1577shop 1",
      "แบนเนอร์โปรโมชั่น 1577shop 2",
      "แบนเนอร์โปรโมชั่น 1577shop 3",
      "แบนเนอร์โปรโมชั่น 1577shop 4",
      "แบนเนอร์โปรโมชั่น 1577shop 5",
      "แบนเนอร์โปรโมชั่น 1577shop 6",
      "แบนเนอร์โปรโมชั่น 1577shop 7",
    ]);
  });

  it("keeps every banner square so it fits its box whole", () => {
    for (const b of banners) expect(b.image.width).toBe(b.image.height);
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
    for (const c of heroCards) expect(c.href.startsWith("/")).toBe(true);
    for (const b of banners) expect(b.href.startsWith("/")).toBe(true);
  });
});
