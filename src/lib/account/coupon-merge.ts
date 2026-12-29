import { stillValid, toCouponCard } from "@/lib/woocommerce/coupons";
import type { OfferedCoupon } from "@/lib/woocommerce/types";

export type MergedCoupon = {
  id: string;
  code: string;
  value: string;
  minSpend: string;
  title: string;
  expiry: string;
};

function toAccountCoupon(coupon: OfferedCoupon): MergedCoupon {
  const card = toCouponCard(coupon, "");
  return {
    id: String(coupon.id),
    code: coupon.code,
    value: card.value,
    minSpend: card.minSpend,
    title: card.title,
    expiry: card.expiry,
  };
}

export function mergeCoupons(
  personal: OfferedCoupon[],
  collected: OfferedCoupon[],
  now: Date = new Date(),
): MergedCoupon[] {
  const seen = new Set<string>();
  const merged: MergedCoupon[] = [];
  for (const coupon of [...stillValid(personal, now), ...stillValid(collected, now)]) {
    const key = coupon.code.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(toAccountCoupon(coupon));
  }
  return merged;
}
