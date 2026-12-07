import Link from "next/link";
import { strings } from "@/config/strings";
import { AlertIcon } from "@/components/icons";
import { OUTLINE_PILL_CLASS } from "./swiperShared";

type Props = { title: string; headingId: string };

export function SectionError({ title, headingId }: Props) {
  return (
    <section aria-labelledby={headingId} className="text-center">
      <h2 id={headingId} className="text-title font-semibold text-navy">
        {title}
      </h2>
      <p className="mt-4 inline-flex items-center justify-center gap-2 text-sale">
        <AlertIcon className="size-5 shrink-0" />
        {strings.homeSectionError}
      </p>
      <div className="mt-4">
        <Link
          href="/products/"
          className={OUTLINE_PILL_CLASS}
        >
          {strings.viewAllProducts}
        </Link>
      </div>
    </section>
  );
}
