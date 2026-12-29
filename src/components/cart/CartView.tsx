"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { getCoupons } from "@/components/cart/couponCache";
import { lineFlags } from "@/components/cart/promo";
import { RedeemLossDialog } from "@/components/cart/RedeemLossDialog";
import { warmRedeemConfig } from "@/components/cart/redeemConfig";
import { setCartCount } from "@/components/cart/cartCountStore";
import { useCartEditor, type Notice } from "@/components/cart/useCartEditor";
import { EmptyState } from "@/components/catalogue/EmptyState";
import { cartStrings, strings } from "@/config/strings";
import { decodeHtmlEntities } from "@/lib/htmlEntities";
import { formatMoney } from "@/lib/money";
import type { Cart } from "@/lib/woocommerce/cart-types";

const PLACEHOLDER = "/mock/placeholder.svg";
const MAX_QUANTITY = 9999;
const ITEMS_LABEL = "สินค้า";
const TOTAL_LABEL = "รวม";
const SAVE_LABEL = "ประหยัด";
const QUANTITY_LABEL = "จำนวน";
const SUMMARY_HEADING = "ยอดรวม";
const ADD_COUPON_LABEL = "เพิ่มคูปอง";
const FREE_SHIPPING_LABEL = "จัดส่งฟรี";
const FREE_LABEL = "ฟรี";
const ESTIMATED_TOTAL_LABEL = "ยอดรวมโดยประมาณ";

function Spinner() {
  return (
    <span
      aria-hidden="true"
      className="inline-block h-4 w-4 shrink-0 rounded-full border-2 border-border border-t-navy animate-spin motion-reduce:animate-none"
    />
  );
}

export function CartView({ cart: initialCart, error = false }: { cart: Cart | null; error?: boolean }) {
  const [cart, setCart] = useState<Cart | null>(initialCart);
  const cartRef = useRef<Cart | null>(initialCart);
  const [couponCode, setCouponCode] = useState("");
  const [couponOpen, setCouponOpen] = useState(Boolean(initialCart && initialCart.coupons.length > 0));
  const [notice, setNotice] = useState<Notice | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const couponInputRef = useRef<HTMLInputElement>(null);

  const editor = useCartEditor({
    getCart: () => cartRef.current,
    setCart: (next) => {
      cartRef.current = next;
      setCart(next);
    },
    notify: setNotice,
    onCount: setCartCount,
  });

  // A new cart from the server (an action re-renders the route) replaces the one on screen, unless edits are
  // still on their way: their own answers will bring the final cart.
  const [serverCart, setServerCart] = useState(initialCart);
  if (serverCart !== initialCart) {
    setServerCart(initialCart);
    if (!editor.busy()) {
      cartRef.current = initialCart;
      setCart(initialCart);
    }
  }

  // the coupons are cached for the whole session, so applying one of them can show its discount at once
  useEffect(() => {
    void getCoupons().catch(() => undefined);
    void warmRedeemConfig().catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!notice || notice.kind !== "status") return;

    const timer = window.setTimeout(() => setNotice(null), 4000);

    return () => window.clearTimeout(timer);
  }, [notice]);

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

  const isApplyingCoupon = editor.couponBusy !== null;

  return (
    <div className="container-home pb-[90px] lg:pb-0">
      <RedeemLossDialog open={editor.redeemLoss.open} onConfirm={editor.redeemLoss.confirm} onCancel={editor.redeemLoss.cancel} />
      <h1
        ref={headingRef}
        tabIndex={-1}
        className="pt-[60px] pb-[55px] text-center font-head text-[28px] font-semibold text-navy lg:pt-[70px]"
      >
        {cartStrings.title}
      </h1>

      {notice && (
        <div
          role={notice.kind === "alert" ? "alert" : "status"}
          className="mt-4 flex items-start justify-between gap-3 rounded-pill border border-border bg-page px-4 py-2 text-sm text-body"
        >
          <p>{notice.message}</p>

          {notice.kind === "alert" && (
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label={cartStrings.dismissNotice}
              className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-pill text-base font-semibold text-muted"
            >
              ×
            </button>
          )}
        </div>
      )}

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-[98px] lg:items-start">
        <section aria-label={cartStrings.itemsHeading}>
          <h2 className="sr-only">{cartStrings.itemsHeading}</h2>

          <div className="flex items-center justify-between border-b border-border pb-[15px] font-head text-md font-semibold text-navy">
            <span>{ITEMS_LABEL}</span>
            <span>{TOTAL_LABEL}</span>
          </div>

          <ul>
            {cart.items.map((item) => {
              const name = decodeHtmlEntities(item.name);
              const regularPrice = item.regularPrice ?? item.price;
              const lineTotal = item.lineTotal;
              const { isGift, locked } = lineFlags(item);
              const canDecrease = item.quantity > 1;
              const canIncrease = item.quantity < MAX_QUANTITY;
              const regularTotal = regularPrice.amount * item.quantity;
              const saving = regularTotal - lineTotal.amount;
              const hasSaving = saving > 0;

              return (
                <li
                  key={item.key}
                  className="grid grid-cols-[70px_minmax(0,1fr)_auto] gap-5 border-b border-dashed border-border pt-[30px] pb-[30px] last:border-solid"
                >
                  <Link href={`/product/${item.slug}/`} className="block h-[70px] w-[70px]">
                    <img
                      src={item.image?.src ?? PLACEHOLDER}
                      alt={item.image?.alt && item.image.alt !== name ? item.image.alt : ""}
                      width={70}
                      height={70}
                      loading="lazy"
                      className="h-[70px] w-[70px] object-contain"
                    />
                  </Link>

                  <div className="min-w-0">
                    <Link
                      href={`/product/${item.slug}/`}
                      className="text-sm font-semibold leading-[1.4] text-navy [overflow-wrap:anywhere]"
                    >
                      {name}
                    </Link>

                    <p className="mt-1 text-sm">
                      {regularPrice.amount > item.price.amount ? (
                        <>
                          <span className="text-muted line-through">{formatMoney(regularPrice)}</span>{" "}
                          <span className="font-semibold text-sale">{formatMoney(item.price)}</span>
                        </>
                      ) : (
                        <span className="text-navy">{formatMoney(item.price)}</span>
                      )}
                    </p>

                    {isGift ? (
                      <p className="mt-3 text-sm text-body">
                        {QUANTITY_LABEL}: {item.quantity}
                      </p>
                    ) : (
                      <>
                        {locked ? (
                          <p className="mt-3 text-sm text-body">
                            {QUANTITY_LABEL}: {item.quantity}
                          </p>
                        ) : (
                          <div className="mt-3 flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => editor.setQuantity(item.key, item.quantity - 1)}
                              aria-disabled={!canDecrease}
                              aria-label={`${cartStrings.decreaseQuantity} ${name}`}
                              className={`inline-flex h-8 w-8 items-center justify-center rounded-pill border border-border bg-white text-base font-semibold ${
                                canDecrease ? "text-ink" : "text-muted"
                              }`}
                            >
                              −
                            </button>

                            <span aria-live="polite" className="min-w-8 text-center text-base font-semibold text-ink">
                              {item.quantity}
                            </span>

                            <button
                              type="button"
                              onClick={() => editor.setQuantity(item.key, item.quantity + 1)}
                              aria-disabled={!canIncrease}
                              aria-label={`${cartStrings.increaseQuantity} ${name}`}
                              className={`inline-flex h-8 w-8 items-center justify-center rounded-pill border border-border bg-white text-base font-semibold ${
                                canIncrease ? "text-ink" : "text-muted"
                              }`}
                            >
                              +
                            </button>
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            if (editor.remove(item.key)) headingRef.current?.focus();
                          }}
                          aria-label={`${cartStrings.removeItem} ${name}`}
                          className="mt-3 inline-flex items-center justify-center border-b border-navy pb-1 text-navy"
                        >
                          <svg
                            aria-hidden="true"
                            width="18"
                            height="18"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.75"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M3 6h18" />
                            <path d="M8 6V4h8v2" />
                            <path d="M19 6l-1 14H6L5 6" />
                            <path d="M10 11v6" />
                            <path d="M14 11v6" />
                          </svg>
                        </button>
                      </>
                    )}
                  </div>

                  <div className="text-right">
                    <p className="text-base font-semibold text-navy">{formatMoney(lineTotal)}</p>
                    {hasSaving && (
                      <span className="mt-2 inline-block rounded-[2px] bg-sale/10 px-[6px] py-0 text-[12px] text-sale">
                        {SAVE_LABEL} <span className="font-semibold">{formatMoney({ ...lineTotal, amount: saving })}</span>
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <aside className="bg-light-grey p-[30px]">
          <h2 className="border-b border-border pb-[15px] font-head text-[20px] font-normal text-navy">
            {SUMMARY_HEADING}
          </h2>

          <div className="border-b border-border py-[15px]">
            <button
              type="button"
              onClick={() => setCouponOpen((open) => !open)}
              aria-expanded={couponOpen}
              className="flex w-full items-center justify-between text-sm font-semibold text-navy"
            >
              <span>{ADD_COUPON_LABEL}</span>
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                className={`h-4 w-4 transition-transform ${couponOpen ? "rotate-180" : ""}`}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
              >
                <path d="M5 7.5l5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>

          {couponOpen && (
            <div className="border-b border-border py-[15px]">
              <form
                onSubmit={(event) => {
                  event.preventDefault();

                  const code = couponCode.trim();
                  if (!code) {
                    setNotice({ kind: "alert", message: cartStrings.couponEmpty });
                    return;
                  }

                  void editor.applyCoupon(code).then((ok) => {
                    if (!ok) return;
                    setCouponCode("");
                    couponInputRef.current?.focus();
                  });
                }}
                className="flex flex-col gap-2"
              >
                <label htmlFor="cart-coupon" className="sr-only">
                  {cartStrings.couponLabel}
                </label>
                <input
                  ref={couponInputRef}
                  id="cart-coupon"
                  value={couponCode}
                  onChange={(event) => setCouponCode(event.target.value)}
                  placeholder={cartStrings.couponPlaceholder}
                  maxLength={100}
                  autoComplete="off"
                  className="min-h-11 w-full rounded-pill border border-border bg-white px-4 text-sm text-ink placeholder:text-muted"
                />
                <button
                  type="submit"
                  aria-disabled={isApplyingCoupon}
                  className={`inline-flex min-h-11 w-full items-center justify-center rounded-pill bg-navy px-4 text-sm font-semibold text-white ${
                    isApplyingCoupon ? "gap-2" : ""
                  }`}
                >
                  {isApplyingCoupon ? cartStrings.applyingCoupon : cartStrings.applyCoupon}
                  {isApplyingCoupon && <Spinner />}
                </button>
              </form>

              {cart.coupons.length > 0 && (
                <div className="mt-3">
                  <h3 className="text-sm font-semibold text-navy">{cartStrings.appliedCoupons}</h3>
                  <ul className="mt-2 space-y-2">
                    {cart.coupons.map((coupon) => {
                      return (
                        <li key={coupon.code} className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-ink">{coupon.code}</p>
                            <p className="text-sm text-body">-{formatMoney(coupon.discount)}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => editor.removeCoupon(coupon.code)}
                            aria-label={`${cartStrings.removeCoupon} ${coupon.code}`}
                            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-pill text-sm font-semibold text-muted"
                          >
                            {cartStrings.remove}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-between border-b border-border py-[15px] text-sm font-semibold text-navy">
            <span>{FREE_SHIPPING_LABEL}</span>
            <span>{FREE_LABEL}</span>
          </div>

          {cart.totals.discount.amount > 0 && (
            <div className="flex justify-between gap-3 py-[15px] text-sm text-body">
              <span>{cartStrings.discount}</span>
              <span>-{formatMoney(cart.totals.discount)}</span>
            </div>
          )}

          <div className="flex justify-between gap-3 border-b border-border py-5 text-[20px] font-normal text-navy">
            <span>{ESTIMATED_TOTAL_LABEL}</span>
            <span>{formatMoney(cart.totals.total)}</span>
          </div>

          <Link
            href="/checkout/"
            className="mt-4 inline-flex h-[50px] w-full items-center justify-center rounded-pill bg-navy px-6 text-base font-semibold text-white"
          >
            {cartStrings.checkout}
          </Link>
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-white px-4 py-3 lg:hidden">
        <Link
          href="/checkout/"
          className="inline-flex h-[50px] w-full items-center justify-center rounded-pill bg-navy px-6 text-base font-semibold text-white"
        >
          {cartStrings.checkout}
        </Link>
      </div>
    </div>
  );
}
