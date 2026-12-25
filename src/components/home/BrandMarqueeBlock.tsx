import { loadSection } from "@/lib/loadSection";
import { getWooClient } from "@/lib/woocommerce";
import { BrandMarquee } from "./BrandMarquee";

export async function BrandMarqueeBlock() {
  const result = await loadSection(() => getWooClient().listBrands());
  if (result.status !== "ok") return null;
  return <BrandMarquee names={result.items.map((b) => b.name)} />;
}
