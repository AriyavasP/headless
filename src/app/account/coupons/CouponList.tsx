"use client";

import { useState } from "react";
import { applyCoupon } from "@/app/cart/actions";
import { openDrawer } from "@/components/cart/cartDrawerStore";
import { setCartCount } from "@/components/cart/cartCountStore";
import { cartErrorMessage } from "@/components/cart/messages";
import { accountPageStrings } from "@/config/strings";
import type { AccountCoupon } from "@/lib/account/data";

export default function CouponList({ coupons }: { coupons: AccountCoupon[] }) {
  return (
    <ul className="mt-5 grid gap-5 xl:grid-cols-2">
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
    <li className="flex overflow-hidden rounded-[8px] border border-border shadow-sm">
      <div className="flex w-[150px] shrink-0 flex-col items-center justify-center bg-total-red px-3 py-4 text-white">
        <span className="font-head text-[36px] leading-none font-semibold">{coupon.value}</span>
        <span className="mt-2 text-[13px]">{coupon.minSpend}</span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-3 border-l border-dashed border-border px-5 py-4">
        <p className="truncate font-head text-[20px] text-navy">{coupon.title}</p>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[14px] text-dim">{coupon.expiry}</span>
          <button
            type="button"
            disabled={pending}
            onClick={handleUse}
            className="rounded-pill border border-total-red px-4 py-1 text-[14px] font-semibold text-total-red disabled:opacity-50"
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
