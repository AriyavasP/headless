"use client";

import { useState } from "react";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperInstance } from "swiper/types";
import "swiper/css";
import { BarCloseIcon, BarNextIcon, BarPrevIcon } from "@/components/icons";
import { strings } from "@/config/strings";

const buttonClass =
  "flex shrink-0 items-center justify-center text-white";

export function AnnouncementBar({ slides }: { slides: string[] }) {
  const [dismissed, setDismissed] = useState(false);
  const [swiper, setSwiper] = useState<SwiperInstance | null>(null);
  const [current, setCurrent] = useState(0);

  if (dismissed) return null;

  function close() {
    setDismissed(true);
    document.getElementById("site-logo")?.focus();
  }

  return (
    // As live: the text box is 550 px wide and centred (the window minus 27 px each side below 614 px), the arrows sit
    // 10 px inside its ends and the close button at the right edge of the bar.
    <div className="on-navy relative flex h-[42px] items-center justify-center bg-navy text-xs text-white">
      <div className="relative w-[calc(100%-58px)] max-w-[550px]">
        <button
          type="button"
          aria-label={strings.barPrevious}
          className={`${buttonClass} absolute left-0 top-1/2 z-10 h-[30px] w-[30px] -translate-y-1/2 text-white/50 hover:text-white`}
          onClick={() => swiper?.slidePrev()}
        >
          <BarPrevIcon className="h-[10px] w-[10px]" />
        </button>
        <Swiper
          className="min-w-0"
          loop
          loopPreventsSliding={false}
          onSwiper={setSwiper}
          onRealIndexChange={(s) => setCurrent(s.realIndex)}
          aria-live="polite"
        >
          {slides.map((text, i) => (
            <SwiperSlide key={text} aria-hidden={i !== current} className="px-8 text-center">
              {text}
            </SwiperSlide>
          ))}
        </Swiper>
        <button
          type="button"
          aria-label={strings.barNext}
          className={`${buttonClass} absolute right-0 top-1/2 z-10 h-[30px] w-[30px] -translate-y-1/2 text-white/50 hover:text-white`}
          onClick={() => swiper?.slideNext()}
        >
          <BarNextIcon className="h-[10px] w-[10px]" />
        </button>
      </div>
      <button type="button" aria-label={strings.barClose} className={`${buttonClass} absolute right-0 top-0 h-[42px] w-10 lg:w-[30px]`} onClick={close}>
        <BarCloseIcon className="h-[10px] w-[10px]" />
      </button>
    </div>
  );
}
