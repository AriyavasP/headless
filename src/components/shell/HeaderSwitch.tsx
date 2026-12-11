"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { StickyHeader } from "./StickyHeader";

const BACK_LABEL = "ย้อนกลับ";

// The live checkout pages replace the navigation with a bare header: a back arrow and nothing else.
export function HeaderSwitch({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (!pathname.startsWith("/checkout")) return <>{children}</>;

  return (
    <StickyHeader>
      <div className="container-header flex h-[63px] items-center lg:h-[70px]">
        <button
          type="button"
          aria-label={BACK_LABEL}
          onClick={() => window.history.back()}
          className="flex h-11 w-11 items-center justify-center text-navy"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.75">
            <path d="M19 12H5m6-6-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
    </StickyHeader>
  );
}
