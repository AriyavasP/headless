import { strings } from "@/config/strings";

export function CouponSkeleton() {
  return (
    <section
      data-testid="coupon-skeleton"
      aria-busy="true"
      className="ml-[calc(50%-50vw)] w-screen bg-sky-soft px-[15px] pt-[64px] pb-[92px] text-center lg:px-[30px]"
    >
      <p role="status" className="sr-only">
        {strings.sectionLoading}
      </p>

      <div
        aria-hidden="true"
        className="mx-auto h-[36px] w-[240px] animate-pulse rounded-md bg-border motion-reduce:animate-none lg:h-[41px]"
      />
      <div
        aria-hidden="true"
        className="mx-auto mt-[11px] h-[15px] w-[280px] animate-pulse rounded bg-border motion-reduce:animate-none"
      />

      <div
        aria-hidden="true"
        className="mx-auto mt-[50px] w-fit rounded-pill bg-white/85 p-[6px]"
      >
        <div className="h-[42px] w-32 animate-pulse rounded-pill bg-border px-8 motion-reduce:animate-none" />
      </div>

      <div className="mx-auto mt-[58px] grid max-w-[1000px] grid-cols-1 gap-4 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div
            key={index}
            aria-hidden="true"
            className="flex min-h-[112px] overflow-hidden rounded-[20px] bg-white"
          >
            <div className="w-[112px] shrink-0 self-stretch animate-pulse bg-border motion-reduce:animate-none" />
            <div className="flex flex-1 items-center justify-between gap-4 px-4">
              <div className="flex flex-1 flex-col gap-2">
                <div className="h-[14px] w-3/4 animate-pulse rounded bg-border motion-reduce:animate-none" />
                <div className="h-[12px] w-1/2 animate-pulse rounded bg-border motion-reduce:animate-none" />
              </div>
              <div className="h-[28px] w-[64px] shrink-0 animate-pulse rounded-pill bg-border motion-reduce:animate-none" />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
