"use client";

import { useState } from "react";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperInstance } from "swiper/types";
import "swiper/css";
import { CloseIcon, NextIcon, PrevIcon } from "@/components/icons";
import { strings } from "@/config/strings";

const buttonClass =
  "flex h-11 w-11 shrink-0 items-center justify-center rounded-pill text-white lg:h-9 lg:w-9";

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
    <div className="on-navy flex h-11 items-center bg-navy px-1 text-xs text-white lg:h-[42px]">
      <button type="button" aria-label={strings.barPrevious} className={buttonClass} onClick={() => swiper?.slidePrev()}>
        <PrevIcon className="h-5 w-5" />
      </button>
      <Swiper
        className="min-w-0 flex-1"
        loop
        loopPreventsSliding={false}
        onSwiper={setSwiper}
        onRealIndexChange={(s) => setCurrent(s.realIndex)}
        aria-live="polite"
      >
        {slides.map((text, i) => (
          <SwiperSlide key={text} aria-hidden={i !== current} className="px-2 text-center">
            {text}
          </SwiperSlide>
        ))}
      </Swiper>
      <button type="button" aria-label={strings.barNext} className={buttonClass} onClick={() => swiper?.slideNext()}>
        <NextIcon className="h-5 w-5" />
      </button>
      <button type="button" aria-label={strings.barClose} className={buttonClass} onClick={close}>
        <CloseIcon className="h-5 w-5" />
      </button>
    </div>
  );
}
