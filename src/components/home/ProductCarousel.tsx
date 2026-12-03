"use client";

import Link from "next/link";
import { useId, useState, useSyncExternalStore } from "react";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperInstance } from "swiper/types";
import "swiper/css";
import { ProductCard } from "@/components/catalogue/ProductCard";
import { carouselCounter, strings } from "@/config/strings";
import type { Product } from "@/lib/woocommerce/types";
import { CarouselControls } from "./CarouselControls";
import { SLIDE_WIDTH_VARS, SLIDES_PER_VIEW } from "./carouselLayout";

type Props = { title: string; products: Product[]; viewAllHref?: string; headingId?: string };

const SPEED_MS = 200;
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
// A slow swipe pages once it passes this share of a screenful (Swiper's default 0.5 needs 165 px at 360 px; UX-005 swipes 150).
const LONG_SWIPE_RATIO = 0.2;

// Next moves one screenful: the group is as large as the view.
const breakpoints = Object.fromEntries(
  SLIDES_PER_VIEW.map(({ minWidth, slides }) => [minWidth, { slidesPerView: slides, slidesPerGroup: slides }]),
);

// Before Swiper measures, its CSS makes every slide 100% wide and beats Tailwind classes; the inline width holds the
// layout until then, and Swiper later writes the same width in pixels.
const slideStyle = { width: "var(--slide-width)", height: "auto" };

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function isFullyShown(swiper: SwiperInstance, index: number): boolean {
  const start = swiper.slidesGrid[index];
  const end = start + swiper.slidesSizesGrid[index];
  const shown = -swiper.translate;
  return start >= shown - 1 && end <= shown + swiper.size + 1;
}

export function ProductCarousel({ title, products, viewAllHref, headingId }: Props) {
  const fallbackId = useId();
  const id = headingId ?? fallbackId;
  const [swiper, setSwiper] = useState<SwiperInstance | null>(null);
  const [canPrevious, setCanPrevious] = useState(false);
  const [canNext, setCanNext] = useState(products.length > SLIDES_PER_VIEW[0].slides);
  const [announcement, setAnnouncement] = useState("");
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => true,
  );

  function sync(s: SwiperInstance) {
    setCanPrevious(!s.isBeginning);
    setCanNext(!s.isEnd);
  }

  // Tab onto an off-screen card: the browser scrolls Swiper's clipped box to it, so undo that and move the slides instead.
  // A mouse press focuses without :focus-visible and must not move the card it is clicking.
  function reveal(index: number, target: EventTarget) {
    if (!swiper) return;
    const el = swiper.el;
    el.scrollLeft = 0;
    requestAnimationFrame(() => {
      el.scrollLeft = 0;
    });
    if (!(target instanceof Element) || !target.matches(":focus-visible") || isFullyShown(swiper, index)) return;
    swiper.slideTo(index);
  }

  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="text-center text-title font-semibold text-navy">
        {title}
      </h2>
      <Swiper
        className={`mt-[15px] touch-pan-y ${SLIDE_WIDTH_VARS}`}
        slidesPerView={SLIDES_PER_VIEW[0].slides}
        slidesPerGroup={SLIDES_PER_VIEW[0].slides}
        breakpoints={breakpoints}
        speed={reducedMotion ? 0 : SPEED_MS}
        longSwipesRatio={LONG_SWIPE_RATIO}
        onSwiper={(s) => {
          setSwiper(s);
          sync(s);
        }}
        onProgress={sync}
        onSnapIndexChange={(s) => setAnnouncement(carouselCounter(s.snapIndex + 1, s.snapGrid.length))}
      >
        {products.map((product, i) => (
          <SwiperSlide key={product.id} style={slideStyle} onFocus={(event) => reveal(i, event.target)}>
            <ProductCard product={product} />
          </SwiperSlide>
        ))}
      </Swiper>
      <CarouselControls
        title={title}
        canPrevious={canPrevious}
        canNext={canNext}
        onPrevious={() => swiper?.slidePrev()}
        onNext={() => swiper?.slideNext()}
      >
        {viewAllHref && (
          <Link
            href={viewAllHref}
            className="inline-flex h-[50px] items-center justify-center rounded-pill border border-border px-6 text-base text-navy hover:opacity-90"
          >
            {strings.viewAll}
          </Link>
        )}
      </CarouselControls>
      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>
    </section>
  );
}
