"use client";

import { useState } from "react";
import { strings } from "@/config/strings";
import { RichText } from "./RichText";

// Collapsed shows 4 whole lines (line-clamp) and is clipped at 4 lines + one 12px paragraph gap, so a fifth line never peeks out; the content stays in the DOM while collapsed.
export function CollapsibleHtml({ html, id }: { html: string; id: string }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="mt-4">
      <div id={id} className={`leading-[1.6] ${expanded ? "" : "line-clamp-4 max-h-[calc(6.4em+12px)] overflow-hidden"}`}>
        <RichText html={html} />
      </div>
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={id}
        onClick={() => setExpanded((v) => !v)}
        className="mt-2.5 inline-flex min-h-11 items-center text-base font-semibold text-ink no-underline lg:min-h-6"
      >
        {expanded ? strings.showLess : strings.showMore}
      </button>
    </div>
  );
}
