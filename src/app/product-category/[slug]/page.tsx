import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { ListingPage } from "@/components/catalogue/ListingPage";
import { pageTitle } from "@/config/site";
import { strings } from "@/config/strings";
import { getWooClient } from "@/lib/woocommerce";

export const dynamic = "force-dynamic";

// One lookup per request, shared by generateMetadata and the page.
const getCategory = cache((slug: string) => getWooClient().getCategoryBySlug(slug));

type Params = Promise<{ slug: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const category = await getCategory(slug);
  return { title: pageTitle(category?.name ?? strings.notFoundHeading, 1) };
}

export default async function CategoryPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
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
