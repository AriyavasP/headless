import { describe, expect, it } from "vitest";
import { mapCart } from "./cart-mapper";
import { MappingError } from "./types";

const rawCart = {
  items: [
    {
      key: "abc123",
      id: 42,
      quantity: 2,
      name: "T-Shirt &amp; Hoodie",
      permalink: "https://shop.example.com/product/t-shirt/",
      images: [{ id: 1, src: "https://cdn.example.com/a.jpg", alt: "A" }],
      prices: {
        price: "19900",
        regular_price: "19900",
        sale_price: "",
        currency_code: "THB",
        currency_minor_unit: 2,
      },
      totals: {
        line_subtotal: "39800",
        line_total: "39800",
        currency_code: "THB",
        currency_minor_unit: 2,
      },
    },
  ],
  coupons: [
    {
      code: "SAVE10",
      totals: {
        total_discount: "1000",
        currency_code: "THB",
        currency_minor_unit: 2,
      },
    },
  ],
  items_count: 2,
  totals: {
    total_items: "39800",
    total_discount: "1000",
    total_price: "38800",
    currency_code: "THB",
    currency_minor_unit: 2,
  },
};

describe("mapCart", () => {
  it("maps cart JSON without computing money", () => {
    const cart = mapCart(rawCart);
    expect(cart.itemsCount).toBe(2);
    expect(cart.items).toHaveLength(1);

    const item = cart.items[0]!;
    expect(item.key).toBe("abc123");
    expect(item.id).toBe(42);
    expect(item.quantity).toBe(2);
    expect(item.name).toBe("T-Shirt &amp; Hoodie");
    expect(item.slug).toBe("t-shirt");
    expect(item.image).toEqual({ src: "https://cdn.example.com/a.jpg", alt: "A" });
    expect(item.price).toEqual({ amount: 19900, currency: "THB", minorUnit: 2 });
    expect(item.lineTotal).toEqual({ amount: 39800, currency: "THB", minorUnit: 2 });
    expect(item.regularPrice).toEqual({ amount: 19900, currency: "THB", minorUnit: 2 });

    expect(cart.coupons[0]?.discount).toEqual({ amount: 1000, currency: "THB", minorUnit: 2 });
    expect(cart.totals.items.amount).toBe(39800);
    expect(cart.totals.discount.amount).toBe(1000);
    expect(cart.totals.total.amount).toBe(38800);
  });

  it("maps an empty image list to null", () => {
    const item = rawCart.items[0]!;
    const cart = mapCart({ ...rawCart, items: [{ ...item, images: [] }] });
    expect(cart.items[0]?.image).toBeNull();
  });

  it("throws MappingError naming the field path for invalid money", () => {
    const item = rawCart.items[0]!;
    const invalid = {
      ...rawCart,
      items: [{ ...item, prices: { ...item.prices, price: "19.00" } }],
    };

    expect(() => mapCart(invalid)).toThrow(MappingError);
    expect(() => mapCart(invalid)).toThrowError(/cart: items\[0\]\.prices\.price/);
  });

  it("accepts the relative permalink of the Go mock", () => {
    const item = rawCart.items[0]!;
    const cart = mapCart({ ...rawCart, items: [{ ...item, permalink: "/product/sample-001" }] });
    expect(cart.items[0]?.slug).toBe("sample-001");
  });

  it("uses the last non-empty permalink segment as slug", () => {
    const item = rawCart.items[0]!;
    const cart = mapCart({
      ...rawCart,
      items: [{ ...item, permalink: "https://example.com/product/nested/tee/" }],
    });
    expect(cart.items[0]?.slug).toBe("tee");
  });
});
