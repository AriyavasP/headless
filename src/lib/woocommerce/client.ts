import type { ShopSettings, Category, OfferedCoupon, Product, ProductPage, Brand, Post, PostPage } from "./types";

export interface WooClient {
  listProducts(q: {
    categorySlug?: string;
    brandSlug?: string;
    categorySlugs?: string[];
    brandSlugs?: string[];
    search?: string;
    logMiss?: boolean;
    ids?: number[];
    orderby?: "popularity" | "date" | "price" | "price-desc" | "date-asc";
    group?: "best_sellers" | "new" | "sale" | "featured";
    minPrice?: number;
    maxPrice?: number;
    page: number;
    perPage: number;
  }): Promise<ProductPage>;
  listPosts(q: { page: number; perPage: number }): Promise<PostPage>;
  getProductBySlug(slug: string): Promise<Product | null>; // used by P-02; no P-01 AC
  getPostBySlug(slug: string): Promise<Post | null>;
  getCategoryBySlug(slug: string): Promise<Category | null>;
  listCategories(): Promise<Category[]>; // not used by P-01 pages (menu is config)
  listBrands(): Promise<Brand[]>;
  listCoupons(options?: { cached?: boolean }): Promise<OfferedCoupon[]>; // coupons offered to every visitor, from the rea-auth plugin via the backend. cached=true lets Next cache the list for 30 s (home page only); default stays uncached.
  getSettings(): Promise<ShopSettings>; // values the shop owner sets in WooCommerce > Settings (rea-auth plugin); fields are null when unknown
  listBestSellers(limit: number): Promise<Product[]>; // landing page; real client: Store API orderby=popularity
}
