import { afterEach, describe, expect, it, vi } from "vitest";
import { confirmPaymentRequest } from "./omise-backend";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("confirmPaymentRequest", () => {
  it("confirms a paid payment and sends the bearer request", async () => {
    vi.stubEnv("BACKEND_URL", "http://backend.test");
    vi.stubEnv("BACKEND_API_KEY", "test-key");

    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          status: "paid",
          payment_method: "cod",
          order_number: "1234",
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    await expect(confirmPaymentRequest(123, "wc_order_abc123")).resolves.toEqual({
      ok: true,
      status: "paid",
      paymentMethod: "cod",
      orderNumber: "1234",
      qrUrl: "",
      totalMinor: null,
      expiresAt: "",
      order: null,
    });

    const [url, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(String(url)).toBe("http://backend.test/api/omise/confirm");
    expect(init.method).toBe("POST");
    expect(init.cache).toBe("no-store");
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(init.body).toBe(JSON.stringify({ order: 123, key: "wc_order_abc123" }));

    const headers = new Headers(init.headers);
    expect(headers.get("Content-Type")).toBe("application/json");
    expect(headers.get("Authorization")).toBe("Bearer test-key");
  });

  it("returns a pending status with an HTTPS QR URL", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          status: "pending",
          order_number: "1235",
          qr_url: "https://payments.example.test/qr.png",
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    await expect(confirmPaymentRequest(124, "wc_order_abc123")).resolves.toEqual({
      ok: true,
      status: "pending",
      paymentMethod: "",
      orderNumber: "1235",
      qrUrl: "https://payments.example.test/qr.png",
      totalMinor: null,
      expiresAt: "",
      order: null,
    });
  });

  it("maps pending total_minor and expires_at values", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          status: "pending",
          order_number: "1237",
          total_minor: 339100,
          expires_at: "2026-12-12T08:00:00Z",
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    await expect(confirmPaymentRequest(125, "wc_order_abc123")).resolves.toEqual({
      ok: true,
      status: "pending",
      paymentMethod: "",
      orderNumber: "1237",
      qrUrl: "",
      totalMinor: 339100,
      expiresAt: "2026-12-12T08:00:00Z",
      order: null,
    });
  });

  it("maps a full pending order", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          status: "pending",
          order_number: "1240",
          qr_url: "https://payments.example.test/qr.png",
          total_minor: 235000,
          expires_at: "2026-12-12T08:00:00Z",
          order: {
            date: "2026-12-11T03:30:00Z",
            items: [
              {
                name: "Herbal balm",
                quantity: 2,
                total_minor: 240000,
                image: "https://shop.example.test/balm.jpg",
              },
              {
                name: "Free sample",
                quantity: 1,
                total_minor: 0,
                image: "",
              },
            ],
            subtotal_minor: 240000,
            discount_minor: 10000,
            shipping_minor: 5000,
            shipping_title: "Kerry Express",
            billing: {
              name: "Somchai Jaidee",
              lines: ["123 Sukhumvit Road", "Bangkok 10110"],
              phone: "0812345678",
              email: "somchai@example.test",
              fields: {
                address_1: "123 Sukhumvit Road",
                address_2: "Khlong Toei",
                city: "Khlong Toei",
                state: "Bangkok",
                postcode: "10110",
              },
            },
            shipping: {
              name: "Somchai Jaidee",
              lines: ["456 Silom Road", "Bangkok 10500"],
              phone: "0898765432",
              email: "somchai@example.test",
              fields: {
                address_1: "456 Silom Road",
                address_2: "Silom",
                city: "Bang Rak",
                state: "Bangkok",
                postcode: "10500",
              },
            },
          },
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    await expect(confirmPaymentRequest(130, "wc_order_abc123")).resolves.toEqual({
      ok: true,
      status: "pending",
      paymentMethod: "",
      orderNumber: "1240",
      qrUrl: "https://payments.example.test/qr.png",
      totalMinor: 235000,
      expiresAt: "2026-12-12T08:00:00Z",
      order: {
        date: "2026-12-11T03:30:00Z",
        items: [
          {
            name: "Herbal balm",
            quantity: 2,
            totalMinor: 240000,
            image: "https://shop.example.test/balm.jpg",
          },
          {
            name: "Free sample",
            quantity: 1,
            totalMinor: 0,
            image: "",
          },
        ],
        subtotalMinor: 240000,
        discountMinor: 10000,
        shippingMinor: 5000,
        shippingTitle: "Kerry Express",
        billing: {
          name: "Somchai Jaidee",
          lines: ["123 Sukhumvit Road", "Bangkok 10110"],
          phone: "0812345678",
          email: "somchai@example.test",
          fields: {
            address1: "123 Sukhumvit Road",
            subdistrict: "Khlong Toei",
            district: "Khlong Toei",
            province: "Bangkok",
            postcode: "10110",
          },
        },
        shipping: {
          name: "Somchai Jaidee",
          lines: ["456 Silom Road", "Bangkok 10500"],
          phone: "0898765432",
          email: "somchai@example.test",
          fields: {
            address1: "456 Silom Road",
            subdistrict: "Silom",
            district: "Bang Rak",
            province: "Bangkok",
            postcode: "10500",
          },
        },
      },
    });
  });

  it("maps a party without fields to null fields", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          status: "pending",
          order_number: "1242",
          order: {
            date: "2026-12-11T03:30:00Z",
            items: [
              {
                name: "Herbal balm",
                quantity: 1,
                total_minor: 120000,
                image: "",
              },
            ],
            subtotal_minor: 120000,
            discount_minor: 0,
            shipping_minor: 0,
            shipping_title: "",
            billing: {
              name: "Somchai Jaidee",
              lines: ["123 Sukhumvit Road", "Bangkok 10110"],
              phone: "0812345678",
              email: "somchai@example.test",
            },
            shipping: {
              name: "Somchai Jaidee",
              lines: ["123 Sukhumvit Road", "Bangkok 10110"],
              phone: "0812345678",
              email: "somchai@example.test",
            },
          },
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    await expect(confirmPaymentRequest(132, "wc_order_abc123")).resolves.toEqual({
      ok: true,
      status: "pending",
      paymentMethod: "",
      orderNumber: "1242",
      qrUrl: "",
      totalMinor: null,
      expiresAt: "",
      order: {
        date: "2026-12-11T03:30:00Z",
        items: [
          {
            name: "Herbal balm",
            quantity: 1,
            totalMinor: 120000,
            image: "",
          },
        ],
        subtotalMinor: 120000,
        discountMinor: 0,
        shippingMinor: 0,
        shippingTitle: "",
        billing: {
          name: "Somchai Jaidee",
          lines: ["123 Sukhumvit Road", "Bangkok 10110"],
          phone: "0812345678",
          email: "somchai@example.test",
          fields: null,
        },
        shipping: {
          name: "Somchai Jaidee",
          lines: ["123 Sukhumvit Road", "Bangkok 10110"],
          phone: "0812345678",
          email: "somchai@example.test",
          fields: null,
        },
      },
    });
  });

  it("maps a malformed pending order to null", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          status: "pending",
          order_number: "1241",
          order: {
            date: "2026-12-11T03:30:00Z",
            items: [
              {
                name: "Herbal balm",
                quantity: "2",
                total_minor: 240000,
                image: "",
              },
            ],
            subtotal_minor: 240000,
            discount_minor: 0,
            shipping_minor: 0,
            shipping_title: "",
            billing: {
              name: "Somchai Jaidee",
              lines: ["123 Sukhumvit Road"],
              phone: "0812345678",
              email: "somchai@example.test",
            },
            shipping: {
              name: "Somchai Jaidee",
              lines: ["123 Sukhumvit Road"],
              phone: "0812345678",
              email: "somchai@example.test",
            },
          },
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    await expect(confirmPaymentRequest(131, "wc_order_abc123")).resolves.toEqual({
      ok: true,
      status: "pending",
      paymentMethod: "",
      orderNumber: "1241",
      qrUrl: "",
      totalMinor: null,
      expiresAt: "",
      order: null,
    });
  });

  it("maps missing or invalid total_minor values to null", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          status: "pending",
          order_number: "1238",
          total_minor: -5,
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    await expect(confirmPaymentRequest(126, "wc_order_abc123")).resolves.toEqual({
      ok: true,
      status: "pending",
      paymentMethod: "",
      orderNumber: "1238",
      qrUrl: "",
      totalMinor: null,
      expiresAt: "",
      order: null,
    });

    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          status: "pending",
          order_number: "1239",
          total_minor: "339100",
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    await expect(confirmPaymentRequest(127, "wc_order_abc123")).resolves.toEqual({
      ok: true,
      status: "pending",
      paymentMethod: "",
      orderNumber: "1239",
      qrUrl: "",
      totalMinor: null,
      expiresAt: "",
      order: null,
    });
  });

  it("drops a QR URL that is not HTTPS", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          status: "pending",
          order_number: "1236",
          qr_url: "http://payments.example.test/qr.png",
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    await expect(confirmPaymentRequest(125, "wc_order_abc123")).resolves.toEqual({
      ok: true,
      status: "pending",
      paymentMethod: "",
      orderNumber: "1236",
      qrUrl: "",
      totalMinor: null,
      expiresAt: "",
      order: null,
    });
  });

  it("maps 404 responses to not_found", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ error: "not_found" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      }),
    );

    await expect(confirmPaymentRequest(126, "wc_order_abc123")).resolves.toEqual({
      ok: false,
      code: "not_found",
    });
  });

  it("maps upstream failures to unavailable", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(new Response("Bad gateway", { status: 502 }));

    await expect(confirmPaymentRequest(127, "wc_order_abc123")).resolves.toEqual({
      ok: false,
      code: "unavailable",
    });
  });

  it("maps malformed success responses to unavailable", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ status: "unknown", order_number: "1237" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    await expect(confirmPaymentRequest(128, "wc_order_abc123")).resolves.toEqual({
      ok: false,
      code: "unavailable",
    });
  });

  it("returns unavailable for network failures", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockRejectedValueOnce(new Error("network down"));

    await expect(confirmPaymentRequest(129, "wc_order_abc123")).resolves.toEqual({
      ok: false,
      code: "unavailable",
    });
  });
});
