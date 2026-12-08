import type { Money } from "./types";

export interface CartItemImage {
  src: string;
  alt: string;
}

export interface CartItem {
  key: string;
  id: number;
  quantity: number;
  name: string;
  slug: string;
  image: CartItemImage | null;
  price: Money;
  regularPrice: Money; // before any sale; equals price when the item is not on sale
  lineTotal: Money;
}

export interface CartCoupon {
  code: string;
  discount: Money;
}

export interface CartTotals {
  items: Money;
  discount: Money;
  total: Money;
}

export interface Cart {
  items: CartItem[];
  coupons: CartCoupon[];
  itemsCount: number;
  totals: CartTotals;
}
