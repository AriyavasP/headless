import { Fragment } from "react";
import Link from "next/link";
import { strings } from "@/config/strings";

export type Crumb = { label: string; href?: string };

export function Breadcrumb({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label={strings.breadcrumbLabel}>
      <ol className="flex flex-wrap items-center text-sm font-normal leading-6">
        {items.map((item, i) => {
          const last = i === items.length - 1;

          return (
            <Fragment key={i}>
              {i > 0 && (
                <li aria-hidden="true" className="mx-[10px] text-body">
                  •
                </li>
              )}
              <li className={last ? "min-w-0 flex-1" : "shrink-0"}>
                {last || item.href === undefined ? (
                  <span
                    aria-current={last ? "page" : undefined}
                    className={
                      last
                        ? "block truncate text-navy md:overflow-visible md:whitespace-normal"
                        : "text-body"
                    }
                  >
                    {item.label}
                  </span>
                ) : (
                  <Link href={item.href} className="text-body no-underline">
                    {item.label}
                  </Link>
                )}
              </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
