import type { Metadata } from "next";
import { ListingPage } from "@/components/catalogue/ListingPage";
import { pageTitle } from "@/config/site";
import { strings } from "@/config/strings";
import { parsePageParam } from "@/lib/pagination";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ page?: string | string[] }>;

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const sp = await searchParams;
  const page = parsePageParam(sp.page);
  return { title: page === null ? pageTitle(strings.notFoundHeading, 1) : pageTitle(strings.allProducts, page) };
}

export default async function ProductsPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  return <ListingPage title={strings.allProducts} basePath="/products/" rawPage={sp.page} />;
}
