import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const validReport = {
  "csp-report": {
    "violated-directive": "img-src",
    "blocked-uri": "https://cdn.example.com/image.png?token=secret",
    "document-uri": "https://shop.example.com/products/123?token=secret#section",
  },
};

function createRequest(body: string, contentLength = new TextEncoder().encode(body).byteLength) {
  return new Request("https://shop.example.com/api/csp-report/", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "content-length": String(contentLength),
    },
    body,
  });
}

async function loadRouteWithSpy() {
  vi.resetModules();
  const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
  const { POST } = await import("@/app/api/csp-report/route");
  return { POST, warnSpy };
}

describe("POST /api/csp-report", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2025-01-01T00:00:00Z"));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("answers 204 and removes query and hash from the logged document path", async () => {
    const { POST, warnSpy } = await loadRouteWithSpy();
    const response = await POST(createRequest(JSON.stringify(validReport)));

    expect(response.status).toBe(204);
    expect(await response.text()).toBe("");
    expect(warnSpy).toHaveBeenCalledTimes(1);

    const logged = String(warnSpy.mock.calls[0]?.[0] ?? "");
    expect(logged).toContain("img-src");
    expect(logged).toContain("https://cdn.example.com");
    expect(logged).toContain("/products/123");
    expect(logged).not.toContain("?token");
    expect(logged).not.toContain("#section");
    expect(logged).not.toContain("image.png");
  });

  it("ignores oversized reports", async () => {
    const { POST, warnSpy } = await loadRouteWithSpy();
    const body = JSON.stringify(validReport);

    const responseByHeader = await POST(createRequest(body, 8193));
    expect(responseByHeader.status).toBe(204);
    expect(warnSpy).not.toHaveBeenCalled();

    const largeBody = JSON.stringify({
      "csp-report": {
        "violated-directive": "img-src",
        "blocked-uri": "https://cdn.example.com/image.png",
        "document-uri": `https://shop.example.com/${"a".repeat(9000)}`,
      },
    });
    const responseByBody = await POST(createRequest(largeBody, 10));
    expect(responseByBody.status).toBe(204);
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it("ignores invalid JSON", async () => {
    const { POST, warnSpy } = await loadRouteWithSpy();
    const response = await POST(createRequest("{not-json"));

    expect(response.status).toBe(204);
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it("strips control characters from logged fields", async () => {
    const { POST, warnSpy } = await loadRouteWithSpy();
    const body = JSON.stringify({
      "csp-report": {
        "violated-directive": "script-src\nINJECTED",
        "blocked-uri": "inline\r\nINJECTED",
        "document-uri": "https://shop.example.com/path\nINJECTED?token=secret#hash",
      },
    });

    const response = await POST(createRequest(body));
    expect(response.status).toBe(204);
    expect(warnSpy).toHaveBeenCalledTimes(1);

    const logged = String(warnSpy.mock.calls[0]?.[0] ?? "");
    expect(logged).not.toMatch(/[\r\n]/);
    expect(logged).toContain("script-srcINJECTED");
    expect(logged).toContain("inlineINJECTED");
    expect(logged).not.toContain("token");
  });

  it("logs at most 30 lines per minute", async () => {
    const { POST, warnSpy } = await loadRouteWithSpy();
    const body = JSON.stringify(validReport);

    for (let i = 0; i < 35; i += 1) {
      const response = await POST(createRequest(body));
      expect(response.status).toBe(204);
    }

    expect(warnSpy).toHaveBeenCalledTimes(30);
  });
});
