import type { ReactNode } from "react";

type IconButtonProps = { label: string; icon: ReactNode; badge?: string };

// Inert by design in this part: focusable and announced as disabled, but no handler.
export function IconButton({ label, icon, badge }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-disabled="true"
      aria-label={label}
      className="relative flex h-11 w-11 cursor-default items-center justify-center text-navy lg:h-10 lg:w-10"
    >
      {icon}
      {badge !== undefined && (
        <span
          aria-hidden="true"
          className="absolute right-0 top-0 flex h-5 min-w-5 items-center justify-center rounded-pill bg-sky px-1 text-xs font-semibold text-navy"
        >
          {badge}
        </span>
      )}
    </button>
  );
}
