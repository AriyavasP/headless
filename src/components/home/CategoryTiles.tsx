"use client";

import Link from "next/link";
import { useState } from "react";
import { Pagination } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperInstance } from "swiper/types";
import "swiper/css";
import type { CategoryTile } from "@/config/home";
import { strings } from "@/config/strings";

/** As live: one tile at 360, two from 768, three from 1024, 20 px apart, moving one at a time, not looping. */
const breakpoints = {
  0: { slidesPerView: 1, slidesPerGroup: 1, spaceBetween: 20 },
  768: { slidesPerView: 2, slidesPerGroup: 1, spaceBetween: 20 },
  1024: { slidesPerView: 3, slidesPerGroup: 1, spaceBetween: 20 },
} as const;

const WIDTH_VARS = "[--slide-width:100%] md:[--slide-width:calc((100%-20px)/2)] lg:[--slide-width:calc((100%-40px)/3)]";
const slideStyle = { width: "var(--slide-width)", height: "auto" };

export function CategoryTiles({ tiles }: { tiles: CategoryTile[] }) {
  const [swiper, setSwiper] = useState<SwiperInstance | null>(null);

  // Tab onto an off-screen tile: undo the browser's scroll of the clipped box and move the slides instead.
  function reveal(index: number, target: EventTarget) {
    if (!swiper) return;
    swiper.el.scrollLeft = 0;
    requestAnimationFrame(() => {
      swiper.el.scrollLeft = 0;
    });
    if (target instanceof Element && target.matches(":focus-visible")) swiper.slideTo(index);
  }

  return (
    <section aria-labelledby="category-tiles-heading" className="deal-carousel">
      <h2
        id="category-tiles-heading"
        className="text-center font-footer text-[30px] leading-[1.5] font-semibold text-navy lg:text-[34px]"
      >
        {strings.shopByCategory}
      </h2>
      <p className="mt-[10px] text-center text-base text-navy">{strings.shopByCategoryText}</p>
      <Swiper
        className={`mt-[30px] touch-pan-y ${WIDTH_VARS}`}
        modules={[Pagination]}
        slidesPerView={1}
        breakpoints={breakpoints}
        speed={400}
        pagination={{ clickable: false }}
        onSwiper={setSwiper}
      >
        {tiles.map((tile, i) => (
          <SwiperSlide key={tile.href} style={slideStyle} onFocus={(event) => reveal(i, event.target)}>
            <Link href={tile.href} aria-label={`${strings.heroShop} ${tile.label}`} className="block">
              <span className="relative block">
                {/* eslint-disable-next-line @next/next/no-img-element -- plain img with width/height, as ShopCard */}
                <img
                  src={`/home/${tile.image.file}`}
                  alt=""
                  width={tile.image.width}
                  height={tile.image.height}
                  loading="lazy"
                  className="aspect-square w-full rounded-[10px] object-cover"
                />
                {/* The only text over the photo: a white pill, so contrast never depends on the image. */}
                <span className="absolute bottom-[30px] left-1/2 inline-flex h-[50px] w-[200px] max-w-[calc(100%-30px)] -translate-x-1/2 items-center justify-center rounded-pill bg-white text-base font-semibold text-navy">
                  {strings.heroShop}
                </span>
              </span>
              <span className="mt-[10px] block text-center font-head text-md font-semibold text-navy">{tile.label}</span>
            </Link>
          </SwiperSlide>
        ))}
      </Swiper>
    </section>
  );
}
