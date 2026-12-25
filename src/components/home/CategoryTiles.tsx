"use client";

import Link from "next/link";
import { useState } from "react";
import { Pagination } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperInstance } from "swiper/types";
import "swiper/css";
import type { CategoryTile } from "@/config/home";
import { strings } from "@/config/strings";
import { CarouselControls } from "./CarouselControls";
import { SectionHeading } from "./SectionHeading";

/** As live: one tile at 360, two from 768, three from 1024, 20 px apart, moving one at a time, not looping. */
const breakpoints = {
  0: { slidesPerView: 1, slidesPerGroup: 1, spaceBetween: 20 },
  768: { slidesPerView: 2, slidesPerGroup: 1, spaceBetween: 20 },
  1024: { slidesPerView: 3, slidesPerGroup: 1, spaceBetween: 20 },
} as const;

const WIDTH_VARS = "[--slide-width:100%] md:[--slide-width:calc((100%-20px)/2)] lg:[--slide-width:calc((100%-40px)/3)]";
// The gap is set here too so the slides are already apart before Swiper measures; Swiper then writes the same margin.
const slideStyle = { width: "var(--slide-width)", height: "auto", marginRight: "20px" };

export function CategoryTiles({ tiles }: { tiles: CategoryTile[] }) {
  const [swiper, setSwiper] = useState<SwiperInstance | null>(null);
  const [canPrevious, setCanPrevious] = useState(false);
  const [canNext, setCanNext] = useState(tiles.length > 1);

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
      <SectionHeading id="category-tiles-heading" title={strings.shopByCategory} subtitle={strings.shopByCategoryText} />
      <div className="group/carousel relative [container-type:inline-size] mt-8">
        <Swiper
          className={`touch-pan-y ${WIDTH_VARS}`}
          modules={[Pagination]}
          slidesPerView={1}
          breakpoints={breakpoints}
          speed={400}
          pagination={{ clickable: false }}
          onSwiper={(s) => {
            setSwiper(s);
            setCanPrevious(!s.isBeginning);
            setCanNext(!s.isEnd);
          }}
          onProgress={(s) => {
            setCanPrevious(!s.isBeginning);
            setCanNext(!s.isEnd);
          }}
        >
          {tiles.map((tile, i) => (
            <SwiperSlide key={tile.href} style={slideStyle} onFocus={(event) => reveal(i, event.target)}>
              <Link href={tile.href} aria-label={`${strings.heroShop} ${tile.label}`} className="group/tile block">
                <span className="relative block">
                  {/* eslint-disable-next-line @next/next/no-img-element -- plain img with width/height, as ShopCard */}
                  <img
                    src={`/home/${tile.image.file}`}
                    alt={tile.label}
                    width={tile.image.width}
                    height={tile.image.height}
                    loading="lazy"
                    className="aspect-square w-full rounded-[15px] object-cover"
                  />
                  {/* As live: the white label sits straight on the photo, above the white pill; a soft scrim keeps it readable. */}
                  <span aria-hidden="true" className="absolute inset-0 rounded-[15px] bg-linear-to-t from-black/40 via-black/10 to-transparent" />
                  <span data-photo-label className="absolute inset-x-[30px] bottom-10 flex flex-col items-center text-center text-white">
                    <span className="mb-2.5 font-anuphan text-xs font-semibold">{strings.categoryEyebrow}</span>
                    <span className="mb-[25px] font-anuphan text-[28px] leading-[1.3] font-semibold">
                      {tile.label.replace(/^ผลิตภัณฑ์/, "")}
                    </span>
                    <span className="inline-flex h-[50px] w-[200px] max-w-full items-center justify-center rounded-pill bg-white bg-linear-to-r from-navy to-navy bg-left bg-no-repeat bg-[length:0%_100%] font-anuphan text-base font-semibold text-ink transition-[background-size,color] duration-300 ease-out hover:bg-[length:100%_100%] hover:text-white group-focus-visible/tile:bg-[length:100%_100%] group-focus-visible/tile:text-white">
                      {strings.heroShop}
                    </span>
                  </span>
                </span>
              </Link>
            </SwiperSlide>
          ))}
        </Swiper>
        <CarouselControls
          title={strings.shopByCategory}
          canPrevious={canPrevious}
          canNext={canNext}
          onPrevious={() => swiper?.slidePrev()}
          onNext={() => swiper?.slideNext()}
          topClass="top-1/2 -translate-y-1/2"
        />
      </div>
    </section>
  );
}
