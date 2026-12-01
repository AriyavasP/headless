import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ListingPage } from "@/components/catalogue/ListingPage";
import { pageTitle } from "@/config/site";
import { strings } from "@/config/strings";
import { parsePageParam } from "@/lib/pagination";
import { getWooClient } from "@/lib/woocommerce";

export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;
type SearchParams = Promise<{ page?: string | string[] }>;

export async function generateMetadata({ params, searchParams }: { params: Params; searchParams: SearchParams }): Promise<Metadata> {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const category = await getWooClient().getCategoryBySlug(slug);
  return { title: pageTitle(category?.name ?? strings.notFoundHeading, parsePageParam(sp.page) ?? 1) };
}

export default async function CategoryPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const category = await getWooClient().getCategoryBySlug(slug);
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
