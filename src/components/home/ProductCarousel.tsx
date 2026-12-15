"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperInstance } from "swiper/types";
import "swiper/css";
import { ProductCard } from "@/components/catalogue/ProductCard";
import { carouselCounter } from "@/config/strings";
import type { CardProduct } from "@/components/catalogue/ProductCard";
import { CarouselControls } from "./CarouselControls";
import { SectionHeading } from "./SectionHeading";
import { SLIDE_WIDTH_VARS, SLIDES_PER_VIEW } from "./carouselLayout";
import {
  getReducedMotion,
  getServerReducedMotion,
  isFullyShown,
  subscribeReducedMotion,
} from "./swiperShared";

type Props = {
  title: string;
  products: CardProduct[];
  headingId?: string;
  subtitle?: string;
  align?: "center" | "left";
};

const SPEED_MS = 200;
// A slow swipe pages once it passes this share of a screenful (Swiper's default 0.5 needs 165 px at 360 px; UX-005 swipes 150).
const LONG_SWIPE_RATIO = 0.2;

// An arrow press moves one card at a time (group of 1), not a whole screenful.
const breakpoints = Object.fromEntries(
  SLIDES_PER_VIEW.map(({ minWidth, slides, gap }) => [
    minWidth,
    { slidesPerView: slides, slidesPerGroup: 1, spaceBetween: gap },
  ]),
);

// Before Swiper measures, its CSS makes every slide 100% wide and beats Tailwind classes; the inline width holds the
// layout until then, and Swiper later writes the same width in pixels.
// The gap is set here too so the slides are already apart before Swiper measures; Swiper then writes the same margin.
const slideStyle = { width: "var(--slide-width)", height: "auto", marginRight: "var(--gap)" };

export function ProductCarousel({ title, products, headingId, subtitle, align = "center" }: Props) {
  const fallbackId = useId();
  const id = headingId ?? fallbackId;
  const [swiper, setSwiper] = useState<SwiperInstance | null>(null);
  const [active, setActive] = useState(false);
  const [canPrevious, setCanPrevious] = useState(false);
  const [canNext, setCanNext] = useState(products.length > SLIDES_PER_VIEW[0].slides);
  const [announcement, setAnnouncement] = useState("");
  const wrapRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotion,
    getServerReducedMotion,
  );

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") {
      setActive(true);
      return;
    }
    const node = wrapRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setActive(true);
          observer.disconnect();
        }
      },
      { rootMargin: "800px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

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
      <SectionHeading id={id} title={title} subtitle={subtitle} align={align} />
      <div
        ref={wrapRef}
        onFocusCapture={() => setActive(true)}
        className={`group/carousel relative [container-type:inline-size] ${subtitle ? "mt-8" : align === "left" ? "mt-5" : "mt-[33px]"} ${SLIDE_WIDTH_VARS}`}
      >
        {active ? (
          <Swiper
            className="touch-pan-y"
            slidesPerView={SLIDES_PER_VIEW[0].slides}
            slidesPerGroup={1}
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
                <ProductCard product={product} flush />
              </SwiperSlide>
            ))}
          </Swiper>
        ) : (
          <div className="touch-pan-y overflow-hidden">
            <div className="flex">
              {products.map((product) => (
                <div key={product.id} style={slideStyle} className="swiper-slide">
                  <ProductCard product={product} flush />
                </div>
              ))}
            </div>
          </div>
        )}
        <CarouselControls
          title={title}
          canPrevious={canPrevious}
          canNext={canNext}
          onPrevious={() => {
            setActive(true);
            swiper?.slidePrev();
          }}
          onNext={() => {
            setActive(true);
            swiper?.slideNext();
          }}
        />
      </div>
      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>
    </section>
  );
}
