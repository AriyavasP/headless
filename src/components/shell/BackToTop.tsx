'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { strings } from '@/config/strings';

const chevrons = (colorClass: string) => (
  <svg
    aria-hidden="true"
    className={`relative size-5 ${colorClass}`}
    viewBox="0 0 20 20"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <path
      d="M5.5 9.5L10 5L14.5 9.5M5.5 15L10 10.5L14.5 15"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export function BackToTop() {
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);
  const ticking = useRef(false);
  const rafId = useRef<number | null>(null);
  const progressRef = useRef(0);
  const pathname = usePathname();
  const isProductPage = pathname.startsWith('/product/');

  useEffect(() => {
    const updateProgress = () => {
      // Water level follows scroll progress.
      const maxScrollable = document.documentElement.scrollHeight - window.innerHeight;
      const nextProgress =
        maxScrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScrollable)) : 0;
      const roundedProgress = Math.round(nextProgress * 100) / 100;
      if (roundedProgress !== progressRef.current) {
        progressRef.current = roundedProgress;
        setProgress(roundedProgress);
      }
    };

    const handleScroll = () => {
      if (ticking.current) return;
      ticking.current = true;
      rafId.current = window.requestAnimationFrame(() => {
        // show once the shopper has scrolled 5% of the page
        const limit = (document.documentElement.scrollHeight - window.innerHeight) * 0.05;
        const nextVisible = window.scrollY > limit;
        setVisible((prev) => (prev === nextVisible ? prev : nextVisible));
        updateProgress();
        ticking.current = false;
        rafId.current = null;
      });
    };

    updateProgress();
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', updateProgress, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', updateProgress);
      if (rafId.current !== null) {
        window.cancelAnimationFrame(rafId.current);
      }
    };
  }, []);

  const handleClick = () => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
    // preventScroll: a plain focus() scrolls to <main> and cancels the smooth scroll halfway
    document.getElementById('main')?.focus({ preventScroll: true });
  };

  const pct = Math.round(progress * 100);

  // not shown on the product detail page
  if (isProductPage || !visible) return null;

  return (
    <button
      type="button"
      aria-label={strings.backToTop}
      onClick={handleClick}
      className={`fixed right-8 bottom-4 z-30 flex size-14 items-center justify-center rounded-pill overflow-hidden isolate bg-white transition-[filter,transform] duration-200 hover:scale-105 motion-reduce:transition-none motion-reduce:hover:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy`}
    >
      {chevrons('text-black')}
      <span
        aria-hidden="true"
        className="absolute inset-0 overflow-hidden bg-navy transition-transform duration-500 ease-out motion-reduce:transition-none"
        style={{ transform: `translateY(${100 - pct}%)` }}
      >
        {/* white copy of the arrow, same spot as the black one, so only the part under water turns white.
            It moves the opposite way to the fill (same duration), so the arrow stays put and the fill only reveals it. */}
        <span
          className="absolute inset-0 flex items-center justify-center transition-transform duration-500 ease-out motion-reduce:transition-none"
          style={{ transform: `translateY(${pct - 100}%)` }}
        >
          {chevrons('text-white')}
        </span>
      </span>
    </button>
  );
}
