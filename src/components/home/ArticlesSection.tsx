"use client";

import Link from "next/link";
import { useState } from "react";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperInstance } from "swiper/types";
import "swiper/css";
import { CarouselControls } from "./CarouselControls";
import { SectionHeading } from "./SectionHeading";
import type { Post } from "@/lib/woocommerce/types";

type Props = { title: string; subtitle: string; posts: Post[] };

/** As live: one article at 360, two from 768, three from 1024, 30 px apart, one at a time, not looping. */
const breakpoints = {
  0: { slidesPerView: 1, slidesPerGroup: 1, spaceBetween: 30 },
  768: { slidesPerView: 2, slidesPerGroup: 1, spaceBetween: 30 },
  1024: { slidesPerView: 3, slidesPerGroup: 1, spaceBetween: 30 },
} as const;

const WIDTH_VARS = "[--slide-width:100%] md:[--slide-width:calc((100%-30px)/2)] lg:[--slide-width:calc((100%-60px)/3)]";
// The gap is set here too so the slides are already apart before Swiper measures; Swiper then writes the same margin.
const slideStyle = { width: "var(--slide-width)", height: "auto", marginRight: "30px" };

export function ArticlesSection({ title, subtitle, posts }: Props) {
  const [swiper, setSwiper] = useState<SwiperInstance | null>(null);
  const [canPrevious, setCanPrevious] = useState(false);
  const [canNext, setCanNext] = useState(posts.length > 1);

  function sync(s: SwiperInstance) {
    setCanPrevious(!s.isBeginning);
    setCanNext(!s.isEnd);
  }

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
    <section aria-labelledby="articles-heading" className="deal-carousel pb-5">
      <SectionHeading id="articles-heading" title={title} subtitle={subtitle} />
      <div className="group/carousel relative [container-type:inline-size] mt-8 [--per:1] md:[--per:2] lg:[--per:3]">
        <Swiper
          className={`touch-pan-y ${WIDTH_VARS}`}
          slidesPerView={1}
          breakpoints={breakpoints}
          speed={400}
          onSwiper={(s) => {
            setSwiper(s);
            sync(s);
          }}
          onProgress={sync}
        >
          {posts.map((post, i) => (
            <SwiperSlide key={post.id} style={slideStyle} onFocus={(event) => reveal(i, event.target)}>
              <Link href={`/blogs/${encodeURIComponent(post.slug)}/`} className="block">
                {post.image ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element -- plain img, as ShopCard */}
                    <img
                      src={post.image.src}
                      alt={post.image.alt || post.title}
                      loading="lazy"
                      className="aspect-[2/1] w-full rounded-[10px] object-cover"
                    />
                  </>
                ) : (
                  <div className="aspect-[2/1] w-full rounded-[10px] bg-placeholder" aria-hidden="true" />
                )}
                <span className="mt-[30px] block text-center font-footer text-md leading-[1.5] font-semibold text-navy">
                  {post.title}
                </span>
                <span className="mt-[10px] block text-center text-base text-navy line-clamp-2">{post.excerpt}</span>
              </Link>
            </SwiperSlide>
          ))}
        </Swiper>
        <CarouselControls
          title={title}
          canPrevious={canPrevious}
          canNext={canNext}
          onPrevious={() => swiper?.slidePrev()}
          onNext={() => swiper?.slideNext()}
          topClass="top-[calc((100cqw-(var(--per)-1)*30px)/var(--per)/4-25px)]"
        />
      </div>
    </section>
  );
}
