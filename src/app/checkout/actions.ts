"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { placeOrderRequest, type CheckoutInput, type PaymentMethod } from "../../lib/woocommerce/checkout-backend";
import { cartRequest, type CartOperation } from "../../lib/woocommerce/cart-backend";
import { clearCartToken, readCartToken, writeCartCount, writeCartToken } from "../../lib/woocommerce/cart-session";
import { ORDER_ACCESS_COOKIE_OPTIONS, orderAccessCookieName } from "../../lib/checkout/order-access";
import { readOrderKey } from "../../lib/checkout/order-access-server";
import { isOrderKey } from "../../lib/checkout/order-key";
import { safePaymentRedirect } from "../../lib/checkout/payment-redirect";
import type { Cart } from "../../lib/woocommerce/cart-types";
import { readSessionToken } from "../../lib/auth/auth-session";
import { getClientIp } from "../../lib/auth/client-ip";
import { confirmPaymentRequest, paymentSocketTicketRequest } from "../../lib/woocommerce/omise-backend";
import { otpStatusRequest, requestOtpRequest, verifyOtpRequest } from "../../lib/woocommerce/otp-backend";

const MAX_FIELD_LENGTH = 500;
const REQUIRED_FIELDS = ["phone", "first_name", "last_name", "address_1", "city", "state", "postcode"] as const;
const OMISE_TOKEN_PATTERN = /^tokn_[A-Za-z0-9_]{6,100}$/;
const SHIPPING_STATE_PATTERN = /^TH-[A-Z0-9]{2,3}$/;
const SHIPPING_POSTCODE_PATTERN = /^\d{5}$/;
const SHIPPING_RATE_ID_PATTERN = /^[A-Za-z0-9_:.-]{1,128}$/;
const MAX_SHIPPING_CITY_LENGTH = 100;
const TRUEMONEY_PHONE_PATTERN = /^0\d{9}$/;
const MAX_OTP_PHONE_LENGTH = 32;
const MAX_OTP_CHALLENGE_LENGTH = 2048;
const MAX_OTP_PIN_LENGTH = 8;
const PHONE_PROOF_COOKIE = "rea_phone_proof";
const PHONE_PROOF_MAX_AGE = 60 * 60 * 24 * 30;

type PlaceOrderResult =
  | {
      ok: true;
      orderId: number;
      paymentMethod: PaymentMethod;
      redirectUrl: string;
      qrUrl: string;
    }
  | { ok: false; code: string };

type ConfirmPaymentResult =
  | { ok: true; status: "paid" | "failed" | "pending"; qrUrl: string }
  | { ok: false };

type CartActionResult = { ok: true; cart: Cart } | { ok: false; code: string; cart?: Cart };

type ShippingAddressInput = {
  state: string;
  postcode: string;
  city: string;
};

function isBoundedString(value: unknown): value is string {
  return typeof value === "string" && value.length <= MAX_FIELD_LENGTH;
}

function isPaymentMethod(value: unknown): value is PaymentMethod {
  return (
    value === "cod" ||
    value === "omise" ||
    value === "omise_promptpay" ||
    value === "omise_truemoney" ||
    value === "omise_rabbit_linepay"
  );
}

function isOmiseToken(value: unknown): value is string {
  return typeof value === "string" && OMISE_TOKEN_PATTERN.test(value);
}

function isTruemoneyPhone(value: unknown): value is string {
  return typeof value === "string" && TRUEMONEY_PHONE_PATTERN.test(value);
}

function isOtpPhone(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= MAX_OTP_PHONE_LENGTH;
}

function isOtpChallenge(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= MAX_OTP_CHALLENGE_LENGTH;
}

function isOtpPin(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= MAX_OTP_PIN_LENGTH;
}

function phoneProofCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: PHONE_PROOF_MAX_AGE,
  };
}

async function readPhoneProof(): Promise<string | undefined> {
  const store = await cookies();
  const value = store.get(PHONE_PROOF_COOKIE)?.value;
  return value && value.length > 0 ? value : undefined;
}

function isBillingInput(value: unknown): boolean {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;

  const data = value as Record<string, unknown>;
  const requiredFields = ["first_name", "last_name", "phone", "address_1", "city", "state", "postcode"] as const;
  const allowedFields = [...requiredFields, "address_2"];

  if (Object.keys(data).some((key) => !allowedFields.includes(key))) return false;

  if (
    !requiredFields.every((field) => {
      const fieldValue = data[field];
      return isBoundedString(fieldValue) && fieldValue.trim().length > 0;
    })
  ) {
    return false;
  }

  if (data.address_2 !== undefined && !isBoundedString(data.address_2)) return false;

  return true;
}

function isCheckoutInput(value: unknown): value is CheckoutInput {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;

  const data = value as Record<string, unknown>;
  if (!isBoundedString(data.email)) return false;
  if (!REQUIRED_FIELDS.every((field) => isBoundedString(data[field]))) return false;
  if (data.address_2 !== undefined && !isBoundedString(data.address_2)) return false;
  if (data.customer_note !== undefined && !isBoundedString(data.customer_note)) return false;
  if (data.marketing_opt_in !== undefined && typeof data.marketing_opt_in !== "boolean") return false;
  if (!isPaymentMethod(data.payment_method)) return false;
  if (data.billing !== undefined && !isBillingInput(data.billing)) return false;

  if (data.payment_method === "omise") {
    return isOmiseToken(data.omise_token) && data.truemoney_phone === undefined;
  }

  if (data.payment_method === "omise_truemoney") {
    return isTruemoneyPhone(data.truemoney_phone) && data.omise_token === undefined;
  }

  return data.omise_token === undefined && data.truemoney_phone === undefined;
}

function isPositiveSafeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function isShippingAddressInput(value: unknown): value is ShippingAddressInput {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;

  const data = value as Record<string, unknown>;
  return (
    typeof data.state === "string" &&
    SHIPPING_STATE_PATTERN.test(data.state) &&
    typeof data.postcode === "string" &&
    SHIPPING_POSTCODE_PATTERN.test(data.postcode) &&
    typeof data.city === "string" &&
    data.city.length <= MAX_SHIPPING_CITY_LENGTH
  );
}

function isShippingPackageId(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= 100;
}

function isShippingRateId(value: unknown): value is string {
  return typeof value === "string" && SHIPPING_RATE_ID_PATTERN.test(value);
}

async function performCheckoutCartAction(op: CartOperation, body: unknown): Promise<CartActionResult> {
  const token = await readCartToken();
  const result = await cartRequest(op, token, body);

  if (result.ok) {
    if (result.token) await writeCartToken(result.token);
    await writeCartCount(result.cart.itemsCount);
    revalidatePath("/cart/");
    return { ok: true, cart: result.cart };
  }

  if (result.code === "invalid_token") {
    await clearCartToken();
  }

  return { ok: false, code: result.code };
}

export async function placeOrder(input: unknown): Promise<PlaceOrderResult> {
  if (!isCheckoutInput(input)) return { ok: false, code: "invalid_input" };

  const token = await readCartToken();
  if (!token) return { ok: false, code: "empty_cart" };

  const result = await placeOrderRequest(token, input, await readSessionToken(), await readPhoneProof());

  if (
    typeof result.token === "string" &&
    result.token.length > 0 &&
    !(result.ok === false && result.code === "invalid_token")
  ) {
    await writeCartToken(result.token);
  }

  if (result.ok) {
    if (isOrderKey(result.orderKey)) {
      const store = await cookies();
      store.set(orderAccessCookieName(result.orderId), result.orderKey, ORDER_ACCESS_COOKIE_OPTIONS);
    }

    if (result.paymentStatus === "failure") {
      return { ok: false, code: "payment_failed" };
    }

    if (
      result.redirectUrl === "" &&
      result.qrUrl === "" &&
      (result.paymentStatus === "success" || result.paymentMethod === "cod")
    ) {
      await clearCartToken();
      revalidatePath("/cart/");
    }

    const safeRedirectUrl = safePaymentRedirect(result.redirectUrl);
    if (result.redirectUrl !== "" && safeRedirectUrl === null) {
      console.warn("Rejected unsafe payment redirect URL");
    }

    return {
      ok: true,
      orderId: result.orderId,
      paymentMethod: result.paymentMethod,
      redirectUrl: safeRedirectUrl ?? "",
      qrUrl: result.qrUrl,
    };
  }

  if (result.code === "invalid_token") {
    await clearCartToken();
    return { ok: false, code: "empty_cart" };
  }

  return { ok: false, code: result.code };
}

export async function requestPhoneOtp(phone: unknown) {
  if (!isOtpPhone(phone)) return { ok: false, code: "invalid_input" };

  const clientIp = await getClientIp();
  return requestOtpRequest(phone, clientIp);
}

export async function verifyPhoneOtp(challenge: unknown, pin: unknown): Promise<{ ok: true } | { ok: false; code: string }> {
  if (!isOtpChallenge(challenge) || !isOtpPin(pin)) {
    return { ok: false, code: "invalid_input" };
  }

  const clientIp = await getClientIp();
  const result = await verifyOtpRequest(challenge, pin, clientIp);
  if (!result.ok) {
    return { ok: false, code: result.code };
  }

  const store = await cookies();
  store.set(PHONE_PROOF_COOKIE, result.proof, phoneProofCookieOptions());
  return { ok: true };
}

export async function checkPhoneVerification(phone: unknown): Promise<{ ok: true; required: boolean } | { ok: false; code: string }> {
  if (!isOtpPhone(phone)) return { ok: false, code: "invalid_input" };

  const sessionToken = await readSessionToken();
  const phoneProof = await readPhoneProof();
  return otpStatusRequest(phone, sessionToken, phoneProof);
}

export async function confirmPayment(order: unknown): Promise<ConfirmPaymentResult> {
  if (!isPositiveSafeInteger(order)) {
    return { ok: false };
  }

  const key = await readOrderKey(order);
  if (!key) {
    return { ok: false };
  }

  const result = await confirmPaymentRequest(order, key);
  if (!result.ok) {
    return { ok: false };
  }

  return {
    ok: true,
    status: result.status,
    qrUrl: result.qrUrl,
  };
}

export async function getPaymentSocket(order: unknown): Promise<{ ok: true; url: string; ticket: string } | { ok: false }> {
  if (!isPositiveSafeInteger(order)) {
    return { ok: false };
  }

  const key = await readOrderKey(order);
  if (!key) {
    return { ok: false };
  }

  const ticket = await paymentSocketTicketRequest(order, key);
  if (ticket === null) {
    return { ok: false };
  }

  const wsPublicUrl = process.env.WS_PUBLIC_URL?.trim();
  let url: string;
  if (wsPublicUrl) {
    url = wsPublicUrl;
  } else if (process.env.NODE_ENV !== "production") {
    url = "ws://localhost:8080/ws/payment";
  } else {
    url = "/ws/payment";
  }

  return { ok: true, url, ticket };
}

export async function updateShippingAddress(input: unknown): Promise<CartActionResult> {
  if (!isShippingAddressInput(input)) return { ok: false, code: "invalid_input" };

  return performCheckoutCartAction("update-customer", {
    shipping_address: {
      country: "TH",
      state: input.state,
      postcode: input.postcode,
      city: input.city,
    },
  });
}

export async function selectShippingRate(packageId: unknown, rateId: unknown): Promise<CartActionResult> {
  if (!isShippingPackageId(packageId) || !isShippingRateId(rateId)) {
    return { ok: false, code: "invalid_input" };
  }

  return performCheckoutCartAction("select-shipping-rate", {
    package_id: packageId,
    rate_id: rateId,
  });
}

export async function clearCartAfterOrder(): Promise<void> {
  await clearCartToken();
  revalidatePath("/cart/");
}
