import Link from "next/link";
import { Suspense } from "react";
import { BRAND_SECTION_COUNT, type BrandSection as BrandConfig } from "@/config/home";
import { loadSection } from "@/lib/loadSection";
import { getWooClient } from "@/lib/woocommerce";
import { toCardProduct } from "@/components/catalogue/ProductCard";
import { ProductCarousel } from "./ProductCarousel";
import { SectionError } from "./SectionError";
import { SectionSkeleton } from "./SectionSkeleton";

async function BrandProducts({ config }: { config: BrandConfig }) {
  const { slug, title } = config;
  const headingId = `brand-${slug}-heading`;
  const result = await loadSection(async () => {
    const page = await getWooClient().listProducts({ brandSlug: slug, page: 1, perPage: BRAND_SECTION_COUNT });
    return page.products;
  });
  if (result.status === "empty") return null;
  if (result.status === "error") return <SectionError title={title} headingId={headingId} />;
  return <ProductCarousel title={title} align="left" products={result.items.map(toCardProduct)} headingId={headingId} />;
}

/** One brand as on the live home page: a wide banner, then the brand's heading and product carousel. */
export function BrandSection({ config }: { config: BrandConfig }) {
  const { banner, href, title } = config;
  return (
    <div className="flex flex-col gap-[21px]">
      <Link href={href} aria-label={`ช้อปเลย ${title}`} className="block">
        {/* eslint-disable-next-line @next/next/no-img-element -- plain img with width/height, as ShopCard */}
        <img
          src={`/home/${banner.file}`}
          alt={banner.alt}
          width={banner.width}
          height={banner.height}
          loading="lazy"
          className="aspect-[2560/850] w-full rounded-xl object-cover"
        />
      </Link>
      <Suspense fallback={<SectionSkeleton title={title} align="left" count={BRAND_SECTION_COUNT} />}>
        <BrandProducts config={config} />
      </Suspense>
    </div>
  );
}
