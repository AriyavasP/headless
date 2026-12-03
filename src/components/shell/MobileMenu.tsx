"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { CloseIcon, MenuIcon } from "@/components/icons";
import type { MenuItem } from "@/config/menu";
import { strings } from "@/config/strings";
import { NavLink } from "./NavLink";

const PANEL_ID = "mobile-menu";
const TITLE_ID = "mobile-menu-title";

export function MobileMenu({ items }: { items: MenuItem[] }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const hamburger = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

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
    const wide = window.matchMedia("(min-width: 75rem)");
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

  // Focus wraps inside the dialog: Tab on the last link goes to the close button,
  // Shift+Tab on the close button goes to the last link (AC-024).
  function onPanelKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Tab") return;
    const focusable = panel.current?.querySelectorAll<HTMLElement>("a[href], button");
    if (!focusable || focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <div className="nav:hidden">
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
        <div className="fixed inset-0 z-40">
          <div aria-hidden="true" onClick={closeAndRestoreFocus} className="absolute inset-0 bg-navy opacity-50" />
          <div
            ref={panel}
            id={PANEL_ID}
            role="dialog"
            aria-modal="true"
            aria-labelledby={TITLE_ID}
            onKeyDown={onPanelKeyDown}
            className="absolute left-0 top-0 h-full w-[min(320px,85vw)] overflow-y-auto bg-white motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-out motion-safe:starting:-translate-x-full"
          >
            <div className="on-navy flex items-center justify-between bg-navy px-[30px] py-[15px]">
              <h2 id={TITLE_ID} className="text-base font-semibold text-white">
                {strings.menuTitle}
              </h2>
              <button
                ref={closeButton}
                type="button"
                aria-label={strings.menuClose}
                onClick={closeAndRestoreFocus}
                className="flex h-11 w-11 items-center justify-center text-white"
              >
                <CloseIcon className="h-6 w-6" />
              </button>
            </div>
            {/* A click on any link closes the menu, including a link to the current route (no pathname change). */}
            <ul onClick={(event) => (event.target as HTMLElement).closest("a") && setOpen(false)}>
              {items.map((item, i) => (
                <li key={item.label} className="border-t border-border">
                  <NavLink
                    href={item.href}
                    markCurrent={items.findIndex((other) => other.href === item.href) === i}
                    className="flex min-h-12 items-center px-4"
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
