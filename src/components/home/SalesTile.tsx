import Link from "next/link";
import { salesTile } from "@/config/home";
import { strings } from "@/config/strings";
import { LazyVideo } from "./LazyVideo";

/** The red "1577 Sales" box between the two deal carousels: the live looping red video behind white text (flat red with reduced motion). */
export function SalesTile() {
  const { eyebrow, title, text, href } = salesTile;
  return (
    <div className="relative flex aspect-[387/553] items-center justify-center overflow-hidden rounded-[10px] bg-sale text-center text-white">
      <LazyVideo src="/media/sales-bg.mp4" className="absolute inset-0 size-full object-cover motion-reduce:hidden" />
      <div className="relative flex flex-col items-center px-5 py-[30px] lg:px-[30px]">
        <p className="mb-5 text-[12px] font-semibold">{eyebrow}</p>
        <h2 className="mb-[10px] font-head text-[30px] leading-[1.21] font-semibold lg:text-[34px]">{title}</h2>
        <p className="mb-[25px] text-sm">{text}</p>
        <Link
          href={href}
          className="inline-flex h-[50px] w-[200px] items-center justify-center rounded-pill bg-white bg-linear-to-r from-navy to-navy bg-left bg-no-repeat bg-[length:0%_100%] px-[30px] font-head text-base font-semibold text-ink transition-[background-size,color] duration-300 ease-out hover:bg-[length:100%_100%] hover:text-white focus-visible:bg-[length:100%_100%] focus-visible:text-white"
        >
          {strings.heroShop}
        </Link>
      </div>
    </div>
  );
}
