import { strings } from "@/config/strings";

const NOTE_ID = "purchase-unavailable";

const base =
  "inline-flex min-h-12 w-full cursor-default items-center justify-center rounded-pill px-6 text-base font-semibold sm:flex-1";

// Inert by design in this part: focusable and announced as disabled, but no handler.
export function ProductActions() {
  return (
    <div className="mt-4">
      <div className="flex flex-col gap-4 sm:flex-row">
        <button type="button" aria-disabled="true" aria-describedby={NOTE_ID} className={`${base} bg-navy text-white`}>
          {strings.addToCart}
        </button>
        <button type="button" aria-disabled="true" aria-describedby={NOTE_ID} className={`${base} bg-sky text-navy`}>
          {strings.buyNow}
        </button>
      </div>
      <p id={NOTE_ID} className="mt-3 text-sm text-muted">
        {strings.purchaseUnavailable}
      </p>
    </div>
  );
}
