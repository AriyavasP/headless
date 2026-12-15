"use client";

import { useEffect, useRef } from "react";

type LazyVideoProps = {
  src: string;
  className?: string;
};

type NavigatorWithConnection = Navigator & {
  connection?: {
    saveData?: boolean;
  };
};

export function LazyVideo({ src, className }: LazyVideoProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const saveData = (navigator as NavigatorWithConnection).connection?.saveData;
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (saveData === true || prefersReducedMotion) return;

    // Start only after the page has loaded, so the 3.7 MB file never competes with the hero image (LCP).
    let observer: IntersectionObserver | undefined;
    function start() {
      observer = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) {
            video!.play().catch(() => {});
          } else {
            video!.pause();
          }
        },
        { threshold: 0.25 }
      );
      observer.observe(video!);
    }
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });

    return () => {
      window.removeEventListener("load", start);
      observer?.disconnect();
    };
  }, []);

  return (
    <video
      ref={videoRef}
      aria-hidden="true"
      muted
      loop
      playsInline
      preload="none"
      className={className}
    >
      <source src={src} type="video/mp4" />
    </video>
  );
}
