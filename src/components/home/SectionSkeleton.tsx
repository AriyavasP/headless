import { useId } from "react";
import { strings } from "@/config/strings";
import { SLIDE_WIDTH_VARS } from "./carouselLayout";
import { SectionHeading } from "./SectionHeading";

type Props = { title: string; count: number; subtitle?: string; align?: "center" | "left" };

export function SectionSkeleton({ title, count, subtitle, align = "center" }: Props) {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId}>
      <SectionHeading id={headingId} title={title} subtitle={subtitle} align={align} />
      <div role="status" className="sr-only">
        {strings.sectionLoading}
      </div>
      {/* One row clipped to the carousel's width; each placeholder takes a slide's width and the card's heights. */}
      <ul
        aria-busy="true"
        className={`flex gap-(--gap) overflow-hidden ${subtitle ? "mt-8" : align === "left" ? "mt-5" : "mt-[33px]"} ${SLIDE_WIDTH_VARS}`}
      >
        {Array.from({ length: count }, (_, i) => (
          <li
            key={i}
            data-testid="skeleton-card"
            className="w-(--slide-width) shrink-0 animate-pulse motion-reduce:animate-none"
          >
            <div className="aspect-square rounded-2xl bg-border" />
            <div className="mt-[10px] flex h-[45px] items-end justify-center">
              <div className="h-4 w-3/4 bg-border" />
            </div>
            <div className="mt-[10px] flex h-[26px] items-center justify-center">
              <div className="h-4 w-1/3 bg-border" />
            </div>
            <div className="mt-[15px] h-[54px] lg:hidden" />
          </li>
        ))}
      </ul>
    </section>
  );
}
