"use client";

import { useEffect, useState } from "react";
import { Kanit } from "next/font/google";
import { strings } from "@/config/strings";

const kanit = Kanit({ subsets: ["thai", "latin"], weight: ["500", "700"], display: "swap", preload: false });

const OUTLINE = "drop-shadow(1px 0 0 #0f2942) drop-shadow(-1px 0 0 #0f2942) drop-shadow(0 1px 0 #0f2942) drop-shadow(0 -1px 0 #0f2942) drop-shadow(4px 4px 0 rgba(15,41,66,0.9))";
const OUTLINE_SMALL = "drop-shadow(1px 0 0 #0f2942) drop-shadow(-1px 0 0 #0f2942) drop-shadow(0 1px 0 #0f2942) drop-shadow(0 -1px 0 #0f2942) drop-shadow(3px 3px 0 rgba(15,41,66,0.9))";

export function TrustStrip() {
  const [scrolled, setScrolled] = useState(false);
  const [pinnedOpen, setPinnedOpen] = useState(false);
  const [dismissed, setDismissed] = useState<boolean | null>(null);
  const expanded = !scrolled || pinnedOpen;

  useEffect(() => {
    const handler = () => {
      const y = window.scrollY;
      setScrolled(y > 120);
      if (y <= 120) setPinnedOpen(false);
    };
    handler();
    window.addEventListener("scroll", handler, { passive: true });
    return () => window.removeEventListener("scroll", handler);
  }, []);

  useEffect(() => {
    try {
      setDismissed(window.sessionStorage.getItem("trust-ticket-dismissed") === "1");
    } catch {
      setDismissed(false);
    }
  }, []);

  function close() {
    setDismissed(true);
    try {
      window.sessionStorage.setItem("trust-ticket-dismissed", "1");
    } catch {}
  }

  if (dismissed !== false) return null;

  return (
    <div
      className={`fixed z-50 transition-[bottom,right,transform] duration-300 motion-reduce:transition-none ${
        expanded ? "right-10 bottom-[104px]" : "right-8 bottom-[84px]"
      }`}
      style={
        expanded
          ? { transform: "rotate(-12deg)" }
          : { transform: "rotate(0deg)" }
      }
    >
      <button
        type="button"
        onClick={() => setPinnedOpen((v) => !v)}
        aria-label={[strings.trustStrip[2], strings.trustStrip[0], strings.trustStrip[1]].join(", ")}
        aria-expanded={expanded}
        className={`block border-0 bg-transparent p-0 text-left text-[#0f2942] ${kanit.className}`}
        style={
          expanded
            ? { filter: OUTLINE }
            : { filter: OUTLINE_SMALL }
        }
      >
        {expanded ? (
          <span
            key="open"
            className="flex overflow-hidden rounded-[6px]"
            style={{
              WebkitMask:
                "radial-gradient(circle 7px at 153px 0, #0000 97%, #000), radial-gradient(circle 7px at 153px 100%, #0000 97%, #000)",
              WebkitMaskComposite: "source-in",
              maskComposite: "intersect",
            }}
          >
            <span className="flex w-[150px] flex-col justify-center bg-[#fffbf1] py-2 pl-3.5 pr-3">
              <span className="block text-[36px] [font-weight:700] leading-none tracking-[-0.5px]">
                {strings.trustStripGenuineTop}
              </span>
              <span className="mt-[3px] block text-[16px] [font-weight:500] leading-[1.1]">
                {strings.trustStripGenuineBottom}
              </span>
            </span>
            <span
              aria-hidden="true"
              className="block w-[6px] shrink-0 bg-[#fffbf1]"
              style={{
                backgroundImage:
                  "radial-gradient(circle, rgba(15,41,66,0.55) 1.3px, transparent 1.7px)",
                backgroundSize: "6px 8px",
                backgroundRepeat: "repeat-y",
                backgroundPosition: "center 10px",
              }}
            />
            <span className="flex w-[118px] flex-col items-center justify-center bg-[#64ccdb] px-1.5 py-2 text-center">
              <span className="block text-[24px] [font-weight:700] leading-none">
                {strings.trustStrip[0]}
              </span>
              <span aria-hidden="true" className="my-1.5 block h-px w-full bg-[#0f2942]/25" />
              <span className="block whitespace-nowrap text-[14px] [font-weight:500] leading-[1.1]">
                {strings.trustStrip[1]}
              </span>
            </span>
          </span>
        ) : (
          <span
            key="closed"
            className="flex flex-col gap-[5px] rounded-[6px] bg-[#64ccdb] px-[9px] py-2 text-center text-[12px] [font-weight:700] leading-none"
            style={{
              WebkitMask:
                "radial-gradient(circle 4px at 0 50%, #0000 97%, #000), radial-gradient(circle 4px at 100% 50%, #0000 97%, #000)",
              WebkitMaskComposite: "source-in",
              maskComposite: "intersect",
            }}
          >
            <span>{strings.trustStripGenuineTop}</span>
            <span aria-hidden="true" className="block h-px bg-[#0f2942]/30" />
            <span>{strings.trustStrip[0]}</span>
            <span aria-hidden="true" className="block h-px bg-[#0f2942]/30" />
            <span>{strings.trustStripCod}</span>
          </span>
        )}
      </button>
      <button
        type="button"
        onClick={close}
        aria-label={strings.trustStripClose}
        className="absolute -left-2.5 -top-2.5 z-10 flex size-6 items-center justify-center rounded-full border border-[#0f2942] bg-[#0f2942] text-white shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f2942]"
      >
        <svg
          width="10"
          height="10"
          viewBox="0 0 10 10"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.6}
          strokeLinecap="round"
        >
          <path d="M1.5 1.5l7 7M8.5 1.5l-7 7" />
        </svg>
      </button>
    </div>
  );
}
