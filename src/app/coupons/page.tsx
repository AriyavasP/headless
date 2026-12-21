import { SectionHeading } from "@/components/home/SectionHeading";
import CouponTicket from "@/components/coupons/CouponTicket";
import { couponSection, COUPON_SUBTITLE } from "@/config/home";
import { pageTitle } from "@/config/site";
import { loadSection } from "@/lib/loadSection";
import { getWooClient } from "@/lib/woocommerce";
import { stillValid, toCouponCard } from "@/lib/woocommerce/coupons";

export const dynamic = "force-dynamic";

export const metadata = {
  title: pageTitle("เก็บโค้ดส่วนลด", 1),
  description: "รวมโค้ดส่วนลดและคูปองพิเศษจาก 1577shop อัปเดตโปรโมชั่นล่าสุด",
  alternates: { canonical: "/coupons/" },
};

function GlobeIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" />
    </svg>
  );
}

export default async function CouponsPage() {
  const { title, subtitle, tab, collect } = couponSection;
  const result = await loadSection(async () => stillValid(await getWooClient().listCoupons()));

  if (result.status !== "ok" || result.items.length === 0) {
    return (
      <div className="ml-[calc(50%-50vw)] w-screen bg-sky-soft px-[15px] pt-[64px] pb-[92px] text-center lg:px-[30px]">
        <SectionHeading id="coupons-empty-heading" title={title} subtitle={subtitle} as="h1" />
        <p className="mt-8 text-base text-dim">ยังไม่มีคูปองในขณะนี้</p>
        <div className="mt-8 flex justify-center">
          <a
            href="/products/"
            className="inline-flex h-[44px] items-center rounded-pill border border-coupon px-8 font-head text-sm font-semibold text-coupon hover:bg-coupon hover:text-white transition-colors"
          >
            กลับไปช้อปปิ้ง
          </a>
        </div>
      </div>
    );
  }

  const valid = result.items;

  return (
    <div className="ml-[calc(50%-50vw)] w-screen bg-sky-soft px-[15px] pt-[64px] pb-[92px] text-center lg:px-[30px]">
      <SectionHeading id="coupons-heading" title={title} subtitle={subtitle} as="h1" />
      <div className="mt-[50px] flex justify-center">
        <span className="coupon-tab inline-flex rounded-pill border border-[rgb(15_41_66/0.03)] bg-white/85 p-[6px]">
          <span className="coupon-tab-active inline-flex h-[42px] items-center gap-2 rounded-pill bg-coupon px-8 font-head text-sm font-semibold text-white">
            <GlobeIcon />
            {tab}
          </span>
        </span>
      </div>
      <ul className="mx-auto mt-[58px] grid max-w-[1000px] grid-cols-1 gap-4 text-left lg:grid-cols-2">
        {valid.map((coupon) => {
          const card = toCouponCard(coupon, COUPON_SUBTITLE);
          return (
            <CouponTicket
              key={card.title}
              card={card}
              code={coupon.code}
              collectLabel={collect}
              useLabel="ใช้"
              redirectTo="/coupons/"
            />
          );
        })}
      </ul>
      <div className="mt-8 flex justify-center">
        <a
          href="/account/coupons/"
          className="text-sm text-dim underline-offset-2 hover:underline"
        >
          ดูคูปองของฉัน
        </a>
      </div>
    </div>
  );
}
