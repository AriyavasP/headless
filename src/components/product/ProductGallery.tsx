"use client";

import { useEffect, useRef, useState } from "react";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperInstance } from "swiper/types";
import "swiper/css";
import { NextIcon, PrevIcon } from "@/components/icons";
import { strings, thumbnailLabel } from "@/config/strings";
import type { Image } from "@/lib/woocommerce/types";

const PLACEHOLDER = "/mock/placeholder.svg";

const boxClass = "relative aspect-square w-full overflow-hidden rounded-media bg-white";
const imageClass = "h-full w-full object-contain";
const arrowClass =
  "absolute top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-pill border border-navy bg-white text-navy disabled:opacity-40";

export function ProductGallery({ images, name }: { images: Image[]; name: string }) {
  const [swiper, setSwiper] = useState<SwiperInstance | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const previousRef = useRef<HTMLButtonElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const zoomButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const total = images.length;
  const lightboxImage = images[activeIndex] ?? images[0];

  function closeLightbox() {
    setIsLightboxOpen(false);
    zoomButtonRef.current?.focus();
  }

  useEffect(() => {
    if (!isLightboxOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") closeLightbox();
    }

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isLightboxOpen]);

  const zoomButton = (
    <button
      ref={zoomButtonRef}
      type="button"
      aria-label="ขยายรูป"
      className="absolute top-[15px] right-[15px] z-20 hidden h-12 w-12 items-center justify-center group/zoom cursor-zoom-in rounded-pill bg-transparent text-ink transition-colors duration-250 hover:bg-navy hover:text-white focus-visible:bg-navy focus-visible:text-white lg:flex"
      onClick={() => setIsLightboxOpen(true)}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="h-[22px] w-[22px] transition-transform duration-250 group-hover/zoom:scale-110 group-focus-visible/zoom:scale-110"
      >
        <path d="M14 4h6v6" />
        <path d="m20 4-6 6" />
        <path d="M10 20H4v-6" />
        <path d="m4 20 6-6" />
        <path d="M20 14v6h-6" />
        <path d="m20 20-6-6" />
        <path d="M4 10V4h6" />
        <path d="m4 4 6 6" />
      </svg>
    </button>
  );

  const lightbox = isLightboxOpen ? (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="รูปสินค้า"
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80"
      onClick={(event) => {
        if (event.target === event.currentTarget) closeLightbox();
      }}
    >
      <img
        src={lightboxImage?.src ?? PLACEHOLDER}
        alt={lightboxImage ? lightboxImage.alt || name : ""}
        className="max-h-[90dvh] max-w-[92vw] object-contain"
      />
      <button
        ref={closeButtonRef}
        type="button"
        aria-label="ปิด"
        className="absolute top-[15px] right-[15px] flex h-11 w-11 items-center justify-center text-white"
        onClick={closeLightbox}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="h-6 w-6"
        >
          <path d="M6 6l12 12" />
          <path d="M18 6L6 18" />
        </svg>
      </button>
    </div>
  ) : null;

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
          {zoomButton}
        </div>
        {lightbox}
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
        {zoomButton}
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
      {lightbox}
    </div>
  );
}
