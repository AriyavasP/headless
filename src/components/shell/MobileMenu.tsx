"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CloseIcon, MenuIcon } from "@/components/icons";
import type { MenuItem } from "@/config/menu";
import { strings } from "@/config/strings";
import { NavLink } from "./NavLink";

const PANEL_ID = "mobile-menu";

export function MobileMenu({ items }: { items: MenuItem[] }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const hamburger = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  // Closing from the panel's own controls hands focus back to the hamburger.
  function closeAndRestoreFocus() {
    setOpen(false);
    hamburger.current?.focus();
  }

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    closeButton.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") closeAndRestoreFocus();
    }
    document.addEventListener("keydown", onKeyDown);
    // Crossing into the desktop layout hides the wrapper, so the menu must not stay open with the scroll locked.
    const wide = window.matchMedia("(min-width: 1024px)");
    function onWide() {
      if (wide.matches) setOpen(false);
    }
    wide.addEventListener("change", onWide);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      wide.removeEventListener("change", onWide);
    };
  }, [open]);

  return (
    <div className="lg:hidden">
      <button
        ref={hamburger}
        type="button"
        aria-label={strings.menuOpen}
        aria-expanded={open}
        aria-controls={PANEL_ID}
        onClick={() => setOpen((value) => !value)}
        className="flex h-11 w-11 items-center justify-center text-navy"
      >
        <MenuIcon className="h-6 w-6" />
      </button>
      {open && (
        <div id={PANEL_ID} className="absolute left-0 right-0 top-full z-20 border-b border-border bg-white shadow-md">
          <div className="flex justify-end px-4 py-1">
            <button
              ref={closeButton}
              type="button"
              aria-label={strings.menuClose}
              onClick={closeAndRestoreFocus}
              className="flex h-11 w-11 items-center justify-center text-navy"
            >
              <CloseIcon className="h-6 w-6" />
            </button>
          </div>
          {/* A click on any link closes the menu, including a link to the current route (no pathname change). */}
          <ul onClick={(event) => (event.target as HTMLElement).closest("a") && setOpen(false)}>
            {items.map((item) => (
              <li key={item.href} className="border-t border-border">
                <NavLink href={item.href} className="flex min-h-12 items-center px-4 font-medium text-navy">
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
