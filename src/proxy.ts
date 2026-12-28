import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  ORDER_ACCESS_COOKIE_OPTIONS,
  orderAccessCookieName,
  parseOrderParam,
} from "@/lib/checkout/order-access";
import { isOrderKey } from "@/lib/checkout/order-key";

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

  if (
    !CHECKOUT_PAYMENT_PATHS.has(normalizePathname(pathname)) ||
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
  matcher: ["/checkout/pay", "/checkout/return", "/checkout/success"],
};
