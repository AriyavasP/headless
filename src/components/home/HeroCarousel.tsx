"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import type { Swiper as SwiperInstance } from "swiper/types";
import { Autoplay } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import "swiper/css";
import type { HeroSlide } from "@/config/home";
import { strings } from "@/config/strings";

const REGION_NAME = "แบนเนอร์โปรโมชั่น";
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/** Same steps as the live site: 1 slide, 2 from 768, 3 from 1024, moving one at a time, looping, 3 s delay, 0.8 s slide. */
const breakpoints = {
  0: { slidesPerView: 1, slidesPerGroup: 1, spaceBetween: 15 },
  768: { slidesPerView: 2, slidesPerGroup: 1, spaceBetween: 15 },
  1024: { slidesPerView: 3, slidesPerGroup: 1, spaceBetween: 16 },
} as const;

// Before Swiper measures, its CSS makes every slide 100% wide; the inline width holds the layout until then.
const WIDTH_VARS = "[--slide-width:100%] md:[--slide-width:calc((100%-15px)/2)] lg:[--slide-width:calc((100%-32px)/3)]";
const slideStyle = { width: "var(--slide-width)", height: "auto" };

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export function HeroCarousel({ slides }: { slides: HeroSlide[] }) {
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => true,
  );

  const [swiper, setSwiper] = useState<SwiperInstance | null>(null);

  // The server snapshot says "reduced", so Swiper is created with autoplay off in every browser; start or stop it here
  // once the real preference is known (and again if it changes).
  useEffect(() => {
    if (!swiper?.autoplay) return;
    if (reducedMotion) swiper.autoplay.stop();
    else swiper.autoplay.start();
  }, [swiper, reducedMotion]);

  return (
    <section aria-label={REGION_NAME}>
      <Swiper
        className={`touch-pan-y ${WIDTH_VARS}`}
        modules={[Autoplay]}
        loop
        slidesPerView={1}
        breakpoints={breakpoints}
        speed={reducedMotion ? 0 : 800}
        autoplay={{ delay: 3000, disableOnInteraction: false, pauseOnMouseEnter: true }}
        onSwiper={setSwiper}
      >
        {slides.map(({ label, image, href }, i) => (
          <SwiperSlide key={label} style={slideStyle}>
            <Link href={href} aria-label={`${strings.heroShop} ${label}`} className="block">
              <span className="relative block">
                {/* eslint-disable-next-line @next/next/no-img-element -- plain img with width/height, as ShopCard */}
                <img
                  src={`/home/${image.file}`}
                  alt=""
                  width={image.width}
                  height={image.height}
                  loading={i === 0 ? "eager" : "lazy"}
                  fetchPriority={i === 0 ? "high" : undefined}
                  className="aspect-square w-full rounded-media object-cover"
                />
                <span className="absolute bottom-[25px] left-[25px] inline-flex h-[50px] items-center rounded-pill bg-white px-6 text-base text-navy">
                  {strings.heroShop}
                </span>
              </span>
            </Link>
          </SwiperSlide>
        ))}
      </Swiper>
    </section>
  );
}
