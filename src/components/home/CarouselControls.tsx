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
};

// As live: 50 px white circles over the photos, 10 px inside the carousel, level with the middle of a card's image.
// `100cqw` is the carousel's width (its wrapper is a size container), `--per` and `--gap` come from SLIDE_WIDTH_VARS.
const arrowClass =
  "absolute top-[calc((100cqw-(var(--per)-1)*var(--gap))/var(--per)/2-25px)] z-10 flex size-[50px] items-center justify-center rounded-pill border border-border bg-white text-navy disabled:opacity-50";

export function CarouselControls({ title, canPrevious, canNext, onPrevious, onNext }: Props) {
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
        className={`${arrowClass} left-2.5`}
        onClick={previous}
      >
        <PrevIcon className="h-5 w-5" />
      </button>
      <button
        ref={nextRef}
        type="button"
        aria-label={carouselNextLabel(title)}
        disabled={!canNext}
        className={`${arrowClass} right-2.5`}
        onClick={next}
      >
        <NextIcon className="h-5 w-5" />
      </button>
    </>
  );
}
