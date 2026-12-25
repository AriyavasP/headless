import type { ReactNode } from "react";

export function Bar({ className }: { className: string }) {
  return <div aria-hidden="true" className={`rounded bg-border animate-pulse motion-reduce:animate-none ${className}`} />;
}

export function SkeletonShell({ children }: { children: ReactNode }) {
  return (
    <div data-nav-skeleton aria-busy="true">
      <p role="status" className="sr-only">กำลังโหลด</p>
      {children}
    </div>
  );
}
