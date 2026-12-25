import { categoryTiles } from "@/config/home";
import { loadSection } from "@/lib/loadSection";
import { getWooClient } from "@/lib/woocommerce";
import { CategoryTiles } from "./CategoryTiles";

function getSlug(href: string) {
  const segments = href.split("/").filter(Boolean);
  return segments[segments.length - 1] ?? "";
}

export async function CategoryTilesBlock() {
  const result = await loadSection(() => getWooClient().listCategories());
  if (result.status !== "ok") return <CategoryTiles tiles={categoryTiles} />;

  const categoriesBySlug = new Map(result.items.map((category) => [category.slug, category.name]));
  const tiles = categoryTiles.map((tile) => {
    const name = categoriesBySlug.get(getSlug(tile.href));
    return name === undefined ? tile : { ...tile, label: name };
  });

  return <CategoryTiles tiles={tiles} />;
}
