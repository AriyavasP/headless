"use client";

import { useState } from "react";
import { applyCoupon } from "@/app/cart/actions";
import { openDrawer } from "@/components/cart/cartDrawerStore";
import { setCartCount } from "@/components/cart/cartCountStore";
import { cartErrorMessage } from "@/components/cart/messages";
import { accountPageStrings } from "@/config/strings";
import type { AccountCoupon } from "@/lib/account/data";

function ClockIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

export default function CouponList({ coupons }: { coupons: AccountCoupon[] }) {
  return (
    <ul className="mt-5 grid grid-cols-1 gap-4 xl:grid-cols-2">
      {coupons.map((coupon) => (
        <CouponCard key={coupon.id} coupon={coupon} />
      ))}
    </ul>
  );
}

function CouponCard({ coupon }: { coupon: AccountCoupon }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleUse() {
    setPending(true);
    setError(null);
    try {
      const result = await applyCoupon(coupon.code);
      if (result.ok) {
        openDrawer(result.cart);
        setCartCount(result.cart.itemsCount);
      } else {
        setError(cartErrorMessage(result.code));
      }
    } catch {
      setError(cartErrorMessage("generic_error"));
    } finally {
      setPending(false);
    }
  }

  return (
    <li className="group/ticket relative transition-[transform,filter] duration-300 ease-out [filter:drop-shadow(0_2px_8px_rgba(15,41,66,0.12))] hover:-translate-y-[5px] hover:[filter:drop-shadow(0_8px_16px_rgba(15,41,66,0.18))] motion-reduce:transform-none motion-reduce:hover:translate-y-0">
      <div className="ticket-zigzag">
        <div className="ticket-notches relative flex min-h-[96px] overflow-hidden bg-white">
          <div className="flex w-[92px] shrink-0 flex-col items-center justify-center bg-ticket-red px-2 py-4 text-center text-white sm:w-[124px] sm:px-3">
            <span className="font-head text-[22px] leading-none font-semibold sm:text-[30px]">{coupon.value}</span>
            <span className="mt-2 text-[11px] leading-tight sm:text-[12px]">{coupon.minSpend}</span>
          </div>
          <span aria-hidden="true" className="absolute top-3 bottom-3 left-[91px] sm:left-[123px] border-l border-dashed border-white/70" />
          <div className="flex min-w-0 flex-1 flex-col justify-center gap-2.5 px-3 py-3 pr-5 sm:px-[22px] sm:py-[16px] sm:pr-[26px]">
            <p className="truncate font-head text-[16px] sm:text-[19px] font-medium text-navy transition-colors duration-300 group-hover/ticket:text-ticket-red">
              {coupon.title}
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[13px] text-dim">
                <ClockIcon />
                {coupon.expiry}
              </span>
              <button
                type="button"
                disabled={pending}
                onClick={handleUse}
                className="shrink-0 whitespace-nowrap rounded-pill border border-ticket-red px-4 h-[30px] font-head text-[13px] font-semibold text-ticket-red transition-colors duration-300 hover:bg-ticket-red hover:text-white focus-visible:bg-ticket-red focus-visible:text-white disabled:opacity-50 group-hover/ticket:bg-ticket-red group-hover/ticket:text-white"
              >
                {accountPageStrings.useCoupon}
              </button>
            </div>
            {error && (
              <p role="alert" className="text-sale">
                {error}
              </p>
            )}
          </div>
        </div>
      </div>
    </li>
  );
}
