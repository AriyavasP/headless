import { articlesSection } from "@/config/home";
import { loadSection } from "@/lib/loadSection";
import { getWooClient } from "@/lib/woocommerce";
import { ArticlesSection } from "./ArticlesSection";
import { SectionError } from "./SectionError";

export async function ArticlesBlock() {
  const result = await loadSection(() =>
    getWooClient().listPosts({ page: 1, perPage: 6 }).then((r) => r.posts),
  );
  if (result.status === "empty") return null;
  if (result.status === "error") return <SectionError title={articlesSection.title} headingId="articles-heading" />;
  return <ArticlesSection title={articlesSection.title} subtitle={articlesSection.subtitle} posts={result.items} />;
}
