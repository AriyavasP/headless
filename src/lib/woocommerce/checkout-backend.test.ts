import { afterEach, describe, expect, it, vi } from "vitest";
import { placeOrderRequest } from "./checkout-backend";

const input = {
  email: "test@example.com",
  phone: "0812345678",
  first_name: "Test",
  last_name: "User",
  address_1: "1 Main St",
  city: "Bangkok",
  state: "Bangkok",
  postcode: "10110",
  payment_method: "cod" as const,
  customer_note: "Leave at door",
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("placeOrderRequest", () => {
  it("places an order and preserves the refreshed token", async () => {
    vi.stubEnv("BACKEND_URL", "http://backend.test");
    vi.stubEnv("BACKEND_API_KEY", "test-key");

    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ order_id: 123, status: "pending", payment_method: "cod" }), {
        status: 200,
        headers: { "Content-Type": "application/json", "Cart-Token": "new-token" },
      }),
    );

    const result = await placeOrderRequest("old-token", input);
    expect(result).toEqual({
      ok: true,
      orderId: 123,
      status: "pending",
      paymentMethod: "cod",
      token: "new-token",
    });

    const [url, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(String(url)).toBe("http://backend.test/api/checkout");
    expect(init.method).toBe("POST");
    expect(init.cache).toBe("no-store");
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(init.body).toBe(JSON.stringify(input));

    const headers = new Headers(init.headers);
    expect(headers.get("Cart-Token")).toBe("old-token");
    expect(headers.get("Content-Type")).toBe("application/json");
    expect(headers.get("Authorization")).toBe("Bearer test-key");
  });

  it("passes through redeem_threshold_not_met errors", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ error: "redeem_threshold_not_met" }), {
        status: 422,
        headers: { "Content-Type": "application/json" },
      }),
    );

    await expect(placeOrderRequest("token", input)).resolves.toEqual({
      ok: false,
      code: "redeem_threshold_not_met",
    });
  });

  it("maps invalid cart token errors to invalid_token", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ error: "invalid cart token" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      }),
    );

    await expect(placeOrderRequest("bad-token", input)).resolves.toEqual({
      ok: false,
      code: "invalid_token",
    });
  });

  it("returns unavailable for network failures", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockRejectedValueOnce(new Error("network down"));

    await expect(placeOrderRequest("token", input)).resolves.toEqual({
      ok: false,
      code: "unavailable",
    });
  });
});
