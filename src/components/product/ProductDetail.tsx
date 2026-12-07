import Link from "next/link";
import { PriceView } from "@/components/catalogue/PriceView";
import { strings } from "@/config/strings";
import type { Product } from "@/lib/woocommerce/types";
import { needsShowMore } from "@/lib/richtext";
import { Breadcrumb, type Crumb } from "./Breadcrumb";
import { CollapsibleHtml } from "./CollapsibleHtml";
import { ProductActions } from "./ProductActions";
import { ProductGallery } from "./ProductGallery";
import { RichText } from "./RichText";

export function ProductDetail({ product }: { product: Product }) {
  const category = product.categories[0];
  const crumbs: Crumb[] = [
    { label: strings.homeCrumb, href: "/" },
    ...(category ? [{ label: category.name, href: `/product-category/${category.slug}/` }] : []),
    { label: product.name },
  ];

  return (
    <div className="container-page py-6">
      <Breadcrumb items={crumbs} />

      {/* Below 1024 px one column; from 1024 px gallery left, info right. DOM order is the visual order. */}
      <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,600px)_minmax(0,570px)] lg:gap-[30px]">
        <div className="min-w-0">
          <ProductGallery images={product.images} name={product.name} />
        </div>

        <div className="min-w-0">
          <h1 className="min-w-0 text-title text-navy [overflow-wrap:anywhere]">{product.name}</h1>

          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
            <PriceView product={product} size="detail" className="text-price leading-normal lg:text-price-lg" />
            {!product.inStock && (
              <span className="rounded-pill border border-navy px-3 py-0.5 text-sm font-medium text-navy">
                {strings.outOfStock}
              </span>
            )}
          </div>

          <ProductActions productId={product.id} inStock={product.inStock} />

          {product.shortDescription.trim() !== "" && (
            <div data-testid="short-description">
              {needsShowMore(product.shortDescription) ? (
                <CollapsibleHtml html={product.shortDescription} id="short-description" />
              ) : (
                <RichText html={product.shortDescription} className="mt-4" />
              )}
            </div>
          )}

          <dl className="mt-6 flex flex-col gap-2 text-base">
            {product.sku !== "" && (
              <div className="flex items-baseline gap-4">
                <dt className="w-24 shrink-0 font-semibold text-muted">{strings.skuLabel}</dt>
                <dd className="min-w-0 [overflow-wrap:anywhere]">{product.sku}</dd>
              </div>
            )}
            {product.categories.length > 0 && (
              <div className="flex items-baseline gap-4">
                <dt className="w-24 shrink-0 font-semibold text-muted">{strings.categoriesLabel}</dt>
                <dd className="min-w-0">
                  {product.categories.map((c, i) => (
                    <span key={c.id}>
                      {i > 0 && ", "}
                      <Link
                        href={`/product-category/${c.slug}/`}
                        className="inline-flex min-h-11 items-center text-navy underline lg:min-h-0"
                      >
                        {c.name}
                      </Link>
                    </span>
                  ))}
                </dd>
              </div>
            )}
            {product.brand !== null && (
              <div className="flex items-baseline gap-4">
                <dt className="w-24 shrink-0 font-semibold text-muted">{strings.brandLabel}</dt>
                <dd className="min-w-0 [overflow-wrap:anywhere]">{product.brand.name}</dd>
              </div>
            )}
          </dl>
        </div>
      </div>

      {product.description.trim() !== "" && (
        <section className="mt-8 border-y border-border py-[15px]">
          <h2 className="font-footer text-md leading-[1.4] text-navy">{strings.descriptionHeading}</h2>
          <RichText html={product.description} className="mt-4" />
        </section>
      )}
    </div>
  );
}
