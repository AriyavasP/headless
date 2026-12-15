import { SectionHeading } from "./SectionHeading";
import CouponTicket from "@/components/coupons/CouponTicket";
import { COUPON_SUBTITLE, couponSection } from "@/config/home";
import { loadSection } from "@/lib/loadSection";
import { getWooClient } from "@/lib/woocommerce";
import { stillValid, toCouponCard } from "@/lib/woocommerce/coupons";

function GlobeIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" />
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
  const result = await loadSection(async () => stillValid(await getWooClient().listCoupons({ cached: true })));
  if (result.status !== "ok") return null;
  const valid = result.items;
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
        {valid.map((coupon) => {
          const card = toCouponCard(coupon, COUPON_SUBTITLE);
          return (
            <CouponTicket
              key={card.title}
              card={card}
              code={coupon.code}
              collectLabel={collect}
              useLabel="ใช้"
              redirectTo="/"
            />
          );
        })}
      </ul>
      {valid.length > 0 && (
        <div className="mt-8 flex justify-center">
          <a
            href="/coupons/"
            className="inline-flex h-[44px] items-center rounded-pill border border-coupon px-8 font-head text-sm font-semibold text-coupon hover:bg-coupon hover:text-white transition-colors"
          >
            ดูคูปองทั้งหมด
          </a>
        </div>
      )}
    </section>
  );
}
