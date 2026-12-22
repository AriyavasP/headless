"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { strings } from "@/config/strings";
import { isPopupDismissed, parsePopup, rememberPopupDismissed, type PromoPopupData } from "@/lib/popup";

const SHOW_DELAY_MS = 1000;

/**
 * The announcement popup on the home page. The shop owner turns it on and picks the image in WordPress; this reads it
 * after the page has loaded (so the home page stays cached), opens it once per visit, and closes with the button,
 * a click outside the image, or Escape. Nothing shows when it is off, fails to load, or was already closed.
 */
export function PromoPopup() {
  const [popup, setPopup] = useState<PromoPopupData | null>(null);
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const linkRef = useRef<HTMLAnchorElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    (async () => {
      try {
        const res = await fetch("/api/popup/");
        if (!res.ok) return;
        const data: unknown = await res.json();
        const parsed = parsePopup(typeof data === "object" && data !== null ? (data as { popup?: unknown }).popup : null);
        if (!parsed || cancelled || isPopupDismissed(parsed.id)) return;
        setPopup(parsed);
        timer = setTimeout(() => {
          if (!cancelled) setOpen(true);
        }, SHOW_DELAY_MS);
      } catch {
        // no popup is the safe answer to any failure
      }
    })();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, []);

  const close = useCallback(() => {
    if (popup) rememberPopupDismissed(popup.id);
    setOpen(false);
  }, [popup]);

  // While open: keep the page behind from scrolling, move focus in, give it back on close.
  useEffect(() => {
    if (!open) return;
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      returnFocus.current?.focus?.();
    };
  }, [open]);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.stopPropagation();
      close();
      return;
    }
    if (event.key !== "Tab") return;
    // two controls inside: keep Tab and Shift+Tab between them
    const first = closeRef.current;
    const last = linkRef.current;
    if (!first || !last) return;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  if (!popup || !open) return null;

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/70 p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
      onKeyDown={onKeyDown}
    >
      <div data-promo-popup role="dialog" aria-modal="true" aria-label={popup.alt || strings.popupLabel} className="relative w-full max-w-[920px]">
        {/* the close button comes first in the page order so Tab and Shift+Tab cycle close, image, close */}
        <button
          ref={closeRef}
          type="button"
          onClick={close}
          aria-label={strings.popupClose}
          className="absolute -top-3 -right-1 flex size-10 items-center justify-center rounded-full border border-navy bg-white text-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white md:-right-3"
        >
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
            <path d="M2 2l10 10M12 2L2 12" />
          </svg>
        </button>
        <Link ref={linkRef} href={popup.link} onClick={close} className="block rounded-[12px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
          {/* eslint-disable-next-line @next/next/no-img-element -- the owner's image from WordPress, shown whole */}
          <img
            src={popup.imageUrl}
            alt={popup.alt}
            width={popup.width}
            height={popup.height}
            className="mx-auto block h-auto max-h-[calc(100dvh-5rem)] w-auto max-w-full rounded-[12px] bg-white object-contain"
          />
        </Link>
      </div>
    </div>
  );
}
