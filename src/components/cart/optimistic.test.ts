import { describe, expect, it } from "vitest";
import type { Cart } from "@/lib/woocommerce/cart-types";
import { withQuantity, withoutItem } from "./optimistic";

const money = (amount: number) => ({ amount, currency: "THB", minorUnit: 2 });
const item = (key: string, quantity: number, unit: number) => ({
  key, id: 1, quantity, name: key, slug: key, image: null, price: money(unit), regularPrice: money(unit), lineTotal: money(unit * quantity),
});
const cart: Cart = {
  items: [item("a", 2, 10000), item("b", 1, 5000)],
  coupons: [],
  itemsCount: 3,
  totals: { items: money(25000), discount: money(0), total: money(25000) },
};

describe("optimistic cart", () => {
  it("changes quantity and totals", () => {
    const next = withQuantity(cart, "a", 3);
    expect(next.itemsCount).toBe(4);
    expect(next.items[0]!.lineTotal.amount).toBe(30000);
    expect(next.totals.total.amount).toBe(30000);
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
});
