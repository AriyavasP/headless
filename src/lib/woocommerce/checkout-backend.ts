import { isOrderKey } from "../checkout/order-key";

export type PaymentMethod = "cod" | "omise" | "omise_promptpay" | "omise_truemoney" | "omise_rabbit_linepay";

export type CheckoutBilling = {
  first_name: string;
  last_name: string;
  phone: string;
  address_1: string;
  address_2?: string;
  city: string;
  state: string;
  postcode: string;
};

export type CheckoutInput = {
  email: string;
  phone: string;
  first_name: string;
  last_name: string;
  address_1: string;
  address_2?: string;
  city: string;
  state: string;
  postcode: string;
  billing?: CheckoutBilling;
  payment_method: PaymentMethod;
  omise_token?: string;
  truemoney_phone?: string;
  customer_note?: string;
  marketing_opt_in?: boolean;
};

export type PlaceOrderResult =
  | {
      ok: true;
      orderId: number;
      status: string;
      paymentMethod: PaymentMethod;
      paymentStatus: string;
      redirectUrl: string;
      orderKey: string;
      qrUrl: string;
      token?: string;
    }
  | { ok: false; code: string; token?: string };

function isPaymentMethod(value: unknown): value is PaymentMethod {
  return (
    value === "cod" ||
    value === "omise" ||
    value === "omise_promptpay" ||
    value === "omise_truemoney" ||
    value === "omise_rabbit_linepay"
  );
}

function readPaymentResult(value: unknown): { paymentStatus: string; redirectUrl: string; qrUrl: string } {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return { paymentStatus: "", redirectUrl: "", qrUrl: "" };
  }

  const data = value as Record<string, unknown>;
  return {
    paymentStatus: typeof data.payment_status === "string" ? data.payment_status : "",
    redirectUrl: typeof data.redirect_url === "string" ? data.redirect_url : "",
    qrUrl: typeof data.qr_url === "string" ? data.qr_url : "",
  };
}

function backendBaseUrl(): string {
  return (process.env.BACKEND_URL || "http://localhost:8080").replace(/\/+$/, "");
}

function tokenFromResponse(res: Response): string | undefined {
  const token = res.headers.get("Cart-Token");
  return token && token.length > 0 ? token : undefined;
}

async function readErrorCode(res: Response): Promise<string> {
  try {
    const data: unknown = await res.json();
    if (typeof data === "object" && data !== null && !Array.isArray(data)) {
      const error = (data as Record<string, unknown>).error;
      if (typeof error === "string") {
        if (error === "invalid cart token") return "invalid_token";
        if (error === "redeem_threshold_not_met") return "redeem_threshold_not_met";
        if (error === "empty cart") return "empty_cart";
        if (error === "payment_failed") return "payment_failed";
        if (error === "phone_verification_required") return "phone_verification_required";
        if (error.startsWith("invalid ")) return "invalid_input";
        if (error.startsWith("woocommerce_rest_")) return error;
      }
    }
  } catch {
    // Anything that is not a known Woo error body is a general failure.
  }
  return "unavailable";
}

function failure(code: string, token: string | undefined): PlaceOrderResult {
  return token ? { ok: false, code, token } : { ok: false, code };
}

export async function placeOrderRequest(token: string | undefined, input: CheckoutInput, sessionToken?: string, phoneProof?: string): Promise<PlaceOrderResult> {
  try {
    const url = new URL(backendBaseUrl() + "/api/checkout");
    const apiKey = process.env.BACKEND_API_KEY;

    const headers: Record<string, string> = {};
    if (token) headers["Cart-Token"] = token;
    // Lets the backend attach the order to the signed-in customer. Without it the order stays a guest order.
    if (sessionToken) headers["Session-Token"] = sessionToken;
    if (phoneProof) headers["Phone-Proof"] = phoneProof;
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
    headers["Content-Type"] = "application/json";

    const res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(input),
      cache: "no-store",
      // The backend may wait for an earlier submit of the same cart before answering with its order.
      signal: AbortSignal.timeout(45_000),
    });

    const refreshed = tokenFromResponse(res);

    if (res.status === 200) {
      try {
        const raw: unknown = await res.json();
        if (typeof raw === "object" && raw !== null && !Array.isArray(raw)) {
          const data = raw as Record<string, unknown>;
          const orderId = data.order_id;
          const status = data.status;
          const paymentMethod = data.payment_method;
          const orderKey = data.order_key;

          if (
            typeof orderId === "number" &&
            Number.isSafeInteger(orderId) &&
            orderId > 0 &&
            typeof status === "string" &&
            isPaymentMethod(paymentMethod) &&
            isOrderKey(orderKey)
          ) {
            const { paymentStatus, redirectUrl, qrUrl } = readPaymentResult(data.payment_result);
            return refreshed
              ? { ok: true, orderId, status, paymentMethod, paymentStatus, redirectUrl, orderKey, qrUrl, token: refreshed }
              : { ok: true, orderId, status, paymentMethod, paymentStatus, redirectUrl, orderKey, qrUrl };
          }
        }

        return failure("unavailable", refreshed);
      } catch {
        return failure("unavailable", refreshed);
      }
    }

    if (res.status >= 400 && res.status < 500) {
      return failure(await readErrorCode(res), refreshed);
    }

    return failure("unavailable", refreshed);
  } catch {
    return failure("unavailable", undefined);
  }
}
