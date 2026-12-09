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
  payment_method: "bacs" | "cod";
  customer_note?: string;
};

export type PlaceOrderResult =
  | { ok: true; orderId: number; status: string; paymentMethod: string; token?: string }
  | { ok: false; code: string; token?: string };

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

export async function placeOrderRequest(token: string | undefined, input: CheckoutInput): Promise<PlaceOrderResult> {
  try {
    const url = new URL(backendBaseUrl() + "/api/checkout");
    const apiKey = process.env.BACKEND_API_KEY;

    const headers: Record<string, string> = {};
    if (token) headers["Cart-Token"] = token;
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
    headers["Content-Type"] = "application/json";

    const res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(input),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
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

          if (typeof orderId === "number" && typeof status === "string" && typeof paymentMethod === "string") {
            return refreshed
              ? { ok: true, orderId, status, paymentMethod, token: refreshed }
              : { ok: true, orderId, status, paymentMethod };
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
