import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cartRequest } from "./cart-backend";

const getClientIpMock = vi.hoisted(() => vi.fn());
const readSessionTokenMock = vi.hoisted(() => vi.fn());

vi.mock("../auth/client-ip", () => ({
  getClientIp: getClientIpMock,
}));

vi.mock("../auth/auth-session", () => ({
  readSessionToken: readSessionTokenMock,
}));

const rawCart = {
  items: [
    {
      key: "abc123",
      id: 42,
      quantity: 2,
      name: "T-Shirt &amp; Hoodie",
      permalink: "https://shop.example.com/product/t-shirt/",
      images: [{ id: 1, src: "https://cdn.example.com/a.jpg", alt: "A" }],
      prices: {
        price: "19900",
        regular_price: "19900",
        sale_price: "",
        currency_code: "THB",
        currency_minor_unit: 2,
      },
      totals: {
        line_subtotal: "39800",
        line_total: "39800",
        currency_code: "THB",
        currency_minor_unit: 2,
      },
    },
  ],
  coupons: [
    {
      code: "SAVE10",
      totals: {
        total_discount: "1000",
        currency_code: "THB",
        currency_minor_unit: 2,
      },
    },
  ],
  items_count: 2,
  totals: {
    total_items: "39800",
    total_discount: "1000",
    total_price: "38800",
    currency_code: "THB",
    currency_minor_unit: 2,
  },
};

beforeEach(() => {
  readSessionTokenMock.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  getClientIpMock.mockReset();
  readSessionTokenMock.mockReset();
});

describe("cartRequest", () => {
  it("maps a successful cart response and preserves the refreshed token", async () => {
    vi.stubEnv("BACKEND_URL", "http://backend.test");

    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify(rawCart), {
        status: 200,
        headers: { "Content-Type": "application/json", "Cart-Token": "new-token" },
      }),
    );

    const result = await cartRequest("get", "old-token");
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.token).toBe("new-token");
    expect(result.cart.items[0]?.slug).toBe("t-shirt");

    const [url, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(String(url)).toBe("http://backend.test/api/cart");
    expect(init.method).toBe("GET");
    expect(init.cache).toBe("no-store");
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(new Headers(init.headers).get("Cart-Token")).toBe("old-token");
  });

  it("posts JSON bodies for cart mutations", async () => {
    vi.stubEnv("BACKEND_URL", "http://backend.test");

    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(new Response(JSON.stringify(rawCart), { status: 200 }));

    const result = await cartRequest("update-item", "token", { key: "abc123", quantity: 3 });
    expect(result.ok).toBe(true);

    const [url, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(String(url)).toBe("http://backend.test/api/cart/update-item");
    expect(init.method).toBe("POST");
    expect(init.body).toBe(JSON.stringify({ key: "abc123", quantity: 3 }));
    expect(new Headers(init.headers).get("Content-Type")).toBe("application/json");
  });

  it("sends Session-Token when the visitor has a session token", async () => {
    vi.stubEnv("BACKEND_URL", "http://backend.test");
    readSessionTokenMock.mockResolvedValue("session-token");

    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(new Response(JSON.stringify(rawCart), { status: 200 }));

    const result = await cartRequest("get", "cart-token");
    expect(result.ok).toBe(true);

    const [, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(new Headers(init.headers).get("Session-Token")).toBe("session-token");
  });

  it("does not send Session-Token when readSessionToken returns undefined", async () => {
    vi.stubEnv("BACKEND_URL", "http://backend.test");
    readSessionTokenMock.mockResolvedValue(undefined);

    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(new Response(JSON.stringify(rawCart), { status: 200 }));

    const result = await cartRequest("get", "cart-token");
    expect(result.ok).toBe(true);

    const [, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(new Headers(init.headers).get("Session-Token")).toBeNull();
  });

  it("still succeeds when reading the session token throws", async () => {
    vi.stubEnv("BACKEND_URL", "http://backend.test");
    readSessionTokenMock.mockRejectedValue(new Error("cookie store unavailable"));

    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(new Response(JSON.stringify(rawCart), { status: 200 }));

    const result = await cartRequest("get", "cart-token");
    expect(result.ok).toBe(true);

    const [, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(new Headers(init.headers).get("Session-Token")).toBeNull();
  });

  it("sends X-Client-IP only for apply-coupon", async () => {
    vi.stubEnv("BACKEND_URL", "http://backend.test");
    getClientIpMock.mockResolvedValue("203.0.113.10");

    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockImplementation(async () => new Response(JSON.stringify(rawCart), { status: 200 }));

    await cartRequest("apply-coupon", "token", { code: "SAVE10" });
    await cartRequest("remove-coupon", "token", { code: "SAVE10" });

    const applyInit = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const removeInit = fetchMock.mock.calls[1]?.[1] as RequestInit;
    expect(new Headers(applyInit.headers).get("X-Client-IP")).toBe("203.0.113.10");
    expect(new Headers(removeInit.headers).get("X-Client-IP")).toBeNull();
    expect(getClientIpMock).toHaveBeenCalledTimes(1);
  });

  it("maps malformed tokens to invalid_token", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ error: "invalid cart token" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      }),
    );

    await expect(cartRequest("get", "bad-token")).resolves.toEqual({ ok: false, code: "invalid_token" });
  });

  it("returns known Woo error codes", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ error: "woocommerce_rest_cart_invalid_key" }), {
        status: 409,
        headers: { "Content-Type": "application/json" },
      }),
    );

    await expect(cartRequest("remove-item", "token", { key: "missing" })).resolves.toEqual({
      ok: false,
      code: "woocommerce_rest_cart_invalid_key",
    });
  });

  it("maps rate_limited error code", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ error: "rate_limited" }), {
        status: 429,
        headers: { "Content-Type": "application/json" },
      }),
    );

    await expect(cartRequest("apply-coupon", "token", { code: "SAVE10" })).resolves.toEqual({
      ok: false,
      code: "rate_limited",
    });
  });

  it("returns unavailable for unexpected responses and network failures", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    fetchMock.mockResolvedValueOnce(new Response("nope", { status: 500 }));
    await expect(cartRequest("get", "token")).resolves.toEqual({ ok: false, code: "unavailable" });

    fetchMock.mockRejectedValueOnce(new Error("network down"));
    await expect(cartRequest("get", "token")).resolves.toEqual({ ok: false, code: "unavailable" });
  });

  it("returns unavailable when cart JSON cannot be mapped", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ items: [] }), { status: 200 }));

    await expect(cartRequest("get", "token")).resolves.toEqual({ ok: false, code: "unavailable" });
  });
});
