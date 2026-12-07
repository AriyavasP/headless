import { BEST_SELLER_COUNT } from "@/config/home";
import { strings } from "@/config/strings";
import { loadSection } from "@/lib/loadSection";
import { getWooClient } from "@/lib/woocommerce";
import { toCardProduct } from "@/components/catalogue/ProductCard";
import { ProductCarousel } from "./ProductCarousel";
import { SectionError } from "./SectionError";

const HEADING_ID = "best-sellers-heading";

export async function BestSellersSection() {
  const result = await loadSection(() => getWooClient().listBestSellers(BEST_SELLER_COUNT));
  if (result.status === "empty") return null;
  if (result.status === "error") return <SectionError title={strings.bestSellers} headingId={HEADING_ID} />;
  return <ProductCarousel title={strings.bestSellers} subtitle={strings.bestSellersText} products={result.items.map(toCardProduct)} headingId={HEADING_ID} />;
}
