import type { Metadata } from "next";
import { pageTitle } from "@/config/site";
import { accountPageStrings, authStrings } from "@/config/strings";
import { getCouponPage } from "@/lib/account/data";
import CouponList from "./CouponList";
import CouponOffers from "./CouponOffers";

export const metadata: Metadata = { title: pageTitle(authStrings.menuCoupons, 1) };

export default async function CouponsPage() {
  const { coupons, offers } = await getCouponPage();
  return (
    <>
      <h2 className="font-head text-[22px] font-semibold text-navy sm:text-[28px]">{accountPageStrings.couponsHeading}</h2>
      {offers && <CouponOffers offers={offers} />}
      {coupons.length === 0 ? (
        <p className="mt-6 text-body">{accountPageStrings.noCoupons}</p>
      ) : (
        <CouponList coupons={coupons} />
      )}
    </>
  );
}
