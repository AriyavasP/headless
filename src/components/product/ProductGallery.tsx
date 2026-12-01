"use client";

import { useRef, useState } from "react";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperInstance } from "swiper/types";
import "swiper/css";
import { NextIcon, PrevIcon } from "@/components/icons";
import { strings, thumbnailLabel } from "@/config/strings";
import type { Image } from "@/lib/woocommerce/types";

const PLACEHOLDER = "/mock/placeholder.svg";

const boxClass = "relative aspect-square w-full overflow-hidden rounded-none bg-white lg:rounded-media";
const imageClass = "h-full w-full object-contain";
const arrowClass =
  "absolute top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-pill border border-navy bg-white text-navy disabled:opacity-40";

export function ProductGallery({ images, name }: { images: Image[]; name: string }) {
  const [swiper, setSwiper] = useState<SwiperInstance | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const previousRef = useRef<HTMLButtonElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const total = images.length;

  if (total <= 1) {
    const image = images[0];
    return (
      <div role="region" aria-label={strings.galleryLabel} className="-mx-[15px] lg:mx-0">
        <div data-testid="gallery-box" className={boxClass}>
          <img
            src={image?.src ?? PLACEHOLDER}
            alt={image ? image.alt || name : ""}
            width={800}
            height={800}
            loading="eager"
            className={imageClass}
          />
        </div>
      </div>
    );
  }

  // Focus moves before the re-render disables the pressed arrow, so it never falls back to <body>.
  function previous() {
    if (!swiper) return;
    const index = activeIndex - 1;
    swiper.slideTo(index);
    if (index === 0) nextRef.current?.focus();
  }

  function next() {
    if (!swiper) return;
    const index = activeIndex + 1;
    swiper.slideTo(index);
    if (index === total - 1) previousRef.current?.focus();
  }

  return (
    <div role="region" aria-label={strings.galleryLabel} className="-mx-[15px] lg:mx-0">
      <div data-testid="gallery-box" className={boxClass}>
        <Swiper className="h-full" speed={0} onSwiper={setSwiper} onSlideChange={(s) => setActiveIndex(s.activeIndex)}>
          {images.map((image, i) => (
            <SwiperSlide key={image.id} aria-hidden={i !== activeIndex}>
              <img
                src={image.src}
                alt={image.alt || name}
                width={800}
                height={800}
                loading={i === 0 ? "eager" : "lazy"}
                className={imageClass}
              />
            </SwiperSlide>
          ))}
        </Swiper>
        <button
          ref={previousRef}
          type="button"
          aria-label={strings.galleryPrevious}
          disabled={activeIndex === 0}
          className={`${arrowClass} left-2`}
          onClick={previous}
        >
          <PrevIcon className="h-5 w-5" />
        </button>
        <button
          ref={nextRef}
          type="button"
          aria-label={strings.galleryNext}
          disabled={activeIndex === total - 1}
          className={`${arrowClass} right-2`}
          onClick={next}
        >
          <NextIcon className="h-5 w-5" />
        </button>
      </div>

      <div className="mt-2 flex gap-2 overflow-x-auto p-1 px-[19px] lg:px-1">
        {images.map((image, i) => (
          <button
            key={image.id}
            type="button"
            aria-label={thumbnailLabel(i + 1, total)}
            aria-current={i === activeIndex ? "true" : undefined}
            className={`h-16 w-16 shrink-0 overflow-hidden rounded border-2 bg-white ${
              i === activeIndex ? "border-navy" : "border-border"
            }`}
            onClick={() => swiper?.slideTo(i)}
          >
            <img src={image.src} alt="" width={64} height={64} loading="lazy" className={imageClass} />
          </button>
        ))}
      </div>

      <div role="status" aria-live="polite" className="sr-only">
        {thumbnailLabel(activeIndex + 1, total)}
      </div>
    </div>
  );
}
