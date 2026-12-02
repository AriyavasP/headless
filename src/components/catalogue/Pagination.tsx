import Link from "next/link";
import { pageLabel, strings } from "@/config/strings";
import { buildPageList } from "@/lib/pagination";
import { NextIcon, PrevIcon } from "@/components/icons";

type Props = { basePath: string; page: number; totalPages: number };

const pill = "inline-flex h-11 min-w-11 items-center justify-center rounded-pill text-base hover:opacity-90 lg:h-10 lg:min-w-10";
const numberPill = `${pill} w-11 lg:w-10`;
const step = `${pill} gap-1 border border-border px-4 text-navy`;

function hrefFor(basePath: string, n: number): string {
  return n === 1 ? basePath : `${basePath}?page=${n}`;
}

export function Pagination({ basePath, page, totalPages }: Props) {
  if (totalPages <= 1) return null;

  return (
    <nav aria-label={strings.paginationLabel} className="mt-8 flex justify-center">
      <ul className="flex flex-wrap items-center justify-center gap-1">
        {page > 1 && (
          <li>
            <Link href={hrefFor(basePath, page - 1)} className={step}>
              <PrevIcon className="hidden size-4 lg:block" />
              {strings.paginationPrevious}
            </Link>
          </li>
        )}
        {buildPageList(page, totalPages).map((item, i) =>
          item === "gap" ? (
            <li key={`gap-${i}`} aria-hidden="true" className="px-1 text-muted">
              …
            </li>
          ) : (
            <li key={item}>
              <Link
                href={hrefFor(basePath, item)}
                aria-label={pageLabel(item)}
                aria-current={item === page ? "page" : undefined}
                className={`${numberPill} ${item === page ? "bg-navy text-white" : "border border-border text-navy"}`}
              >
                {item}
              </Link>
            </li>
          ),
        )}
        {page < totalPages && (
          <li>
            <Link href={hrefFor(basePath, page + 1)} className={step}>
              {strings.paginationNext}
              <NextIcon className="hidden size-4 lg:block" />
            </Link>
          </li>
        )}
      </ul>
    </nav>
  );
}
