import { PAGE_SIZE } from "@/config/site";
import { strings } from "@/config/strings";

export function ProductGridSkeleton() {
  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 lg:px-8">
      <div aria-hidden="true" className="h-8 w-48 animate-pulse rounded bg-gray-200" />
      <div role="status" className="sr-only">
        {strings.loading}
      </div>
      <ul aria-busy="true" className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 lg:gap-6">
        {Array.from({ length: PAGE_SIZE }, (_, i) => (
          <li key={i} data-testid="skeleton-card" className="min-w-0 animate-pulse">
            <div className="aspect-square rounded bg-gray-200" />
            <div className="mt-3 h-4 w-3/4 rounded bg-gray-200" />
            <div className="mt-2 h-4 w-1/3 rounded bg-gray-200" />
          </li>
        ))}
      </ul>
    </div>
  );
}
