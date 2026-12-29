import type { Cart, CartItem } from "@/lib/woocommerce/cart-types";

// Instant, local estimates shown while WordPress is still answering. The server cart always replaces them.

function recount(items: CartItem[]): number {
  return items.reduce((sum, i) => sum + i.quantity, 0);
}

function shift(cart: Cart, items: CartItem[], delta: number): Cart {
  return {
    ...cart,
    items,
    itemsCount: recount(items),
    totals: {
      ...cart.totals,
      items: { ...cart.totals.items, amount: Math.max(cart.totals.items.amount + delta, 0) },
      total: { ...cart.totals.total, amount: Math.max(cart.totals.total.amount + delta, 0) },
    },
  };
}

export function withQuantity(cart: Cart, key: string, quantity: number): Cart {
  const item = cart.items.find((i) => i.key === key);
  if (!item || quantity < 1 || quantity === item.quantity) return cart;
  const unit = item.quantity > 0 ? item.lineTotal.amount / item.quantity : item.price.amount;
  const lineTotal = { ...item.lineTotal, amount: Math.round(unit * quantity) };
  const subtotalUnit =
    item.lineSubtotal !== undefined && item.quantity > 0
      ? item.lineSubtotal.amount / item.quantity
      : item.lineSubtotal?.amount;
  const lineSubtotal =
    item.lineSubtotal !== undefined && subtotalUnit !== undefined
      ? { ...item.lineSubtotal, amount: Math.round(subtotalUnit * quantity) }
      : undefined;
  const items = cart.items.map((i) =>
    i.key === key
      ? { ...i, quantity, lineTotal, ...(lineSubtotal === undefined ? {} : { lineSubtotal }) }
      : i,
  );
  return shift(cart, items, lineTotal.amount - item.lineTotal.amount);
}

export function withoutItem(cart: Cart, key: string): Cart {
  const item = cart.items.find((i) => i.key === key);
  if (!item) return cart;
  return shift(cart, cart.items.filter((i) => i.key !== key), -item.lineTotal.amount);
}

export interface CouponTerms {
  discountType: string;
  amount: number; // percent, or baht for the fixed types
  minSpend: number; // baht
}

/** Whether the cart's item total reaches the coupon's minimum spend. */
export function meetsMinSpend(cart: Cart, terms: CouponTerms): boolean {
  const scale = 10 ** cart.totals.items.minorUnit;
  return cart.totals.items.amount >= Math.round(terms.minSpend * scale);
}

/** The discount (in minor units) WooCommerce is expected to give. The server's number replaces it. */
export function estimateDiscount(cart: Cart, terms: CouponTerms): number {
  const scale = 10 ** cart.totals.items.minorUnit;
  const base = cart.totals.items.amount;
  let discount: number;
  if (terms.discountType === "percent") discount = Math.round((base * terms.amount) / 100);
  else if (terms.discountType === "fixed_product") discount = Math.round(terms.amount * scale) * cart.items.reduce((n, i) => n + (i.lineTotal.amount > 0 ? i.quantity : 0), 0);
  else discount = Math.round(terms.amount * scale);
  return Math.min(Math.max(discount, 0), base);
}

function withCoupons(cart: Cart, coupons: Cart["coupons"]): Cart {
  const discount = coupons.reduce((sum, c) => sum + c.discount.amount, 0);
  // move the total by the change in discount, so anything else in it (shipping, fees) stays
  const change = discount - cart.totals.discount.amount;
  return {
    ...cart,
    coupons,
    totals: {
      ...cart.totals,
      discount: { ...cart.totals.discount, amount: discount },
      total: { ...cart.totals.total, amount: Math.max(cart.totals.total.amount - change, 0) },
    },
  };
}

/** A cart takes one coupon: the new code replaces any other. */
export function withCoupon(cart: Cart, code: string, terms: CouponTerms): Cart {
  const discount = { ...cart.totals.discount, amount: estimateDiscount(cart, terms) };
  return withCoupons(cart, [{ code, discount }]);
}

export function withoutCoupon(cart: Cart, code: string): Cart {
  return withCoupons(cart, cart.coupons.filter((c) => c.code.toLowerCase() !== code.toLowerCase()));
}

/** Total (minor units) of the cart without its redeem products: what counts towards the redeem threshold. */
export function totalWithoutRedeem(cart: Cart, redeemIds: number[]): number {
  const redeem = cart.items.filter((i) => redeemIds.includes(i.id)).reduce((sum, i) => sum + i.lineTotal.amount, 0);
  return cart.totals.total.amount - redeem;
}

/** Keys of redeem lines that must go because the rest of the cart no longer reaches the threshold. */
export function redeemKeysToDrop(cart: Cart, redeemIds: number[], threshold: number): string[] {
  if (redeemIds.length === 0) return [];
  const redeemItems = cart.items.filter((i) => redeemIds.includes(i.id));
  if (redeemItems.length === 0) return [];
  const oldRuleDrops = totalWithoutRedeem(cart, redeemIds) < threshold;
  const itemKeys = new Set(cart.items.map((i) => i.key));
  const other = cart.items
    .filter((i) => !redeemIds.includes(i.id))
    .reduce((sum, i) => sum + (i.lineSubtotal ?? i.lineTotal).amount, 0);
  const offers = cart.promotions?.redeem ?? [];
  const keys: string[] = [];
  for (const line of redeemItems) {
    const offer = offers.find((o) => o.id === line.id);
    if (!offer) {
      if (oldRuleDrops) keys.push(line.key);
      continue;
    }
    const belowRequired = other < offer.required.amount;
    const missingGroup = offer.groups.some((group) => !group.some((itemKey) => itemKeys.has(itemKey)));
    if (belowRequired || missingGroup) keys.push(line.key);
  }
  return keys;
}

/** How many redeem lines would be dropped from the given cart. */
export function redeemLossCount(next: Cart, redeemIds: number[], threshold: number): number {
  return redeemKeysToDrop(next, redeemIds, threshold).length;
}
