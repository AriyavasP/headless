"use client";

import { useId, useState, type ReactNode } from "react";
import { MinusIcon, PlusIcon } from "@/components/icons";

const headingClass = "font-footer text-md font-semibold leading-[1.21] text-navy";

// Below 1024 px the column is an accordion (closed, as live); from 1024 px it is a plain heading and its content.
export function FooterColumn({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();

  return (
    <section className="border-t border-border lg:border-0">
      <h2 className={`${headingClass} lg:hidden`}>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
          className="flex min-h-[61px] w-full items-center justify-between text-left leading-[1.5]"
        >
          {title}
          {open ? <MinusIcon className="size-5" /> : <PlusIcon className="size-5" />}
        </button>
      </h2>
      <h2 className={`${headingClass} hidden lg:block`}>{title}</h2>
      <div id={id} className={`${open ? "block pb-5" : "hidden"} lg:mt-[25px] lg:block lg:pb-0`}>
        {children}
      </div>
    </section>
  );
}
