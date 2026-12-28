import { describe, expect, it } from "vitest";
import { safePaymentRedirect } from "./payment-redirect";

describe("safePaymentRedirect", () => {
  it("accepts omise hosts unchanged", () => {
    expect(safePaymentRedirect("https://pay.omise.co/charges/abc?x=1")).toBe(
      "https://pay.omise.co/charges/abc?x=1",
    );
    expect(safePaymentRedirect("https://api.omise.co/v2/charges/abc")).toBe(
      "https://api.omise.co/v2/charges/abc",
    );
  });

  it("rejects unsafe schemes and http omise URLs", () => {
    expect(safePaymentRedirect("javascript:alert(1)")).toBeNull();
    expect(safePaymentRedirect("data:text/html,hi")).toBeNull();
    expect(safePaymentRedirect("http://pay.omise.co/charges/abc")).toBeNull();
  });

  it("rejects lookalike hosts, credentials and non default ports", () => {
    expect(safePaymentRedirect("https://pay.omise.co.evil.com/charge")).toBeNull();
    expect(safePaymentRedirect("https://evilomise.co/charge")).toBeNull();
    expect(safePaymentRedirect("https://user:pass@pay.omise.co/charge")).toBeNull();
    expect(safePaymentRedirect("https://pay.omise.co:8443/charge")).toBeNull();
  });

  it("rejects protocol relative values and backslashes", () => {
    expect(safePaymentRedirect("//pay.omise.co/charge")).toBeNull();
    expect(safePaymentRedirect("/\\evil")).toBeNull();
    expect(safePaymentRedirect("https://pay.omise.co\\evil")).toBeNull();
  });

  it("converts storefront success URLs to relative paths without key", () => {
    expect(safePaymentRedirect("https://shop.example/checkout/success/?key=secret&order=123")).toBe(
      "/checkout/success/?order=123",
    );
    expect(safePaymentRedirect("/checkout/success?key=secret&order=123")).toBe(
      "/checkout/success?order=123",
    );
    expect(safePaymentRedirect("https://pay.omise.co/checkout/return?key=secret")).toBe(
      "/checkout/return",
    );
    expect(safePaymentRedirect("https://pay.omise.co/checkout/pay/?key=secret&x=1")).toBe(
      "/checkout/pay/?x=1",
    );
  });
});
