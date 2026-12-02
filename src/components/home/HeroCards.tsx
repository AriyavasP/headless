import type { HeroCard } from "@/config/home";
import { ShopCard } from "./ShopCard";

export function HeroCards({ cards }: { cards: HeroCard[] }) {
  return (
    <div className="grid grid-cols-1 gap-[15px] md:grid-cols-3 lg:gap-[30px]">
      {cards.map((card, index) => (
        <ShopCard key={card.label} label={card.label} image={card.image} href={card.href} priority={index === 0} />
      ))}
    </div>
  );
}
