import { describe, expect, it } from "vitest";
import { mapCategory, mapProduct } from "./mappers";
import { MappingError, type Money, type StoreApiProduct } from "./types";

const NAME = "เซรั่มบำรุงผิวหน้า สูตรเข้มข้น";

function rawProduct(): StoreApiProduct {
  return {
    id: 102,
    name: NAME,
    slug: "sample-002",
    sku: "SKU-002",
    short_description: "<p>สั้น ✨</p>",
    description: "<p>รายละเอียดสินค้า</p>",
    on_sale: true,
    is_in_stock: true,
    prices: {
      price: "99000",
      regular_price: "129000",
      sale_price: "99000",
      currency_code: "THB",
      currency_minor_unit: 2,
    },
    images: [
      { id: 501, src: "/mock/products/sample-002.svg", alt: "" },
      { id: 502, src: "/mock/products/sample-002-b.svg", alt: "ด้านหลังกล่อง" },
    ],
    categories: [{ id: 21, name: "Skincare", slug: "skincare" }],
    brands: [
      { id: 7, name: "1577 Beauty", slug: "1577-beauty" },
      { id: 8, name: "Other", slug: "other" },
    ],
  };
}

function withPrices(prices: Partial<StoreApiProduct["prices"]>): StoreApiProduct {
  const raw = rawProduct();
  return { ...raw, prices: { ...raw.prices, ...prices } };
}

function mappingError(raw: unknown): MappingError {
  try {
    mapProduct(raw);
  } catch (error) {
    expect(error).toBeInstanceOf(MappingError);
    return error as MappingError;
  }
  throw new Error("expected mapProduct to throw");
}

const thb = (amount: number): Money => ({ amount, currency: "THB", minorUnit: 2 });

describe("mapProduct", () => {
  it("maps a Store API product to integer minor-unit amounts and app fields (AC-003)", () => {
    const product = mapProduct(rawProduct());

    expect(product).toEqual({
      id: 102,
      slug: "sample-002",
      name: NAME,
      sku: "SKU-002",
      price: thb(99000),
      regularPrice: thb(129000),
      salePrice: thb(99000),
      onSale: true,
      inStock: true,
      images: [
        { id: 501, src: "/mock/products/sample-002.svg", alt: NAME },
        { id: 502, src: "/mock/products/sample-002-b.svg", alt: "ด้านหลังกล่อง" },
      ],
      categories: [{ id: 21, slug: "skincare", name: "Skincare", parent: 0 }],
      brand: { id: 7, slug: "1577-beauty", name: "1577 Beauty" },
      shortDescription: "<p>สั้น ✨</p>",
      description: "<p>รายละเอียดสินค้า</p>",
    });
    for (const money of [product.price, product.regularPrice, product.salePrice]) {
      expect(Number.isInteger(money?.amount)).toBe(true);
    }
    expect(product.brand?.name).toBe("1577 Beauty");
  });

  it("decodes HTML entities in brand and category names", () => {
    const product = mapProduct({
      ...rawProduct(),
      categories: [{ id: 21, name: "Caf&#233; &amp; Spa", slug: "cafe-spa" }],
      brands: [{ id: 7, name: "L&#8217;aura", slug: "laura" }],
    });

    expect(product.brand?.name).toBe("L’aura");
    expect(product.categories[0]?.name).toBe("Café & Spa");
  });

  it("takes inStock from is_in_stock", () => {
    expect(mapProduct({ ...rawProduct(), is_in_stock: false }).inStock).toBe(false);
  });

  it("maps an empty sale_price to null", () => {
    expect(mapProduct(withPrices({ sale_price: "" })).salePrice).toBeNull();
  });

  it("maps missing or empty brands to null", () => {
    const { brands: _omitted, ...withoutBrands } = rawProduct();
    expect(mapProduct(withoutBrands).brand).toBeNull();
    expect(mapProduct({ ...rawProduct(), brands: [] }).brand).toBeNull();
  });

  it.each(["slug", "name"] as const)("rejects a missing or empty %s naming the product id and field (AC-026)", (field) => {
    const { [field]: _omitted, ...missing } = rawProduct();
    expect(mappingError(missing).message).toBe(`product 102: ${field}`);
    expect(mappingError({ ...rawProduct(), [field]: "" }).message).toBe(`product 102: ${field}`);
  });

  it("rejects a missing id as product unknown", () => {
    const { id: _omitted, ...missing } = rawProduct();
    expect(mappingError(missing).message).toBe("product unknown: id");
  });

  it.each([
    ["price", "99.5"],
    ["regular_price", "99.5"],
    ["sale_price", "99.5"],
    ["price", "-99000"],
    ["price", ""],
    ["price", "9007199254740993"],
  ] as const)("rejects prices.%s %j naming the product id and field (AC-026)", (field, value) => {
    expect(mappingError(withPrices({ [field]: value })).message).toBe(`product 102: prices.${field}`);
  });

  it("rejects a non-string price", () => {
    expect(mappingError({ ...rawProduct(), prices: { ...rawProduct().prices, price: 99000 } }).message).toBe(
      "product 102: prices.price",
    );
  });

  it("rejects a record whose prices are missing (id 9001)", () => {
    const { prices: _omitted, ...missing } = { ...rawProduct(), id: 9001 };
    expect(mappingError(missing).message).toBe("product 9001: prices");
  });

  it("never puts the record payload in the error message", () => {
    const message = mappingError({ ...withPrices({ price: "99.5" }), slug: "sample-002" }).message;
    expect(message).not.toContain(NAME);
    expect(message).not.toContain("99.5");
    expect(message).not.toContain("sample-002");
  });
});

describe("mapCategory", () => {
  it("maps a Store API category", () => {
    expect(mapCategory({ id: 22, name: "Product Health", slug: "product-health", parent: 3, count: 5 })).toEqual({
      id: 22,
      slug: "product-health",
      name: "Product Health",
      parent: 3,
    });
  });

  it("decodes HTML entities in the category name", () => {
    expect(mapCategory({ id: 22, name: "L&#8217;aura &amp; Co", slug: "laura", parent: 0 }).name).toBe("L’aura & Co");
  });

  it("defaults parent to 0", () => {
    expect(mapCategory({ id: 21, name: "Skincare", slug: "skincare" }).parent).toBe(0);
  });

  it("rejects a missing slug naming the category id", () => {
    expect(() => mapCategory({ id: 21, name: "Skincare" })).toThrow(new MappingError("category 21: slug"));
  });
});
