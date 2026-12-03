"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

type NavLinkProps = { href: string; className?: string; markCurrent?: boolean; children: ReactNode };

export function NavLink({ href, className = "", markCurrent = true, children }: NavLinkProps) {
  const pathname = usePathname();
  const current = markCurrent && pathname === href;
  const base = "text-base font-semibold font-head text-navy hover:underline underline-offset-4";
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className={[base, current && "underline", className].filter(Boolean).join(" ")}
    >
      {children}
    </Link>
  );
}
