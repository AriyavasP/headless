"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperInstance } from "swiper/types";
import "swiper/css";
import { NextIcon, PrevIcon } from "@/components/icons";
import { strings, thumbnailLabel, videoLabel } from "@/config/strings";
import type { Image, ProductVideo } from "@/lib/woocommerce/types";

const PLACEHOLDER = "/mock/placeholder.svg";

const boxClass = "relative aspect-square w-full overflow-hidden rounded-media bg-white";
const imageClass = "h-full w-full object-contain";
const arrowClass =
  "absolute top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-pill border border-navy bg-white text-navy disabled:opacity-40";

const ZOOM = 3.5;
const PANE_WIDTH = 570;
const PANE_GAP = 30;

type HoverZoom = { x: number; y: number; w: number; h: number };
type Slide = { kind: "image"; image: Image } | { kind: "video" };

export function ProductGallery({
  images,
  name,
  video,
}: {
  images: Image[];
  name: string;
  video?: ProductVideo;
}) {
  const [swiper, setSwiper] = useState<SwiperInstance | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [videoStarted, setVideoStarted] = useState(false);
  const previousRef = useRef<HTMLButtonElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const zoomButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [hover, setHover] = useState<HoverZoom | null>(null);

  const slides: Slide[] = video
    ? [
        ...(images.length > 0 ? [{ kind: "image" as const, image: images[0] }] : []),
        { kind: "video" as const },
        ...images.slice(1).map((image) => ({ kind: "image" as const, image })),
      ]
    : images.map((image) => ({ kind: "image" as const, image }));
  const total = slides.length;
  const activeSlide = slides[activeIndex];
  const activeImage = activeSlide?.kind === "image" ? activeSlide.image : undefined;
  const isVideoActive = activeSlide?.kind === "video";
  const videoSlideIndex = video ? (images.length > 0 ? 1 : 0) : -1;
  const lightboxImage = activeImage ?? images[0];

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

  useEffect(() => {
    if (!video) return;
    const element = videoRef.current;
    if (element && activeIndex !== videoSlideIndex) {
      element.pause();
    }
  }, [activeIndex, video, videoSlideIndex]);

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
        <path d="M16 4h4v4" />
        <path d="m20 4-6 6" />
        <path d="M8 20H4v-4" />
        <path d="m4 20 6-6" />
        <path d="M20 16v4h-4" />
        <path d="m20 20-6-6" />
        <path d="M4 8V4h4" />
        <path d="m4 4 6 6" />
      </svg>
    </button>
  );

  const lightbox = isLightboxOpen ? (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="รูปสินค้า"
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black"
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

  function moveZoom(event: MouseEvent<HTMLDivElement>) {
    const box = boxRef.current;
    if (!box || !window.matchMedia("(min-width: 1024px) and (hover: hover)").matches) return;
    const rect = box.getBoundingClientRect();
    const lensW = PANE_WIDTH / ZOOM;
    const lensH = rect.height / ZOOM;
    const x = Math.min(Math.max(event.clientX - rect.left - lensW / 2, 0), rect.width - lensW);
    const y = Math.min(Math.max(event.clientY - rect.top - lensH / 2, 0), rect.height - lensH);
    setHover({ x, y, w: rect.width, h: rect.height });
  }

  const zoomSrc = activeImage?.src ?? images[0]?.src;
  const hoverZoom = isVideoActive
    ? {}
    : {
        onMouseMove: moveZoom,
        onMouseLeave: () => setHover(null),
      };
  const lens = hover && !isVideoActive ? (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute z-10 bg-black/35"
      style={{ left: hover.x, top: hover.y, width: PANE_WIDTH / ZOOM, height: hover.h / ZOOM }}
    />
  ) : null;
  const pane = hover && zoomSrc && !isVideoActive ? (
    <div
      aria-hidden="true"
      data-testid="gallery-zoom-pane"
      className="pointer-events-none absolute top-0 z-30 hidden overflow-hidden rounded-media bg-white bg-no-repeat lg:block"
      style={{
        left: hover.w + PANE_GAP,
        width: PANE_WIDTH,
        height: hover.h,
        backgroundImage: `url("${zoomSrc}")`,
        backgroundSize: `${hover.w * ZOOM}px ${hover.h * ZOOM}px`,
        backgroundPosition: `${-hover.x * ZOOM}px ${-hover.y * ZOOM}px`,
      }}
    />
  ) : null;

  function playVideo() {
    const element = videoRef.current;
    if (!element) return;
    const result = element.play();
    setVideoStarted(true);
    result.catch(() => {});
  }

  function renderVideoSlide(active: boolean) {
    if (!video) return null;
    const poster = video.poster || images[0]?.src || PLACEHOLDER;
    return (
      <>
        <video
          ref={videoRef}
          src={video.src}
          playsInline
          preload="none"
          poster={poster}
          controls={videoStarted}
          tabIndex={active ? undefined : -1}
          className={`${imageClass}${videoStarted ? " swiper-no-swiping" : ""}`}
        />
        {!videoStarted && (
          <button
            type="button"
            aria-label={strings.galleryPlayVideo}
            tabIndex={active ? 0 : -1}
            className="absolute inset-0 z-20 flex items-center justify-center"
            onClick={playVideo}
          >
            <span
              aria-hidden="true"
              className="flex h-16 w-16 items-center justify-center rounded-pill bg-white/90 text-navy"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="h-8 w-8 translate-x-[2px]">
                <path d="M8 5v14l11-7z" />
              </svg>
            </span>
          </button>
        )}
      </>
    );
  }

  if (total <= 1) {
    if (video && slides[0]?.kind === "video") {
      return (
        <div role="region" aria-label={strings.galleryLabel} className="relative -mx-[15px] lg:mx-0">
          <div ref={boxRef} data-testid="gallery-box" className={boxClass}>
            {renderVideoSlide(true)}
          </div>
        </div>
      );
    }

    const image = images[0];
    return (
      <div role="region" aria-label={strings.galleryLabel} className="relative -mx-[15px] lg:mx-0">
        <div ref={boxRef} data-testid="gallery-box" className={boxClass} {...hoverZoom}>
          <img
            src={image?.src ?? PLACEHOLDER}
            alt={image ? image.alt || name : ""}
            width={800}
            height={800}
            loading="eager"
            fetchPriority="high"
            srcSet={image?.srcset}
            sizes={image?.srcset ? "(min-width: 1024px) 50vw, 100vw" : undefined}
            className={imageClass}
          />
          {lens}
          {zoomButton}
        </div>
        {pane}
        {lightbox && createPortal(lightbox, document.body)}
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
    <div role="region" aria-label={strings.galleryLabel} className="relative -mx-[15px] lg:mx-0">
      <div ref={boxRef} data-testid="gallery-box" className={boxClass} {...hoverZoom}>
        <Swiper
          className="h-full"
          speed={0}
          onSwiper={setSwiper}
          onSlideChange={(s) => {
            setActiveIndex(s.activeIndex);
            if (video) setHover(null);
          }}
        >
          {slides.map((slide, i) =>
            slide.kind === "image" ? (
              <SwiperSlide key={slide.image.id} aria-hidden={i !== activeIndex}>
                <img
                  src={slide.image.src}
                  alt={slide.image.alt || name}
                  width={800}
                  height={800}
                  loading={i === 0 ? "eager" : "lazy"}
                  fetchPriority={i === 0 ? "high" : undefined}
                  srcSet={slide.image.srcset}
                  sizes={slide.image.srcset ? "(min-width: 1024px) 50vw, 100vw" : undefined}
                  className={imageClass}
                />
              </SwiperSlide>
            ) : (
              <SwiperSlide key="video" aria-hidden={i !== activeIndex}>
                {renderVideoSlide(i === activeIndex)}
              </SwiperSlide>
            ),
          )}
        </Swiper>
        {lens}
        {!isVideoActive && zoomButton}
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
      {pane}

      <div className="mt-2 flex gap-2 overflow-x-auto p-1 px-[19px] lg:px-1">
        {slides.map((slide, i) => (
          <button
            key={slide.kind === "video" ? "video" : slide.image.id}
            type="button"
            aria-label={slide.kind === "video" ? videoLabel(i + 1, total) : thumbnailLabel(i + 1, total)}
            aria-current={i === activeIndex ? "true" : undefined}
            className={`h-16 w-16 shrink-0 overflow-hidden rounded border-2 bg-white ${
              i === activeIndex ? "border-navy" : "border-border"
            }`}
            onClick={() => swiper?.slideTo(i)}
          >
            {slide.kind === "video" ? (
              <span className="relative block h-full w-full">
                <img
                  src={video?.poster || images[0]?.src || PLACEHOLDER}
                  alt=""
                  width={64}
                  height={64}
                  loading="lazy"
                  className={imageClass}
                />
                <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center">
                  <span className="flex h-6 w-6 items-center justify-center rounded-pill bg-black/35 text-white">
                    <svg
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      aria-hidden="true"
                      className="h-3.5 w-3.5 translate-x-[1px]"
                    >
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  </span>
                </span>
              </span>
            ) : (
              <img src={slide.image.src} alt="" width={64} height={64} loading="lazy" className={imageClass} />
            )}
          </button>
        ))}
      </div>

      <div role="status" aria-live="polite" className="sr-only">
        {isVideoActive ? videoLabel(activeIndex + 1, total) : thumbnailLabel(activeIndex + 1, total)}
      </div>
      {lightbox && createPortal(lightbox, document.body)}
    </div>
  );
}
