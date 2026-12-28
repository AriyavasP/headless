import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { saveAddressAction } from "@/app/account/actions";
import { beginLogin } from "@/app/login/actions";
import { GET as authCallbackGET } from "@/app/auth/callback/route";
import { fetchNotifications } from "@/lib/notifications/backend";
import { createBackendClient } from "@/lib/woocommerce/backend";

const mocks = vi.hoisted(() => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
  revalidatePath: vi.fn(),
  readSessionToken: vi.fn(),
  saveAddress: vi.fn(),
  saveProfile: vi.fn(),
  startLogin: vi.fn(),
  finishLogin: vi.fn(),
  endSession: vi.fn(),
  safeRedirect: vi.fn((value: unknown) =>
    typeof value === "string" ? value : "/",
  ),
  clearSessionToken: vi.fn(),
  writeOAuthState: vi.fn(),
  writeSessionToken: vi.fn(),
  readOAuthState: vi.fn(),
  clearOAuthState: vi.fn(),
  cookies: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  redirect: mocks.redirect,
}));

vi.mock("next/cache", () => ({
  revalidatePath: mocks.revalidatePath,
}));

vi.mock("next/headers", () => ({
  cookies: mocks.cookies,
}));

vi.mock("@/lib/auth/auth-session", () => ({
  readSessionToken: mocks.readSessionToken,
  clearSessionToken: mocks.clearSessionToken,
  writeOAuthState: mocks.writeOAuthState,
  writeSessionToken: mocks.writeSessionToken,
  readOAuthState: mocks.readOAuthState,
  clearOAuthState: mocks.clearOAuthState,
}));

vi.mock("@/lib/auth/account-backend", () => ({
  saveAddress: mocks.saveAddress,
  saveProfile: mocks.saveProfile,
}));

vi.mock("@/lib/auth/auth-backend", () => ({
  endSession: mocks.endSession,
  finishLogin: mocks.finishLogin,
  safeRedirect: mocks.safeRedirect,
  startLogin: mocks.startLogin,
}));

const addressInput = {
  firstName: "Somchai",
  lastName: "Jaidee",
  address1: "1 Road",
  address2: "",
  district: "District",
  province: "Bangkok",
  postcode: "10110",
  phone: "0812345678",
  email: "somchai@example.com",
};

function notificationPayload(href: string) {
  return {
    unread: 1,
    items: [
      {
        id: 1,
        type: "order_received",
        orderId: 10,
        orderNumber: "1001",
        totalMinor: 5000,
        createdAt: "2025-03-01T00:00:00.000Z",
        read: false,
        href,
      },
    ],
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.readSessionToken.mockResolvedValue("session-token");
  mocks.safeRedirect.mockImplementation((value: unknown) =>
    typeof value === "string" ? value : "/",
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("saveAddressAction", () => {
  it("rejects a kind outside billing and shipping", async () => {
    const result = await saveAddressAction(
      "../profile" as unknown as "billing",
      addressInput,
    );

    expect(result).toEqual({
      ok: false,
      message: "กรุณากรอกข้อมูลให้ถูกต้อง",
    });
    expect(mocks.saveAddress).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("saves a valid address kind", async () => {
    mocks.saveAddress.mockResolvedValue({ ok: true });

    const result = await saveAddressAction("shipping", addressInput);

    expect(result).toEqual({ ok: true });
    expect(mocks.saveAddress).toHaveBeenCalledTimes(1);
    expect(mocks.saveAddress).toHaveBeenCalledWith("session-token", "shipping", {
      first_name: "Somchai",
      last_name: "Jaidee",
      address_1: "1 Road",
      address_2: "",
      city: "District",
      state: "Bangkok",
      postcode: "10110",
      phone: "0812345678",
      email: "somchai@example.com",
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/account/addresses");
  });
});

describe("fetchNotifications", () => {
  it("rejects notifications whose href is unsafe", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    for (const href of [
      "//evil.example",
      "/\\evil.example",
      "/\t/evil.example",
    ]) {
      fetchMock.mockResolvedValueOnce({
        ok: true,
        json: async () => notificationPayload(href),
      } as unknown as Response);

      await expect(fetchNotifications("session-token")).resolves.toBeNull();
    }

    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("keeps a safe relative notification href", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => notificationPayload("/account/orders/"),
    } as unknown as Response);
    vi.stubGlobal("fetch", fetchMock);

    const result = await fetchNotifications("session-token");

    expect(result?.items).toHaveLength(1);
    expect(result?.items[0].href).toBe("/account/orders/");
  });
});

describe("WooCommerce backend slug validation", () => {
  it("returns null for invalid slugs without fetching", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const client = createBackendClient("https://backend.example");

    for (const slug of ["..", ".", ""]) {
      await expect(client.getProductBySlug(slug)).resolves.toBeNull();
      await expect(client.getPostBySlug(slug)).resolves.toBeNull();
      await expect(client.getCategoryBySlug(slug)).resolves.toBeNull();
    }

    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("beginLogin mock provider guard", () => {
  it("does not finish mock login in production unless explicitly allowed", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("REA_ALLOW_MOCK_LOGIN", "");
    mocks.startLogin.mockResolvedValue({
      ok: true,
      url: "/mock-provider?state=state-1",
      state: "state-1",
    });

    const formData = new FormData();
    formData.set("provider", "mock-provider");
    formData.set("redirect", "/account");

    await expect(beginLogin(formData)).rejects.toThrow(
      "NEXT_REDIRECT:/login/?error=unavailable",
    );

    expect(mocks.startLogin).toHaveBeenCalledWith("mock-provider", "/account");
    expect(mocks.finishLogin).not.toHaveBeenCalled();
    expect(mocks.writeSessionToken).not.toHaveBeenCalled();
  });

  it("finishes mock login in production when explicitly allowed", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("REA_ALLOW_MOCK_LOGIN", "1");
    mocks.startLogin.mockResolvedValue({
      ok: true,
      url: "/mock-provider?state=state-1",
      state: "state-1",
    });
    mocks.finishLogin.mockResolvedValue({
      ok: true,
      token: "session-token",
      redirect: "/account",
    });

    const formData = new FormData();
    formData.set("provider", "mock-provider");
    formData.set("redirect", "/account");

    await expect(beginLogin(formData)).rejects.toThrow(
      "NEXT_REDIRECT:/account",
    );

    expect(mocks.finishLogin).toHaveBeenCalledWith({
      state: "state-1",
      code: "ok:mock-user:shopper@example.com:true",
    });
    expect(mocks.writeSessionToken).toHaveBeenCalledWith("session-token");
    expect(mocks.redirect).toHaveBeenCalledWith("/account");
  });
});

describe("auth callback redirect origin", () => {
  it("returns a relative Location and ignores the request host without PUBLIC_URL", async () => {
    vi.stubEnv("PUBLIC_URL", "");

    const response = await authCallbackGET(
      new Request("https://attacker.example/auth/callback"),
    );

    expect(response.status).toBe(307);
    expect(response.headers.get("Location")).toBe("/login/?error=failed");
  });

  it("uses PUBLIC_URL as the redirect origin when configured", async () => {
    vi.stubEnv("PUBLIC_URL", "https://shop.example");

    const response = await authCallbackGET(
      new Request("https://attacker.example/auth/callback"),
    );

    expect(response.status).toBe(307);
    expect(response.headers.get("Location")).toBe(
      "https://shop.example/login/?error=failed",
    );
  });
});
