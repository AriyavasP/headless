// Server-only: talks to the Go backend (backend/), which fronts the WooCommerce Store API.
import type { WooClient } from "./client";
import { mapOfferedCoupon } from "./coupons";
import { mapCategory, mapProduct } from "./mappers";
import { mapPost } from "./posts";
import { decodeHtmlEntities } from "../htmlEntities";
import { parsePopup } from "../popup";
import { WooError, type BankAccount, type Brand, type StoreApiCategory, type StoreApiProduct } from "./types";

interface Page {
  items: StoreApiProduct[];
  total: number;
  totalPages: number;
}

function isMockSlow(path: string, params: Record<string, string | number | undefined>) {
  return path.includes("mock-slow") || Object.values(params).includes("mock-slow");
}

function isInvalidSlug(slug: string): boolean {
  return slug === "" || slug === "." || slug === "..";
}

export function createBackendClient(baseUrl: string, apiKey?: string): WooClient {
  const base = baseUrl.replace(/\/+$/, "");

  async function request<T>(path: string, params: Record<string, string | number | undefined> = {}, cacheSeconds?: number): Promise<T | null> {
    const url = new URL(base + path);
    for (const [k, v] of Object.entries(params)) if (v !== undefined) url.searchParams.set(k, String(v));
    let res: Response;
    try {
      res = await fetch(url, {
        headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : undefined,
        // no Next cache for the mock slow category (loading states must stay testable) and for settings and default coupons: Next serves a stale
        // copy once on revalidation, so a new coupon needed two refreshes; the backend already caches for 60 s. Home page coupons use a 30 s cache.
        ...(isMockSlow(path, params) || path === "/api/settings" || (path === "/api/coupons" && cacheSeconds === undefined) || cacheSeconds === 0 ? { cache: "no-store" as const } : { next: { revalidate: cacheSeconds ?? 60 } }),
      });
    } catch (e) {
      throw new WooError(`backend unreachable: ${e instanceof Error ? e.message : String(e)}`);
    }
    if (res.status === 404) return null;
    if (!res.ok) throw new WooError(`backend responded ${res.status}`);
    try {
      return (await res.json()) as T;
    } catch {
      // A proxy or misconfigured WordPress can answer 200 with an HTML page.
      throw new WooError("backend returned a body that is not JSON");
    }
  }

  async function page(path: string, params: Record<string, string | number | undefined>, cacheSeconds?: number) {
    const data = await request<Page>(path, params, cacheSeconds);
    if (!data) throw new WooError("backend returned no page");
    return {
      products: data.items.map(mapProduct),
      total: data.total,
      totalPages: data.totalPages,
    };
  }

  return {
    listProducts: ({ categorySlug, brandSlug, categorySlugs, brandSlugs, search, logMiss, orderby, group, minPrice, maxPrice, ids, page: p, perPage }) =>
      page("/api/products", {
        category: categorySlugs?.join(",") ?? categorySlug,
        brand: brandSlugs?.join(",") ?? brandSlug,
        search: search && search.length > 0 ? search : undefined,
        log_miss: logMiss ? 1 : undefined,
        orderby,
        group,
        min_price: minPrice,
        max_price: maxPrice,
        include: ids && ids.length > 0 ? ids.join(",") : undefined,
        page: p,
        per_page: perPage,
      }, logMiss ? 0 : undefined),
    async getProductBySlug(slug) {
      if (isInvalidSlug(slug)) return null;
      const raw = await request<StoreApiProduct>(`/api/products/${encodeURIComponent(slug)}`);
      return raw ? mapProduct(raw) : null;
    },
    async listPosts({ page: p, perPage }) {
      const data = await request<{ items: unknown[]; total: number; totalPages: number }>("/api/posts", {
        page: p,
        per_page: perPage,
      });
      if (!data) throw new WooError("backend returned no page");
      return {
        posts: data.items.map(mapPost),
        total: data.total,
        totalPages: data.totalPages,
      };
    },
    async getPostBySlug(slug) {
      if (isInvalidSlug(slug)) return null;
      const raw = await request<unknown>(`/api/posts/${encodeURIComponent(slug)}`);
      return raw === null ? null : mapPost(raw);
    },
    async getCategoryBySlug(slug) {
      if (isInvalidSlug(slug)) return null;
      const raw = await request<StoreApiCategory>(`/api/categories/${encodeURIComponent(slug)}`);
      return raw ? mapCategory(raw) : null;
    },
    async listCategories() {
      const raw = await request<StoreApiCategory[]>("/api/categories");
      return (raw ?? []).map(mapCategory);
    },
    async listBrands() {
      const raw = await request<{ id: number; slug: string; name: string }[]>("/api/brands");
      return (raw ?? []).map((b): Brand => ({ id: b.id, slug: b.slug, name: decodeHtmlEntities(b.name) }));
    },
    async listCoupons(options?: { cached?: boolean }) {
      const data = await request<{ items: unknown[] }>("/api/coupons", {}, options?.cached ? 30 : undefined);
      return (data?.items ?? []).map(mapOfferedCoupon);
    },
    async getSettings() {
      const data = await request<{ redeemMinAmount?: unknown; bankAccounts?: unknown; popup?: unknown }>("/api/settings");
      const n = data?.redeemMinAmount;
      const rawAccounts: unknown[] = Array.isArray(data?.bankAccounts) ? data.bankAccounts : [];
      const bankAccounts: BankAccount[] = [];
      for (const raw of rawAccounts) {
        if (typeof raw !== "object" || raw === null) continue;
        const account = raw as Record<string, unknown>;
        if (
          typeof account.bankName !== "string" ||
          typeof account.accountName !== "string" ||
          typeof account.accountNumber !== "string" ||
          typeof account.branch !== "string" ||
          account.accountNumber.trim().length === 0
        ) {
          continue;
        }
        bankAccounts.push({
          bankName: account.bankName,
          accountName: account.accountName,
          accountNumber: account.accountNumber,
          branch: account.branch,
        });
      }
      return {
        redeemMinAmount: typeof n === "number" && Number.isFinite(n) && n >= 0 ? n : null,
        bankAccounts,
        popup: parsePopup(data?.popup),
      };
    },
    async listBestSellers(limit) {
      const data = await page("/api/best-sellers", { limit });
      return data.products;
    },
  };
}
