import { SearchEvent } from "@/components/analytics/SearchEvent";
import { strings } from "@/config/strings";
import { isInternalCategory } from "@/config/categories";
import { getWooClient } from "@/lib/woocommerce";
import ActiveFilters from "./ActiveFilters";
import CatalogToolbar from "./CatalogToolbar";
import { EmptyState } from "./EmptyState";
import FilterSidebar from "./FilterSidebar";
import ListingBreadcrumb from "./ListingBreadcrumb";
import { ProductGrid } from "./ProductGrid";
import { toCardProduct, toListProduct } from "./ProductCard";
import { hasActiveFilters, LISTING_PAGE_SIZE, listingPath, parseListingState } from "./listing-params";

type Props = {
  title: string;
  defaultCategories: string[];
  searchParams: Record<string, string | string[] | undefined>;
  trail: { label: string; href?: string }[];
};

export async function ListingPage({ title, defaultCategories, searchParams, trail }: Props) {
  const state = parseListingState(searchParams, defaultCategories);
  const heading = state.q ? `ผลลัพธ์การค้นหาคำว่า “${state.q}”` : title;
  const client = getWooClient();

  const [{ products, total }, categories, brands] = await Promise.all([
    client.listProducts({
      categorySlugs: state.categories.length ? state.categories : undefined,
      brandSlugs: state.brands.length ? state.brands : undefined,
      search: state.q || undefined,
      logMiss: Boolean(state.q),
      orderby: state.orderby,
      group: state.group || undefined,
      minPrice: state.minPrice,
      maxPrice: state.maxPrice,
      page: 1,
      perPage: LISTING_PAGE_SIZE,
    }),
    client.listCategories(),
    client.listBrands().catch(() => []),
  ]);

  if (total === 0 && !hasActiveFilters(state) && !state.q) {
    return (
      <EmptyState
        title={strings.emptyHeading}
        message={strings.emptyMessage}
        linkLabel={strings.allProducts}
        href="/products/"
      />
    );
  }

  const sidebarCategories = categories
    .filter((category) => !isInternalCategory(category.slug) && category.name !== "Uncategorized")
    .map((category) => ({ slug: category.slug, name: category.name }));

  const names: Record<string, string> = {};
  for (const category of categories) {
    if (state.categories.includes(category.slug)) {
      names[category.slug] = category.name;
    }
  }
  for (const brand of brands) {
    if (state.brands.includes(brand.slug)) {
      names[brand.slug] = brand.name;
    }
  }

  return (
    <div className="weight-light">
      {state.q ? <SearchEvent term={state.q} /> : null}
      <h1 className="sr-only">{heading}</h1>
      <div className="pt-[60px] pb-2.5 lg:pt-20">
        <ListingBreadcrumb
          trail={
            state.q
              ? [
                  { label: "หน้าหลัก", href: "/" },
                  { label: "สินค้า", href: "/products/" },
                  { label: "ผลลัพธ์การค้นหาคำว่า “" + state.q + "”" },
                ]
              : trail
          }
        />
      </div>
      <div className="container-header mx-auto max-w-[1470px] pt-[30px] pb-[90px] lg:pt-[54px]">
        <div className="flex">
          <FilterSidebar state={state} categories={sidebarCategories} brands={brands} />
          <div className="flex-1 min-w-0 lg:ml-[60px]">
            <CatalogToolbar state={state} />
            <ActiveFilters state={state} names={names} />
            {products.length === 0 ? (
              <div className="py-[60px] text-center text-muted">
                <p>{state.q ? "ไม่พบสินค้าที่ตรงกับคำค้นหา" : "ไม่พบสินค้าที่ตรงกับตัวกรอง"}</p>
                <a
                  className="mt-3 inline-block text-navy underline"
                  href={state.q ? "/products/" : listingPath({ ...state, categories: [], brands: [] })}
                >
                  ล้างตัวกรอง
                </a>
              </div>
            ) : (
              <ProductGrid
                state={state}
                initial={products.map(state.view === "list" ? toListProduct : toCardProduct)}
                total={total}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
