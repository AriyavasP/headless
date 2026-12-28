import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  ORDER_ACCESS_COOKIE_OPTIONS,
  orderAccessCookieName,
  parseOrderParam,
} from "@/lib/checkout/order-access";
import { isOrderKey } from "@/lib/checkout/order-key";
import {
  encodeSignup,
  SIGNUP_COOKIE,
  SIGNUP_COOKIE_OPTIONS,
} from "@/lib/auth/signup-access";

const CHECKOUT_PAYMENT_PATHS = new Set([
  "/checkout/pay",
  "/checkout/return",
  "/checkout/success",
]);

function normalizePathname(pathname: string): string {
  return pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
}

export function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  const normalizedPathname = normalizePathname(pathname);

  if (
    normalizedPathname === "/register/verify" &&
    (searchParams.has("token") || searchParams.has("id"))
  ) {
    const id = searchParams.get("id");
    const token = searchParams.get("token");
    const signup = id !== null && token !== null ? encodeSignup(id, token) : null;
    const url = request.nextUrl.clone();
    url.searchParams.delete("token");
    url.searchParams.delete("id");

    const response = NextResponse.redirect(url, 307);
    response.headers.set("Cache-Control", "no-store");

    if (signup !== null) {
      response.cookies.set(SIGNUP_COOKIE, signup, SIGNUP_COOKIE_OPTIONS);
    } else {
      response.cookies.delete({
        name: SIGNUP_COOKIE,
        path: SIGNUP_COOKIE_OPTIONS.path,
      });
    }

    return response;
  }

  if (
    !CHECKOUT_PAYMENT_PATHS.has(normalizedPathname) ||
    !searchParams.has("key")
  ) {
    return NextResponse.next();
  }

  const order = parseOrderParam(searchParams.get("order"));
  const key = searchParams.get("key");
  const url = request.nextUrl.clone();
  url.searchParams.delete("key");

  const response = NextResponse.redirect(url, 307);
  response.headers.set("Cache-Control", "no-store");

  if (order !== null && isOrderKey(key)) {
    response.cookies.set(
      orderAccessCookieName(order),
      key,
      ORDER_ACCESS_COOKIE_OPTIONS,
    );
  }

  return response;
}

export const config = {
  matcher: [
    "/checkout/pay",
    "/checkout/return",
    "/checkout/success",
    "/register/verify",
    "/register/verify/",
  ],
};
