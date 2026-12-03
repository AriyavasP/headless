"use client";

import { useState } from "react";
import Link from "next/link";
import { Swiper, SwiperSlide } from "swiper/react";
import { Autoplay } from "swiper/modules";
import type { Swiper as SwiperInstance } from "swiper/types";
import "swiper/css";
import { CloseIcon, NextIcon, PauseIcon, PlayIcon, PrevIcon } from "@/components/icons";
import { useAutoplayPause, useReducedMotion } from "@/components/useAutoplayPause";
import { BAR, type BarMessage } from "@/config/announcements";
import { strings } from "@/config/strings";

const buttonClass =
  "flex h-11 w-11 shrink-0 items-center justify-center rounded-pill text-white lg:h-9 lg:w-9";

export function AnnouncementBar({ slides }: { slides: BarMessage[] }) {
  const [dismissed, setDismissed] = useState(false);
  const [swiper, setSwiper] = useState<SwiperInstance | null>(null);
  const [current, setCurrent] = useState(0);
  const reducedMotion = useReducedMotion();
  const { userPaused, toggle, rootProps } = useAutoplayPause(swiper, reducedMotion);

  if (dismissed) return null;

  function close() {
    setDismissed(true);
    document.getElementById("site-logo")?.focus();
  }

  return (
    <div
      className="on-navy flex h-11 items-center bg-navy px-1 text-xs text-white lg:h-[42px]"
      {...rootProps}
    >
      <button type="button" aria-label={strings.barPrevious} className={buttonClass} onClick={() => swiper?.slidePrev()}>
        <PrevIcon className="h-5 w-5" />
      </button>
      <Swiper
        className="min-w-0 flex-1"
        modules={[Autoplay]}
        loop
        loopPreventsSliding={false}
        speed={reducedMotion ? 0 : BAR.speedMs}
        spaceBetween={BAR.gap}
        autoplay={reducedMotion ? undefined : { delay: BAR.delayMs, disableOnInteraction: false }}
        onSwiper={setSwiper}
        onRealIndexChange={(s) => setCurrent(s.realIndex)}
        aria-live={userPaused || reducedMotion ? "polite" : "off"}
      >
        {slides.map((message, i) => (
          <SwiperSlide key={message.text} aria-hidden={i !== current} className="px-5 text-center">
            {message.text}
            {message.link && (
              <>
                {" "}
                <Link
                  href={message.link.href}
                  className="inline-flex min-h-11 items-center underline lg:min-h-6"
                  tabIndex={i === current ? 0 : -1}
                >
                  {message.link.label}
                </Link>
              </>
            )}
          </SwiperSlide>
        ))}
      </Swiper>
      <button type="button" aria-label={strings.barNext} className={buttonClass} onClick={() => swiper?.slideNext()}>
        <NextIcon className="h-5 w-5" />
      </button>
      {!reducedMotion && (
        <button
          type="button"
          aria-label={userPaused ? strings.autoplayPlay : strings.barPause}
          className={buttonClass}
          onClick={toggle}
        >
          {userPaused ? <PlayIcon className="h-5 w-5" /> : <PauseIcon className="h-5 w-5" />}
        </button>
      )}
      <button type="button" aria-label={strings.barClose} className={buttonClass} onClick={close}>
        <CloseIcon className="h-5 w-5" />
      </button>
    </div>
  );
}
