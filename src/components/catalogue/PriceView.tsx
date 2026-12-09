import { strings } from "@/config/strings";
import { formatMoney } from "@/lib/money";
import { getPriceDisplay, type PricedProduct } from "@/lib/pricing";

type Props = { product: PricedProduct; className?: string; size?: "card" | "detail"; align?: "center" | "start" };

export function PriceView({ product, className, size = "card", align = "center" }: Props) {
  const display = getPriceDisplay(product);
  const extra = className ? ` ${className}` : "";
  const detail = size === "detail";

  if (display.kind === "single") {
    return <span className={`font-semibold text-navy${extra}`}>{formatMoney(display.price)}</span>;
  }

  return (
    <span className={`flex flex-wrap items-baseline gap-x-[5px] ${detail || align === "start" ? "" : "justify-center"}${extra}`}>
      <span className="sr-only">{strings.priceSale} </span>
      <span className={`font-semibold text-sale ${detail ? "text-price leading-normal lg:text-price-lg" : ""}`}>{formatMoney(display.sale)}</span>
      <span className="sr-only"> {strings.priceRegular} </span>
      <del className={`text-muted line-through ${detail ? "text-[18px]" : ""}`}>{formatMoney(display.regular)}</del>
    </span>
  );
}
