import Link from "next/link";
import { salesTile } from "@/config/home";
import { strings } from "@/config/strings";

/** The red "1577 Sales" box between the two deal carousels. Live plays a looping red video here; text over a photo would break the contrast rule, so the box is flat brand red. */
export function SalesTile() {
  const { eyebrow, title, text, href } = salesTile;
  return (
    <div className="flex aspect-[100/143] items-center justify-center overflow-hidden rounded-[10px] bg-sale text-center text-white">
      <div className="flex flex-col items-center px-5 py-[30px] lg:px-[30px]">
        <p className="mb-5 text-sm font-semibold">{eyebrow}</p>
        <h2 className="mb-[10px] font-head text-[34px] leading-[1.5] font-semibold">{title}</h2>
        <p className="mb-[25px] text-sm">{text}</p>
        <Link
          href={href}
          className="inline-flex h-[50px] items-center rounded-pill bg-white px-[30px] text-base font-semibold text-navy"
        >
          {strings.heroShop}
        </Link>
      </div>
    </div>
  );
}
