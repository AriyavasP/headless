import { describe, expect, it } from "vitest";
import type { Cart } from "@/lib/woocommerce/cart-types";
import { estimateDiscount, redeemKeysToDrop, redeemLossCount, meetsMinSpend, withCoupon, withoutCoupon, withQuantity, withoutItem } from "./optimistic";

const money = (amount: number) => ({ amount, currency: "THB", minorUnit: 2 });
const item = (key: string, quantity: number, unit: number) => ({
  key, id: 1, quantity, name: key, slug: key, image: null, price: money(unit), regularPrice: money(unit), lineTotal: money(unit * quantity),
});
const cart: Cart = {
  items: [item("a", 2, 10000), item("b", 1, 5000)],
  coupons: [],
  itemsCount: 3,
  needsShipping: false,
  shippingPackages: [],
  totals: { items: money(25000), discount: money(0), total: money(25000), shipping: null },
};

describe("optimistic cart", () => {
  it("changes quantity and totals", () => {
    const next = withQuantity(cart, "a", 3);
    expect(next.itemsCount).toBe(4);
    expect(next.items[0]!.lineTotal.amount).toBe(30000);
    expect(next.totals.total.amount).toBe(35000);
  });
  it("removes an item", () => {
    const next = withoutItem(cart, "a");
    expect(next.items.map((i) => i.key)).toEqual(["b"]);
    expect(next.itemsCount).toBe(1);
    expect(next.totals.total.amount).toBe(5000);
  });
  it("ignores unknown keys and quantities below 1", () => {
    expect(withQuantity(cart, "zzz", 2)).toBe(cart);
    expect(withQuantity(cart, "a", 0)).toBe(cart);
    expect(withoutItem(cart, "zzz")).toBe(cart);
  });

  it("estimates percent and fixed coupons, capped at the item total", () => {
    expect(estimateDiscount(cart, { discountType: "percent", amount: 10, minSpend: 0 })).toBe(2500);
    expect(estimateDiscount(cart, { discountType: "fixed_cart", amount: 100, minSpend: 0 })).toBe(10000);
    expect(estimateDiscount(cart, { discountType: "fixed_cart", amount: 9999, minSpend: 0 })).toBe(25000);
  });
  it("checks the minimum spend", () => {
    expect(meetsMinSpend(cart, { discountType: "percent", amount: 5, minSpend: 250 })).toBe(true);
    expect(meetsMinSpend(cart, { discountType: "percent", amount: 5, minSpend: 251 })).toBe(false);
  });
  it("applies one coupon that replaces another, and removes it again", () => {
    const first = withCoupon(cart, "A", { discountType: "percent", amount: 10, minSpend: 0 });
    const second = withCoupon(first, "B", { discountType: "fixed_cart", amount: 50, minSpend: 0 });
    expect(second.coupons.map((c) => c.code)).toEqual(["B"]);
    expect(second.totals.discount.amount).toBe(5000);
    expect(second.totals.total.amount).toBe(20000);
    const back = withoutCoupon(second, "b");
    expect(back.coupons).toEqual([]);
    expect(back.totals.total.amount).toBe(25000);
  });

  it("drops redeem lines when the rest of the cart is under the threshold", () => {
    const withRedeem: Cart = {
      ...cart,
      items: [...cart.items, { ...item("r", 1, 5000), id: 99 }],
      itemsCount: 4,
      totals: { items: money(30000), discount: money(0), total: money(30000), shipping: null },
    };
    expect(redeemKeysToDrop(withRedeem, [99], 25000)).toEqual([]);
    expect(redeemKeysToDrop(withRedeem, [99], 25001)).toEqual(["r"]);
    expect(redeemKeysToDrop(cart, [99], 999999)).toEqual([]);
    expect(redeemKeysToDrop(withRedeem, [], 999999)).toEqual([]);
  });

  it("counts redeem lines that would be dropped", () => {
    const withRedeem: Cart = {
      ...cart,
      items: [...cart.items, { ...item("r", 1, 5000), id: 99 }],
      itemsCount: 4,
      totals: { items: money(30000), discount: money(0), total: money(30000), shipping: null },
    };
    expect(redeemLossCount(withRedeem, [99], 25000)).toBe(0);
    expect(redeemLossCount(withRedeem, [99], 25001)).toBe(1);
    expect(redeemLossCount(cart, [99], 999999)).toBe(0);
    expect(redeemLossCount(withRedeem, [], 999999)).toBe(0);
  });
});
