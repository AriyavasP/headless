import Link from "next/link";
import { pageLabel, strings } from "@/config/strings";
import { buildPageList } from "@/lib/pagination";
import { NextIcon, PrevIcon } from "@/components/icons";

type Props = { basePath: string; page: number; totalPages: number };

const target = "inline-flex min-h-11 min-w-11 items-center justify-center rounded-pill px-3 lg:min-h-9 lg:min-w-9";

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
            <Link href={hrefFor(basePath, page - 1)} className={`${target} gap-1 text-navy`}>
              <PrevIcon className="size-4" />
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
                className={`${target} ${item === page ? "bg-navy font-bold text-white" : "text-navy"}`}
              >
                {item}
              </Link>
            </li>
          ),
        )}
        {page < totalPages && (
          <li>
            <Link href={hrefFor(basePath, page + 1)} className={`${target} gap-1 text-navy`}>
              {strings.paginationNext}
              <NextIcon className="size-4" />
            </Link>
          </li>
        )}
      </ul>
    </nav>
  );
}
