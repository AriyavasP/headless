"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import type { Swiper as SwiperInstance } from "swiper/types";
import { Autoplay } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import "swiper/css";
import type { HeroSlide } from "@/config/home";
import { strings } from "@/config/strings";
import { CarouselControls } from "./CarouselControls";
import { getReducedMotion, getServerReducedMotion, subscribeReducedMotion } from "./swiperShared";

const REGION_NAME = "แบนเนอร์โปรโมชั่น";

/** Same steps as the live site: 1 slide, 2 from 768, 3 from 1200, 16 px apart, moving one at a time, looping, 3 s delay, 0.8 s slide. */
const breakpoints = {
  0: { slidesPerView: 1, slidesPerGroup: 1, spaceBetween: 16 },
  768: { slidesPerView: 2, slidesPerGroup: 1, spaceBetween: 16 },
  1200: { slidesPerView: 3, slidesPerGroup: 1, spaceBetween: 16 },
} as const;

// Before Swiper measures, its CSS makes every slide 100% wide; the inline width holds the layout until then.
const WIDTH_VARS = "[--slide-width:100%] md:[--slide-width:calc((100%-16px)/2)] min-[75rem]:[--slide-width:calc((100%-32px)/3)]";
// The gap is set here too so the slides are already apart before Swiper measures; Swiper then writes the same margin.
const slideStyle = { width: "var(--slide-width)", height: "auto", marginRight: "16px" };

export function HeroCarousel({ slides }: { slides: HeroSlide[] }) {
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotion,
    getServerReducedMotion,
  );

  const [swiper, setSwiper] = useState<SwiperInstance | null>(null);
  const [isWideScreen, setIsWideScreen] = useState(false);

  // Subscribe to the min-width 1024px media query so autoplay can start/stop when the viewport crosses the breakpoint.
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsWideScreen(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  // The server snapshot says "reduced", so Swiper is created with autoplay off in every browser; start or stop it here
  // once the real preference is known (and again if it changes or the viewport crosses the wide screen breakpoint).
  useEffect(() => {
    if (!swiper?.autoplay) return;
    if (reducedMotion || !isWideScreen) swiper.autoplay.stop();
    else swiper.autoplay.start();
  }, [swiper, reducedMotion, isWideScreen]);

  return (
    <section aria-label={REGION_NAME}>
      <div className="group/carousel relative [container-type:inline-size]">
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
              <Link href={href} aria-label={`${strings.heroShop} ${label}`} className="group/slide block">
                <span className="relative block overflow-hidden rounded-media">
                  {/* eslint-disable-next-line @next/next/no-img-element -- plain img with width/height, as ShopCard */}
                  <img
                    src={`/home/${image.file}`}
                    alt={label}
                    width={image.width}
                    height={image.height}
                    loading={i === 0 ? "eager" : "lazy"}
                    fetchPriority={i === 0 ? "high" : undefined}
                    className="aspect-square w-full rounded-media object-cover transition-transform duration-500 ease-out group-hover/slide:scale-105 group-focus-visible/slide:scale-105 motion-reduce:transition-none"
                  />
                  <span className="absolute bottom-[25px] left-[25px] inline-flex h-[50px] items-center rounded-pill bg-white bg-[linear-gradient(var(--color-navy),var(--color-navy))] bg-[length:0%_100%] bg-left bg-no-repeat px-6 font-anuphan text-base text-navy transition-[background-size,color] duration-300 ease-out hover:bg-[length:100%_100%] hover:text-white group-focus-visible/slide:bg-[length:100%_100%] group-focus-visible/slide:text-white motion-reduce:transition-none">
                    {strings.heroShop}
                  </span>
                </span>
              </Link>
            </SwiperSlide>
          ))}
        </Swiper>
        <CarouselControls
          canPrevious={true}
          canNext={true}
          title={REGION_NAME}
          onPrevious={() => swiper?.slidePrev()}
          onNext={() => swiper?.slideNext()}
          topClass="top-1/2 -translate-y-1/2"
        />
      </div>
    </section>
  );
}
