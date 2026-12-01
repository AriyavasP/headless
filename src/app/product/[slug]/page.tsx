import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { ProductDetail } from "@/components/product/ProductDetail";
import { pageTitle } from "@/config/site";
import { strings } from "@/config/strings";
import { getWooClient } from "@/lib/woocommerce";

export const dynamic = "force-dynamic";

// One lookup per request, shared by generateMetadata and the page.
const getProduct = cache((slug: string) => getWooClient().getProductBySlug(slug));

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);
  return { title: pageTitle(product?.name ?? strings.notFoundHeading, 1) };
}

export default async function ProductPage({ params }: { params: Params }) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) notFound();
  return <ProductDetail product={product} />;
}
