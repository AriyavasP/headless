"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Autoplay, Pagination } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperInstance } from "swiper/types";
import "swiper/css";
import { ProductCard } from "@/components/catalogue/ProductCard";
import type { Product } from "@/lib/woocommerce/types";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/** One product per view (two at 360), looping, 3 s delay, 0.8 s slide, as on the live deal row. */
const WIDTH_VARS = "[--slide-width:50%] md:[--slide-width:100%]";
const slideStyle = { width: "var(--slide-width)", height: "auto" };

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export function DealCarousel({ label, products }: { label: string; products: Product[] }) {
  const [swiper, setSwiper] = useState<SwiperInstance | null>(null);
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => true,
  );

  // The server snapshot says "reduced", so Swiper starts with autoplay off; start or stop it once the real preference is known.
  useEffect(() => {
    if (!swiper?.autoplay) return;
    if (reducedMotion) swiper.autoplay.stop();
    else swiper.autoplay.start();
  }, [swiper, reducedMotion]);

  return (
    <div
      role="group"
      aria-label={label}
      className="deal-carousel min-w-0"
      onFocus={() => swiper?.autoplay?.pause()}
      onBlur={() => swiper?.autoplay?.resume()}
    >
      <Swiper
        className={`touch-pan-y ${WIDTH_VARS}`}
        modules={[Autoplay, Pagination]}
        loop
        slidesPerView={2}
        breakpoints={{ 0: { slidesPerView: 2, spaceBetween: 0 }, 768: { slidesPerView: 1, spaceBetween: 0 } }}
        speed={reducedMotion ? 0 : 800}
        autoplay={{ delay: 3000, disableOnInteraction: false, pauseOnMouseEnter: true }}
        pagination={{ clickable: false }}
        onSwiper={setSwiper}
      >
        {products.map((product) => (
          <SwiperSlide key={product.id} style={slideStyle}>
            <ProductCard product={product} />
          </SwiperSlide>
        ))}
      </Swiper>
    </div>
  );
}
