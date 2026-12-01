import { strings } from "@/config/strings";
import { formatMoney } from "@/lib/money";
import { getPriceDisplay } from "@/lib/pricing";
import type { Product } from "@/lib/woocommerce/types";

type Props = { product: Product; className?: string; size?: "card" | "detail" };

export function PriceView({ product, className, size = "card" }: Props) {
  const display = getPriceDisplay(product);
  const extra = className ? ` ${className}` : "";
  const detail = size === "detail";

  if (display.kind === "single") {
    return <span className={`font-semibold text-navy${extra}`}>{formatMoney(display.price)}</span>;
  }

  return (
    <span className={`flex flex-wrap items-baseline gap-x-[5px] ${detail ? "" : "justify-center"}${extra}`}>
      <span className="sr-only">{strings.priceSale} </span>
      <span className={`font-semibold text-sale ${detail ? "text-price leading-normal lg:text-price-lg" : ""}`}>{formatMoney(display.sale)}</span>
      <span className="sr-only"> {strings.priceRegular} </span>
      <del className={`text-muted line-through ${detail ? "text-[18px]" : ""}`}>{formatMoney(display.regular)}</del>
    </span>
  );
}
