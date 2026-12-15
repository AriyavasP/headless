import { strings } from "@/config/strings";

const bar = "rounded bg-border";

export function ProductDetailSkeleton() {
  return (
    <div aria-busy="true" className="container-product pb-[90px] pt-0 lg:pt-5" data-nav-skeleton>
      <div data-product-page hidden />
      <div className="fixed left-[15px] top-[12px] z-[55] size-10 rounded-full bg-white lg:hidden" />
      <div className="fixed right-[15px] top-[12px] z-[55] size-10 rounded-full bg-white lg:hidden" />
      <div role="status" className="sr-only">
        {strings.loading}
      </div>
      <div aria-hidden="true" className="animate-pulse motion-reduce:animate-none">
        <div className="hidden h-[33px] items-center justify-between md:flex">
          <div className={`h-5 w-1/2 ${bar}`} />
          <div className={`h-4 w-[78px] ${bar}`} />
        </div>

        <div className="mt-0 grid grid-cols-1 gap-6 lg:mt-[23px] lg:grid-cols-[600px_minmax(0,570px)] lg:gap-[30px]">
          <div className="min-w-0">
            <div
              data-testid="skeleton-gallery"
              className="-mx-[15px] aspect-square w-full rounded-none bg-border lg:mx-0 lg:rounded-media"
            />
          </div>

          <div className="min-w-0">
            <div className={`h-7 w-full ${bar}`} />
            <div className={`mt-2 h-7 w-2/3 ${bar}`} />
            <div className={`mt-3 h-8 w-40 ${bar}`} />
            <div className="mt-[20px] h-[66px] w-full max-w-[310px] rounded-[8px] bg-border" />
            <div className="mt-5">
              <div className={`h-4 w-full ${bar}`} />
              <div className={`mt-2 h-4 w-3/4 ${bar}`} />
            </div>
            <div className="mt-[30px]">
              <div className="flex items-center gap-[10px]">
                <div className="h-[50px] flex-1 rounded-pill bg-border" />
                <div className="size-[50px] shrink-0 rounded-full bg-border" />
              </div>
              <div className="mt-[10px] h-[50px] w-full rounded-pill bg-border" />
            </div>
            <div className="mt-[30px]">
              <div className={`h-[26px] w-2/3 ${bar}`} />
              <div className={`h-[26px] w-2/3 ${bar}`} />
              <div className={`h-[26px] w-2/3 ${bar}`} />
            </div>
          </div>
        </div>

        <div className={`mt-[60px] h-12 w-full ${bar}`} />
      </div>
    </div>
  );
}
