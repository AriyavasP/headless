import { afterEach, describe, expect, it, vi } from "vitest";
import { getWooClient } from "../index";
import { MappingError, WooError } from "../types";
import { createMockClient } from "./client";

const client = createMockClient();

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("mock listProducts", () => {
  it("returns positions 1-12 in order on page 1", async () => {
    const page = await client.listProducts({ page: 1, perPage: 12 });
    expect(page.products.map((p) => p.id)).toEqual(Array.from({ length: 12 }, (_, i) => 101 + i));
    expect(page.total).toBe(30);
    expect(page.totalPages).toBe(3);
  });

  it("returns 6 products on page 3", async () => {
    const page = await client.listProducts({ page: 3, perPage: 12 });
    expect(page.products).toHaveLength(6);
  });

  it("filters product-health to ids 116-120", async () => {
    const page = await client.listProducts({ categorySlug: "product-health", page: 1, perPage: 12 });
    expect(page.products.map((p) => p.id)).toEqual([116, 117, 118, 119, 120]);
    expect(page.totalPages).toBe(1);
  });

  it("shapes positions 1-4 as specified", async () => {
    const { products } = await client.listProducts({ page: 1, perPage: 12 });
    expect(products[0].price.amount).toBe(179000);
    expect(products[0].onSale).toBe(false);
    expect(products[1].price.amount).toBe(99000);
    expect(products[1].regularPrice.amount).toBe(129000);
    expect(products[1].onSale).toBe(true);
    expect(products[2].name).toHaveLength(120);
    expect(products[3].images).toEqual([]);
  });

  it("returns an empty page for coming-soon", async () => {
    expect(await client.listProducts({ categorySlug: "coming-soon", page: 1, perPage: 12 })).toEqual({
      products: [],
      total: 0,
      totalPages: 0,
    });
  });

  it("rejects mock-error with WooError", async () => {
    await expect(client.listProducts({ categorySlug: "mock-error", page: 1, perPage: 12 })).rejects.toBeInstanceOf(
      WooError,
    );
  });

  it("rejects mock-malformed with MappingError naming 9001", async () => {
    const result = client.listProducts({ categorySlug: "mock-malformed", page: 1, perPage: 12 });
    await expect(result).rejects.toBeInstanceOf(MappingError);
    await expect(result).rejects.toThrow(/9001/);
  });

  it("resolves mock-slow only after 1500 ms", async () => {
    vi.useFakeTimers();
    let done = false;
    const pending = client.listProducts({ categorySlug: "mock-slow", page: 1, perPage: 12 }).then((r) => {
      done = true;
      return r;
    });
    await vi.advanceTimersByTimeAsync(1499);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect((await pending).products).toHaveLength(3);
  });
});

describe("mock categories and products", () => {
  it("returns null for an unknown category", async () => {
    expect(await client.getCategoryBySlug("nope")).toBeNull();
  });

  it("knows the seven category slugs and lists only ids 21-23", async () => {
    const slugs = ["skincare", "product-health", "healthy", "coming-soon", "mock-slow", "mock-error", "mock-malformed"];
    for (const slug of slugs) expect(await client.getCategoryBySlug(slug)).not.toBeNull();
    expect((await client.listCategories()).map((c) => c.id)).toEqual([21, 22, 23]);
  });

  it("finds a product by slug or null", async () => {
    expect((await client.getProductBySlug("sample-001"))?.id).toBe(101);
    expect(await client.getProductBySlug("nope")).toBeNull();
  });
});

describe("getWooClient", () => {
  it("returns a client when WOOCOMMERCE_BASE_URL is unset", () => {
    vi.stubEnv("WOOCOMMERCE_BASE_URL", "");
    expect(getWooClient().listProducts).toBeTypeOf("function");
  });

  it("throws when WOOCOMMERCE_BASE_URL is set", () => {
    vi.stubEnv("WOOCOMMERCE_BASE_URL", "staging.invalid");
    expect(() => getWooClient()).toThrow("real WooCommerce client not implemented");
  });
});
