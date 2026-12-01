"use client";

import { useState } from "react";
import { strings } from "@/config/strings";
import { RichText } from "./RichText";

// 4 lines at line-height 1.6 (the 16 px body size), so 6.4em; the content stays in the DOM while collapsed.
export function CollapsibleHtml({ html, id }: { html: string; id: string }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="mt-4">
      <div id={id} className={`leading-[1.6] ${expanded ? "" : "max-h-[6.4em] overflow-hidden"}`}>
        <RichText html={html} />
      </div>
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={id}
        onClick={() => setExpanded((v) => !v)}
        className="inline-flex min-h-11 items-center text-navy underline"
      >
        {expanded ? strings.showLess : strings.showMore}
      </button>
    </div>
  );
}
