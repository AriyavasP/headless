import { getClientIp } from "../auth/client-ip";
import { readSessionToken } from "../auth/auth-session";
import { mapCart } from "./cart-mapper";
import type { Cart } from "./cart-types";

export type CartOperation =
  | "get"
  | "add-item"
  | "update-item"
  | "remove-item"
  | "apply-coupon"
  | "remove-coupon"
  | "update-customer"
  | "select-shipping-rate";

export type CartRequestResult =
  | { ok: true; cart: Cart; token?: string }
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
        if (error === "rate_limited") return "rate_limited";
        if (error.startsWith("woocommerce_rest_")) return error;
        if (error.startsWith("rea_redeem_")) return error;
      }
    }
  } catch {
    // Anything that is not a known Woo error body is a general failure.
  }
  return "unavailable";
}

function success(cart: Cart, token: string | undefined): CartRequestResult {
  return token ? { ok: true, cart, token } : { ok: true, cart };
}

function failure(code: string, token: string | undefined): CartRequestResult {
  return token ? { ok: false, code, token } : { ok: false, code };
}

export async function cartRequest(op: CartOperation, token: string | undefined, body?: unknown): Promise<CartRequestResult> {
  try {
    const method = op === "get" ? "GET" : "POST";
    const path = op === "get" ? "/api/cart" : `/api/cart/${op}`;
    const url = new URL(backendBaseUrl() + path);
    const apiKey = process.env.BACKEND_API_KEY;

    const headers: Record<string, string> = {};
    if (token) headers["Cart-Token"] = token;
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
    if (method === "POST") headers["Content-Type"] = "application/json";

    try {
      const sessionToken = await readSessionToken();
      if (sessionToken) headers["Session-Token"] = sessionToken;
    } catch {
      // Session token is best effort and must not fail the request.
    }

    if (op === "apply-coupon") {
      try {
        const clientIp = await getClientIp();
        if (clientIp) headers["X-Client-IP"] = clientIp;
      } catch {
        // Client IP is best effort and must not fail the request.
      }
    }

    const res = await fetch(url, {
      method,
      headers,
      body: method === "POST" ? JSON.stringify(body ?? {}) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });

    const refreshed = tokenFromResponse(res);

    if (res.status === 200) {
      try {
        const raw: unknown = await res.json();
        return success(mapCart(raw), refreshed);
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
