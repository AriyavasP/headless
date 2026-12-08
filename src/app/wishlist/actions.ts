"use server";

import { toCardProduct, type CardProduct } from "@/components/catalogue/ProductCard";
import { getWooClient } from "@/lib/woocommerce";

export async function getWishlistProducts(ids: number[]): Promise<CardProduct[]> {
  const validIds = Array.isArray(ids)
    ? [...new Set(ids.filter((id) => Number.isInteger(id) && id > 0))].slice(0, 50)
    : [];

  if (validIds.length === 0) {
    return [];
  }

  try {
    const result = await getWooClient().listProducts({
      ids: validIds,
      page: 1,
      perPage: 50,
    });

    return result.products.map(toCardProduct);
  } catch {
    return [];
  }
}
