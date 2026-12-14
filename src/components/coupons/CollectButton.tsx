'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { collectCoupon, isCouponsAccountLinked, readCollectedCoupons, subscribeCollectedCoupons } from '@/lib/collectedCoupons';

type Props = {
  code: string;
  label: string;
  collectedLabel: string;
  className: string;
  collectedClassName?: string;
  redirectTo: string;
  ariaLabel: string;
};

export default function CollectButton({
  code,
  label,
  collectedLabel,
  className,
  collectedClassName,
  redirectTo,
  ariaLabel,
}: Props) {
  const router = useRouter();
  const [collectedCodes, setCollectedCodes] = useState<string[]>([]);

  useEffect(() => {
    setCollectedCodes(readCollectedCoupons());
    return subscribeCollectedCoupons(() => {
      setCollectedCodes(readCollectedCoupons());
    });
  }, []);

  const isCollected = collectedCodes.some(
    (collected) => collected.toLowerCase() === code.toLowerCase(),
  );

  const handleCollect = () => {
    if (isCollected) return;
    if (!isCouponsAccountLinked()) {
      router.push("/login/?redirect=" + encodeURIComponent(redirectTo));
      return;
    }
    collectCoupon(code);
  };

  const buttonClassName = `${className}${isCollected && collectedClassName ? ` ${collectedClassName}` : ''}`;

  return (
    <button
      type="button"
      aria-label={ariaLabel}
      aria-disabled={isCollected}
      onClick={handleCollect}
      className={buttonClassName}
    >
      {isCollected ? collectedLabel : label}
    </button>
  );
}
