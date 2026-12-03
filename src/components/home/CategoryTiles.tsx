import type { CategoryTile } from "@/config/home";
import { strings } from "@/config/strings";
import { ShopCard } from "./ShopCard";

export function CategoryTiles({ tiles }: { tiles: CategoryTile[] }) {
  return (
    <section aria-labelledby="category-tiles-heading">
      <h2 id="category-tiles-heading" className="text-center text-title font-semibold text-navy">
        {strings.shopByCategory}
      </h2>
      <div className="mt-[15px] grid grid-cols-1 gap-[15px] md:grid-cols-3 lg:gap-[30px]">
        {tiles.map((tile) => (
          <ShopCard key={tile.href} label={tile.label} image={tile.image} href={tile.href} labelBelow />
        ))}
      </div>
    </section>
  );
}
