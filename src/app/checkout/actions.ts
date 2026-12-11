"use server";

import { revalidatePath } from "next/cache";
import { placeOrderRequest, type CheckoutInput, type PaymentMethod } from "../../lib/woocommerce/checkout-backend";
import { clearCartToken, readCartToken } from "../../lib/woocommerce/cart-session";
import { confirmPaymentRequest } from "../../lib/woocommerce/omise-backend";

const MAX_FIELD_LENGTH = 500;
const REQUIRED_FIELDS = ["email", "phone", "first_name", "last_name", "address_1", "city", "state", "postcode"] as const;
const OMISE_TOKEN_PATTERN = /^tokn_[A-Za-z0-9_]{6,100}$/;
const ORDER_KEY_PATTERN = /^wc_order_[A-Za-z0-9]{6,40}$/;

type PlaceOrderResult =
  | {
      ok: true;
      orderId: number;
      paymentMethod: PaymentMethod;
      redirectUrl: string;
      orderKey: string;
      qrUrl: string;
    }
  | { ok: false; code: string };

type ConfirmPaymentResult =
  | { ok: true; status: "paid" | "failed" | "pending"; qrUrl: string }
  | { ok: false };

function isBoundedString(value: unknown): value is string {
  return typeof value === "string" && value.length <= MAX_FIELD_LENGTH;
}

function isPaymentMethod(value: unknown): value is PaymentMethod {
  return (
    value === "bacs" ||
    value === "cod" ||
    value === "omise" ||
    value === "omise_promptpay" ||
    value === "omise_mobilebanking" ||
    value === "omise_rabbit_linepay"
  );
}

function isOmiseToken(value: unknown): value is string {
  return typeof value === "string" && OMISE_TOKEN_PATTERN.test(value);
}

function isMobileBankingBank(value: unknown): boolean {
  return (
    value === "mobile_banking_kbank" ||
    value === "mobile_banking_scb" ||
    value === "mobile_banking_bay" ||
    value === "mobile_banking_bbl" ||
    value === "mobile_banking_ktb"
  );
}

function isCheckoutInput(value: unknown): value is CheckoutInput {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;

  const data = value as Record<string, unknown>;
  if (!REQUIRED_FIELDS.every((field) => isBoundedString(data[field]))) return false;
  if (data.address_2 !== undefined && !isBoundedString(data.address_2)) return false;
  if (data.customer_note !== undefined && !isBoundedString(data.customer_note)) return false;
  if (!isPaymentMethod(data.payment_method)) return false;

  if (data.payment_method === "omise") {
    return isOmiseToken(data.omise_token) && data.bank === undefined;
  }

  if (data.payment_method === "omise_mobilebanking") {
    return isMobileBankingBank(data.bank) && data.omise_token === undefined;
  }

  return data.omise_token === undefined && data.bank === undefined;
}

function isPositiveSafeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function isOrderKey(value: unknown): value is string {
  return typeof value === "string" && ORDER_KEY_PATTERN.test(value);
}

export async function placeOrder(input: unknown): Promise<PlaceOrderResult> {
  if (!isCheckoutInput(input)) return { ok: false, code: "invalid_input" };

  const token = await readCartToken();
  if (!token) return { ok: false, code: "empty_cart" };

  const result = await placeOrderRequest(token, input);

  if (result.ok) {
    if (result.paymentStatus === "failure") {
      return { ok: false, code: "payment_failed" };
    }

    if (result.redirectUrl === "" && result.qrUrl === "") {
      await clearCartToken();
      revalidatePath("/cart/");
    }

    return {
      ok: true,
      orderId: result.orderId,
      paymentMethod: result.paymentMethod,
      redirectUrl: result.redirectUrl,
      orderKey: result.orderKey,
      qrUrl: result.qrUrl,
    };
  }

  if (result.code === "invalid_token") {
    await clearCartToken();
    return { ok: false, code: "empty_cart" };
  }

  return { ok: false, code: result.code };
}

export async function confirmPayment(order: unknown, key: unknown): Promise<ConfirmPaymentResult> {
  if (!isPositiveSafeInteger(order) || !isOrderKey(key)) {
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

export async function clearCartAfterOrder(): Promise<void> {
  await clearCartToken();
  revalidatePath("/cart/");
}
