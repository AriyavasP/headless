"use client";

import { useRef, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { NextIcon, PrevIcon } from "@/components/icons";
import { carouselNextLabel, carouselPreviousLabel } from "@/config/strings";
import { CONTROLS_ROW_CLASS } from "./carouselLayout";

type Props = {
  title: string;
  canPrevious: boolean;
  canNext: boolean;
  onPrevious(): void;
  onNext(): void;
  children?: ReactNode;
};

const arrowClass =
  "flex h-11 w-11 shrink-0 items-center justify-center rounded-pill border border-border text-navy disabled:opacity-50 lg:h-10 lg:w-10";

export function CarouselControls({ title, canPrevious, canNext, onPrevious, onNext, children }: Props) {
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
    <div className={`flex items-center justify-center gap-[10px] ${CONTROLS_ROW_CLASS}`}>
      <button
        ref={previousRef}
        type="button"
        aria-label={carouselPreviousLabel(title)}
        disabled={!canPrevious}
        className={arrowClass}
        onClick={previous}
      >
        <PrevIcon className="h-5 w-5" />
      </button>
      {children}
      <button
        ref={nextRef}
        type="button"
        aria-label={carouselNextLabel(title)}
        disabled={!canNext}
        className={arrowClass}
        onClick={next}
      >
        <NextIcon className="h-5 w-5" />
      </button>
    </div>
  );
}
