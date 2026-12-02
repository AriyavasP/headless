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

// Swiper's own CSS makes a slide 100% wide and beats Tailwind classes; the inline style holds that width explicitly.
const slideStyle = { width: "100%", height: "auto" };

// Swiper clips its overflow and its unlayered CSS beats Tailwind padding and margin: 4 px of inline padding (undone by the
// margin) leaves room for the 2 px focus ring and its 2 px offset.
const stripStyle = { padding: 4, margin: -4 };

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export function BannerCarousel({ banners }: Props) {
  const [swiper, setSwiper] = useState<SwiperInstance | null>(null);
  const [index, setIndex] = useState(0);
  const [announcement, setAnnouncement] = useState("");
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => true,
  );

  return (
    <section aria-label={REGION_NAME}>
      <Swiper
        className="touch-pan-y"
        style={stripStyle}
        slidesPerView={1}
        speed={reducedMotion ? 0 : SPEED_MS}
        onSwiper={setSwiper}
        onSlideChange={(s) => {
          setIndex(s.activeIndex);
          setAnnouncement(carouselCounter(s.activeIndex + 1, banners.length));
        }}
      >
        {banners.map(({ image, href }, i) => (
          <SwiperSlide key={image.file} style={slideStyle}>
            <Link href={href} className="block">
              {/* eslint-disable-next-line @next/next/no-img-element -- plain img with width/height, as ProductCard */}
              <img
                src={`/home/${image.file}`}
                alt={image.alt}
                width={image.width}
                height={image.height}
                loading={i === 0 ? "eager" : "lazy"}
                className="block h-auto w-full rounded-media"
              />
            </Link>
          </SwiperSlide>
        ))}
      </Swiper>
      <CarouselControls
        title={REGION_NAME}
        canPrevious={index > 0}
        canNext={index < banners.length - 1}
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
