"use client";

import { useRef } from "react";
import { flushSync } from "react-dom";
import { BarNextIcon, BarPrevIcon } from "@/components/icons";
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
  "absolute z-10 flex size-[50px] items-center justify-center rounded-pill border border-arrow-border bg-white text-ink overflow-hidden transition-[opacity,margin,background-color,color,border-color] duration-[400ms] hover:bg-ink hover:text-white hover:border-ink focus-visible:bg-ink focus-visible:text-white focus-visible:border-ink";
const arrowEnabledClass =
  "opacity-0 group-hover/carousel:opacity-100 group-focus-within/carousel:opacity-100 [@media(hover:none)]:opacity-100";
const arrowDisabledClass =
  "opacity-0 group-hover/carousel:opacity-75 group-focus-within/carousel:opacity-75 [@media(hover:none)]:opacity-75";
const previousSlideClass =
  "left-0 ml-0 group-hover/carousel:ml-2.5 group-focus-within/carousel:ml-2.5 [@media(hover:none)]:ml-2.5";
const nextSlideClass =
  "right-0 mr-0 group-hover/carousel:mr-2.5 group-focus-within/carousel:mr-2.5 [@media(hover:none)]:mr-2.5";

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
        className={`${arrowClass} ${topClass} ${canPrevious ? arrowEnabledClass : arrowDisabledClass} ${previousSlideClass}`}
        onClick={previous}
      >
        <BarPrevIcon className="h-[11px] w-[7px]" />
      </button>
      <button
        ref={nextRef}
        type="button"
        aria-label={carouselNextLabel(title)}
        disabled={!canNext}
        className={`${arrowClass} ${topClass} ${canNext ? arrowEnabledClass : arrowDisabledClass} ${nextSlideClass}`}
        onClick={next}
      >
        <BarNextIcon className="h-[11px] w-[7px]" />
      </button>
    </>
  );
}
