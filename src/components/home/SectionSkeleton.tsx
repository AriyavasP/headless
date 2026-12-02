import { useId } from "react";
import { strings } from "@/config/strings";
import { CONTROLS_ROW_CLASS, SLIDE_WIDTH_VARS } from "./carouselLayout";

type Props = { title: string; count: number };

export function SectionSkeleton({ title, count }: Props) {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className="text-center text-title font-semibold text-navy">
        {title}
      </h2>
      <div role="status" className="sr-only">
        {strings.sectionLoading}
      </div>
      {/* One row clipped to the carousel's width; each placeholder takes a slide's width and the card's padding and heights. */}
      <ul aria-busy="true" className={`mt-[15px] flex overflow-hidden ${SLIDE_WIDTH_VARS}`}>
        {Array.from({ length: count }, (_, i) => (
          <li
            key={i}
            data-testid="skeleton-card"
            className="w-(--slide-width) shrink-0 animate-pulse px-[7.5px] motion-reduce:animate-none lg:px-[15px]"
          >
            <div className="aspect-square bg-border" />
            <div className="mt-[10px] flex h-[45px] items-end justify-center">
              <div className="h-4 w-3/4 bg-border" />
            </div>
            <div className="mt-[10px] flex h-[26px] items-center justify-center">
              <div className="h-4 w-1/3 bg-border" />
            </div>
          </li>
        ))}
      </ul>
      <div aria-hidden="true" className={CONTROLS_ROW_CLASS} />
    </section>
  );
}
