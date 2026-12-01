import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { ListingPage } from "@/components/catalogue/ListingPage";
import { pageTitle } from "@/config/site";
import { strings } from "@/config/strings";
import { parsePageParam } from "@/lib/pagination";
import { getWooClient } from "@/lib/woocommerce";

export const dynamic = "force-dynamic";

// One lookup per request, shared by generateMetadata and the page.
const getCategory = cache((slug: string) => getWooClient().getCategoryBySlug(slug));

type Params = Promise<{ slug: string }>;
type SearchParams = Promise<{ page?: string | string[] }>;

export async function generateMetadata({ params, searchParams }: { params: Params; searchParams: SearchParams }): Promise<Metadata> {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const page = parsePageParam(sp.page);
  if (page === null) return { title: pageTitle(strings.notFoundHeading, 1) };
  const category = await getCategory(slug);
  return { title: pageTitle(category?.name ?? strings.notFoundHeading, page) };
}

export default async function CategoryPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const category = await getCategory(slug);
  if (!category) notFound();
  return (
    <ListingPage
      title={category.name}
      categorySlug={slug}
      basePath={"/product-category/" + slug + "/"}
      rawPage={sp.page}
    />
  );
}
