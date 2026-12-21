import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { ListingPage } from "@/components/catalogue/ListingPage";
import { parseListingState } from "@/components/catalogue/listing-params";
import { pageTitle } from "@/config/site";
import { strings } from "@/config/strings";
import { getWooClient } from "@/lib/woocommerce";

export const dynamic = "force-dynamic";

// One lookup per request, shared by generateMetadata and the page.
const listBrands = cache(() => getWooClient().listBrands());
const getBrand = cache(async (slug: string) => {
  const brands = await listBrands();
  return brands.find((brand) => brand.slug === slug);
});

type Params = Promise<{ slug: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}): Promise<Metadata> {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const brand = await getBrand(slug);
  if (!brand) {
    return { title: pageTitle(strings.notFoundHeading, 1) };
  }
  const rawQuery = sp.q;
  const query = Array.isArray(rawQuery) ? rawQuery[0] : rawQuery;
  const hasQuery = typeof query === "string" && query.trim() !== "";
  return {
    title: pageTitle(brand.name, 1),
    description: `เลือกซื้อสินค้าแบรนด์ ${brand.name} จาก 1577shop`,
    alternates: { canonical: `/product-brand/${brand.slug}/` },
    ...(hasQuery ? { robots: { index: false } } : {}),
  };
}

export default async function BrandPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const brand = await getBrand(slug);
  if (!brand) notFound();
  const effectiveSearchParams =
    parseListingState(sp, []).brands.length > 0 ? sp : { ...sp, brands: slug };
  return (
    <ListingPage
      title={brand.name}
      defaultCategories={[]}
      searchParams={effectiveSearchParams}
      trail={[{ label: "หน้าหลัก", href: "/" }, { label: brand.name }]}
    />
  );
}
