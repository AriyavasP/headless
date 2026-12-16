import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET } from "./route";

vi.mock("@/lib/woocommerce", () => ({
  getWooClient: vi.fn(),
}));

import { getWooClient } from "@/lib/woocommerce";

describe("search route", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("returns empty without calling listProducts when query is shorter than 2", async () => {
    const listProducts = vi.fn();
    (getWooClient as any).mockReturnValue({ listProducts });

    const request = new Request("http://localhost/api/search?q=a");
    const response = await GET(request);
    const data = await response.json();

    expect(listProducts).not.toHaveBeenCalled();
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(data).toEqual({ items: [], total: 0 });
  });

  it("maps items correctly with decoded entity and sale regular price", async () => {
    const product = {
      id: 1,
      slug: "test-product",
      name: "Test &amp; Product",
      price: { amount: 10000, currency: "THB", minorUnit: 2 },
      regularPrice: { amount: 15000, currency: "THB", minorUnit: 2 },
      images: [{ src: "https://example.com/img.jpg", alt: "alt" }],
    };
    const productPage = {
      products: [product],
      total: 1,
      totalPages: 1,
    };

    (getWooClient as any).mockReturnValue({
      listProducts: vi.fn().mockResolvedValue(productPage),
    });

    const request = new Request("http://localhost/api/search?q=test");
    const response = await GET(request);
    const data = await response.json();

    expect(data.total).toBe(1);
    expect(data.items).toHaveLength(1);
    expect(data.items[0]).toMatchObject({
      id: 1,
      slug: "test-product",
      name: "Test & Product",
      image: "https://example.com/img.jpg",
      price: "฿100.00",
      regularPrice: "฿150.00",
    });
  });

  it("sets regularPrice to null when not on sale", async () => {
    const product = {
      id: 2,
      slug: "non-sale",
      name: "Non Sale",
      price: { amount: 20000, currency: "THB", minorUnit: 2 },
      regularPrice: { amount: 20000, currency: "THB", minorUnit: 2 },
      images: [],
    };
    const productPage = {
      products: [product],
      total: 1,
      totalPages: 1,
    };

    (getWooClient as any).mockReturnValue({
      listProducts: vi.fn().mockResolvedValue(productPage),
    });

    const request = new Request("http://localhost/api/search?q=non");
    const response = await GET(request);
    const data = await response.json();

    expect(data.items[0].regularPrice).toBeNull();
  });

  it("returns 502 on thrown error", async () => {
    (getWooClient as any).mockReturnValue({
      listProducts: vi.fn().mockRejectedValue(new Error("boom")),
    });

    const request = new Request("http://localhost/api/search?q=test");
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(502);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(data).toEqual({ error: "unavailable" });
  });
});
