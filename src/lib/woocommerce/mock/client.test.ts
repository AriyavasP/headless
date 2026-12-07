import { afterEach, describe, expect, it, vi } from "vitest";
import { getWooClient } from "../index";
import { MappingError, WooError } from "../types";
import { needsShowMore } from "../../richtext";
import { createMockClient } from "./client";
import { BEST_SELLER_IDS, MOCK_PRODUCTS } from "./fixtures";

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

  it("matches the product slug exactly, case-sensitive", async () => {
    expect(await client.getProductBySlug("SAMPLE-001")).toBeNull();
  });

  it("rejects mock-error with WooError", async () => {
    await expect(client.getProductBySlug("mock-error")).rejects.toBeInstanceOf(WooError);
  });

  it("rejects mock-malformed with MappingError naming product 9001 prices", async () => {
    const result = client.getProductBySlug("mock-malformed");
    await expect(result).rejects.toBeInstanceOf(MappingError);
    await expect(result).rejects.toThrow(/product 9001: prices/);
  });

  it("resolves mock-slow with position 1 only after 1500 ms", async () => {
    vi.useFakeTimers();
    let done = false;
    const pending = client.getProductBySlug("mock-slow").then((r) => {
      done = true;
      return r;
    });
    await vi.advanceTimersByTimeAsync(1499);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect((await pending)?.id).toBe(101);
  });

  it("shapes sample-001 with a brand, a short <strong> text and a how-to description", async () => {
    const product = await client.getProductBySlug("sample-001");
    expect(product?.sku).toBe("MOCK-001");
    expect(product?.brand?.name).toBe("แบรนด์ตัวอย่าง");
    expect(product?.shortDescription).toContain("<strong>");
    expect(needsShowMore(product?.shortDescription ?? "")).toBe(false);
    expect(product?.description).toContain("<h3>วิธีใช้</h3>");
    expect(product?.description.match(/<li>/g)).toHaveLength(3);
  });

  it("shapes sample-004 with no brand, no descriptions and no images", async () => {
    const product = await client.getProductBySlug("sample-004");
    expect(product?.brand).toBeNull();
    expect(product?.shortDescription).toBe("");
    expect(product?.description).toBe("");
    expect(product?.images).toHaveLength(0);
  });

  it("shapes sample-005 with 4 images, a long short description and a wide table", async () => {
    const product = await client.getProductBySlug("sample-005");
    expect(product?.images).toHaveLength(4);
    expect(needsShowMore(product?.shortDescription ?? "")).toBe(true);
    expect(product?.description).toContain('width="1200"');
    expect(product?.description.match(/<td>/g)).toHaveLength(8);
  });

  it("marks sample-006 out of stock", async () => {
    expect((await client.getProductBySlug("sample-006"))?.inStock).toBe(false);
  });
});

describe("getWooClient", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("calls the backend at BACKEND_URL with the bearer key", async () => {
    vi.stubEnv("BACKEND_URL", "http://backend.test/");
    vi.stubEnv("BACKEND_API_KEY", "k");
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ items: [], total: 0, totalPages: 0 })));
    vi.stubGlobal("fetch", fetchMock);
    await getWooClient().listProducts({ categorySlug: "skincare", page: 2, perPage: 12 });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [URL, RequestInit];
    expect(url.toString()).toBe("http://backend.test/api/products?category=skincare&page=2&per_page=12");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer k");
  });

  it("turns a 404 into null and a 5xx into WooError", async () => {
    vi.stubEnv("BACKEND_URL", "http://backend.test");
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 404 })));
    expect(await getWooClient().getProductBySlug("x")).toBeNull();
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 502 })));
    await expect(getWooClient().getProductBySlug("x")).rejects.toThrow("backend responded 502");
  });
});

describe("mock listBestSellers", () => {
  it("returns 10 products in the ranked order", async () => {
    const best = await client.listBestSellers(10);
    expect(best.map((p) => p.slug)).toEqual([
      "sample-007", "sample-002", "sample-012", "sample-001", "sample-020",
      "sample-005", "sample-016", "sample-009", "sample-025", "sample-003",
    ]);
  });

  it("returns the first 3 for limit 3", async () => {
    const best = await client.listBestSellers(3);
    expect(best.map((p) => p.slug)).toEqual(["sample-007", "sample-002", "sample-012"]);
  });

  it("uses unique ids that all exist in the catalogue", () => {
    expect(new Set(BEST_SELLER_IDS).size).toBe(BEST_SELLER_IDS.length);
    const ids = MOCK_PRODUCTS.map((p) => p.id);
    for (const id of BEST_SELLER_IDS) expect(ids).toContain(id);
  });
});
