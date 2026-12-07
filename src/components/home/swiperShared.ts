import type { Swiper as SwiperInstance } from "swiper/types";

export const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

export const OUTLINE_PILL_CLASS =
  "inline-flex h-[50px] items-center justify-center rounded-pill border border-border px-6 text-base text-navy hover:opacity-90";

export function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export function getReducedMotion(): boolean {
  return window.matchMedia(REDUCED_MOTION).matches;
}

// The server snapshot says "reduced", so Swiper starts without motion until the real preference is known.
export const getServerReducedMotion = () => true;

export function isFullyShown(swiper: SwiperInstance, index: number): boolean {
  const start = swiper.slidesGrid[index];
  const end = start + swiper.slidesSizesGrid[index];
  const shown = -swiper.translate;
  return start >= shown - 1 && end <= shown + swiper.size + 1;
}
