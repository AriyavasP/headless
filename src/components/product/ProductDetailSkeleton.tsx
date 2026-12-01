import { strings } from "@/config/strings";

const bar = "rounded bg-border";

export function ProductDetailSkeleton() {
  return (
    <div aria-busy="true" className="mx-auto max-w-[1280px] px-4 py-6 lg:px-8">
      <div role="status" className="sr-only">
        {strings.loading}
      </div>
      <div aria-hidden="true" className="animate-pulse motion-reduce:animate-none">
        <div className={`h-5 w-1/2 ${bar}`} />
        <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-8">
          <div className="min-w-0">
            <div data-testid="skeleton-gallery" className="aspect-square w-full rounded-card bg-border" />
            <div className={`mt-3 h-16 w-full ${bar}`} />
          </div>
          <div className="min-w-0">
            <div className={`h-6 w-full ${bar} lg:h-7`} />
            <div className={`mt-2 h-6 w-2/3 ${bar} lg:h-7`} />
            <div className={`mt-4 h-8 w-32 ${bar}`} />
            <div className="mt-4 flex flex-col gap-4 sm:flex-row">
              <div className="h-12 w-full rounded-pill bg-border sm:w-48" />
              <div className="h-12 w-full rounded-pill bg-border sm:w-48" />
            </div>
            <div className={`mt-6 h-4 w-full ${bar}`} />
            <div className={`mt-2 h-4 w-full ${bar}`} />
            <div className={`mt-2 h-4 w-3/4 ${bar}`} />
          </div>
        </div>
        <div className={`mt-8 h-6 w-48 ${bar}`} />
      </div>
    </div>
  );
}
