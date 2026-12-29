import { describe, expect, it } from "vitest";
import { cartStrings } from "@/config/strings";
import type { Cart, CartItem, CartPromotions } from "@/lib/woocommerce/cart-types";
import type { RedeemProduct } from "./RedeemProducts";
import { lineFlags, nextGift, redeemCards, redeemProgress } from "./promo";

const money = (amount: number) => ({ amount, currency: "THB", minorUnit: 2 });
const item = (key: string, quantity: number, unit: number, extra: Partial<CartItem> = {}): CartItem => ({
  key, id: 1, quantity, name: key, slug: key, image: null, price: money(unit), regularPrice: money(unit), lineTotal: money(unit * quantity), ...extra,
});
const cart: Cart = {
  items: [item("a", 2, 10000, { id: 10 }), item("b", 1, 5000, { id: 11 })],
  coupons: [],
  itemsCount: 3,
  needsShipping: false,
  shippingPackages: [],
  totals: { items: money(25000), discount: money(0), total: money(25000), shipping: null },
};
const promotions = (extra: Partial<CartPromotions> = {}): CartPromotions => ({
  otherSubtotal: money(25000),
  redeem: [],
  gifts: [],
  ...extra,
});
const product = (id: number, price: string, regularPrice: string | null): RedeemProduct => ({
  id,
  name: `p${id}`,
  imageSrc: `/p${id}.png`,
  imageAlt: `p${id}`,
  price,
  regularPrice,
  inStock: true,
});
const offer = (id: number, extra: Partial<CartPromotions["redeem"][number]> = {}) => ({
  id,
  dealPrice: money(5000),
  required: money(0),
  eligible: true,
  inCart: false,
  needs: [] as string[],
  groups: [] as string[][],
  ...extra,
});

describe("promo", () => {
  it("flags gift and locked lines", () => {
    expect(lineFlags(item("normal", 1, 1000))).toEqual({ isGift: false, locked: false });
    expect(lineFlags(item("gift", 1, 1000, { lineSubtotal: money(0), lineTotal: money(100) }))).toEqual({ isGift: true, locked: true });
    expect(lineFlags(item("locked", 1, 1000, { quantityEditable: false }))).toEqual({ isGift: false, locked: true });
  });

  it("returns products unchanged without promotions", () => {
    const products = [product(1, "฿50.00", null)];
    expect(redeemCards(products, cart)).toBe(products);
    expect(redeemCards(products, null)).toBe(products);
  });

  it("maps offers to cards, computes notes, and orders available first", () => {
    const products = [
      product(1, "฿99.00", "฿99.00"),
      product(2, "฿50.00", null),
      product(3, "฿80.00", null),
      product(4, "฿90.00", "฿90.00"),
      product(10, "฿70.00", "฿80.00"),
    ];
    const promo = promotions({
      otherSubtotal: money(10000),
      redeem: [
        offer(1, { dealPrice: money(5000), required: money(15000), eligible: false }),
        offer(2, { dealPrice: money(5000), required: money(0), eligible: true }),
        offer(4, { dealPrice: money(7000), required: money(0), eligible: false, inCart: true }),
        offer(10, { dealPrice: money(6000), required: money(0), eligible: false }),
      ],
    });
    const cards = redeemCards(products, { ...cart, promotions: promo });
    expect(cards.map((c) => c.id)).toEqual([2, 4, 10, 1]);
    expect(cards.find((c) => c.id === 1)).toMatchObject({
      price: "฿50.00",
      regularPrice: "฿99.00",
      inCart: false,
      blocked: true,
      note: `${cartStrings.redeemNeedMore} ฿50.00`,
    });
    expect(cards.find((c) => c.id === 2)).toMatchObject({
      price: "฿50.00",
      regularPrice: null,
      blocked: false,
      note: null,
    });
    expect(cards.find((c) => c.id === 4)).toMatchObject({ inCart: true, blocked: false, note: null });
    expect(cards.find((c) => c.id === 10)).toMatchObject({ inCart: true, blocked: false, note: null });
  });

  it("uses brand and generic notes when the subtotal already reaches the offer", () => {
    const products = [product(1, "฿1.00", null), product(2, "฿1.00", null), product(3, "฿1.00", null)];
    const promo = promotions({
      otherSubtotal: money(25000),
      redeem: [
        offer(1, { eligible: false, needs: ["A", "B"] }),
        offer(2, { eligible: false, needs: [] }),
        offer(3, { eligible: false, required: money(30000) }),
      ],
    });
    const cards = redeemCards(products, { ...cart, promotions: promo });
    expect(cards.map((c) => c.note)).toEqual([
      `${cartStrings.redeemNeedBrand} A / B`,
      cartStrings.redeemNotEligible,
      `${cartStrings.redeemNeedMore} ฿50.00`,
    ]);
  });

  it("computes redeem progress with and without promotions", () => {
    expect(redeemProgress(null, { total: 100, threshold: 200 })).toEqual({ total: 100, threshold: 200, reached: false });
    expect(redeemProgress(cart, { total: 200, threshold: 200 })).toEqual({ total: 200, threshold: 200, reached: true });

    expect(redeemProgress({ ...cart, promotions: promotions() }, { total: 0, threshold: 0 })).toBeNull();

    const eligible = promotions({ otherSubtotal: money(20000), redeem: [offer(1, { eligible: true })] });
    expect(redeemProgress({ ...cart, promotions: eligible }, { total: 0, threshold: 0 })).toEqual({ total: 20000, threshold: 20000, reached: true });

    const needsMore = promotions({
      otherSubtotal: money(10000),
      redeem: [offer(1, { eligible: false, required: money(20000) }), offer(2, { eligible: false, required: money(15000) })],
    });
    expect(redeemProgress({ ...cart, promotions: needsMore }, { total: 0, threshold: 0 })).toEqual({ total: 10000, threshold: 15000, reached: false });

    const none = promotions({ otherSubtotal: money(10000), redeem: [offer(1, { eligible: false, required: money(10000) })] });
    expect(redeemProgress({ ...cart, promotions: none }, { total: 0, threshold: 0 })).toBeNull();
  });

  it("finds the next non-member gift tier", () => {
    expect(nextGift(null)).toBeNull();
    expect(nextGift(cart)).toBeNull();
    expect(nextGift({ ...cart, items: [], promotions: promotions() })).toBeNull();
    const promo = promotions({
      gifts: [
        { threshold: money(15000), subtotal: money(5000), reached: false, audience: "member", productIds: [], names: [] },
        { threshold: money(20000), subtotal: money(10000), reached: false, audience: "all", productIds: [], names: [] },
        { threshold: money(25000), subtotal: money(10000), reached: false, audience: "guest", productIds: [], names: [] },
        { threshold: money(30000), subtotal: money(30000), reached: true, audience: "all", productIds: [], names: [] },
      ],
    });
    expect(nextGift({ ...cart, promotions: promo })).toBe(10000);

    const allReached = promotions({
      gifts: [
        { threshold: money(15000), subtotal: money(5000), reached: false, audience: "member", productIds: [], names: [] },
        { threshold: money(20000), subtotal: money(20000), reached: true, audience: "all", productIds: [], names: [] },
      ],
    });
    expect(nextGift({ ...cart, promotions: allReached })).toBeNull();
  });

  it("includes member gift tiers only when promotions.member is true", () => {
    const memberPromo = promotions({
      member: true,
      gifts: [
        { threshold: money(12000), subtotal: money(5000), reached: false, audience: "guest", productIds: [], names: [] },
        { threshold: money(15000), subtotal: money(5000), reached: false, audience: "member", productIds: [], names: [] },
      ],
    });
    expect(nextGift({ ...cart, promotions: memberPromo })).toBe(10000);
  });

  it("includes guest gift tiers only when promotions.member is not true", () => {
    const guestPromo = promotions({
      member: false,
      gifts: [
        { threshold: money(12000), subtotal: money(5000), reached: false, audience: "member", productIds: [], names: [] },
        { threshold: money(15000), subtotal: money(5000), reached: false, audience: "guest", productIds: [], names: [] },
      ],
    });
    expect(nextGift({ ...cart, promotions: guestPromo })).toBe(10000);

    const anonymousPromo = promotions({
      gifts: [
        { threshold: money(12000), subtotal: money(5000), reached: false, audience: "member", productIds: [], names: [] },
        { threshold: money(15000), subtotal: money(5000), reached: false, audience: "guest", productIds: [], names: [] },
      ],
    });
    expect(nextGift({ ...cart, promotions: anonymousPromo })).toBe(10000);
  });
});
