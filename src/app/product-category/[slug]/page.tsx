import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { ListingPage } from "@/components/catalogue/ListingPage";
import { REDEEM_CATEGORY_SLUG } from "@/config/home";
import { pageTitle } from "@/config/site";
import { strings } from "@/config/strings";
import { getWooClient } from "@/lib/woocommerce";

export const dynamic = "force-dynamic";

// One lookup per request, shared by generateMetadata and the page.
const getCategory = cache((slug: string) => getWooClient().getCategoryBySlug(slug));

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
  const category = slug === REDEEM_CATEGORY_SLUG ? null : await getCategory(slug);
  if (!category) {
    return { title: pageTitle(strings.notFoundHeading, 1) };
  }
  const rawQuery = sp.q;
  const query = Array.isArray(rawQuery) ? rawQuery[0] : rawQuery;
  const hasQuery = typeof query === "string" && query.trim() !== "";
  return {
    title: pageTitle(category.name, 1),
    description: `เลือกซื้อสินค้าในหมวดหมู่ ${category.name} จาก 1577shop`,
    alternates: { canonical: `/product-category/${category.slug}/` },
    ...(hasQuery ? { robots: { index: false } } : {}),
  };
}

export default async function CategoryPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  if (slug === REDEEM_CATEGORY_SLUG) notFound();
  const category = await getCategory(slug);
  if (!category) notFound();
  return (
    <ListingPage
      title={category.name}
      defaultCategories={[slug]}
      searchParams={sp}
      trail={[{ label: "หน้าหลัก", href: "/" }, { label: category.name }]}
    />
  );
}
