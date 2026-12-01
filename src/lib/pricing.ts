import type { Money, Product } from "./woocommerce/types";

export type PriceDisplay = { kind: "sale"; sale: Money; regular: Money } | { kind: "single"; price: Money };

// Sale only when Woo flags it and the sale price is below regular; nothing is calculated.
export function getPriceDisplay(product: Product): PriceDisplay {
  if (product.onSale && product.salePrice !== null && product.salePrice.amount < product.regularPrice.amount) {
    return { kind: "sale", sale: product.salePrice, regular: product.regularPrice };
  }
  return { kind: "single", price: product.price };
}
