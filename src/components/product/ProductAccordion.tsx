"use client";

import { useId, useState } from "react";
import type { ReactNode } from "react";

type ProductAccordionProps = {
  title: string;
  children: ReactNode;
  defaultOpen?: boolean;
};

export function ProductAccordion({ title, children, defaultOpen = false }: ProductAccordionProps) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  const buttonId = `${id}-button`;
  const panelId = `${id}-panel`;

  return (
    <section className="border-y border-border">
      <button
        type="button"
        id={buttonId}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center justify-between py-5 font-head text-md font-semibold text-navy"
      >
        <span>{title}</span>
        {open ? (
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none" className="shrink-0">
            <path d="M1 7h12" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
          </svg>
        ) : (
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none" className="shrink-0">
            <path d="M7 1v12M1 7h12" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
          </svg>
        )}
      </button>
      <div
        className={`grid transition-[grid-template-rows,visibility] duration-300 ease-out motion-reduce:transition-none ${
          open ? "visible grid-rows-[1fr]" : "invisible grid-rows-[0fr]"
        }`}
      >
        <div
          id={panelId}
          role="region"
          aria-labelledby={buttonId}
          inert={!open}
          className="min-h-0 overflow-hidden"
        >
          <div className="pb-5">{children}</div>
        </div>
      </div>
    </section>
  );
}
