"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

type StickyHeaderProps = {
  children: ReactNode;
};

export function StickyHeader({ children }: StickyHeaderProps) {
  const wrapperRef = useRef<HTMLElement | null>(null);
  const [isStuck, setIsStuck] = useState(false);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;

        setIsStuck(!entry.isIntersecting && entry.boundingClientRect.bottom <= 0);
      },
      { threshold: 0 }
    );

    observer.observe(wrapper);

    return () => {
      observer.disconnect();
    };
  }, []);

  const barClassName = isStuck
    ? "fixed inset-x-0 top-0 z-30 h-16 lg:h-[70px] bg-white shadow-[5px_0_30px_rgba(0,0,0,0.08)] header-bar-stuck"
    : "h-full border-b border-border bg-white";

  return (
    <header
      ref={wrapperRef}
      data-stuck={isStuck ? "true" : "false"}
      className="relative h-16 lg:h-[70px] bg-white"
    >
      <div className={barClassName}>{children}</div>
    </header>
  );
}
