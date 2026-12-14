'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { applyCoupon } from '@/app/cart/actions';
import { openDrawer } from '@/components/cart/cartDrawerStore';
import { setCartCount } from '@/components/cart/cartCountStore';
import { cartErrorMessage } from '@/components/cart/messages';
import {
  collectCouponSynced,
  isCouponsAccountLinked,
  readCollectedCoupons,
} from '@/lib/collectedCoupons';

type Props = {
  code: string;
  label: string;
  useLabel: string;
  className: string;
  useClassName?: string;
  redirectTo: string;
  ariaLabel: string;
};

function Spinner() {
  return (
    <svg
      className="animate-spin motion-reduce:animate-none"
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
      />
    </svg>
  );
}

export default function CollectButton({
  code,
  label,
  useLabel,
  className,
  useClassName,
  redirectTo,
  ariaLabel,
}: Props) {
  const router = useRouter();
  const [isCollected, setIsCollected] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const codes = readCollectedCoupons();
    setIsCollected(codes.some((collected) => collected.toLowerCase() === code.toLowerCase()));
  }, [code]);

  const handleCollect = async () => {
    setPending(true);
    setError(null);

    if (!isCouponsAccountLinked()) {
      setPending(false);
      router.push('/login/?redirect=' + encodeURIComponent(redirectTo));
      return;
    }

    const success = await collectCouponSynced(code);
    if (success) {
      setIsCollected(true);
    } else {
      setError('เก็บคูปองไม่สำเร็จ ลองอีกครั้ง');
    }
    setPending(false);
  };

  const handleUse = async () => {
    setPending(true);
    setError(null);
    try {
      const result = await applyCoupon(code);
      if (result.ok) {
        openDrawer(result.cart);
        setCartCount(result.cart.itemsCount);
      } else {
        setError(cartErrorMessage(result.code));
      }
    } catch {
      setError(cartErrorMessage('generic_error'));
    } finally {
      setPending(false);
    }
  };

  const handleClick = () => {
    if (pending) return;
    if (isCollected) {
      void handleUse();
    } else {
      void handleCollect();
    }
  };

  const buttonClassName = `${className}${isCollected && useClassName ? ` ${useClassName}` : ''} min-w-[2.75rem] justify-center whitespace-nowrap`;

  return (
    <div className="inline-flex shrink-0 flex-col items-start">
      <button
        type="button"
        aria-label={ariaLabel}
        aria-busy={pending}
        aria-disabled={pending}
        disabled={pending}
        onClick={handleClick}
        className={buttonClassName}
      >
        <span className="flex items-center justify-center gap-1 whitespace-nowrap">
          {pending && <Spinner />}
          {isCollected ? useLabel : label}
        </span>
      </button>
      {error && (
        <p role="alert" className="text-sale text-[11px]">
          {error}
        </p>
      )}
    </div>
  );
}
