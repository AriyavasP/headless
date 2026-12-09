"use server";

import { revalidatePath } from "next/cache";
import { placeOrderRequest, type CheckoutInput } from "../../lib/woocommerce/checkout-backend";
import { clearCartToken, readCartToken } from "../../lib/woocommerce/cart-session";

const MAX_FIELD_LENGTH = 500;
const REQUIRED_FIELDS = ["email", "phone", "first_name", "last_name", "address_1", "city", "state", "postcode"] as const;

type PlaceOrderResult =
  | { ok: true; orderId: number; paymentMethod: "bacs" | "cod" }
  | { ok: false; code: string };

function isBoundedString(value: unknown): value is string {
  return typeof value === "string" && value.length <= MAX_FIELD_LENGTH;
}

function isCheckoutInput(value: unknown): value is CheckoutInput {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;

  const data = value as Record<string, unknown>;
  if (!REQUIRED_FIELDS.every((field) => isBoundedString(data[field]))) return false;
  if (data.address_2 !== undefined && !isBoundedString(data.address_2)) return false;
  if (data.customer_note !== undefined && !isBoundedString(data.customer_note)) return false;

  return data.payment_method === "bacs" || data.payment_method === "cod";
}

export async function placeOrder(input: unknown): Promise<PlaceOrderResult> {
  if (!isCheckoutInput(input)) return { ok: false, code: "invalid_input" };

  const token = await readCartToken();
  if (!token) return { ok: false, code: "empty_cart" };

  const result = await placeOrderRequest(token, input);

  if (result.ok) {
    await clearCartToken();
    revalidatePath("/cart/");
    return { ok: true, orderId: result.orderId, paymentMethod: input.payment_method };
  }

  if (result.code === "invalid_token") {
    await clearCartToken();
    return { ok: false, code: "empty_cart" };
  }

  return { ok: false, code: result.code };
}
