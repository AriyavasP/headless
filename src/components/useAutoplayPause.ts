"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { FocusEvent } from "react";
import type { Swiper } from "swiper/types";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

export function shouldAutoplayRun(s: {
  reducedMotion: boolean;
  userPaused: boolean;
  hovered: boolean;
  focusInside: boolean;
}): boolean {
  return !s.reducedMotion && !s.userPaused && !s.hovered && !s.focusInside;
}

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => false,
  );
}

export function useAutoplayPause(
  swiper: Swiper | null,
  reducedMotion: boolean,
): {
  userPaused: boolean;
  toggle: () => void;
  rootProps: {
    onMouseEnter: () => void;
    onMouseLeave: () => void;
    onFocus: () => void;
    onBlur: (event: FocusEvent<HTMLElement>) => void;
  };
} {
  const [userPaused, setUserPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focusInside, setFocusInside] = useState(false);

  useEffect(() => {
    if (!swiper || reducedMotion) return;
    if (shouldAutoplayRun({ reducedMotion, userPaused, hovered, focusInside })) {
      // resume() alone does nothing after stop(); start() first when it is not running
      if (!swiper.autoplay.running) swiper.autoplay.start();
      swiper.autoplay.resume();
    } else {
      swiper.autoplay.pause();
    }
  }, [swiper, reducedMotion, userPaused, hovered, focusInside]);

  return {
    userPaused,
    toggle: () => setUserPaused((paused) => !paused),
    rootProps: {
      onMouseEnter: () => setHovered(true),
      onMouseLeave: () => setHovered(false),
      onFocus: () => setFocusInside(true),
      // focus moving between controls inside the root is not a leave
      onBlur: (event) => {
        if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) {
          setFocusInside(false);
        }
      },
    },
  };
}
