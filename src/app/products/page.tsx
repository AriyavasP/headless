import type { Metadata } from "next";
import { ListingPage } from "@/components/catalogue/ListingPage";
import { pageTitle } from "@/config/site";
import { strings } from "@/config/strings";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({
  searchParams,
}: {
  searchParams: SearchParams;
}): Promise<Metadata> {
  const sp = await searchParams;
  const rawQuery = sp.q;
  const query = Array.isArray(rawQuery) ? rawQuery[0] : rawQuery;
  const hasQuery = typeof query === "string" && query.trim() !== "";
  return {
    title: pageTitle(strings.allProducts, 1),
    description: "เลือกซื้อสินค้าทั้งหมดจาก 1577shop พร้อมโปรโมชั่นและจัดส่งทั่วประเทศ",
    alternates: { canonical: "/products/" },
    ...(hasQuery ? { robots: { index: false } } : {}),
  };
}

export default async function ProductsPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  return (
    <ListingPage
      title={strings.allProducts}
      defaultCategories={[]}
      searchParams={sp}
      trail={[{ label: "หน้าหลัก", href: "/" }, { label: "สินค้า" }]}
    />
  );
}
