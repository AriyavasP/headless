import { beforeEach, describe, expect, it, vi } from "vitest";

const { setCookie } = vi.hoisted(() => ({ setCookie: vi.fn() }));

vi.mock("../../lib/woocommerce/checkout-backend", () => ({ placeOrderRequest: vi.fn() }));
vi.mock("../../lib/woocommerce/cart-backend", () => ({ cartRequest: vi.fn() }));
vi.mock("../../lib/woocommerce/cart-session", () => ({
  clearCartToken: vi.fn(),
  readCartToken: vi.fn(async () => "tok"),
  writeCartCount: vi.fn(),
  writeCartToken: vi.fn(),
}));
vi.mock("../../lib/auth/auth-session", () => ({ readSessionToken: vi.fn(async () => undefined) }));
vi.mock("../../lib/auth/client-ip", () => ({ getClientIp: vi.fn(async () => "127.0.0.1") }));
vi.mock("../../lib/woocommerce/omise-backend", () => ({
  confirmPaymentRequest: vi.fn(),
  paymentSocketTicketRequest: vi.fn(),
}));
vi.mock("../../lib/woocommerce/otp-backend", () => ({
  otpStatusRequest: vi.fn(),
  requestOtpRequest: vi.fn(),
  verifyOtpRequest: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({ get: () => undefined, set: setCookie })),
}));

import { revalidatePath } from "next/cache";
import { placeOrderRequest } from "../../lib/woocommerce/checkout-backend";
import { clearCartToken, readCartToken, writeCartToken } from "../../lib/woocommerce/cart-session";
import { ORDER_ACCESS_COOKIE_OPTIONS, orderAccessCookieName } from "../../lib/checkout/order-access";
import { placeOrder } from "./actions";

const validInput = {
  email: "a@b.co",
  phone: "0812345678",
  first_name: "A",
  last_name: "B",
  address_1: "1 St",
  city: "Bangkok",
  state: "Bangkok",
  postcode: "10110",
  payment_method: "cod",
};

const omiseInput = {
  ...validInput,
  payment_method: "omise",
  omise_token: "tokn_test1234",
};

const promptpayInput = {
  ...validInput,
  payment_method: "omise_promptpay",
};

const baseSuccess = {
  ok: true as const,
  orderId: 123,
  status: "pending",
  paymentMethod: "cod" as const,
  paymentStatus: "pending",
  redirectUrl: "",
  orderKey: "wc_order_abc123",
  qrUrl: "",
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(readCartToken).mockResolvedValue("tok");
});

describe("placeOrder", () => {
  it("returns invalid_input and does not call the backend for invalid input", async () => {
    const result = await placeOrder({ ...validInput, email: 123 });

    expect(result).toEqual({ ok: false, code: "invalid_input" });
    expect(placeOrderRequest).not.toHaveBeenCalled();
  });

  it("returns empty_cart and does not call the backend when there is no cart token", async () => {
    vi.mocked(readCartToken).mockResolvedValueOnce(undefined);

    const result = await placeOrder(validInput);

    expect(result).toEqual({ ok: false, code: "empty_cart" });
    expect(placeOrderRequest).not.toHaveBeenCalled();
  });

  it("sets the order access cookie and omits the order key from the result", async () => {
    vi.mocked(placeOrderRequest).mockResolvedValueOnce({ ...baseSuccess });

    const result = await placeOrder(validInput);

    expect(result).toEqual({
      ok: true,
      orderId: 123,
      paymentMethod: "cod",
      redirectUrl: "",
      qrUrl: "",
    });
    expect(setCookie).toHaveBeenCalledWith(
      orderAccessCookieName(123),
      "wc_order_abc123",
      ORDER_ACCESS_COOKIE_OPTIONS,
    );
  });

  it("does not set the order access cookie when the order key is invalid", async () => {
    vi.mocked(placeOrderRequest).mockResolvedValueOnce({ ...baseSuccess, orderKey: "invalid" });

    const result = await placeOrder(validInput);

    expect(result.ok).toBe(true);
    expect(setCookie).not.toHaveBeenCalled();
  });

  it("clears the cart after a successful cod order with empty URLs and pending payment status", async () => {
    vi.mocked(placeOrderRequest).mockResolvedValueOnce({ ...baseSuccess });

    const result = await placeOrder(validInput);

    expect(result.ok).toBe(true);
    expect(clearCartToken).toHaveBeenCalledTimes(1);
    expect(revalidatePath).toHaveBeenCalledWith("/cart/");
  });

  it("clears the cart after an omise payment succeeds with empty URLs", async () => {
    vi.mocked(placeOrderRequest).mockResolvedValueOnce({
      ...baseSuccess,
      paymentMethod: "omise",
      paymentStatus: "success",
    });

    const result = await placeOrder(omiseInput);

    expect(result.ok).toBe(true);
    expect(clearCartToken).toHaveBeenCalledTimes(1);
    expect(revalidatePath).toHaveBeenCalledWith("/cart/");
  });

  it("does not clear the cart for a pending omise payment with no redirect or QR", async () => {
    vi.mocked(placeOrderRequest).mockResolvedValueOnce({
      ...baseSuccess,
      paymentMethod: "omise",
      paymentStatus: "pending",
    });

    const result = await placeOrder(omiseInput);

    expect(result.ok).toBe(true);
    expect(clearCartToken).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("does not clear the cart when redirectUrl is set", async () => {
    vi.mocked(placeOrderRequest).mockResolvedValueOnce({
      ...baseSuccess,
      paymentStatus: "success",
      redirectUrl: "https://pay.omise.co/redirect",
    });

    const result = await placeOrder(validInput);

    expect(result.ok).toBe(true);
    expect(clearCartToken).not.toHaveBeenCalled();
  });

  it("strips the key from a storefront success redirect", async () => {
    vi.mocked(placeOrderRequest).mockResolvedValueOnce({
      ...baseSuccess,
      paymentMethod: "omise",
      paymentStatus: "success",
      redirectUrl: "https://shop.example.test/checkout/success?key=secret&order=123",
    });

    const result = await placeOrder(omiseInput);

    expect(result).toEqual({
      ok: true,
      orderId: 123,
      paymentMethod: "omise",
      redirectUrl: "/checkout/success?order=123",
      qrUrl: "",
    });
    expect(clearCartToken).not.toHaveBeenCalled();
  });

  it("does not clear the cart when qrUrl is set", async () => {
    vi.mocked(placeOrderRequest).mockResolvedValueOnce({
      ...baseSuccess,
      paymentMethod: "omise_promptpay",
      paymentStatus: "success",
      qrUrl: "https://payments.example.test/qr.png",
    });

    const result = await placeOrder(promptpayInput);

    expect(result.ok).toBe(true);
    expect(clearCartToken).not.toHaveBeenCalled();
  });

  it("writes a refreshed token on a non-cleared success", async () => {
    vi.mocked(placeOrderRequest).mockResolvedValueOnce({
      ...baseSuccess,
      paymentMethod: "omise",
      paymentStatus: "pending",
      token: "new-token",
    });

    const result = await placeOrder(omiseInput);

    expect(result.ok).toBe(true);
    expect(writeCartToken).toHaveBeenCalledWith("new-token");
    expect(clearCartToken).not.toHaveBeenCalled();
  });

  it("writes a refreshed token on a failure result", async () => {
    vi.mocked(placeOrderRequest).mockResolvedValueOnce({
      ok: false,
      code: "payment_failed",
      token: "new-token",
    });

    const result = await placeOrder(validInput);

    expect(result).toEqual({ ok: false, code: "payment_failed" });
    expect(writeCartToken).toHaveBeenCalledWith("new-token");
    expect(clearCartToken).not.toHaveBeenCalled();
  });

  it("skips writing the token and clears the cart on an invalid_token failure", async () => {
    vi.mocked(placeOrderRequest).mockResolvedValueOnce({
      ok: false,
      code: "invalid_token",
      token: "new-token",
    });

    const result = await placeOrder(validInput);

    expect(result).toEqual({ ok: false, code: "empty_cart" });
    expect(writeCartToken).not.toHaveBeenCalled();
    expect(clearCartToken).toHaveBeenCalledTimes(1);
  });

  it("returns payment_failed when paymentStatus is failure", async () => {
    vi.mocked(placeOrderRequest).mockResolvedValueOnce({
      ...baseSuccess,
      paymentStatus: "failure",
    });

    const result = await placeOrder(validInput);

    expect(result).toEqual({ ok: false, code: "payment_failed" });
    expect(clearCartToken).not.toHaveBeenCalled();
  });
});
