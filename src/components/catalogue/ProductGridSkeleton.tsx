import { PAGE_SIZE } from "@/config/site";
import { strings } from "@/config/strings";

export function ProductGridSkeleton() {
  return (
    <div className="container-page" data-nav-skeleton>
      <div className="pt-[60px] pb-2.5 lg:pt-20">
        <div aria-hidden="true" className="mx-auto h-[26px] w-48 animate-pulse bg-border" />
      </div>
      <div role="status" className="sr-only">
        {strings.loading}
      </div>
      <ul aria-busy="true" className="grid grid-cols-2 gap-x-0 gap-y-[30px] md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: PAGE_SIZE }, (_, i) => (
          <li key={i} data-testid="skeleton-card" className="min-w-0 animate-pulse px-[7.5px] lg:px-[15px]">
            <div className="aspect-square bg-border" />
            <div className="mx-auto mt-[10px] h-4 w-3/4 bg-border" />
            <div className="mx-auto mt-[10px] h-4 w-1/3 bg-border" />
          </li>
        ))}
      </ul>
    </div>
  );
}
