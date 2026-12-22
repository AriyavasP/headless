import Link from "next/link";
import { preload } from "react-dom";
import { loadDrawerCoupons, type DrawerCoupon } from "@/app/cart/actions";
import { ProductCard, toCardProduct } from "@/components/catalogue/ProductCard";
import { PriceView } from "@/components/catalogue/PriceView";
import { getPriceDisplay, getSavings } from "@/lib/pricing";
import { formatMoney } from "@/lib/money";
import { NextIcon, PrevIcon } from "@/components/icons";
import { strings } from "@/config/strings";
import { isInternalCategory } from "@/config/categories";
import { getWooClient } from "@/lib/woocommerce";
import type { Product } from "@/lib/woocommerce/types";
import { needsShowMore } from "@/lib/richtext";
import { Breadcrumb, type Crumb } from "./Breadcrumb";
import { CollapsibleHtml } from "./CollapsibleHtml";
import { ProductAccordion } from "./ProductAccordion";
import { ProductActions } from "./ProductActions";
import ProductCouponCard from "./ProductCouponCard";
import { ProductGallery } from "./ProductGallery";
import { ProductMobileBar } from "./ProductMobileBar";
import { ProductWishlistFab } from "./ProductWishlistFab";
import { RecentlyViewed } from "./RecentlyViewed";
import { RichText } from "./RichText";
import { StickyBuyBar } from "./StickyBuyBar";

export function productTrail(product: Product): {
  category: Product["categories"][number] | undefined;
  categoryHref: string;
  crumbs: Crumb[];
} {
  const category = product.categories.find((item) => !isInternalCategory(item.slug));
  const categoryHref = category ? `/product-category/${category.slug}/` : "/products/";
  const crumbs: Crumb[] = [
    { label: strings.homeCrumb, href: "/" },
    category
      ? { label: category.name, href: categoryHref }
      : { label: strings.allProducts, href: "/products/" },
    { label: product.name },
  ];
  return { category, categoryHref, crumbs };
}

export async function ProductDetail({ product }: { product: Product }) {
  const { categoryHref, crumbs } = productTrail(product);
  const visibleCategories = product.categories.filter((item) => !isInternalCategory(item.slug));
  const category = visibleCategories[0] ?? product.categories[0];

  // The main photo is the largest thing on screen: have the browser fetch it from the HTML head, before the CSS and scripts.
  const mainImage = product.images[0];
  if (mainImage) {
    preload(mainImage.src, {
      as: "image",
      fetchPriority: "high",
      ...(mainImage.srcset ? { imageSrcSet: mainImage.srcset, imageSizes: "(min-width: 1024px) 50vw, 100vw" } : {}),
    });
  }

  const priceDisplay = getPriceDisplay(product);
  const priceString = formatMoney(priceDisplay.kind === "single" ? priceDisplay.price : priceDisplay.sale);
  const savings = getSavings(product);

  let previousProduct: Product | undefined;
  let nextProduct: Product | undefined;
  let categoryProducts: Product[] = [];
  let initialCoupons: DrawerCoupon[] = [];

  try {
    const [result, coupons] = await Promise.all([
      getWooClient().listProducts({
        categorySlug: category?.slug,
        page: 1,
        perPage: 100,
      }),
      loadDrawerCoupons(),
    ]);
    initialCoupons = coupons;
    const products = Array.isArray(result)
      ? (result as Product[])
      : ((result as { products?: Product[] | null } | null)?.products ?? []);
    categoryProducts = products;
    const index = products.findIndex((item) => item.id === product.id);

    if (index !== -1) {
      previousProduct = products[index - 1];
      nextProduct = products[index + 1];
    }
  } catch {
    initialCoupons = [];
    // no neighbours
  }

  const sameCategoryProducts = categoryProducts.filter((item) => item.id !== product.id).slice(0, 4);

  return (
    <div className="container-product pb-[90px] pt-0 lg:pt-5">
      <ProductMobileBar backHref={categoryHref} />
      <div data-product-page hidden />

      <div className="hidden items-center justify-between md:flex">
        <div className="min-w-0 flex-1">
          <Breadcrumb items={crumbs} />
        </div>

        <div className="hidden h-[33px] w-[78px] shrink-0 items-center gap-[15px] text-navy md:flex">
          {previousProduct ? (
            <Link
              href={`/product/${previousProduct.slug}/`}
              aria-label="สินค้าก่อนหน้า"
              className="inline-flex size-4 items-center justify-center"
            >
              <PrevIcon className="size-4" />
            </Link>
          ) : (
            <span aria-hidden="true" className="inline-flex size-4 items-center justify-center opacity-40">
              <PrevIcon className="size-4" />
            </span>
          )}

          <Link
            href={categoryHref}
            aria-label="กลับไปหน้ารายการสินค้า"
            className="inline-flex size-4 items-center justify-center"
          >
            <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" className="size-4">
              <rect x="1" y="1" width="6" height="6" rx="1" />
              <rect x="9" y="1" width="6" height="6" rx="1" />
              <rect x="1" y="9" width="6" height="6" rx="1" />
              <rect x="9" y="9" width="6" height="6" rx="1" />
            </svg>
          </Link>

          {nextProduct ? (
            <Link
              href={`/product/${nextProduct.slug}/`}
              aria-label="สินค้าถัดไป"
              className="inline-flex size-4 items-center justify-center"
            >
              <NextIcon className="size-4" />
            </Link>
          ) : (
            <span aria-hidden="true" className="inline-flex size-4 items-center justify-center opacity-40">
              <NextIcon className="size-4" />
            </span>
          )}
        </div>
      </div>

      <div className="mt-0 grid grid-cols-1 gap-6 lg:mt-[23px] lg:grid-cols-[600px_minmax(0,570px)] lg:gap-[30px]">
        <div className="min-w-0 lg:sticky lg:top-[90px] lg:z-10 lg:self-start">
          <div className="relative">
            <ProductGallery images={product.images} video={product.video} name={product.name} />
            <ProductWishlistFab productId={product.id} name={product.name} />
          </div>
        </div>

        <div className="flex min-w-0 flex-col">
          {product.brand && (
            <p className="hidden text-sm text-muted lg:block">{product.brand.name}</p>
          )}

          <h1 className="mb-[11px] font-head text-title leading-[1.21] font-semibold text-navy lg:text-[22px] lg:leading-[1.45]">
            {product.name}
          </h1>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <PriceView product={product} size="detail" className="text-price-lg leading-normal" />
            {savings !== null && (
              <span className="hidden text-sm text-sale lg:inline">
                {strings.saveAmount} {formatMoney(savings.amount)} ({savings.percent}%)
              </span>
            )}
            {!product.inStock && (
              <span className="rounded-pill border border-navy px-3 py-0.5 text-sm font-medium text-navy">
                {strings.outOfStock}
              </span>
            )}
          </div>

          <ProductCouponCard initialCoupons={initialCoupons} />

          {product.shortDescription.trim() !== "" && (
            <div data-testid="short-description" className="mt-5">
              {needsShowMore(product.shortDescription) ? (
                <CollapsibleHtml html={product.shortDescription} id="short-description" />
              ) : (
                <RichText html={product.shortDescription} />
              )}
            </div>
          )}

          <div id="product-actions" className="mt-[5px] lg:mt-5">
            <ProductActions productId={product.id} inStock={product.inStock} name={product.name} />
          </div>

          <dl className="mt-[30px] text-base font-normal leading-[26px]">
            {visibleCategories.length > 0 && (
              <div className="flex gap-0 max-lg:block">
                <dt className="w-[90px] shrink-0 font-normal text-navy max-lg:inline-block">หมวดหมู่:</dt>
                <dd className="min-w-0 max-lg:inline">
                  {visibleCategories.map((categoryItem, i) => (
                    <span key={categoryItem.id}>
                      {i > 0 && ", "}
                      <Link
                        href={`/product-category/${categoryItem.slug}/`}
                        className="text-navy no-underline hover:underline"
                      >
                        {categoryItem.name}
                      </Link>
                    </span>
                  ))}
                </dd>
              </div>
            )}

            {product.brand != null && (
              <div className="flex gap-0 max-lg:block">
                <dt className="w-[90px] shrink-0 font-normal text-navy max-lg:inline-block">แบรนด์:</dt>
                <dd className="min-w-0 [overflow-wrap:anywhere] max-lg:inline">{product.brand.name}</dd>
              </div>
            )}
          </dl>

          <StickyBuyBar
            productId={product.id}
            inStock={product.inStock}
            name={product.name}
            price={priceString}
            targetId="product-actions"
          />
        </div>
      </div>

      {product.description.trim() !== "" && (
        <div className="mt-[60px]">
          <ProductAccordion title="คำอธิบาย">
            <RichText html={product.description} />
          </ProductAccordion>
        </div>
      )}

      {sameCategoryProducts.length > 0 && (
        <section className="mt-[60px] hidden lg:block">
          <h2 className="text-md font-semibold text-navy">{strings.sameCategory}</h2>
          <div className="-mx-[7.5px] mt-5 grid grid-cols-2 gap-y-[30px] lg:-mx-[15px] lg:grid-cols-4">
            {sameCategoryProducts.map((item) => (
              <ProductCard key={item.id} product={toCardProduct(item)} />
            ))}
          </div>
        </section>
      )}

      <RecentlyViewed currentId={product.id} />
    </div>
  );
}
