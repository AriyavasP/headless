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
    <ul className="mt-5 grid max-w-[720px] grid-cols-1 gap-4">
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
    <li className="group/ticket relative flex min-h-[72px] overflow-hidden rounded-[8px] shadow-[0_2px_12px_rgba(15,41,66,0.08)] transition-[transform,box-shadow] duration-300 ease-out hover:-translate-y-[5px] hover:shadow-[0_8px_22px_rgba(15,41,66,0.14)] motion-reduce:transform-none motion-reduce:hover:translate-y-0">
      <div className="flex w-[116px] shrink-0 flex-col items-center justify-center bg-total-red px-3 py-2 text-white">
        <span className="font-head text-[26px] leading-none font-semibold">{coupon.value}</span>
        <span className="mt-1.5 text-[12px]">{coupon.minSpend}</span>
      </div>

      <span aria-hidden="true" className="absolute left-[108px] -top-2 size-4 rounded-full bg-white" />
      <span aria-hidden="true" className="absolute left-[108px] -bottom-2 size-4 rounded-full bg-white" />
      <span
        aria-hidden="true"
        className="absolute top-0 right-0 bottom-0 w-[6px] bg-[radial-gradient(circle_at_100%_50%,white_3px,transparent_3.5px)] bg-[length:6px_10px] bg-repeat-y"
      />

      <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5 px-[20px] py-[8px]">
        <p className="truncate font-head text-[19px] font-medium text-navy transition-colors duration-300 group-hover/ticket:text-total-red">
          {coupon.title}
        </p>
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[13px] text-dim">
            <ClockIcon />
            {coupon.expiry}
          </span>
          <button
            type="button"
            disabled={pending}
            onClick={handleUse}
            className="rounded-pill border border-total-red px-4 h-[28px] font-head text-[13px] font-semibold text-total-red transition-colors duration-300 hover:bg-total-red hover:text-white focus-visible:bg-total-red focus-visible:text-white disabled:opacity-50 group-hover/ticket:bg-total-red group-hover/ticket:text-white"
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
    </li>
  );
}
