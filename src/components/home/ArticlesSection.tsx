"use client";

import { useState } from "react";
import { Pagination } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperInstance } from "swiper/types";
import "swiper/css";
import type { Article } from "@/config/home";

type Props = { title: string; subtitle: string; articles: Article[] };

/** As live: one article at 360, two from 768, three from 1024, 30 px apart, one at a time, not looping. */
const breakpoints = {
  0: { slidesPerView: 1, slidesPerGroup: 1, spaceBetween: 30 },
  768: { slidesPerView: 2, slidesPerGroup: 1, spaceBetween: 30 },
  1024: { slidesPerView: 3, slidesPerGroup: 1, spaceBetween: 30 },
} as const;

const WIDTH_VARS = "[--slide-width:100%] md:[--slide-width:calc((100%-30px)/2)] lg:[--slide-width:calc((100%-60px)/3)]";
const slideStyle = { width: "var(--slide-width)", height: "auto" };

export function ArticlesSection({ title, subtitle, articles }: Props) {
  const [swiper, setSwiper] = useState<SwiperInstance | null>(null);

  // Tab onto an off-screen article: undo the browser's scroll of the clipped box and move the slides instead.
  function reveal(index: number, target: EventTarget) {
    if (!swiper) return;
    swiper.el.scrollLeft = 0;
    requestAnimationFrame(() => {
      swiper.el.scrollLeft = 0;
    });
    if (target instanceof Element && target.matches(":focus-visible")) swiper.slideTo(index);
  }

  return (
    <section aria-labelledby="articles-heading" className="deal-carousel">
      <h2
        id="articles-heading"
        className="text-center font-footer text-[30px] leading-[1.5] font-semibold text-navy lg:text-[34px]"
      >
        {title}
      </h2>
      <p className="mt-[10px] text-center text-base text-navy">{subtitle}</p>
      <Swiper
        className={`mt-[30px] touch-pan-y ${WIDTH_VARS}`}
        modules={[Pagination]}
        slidesPerView={1}
        breakpoints={breakpoints}
        speed={400}
        pagination={{ clickable: false }}
        onSwiper={setSwiper}
      >
        {articles.map((article, i) => (
          <SwiperSlide key={article.href} style={slideStyle} onFocus={(event) => reveal(i, event.target)}>
            <a href={article.href} className="block">
              {/* eslint-disable-next-line @next/next/no-img-element -- plain img with width/height, as ShopCard */}
              <img
                src={`/home/${article.image.file}`}
                alt=""
                width={article.image.width}
                height={article.image.height}
                loading="lazy"
                className="aspect-[2/1] w-full rounded-[10px] object-cover"
              />
              <span className="mt-[30px] block text-center font-footer text-md leading-[1.5] font-semibold text-navy">
                {article.title}
              </span>
              <span className="mt-[10px] block text-center text-base text-navy">{article.excerpt}</span>
            </a>
          </SwiperSlide>
        ))}
      </Swiper>
    </section>
  );
}
