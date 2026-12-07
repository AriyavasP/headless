"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { applyCoupon, removeCartItem, removeCoupon, updateCartItem } from "@/app/cart/actions";
import { cartErrorMessage } from "@/components/cart/messages";
import { EmptyState } from "@/components/catalogue/EmptyState";
import { cartStrings, strings } from "@/config/strings";
import { formatMoney } from "@/lib/money";
import type { Cart } from "@/lib/woocommerce/cart-types";

const PLACEHOLDER = "/mock/placeholder.svg";
const MAX_QUANTITY = 9999;
const CHECKOUT_NOTE_ID = "checkout-unavailable";

type Notice = { kind: "status" | "alert"; message: string };
type CartActionResult = { ok: true; cart: Cart } | { ok: false; code: string; cart?: Cart };

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…", ndash: "–", mdash: "—", times: "×",
};

function decodeHtmlEntities(input: string): string {
  return input.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]*);/g, (match, entity: string) => {
    if (entity.startsWith("#")) {
      const isHex = entity[1]?.toLowerCase() === "x";
      const digits = entity.slice(isHex ? 2 : 1);
      if (digits.length === 0) return match;

      const code = Number.parseInt(digits, isHex ? 16 : 10);
      if (!Number.isSafeInteger(code) || code <= 0 || code > 0x10ffff) return match;
      if (code >= 0xd800 && code <= 0xdfff) return match;

      try {
        return String.fromCodePoint(code);
      } catch {
        return match;
      }
    }

    return NAMED_ENTITIES[entity.toLowerCase()] ?? match;
  });
}

export function CartView({ cart: initialCart, error = false }: { cart: Cart | null; error?: boolean }) {
  const [cart, setCart] = useState<Cart | null>(initialCart);
  // A new cart from the server (the action re-renders the route) replaces the one on screen.
  const [serverCart, setServerCart] = useState(initialCart);
  if (serverCart !== initialCart) {
    setServerCart(initialCart);
    setCart(initialCart);
  }
  const [couponCode, setCouponCode] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [isPending, startTransition] = useTransition();
  const inFlight = useRef(false);

  function runAction(task: () => Promise<CartActionResult>, successMessage?: string, onSuccess?: (cart: Cart) => void) {
    if (inFlight.current) return;

    inFlight.current = true;
    setNotice(null);

    startTransition(async () => {
      try {
        const result = await task();

        if (result.ok) {
          setCart(result.cart);
          if (successMessage) setNotice({ kind: "status", message: successMessage });
          onSuccess?.(result.cart);
        } else if (result.code === "woocommerce_rest_cart_invalid_key" && result.cart) {
          setCart(result.cart);
          setNotice({ kind: "alert", message: cartStrings.cartChanged });
        } else {
          setNotice({ kind: "alert", message: cartErrorMessage(result.code) });
        }
      } catch {
        setNotice({ kind: "alert", message: cartStrings.networkError });
      } finally {
        inFlight.current = false;
      }
    });
  }

  if (error) {
    return (
      <EmptyState
        title={cartStrings.errorTitle}
        message={cartStrings.errorMessage}
        linkLabel={strings.retry}
        href="/cart/"
      />
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <EmptyState
        title={cartStrings.emptyTitle}
        message={cartStrings.emptyMessage}
        linkLabel={cartStrings.emptyCta}
        href="/products/"
      />
    );
  }

  return (
    <div className="container-page py-8 lg:py-10">
      <h1 className="text-title font-semibold text-navy">{cartStrings.title}</h1>

      {notice && (
        <p
          role={notice.kind === "alert" ? "alert" : "status"}
          className="mt-4 rounded-media border border-border bg-sky-soft px-3 py-2 text-sm text-body"
        >
          {notice.message}
        </p>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px] lg:items-start">
        <section aria-label={cartStrings.itemsHeading} className="rounded-media border border-border bg-white p-4 lg:p-6">
          <h2 className="sr-only">{cartStrings.itemsHeading}</h2>

          <ul className="divide-y divide-border">
            {cart.items.map((item) => {
              const name = decodeHtmlEntities(item.name);
              const canDecrease = !isPending && item.quantity > 1;
              const canIncrease = !isPending && item.quantity < MAX_QUANTITY;

              return (
                <li key={item.key} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex gap-3">
                    <Link href={`/product/${item.slug}/`} className="shrink-0">
                      <img
                        src={item.image?.src ?? PLACEHOLDER}
                        alt={item.image?.alt && item.image.alt !== name ? item.image.alt : ""}
                        width={80}
                        height={80}
                        loading="lazy"
                        className="h-20 w-20 rounded-media bg-white object-cover lg:h-24 lg:w-24"
                      />
                    </Link>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <Link
                            href={`/product/${item.slug}/`}
                            className="line-clamp-2 text-base font-semibold text-navy [overflow-wrap:anywhere]"
                          >
                            {name}
                          </Link>
                          <p className="mt-1 text-sm text-muted">
                            {cartStrings.unitPrice}: <span className="text-body">{formatMoney(item.price)}</span>
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => runAction(() => removeCartItem(item.key), cartStrings.itemRemoved)}
                          aria-disabled={isPending}
                          aria-label={`${cartStrings.removeItem} ${name}`}
                          className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-pill px-2 text-sm font-semibold text-muted lg:min-h-6 lg:min-w-6"
                        >
                          {cartStrings.remove}
                        </button>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              if (item.quantity <= 1) return;
                              runAction(() => updateCartItem(item.key, item.quantity - 1), cartStrings.quantityUpdated);
                            }}
                            aria-disabled={!canDecrease}
                            aria-label={`${cartStrings.decreaseQuantity} ${name}`}
                            className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-pill border border-border bg-white text-base font-semibold lg:min-h-6 lg:min-w-6 ${
                              canDecrease ? "text-ink" : "text-dim"
                            }`}
                          >
                            −
                          </button>

                          <span aria-live="polite" className="min-w-8 text-center text-base font-semibold text-ink">
                            {item.quantity}
                          </span>

                          <button
                            type="button"
                            onClick={() => {
                              if (item.quantity >= MAX_QUANTITY) return;
                              runAction(() => updateCartItem(item.key, item.quantity + 1), cartStrings.quantityUpdated);
                            }}
                            aria-disabled={!canIncrease}
                            aria-label={`${cartStrings.increaseQuantity} ${name}`}
                            className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-pill border border-border bg-white text-base font-semibold lg:min-h-6 lg:min-w-6 ${
                              canIncrease ? "text-ink" : "text-dim"
                            }`}
                          >
                            +
                          </button>
                        </div>

                        <p className="text-base font-semibold text-navy">{formatMoney(item.lineTotal)}</p>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <aside className="space-y-6">
          <section className="rounded-media border border-border bg-white p-4 lg:p-6">
            <h2 className="text-md font-semibold text-navy">{cartStrings.couponHeading}</h2>

            <form
              onSubmit={(event) => {
                event.preventDefault();

                const code = couponCode.trim();
                if (!code) {
                  setNotice({ kind: "alert", message: cartStrings.couponEmpty });
                  return;
                }

                runAction(() => applyCoupon(code), cartStrings.couponApplied, () => setCouponCode(""));
              }}
              className="mt-3 flex flex-col gap-2 sm:flex-row"
            >
              <label htmlFor="cart-coupon" className="sr-only">
                {cartStrings.couponLabel}
              </label>
              <input
                id="cart-coupon"
                value={couponCode}
                onChange={(event) => setCouponCode(event.target.value)}
                placeholder={cartStrings.couponPlaceholder}
                maxLength={100}
                autoComplete="off"
                className="min-h-11 w-full rounded-pill border border-border bg-page px-4 text-base text-ink placeholder:text-muted sm:flex-1"
              />
              <button
                type="submit"
                aria-disabled={isPending}
                className="inline-flex min-h-11 w-full items-center justify-center rounded-pill bg-navy px-4 text-base font-semibold text-white sm:w-auto"
              >
                {cartStrings.applyCoupon}
              </button>
            </form>

            {cart.coupons.length > 0 && (
              <div className="mt-4">
                <h3 className="text-sm font-semibold text-navy">{cartStrings.appliedCoupons}</h3>
                <ul className="mt-2 space-y-2">
                  {cart.coupons.map((coupon) => (
                    <li
                      key={coupon.code}
                      className="flex items-center justify-between gap-3 rounded-media border border-border bg-page px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">{coupon.code}</p>
                        <p className="text-sm text-body">-{formatMoney(coupon.discount)}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => runAction(() => removeCoupon(coupon.code), cartStrings.couponRemoved)}
                        aria-disabled={isPending}
                        aria-label={`${cartStrings.removeCoupon} ${coupon.code}`}
                        className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-pill px-2 text-sm font-semibold text-muted lg:min-h-6 lg:min-w-6"
                      >
                        {cartStrings.remove}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <section className="rounded-media border border-border bg-white p-4 lg:p-6">
            <h2 className="text-md font-semibold text-navy">{cartStrings.totalsHeading}</h2>

            <dl className="mt-3 space-y-2 text-base">
              <div className="flex justify-between gap-3">
                <dt className="text-muted">{cartStrings.subtotal}</dt>
                <dd className="text-body">{formatMoney(cart.totals.items)}</dd>
              </div>

              {cart.totals.discount.amount > 0 && (
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">{cartStrings.discount}</dt>
                  <dd className="text-body">-{formatMoney(cart.totals.discount)}</dd>
                </div>
              )}

              <div className="flex justify-between gap-3 border-t border-border pt-2 text-md font-semibold text-navy">
                <dt>{cartStrings.total}</dt>
                <dd>{formatMoney(cart.totals.total)}</dd>
              </div>
            </dl>

            <button
              type="button"
              aria-disabled="true"
              aria-describedby={CHECKOUT_NOTE_ID}
              className="mt-4 inline-flex min-h-[50px] w-full cursor-default items-center justify-center rounded-pill bg-navy px-6 text-base font-semibold text-white"
            >
              {cartStrings.checkout}
            </button>
            <p id={CHECKOUT_NOTE_ID} className="mt-3 text-sm text-muted">
              {strings.purchaseUnavailable}
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
