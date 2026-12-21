'use client';

import { useEffect, useRef, useState } from 'react';
import { CartIcon, ChatIcon } from '@/components/icons';
import { addToCartLabel, strings } from '@/config/strings';
import { socialLinks } from '@/config/footer';
import { useProductPurchase } from './useProductPurchase';

type StickyBuyBarProps = {
  productId: number;
  inStock: boolean;
  name: string;
  price: string;
  targetId: string;
};

export function StickyBuyBar({ productId, inStock, name, targetId }: StickyBuyBarProps) {
  const [visible, setVisible] = useState(false);
  const observerRef = useRef<IntersectionObserver | null>(null);

  const { handleAdd, handleBuyNow, isPending, isBuying, feedback } = useProductPurchase({
    productId,
    inStock,
  });

  const lineHref = socialLinks.find((s) => s.label === 'LINE')?.href ?? '#';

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
          setVisible(!entry.isIntersecting && entry.boundingClientRect.top < 0);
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

  // Always rendered so it can slide up from the bottom edge and back down; `invisible` (applied once the slide ends)
  // keeps it out of the tab order. Tailwind v4 moves with the `translate` property, so that is what must transition.
  return (
    <div
      aria-hidden={!visible}
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-border bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-[translate,visibility] duration-400 ease-out motion-reduce:transition-none lg:hidden ${
        visible ? 'translate-y-0 visible' : 'translate-y-full invisible'
      }`}
    >
      {feedback && feedback.kind === 'alert' && (
        <p role="alert" className="px-4 pt-2 text-sm text-sale">
          {feedback.message}
        </p>
      )}
      <div className="flex items-center gap-3">
        <a
          href={lineHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="แชทกับเรา"
          className="flex h-12 w-12 items-center justify-center"
        >
          <ChatIcon className="size-8 text-navy" />
        </a>
        <button
          type="button"
          onClick={handleAdd}
          aria-label={addToCartLabel(name)}
          aria-busy={isPending}
          aria-disabled={!inStock}
          className="flex h-12 w-12 items-center justify-center"
        >
          <CartIcon className={`size-8 ${inStock ? 'text-navy' : 'text-muted'}`} />
        </button>
        <button
          type="button"
          onClick={handleBuyNow}
          aria-disabled={!inStock || isBuying}
          aria-busy={isBuying}
          className={`flex-1 h-14 rounded-pill font-head text-lg font-semibold ${
            inStock ? 'bg-sky text-navy' : 'bg-border text-muted'
          }`}
        >
          {strings.buyNow}
        </button>
      </div>
    </div>
  );
}
