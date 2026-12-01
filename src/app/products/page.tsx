import type { Metadata } from "next";
import { ListingPage } from "@/components/catalogue/ListingPage";
import { pageTitle } from "@/config/site";
import { strings } from "@/config/strings";
import { parsePageParam } from "@/lib/pagination";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ page?: string | string[] }>;

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const sp = await searchParams;
  return { title: pageTitle(strings.allProducts, parsePageParam(sp.page) ?? 1) };
}

export default async function ProductsPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  return <ListingPage title={strings.allProducts} basePath="/products/" rawPage={sp.page} />;
}
