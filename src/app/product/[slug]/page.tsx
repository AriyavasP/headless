import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { ProductDetail, productTrail } from "@/components/product/ProductDetail";
import { pageTitle, siteUrl } from "@/config/site";
import { strings } from "@/config/strings";
import { breadcrumbJsonLd, jsonLdString, plainDescription, productJsonLd } from "@/lib/seo/seo";
import { getWooClient } from "@/lib/woocommerce";
import type { Product } from "@/lib/woocommerce/types";

export const dynamic = "force-dynamic";

// One lookup per request, shared by generateMetadata and the page.
const getProduct = cache((slug: string) => getWooClient().getProductBySlug(slug));

type Params = Promise<{ slug: string }>;

function productMetaDescription(product: Product): string {
  return (
    plainDescription(product.shortDescription) ||
    plainDescription(product.description) ||
    `รายละเอียดสินค้า ${product.name} จาก 1577shop`
  );
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) {
    return { title: pageTitle(strings.notFoundHeading, 1) };
  }
  const title = pageTitle(product.name, 1);
  const description = productMetaDescription(product);
  const image = product.images[0]?.src;
  return {
    title,
    description,
    alternates: { canonical: `/product/${product.slug}/` },
    openGraph: {
      title,
      description,
      ...(image ? { images: [image] } : {}),
    },
  };
}

export default async function ProductPage({ params }: { params: Params }) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) notFound();
  const { crumbs } = productTrail(product);
  const base = siteUrl();
  const productUrl = `${base}/product/${product.slug}/`;
  const breadcrumb = breadcrumbJsonLd(
    crumbs.map((crumb) => {
      const item: { name: string; url?: string } = { name: crumb.label };
      if (crumb.href) item.url = new URL(crumb.href, base).toString();
      return item;
    }),
  );
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdString(productJsonLd(product, productUrl)) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdString(breadcrumb) }}
      />
      <ProductDetail product={product} />
    </>
  );
}
