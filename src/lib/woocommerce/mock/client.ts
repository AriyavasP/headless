import type { WooClient } from "../client";
import { mapCategory, mapProduct } from "../mappers";
import { WooError, type Brand, type Post } from "../types";
import { BEST_SELLER_IDS, MALFORMED_PRODUCT, MOCK_CATEGORIES, MOCK_PRODUCTS } from "./fixtures";

const SLOW_DELAY_MS = 1500;
const SLOW_PRODUCT_COUNT = 3;
const LISTED_CATEGORY_IDS = [21, 22, 23];

// The mock products all carry one sample brand, so the home page's brand rows read their products from this table
// instead: positions in the catalogue (1-30), in display order, with the counts the live shop shows per brand.
const MOCK_BRAND_POSITIONS: Record<string, number[]> = {
  trylagina: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  minus20: [11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
  "trylagina-hya": [21, 22, 23, 24, 25, 26, 27, 28, 29, 30],
  "trylagina-bright": [10, 9, 8, 7, 6, 5, 4, 3, 2, 1],
  collakenko: [20, 19, 18, 17, 16, 15, 14, 13],
  laura: [30, 29, 28, 27],
};

const MOCK_POSTS: Post[] = [
  {
    id: 101,
    slug: "thai-skincare-routine",
    title: "สูตรผิวสวยประจำวัน",
    excerpt: "ดูแลผิวให้เปล่งปลั่งด้วยขั้นตอนง่าย ๆ",
    date: "2024-01-15T10:00:00",
    image: null,
    contentHtml: "<p>เริ่มต้นวันด้วยการทำความสะอาดผิวและบำรุงอย่างสม่ำเสมอ</p>",
  },
  {
    id: 102,
    slug: "summer-sunscreen",
    title: "กันแดดสำหรับหน้าร้อน",
    excerpt: "เลือกกันแดดให้เหมาะกับผิวของคุณ",
    date: "2024-02-20T09:30:00",
    image: null,
    contentHtml: "<p>ปกป้องผิวจากแสงแดดด้วยกันแดดที่เหมาะกับสภาพผิว</p>",
  },
];

export function createMockClient(): WooClient {
  const products = MOCK_PRODUCTS.map(mapProduct);
  const categories = MOCK_CATEGORIES.map(mapCategory);

  return {
    async listProducts({ categorySlug, brandSlug, categorySlugs, brandSlugs, search, ids, orderby, page, perPage }) {
      if (categorySlug === "mock-error") throw new WooError("mock upstream failure");
      if (categorySlug === "mock-malformed") mapProduct(MALFORMED_PRODUCT);
      if (categorySlug === "coming-soon") return { products: [], total: 0, totalPages: 0 };
      if (categorySlug === "mock-slow") {
        await new Promise((resolve) => setTimeout(resolve, SLOW_DELAY_MS));
        const first = products.filter((p) => p.categories[0].slug === "skincare").slice(0, SLOW_PRODUCT_COUNT);
        return { products: first, total: first.length, totalPages: 1 };
      }
      const brandSlugList = [...(brandSlug !== undefined ? [brandSlug] : []), ...(brandSlugs ?? [])];
      let byBrand: typeof products;
      if (brandSlugList.length === 0) {
        byBrand = products;
      } else if (brandSlugs === undefined || brandSlugs.length === 0) {
        byBrand = (MOCK_BRAND_POSITIONS[brandSlugList[0]] ?? []).map((n) => products[n - 1]);
      } else {
        byBrand = products.filter((_, i) => brandSlugList.some((slug) => (MOCK_BRAND_POSITIONS[slug] ?? []).includes(i + 1)));
      }
      const categorySlugList = [...(categorySlug !== undefined ? [categorySlug] : []), ...(categorySlugs ?? [])];
      const matching =
        categorySlugList.length === 0
          ? byBrand
          : byBrand.filter((p) => p.categories.some((c) => categorySlugList.includes(c.slug)));
      const needle = search?.toLowerCase();
      const filtered = needle ? matching.filter((p) => p.name.toLowerCase().includes(needle)) : matching;
      const idFiltered = ids && ids.length > 0 ? filtered.filter((p) => ids.includes(p.id)) : filtered;
      let ordered = idFiltered;
      if (orderby === "price") ordered = [...idFiltered].sort((a, b) => a.price.amount - b.price.amount);
      else if (orderby === "price-desc") ordered = [...idFiltered].sort((a, b) => b.price.amount - a.price.amount);
      else if (orderby === "date-asc") ordered = [...idFiltered].reverse();
      const start = (page - 1) * perPage;
      return {
        products: ordered.slice(start, start + perPage),
        total: ordered.length,
        totalPages: Math.ceil(ordered.length / perPage),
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
    async listPosts({ page, perPage }) {
      const start = (page - 1) * perPage;
      return {
        posts: MOCK_POSTS.slice(start, start + perPage),
        total: MOCK_POSTS.length,
        totalPages: Math.ceil(MOCK_POSTS.length / perPage),
      };
    },
    async getPostBySlug(slug) {
      return MOCK_POSTS.find((p) => p.slug === slug) ?? null;
    },
    async getCategoryBySlug(slug) {
      return categories.find((c) => c.slug === slug) ?? null;
    },
    async listCategories() {
      return categories.filter((c) => LISTED_CATEGORY_IDS.includes(c.id));
    },
    async listBrands() {
      return Object.keys(MOCK_BRAND_POSITIONS).map((slug, i): Brand => ({
        id: i + 1,
        slug,
        name: slug
          .split("-")
          .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
          .join(" "),
      }));
    },
    async listCoupons(_options?: { cached?: boolean }) {
      const expiresAt = new Date(Date.now() + 30 * 86400000).toISOString();
      return [
        { id: 1, code: "MOCK-OLD", name: "คูปองลูกค้าเก่า", discountType: "fixed_cart", amount: 300, minSpend: 2500, expiresAt },
        { id: 2, code: "MOCK-NEW", name: "คูปองลูกค้าใหม่", discountType: "fixed_cart", amount: 150, minSpend: 2500, expiresAt },
        { id: 3, code: "MOCK10", name: "คูปอง 1577shop", discountType: "fixed_cart", amount: 99, minSpend: 0, expiresAt },
      ];
    },
    async getSettings() {
      return { redeemMinAmount: 2000, bankAccounts: [], popup: null };
    },
    async listBestSellers(limit) {
      return BEST_SELLER_IDS.map((id) => products.find((p) => p.id === id)!).slice(0, limit);
    },
  };
}
