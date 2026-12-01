import { strings } from "@/config/strings";
import { formatMoney } from "@/lib/money";
import { getPriceDisplay } from "@/lib/pricing";
import type { Product } from "@/lib/woocommerce/types";

export function PriceView({ product }: { product: Product }) {
  const display = getPriceDisplay(product);

  if (display.kind === "single") {
    return <span className="font-semibold text-navy">{formatMoney(display.price)}</span>;
  }

  return (
    <span className="flex flex-wrap items-baseline gap-x-2">
      <span className="sr-only">{strings.priceSale} </span>
      <span className="font-semibold text-sale">{formatMoney(display.sale)}</span>
      <span className="sr-only"> {strings.priceRegular} </span>
      <del className="text-sm text-muted">{formatMoney(display.regular)}</del>
    </span>
  );
}
