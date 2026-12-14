import { Suspense } from "react";
import { PROMO_COUNT, promoSections } from "@/config/home";
import { loadSection } from "@/lib/loadSection";
import { getWooClient } from "@/lib/woocommerce";
import { toCardProduct } from "@/components/catalogue/ProductCard";
import { DealCarousel } from "./DealCarousel";
import { SalesTile } from "./SalesTile";

/** Holds a deal carousel's size while its products load: one card (two at 360), then the 15 px + 25 px dots row. */
function DealSkeleton() {
  const card = "w-[calc((100%-15px)/2)] shrink-0 md:w-full";
  return (
    <div aria-hidden="true" className="flex min-w-0 animate-pulse gap-[15px] overflow-hidden motion-reduce:animate-none md:gap-0">
      {[0, 1].map((i) => (
        <div key={i} className={`${card} ${i === 1 ? "md:hidden" : ""}`}>
          <div className="aspect-square rounded-2xl bg-border" />
          <div className="mt-[10px] h-[45px]" />
          <div className="mt-[10px] h-[26px]" />
          <div className="h-10" />
        </div>
      ))}
    </div>
  );
}

async function Deals({ slug, label }: { slug: string; label: string }) {
  const result = await loadSection(async () => {
    const page = await getWooClient().listProducts({ categorySlug: slug, orderby: "date-asc", page: 1, perPage: PROMO_COUNT });
    return page.products;
  });
  if (result.status !== "ok") return <div aria-hidden="true" />;
  return <DealCarousel label={label} products={result.items.map(toCardProduct)} />;
}

/** Live order: deal carousel, red sales tile, deal carousel; at 360 the tile comes first. The tile never waits for data. */
export function PromoSection() {
  const [first, second] = promoSections;
  return (
    <section aria-label="โปรโมชั่นพิเศษ" className="grid grid-cols-1 gap-[30px] lg:grid-cols-3">
      <Suspense fallback={<DealSkeleton />}>
        <Deals slug={first.slug} label={first.label} />
      </Suspense>
      <div className="order-first lg:order-none">
        <SalesTile />
      </div>
      <Suspense fallback={<DealSkeleton />}>
        <Deals slug={second.slug} label={second.label} />
      </Suspense>
    </section>
  );
}
