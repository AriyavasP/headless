"use client";

import { useRef } from "react";
import { flushSync } from "react-dom";
import { NextIcon, PrevIcon } from "@/components/icons";
import { carouselNextLabel, carouselPreviousLabel } from "@/config/strings";

type Props = {
  title: string;
  canPrevious: boolean;
  canNext: boolean;
  onPrevious(): void;
  onNext(): void;
  /** Tailwind `top-*` class that centres the arrows on the photo; the default fits square product cards. */
  topClass?: string;
};

// As live: 50 px white circles over the photos, 10 px inside the carousel, level with the middle of a card's image.
// `100cqw` is the carousel's width (its wrapper is a size container), `--per` and `--gap` come from SLIDE_WIDTH_VARS.
const PRODUCT_TOP = "top-[calc((100cqw-(var(--per)-1)*var(--gap))/var(--per)/2-25px)]";
const arrowClass =
  "absolute z-10 flex size-[50px] items-center justify-center rounded-pill border border-border bg-white text-navy disabled:opacity-50";

export function CarouselControls({ title, canPrevious, canNext, onPrevious, onNext, topClass = PRODUCT_TOP }: Props) {
  const previousRef = useRef<HTMLButtonElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);

  // The press is flushed so the arrow's new state is known here; focus then moves before the browser drops it to <body>.
  function previous() {
    flushSync(onPrevious);
    if (previousRef.current?.disabled) nextRef.current?.focus();
  }

  function next() {
    flushSync(onNext);
    if (nextRef.current?.disabled) previousRef.current?.focus();
  }

  return (
    <>
      <button
        ref={previousRef}
        type="button"
        aria-label={carouselPreviousLabel(title)}
        disabled={!canPrevious}
        className={`${arrowClass} ${topClass} left-2.5`}
        onClick={previous}
      >
        <PrevIcon className="h-5 w-5" />
      </button>
      <button
        ref={nextRef}
        type="button"
        aria-label={carouselNextLabel(title)}
        disabled={!canNext}
        className={`${arrowClass} ${topClass} right-2.5`}
        onClick={next}
      >
        <NextIcon className="h-5 w-5" />
      </button>
    </>
  );
}
