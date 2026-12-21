"use client";

import { useEffect, useRef } from "react";
import { buildSearchEvent, pushEvent } from "@/lib/analytics/events";

export function SearchEvent({ term }: { term: string }) {
  const lastTerm = useRef<string | null>(null);

  useEffect(() => {
    if (term === "" || lastTerm.current === term) return;
    lastTerm.current = term;
    pushEvent(buildSearchEvent(term));
  }, [term]);

  return null;
}
