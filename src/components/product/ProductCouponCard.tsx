'use client';

import { useEffect, useState } from 'react';
import { getCoupons } from '@/components/cart/couponCache';
import type { DrawerCoupon } from '@/app/cart/actions';

const STORAGE_KEY = 'rea.collectedCoupons';
const SECTION_LABEL = 'คูปอง';
const DISCOUNT_PREFIX = 'ลด';
const COLLECT_LABEL = 'เก็บคูปอง';
const COLLECTED_LABEL = 'เก็บแล้ว';

function readCollectedCoupons(): string[] {
  if (typeof window === 'undefined') {
    return [];
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }

    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((value): value is string => typeof value === 'string')
      : [];
  } catch {
    return [];
  }
}

export default function ProductCouponCard({
  initialCoupons,
}: {
  initialCoupons?: DrawerCoupon[];
}) {
  const hasInitialCoupons = (initialCoupons?.length ?? 0) > 0;
  const [coupons, setCoupons] = useState<DrawerCoupon[]>(initialCoupons ?? []);
  const [isLoaded, setIsLoaded] = useState(hasInitialCoupons);
  const [collectedCodes, setCollectedCodes] = useState<string[]>([]);

  useEffect(() => {
    if (hasInitialCoupons) {
      return;
    }

    let isCancelled = false;

    getCoupons()
      .then((list) => {
        if (!isCancelled) {
          setCoupons(list);
          setIsLoaded(true);
        }
      })
      .catch(() => {
        if (!isCancelled) {
          setIsLoaded(true);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [hasInitialCoupons]);

  useEffect(() => {
    setCollectedCodes(readCollectedCoupons());
  }, []);

  const coupon = coupons[0];

  if (!isLoaded || !coupon) {
    return null;
  }

  const isCollected = collectedCodes.includes(coupon.code);

  const handleCollect = () => {
    if (isCollected) {
      return;
    }

    const nextCodes = Array.from(new Set([...readCollectedCoupons(), coupon.code]));
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextCodes));
    setCollectedCodes(nextCodes);
  };

  return (
    <section aria-label={SECTION_LABEL}>
      <div className="mt-[20px] flex w-full max-w-[310px] items-center justify-between gap-[12px] rounded-[8px] border border-slate-line bg-white px-[14px] py-[12px]">
        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-[6px]">
            <span className="shrink-0 rounded-[4px] bg-slate-bg px-[7px] py-[2px] text-sm font-bold text-navy">
              {DISCOUNT_PREFIX} {coupon.value}
            </span>
            <span className="min-w-0 truncate text-base font-semibold text-navy">
              {coupon.name}
            </span>
          </div>
          <p className="text-[12px] text-slate">{coupon.expiry}</p>
        </div>
        <button
          type="button"
          aria-label={`${COLLECT_LABEL} ${coupon.name}`}
          aria-disabled={isCollected}
          onClick={handleCollect}
          className={`h-[31px] shrink-0 rounded-[6px] border border-navy px-[14px] py-[6px] text-[12px] font-semibold ${
            isCollected ? 'bg-white text-navy' : 'bg-navy text-white'
          }`}
        >
          {isCollected ? COLLECTED_LABEL : COLLECT_LABEL}
        </button>
      </div>
    </section>
  );
}
