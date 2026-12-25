import type { Metadata } from "next";
import Link from "next/link";
import ListingBreadcrumb from "@/components/catalogue/ListingBreadcrumb";
import { Pagination } from "@/components/catalogue/Pagination";
import { pageTitle } from "@/config/site";
import { formatPostDate } from "@/lib/formatDate";
import { getWooClient } from "@/lib/woocommerce";
import type { Post } from "@/lib/woocommerce/types";

export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const BLOG_TITLE = "บทความ / รีวิวผลิตภัณฑ์";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: SearchParams;
}): Promise<Metadata> {
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const rawQuery = sp.q;
  const query = Array.isArray(rawQuery) ? rawQuery[0] : rawQuery;
  const hasQuery = typeof query === "string" && query.trim() !== "";
  const canonical = page > 1 ? `/blogs/?page=${page}` : "/blogs/";
  return {
    title: pageTitle(BLOG_TITLE, page),
    description: "บทความและรีวิวผลิตภัณฑ์จาก 1577shop ข้อมูลสุขภาพและความงามที่น่าสนใจ",
    alternates: { canonical },
    ...(hasQuery ? { robots: { index: false } } : {}),
  };
}

function parsePage(value: string | string[] | undefined): number {
  const raw = Array.isArray(value) ? value[0] : value;
  const parsed = Number(raw ?? "1");
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : 1;
}

export default async function BlogsPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const { posts, totalPages } = await getWooClient().listPosts({ page, perPage: 12 });

  return (
    <main className="container-header pt-[30px] pb-[80px]">
      <ListingBreadcrumb
        trail={[{ label: "Home", href: "/" }, { label: BLOG_TITLE }]}
      />
      <h1 className="mt-[10px] text-center font-head text-[28px] font-semibold text-navy">
        {BLOG_TITLE}
      </h1>

      {posts.length === 0 ? (
        <p className="mt-[30px] text-center text-body">ยังไม่มีบทความ</p>
      ) : (
        <>
          <div className="mt-[30px] grid grid-cols-1 gap-[30px] sm:grid-cols-2 lg:grid-cols-3">
            {posts.map((post: Post) => (
              <Link
                key={post.id}
                href={`/blogs/${encodeURIComponent(post.slug)}/`}
                className="flex flex-col gap-3"
              >
                {post.image ? (
                  <img
                    src={post.image.src}
                    alt={post.image.alt}
                    loading="lazy"
                    className="aspect-[387/221] w-full object-cover"
                  />
                ) : (
                  <div className="aspect-[387/221] w-full bg-placeholder" aria-hidden="true" />
                )}
                <h2 className="text-center font-head text-xl font-semibold text-navy line-clamp-2">
                  {post.title}
                </h2>
                <p className="text-center text-body line-clamp-1">{post.excerpt}</p>
                <p className="text-center text-sm text-body">{formatPostDate(post.date)}</p>
              </Link>
            ))}
          </div>
          <div className="mt-[30px]">
            <Pagination basePath="/blogs/" page={page} totalPages={totalPages} />
          </div>
        </>
      )}
    </main>
  );
}
