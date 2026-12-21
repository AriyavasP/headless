import Link from "next/link";
import { strings } from "@/config/strings";
import type { HomeImage } from "@/config/home";

type Props = {
  label: string;
  image: HomeImage;
  href: string;
  priority?: boolean;
  labelBelow?: boolean;
};

export function ShopCard({ label, image, href, priority = false, labelBelow = false }: Props) {
  return (
    <Link href={href} aria-label={`${strings.heroShop} ${label}`} className="block">
      <span className="relative block">
        <img
          src={`/home/${image.file}`}
          alt={label}
          width={image.width}
          height={image.height}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : undefined}
          className="aspect-[4/3] w-full rounded-media object-cover md:aspect-square"
        />
        {/* The only text over the photo: a white pill, so contrast never depends on the image. */}
        <span className="absolute bottom-[15px] left-[15px] inline-flex h-[47px] items-center rounded-pill bg-white px-6 text-base font-semibold text-navy">
          {strings.heroShop}
        </span>
      </span>
      {labelBelow && (
        <span className="mt-[10px] block text-center font-head text-md font-semibold text-navy">{label}</span>
      )}
    </Link>
  );
}
