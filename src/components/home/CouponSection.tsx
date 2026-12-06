import { COUPON_COLLECT_URL, couponSection, coupons } from "@/config/home";

const NOTCH = "absolute left-[calc(112px-8px+0.5px)] size-4 rounded-full bg-sky-soft";

function GlobeIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" />
    </svg>
  );
}

/** Full-width pale band with the coupon tickets. The tickets mirror the live page; the colours that failed AA there are darkened. */
export function CouponSection() {
  const { title, subtitle, tab, collect } = couponSection;
  return (
    <section
      aria-labelledby="coupon-heading"
      className="ml-[calc(50%-50vw)] w-screen bg-sky-soft px-[15px] py-[60px] text-center lg:px-[30px]"
    >
      <h2 id="coupon-heading" className="font-footer text-[30px] leading-[1.5] font-semibold text-navy lg:text-[34px]">
        {title}
      </h2>
      <p className="mt-[10px] text-base text-navy">{subtitle}</p>
      <div className="mt-[50px] flex justify-center">
        <span className="inline-flex rounded-pill border border-border bg-white/85 p-[6px]">
          <span className="inline-flex h-[42px] items-center gap-2 rounded-pill bg-sky px-8 font-head text-sm font-semibold text-link">
            <GlobeIcon />
            {tab}
          </span>
        </span>
      </div>
      <ul className="mx-auto mt-[50px] grid max-w-[1000px] grid-cols-1 gap-4 text-left lg:grid-cols-3">
        {coupons.map((coupon) => (
          <li key={coupon.title} className="relative flex overflow-hidden rounded-[20px] border border-border bg-white">
            <div className="flex w-[112px] shrink-0 flex-col items-center justify-center bg-sky px-2 text-center text-link">
              <span className="text-[30px] leading-[1.7] font-semibold">{coupon.value}</span>
              <span className="mt-1 text-xs">{coupon.minSpend}</span>
            </div>
            <span aria-hidden="true" className={`${NOTCH} -top-2`} />
            <span aria-hidden="true" className={`${NOTCH} -bottom-2`} />
            <span aria-hidden="true" className="my-[13px] w-0 border-l border-dashed border-border" />
            <div className="flex min-w-0 flex-1 flex-col justify-between p-2">
              <div>
                <p className="font-head text-[18px] leading-[1.7] font-semibold text-navy">{coupon.title}</p>
                <p className="text-sm text-muted">{coupon.subtitle}</p>
              </div>
              <div className="mt-1 flex items-center justify-between gap-2">
                <span className="text-xs text-muted">{coupon.expiry}</span>
                <a
                  href={COUPON_COLLECT_URL}
                  aria-label={`${collect} ${coupon.title}`}
                  className="inline-flex h-11 items-center rounded-pill border border-sky px-[18px] font-head text-xs font-semibold text-link lg:h-[25px]"
                >
                  {collect}
                </a>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
