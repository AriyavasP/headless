// QA check for AC-027 (amended 2026-12-01): card image alt rules, rendered by the real ProductCard.
import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ProductCard } from "../../src/components/catalogue/ProductCard";
import type { Product } from "../../src/lib/woocommerce/types";

const money = (amount: number) => ({ amount, currency: "THB", minorUnit: 2 });
const base = (over: Partial<Product>): Product => ({
  id: 1, slug: "sample-001", name: "Sample Name", sku: "S1",
  price: money(179000), regularPrice: money(179000), salePrice: null, onSale: false,
  inStock: true, images: [], categories: [], brand: null, shortDescription: "", description: "",
  ...over,
});
const imgAlt = (html: string) => /<img[^>]*alt="([^"]*)"/.exec(html)?.[1];

describe("AC-027 (amended): card image alt", () => {
  it("alt equal to the product name renders as empty alt", () => {
    const html = renderToStaticMarkup(<ProductCard product={base({ images: [{ id: 1, src: "/a.svg", alt: "Sample Name" }] })} />);
    expect(imgAlt(html)).toBe("");
  });
  it("product without images renders placeholder with empty alt", () => {
    const html = renderToStaticMarkup(<ProductCard product={base({ images: [] })} />);
    expect(html).toContain("/mock/placeholder.svg");
    expect(imgAlt(html)).toBe("");
  });
  it("editor alt that differs from the name is kept", () => {
    const html = renderToStaticMarkup(<ProductCard product={base({ images: [{ id: 1, src: "/a.svg", alt: "Front view of bottle" }] })} />);
    expect(imgAlt(html)).toBe("Front view of bottle");
  });
  it("alt differing from name only by case or spacing is kept (boundary)", () => {
    const html = renderToStaticMarkup(<ProductCard product={base({ images: [{ id: 1, src: "/a.svg", alt: "sample name" }] })} />);
    expect(imgAlt(html)).toBe("sample name");
  });
  it("empty-string alt from the mapper renders as empty alt (no name repeat)", () => {
    const html = renderToStaticMarkup(<ProductCard product={base({ images: [{ id: 1, src: "/a.svg", alt: "" }] })} />);
    expect(imgAlt(html)).toBe("");
  });
});
