'use client';

import { useEffect, useRef, useState } from 'react';
import { AddToCartButton } from '@/components/cart/AddToCartButton';
import { addToCartLabel, strings } from '@/config/strings';

type StickyBuyBarProps = {
  productId: number;
  inStock: boolean;
  name: string;
  price: string;
  targetId: string;
};

export function StickyBuyBar({ productId, inStock, name, price, targetId }: StickyBuyBarProps) {
  const [visible, setVisible] = useState(false);
  const observerRef = useRef<IntersectionObserver | null>(null);

  useEffect(() => {
    const target = document.getElementById(targetId);
    if (!target) {
      setVisible(false);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setVisible(!entry.isIntersecting);
        }
      },
      { threshold: 0 },
    );

    observer.observe(target);
    observerRef.current = observer;

    return () => {
      observer.disconnect();
      observerRef.current = null;
    };
  }, [targetId]);

  if (!visible) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-white px-4 py-2 flex items-center gap-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:hidden">
      <div className="min-w-0 flex-1">
        <div className="font-semibold text-navy text-sm">{price}</div>
        <div className="text-xs text-muted truncate">{name}</div>
      </div>
      {inStock ? (
        <AddToCartButton
          productId={productId}
          aria-label={addToCartLabel(name)}
          className="inline-flex h-11 shrink-0 items-center justify-center whitespace-nowrap rounded-pill bg-navy px-6 font-head text-sm font-semibold text-white"
        >
          {strings.addToCart}
        </AddToCartButton>
      ) : (
        <span className="inline-flex h-11 shrink-0 items-center justify-center whitespace-nowrap rounded-pill border border-border bg-white px-6 font-head text-sm font-semibold text-muted">
          {strings.outOfStock}
        </span>
      )}
    </div>
  );
}
