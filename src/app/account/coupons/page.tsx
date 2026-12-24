import type { Metadata } from "next";
import { pageTitle } from "@/config/site";
import { accountPageStrings, authStrings } from "@/config/strings";
import { getCoupons } from "@/lib/account/data";
import CouponList from "./CouponList";

export const metadata: Metadata = { title: pageTitle(authStrings.menuCoupons, 1) };

export default async function CouponsPage() {
  const coupons = await getCoupons();
  return (
    <>
      <h2 className="font-head text-[22px] font-semibold text-navy sm:text-[28px]">{accountPageStrings.couponsHeading}</h2>
      {coupons.length === 0 ? (
        <p className="mt-6 text-body">{accountPageStrings.noCoupons}</p>
      ) : (
        <CouponList coupons={coupons} />
      )}
    </>
  );
}
