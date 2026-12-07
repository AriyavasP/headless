import { afterEach, describe, expect, it, vi } from "vitest";
import { finishLogin, linkAccount } from "./auth-backend";

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("finishLogin", () => {
  it("returns a pending token when the callback requires a password", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ error: "password required", pending: "pending-token" }, 409),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(finishLogin({ state: "state", code: "code" })).resolves.toEqual({
      ok: false,
      code: "password_required",
      pending: "pending-token",
    });
  });

  it("omits pending when the callback requires a password without a valid pending token", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ error: "password required" }, 409),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(finishLogin({ state: "state", code: "code" })).resolves.toEqual({
      ok: false,
      code: "password_required",
    });
  });
});

describe("linkAccount", () => {
  it("returns the session token and redirect on success", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ token: "session-token", redirect: "/account/" }, 200),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(linkAccount("pending-token", "password")).resolves.toEqual({
      ok: true,
      token: "session-token",
      redirect: "/account/",
    });
  });

  it("maps 401 to bad_password", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ error: "invalid credentials" }, 401),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(linkAccount("pending-token", "wrong")).resolves.toEqual({
      ok: false,
      code: "bad_password",
    });
  });

  it("maps 400 to invalid_request", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ error: "invalid request" }, 400),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(linkAccount("pending-token", "password")).resolves.toEqual({
      ok: false,
      code: "invalid_request",
    });
  });

  it("maps other failures to unavailable", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ error: "upstream" }, 500),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(linkAccount("pending-token", "password")).resolves.toEqual({
      ok: false,
      code: "unavailable",
    });
  });
});
