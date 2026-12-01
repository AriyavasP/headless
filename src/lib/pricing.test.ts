import { describe, expect, it } from "vitest";
import { getPriceDisplay } from "./pricing";
import type { Money, Product } from "./woocommerce/types";

const thb = (amount: number): Money => ({ amount, currency: "THB", minorUnit: 2 });

function product(over: Partial<Product>): Product {
  return {
    id: 1,
    slug: "p",
    name: "P",
    sku: "SKU",
    price: thb(129000),
    regularPrice: thb(129000),
    salePrice: null,
    onSale: false,
    inStock: true,
    images: [],
    categories: [],
    brand: null,
    shortDescription: "",
    description: "",
    ...over,
  };
}

describe("getPriceDisplay", () => {
  it("returns sale with sale and regular price when on sale and sale is below regular", () => {
    const p = product({ onSale: true, price: thb(99000), salePrice: thb(99000), regularPrice: thb(129000) });
    expect(getPriceDisplay(p)).toEqual({ kind: "sale", sale: thb(99000), regular: thb(129000) });
  });

  it("returns single when not on sale", () => {
    expect(getPriceDisplay(product({ onSale: false }))).toEqual({ kind: "single", price: thb(129000) });
  });

  it("returns single when sale equals regular", () => {
    const p = product({ onSale: true, salePrice: thb(129000) });
    expect(getPriceDisplay(p)).toEqual({ kind: "single", price: thb(129000) });
  });

  it("returns single when on sale without a sale price", () => {
    const p = product({ onSale: true, salePrice: null });
    expect(getPriceDisplay(p)).toEqual({ kind: "single", price: thb(129000) });
  });

  it("returns single when sale is greater than regular", () => {
    const p = product({ onSale: true, salePrice: thb(150000) });
    expect(getPriceDisplay(p)).toEqual({ kind: "single", price: thb(129000) });
  });
});
