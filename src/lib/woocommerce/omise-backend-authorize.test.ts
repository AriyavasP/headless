import { afterEach, describe, expect, it, vi } from "vitest";
import { confirmPaymentRequest } from "./omise-backend";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("confirmPaymentRequest authorize_url", () => {
  it("returns authorizeUrl for a pending payment without a QR URL", async () => {
    vi.stubEnv("BACKEND_URL", "http://backend.test");
    vi.stubEnv("BACKEND_API_KEY", "test-key");

    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          status: "pending",
          order_number: "2001",
          authorize_url: "https://pay.omise.test/authorize/chrg_1",
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    const result = await confirmPaymentRequest(201, "wc_order_abc123");

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.authorizeUrl).toBe("https://pay.omise.test/authorize/chrg_1");
    }
  });

  it("drops a non-HTTPS authorize URL", async () => {
    vi.stubEnv("BACKEND_URL", "http://backend.test");
    vi.stubEnv("BACKEND_API_KEY", "test-key");

    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          status: "pending",
          order_number: "2002",
          authorize_url: "http://evil.test/x",
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    const result = await confirmPaymentRequest(202, "wc_order_abc123");

    expect(result.ok).toBe(true);
    expect("authorizeUrl" in result).toBe(false);
  });

  it("omits authorizeUrl when only a QR URL is present", async () => {
    vi.stubEnv("BACKEND_URL", "http://backend.test");
    vi.stubEnv("BACKEND_API_KEY", "test-key");

    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          status: "pending",
          order_number: "2003",
          qr_url: "https://payments.example.test/qr.png",
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    const result = await confirmPaymentRequest(203, "wc_order_abc123");

    expect(result.ok).toBe(true);
    expect("authorizeUrl" in result).toBe(false);
  });
});
