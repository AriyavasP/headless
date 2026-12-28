import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { completeSignUp } from "@/app/login/password-actions";
import { SIGNUP_COOKIE } from "@/lib/auth/signup-access";
import { proxy } from "@/proxy";

const VALID_TOKEN = "a".repeat(40);
const OTHER_TOKEN = "b".repeat(40);

const mocks = vi.hoisted(() => ({
  cookieValue: undefined as string | undefined,
  cookieDelete: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
  completeSignup: vi.fn(),
  passwordLogin: vi.fn(),
  requestSignup: vi.fn(),
  safeRedirect: vi.fn((value: unknown) =>
    typeof value === "string" ? value : "/",
  ),
  getClientIp: vi.fn(async () => "127.0.0.1"),
  writeSessionToken: vi.fn(async () => {}),
}));

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: vi.fn((name: string) => {
      if (name === "rea_signup" && mocks.cookieValue !== undefined) {
        return { name, value: mocks.cookieValue };
      }
      return undefined;
    }),
    delete: mocks.cookieDelete,
  })),
}));

vi.mock("next/navigation", () => ({
  redirect: mocks.redirect,
}));

vi.mock("@/lib/auth/auth-backend", () => ({
  completeSignup: mocks.completeSignup,
  passwordLogin: mocks.passwordLogin,
  requestSignup: mocks.requestSignup,
  safeRedirect: mocks.safeRedirect,
}));

vi.mock("@/lib/auth/client-ip", () => ({
  getClientIp: mocks.getClientIp,
}));

vi.mock("@/lib/auth/auth-session", () => ({
  writeSessionToken: mocks.writeSessionToken,
}));

function buildForm() {
  const form = new FormData();
  form.set("password", "password123");
  form.set("confirm", "password123");
  form.set("id", "999");
  form.set("token", OTHER_TOKEN);
  return form;
}

beforeEach(() => {
  mocks.cookieValue = undefined;
  mocks.cookieDelete.mockClear();
  mocks.redirect.mockClear();
  mocks.completeSignup.mockReset();
  mocks.passwordLogin.mockReset();
  mocks.requestSignup.mockReset();
  mocks.safeRedirect.mockClear();
  mocks.getClientIp.mockClear();
  mocks.writeSessionToken.mockClear();
});

describe("signup access proxy", () => {
  it("strips token and id and sets an httpOnly cookie", () => {
    const request = new NextRequest(
      `https://example.com/register/verify/?id=42&token=${VALID_TOKEN}&error=password_mismatch`,
    );
    const response = proxy(request);

    expect(response.status).toBe(307);
    expect(response.headers.get("cache-control")).toBe("no-store");

    const location = new URL(response.headers.get("location") ?? "");
    expect(location.pathname).toBe("/register/verify/");
    expect(location.searchParams.get("error")).toBe("password_mismatch");
    expect(location.searchParams.has("id")).toBe(false);
    expect(location.searchParams.has("token")).toBe(false);

    const cookie = response.cookies.get(SIGNUP_COOKIE);
    expect(cookie?.value).toBe(`42.${VALID_TOKEN}`);
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.path).toBe("/register");
  });

  it("strips an invalid token and clears the cookie", () => {
    const request = new NextRequest(
      `https://example.com/register/verify?id=42&token=bad&error=invalid_token`,
    );
    const response = proxy(request);

    expect(response.status).toBe(307);

    const location = new URL(response.headers.get("location") ?? "");
    expect(location.pathname).toBe("/register/verify");
    expect(location.searchParams.get("error")).toBe("invalid_token");
    expect(location.searchParams.has("id")).toBe(false);
    expect(location.searchParams.has("token")).toBe(false);

    const setCookie = response.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain(`${SIGNUP_COOKIE}=;`);
    expect(setCookie.toLowerCase()).toContain("path=/register");
    expect(response.cookies.get(SIGNUP_COOKIE)?.value ?? "").toBe("");
  });
});

describe("completeSignUp", () => {
  it("uses the signup cookie and deletes it on success", async () => {
    mocks.cookieValue = `42.${VALID_TOKEN}`;
    mocks.completeSignup.mockResolvedValue({
      ok: true,
      token: "session-token",
      redirect: "/account/",
    });

    await expect(completeSignUp(buildForm())).rejects.toThrow(
      "REDIRECT:/account/",
    );

    expect(mocks.completeSignup).toHaveBeenCalledWith({
      id: 42,
      token: VALID_TOKEN,
      password: "password123",
      clientIp: "127.0.0.1",
    });
    expect(mocks.cookieDelete).toHaveBeenCalledWith({
      name: SIGNUP_COOKIE,
      path: "/register",
    });
    expect(mocks.writeSessionToken).toHaveBeenCalledWith("session-token");
  });

  it("redirects with only the error code and deletes the cookie on invalid_token", async () => {
    mocks.cookieValue = `42.${VALID_TOKEN}`;
    mocks.completeSignup.mockResolvedValue({
      ok: false,
      code: "invalid_token",
    });

    await expect(completeSignUp(buildForm())).rejects.toThrow(
      "REDIRECT:/register/verify/?error=invalid_token",
    );

    expect(mocks.cookieDelete).toHaveBeenCalledWith({
      name: SIGNUP_COOKIE,
      path: "/register",
    });

    const target = String(mocks.redirect.mock.calls[0]?.[0] ?? "");
    expect(target).toBe("/register/verify/?error=invalid_token");
    expect(target).not.toContain(VALID_TOKEN);
    expect(target).not.toContain("token=");
  });

  it("never puts the token in an error redirect URL", async () => {
    mocks.cookieValue = `42.${VALID_TOKEN}`;
    mocks.completeSignup.mockResolvedValue({
      ok: false,
      code: "unavailable",
    });

    await expect(completeSignUp(buildForm())).rejects.toThrow(
      "REDIRECT:/register/verify/?error=unavailable",
    );

    const target = String(mocks.redirect.mock.calls[0]?.[0] ?? "");
    expect(target).toBe("/register/verify/?error=unavailable");
    expect(target).not.toContain(VALID_TOKEN);
    expect(target).not.toContain("token=");
  });

  it("redirects when the signup cookie is missing", async () => {
    await expect(completeSignUp(buildForm())).rejects.toThrow(
      "REDIRECT:/register/verify/?error=invalid_token",
    );

    expect(mocks.completeSignup).not.toHaveBeenCalled();
    expect(mocks.cookieDelete).toHaveBeenCalledWith({
      name: SIGNUP_COOKIE,
      path: "/register",
    });
  });
});
