import type { Metadata } from "next";
import { ListingPage } from "@/components/catalogue/ListingPage";
import { pageTitle } from "@/config/site";
import { strings } from "@/config/strings";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata(): Promise<Metadata> {
  return { title: pageTitle(strings.allProducts, 1) };
}

export default async function ProductsPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  return (
    <ListingPage
      title={strings.allProducts}
      defaultCategories={[]}
      searchParams={sp}
      trail={[{ label: "หน้าหลัก", href: "/" }, { label: strings.allProducts }]}
    />
  );
}
