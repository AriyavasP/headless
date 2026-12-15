"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Autoplay, Pagination } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperInstance } from "swiper/types";
import "swiper/css";
import { ProductCard, type CardProduct } from "@/components/catalogue/ProductCard";
import { CarouselControls } from "./CarouselControls";
import { getReducedMotion, getServerReducedMotion, subscribeReducedMotion } from "./swiperShared";

/** One product per view (two at 360), looping, 3 s delay, 0.8 s slide, as on the live deal row. */
const WIDTH_VARS = "[--slide-width:calc((100%-15px)/2)] md:[--slide-width:100%]";
// The gap is set here too so the slides are already apart before Swiper measures; Swiper then writes the same margin.
const slideStyle = { width: "var(--slide-width)", height: "auto", marginRight: "var(--gap)" };

export function DealCarousel({ label, products }: { label: string; products: CardProduct[] }) {
  const [swiper, setSwiper] = useState<SwiperInstance | null>(null);
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotion,
    getServerReducedMotion,
  );
  const [isWideScreen, setIsWideScreen] = useState(false);

  // Subscribe to the min-width 1024px media query so autoplay can start/stop when the viewport crosses the breakpoint.
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsWideScreen(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  // The server snapshot says "reduced", so Swiper starts with autoplay off; start or stop it once the real preference is known
  // and when the viewport crosses the wide screen breakpoint.
  useEffect(() => {
    if (!swiper?.autoplay) return;
    if (reducedMotion || !isWideScreen) swiper.autoplay.stop();
    else swiper.autoplay.start();
  }, [swiper, reducedMotion, isWideScreen]);

  return (
    <div
      role="group"
      aria-label={label}
      className="deal-carousel min-w-0"
      onFocus={() => swiper?.autoplay?.pause()}
      onBlur={() => swiper?.autoplay?.resume()}
    >
      <div className="group/carousel relative [container-type:inline-size] [--per:2] [--gap:15px] md:[--per:1] md:[--gap:0px]">
        <Swiper
          className={`touch-pan-y ${WIDTH_VARS}`}
          modules={[Autoplay, Pagination]}
          loop
          slidesPerView={2}
          breakpoints={{ 0: { slidesPerView: 2, spaceBetween: 15 }, 768: { slidesPerView: 1, spaceBetween: 0 } }}
          speed={reducedMotion ? 0 : 800}
          autoplay={{ delay: 3000, disableOnInteraction: false, pauseOnMouseEnter: true }}
          pagination={{ clickable: false }}
          onSwiper={setSwiper}
        >
          {products.map((product) => (
            <SwiperSlide key={product.id} style={slideStyle}>
              <ProductCard product={product} flush />
            </SwiperSlide>
          ))}
        </Swiper>
        <CarouselControls
          canPrevious={true}
          canNext={true}
          title={label}
          onPrevious={() => swiper?.slidePrev()}
          onNext={() => swiper?.slideNext()}
        />
      </div>
    </div>
  );
}
