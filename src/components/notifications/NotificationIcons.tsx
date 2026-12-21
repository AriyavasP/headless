import type { NotificationItem } from "@/lib/notifications/backend";

export function BellIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
    </svg>
  );
}

export function TypeIcon({ type, className }: { type: NotificationItem["type"]; className?: string }) {
  const common = "h-9 w-9 rounded-full flex items-center justify-center";
  switch (type) {
    case "shipped":
      return (
        <span className={`${common} bg-navy text-white ${className ?? ""}`}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-5 w-5" aria-hidden="true">
            <path d="M1 3h15v13H1z" />
            <path d="M16 8h4l3 3v5h-7V8z" />
            <circle cx="5.5" cy="18.5" r="2.5" />
            <circle cx="18.5" cy="18.5" r="2.5" />
          </svg>
        </span>
      );
    case "payment_success":
    case "order_received":
      return (
        <span className={`${common} bg-applied-soft text-applied-ink ${className ?? ""}`}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-5 w-5" aria-hidden="true">
            <path d="M20 6L9 17l-5-5" />
          </svg>
        </span>
      );
    case "refunded":
      return (
        <span className={`${common} bg-slate-bg text-slate-ink ${className ?? ""}`}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-5 w-5" aria-hidden="true">
            <path d="M19 12H5" />
            <path d="M12 19l-7-7 7-7" />
          </svg>
        </span>
      );
    case "cancelled":
      return (
        <span className={`${common} bg-light-grey text-icon-grey ${className ?? ""}`}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-5 w-5" aria-hidden="true">
            <path d="M18 6L6 18" />
            <path d="M6 6l12 12" />
          </svg>
        </span>
      );
    case "processing":
      return (
        <span className={`${common} bg-light-grey text-navy ${className ?? ""}`}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-5 w-5" aria-hidden="true">
            <circle cx="12" cy="12" r="10" />
            <path d="M12 6v6l4 2" />
          </svg>
        </span>
      );
  }
}
