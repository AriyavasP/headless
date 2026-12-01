import { notFound } from "next/navigation";
import { PAGE_SIZE } from "@/config/site";
import { countLine, strings } from "@/config/strings";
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
  let heading = title;
  if (categorySlug) {
    const category = await client.getCategoryBySlug(categorySlug);
    if (!category) notFound();
    heading = category.name;
  }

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
    <div className="mx-auto max-w-[1280px] px-4 py-6 lg:px-8">
      <h1 className="text-2xl font-semibold text-navy">{heading}</h1>
      <p className="mt-1 text-muted">{countLine(total)}</p>
      <ul className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 lg:gap-6">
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
