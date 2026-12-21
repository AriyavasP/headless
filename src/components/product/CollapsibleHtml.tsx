"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { strings } from "@/config/strings";
import { RichText } from "./RichText";

// Collapsed shows 4 whole lines (line-clamp) and is clipped at 4 lines + one 12px paragraph gap, so a fifth line never peeks out; the content stays in the DOM while collapsed.
export function CollapsibleHtml({ html, id }: { html: string; id: string }) {
  const [expanded, setExpanded] = useState(false);
  const [animating, setAnimating] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const animationRef = useRef<Animation | null>(null);
  const pendingStartHeightRef = useRef<number | null>(null);

  useLayoutEffect(() => {
    if (!animating) return;

    const el = contentRef.current;
    if (!el) return;

    const startHeight = pendingStartHeightRef.current ?? el.getBoundingClientRect().height;
    pendingStartHeightRef.current = null;

    const prefersReducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion || typeof el.animate !== "function") {
      animationRef.current?.cancel();
      animationRef.current = null;
      el.style.height = "";
      el.style.maxHeight = "";
      el.style.overflow = "";
      setAnimating(false);
      return;
    }

    animationRef.current?.cancel();
    animationRef.current = null;

    let targetHeight: number;

    if (expanded) {
      el.style.height = "";
      el.style.maxHeight = "";
      el.style.overflow = "";
      targetHeight = el.scrollHeight;
    } else {
      el.style.height = "";
      el.style.maxHeight = "";
      el.style.overflow = "";
      const previousClassName = el.className;
      el.className = `${previousClassName.trimEnd()} line-clamp-4 max-h-[calc(6.4em+12px)] overflow-hidden`;
      targetHeight = el.getBoundingClientRect().height;
      el.className = previousClassName;
    }

    el.style.height = `${startHeight}px`;
    el.style.overflow = "hidden";

    const animation = el.animate(
      [{ height: `${startHeight}px` }, { height: `${targetHeight}px` }],
      { duration: 300, easing: "ease-out" }
    );

    animationRef.current = animation;
    animation.onfinish = () => {
      if (animationRef.current !== animation) return;
      animationRef.current = null;
      el.style.height = `${targetHeight}px`;
      el.style.overflow = "hidden";
      setAnimating(false);
    };
  }, [expanded, animating]);

  useLayoutEffect(() => {
    if (animating) return;
    const el = contentRef.current;
    if (!el) return;
    el.style.height = "";
    el.style.maxHeight = "";
    el.style.overflow = "";
  }, [animating, expanded]);

  function handleToggle() {
    const el = contentRef.current;
    if (el) {
      pendingStartHeightRef.current = el.getBoundingClientRect().height;
      animationRef.current?.cancel();
      animationRef.current = null;
    }
    setExpanded((value) => !value);
    setAnimating(true);
  }

  return (
    <div className="mt-4">
      <div
        ref={contentRef}
        id={id}
        className={`leading-[1.6] ${!animating && !expanded ? "line-clamp-4 max-h-[calc(6.4em+12px)] overflow-hidden" : ""}`}
      >
        <RichText html={html} />
      </div>
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={id}
        onClick={handleToggle}
        className="mt-2.5 inline-flex min-h-11 items-center text-base font-semibold text-ink underline lg:min-h-6"
      >
        {expanded ? strings.descriptionLess : strings.descriptionMore}
      </button>
    </div>
  );
}
