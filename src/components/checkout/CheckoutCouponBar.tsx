"use client";

import { useState, type FormEvent } from "react";
import { removeCoupon, replaceCoupon } from "@/app/cart/actions";
import { cartErrorMessage } from "@/components/cart/messages";
import { cartStrings } from "@/config/strings";
import { formatMoney } from "@/lib/money";
import type { Cart } from "@/lib/woocommerce/cart-types";

type CheckoutCouponBarProps = {
  cart: Cart;
  onCart: (cart: Cart) => void;
  idPrefix: string;
};

export function CheckoutCouponBar({
  cart,
  onCart,
  idPrefix,
}: CheckoutCouponBarProps) {
  const [open, setOpen] = useState(cart.coupons.length > 0);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const nextCode = code.trim();
    if (!nextCode) {
      setError(cartStrings.couponEmpty);
      return;
    }

    setBusy(true);
    setError("");

    try {
      const result = await replaceCoupon(
        nextCode,
        cart.coupons.map((coupon) => coupon.code),
      );
      if (result.cart) {
        onCart(result.cart);
      }
      if (!result.ok) {
        setError(cartErrorMessage(result.code));
        return;
      }
      setCode("");
    } catch {
      setError(cartStrings.genericError);
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove(couponCode: string) {
    if (busy) return;

    setBusy(true);
    setError("");

    try {
      const result = await removeCoupon(couponCode);
      if (result.cart) {
        onCart(result.cart);
      }
      if (!result.ok) {
        setError(cartErrorMessage(result.code));
      }
    } catch {
      setError(cartStrings.genericError);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="text-[13px] text-navy">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 text-left text-[13px] font-semibold text-navy focus-visible:ring-2 focus-visible:ring-navy/40"
      >
        <span>เพิ่มโค้ดส่วนลด</span>
        <svg
          className={`h-4 w-4 shrink-0 text-navy transition-transform ${
            open ? "rotate-180" : ""
          }`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div className="mt-3">
          <form onSubmit={handleSubmit} className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <label htmlFor={`${idPrefix}-coupon`} className="sr-only">
                {cartStrings.couponLabel}
              </label>
              <input
                id={`${idPrefix}-coupon`}
                type="text"
                value={code}
                onChange={(event) => {
                  setCode(event.target.value);
                  if (error) setError("");
                }}
                placeholder={cartStrings.couponPlaceholder}
                maxLength={100}
                autoComplete="off"
                className="h-11 w-full rounded-[4px] border border-border bg-white px-4 text-[13px] text-navy placeholder:text-muted focus-visible:ring-2 focus-visible:ring-navy/40"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              aria-disabled={busy}
              className="inline-flex h-11 shrink-0 items-center justify-center rounded-[4px] bg-navy px-4 text-[13px] font-semibold text-white focus-visible:ring-2 focus-visible:ring-navy/40 focus-visible:ring-offset-2 disabled:opacity-60"
            >
              {busy ? cartStrings.applyingCoupon : cartStrings.applyCoupon}
            </button>
          </form>

          {cart.coupons.length > 0 && (
            <ul className="mt-3 space-y-2">
              {cart.coupons.map((coupon) => (
                <li
                  key={coupon.code}
                  className="flex items-center justify-between gap-3"
                >
                  <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                    <span className="font-semibold">{coupon.code}</span>
                    <span className="text-sale">-{formatMoney(coupon.discount)}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemove(coupon.code)}
                    disabled={busy}
                    aria-label={`${cartStrings.removeCoupon} ${coupon.code}`}
                    className="shrink-0 text-[13px] text-body underline hover:text-navy focus-visible:ring-2 focus-visible:ring-navy/40 disabled:opacity-60"
                  >
                    {cartStrings.remove}
                  </button>
                </li>
              ))}
            </ul>
          )}

          {error && (
            <div className="mt-2">
              <p role="alert" className="text-[12px] text-sale">
                {error}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
