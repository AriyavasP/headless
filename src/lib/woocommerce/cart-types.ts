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

export interface CartShippingRate {
  rateId: string;
  name: string;
  price: Money;
  selected: boolean;
}

export interface CartShippingPackage {
  packageId: number;
  rates: CartShippingRate[];
}

export interface CartTotals {
  items: Money;
  discount: Money;
  total: Money;
  shipping: Money | null;
}

export interface Cart {
  items: CartItem[];
  coupons: CartCoupon[];
  itemsCount: number;
  needsShipping: boolean;
  shippingPackages: CartShippingPackage[];
  totals: CartTotals;
}
