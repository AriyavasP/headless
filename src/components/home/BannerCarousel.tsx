"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Swiper, SwiperSlide } from "swiper/react";
import { Autoplay } from "swiper/modules";
import type { Swiper as SwiperInstance } from "swiper/types";
import "swiper/css";
import { ChevronNextIcon, ChevronPrevIcon, PauseIcon, PlayIcon } from "@/components/icons";
import { useAutoplayPause, useReducedMotion } from "@/components/useAutoplayPause";
import {
  bannerDot,
  bannerShopNow,
  carouselCounter,
  carouselNextLabel,
  carouselPreviousLabel,
  strings,
} from "@/config/strings";
import type { Banner } from "@/config/home";

type Props = { banners: Banner[] };

const REGION_NAME = "แบนเนอร์โปรโมชั่น";
const AUTOPLAY_DELAY_MS = 3000;
const SPEED_MS = 800;
const BANNER_GAP = { base: 15, lg: 16 } as const;

/** Banners per view from each minimum window width; 768 and 1024 are Tailwind's `md` and `lg`, as in carouselLayout.ts. */
export const BANNERS_PER_VIEW = [
  { minWidth: 0, slides: 1 },
  { minWidth: 768, slides: 2 },
  { minWidth: 1024, slides: 3 },
] as const;

/** The same steps as CSS: sets `--slide-width` on the strip for each slide to read (Tailwind classes must be literal). */
export const BANNER_WIDTH_VARS =
  "[--slide-width:100%] md:[--slide-width:calc((100%_-_15px)/2)] lg:[--slide-width:calc((100%_-_16px*2)/3)]";

// "ถัดไป" moves one banner; the product carousel moves a screenful.
const breakpoints = Object.fromEntries(
  BANNERS_PER_VIEW.map(({ minWidth, slides }) => [
    minWidth,
    { slidesPerView: slides, slidesPerGroup: 1, spaceBetween: minWidth >= 1024 ? BANNER_GAP.lg : BANNER_GAP.base },
  ]),
);

// Before Swiper measures, its CSS makes every slide 100% wide and beats Tailwind classes; the inline width holds the
// layout until then, and Swiper later writes the same width in pixels.
const slideStyle = { width: "var(--slide-width)", height: "auto" };

const arrowClass =
  "absolute top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-pill border border-border bg-white text-navy transition-colors hover:border-navy hover:bg-navy hover:text-white focus-visible:-outline-offset-2 lg:h-10 lg:w-10";

// Loop duplicates shift the grid indexes, so measure the focused slide where it really sits.
function isFullyShown(swiper: SwiperInstance, slide: HTMLElement): boolean {
  const start = slide.offsetLeft;
  const end = start + slide.offsetWidth;
  const shown = -swiper.translate;
  return start >= shown - 1 && end <= shown + swiper.size + 1;
}

// Loop duplicates are visual copies only: keep their links out of the Tab order and the accessibility tree.
function hideDuplicateLinks(swiper: SwiperInstance) {
  swiper.el.querySelectorAll<HTMLAnchorElement>(".swiper-slide-duplicate a").forEach((link) => {
    link.tabIndex = -1;
    link.setAttribute("aria-hidden", "true");
  });
}

export function BannerCarousel({ banners }: Props) {
  const [swiper, setSwiper] = useState<SwiperInstance | null>(null);
  const [realIndex, setRealIndex] = useState(0);
  const [announcement, setAnnouncement] = useState("");
  const announceOnChange = useRef(false);
  const reducedMotion = useReducedMotion();
  const { userPaused, toggle, rootProps } = useAutoplayPause(swiper, reducedMotion);

  if (banners.length === 0) return null;

  // The live region speaks visitor-made moves only; autoplay changes stay silent (UX-010).
  function move(change: (s: SwiperInstance) => void) {
    if (!swiper) return;
    announceOnChange.current = true;
    change(swiper);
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
    if (!(target instanceof Element) || !target.matches(":focus-visible")) return;
    const slide = target.closest<HTMLElement>(".swiper-slide");
    if (!slide || isFullyShown(swiper, slide)) return;
    announceOnChange.current = true;
    swiper.slideToLoop(index);
  }

  return (
    <section aria-label={REGION_NAME} className="relative" {...rootProps}>
      {/* The arrows centre on the strip alone, so they anchor to this wrapper, not to the section with its dots row. */}
      <div className="relative">
        <Swiper
          className={`touch-pan-y ${BANNER_WIDTH_VARS}`}
          modules={[Autoplay]}
          loop
          slidesPerView={BANNERS_PER_VIEW[0].slides}
          slidesPerGroup={1}
          spaceBetween={BANNER_GAP.base}
          breakpoints={breakpoints}
          speed={reducedMotion ? 0 : SPEED_MS}
          autoplay={reducedMotion ? undefined : { delay: AUTOPLAY_DELAY_MS, disableOnInteraction: false }}
          onSwiper={setSwiper}
          onInit={hideDuplicateLinks}
          onSlidesUpdated={hideDuplicateLinks}
          onLoopFix={hideDuplicateLinks}
          onRealIndexChange={(s) => {
            setRealIndex(s.realIndex);
            if (announceOnChange.current) {
              announceOnChange.current = false;
              setAnnouncement(carouselCounter(s.realIndex + 1, banners.length));
            }
          }}
        >
          {banners.map(({ image, href }, i) => (
            <SwiperSlide key={image.file} style={slideStyle} onFocus={(event) => reveal(i, event.target)}>
              <div className="group relative aspect-square overflow-hidden rounded-banner">
                {/* eslint-disable-next-line @next/next/no-img-element -- plain img with width/height, as ProductCard */}
                <img
                  src={`/home/${image.file}`}
                  alt={image.alt}
                  width={image.width}
                  height={image.height}
                  loading={i === 0 ? "eager" : "lazy"}
                  className="absolute inset-0 h-full w-full object-contain motion-safe:transition-transform motion-safe:duration-[500ms] motion-safe:[@media(hover:hover)]:group-hover:scale-[1.05]"
                />
                <Link
                  href={href}
                  aria-label={bannerShopNow(image.alt)}
                  className="absolute bottom-[25px] left-1/2 inline-flex h-[50px] -translate-x-1/2 items-center rounded-pill bg-white px-6 text-base text-navy focus-visible:-outline-offset-2"
                >
                  {strings.heroShop}
                </Link>
              </div>
            </SwiperSlide>
          ))}
        </Swiper>
        <button
          type="button"
          aria-label={carouselPreviousLabel(REGION_NAME)}
          className={`${arrowClass} left-[10px]`}
          onClick={() => move((s) => s.slidePrev())}
        >
          <ChevronPrevIcon className="h-[11px] w-[7px]" />
        </button>
        <button
          type="button"
          aria-label={carouselNextLabel(REGION_NAME)}
          className={`${arrowClass} right-[10px]`}
          onClick={() => move((s) => s.slideNext())}
        >
          <ChevronNextIcon className="h-[11px] w-[7px]" />
        </button>
      </div>
      {/* The row's 44 px are reserved from first paint so the arriving controls shift nothing (AC-026). */}
      <div className="relative flex h-11 items-center justify-center">
        <ul className="flex items-center">
          {banners.map(({ image }, i) => (
            <li key={image.file}>
              <button
                type="button"
                aria-label={bannerDot(i + 1)}
                aria-current={i === realIndex ? "true" : undefined}
                tabIndex={i === realIndex ? undefined : -1}
                className="flex h-11 w-7 items-center justify-center focus-visible:-outline-offset-2 lg:h-6 lg:w-6"
                onClick={() => {
                  if (i !== realIndex) move((s) => s.slideToLoop(i));
                }}
              >
                {i === realIndex ? (
                  <span className="flex h-[19px] w-[19px] items-center justify-center rounded-pill border border-navy">
                    <span className="h-[5px] w-[5px] rounded-pill bg-navy" />
                  </span>
                ) : (
                  <span className="h-[5px] w-[5px] rounded-pill bg-muted" />
                )}
              </button>
            </li>
          ))}
        </ul>
        {!reducedMotion && (
          <button
            type="button"
            aria-label={userPaused ? strings.autoplayPlay : strings.bannerPause}
            className="absolute right-0 flex h-11 w-11 items-center justify-center text-navy lg:h-6 lg:w-6"
            onClick={toggle}
          >
            {userPaused ? <PlayIcon className="h-5 w-5" /> : <PauseIcon className="h-5 w-5" />}
          </button>
        )}
      </div>
      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>
    </section>
  );
}
