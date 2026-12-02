"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperInstance } from "swiper/types";
import "swiper/css";
import { carouselCounter } from "@/config/strings";
import type { Banner } from "@/config/home";
import { CarouselControls } from "./CarouselControls";

type Props = { banners: Banner[] };

const REGION_NAME = "แบนเนอร์โปรโมชั่น";
const SPEED_MS = 200;
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/** Banners per view from each minimum window width; 768 and 1024 are Tailwind's `md` and `lg`, as in carouselLayout.ts. */
export const BANNERS_PER_VIEW = [
  { minWidth: 0, slides: 1 },
  { minWidth: 768, slides: 2 },
  { minWidth: 1024, slides: 3 },
] as const;

/** The same steps as CSS: sets `--slide-width` on the strip for each slide to read (Tailwind classes must be literal). */
export const BANNER_WIDTH_VARS = "[--slide-width:100%] md:[--slide-width:50%] lg:[--slide-width:calc(100%/3)]";

// "ถัดไป" moves one banner; the product carousel moves a screenful.
const breakpoints = Object.fromEntries(
  BANNERS_PER_VIEW.map(({ minWidth, slides }) => [minWidth, { slidesPerView: slides, slidesPerGroup: 1 }]),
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

export function BannerCarousel({ banners }: Props) {
  const [swiper, setSwiper] = useState<SwiperInstance | null>(null);
  const [index, setIndex] = useState(0);
  const [canPrevious, setCanPrevious] = useState(false);
  const [canNext, setCanNext] = useState(banners.length > BANNERS_PER_VIEW[0].slides);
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

  // Tab onto an off-screen banner: the browser scrolls Swiper's clipped box to it, so undo that and move the slides instead.
  // A mouse press focuses without :focus-visible and must not move the banner it is clicking.
  function reveal(index: number, target: EventTarget) {
    if (!swiper) return;
    const el = swiper.el;
    el.scrollLeft = 0;
    requestAnimationFrame(() => {
      el.scrollLeft = 0;
    });
    if (!(target instanceof Element) || !target.matches(":focus-visible") || isFullyShown(swiper, index)) return;
    swiper.slideTo(Math.min(index, swiper.snapGrid.length - 1));
  }

  return (
    <section aria-label={REGION_NAME}>
      <Swiper
        className={`touch-pan-y ${BANNER_WIDTH_VARS}`}
        slidesPerView={BANNERS_PER_VIEW[0].slides}
        slidesPerGroup={1}
        breakpoints={breakpoints}
        speed={reducedMotion ? 0 : SPEED_MS}
        onSwiper={(s) => {
          setSwiper(s);
          sync(s);
        }}
        onProgress={sync}
        onSlideChange={(s) => {
          setIndex(s.activeIndex);
          setAnnouncement(carouselCounter(s.activeIndex + 1, banners.length));
        }}
      >
        {banners.map(({ image, href }, i) => (
          <SwiperSlide key={image.file} style={slideStyle} onFocus={(event) => reveal(i, event.target)}>
            <Link href={href} className="block px-[7.5px] focus-visible:-outline-offset-2 lg:px-[15px]">
              <span className="block aspect-square w-full">
                {/* eslint-disable-next-line @next/next/no-img-element -- plain img with width/height, as ProductCard */}
                <img
                  src={`/home/${image.file}`}
                  alt={image.alt}
                  width={image.width}
                  height={image.height}
                  loading={i === 0 ? "eager" : "lazy"}
                  className="block h-full w-full rounded-media object-contain"
                />
              </span>
            </Link>
          </SwiperSlide>
        ))}
      </Swiper>
      <CarouselControls
        title={REGION_NAME}
        canPrevious={canPrevious}
        canNext={canNext}
        onPrevious={() => swiper?.slidePrev()}
        onNext={() => swiper?.slideNext()}
      >
        <span className="px-2 text-base text-navy">{carouselCounter(index + 1, banners.length)}</span>
      </CarouselControls>
      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>
    </section>
  );
}
