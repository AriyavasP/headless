import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ListingBreadcrumb from "@/components/catalogue/ListingBreadcrumb";
import { pageTitle } from "@/config/site";
import { formatPostDate } from "@/lib/formatDate";
import { plainDescription } from "@/lib/seo/seo";
import { getWooClient } from "@/lib/woocommerce";

export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;

const BLOG_TITLE = "บทความ / รีวิวผลิตภัณฑ์";

function decodeSlug(slug: string): string {
  try {
    return decodeURIComponent(slug);
  } catch {
    return slug;
  }
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const post = await getWooClient().getPostBySlug(decodeSlug(slug));

  if (!post) {
    return {};
  }

  return {
    title: pageTitle(post.title, 1),
    description: plainDescription(post.excerpt) || `บทความ ${post.title} จาก 1577shop`,
    alternates: { canonical: `/blogs/${encodeURIComponent(post.slug)}/` },
  };
}

export default async function BlogDetailPage({ params }: { params: Params }) {
  const { slug } = await params;
  const post = await getWooClient().getPostBySlug(decodeSlug(slug));

  if (!post) {
    notFound();
  }

  return (
    <main className="container-header pt-[30px] pb-[80px]">
      <ListingBreadcrumb
        trail={[
          { label: "Home", href: "/" },
          { label: BLOG_TITLE, href: "/blogs/" },
          { label: post.title },
        ]}
      />

      {post.image ? (
        <img
          src={post.image.src}
          alt={post.image.alt}
          className="mt-[30px] aspect-[1200/500] w-full rounded-lg object-cover"
        />
      ) : null}

      <h1 className="mt-[30px] text-center font-head text-[28px] font-semibold text-navy">
        {post.title}
      </h1>
      <p className="mt-2 text-center text-sm text-body">{formatPostDate(post.date)}</p>

      <div
        className="content-prose mx-auto mt-[30px] max-w-[900px]"
        dangerouslySetInnerHTML={{ __html: post.contentHtml }}
      />
    </main>
  );
}
