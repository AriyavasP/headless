import { describe, expect, it } from "vitest";
import type { Product } from "@/lib/woocommerce/types";
import {
  breadcrumbJsonLd,
  jsonLdString,
  organizationJsonLd,
  plainDescription,
  productJsonLd,
} from "./seo";

const product: Product = {
  id: 1,
  slug: "test-product",
  name: "Test Product",
  sku: "SKU-1",
  price: { amount: 19900, currency: "THB", minorUnit: 2 },
  regularPrice: { amount: 19900, currency: "THB", minorUnit: 2 },
  salePrice: null,
  onSale: false,
  inStock: true,
  images: [{ id: 1, src: "/img.jpg", alt: "Test" }],
  categories: [],
  brand: { id: 1, slug: "brand", name: "Brand" },
  shortDescription: "<p>Short</p>",
  description: "<p>Long description</p>",
};

describe("seo", () => {
  it("strips tags, blocks and entities", () => {
    expect(plainDescription("<script>x</script><style>y</style><p>Hello &amp; <b>world</b></p>")).toBe(
      "Hello & world",
    );
  });

  it("truncates at a space and hard cuts Thai", () => {
    expect(plainDescription("hello world", 10)).toBe("hello…");
    expect(plainDescription("กขคงจ", 3)).toBe("กข…");
  });

  it("escapes less than in JSON-LD", () => {
    const value = jsonLdString({ html: "</script>" });
    expect(value).toContain("\\u003c/script>");
    expect(value).not.toContain("<");
  });

  it("builds product JSON-LD", () => {
    const data = productJsonLd(product, "https://example.com/product/test-product/") as {
      "@type"?: string;
      name?: string;
      image?: string[];
      description?: string;
      brand?: { name?: string };
      offers?: { price?: string; priceCurrency?: string; availability?: string; url?: string };
      sku?: string;
    };
    expect(data["@type"]).toBe("Product");
    expect(data.name).toBe("Test Product");
    expect(data.image?.[0]).toMatch(/^https?:\/\//);
    expect(data.description).toBe("Long description");
    expect(data.brand?.name).toBe("Brand");
    expect(data.offers?.price).toBe("199");
    expect(data.offers?.priceCurrency).toBe("THB");
    expect(data.offers?.availability).toBe("https://schema.org/InStock");
    expect(data.offers?.url).toBe("https://example.com/product/test-product/");
    expect(data.sku).toBeUndefined();
  });

  it("builds breadcrumb JSON-LD", () => {
    const data = breadcrumbJsonLd([
      { name: "Home", url: "https://example.com/" },
      { name: "Product" },
    ]) as { itemListElement: { position: number; name: string; item?: string }[] };
    expect(data.itemListElement[0]).toMatchObject({
      position: 1,
      name: "Home",
      item: "https://example.com/",
    });
    expect(data.itemListElement[1]).toMatchObject({ position: 2, name: "Product" });
    expect(data.itemListElement[1].item).toBeUndefined();
  });

  it("builds organization JSON-LD", () => {
    const data = organizationJsonLd("https://example.com") as {
      legalName?: string;
      sameAs?: string[];
      url?: string;
    };
    expect(data.legalName).toBe("บริษัท 1577 อินฟินิท จำกัด");
    expect(data.url).toBe("https://example.com");
    expect(data.sameAs?.length).toBeGreaterThan(0);
  });
});
