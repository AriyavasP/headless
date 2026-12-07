import type { Category, Product, ProductPage } from "./types";

export interface WooClient {
  listProducts(q: { categorySlug?: string; brandSlug?: string; page: number; perPage: number }): Promise<ProductPage>;
  getProductBySlug(slug: string): Promise<Product | null>; // used by P-02; no P-01 AC
  getCategoryBySlug(slug: string): Promise<Category | null>;
  listCategories(): Promise<Category[]>; // not used by P-01 pages (menu is config)
  listBestSellers(limit: number): Promise<Product[]>; // landing page; real client: Store API orderby=popularity
}
