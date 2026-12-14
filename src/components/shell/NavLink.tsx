"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

type NavLinkProps = { href: string; className?: string; children: ReactNode };

export function NavLink({ href, className = "", children }: NavLinkProps) {
  const pathname = usePathname();
  const current = href === "/" ? pathname === "/" : pathname.startsWith(href);
  const base = "relative text-base font-semibold font-head text-navy transition-colors duration-200 hover:text-sky focus-visible:text-sky after:absolute after:inset-x-0 after:-bottom-1 after:h-0.5 after:origin-left after:scale-x-0 after:bg-sky after:transition-transform after:duration-200 after:content-[''] hover:after:scale-x-100 aria-[current=page]:text-sky aria-[current=page]:after:scale-x-100";
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className={[base, className].filter(Boolean).join(" ")}
    >
      {children}
    </Link>
  );
}
