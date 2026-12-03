import type { WooClient } from "../client";
import { mapCategory, mapProduct } from "../mappers";
import { WooError } from "../types";
import { BEST_SELLER_IDS, MALFORMED_PRODUCT, MOCK_CATEGORIES, MOCK_PRODUCTS } from "./fixtures";

const SLOW_DELAY_MS = 1500;
const SLOW_PRODUCT_COUNT = 3;
const LISTED_CATEGORY_IDS = [21, 22, 23];

export function createMockClient(): WooClient {
  const products = MOCK_PRODUCTS.map(mapProduct);
  const categories = MOCK_CATEGORIES.map(mapCategory);

  return {
    async listProducts({ categorySlug, page, perPage }) {
      if (categorySlug === "mock-error") throw new WooError("mock upstream failure");
      if (categorySlug === "mock-malformed") mapProduct(MALFORMED_PRODUCT);
      if (categorySlug === "coming-soon") return { products: [], total: 0, totalPages: 0 };
      if (categorySlug === "mock-slow") {
        await new Promise((resolve) => setTimeout(resolve, SLOW_DELAY_MS));
        const first = products.filter((p) => p.categories[0].slug === "skincare").slice(0, SLOW_PRODUCT_COUNT);
        return { products: first, total: first.length, totalPages: 1 };
      }
      const matching =
        categorySlug === undefined ? products : products.filter((p) => p.categories.some((c) => c.slug === categorySlug));
      const start = (page - 1) * perPage;
      return {
        products: matching.slice(start, start + perPage),
        total: matching.length,
        totalPages: Math.ceil(matching.length / perPage),
      };
    },
    async getProductBySlug(slug) {
      if (slug === "mock-error") throw new WooError("mock upstream failure");
      if (slug === "mock-malformed") mapProduct(MALFORMED_PRODUCT);
      if (slug === "mock-slow") {
        await new Promise((resolve) => setTimeout(resolve, SLOW_DELAY_MS));
        return products[0];
      }
      return products.find((p) => p.slug === slug) ?? null;
    },
    async getCategoryBySlug(slug) {
      return categories.find((c) => c.slug === slug) ?? null;
    },
    async listCategories() {
      return categories.filter((c) => LISTED_CATEGORY_IDS.includes(c.id));
    },
    async listBestSellers(limit) {
      return BEST_SELLER_IDS.map((id) => products.find((p) => p.id === id)!).slice(0, limit);
    },
  };
}
