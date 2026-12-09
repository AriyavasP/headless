"use server";

import { LISTING_PAGE_SIZE, parseListingState } from "@/components/catalogue/listing-params";
import { toCardProduct, toListProduct, type CardProduct } from "@/components/catalogue/ProductCard";
import { getWooClient } from "@/lib/woocommerce";

export async function loadMoreProducts(
  input: { categories: string[]; brands: string[]; orderby: string; q: string; group: string; minPrice?: number; maxPrice?: number; view?: string },
  page: number,
): Promise<CardProduct[]> {
  if (!Number.isInteger(page) || page < 2 || page > 500) {
    return [];
  }

  try {
    const state = parseListingState({
      categories: input.categories.join(","),
      brands: input.brands.join(","),
      orderby: input.orderby,
      q: input.q,
      group: input.group,
      min_price: input.minPrice?.toString(),
      max_price: input.maxPrice?.toString(),
      view: input.view,
    });

    const result = await getWooClient().listProducts({
      categorySlugs: state.categories,
      brandSlugs: state.brands,
      search: state.q || undefined,
      orderby: state.orderby,
      group: state.group || undefined,
      minPrice: state.minPrice,
      maxPrice: state.maxPrice,
      page,
      perPage: LISTING_PAGE_SIZE,
    });

    return result.products.map(state.view === "list" ? toListProduct : toCardProduct);
  } catch {
    return [];
  }
}
