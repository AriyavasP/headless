import { afterEach, describe, expect, it, vi } from "vitest";
import { placeOrderRequest, type CheckoutInput } from "./checkout-backend";

const input: CheckoutInput = {
  email: "test@example.com",
  phone: "0812345678",
  first_name: "Test",
  last_name: "User",
  address_1: "1 Main St",
  city: "Bangkok",
  state: "Bangkok",
  postcode: "10110",
  payment_method: "cod",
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
      new Response(
        JSON.stringify({ order_id: 123, status: "pending", payment_method: "cod", order_key: "wc_order_abc123" }),
        {
          status: 200,
          headers: { "Content-Type": "application/json", "Cart-Token": "new-token" },
        },
      ),
    );

    const result = await placeOrderRequest("old-token", input);
    expect(result).toEqual({
      ok: true,
      orderId: 123,
      status: "pending",
      paymentMethod: "cod",
      paymentStatus: "",
      redirectUrl: "",
      orderKey: "wc_order_abc123",
      qrUrl: "",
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

  it("parses order key, payment status, redirect URL and PromptPay QR", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          order_id: 124,
          status: "pending",
          payment_method: "omise_promptpay",
          order_key: "wc_order_abc123",
          payment_result: {
            payment_status: "pending",
            redirect_url: "https://payments.example.test/qr",
            qr_url: "https://payments.example.test/qr.png",
          },
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    const promptpayInput: CheckoutInput = { ...input, payment_method: "omise_promptpay" };
    await expect(placeOrderRequest("token", promptpayInput)).resolves.toEqual({
      ok: true,
      orderId: 124,
      status: "pending",
      paymentMethod: "omise_promptpay",
      paymentStatus: "pending",
      redirectUrl: "https://payments.example.test/qr",
      orderKey: "wc_order_abc123",
      qrUrl: "https://payments.example.test/qr.png",
    });
  });

  it("defaults payment details when payment_result is missing", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({ order_id: 125, status: "pending", payment_method: "cod", order_key: "wc_order_abc123" }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    await expect(placeOrderRequest("token", input)).resolves.toEqual({
      ok: true,
      orderId: 125,
      status: "pending",
      paymentMethod: "cod",
      paymentStatus: "",
      redirectUrl: "",
      orderKey: "wc_order_abc123",
      qrUrl: "",
    });
  });

  it("defaults payment details when payment_result is not an object", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          order_id: 126,
          status: "pending",
          payment_method: "cod",
          order_key: "wc_order_abc123",
          payment_result: ["pending", "https://payments.example.test/qr"],
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    await expect(placeOrderRequest("token", input)).resolves.toEqual({
      ok: true,
      orderId: 126,
      status: "pending",
      paymentMethod: "cod",
      paymentStatus: "",
      redirectUrl: "",
      orderKey: "wc_order_abc123",
      qrUrl: "",
    });
  });

  it("defaults payment details when payment_result fields have wrong types", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          order_id: 127,
          status: "pending",
          payment_method: "cod",
          order_key: "wc_order_abc123",
          payment_result: { payment_status: 123, redirect_url: null, qr_url: 123 },
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    await expect(placeOrderRequest("token", input)).resolves.toEqual({
      ok: true,
      orderId: 127,
      status: "pending",
      paymentMethod: "cod",
      paymentStatus: "",
      redirectUrl: "",
      orderKey: "wc_order_abc123",
      qrUrl: "",
    });
  });

  it("rejects a 200 response missing order_key", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ order_id: 130, status: "pending", payment_method: "cod" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    await expect(placeOrderRequest("token", input)).resolves.toEqual({
      ok: false,
      code: "unavailable",
    });
  });

  it("rejects a 200 response with a non-string order_key", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({ order_id: 131, status: "pending", payment_method: "cod", order_key: 123 }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    await expect(placeOrderRequest("token", input)).resolves.toEqual({
      ok: false,
      code: "unavailable",
    });
  });

  it("rejects a 200 response with a badly formatted order_key", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({ order_id: 132, status: "pending", payment_method: "cod", order_key: "bad" }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    await expect(placeOrderRequest("token", input)).resolves.toEqual({
      ok: false,
      code: "unavailable",
    });
  });

  it("rejects a 200 response with order_id 0", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          order_id: 0,
          status: "pending",
          payment_method: "cod",
          order_key: "wc_order_abc123",
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    await expect(placeOrderRequest("token", input)).resolves.toEqual({
      ok: false,
      code: "unavailable",
    });
  });

  it("rejects a 200 response with order_id -1", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          order_id: -1,
          status: "pending",
          payment_method: "cod",
          order_key: "wc_order_abc123",
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    await expect(placeOrderRequest("token", input)).resolves.toEqual({
      ok: false,
      code: "unavailable",
    });
  });

  it("rejects a 200 response with order_id 1.5", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          order_id: 1.5,
          status: "pending",
          payment_method: "cod",
          order_key: "wc_order_abc123",
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    await expect(placeOrderRequest("token", input)).resolves.toEqual({
      ok: false,
      code: "unavailable",
    });
  });

  it("preserves the refreshed token when a 200 response has an invalid order_key", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({ order_id: 133, status: "pending", payment_method: "cod", order_key: "bad" }),
        {
          status: 200,
          headers: { "Content-Type": "application/json", "Cart-Token": "new-token" },
        },
      ),
    );

    await expect(placeOrderRequest("token", input)).resolves.toEqual({
      ok: false,
      code: "unavailable",
      token: "new-token",
    });
  });

  it("maps payment_failed errors", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ error: "payment_failed" }), {
        status: 402,
        headers: { "Content-Type": "application/json" },
      }),
    );

    await expect(placeOrderRequest("token", input)).resolves.toEqual({
      ok: false,
      code: "payment_failed",
    });
  });

  it("forwards omise_token for card payments", async () => {
    const cardInput: CheckoutInput = {
      ...input,
      payment_method: "omise",
      omise_token: "tokn_abc123",
    };

    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({ order_id: 128, status: "pending", payment_method: "omise", order_key: "wc_order_abc123" }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    await placeOrderRequest("token", cardInput);

    const [, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(init.body).toBe(JSON.stringify(cardInput));

    const body = JSON.parse(init.body as string) as Record<string, unknown>;
    expect(body.omise_token).toBe("tokn_abc123");
    expect(body).not.toHaveProperty("bank");
  });

  it("forwards the wallet phone for TrueMoney payments", async () => {
    const mobileBankingInput: CheckoutInput = {
      ...input,
      payment_method: "omise_truemoney",
      truemoney_phone: "0812345678",
    };

    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          order_id: 129,
          status: "pending",
          payment_method: "omise_truemoney",
          order_key: "wc_order_abc123",
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    await placeOrderRequest("token", mobileBankingInput);

    const [, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(init.body).toBe(JSON.stringify(mobileBankingInput));

    const body = JSON.parse(init.body as string) as Record<string, unknown>;
    expect(body.truemoney_phone).toBe("0812345678");
    expect(body).not.toHaveProperty("omise_token");
  });
});
