'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { strings } from '@/config/strings';

export function BackToTop() {
  const [visible, setVisible] = useState(false);
  const ticking = useRef(false);
  const rafId = useRef<number | null>(null);
  const pathname = usePathname();
  const isProductPage = pathname.startsWith('/product/');

  useEffect(() => {
    const handleScroll = () => {
      if (ticking.current) return;
      ticking.current = true;
      rafId.current = window.requestAnimationFrame(() => {
        // 1600 px on long pages; on a short page (a product) once the shopper is past 60% of the way down
        const limit = Math.min(1600, (document.documentElement.scrollHeight - window.innerHeight) * 0.6);
        const nextVisible = window.scrollY > limit;
        setVisible((prev) => (prev === nextVisible ? prev : nextVisible));
        ticking.current = false;
        rafId.current = null;
      });
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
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
    document.getElementById('main')?.focus();
  };

  if (!visible) return null;

  return (
    <button
      type="button"
      aria-label={strings.backToTop}
      onClick={handleClick}
      className={`fixed right-4 ${isProductPage ? "bottom-[76px] lg:bottom-4" : "bottom-4"} z-30 flex size-11 items-center justify-center rounded-pill bg-navy text-white`}
    >
      <svg
        aria-hidden="true"
        className="size-5"
        viewBox="0 0 20 20"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M5 12.5L10 7.5L15 12.5"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}
