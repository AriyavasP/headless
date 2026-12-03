import type { ReactNode } from "react";

type IconButtonProps = { label: string; icon: ReactNode; badge?: string; hideBelowNav?: boolean };

// Inert by design in this part: focusable and announced as disabled, but no handler.
export function IconButton({ label, icon, badge, hideBelowNav }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-disabled="true"
      aria-label={label}
      className={`relative ${hideBelowNav ? "hidden nav:flex" : "flex"} h-11 w-11 cursor-default items-center justify-center text-navy lg:h-10 lg:w-10`}
    >
      {icon}
      {badge !== undefined && (
        <span
          aria-hidden="true"
          className="absolute right-0 top-0 flex h-[18px] w-[18px] items-center justify-center rounded-pill bg-sky text-[10px] font-semibold text-link"
        >
          {badge}
        </span>
      )}
    </button>
  );
}
