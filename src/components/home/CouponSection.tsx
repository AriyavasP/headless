import { SectionHeading } from "./SectionHeading";
import CollectCouponLink from "./CollectCouponLink";
import { COUPON_COLLECT_URL, COUPON_SUBTITLE, couponSection } from "@/config/home";
import { loadSection } from "@/lib/loadSection";
import { getWooClient } from "@/lib/woocommerce";
import { stillValid, toCouponCard } from "@/lib/woocommerce/coupons";

const NOTCH = "absolute left-[calc(112px-8px+0.5px)] size-4 rounded-full bg-notch";

function GlobeIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

/**
 * Full-width pale band with the coupon tickets, in the live colours (tokens coupon, coupon-ink, dim): a sky panel with
 * white text, a dark title, grey detail lines. Those are the live site's values, so some pairs sit below 4.5:1
 * (marked data-brand-colors).
 */
export async function CouponSection() {
  const { title, subtitle, tab, collect } = couponSection;
  // Coupons come from WooCommerce. Expired ones are dropped; with none left (or if the shop cannot be reached)
  // the whole section is left out, so a coupon strip never shows stale or placeholder offers.
  const result = await loadSection(async () => stillValid(await getWooClient().listCoupons()));
  if (result.status !== "ok") return null;
  const valid = result.items.map((c) => toCouponCard(c, COUPON_SUBTITLE));
  return (
    <section
      aria-labelledby="coupon-heading"
      data-brand-colors
      className="ml-[calc(50%-50vw)] w-screen bg-sky-soft px-[15px] pt-[64px] pb-[92px] text-center lg:px-[30px]"
    >
      <SectionHeading id="coupon-heading" title={title} subtitle={subtitle} />
      <div className="mt-[50px] flex justify-center">
        <span className="coupon-tab inline-flex rounded-pill border border-[rgb(15_41_66/0.03)] bg-white/85 p-[6px]">
          <span className="coupon-tab-active inline-flex h-[42px] items-center gap-2 rounded-pill bg-coupon px-8 font-head text-sm font-semibold text-white">
            <GlobeIcon />
            {tab}
          </span>
        </span>
      </div>
      <ul className="mx-auto mt-[58px] grid max-w-[1000px] grid-cols-1 gap-4 text-left lg:grid-cols-3">
        {valid.map((coupon) => (
          <li key={coupon.title} className="coupon-ticket group/coupon relative flex min-h-[112px] overflow-hidden rounded-[20px] border border-[rgb(15_41_66/0.03)] bg-white">
            <div className="flex w-[112px] shrink-0 flex-col items-center justify-center bg-coupon px-2 text-center text-white">
              <span className="text-[30px] leading-[1.7] font-bold">{coupon.value}</span>
              <span className="text-[12px] leading-[1.7] font-light">{coupon.minSpend}</span>
            </div>
            <span aria-hidden="true" className={`${NOTCH} -top-2`} />
            <span aria-hidden="true" className={`${NOTCH} -bottom-2`} />
            <span aria-hidden="true" className="my-[13px] w-0 border-l border-dashed border-border" />
            <div className="flex min-w-0 flex-1 flex-col justify-between p-2">
              <div>
                <p className="font-head text-[18px] leading-[1.7] font-bold text-coupon-ink transition-colors duration-300 group-hover/coupon:text-coupon">{coupon.title}</p>
                <p className="text-sm text-dim">{coupon.subtitle}</p>
              </div>
              <div className="mt-1 flex items-center justify-between gap-2">
                {coupon.expiry ? (
                  <span className="inline-flex items-center gap-1 text-[12px] text-dim">
                    <ClockIcon />
                    {coupon.expiry}
                  </span>
                ) : (
                  <span />
                )}
                <CollectCouponLink
                  href={COUPON_COLLECT_URL}
                  ariaLabel={`${collect} ${coupon.title}`}
                  className="inline-flex h-11 items-center rounded-pill border border-coupon px-[18px] font-head text-[12px] font-semibold text-coupon transition-colors duration-300 group-hover/coupon:bg-coupon/15 lg:h-[25px]"
                >
                  {collect}
                </CollectCouponLink>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
