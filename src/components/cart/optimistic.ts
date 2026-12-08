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
  const items = cart.items.map((i) => (i.key === key ? { ...i, quantity, lineTotal } : i));
  return shift(cart, items, lineTotal.amount - item.lineTotal.amount);
}

export function withoutItem(cart: Cart, key: string): Cart {
  const item = cart.items.find((i) => i.key === key);
  if (!item) return cart;
  return shift(cart, cart.items.filter((i) => i.key !== key), -item.lineTotal.amount);
}
