import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchCollectedCoupons } from "./collected-backend";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.BACKEND_API_KEY;
  delete process.env.BACKEND_URL;
});

describe("fetchCollectedCoupons", () => {
  it("returns codes and sends Session-Token header", async () => {
    const codes = ["CODE1", "CODE2"];
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ codes }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await fetchCollectedCoupons("token-1");
    expect(result).toEqual(codes);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://localhost:8080/api/collected-coupons");
    expect(init.method).toBe("GET");
    expect(init.cache).toBe("no-store");
    expect(init.headers).toMatchObject({ "Session-Token": "token-1" });
  });

  it("returns null on non-200", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({}, 500)));

    const result = await fetchCollectedCoupons("token");
    expect(result).toBeNull();
  });

  it("returns null on malformed response", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ codes: "not-array" })));

    const result = await fetchCollectedCoupons("token");
    expect(result).toBeNull();
  });

  it("returns null on network error", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network")));

    const result = await fetchCollectedCoupons("token");
    expect(result).toBeNull();
  });
});
