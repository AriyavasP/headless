"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { accountSidebar } from "./nav";

const norm = (p: string) => p.replace(/\/+$/, "") || "/";

// module-level store for pending navigation highlight
let pendingNavigation: { href: string; from: string } | null = null;
const listeners = new Set<() => void>();

function subscribe(callback: () => void) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

function getSnapshot() {
  return pendingNavigation;
}

function getServerSnapshot() {
  return null;
}

function setPendingNavigation(value: { href: string; from: string } | null) {
  pendingNavigation = value;
  listeners.forEach((listener) => listener());
}

function clearPendingNavigation() {
  setPendingNavigation(null);
}

function startPending(pathname: string, href: string) {
  const normalizedHref = norm(href);
  const normalizedPath = norm(pathname);
  if (normalizedHref === normalizedPath) return;
  setPendingNavigation({ href, from: pathname });
}

function usePendingPath(pathname: string): string {
  const pending = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const effectivePath = pending && pathname === pending.from ? pending.href : pathname;

  useEffect(() => {
    if (pending && pathname !== pending.from) {
      clearPendingNavigation();
    }
  }, [pathname, pending]);

  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => {
      if (pending && pathname === pending.from) {
        clearPendingNavigation();
      }
    }, 15000);
    return () => clearTimeout(timer);
  }, [pending, pathname]);

  return effectivePath;
}

export function AccountSidebar() {
  const pathname = usePathname();
  const effectivePath = usePendingPath(pathname);
  const path = norm(effectivePath);
  const isDashboard = path === "/account";

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    startPending(pathname, href);
  };

  return (
    <nav
      aria-label="account"
      className={isDashboard ? "hidden lg:block" : "border-t border-border p-2 lg:border-t-0 lg:p-0"}
    >
      <ul className="grid grid-cols-3 gap-1 lg:flex lg:flex-col lg:grid-cols-none lg:gap-0">
        {accountSidebar.map((l) => {
          const base = norm(l.href);
          // sub pages such as /account/orders/123 keep their section active; the dashboard stays exact
          const on = base === path || (base !== "/account" && path.startsWith(`${base}/`));
          return (
            <li key={l.href} className="min-w-0">
              <Link
                href={l.href}
                onClick={(e) => handleNavClick(e, l.href)}
                aria-current={on ? "page" : undefined}
                className={`flex min-h-11 min-w-0 items-center justify-center rounded-[12px] px-1 text-center text-[14px] leading-tight lg:block lg:rounded-none lg:border-0 lg:border-l-2 lg:px-8 lg:py-3 lg:text-left lg:text-[18px] lg:leading-normal ${on ? "bg-navy text-white lg:border-navy lg:bg-transparent lg:text-navy" : "text-navy hover:bg-page lg:border-transparent lg:hover:bg-transparent lg:hover:text-sky"}`}>
                {l.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
