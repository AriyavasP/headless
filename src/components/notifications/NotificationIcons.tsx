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

const systemSeverityClass: Record<"info" | "warning" | "critical", string> = {
  info: "border-slate-edge text-slate-ink",
  warning: "border-warn text-warn-ink",
  critical: "border-sale text-sale",
};

const PARCEL =
  "M12 3L20 7.5V16.5L12 21L4 16.5V7.5Z M4 7.5L12 12L20 7.5 M12 12V21 M8 5.25L16 9.75";

function renderGlyph(type: NotificationItem["type"]) {
  switch (type) {
    case "payment_success":
      return (
        <>
          <path d="M6 6V18" />
          <path d="M6 6H10C12.3 6 13.3 7.2 13.3 9C13.3 10.8 12.3 12 10 12H6" />
          <path d="M10 12C12.6 12 13.8 13.2 13.8 15C13.8 16.8 12.6 18 10 18H6" />
          <path d="M9.5 3V21" />
          <path d="M8 3H11" />
          <path d="M8 21H11" />
          <path d="M15.5 17L17.3 18.8L20.5 15.6" />
        </>
      );
    case "order_received":
      return (
        <>
          <g transform="translate(-1.5 -2) scale(0.82)">
            <path d={PARCEL} />
          </g>
          <path d="M14.5 18.5L17 21L21.5 16" strokeWidth="2" />
        </>
      );
    case "shipped":
      return (
        <>
          <g transform="translate(4.5 2.4) scale(0.78)">
            <path d={PARCEL} />
          </g>
          <path d="M1.5 9H5 M1.5 12.5H5 M1.5 16H5" />
        </>
      );
    case "processing":
      return (
        <>
          <g transform="translate(2.4 0) scale(0.8)">
            <path d={PARCEL} />
          </g>
          <circle cx="7" cy="21.5" r="1.1" fill="currentColor" stroke="none" />
          <circle cx="12" cy="21.5" r="1.1" fill="currentColor" stroke="none" />
          <circle cx="17" cy="21.5" r="1.1" fill="currentColor" stroke="none" />
        </>
      );
    case "cancelled":
      return (
        <>
          <path d={PARCEL} />
          <path d="M3.5 20.5L20.5 3.5" strokeWidth="2.4" />
        </>
      );
    case "refunded":
      return (
        <>
          <path d="M10 7V18" />
          <path d="M10 7H14C16.3 7 17.3 8.2 17.3 10C17.3 11.8 16.3 13 14 13H10" />
          <path d="M14 13C16.6 13 17.8 14.2 17.8 16C17.8 17.8 16.6 19 14 19H10" />
          <path d="M13.5 4V21" />
          <path d="M12 4H15" />
          <path d="M12 21H15" />
          <path d="M8 5.5A3 3 0 1 0 5 8.5" />
          <path d="M5 8.5L3.5 7.5" />
          <path d="M5 8.5L3.5 9.5" />
        </>
      );
    case "campaign_new":
      return (
        <>
          <path d="M3 12.5V4H11.5L21 13.5L12.5 22Z" />
          <circle cx="7.5" cy="8.5" r="1.4" />
          <path d="M18 2.5V7 M15.75 4.75H20.25" strokeWidth="1.5" />
        </>
      );
    case "campaign_ending":
      return (
        <>
          <path d="M6 3H18" />
          <path d="M6 21H18" />
          <path d="M7 3V6.5L12 12L7 17.5V21" />
          <path d="M17 3V6.5L12 12L17 17.5V21" />
        </>
      );
    case "coupon":
      return (
        <>
          <path d="M3 7H21V10.2A1.8 1.8 0 0 0 21 13.8V17H3V13.8A1.8 1.8 0 0 0 3 10.2Z" />
          <path d="M15 7V17" strokeDasharray="2 2" />
          <path d="M6.5 10.5H11.5" />
          <path d="M6.5 13.5H10" />
        </>
      );
    case "system_maintenance":
      return (
        <path d="M16.4 4.603A4 4 0 0 0 11.776 9.96L4.369 17.369L6.631 19.631L14.04 12.224A4 4 0 0 0 19.398 7.6L17.644 8.005A2.2 2.2 0 1 1 15.995 6.356Z" />
      );
    case "system_security":
      return (
        <>
          <path d="M12 3L19 6V11C19 15.5 16 19 12 21C8 19 5 15.5 5 11V6L12 3Z" />
          <circle cx="12" cy="10" r="2" />
          <path d="M12 12V15.5" />
        </>
      );
    case "system_update":
      return (
        <path d="M12 16V4 M7 9L12 4L17 9 M4 15V20H20V15" />
      );
    default:
      return null;
  }
}

export function TypeIcon({
  type,
  className,
  severity = "info",
}: {
  type: NotificationItem["type"];
  className?: string;
  severity?: "info" | "warning" | "critical";
}) {
  const base = "inline-flex h-9 w-9 items-center justify-center";
  const glyph = renderGlyph(type);

  if (type === "campaign_new" || type === "campaign_ending" || type === "coupon") {
    return (
      <span className={`${base} ${className ?? ""}`}>
        <svg
          viewBox="0 0 36 36"
          className="h-9 w-9 text-sale-badge"
          aria-hidden="true"
        >
          <path
            d="M7 0H29A7 7 0 0 1 36 7V14A4 4 0 0 0 36 22V29A7 7 0 0 1 29 36H7A7 7 0 0 1 0 29V22A4 4 0 0 0 0 14V7A7 7 0 0 1 7 0Z"
            fill="currentColor"
          />
          <g
            transform="translate(8 8) scale(0.833333)"
            className="text-white"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="butt"
            strokeLinejoin="miter"
          >
            {glyph}
          </g>
        </svg>
      </span>
    );
  }

  if (
    type === "system_maintenance" ||
    type === "system_security" ||
    type === "system_update"
  ) {
    return (
      <span
        className={`${base} rounded-[7px] border-[1.5px] ${systemSeverityClass[severity]} ${className ?? ""}`}
      >
        <svg
          viewBox="0 0 24 24"
          className="h-5 w-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="butt"
          strokeLinejoin="miter"
          aria-hidden="true"
        >
          {glyph}
        </svg>
      </span>
    );
  }

  return (
    <span className={`${base} rounded-[7px] bg-navy text-white ${className ?? ""}`}>
      <svg
        viewBox="0 0 24 24"
        className="h-5 w-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="butt"
        strokeLinejoin="miter"
        aria-hidden="true"
      >
        {glyph}
      </svg>
    </span>
  );
}
