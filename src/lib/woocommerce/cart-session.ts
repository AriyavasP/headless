import { cookies } from "next/headers";
import { cartRequest } from "./cart-backend";
import type { Cart } from "./cart-types";

const COOKIE_NAME = "rea_cart";
const MAX_AGE = 60 * 60 * 24 * 30;

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  };
}

export async function readCartToken(): Promise<string | undefined> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  return token && token.length > 0 ? token : undefined;
}

export async function writeCartToken(token: string): Promise<void> {
  if (!token) return;
  const store = await cookies();
  store.set(COOKIE_NAME, token, cookieOptions());
}

export async function clearCartToken(): Promise<void> {
  const store = await cookies();
  store.set(COOKIE_NAME, "", { ...cookieOptions(), maxAge: 0 });
}

export async function getCart(): Promise<{ status: "ok"; cart: Cart } | { status: "empty" } | { status: "error" }> {
  const token = await readCartToken();
  if (!token) return { status: "empty" };

  const result = await cartRequest("get", token);
  if (result.ok) return { status: "ok", cart: result.cart };
  // A cookie the backend rejects holds no cart; the next add-to-cart replaces it.
  if (result.code === "invalid_token") return { status: "empty" };
  return { status: "error" };
}
