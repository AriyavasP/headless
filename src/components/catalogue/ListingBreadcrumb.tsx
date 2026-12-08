import Link from 'next/link';

const BREADCRUMB_LABEL = 'เส้นทาง';
const SEPARATOR = '•';

type BreadcrumbItem = {
  label: string;
  href?: string;
};

type ListingBreadcrumbProps = {
  trail: BreadcrumbItem[];
};

export default function ListingBreadcrumb({ trail }: ListingBreadcrumbProps) {
  return (
    <nav aria-label={BREADCRUMB_LABEL}>
      <ol className="m-0 flex list-none flex-wrap items-center justify-center p-0">
        {trail.map((item, index) => {
          const isLast = index === trail.length - 1;

          return (
            <li key={`${item.label}-${index}`} className="flex items-center text-sm font-normal leading-6">
              {index > 0 ? (
                <span aria-hidden="true" className="mx-[10px] text-body">
                  {SEPARATOR}
                </span>
              ) : null}
              {isLast ? (
                <span aria-current="page" className="text-navy">
                  {item.label}
                </span>
              ) : item.href ? (
                <Link href={item.href} className="text-body">
                  {item.label}
                </Link>
              ) : (
                <span className="text-body">{item.label}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
