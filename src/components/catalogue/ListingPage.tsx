import { notFound } from "next/navigation";
import { PAGE_SIZE } from "@/config/site";
import { resultsLine, strings } from "@/config/strings";
import { parsePageParam } from "@/lib/pagination";
import { getWooClient } from "@/lib/woocommerce";
import { EmptyState } from "./EmptyState";
import { Pagination } from "./Pagination";
import { ProductCard } from "./ProductCard";

type Props = {
  title: string;
  basePath: string;
  categorySlug?: string;
  rawPage: string | string[] | undefined;
};

export async function ListingPage({ title, basePath, categorySlug, rawPage }: Props) {
  const page = parsePageParam(rawPage);
  if (page === null) notFound();

  const client = getWooClient();

  const { products, total, totalPages } = await client.listProducts({ categorySlug, page, perPage: PAGE_SIZE });

  if (total === 0 && page > 1) notFound();
  if (total > 0 && page > totalPages) notFound();

  if (total === 0) {
    return (
      <EmptyState
        title={strings.emptyHeading}
        message={strings.emptyMessage}
        linkLabel={strings.allProducts}
        href="/products/"
      />
    );
  }

  return (
    <div className="container-page">
      <div className="pt-[60px] pb-2.5 text-center lg:pt-20">
        <h1 className="text-title font-semibold text-navy">{title}</h1>
        <p className="text-sm text-muted">{resultsLine(products.length, total)}</p>
      </div>
      <ul className="grid grid-cols-2 gap-x-0 gap-y-[30px] md:grid-cols-3 lg:grid-cols-4">
        {products.map((product) => (
          <li key={product.id} className="min-w-0">
            <ProductCard product={product} />
          </li>
        ))}
      </ul>
      <Pagination basePath={basePath} page={page} totalPages={totalPages} />
    </div>
  );
}
