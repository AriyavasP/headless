import Link from "next/link";
import { strings } from "@/config/strings";

export type Crumb = { label: string; href?: string };

// Separators are drawn chevrons with empty content, so nothing extra is read out.
const SEPARATOR =
  "before:mx-2 before:inline-block before:size-1.5 before:shrink-0 before:rotate-45 before:border-r before:border-t before:border-muted before:content-['']";

export function Breadcrumb({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label={strings.breadcrumbLabel} className="text-sm">
      <ol className="flex flex-wrap items-center">
        {items.map((item, i) => {
          const last = i === items.length - 1;
          return (
            <li key={i} className={`flex min-w-0 items-center${i > 0 ? ` ${SEPARATOR}` : ""}`}>
              {last || item.href === undefined ? (
                <span aria-current={last ? "page" : undefined} className="text-muted [overflow-wrap:anywhere]">
                  {item.label}
                </span>
              ) : (
                <Link href={item.href} className="inline-flex min-h-11 items-center text-navy underline lg:min-h-0">
                  {item.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
