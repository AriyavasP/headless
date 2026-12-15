"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

type Status = "idle" | "loading" | "done";

export function NavigationProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchString = searchParams?.toString() ?? "";

  const [status, setStatus] = useState<Status>("idle");
  const [width, setWidth] = useState(0);
  const [duration, setDuration] = useState(0);
  const [showOverlay, setShowOverlay] = useState(false);

  const statusRef = useRef(status);
  const slowTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const safetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const finishTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const overlayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const finish = useCallback(() => {
    if (statusRef.current === "idle") return;

    setStatus("done");
    setWidth(100);
    setDuration(200);
    setShowOverlay(false);

    if (overlayTimerRef.current) {
      clearTimeout(overlayTimerRef.current);
      overlayTimerRef.current = null;
    }

    if (slowTimerRef.current) {
      clearTimeout(slowTimerRef.current);
      slowTimerRef.current = null;
    }

    if (finishTimerRef.current) {
      clearTimeout(finishTimerRef.current);
    }
    finishTimerRef.current = setTimeout(() => {
      setStatus("idle");
      setWidth(0);
      setDuration(0);
    }, 200);

    if (safetyTimerRef.current) {
      clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
  }, []);

  const start = useCallback(() => {
    if (statusRef.current !== "idle") return;

    setStatus("loading");
    setWidth(30);
    setDuration(200);

    if (slowTimerRef.current) {
      clearTimeout(slowTimerRef.current);
    }
    slowTimerRef.current = setTimeout(() => {
      setWidth(85);
      setDuration(8000);
    }, 250);

    if (safetyTimerRef.current) {
      clearTimeout(safetyTimerRef.current);
    }
    safetyTimerRef.current = setTimeout(() => {
      finish();
    }, 15000);

    if (overlayTimerRef.current) {
      clearTimeout(overlayTimerRef.current);
    }
    overlayTimerRef.current = setTimeout(() => {
      if (statusRef.current === "loading" && document.querySelector("[data-nav-skeleton]") === null) {
        setShowOverlay(true);
      }
    }, 350);
  }, [finish]);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      const target = event.target as Element | null;
      const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;

      if (anchor.hasAttribute("data-no-progress")) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;

      let url: URL;
      try {
        url = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }

      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;

      start();
    };

    // links that open something else instead of navigating (the cart icon) opt out with data-no-progress
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [start]);

  useEffect(() => {
    finish();
  }, [pathname, searchString, finish]);

  useEffect(() => {
    return () => {
      if (slowTimerRef.current) clearTimeout(slowTimerRef.current);
      if (safetyTimerRef.current) clearTimeout(safetyTimerRef.current);
      if (finishTimerRef.current) clearTimeout(finishTimerRef.current);
      if (overlayTimerRef.current) clearTimeout(overlayTimerRef.current);
    };
  }, []);

  return (
    <>
      <div
        role="progressbar"
        aria-hidden="true"
        className={`pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px] transition-opacity duration-200 ${
          status === "idle" ? "opacity-0" : "opacity-100"
        }`}
      >
        <div
          className="h-full bg-sky transition-[width] ease-out motion-reduce:transition-none"
          style={{
            width: `${width}%`,
            transitionDuration: `${duration}ms`,
          }}
        />
      </div>
      {showOverlay && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[90] flex items-center justify-center bg-white/60"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- animated svg, as ShopCard uses plain img */}
          <img
            src="/brand/page-loader.svg"
            alt=""
            width={180}
            height={148}
            className="h-auto w-[min(150px,50vw)]"
          />
        </div>
      )}
    </>
  );
}
