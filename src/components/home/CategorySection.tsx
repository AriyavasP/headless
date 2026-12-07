import { CATEGORY_SECTION_COUNT, type CategorySectionConfig } from "@/config/home";
import { loadSection } from "@/lib/loadSection";
import { getWooClient } from "@/lib/woocommerce";
import { toCardProduct } from "@/components/catalogue/ProductCard";
import { ProductCarousel } from "./ProductCarousel";
import { SectionError } from "./SectionError";

export async function CategorySection({ config }: { config: CategorySectionConfig }) {
  const { slug, title, href } = config;
  const headingId = `category-${slug}-heading`;
  const result = await loadSection(async () => {
    const page = await getWooClient().listProducts({ categorySlug: slug, page: 1, perPage: CATEGORY_SECTION_COUNT });
    return page.products;
  });
  if (result.status === "empty") return null;
  if (result.status === "error") return <SectionError title={title} headingId={headingId} />;
  return <ProductCarousel title={title} products={result.items.map(toCardProduct)} viewAllHref={href} headingId={headingId} />;
}
