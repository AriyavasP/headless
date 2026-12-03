import Link from "next/link";
import { strings } from "@/config/strings";
import { AlertIcon } from "@/components/icons";

type Props = { title: string; headingId?: string };

export function SectionError({ title, headingId = "section-error-heading" }: Props) {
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
          className="inline-flex h-[50px] items-center justify-center rounded-pill border border-border px-6 text-base text-navy hover:opacity-90"
        >
          {strings.viewAllProducts}
        </Link>
      </div>
    </section>
  );
}
