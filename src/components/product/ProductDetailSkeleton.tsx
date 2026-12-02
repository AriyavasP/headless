import { strings } from "@/config/strings";

const bar = "rounded bg-border";

export function ProductDetailSkeleton() {
  return (
    <div aria-busy="true" className="container-page py-6">
      <div role="status" className="sr-only">
        {strings.loading}
      </div>
      <div aria-hidden="true" className="animate-pulse motion-reduce:animate-none">
        <div className={`h-5 w-1/2 ${bar}`} />
        <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,600px)_minmax(0,570px)] lg:gap-[30px]">
          <div className="min-w-0">
            <div data-testid="skeleton-gallery" className="-mx-[15px] aspect-square rounded-none bg-border lg:mx-0 lg:rounded-media" />
            <div className={`mt-3 h-16 w-full ${bar}`} />
          </div>
          <div className="min-w-0">
            <div className={`h-6 w-full ${bar} lg:h-7`} />
            <div className={`mt-2 h-6 w-2/3 ${bar} lg:h-7`} />
            <div className={`mt-4 h-8 w-32 ${bar}`} />
            <div className="mt-4 flex flex-col gap-[10px]">
              <div className="h-[50px] w-full rounded-pill bg-border" />
              <div className="h-[50px] w-full rounded-pill bg-border" />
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
