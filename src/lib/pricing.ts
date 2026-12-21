import type { Money, Product } from "./woocommerce/types";

export type PriceDisplay = { kind: "sale"; sale: Money; regular: Money } | { kind: "single"; price: Money };

// Sale only when Woo flags it and the sale price is below regular; savings are derived from this display.
export type PricedProduct = Pick<Product, "onSale" | "salePrice" | "regularPrice" | "price">;

export function getPriceDisplay(product: PricedProduct): PriceDisplay {
  if (product.onSale && product.salePrice !== null && product.salePrice.amount < product.regularPrice.amount) {
    return { kind: "sale", sale: product.salePrice, regular: product.regularPrice };
  }
  return { kind: "single", price: product.price };
}

export function getSavings(product: PricedProduct): { amount: Money; percent: number } | null {
  const display = getPriceDisplay(product);
  if (display.kind !== "sale") {
    return null;
  }

  const saved = display.regular.amount - display.sale.amount;
  const percent = Math.floor((saved / display.regular.amount) * 100);
  if (percent < 1) {
    return null;
  }

  return {
    amount: { ...display.sale, amount: saved },
    percent,
  };
}
