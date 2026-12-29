import { afterEach, describe, expect, it, vi } from "vitest";
import {
  fetchOrders,
  fetchOrder,
  fetchAddresses,
  saveAddress,
  fetchProfile,
  saveProfile,
  fetchMemberCoupons,
  claimMemberCoupon,
} from "./account-backend";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const validOrderSummary = {
  id: 1,
  number: "210545",
  date: "2026-12-11T10:00:00Z",
  status: "pending",
  status_label: "รอแจ้งชำระเงิน",
  item_count: 5,
  total_minor: 339100,
  currency: "THB",
};

const validAddress = {
  first_name: "Ariyavas",
  last_name: "Praipong",
  address_1: "426/9",
  address_2: "บึงพระ",
  city: "พิษณุโลก",
  state: "กรุงเทพมหานคร",
  postcode: "65000",
  phone: "+66992439788",
  email: "ariyavasp@mindedge.co.th",
};

const validProfile = {
  first_name: "Ariyavas",
  last_name: "Praipong",
  display_name: "Ariyavas",
  email: "ariyavasp@mindedge.co.th",
  birth_date: null,
};

const validOfferCoupon = {
  id: 1,
  code: "X",
  name: "n",
  discountType: "fixed_cart",
  amount: 50,
  minSpend: 1000,
  expiresAt: "2027-01-31T23:59:59+07:00",
};

const validNewUserOffer = {
  status: "claimable",
  reason: "",
  amount: 50,
  minSpend: 1000,
};

const validBirthdayOffer = {
  status: "claimable",
  reason: "",
  amount: 300,
  minSpend: 3000,
  month: 3,
};

const validMemberCoupons = {
  items: [validOfferCoupon],
  newUser: validNewUserOffer,
  birthday: validBirthdayOffer,
};

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.BACKEND_API_KEY;
  delete process.env.BACKEND_URL;
});

describe("fetchOrders", () => {
  it("maps success response and sends Session-Token", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        items: [validOrderSummary],
        total: 1,
        total_pages: 1,
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await fetchOrders("token-1", 1);
    expect(result).toEqual({
      ok: true,
      data: {
        items: [validOrderSummary],
        total: 1,
        total_pages: 1,
      },
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://localhost:8080/api/account/orders?page=1&per_page=10");
    expect(init.method).toBe("GET");
    expect(init.cache).toBe("no-store");
    expect(init.headers).toMatchObject({ "Session-Token": "token-1" });
  });

  it("maps 422 to invalid with field", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ error: "invalid", field: "page" }, 422)));

    const result = await fetchOrders("token", 0);
    expect(result).toEqual({ ok: false, code: "invalid", field: "page" });
  });

  it("maps network error to unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network")));

    const result = await fetchOrders("token", 1);
    expect(result).toEqual({ ok: false, code: "unavailable" });
  });
});

describe("fetchOrder", () => {
  it("maps success response", async () => {
    const orderDetail = {
      ...validOrderSummary,
      lines: [
        { name: "สินค้า 1", quantity: 2, total_minor: 100000, image: null },
      ],
      billing: validAddress,
      shipping: validAddress,
      payment_method_title: "บัตรเครดิต",
      pay_key: null,
    };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(orderDetail)));

    const result = await fetchOrder("token", 1);
    expect(result).toEqual({ ok: true, data: orderDetail });
  });

  it("keeps a valid pay_key", async () => {
    const orderDetail = {
      ...validOrderSummary,
      lines: [
        { name: "สินค้า 1", quantity: 2, total_minor: 100000, image: null },
      ],
      billing: validAddress,
      shipping: validAddress,
      payment_method_title: "บัตรเครดิต",
      pay_key: "wc_order_abc123",
    };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(orderDetail)));

    const result = await fetchOrder("token", 1);
    expect(result).toEqual({ ok: true, data: orderDetail });
  });

  it("maps an invalid pay_key to null", async () => {
    const orderDetail = {
      ...validOrderSummary,
      lines: [
        { name: "สินค้า 1", quantity: 2, total_minor: 100000, image: null },
      ],
      billing: validAddress,
      shipping: validAddress,
      payment_method_title: "บัตรเครดิต",
      pay_key: "bad key",
    };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(orderDetail)));

    const result = await fetchOrder("token", 1);
    expect(result).toEqual({ ok: true, data: { ...orderDetail, pay_key: null } });
  });

  it("maps 404 to not_found", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ error: "not_found" }, 404)));

    const result = await fetchOrder("token", 999);
    expect(result).toEqual({ ok: false, code: "not_found" });
  });
});

describe("fetchAddresses", () => {
  it("maps success response", async () => {
    const body = { billing: validAddress, shipping: validAddress };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(body)));

    const result = await fetchAddresses("token");
    expect(result).toEqual({ ok: true, data: body });
  });

  it("maps 401 to unauthorized", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({}, 401)));

    const result = await fetchAddresses("token");
    expect(result).toEqual({ ok: false, code: "unauthorized" });
  });
});

describe("saveAddress", () => {
  it("maps success response", async () => {
    const body = { billing: validAddress, shipping: validAddress };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(body)));

    const result = await saveAddress("token", "billing", validAddress);
    expect(result).toEqual({ ok: true, data: body });

    const [url, init] = vi.mocked(fetch).mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://localhost:8080/api/account/addresses/billing");
    expect(init.method).toBe("PUT");
    expect(JSON.parse(init.body as string)).toEqual(validAddress);
  });

  it("maps 422 to invalid", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ error: "invalid", field: "postcode" }, 422)));

    const result = await saveAddress("token", "billing", validAddress);
    expect(result).toEqual({ ok: false, code: "invalid", field: "postcode" });
  });
});

describe("fetchProfile", () => {
  it("maps success response", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(validProfile)));

    const result = await fetchProfile("token");
    expect(result).toEqual({ ok: true, data: validProfile });
  });

  it("maps 401 to unauthorized", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({}, 401)));

    const result = await fetchProfile("token");
    expect(result).toEqual({ ok: false, code: "unauthorized" });
  });
});

describe("saveProfile", () => {
  it("maps success response", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(validProfile)));

    const result = await saveProfile("token", validProfile);
    expect(result).toEqual({ ok: true, data: validProfile });

    const [url, init] = vi.mocked(fetch).mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://localhost:8080/api/account/profile");
    expect(init.method).toBe("PUT");
    expect(JSON.parse(init.body as string)).toEqual(validProfile);
  });

  it("maps 403 to wrong_password", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ error: "wrong_password" }, 403)));

    const result = await saveProfile("token", validProfile);
    expect(result).toEqual({ ok: false, code: "wrong_password" });
  });

  it("maps 409 to email_taken", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ error: "email_taken" }, 409)));

    const result = await saveProfile("token", validProfile);
    expect(result).toEqual({ ok: false, code: "email_taken" });
  });
});

describe("fetchMemberCoupons", () => {
  it("maps success response and sends Session-Token", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(validMemberCoupons));
    vi.stubGlobal("fetch", fetchMock);

    const result = await fetchMemberCoupons("token-1");
    expect(result).toEqual({ ok: true, data: validMemberCoupons });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://localhost:8080/api/account/coupons");
    expect(init.method).toBe("GET");
    expect(init.cache).toBe("no-store");
    expect(init.headers).toMatchObject({ "Session-Token": "token-1" });
  });

  it("returns unavailable when an item is invalid", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse({
          ...validMemberCoupons,
          items: [{ ...validOfferCoupon, code: "" }],
        }),
      ),
    );

    const result = await fetchMemberCoupons("token");
    expect(result).toEqual({ ok: false, code: "unavailable" });
  });

  it("returns unavailable when an offer is malformed", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse({
          ...validMemberCoupons,
          newUser: { ...validNewUserOffer, status: "unknown" },
        }),
      ),
    );

    const result = await fetchMemberCoupons("token");
    expect(result).toEqual({ ok: false, code: "unavailable" });
  });
});

describe("claimMemberCoupon", () => {
  it("posts the claim type and returns claimed", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ claimed: true }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await claimMemberCoupon("token-1", "newuser");
    expect(result).toEqual({ ok: true, data: { claimed: true } });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://localhost:8080/api/account/coupons/claim");
    expect(init.method).toBe("POST");
    expect(init.cache).toBe("no-store");
    expect(init.headers).toMatchObject({
      "Session-Token": "token-1",
      "Content-Type": "application/json",
    });
    expect(JSON.parse(init.body as string)).toEqual({ type: "newuser" });
  });

  it("returns unavailable when the response shape is invalid", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ claimed: "yes" })));

    const result = await claimMemberCoupon("token-1", "birthday");
    expect(result).toEqual({ ok: false, code: "unavailable" });
  });
});
