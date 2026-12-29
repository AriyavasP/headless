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

describe("shipping", () => {
  it("defaults to no shipping when the cart has no shipping fields", () => {
    const cart = mapCart(rawCart);

    expect(cart.needsShipping).toBe(false);
    expect(cart.shippingPackages).toEqual([]);
    expect(cart.totals.shipping).toBeNull();
  });

  it("maps shipping packages and the shipping total", () => {
    const cart = mapCart({
      ...rawCart,
      needs_shipping: true,
      shipping_rates: [
        {
          package_id: 0,
          shipping_rates: [
            {
              rate_id: "flat_rate:1",
              name: "EMS",
              price: "5000",
              selected: true,
              currency_code: "THB",
              currency_minor_unit: 2,
            },
            {
              rate_id: "free_shipping:2",
              name: "Free",
              price: "0",
              selected: false,
              currency_code: "THB",
              currency_minor_unit: 2,
            },
          ],
        },
      ],
      totals: {
        ...rawCart.totals,
        total_shipping: "5000",
      },
    });

    expect(cart.needsShipping).toBe(true);
    expect(cart.shippingPackages).toHaveLength(1);
    expect(cart.shippingPackages[0]?.packageId).toBe(0);
    expect(cart.shippingPackages[0]?.rates).toHaveLength(2);
    expect(cart.shippingPackages[0]?.rates[0]).toEqual({
      rateId: "flat_rate:1",
      name: "EMS",
      price: { amount: 5000, currency: "THB", minorUnit: 2 },
      selected: true,
    });
    expect(cart.shippingPackages[0]?.rates[1]).toEqual({
      rateId: "free_shipping:2",
      name: "Free",
      price: { amount: 0, currency: "THB", minorUnit: 2 },
      selected: false,
    });
    expect(cart.totals.shipping).toEqual({ amount: 5000, currency: "THB", minorUnit: 2 });
  });

  it("throws MappingError for a malformed shipping rate", () => {
    const shippingRates = [
      {
        package_id: 0,
        shipping_rates: [
          {
            rate_id: "flat_rate:1",
            name: "EMS",
            price: "abc",
            selected: true,
            currency_code: "THB",
            currency_minor_unit: 2,
          },
        ],
      },
    ];

    expect(() =>
      mapCart({
        ...rawCart,
        needs_shipping: true,
        shipping_rates: shippingRates,
      }),
    ).toThrow(MappingError);

    expect(() =>
      mapCart({
        ...rawCart,
        needs_shipping: true,
        shipping_rates: [
          {
            package_id: 0,
            shipping_rates: [
              {
                rate_id: "flat_rate:1",
                name: "EMS",
                price: "5000",
                currency_code: "THB",
                currency_minor_unit: 2,
              },
            ],
          },
        ],
      }),
    ).toThrow(MappingError);
  });
});

describe("rea promotions", () => {
  it("maps promotions from extensions.rea using cart totals currency", () => {
    const cart = mapCart({
      ...rawCart,
      extensions: {
        rea: {
          otherSubtotal: 249000,
          redeem: [
            {
              id: 269,
              dealPrice: 39000,
              required: 200000,
              eligible: true,
              inCart: false,
              needs: ["Trylagina"],
              groups: [["cartItemKey1"]],
            },
          ],
          gifts: [
            {
              threshold: 150000,
              subtotal: 249000,
              reached: true,
              audience: "all",
              productIds: [202074],
              names: ["Gift"],
            },
          ],
        },
      },
    });

    expect(cart.promotions).toEqual({
      otherSubtotal: { amount: 249000, currency: "THB", minorUnit: 2 },
      redeem: [
        {
          id: 269,
          dealPrice: { amount: 39000, currency: "THB", minorUnit: 2 },
          required: { amount: 200000, currency: "THB", minorUnit: 2 },
          eligible: true,
          inCart: false,
          needs: ["Trylagina"],
          groups: [["cartItemKey1"]],
        },
      ],
      gifts: [
        {
          threshold: { amount: 150000, currency: "THB", minorUnit: 2 },
          subtotal: { amount: 249000, currency: "THB", minorUnit: 2 },
          reached: true,
          audience: "all",
          productIds: [202074],
          names: ["Gift"],
        },
      ],
    });
  });

  it("maps the member flag from extensions.rea", () => {
    const cart = mapCart({
      ...rawCart,
      extensions: {
        rea: {
          otherSubtotal: 249000,
          redeem: [],
          gifts: [],
          member: true,
        },
      },
    });

    expect(cart.promotions?.member).toBe(true);
  });

  it("sets promotions to null for a malformed extensions.rea without throwing", () => {
    const cart = mapCart({
      ...rawCart,
      extensions: {
        rea: {
          otherSubtotal: 249000,
          redeem: [{ id: 269 }],
          gifts: [],
        },
      },
    });

    expect(cart.promotions).toBeNull();
  });

  it("maps lineSubtotal and quantityEditable when present", () => {
    const item = rawCart.items[0]!;
    const cart = mapCart({
      ...rawCart,
      items: [{ ...item, quantity_limits: { editable: false } }],
    });

    expect(cart.items[0]?.lineSubtotal).toEqual({ amount: 39800, currency: "THB", minorUnit: 2 });
    expect(cart.items[0]?.quantityEditable).toBe(false);
  });
});
