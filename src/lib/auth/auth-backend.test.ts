import { afterEach, describe, expect, it, vi } from "vitest";
import {
  completeSignup,
  endSession,
  fetchMe,
  finishLogin,
  getProviders,
  requestSignup,
  safeRedirect,
  startLogin,
} from "./auth-backend";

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

describe("getProviders", () => {
  it("returns configured providers", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ providers: ["mock", "google"] }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(getProviders()).resolves.toEqual(["mock", "google"]);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://localhost:8080/api/auth/providers");
    expect(init.method).toBe("GET");
    expect(init.cache).toBe("no-store");
  });

  it("returns [] for non-ok responses", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({}, 500)));

    await expect(getProviders()).resolves.toEqual([]);
  });

  it("returns [] for invalid response shapes", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse({ providers: ["mock", 123] })),
    );

    await expect(getProviders()).resolves.toEqual([]);
  });

  it("returns [] when fetch rejects", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network")));

    await expect(getProviders()).resolves.toEqual([]);
  });
});

describe("startLogin", () => {
  it("returns url and state", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse({ url: "/mock-provider", state: "state-1" }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(startLogin("mock", "/account/")).resolves.toEqual({
      ok: true,
      url: "/mock-provider",
      state: "state-1",
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://localhost:8080/api/auth/oauth/start");
    expect(init.method).toBe("POST");
    expect(init.cache).toBe("no-store");
    expect(JSON.parse(init.body as string)).toEqual({
      provider: "mock",
      redirect: "/account/",
    });
  });

  it("maps 404 to unknown_provider", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({}, 404)));

    await expect(startLogin("unknown", "/")).resolves.toEqual({
      ok: false,
      code: "unknown_provider",
    });
  });

  it("maps other non-ok responses to unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({}, 500)));

    await expect(startLogin("mock", "/")).resolves.toEqual({
      ok: false,
      code: "unavailable",
    });
  });

  it("maps invalid success shapes to unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ url: "/x" })));

    await expect(startLogin("mock", "/")).resolves.toEqual({
      ok: false,
      code: "unavailable",
    });
  });

  it("maps network failures to unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network")));

    await expect(startLogin("mock", "/")).resolves.toEqual({
      ok: false,
      code: "unavailable",
    });
  });
});

describe("finishLogin", () => {
  it("returns token and redirect", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse({ token: "token-1", redirect: "/account/" }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(finishLogin({ state: "state-1", code: "code-1" })).resolves.toEqual({
      ok: true,
      token: "token-1",
      redirect: "/account/",
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://localhost:8080/api/auth/oauth/callback");
    expect(init.method).toBe("POST");
    expect(init.cache).toBe("no-store");
    expect(JSON.parse(init.body as string)).toEqual({
      state: "state-1",
      code: "code-1",
    });
  });

  it("sends provider errors in the request body", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse({ token: "token-1", redirect: "/" }));
    vi.stubGlobal("fetch", fetchMock);

    await finishLogin({ state: "state-1", error: "access_denied" });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(init.body as string)).toEqual({
      state: "state-1",
      error: "access_denied",
    });
  });

  it("maps invalid success shapes to failed", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ token: "" })));

    await expect(finishLogin({ state: "state-1", code: "code-1" })).resolves.toEqual({
      ok: false,
      code: "failed",
    });
  });

  const failureCases: Array<{
    status: number;
    body: unknown;
    code:
      | "cancelled"
      | "invalid_state"
      | "password_required"
      | "email_required"
      | "failed"
      | "unavailable";
  }> = [
    { status: 400, body: { error: "login cancelled" }, code: "cancelled" },
    { status: 400, body: { error: "invalid state" }, code: "invalid_state" },
    { status: 400, body: { error: "login failed" }, code: "failed" },
    { status: 409, body: { error: "password required" }, code: "password_required" },
    { status: 422, body: { error: "email required" }, code: "email_required" },
    { status: 502, body: { error: "upstream" }, code: "unavailable" },
    { status: 500, body: {}, code: "failed" },
  ];

  it.each(failureCases)("maps status $status to $code", async ({ status, body, code }) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(body, status)));

    await expect(finishLogin({ state: "state-1", code: "code-1" })).resolves.toEqual({
      ok: false,
      code,
    });
  });

  it("maps network failures to unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network")));

    await expect(finishLogin({ state: "state-1", code: "code-1" })).resolves.toEqual({
      ok: false,
      code: "unavailable",
    });
  });
});

describe("requestSignup", () => {
  it("posts the email and returns ok", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse({ status: "sent" }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      requestSignup({ email: "customer@example.com", clientIp: "203.0.113.10" }),
    ).resolves.toEqual({ ok: true });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://localhost:8080/api/auth/register");
    expect(init.method).toBe("POST");
    expect(init.cache).toBe("no-store");
    expect(init.headers).toMatchObject({
      "Content-Type": "application/json",
      "X-Client-IP": "203.0.113.10",
    });
    expect(JSON.parse(init.body as string)).toEqual({
      email: "customer@example.com",
    });
  });

  it("maps 429 to too_many_attempts", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({}, 429)));

    await expect(
      requestSignup({ email: "customer@example.com" }),
    ).resolves.toEqual({ ok: false, code: "too_many_attempts" });
  });

  it("maps 400 to invalid_request", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse({ error: "invalid request" }, 400)),
    );

    await expect(
      requestSignup({ email: "customer@example.com" }),
    ).resolves.toEqual({ ok: false, code: "invalid_request" });
  });

  it("maps network failures to unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network")));

    await expect(
      requestSignup({ email: "customer@example.com" }),
    ).resolves.toEqual({ ok: false, code: "unavailable" });
  });
});

describe("completeSignup", () => {
  const token = "a".repeat(40);

  it("posts the signup completion and returns token and redirect", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse({ token: "session-1", redirect: "/account/" }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      completeSignup({
        id: 7,
        token,
        password: "password123",
        clientIp: "203.0.113.10",
      }),
    ).resolves.toEqual({
      ok: true,
      token: "session-1",
      redirect: "/account/",
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://localhost:8080/api/auth/register/complete");
    expect(init.method).toBe("POST");
    expect(init.cache).toBe("no-store");
    expect(init.headers).toMatchObject({
      "Content-Type": "application/json",
      "X-Client-IP": "203.0.113.10",
    });
    expect(JSON.parse(init.body as string)).toEqual({
      id: 7,
      token,
      password: "password123",
    });
  });

  it("maps an invalid token error to invalid_token", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse({ error: "invalid token" }, 400)),
    );

    await expect(
      completeSignup({ id: 7, token, password: "password123" }),
    ).resolves.toEqual({ ok: false, code: "invalid_token" });
  });

  it("maps other 400 responses to invalid_request", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse({ error: "invalid request" }, 400)),
    );

    await expect(
      completeSignup({ id: 7, token, password: "password123" }),
    ).resolves.toEqual({ ok: false, code: "invalid_request" });
  });
});

describe("fetchMe", () => {
  it("returns the current user and sends Session-Token", async () => {
    process.env.BACKEND_API_KEY = "api-key";
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse({ id: 7, display_name: "Shopper" }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchMe("session-token")).resolves.toEqual({
      id: 7,
      displayName: "Shopper",
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://localhost:8080/api/auth/me");
    expect(init.method).toBe("GET");
    expect(init.cache).toBe("no-store");
    expect(init.headers).toMatchObject({
      "Session-Token": "session-token",
      Authorization: "Bearer api-key",
    });
  });

  it("returns null for 401", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({}, 401)));

    await expect(fetchMe("session-token")).resolves.toBeNull();
  });

  it("returns null for invalid shapes", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ id: "7" })));

    await expect(fetchMe("session-token")).resolves.toBeNull();
  });

  it("returns null when fetch rejects", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network")));

    await expect(fetchMe("session-token")).resolves.toBeNull();
  });
});

describe("endSession", () => {
  it("posts Session-Token and ignores the response", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(endSession("session-token")).resolves.toBeUndefined();

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://localhost:8080/api/auth/logout");
    expect(init.method).toBe("POST");
    expect(init.cache).toBe("no-store");
    expect(init.headers).toMatchObject({ "Session-Token": "session-token" });
  });

  it("never throws", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network")));

    await expect(endSession("session-token")).resolves.toBeUndefined();
  });
});

describe("safeRedirect", () => {
  it("allows only local safe paths", () => {
    const cases: Array<[unknown, string]> = [
      [undefined, "/"],
      [null, "/"],
      [42, "/"],
      ["", "/"],
      ["account/", "/"],
      ["https://evil.com", "/"],
      ["//evil.com", "/"],
      ["/\\evil.com", "/"],
      ["/path\\evil", "/"],
      ["/line\nbreak", "/"],
      ["/javascript:alert(1)", "/"],
      ["/%2F%2Fevil.com", "/"],
      ["/%5Cevil.com", "/"],
      ["/account/", "/account/"],
      ["/", "/"],
      ["/login/?redirect=%2Faccount%2F", "/login/?redirect=%2Faccount%2F"],
      ["/products/a-b_c.d~e", "/products/a-b_c.d~e"],
    ];

    for (const [input, expected] of cases) {
      expect(safeRedirect(input)).toBe(expected);
    }
  });
});
