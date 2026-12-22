import { strings } from "@/config/strings";

const TruckIcon = () => (
  <svg
    width="17"
    height="17"
    aria-hidden="true"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    viewBox="0 0 24 24"
  >
    <path d="M1 6h13v10H1zM14 9h5l4 4v3h-9" />
    <circle cx="6" cy="18" r="2" />
    <circle cx="18" cy="18" r="2" />
  </svg>
);

const CashIcon = () => (
  <svg
    width="17"
    height="17"
    aria-hidden="true"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    viewBox="0 0 24 24"
  >
    <rect x="2" y="6" width="20" height="12" rx="2" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

const ShieldCheckIcon = () => (
  <svg
    width="17"
    height="17"
    aria-hidden="true"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    viewBox="0 0 24 24"
  >
    <path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z" />
    <path d="M8.5 12l2.5 2.5 4.5-5" />
  </svg>
);

export function TrustStrip() {
  return (
    <div className="flex h-[36px] items-center justify-around gap-2 overflow-hidden whitespace-nowrap bg-sale px-2 text-[13px] font-bold leading-none text-white">
      {strings.trustStrip.map((text, index) => {
        const Icon = index === 0 ? TruckIcon : index === 1 ? CashIcon : ShieldCheckIcon;
        return (
          <span key={text} className="flex items-center gap-1.5">
            <Icon />
            {text}
          </span>
        );
      })}
    </div>
  );
}
