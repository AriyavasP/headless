import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { proxy } from "@/proxy";

describe("proxy order access", () => {
  it("removes key from the redirect location and sets an httpOnly cookie", () => {
    const request = new NextRequest(
      "https://example.com/checkout/pay/?order=123&key=wc_order_abcdef123456&foo=bar",
    );

    const response = proxy(request);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "https://example.com/checkout/pay/?order=123&foo=bar",
    );
    expect(response.headers.get("cache-control")).toBe("no-store");

    const setCookie = response.headers.get("set-cookie");
    expect(setCookie).toContain("rea_ok_123=wc_order_abcdef123456");
    expect(setCookie).toContain("HttpOnly");
  });

  it("removes an invalid key without setting a cookie", () => {
    const request = new NextRequest(
      "https://example.com/checkout/return/?order=123&key=invalid",
    );

    const response = proxy(request);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "https://example.com/checkout/return/?order=123",
    );
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("passes through when there is no key", () => {
    const request = new NextRequest(
      "https://example.com/checkout/success/?order=123",
    );

    const response = proxy(request);

    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("set-cookie")).toBeNull();
  });
});
