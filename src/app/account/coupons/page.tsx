import type { Metadata } from "next";
import { pageTitle } from "@/config/site";
import { accountPageStrings, authStrings } from "@/config/strings";
import { getCoupons } from "@/lib/account/data";

export const metadata: Metadata = { title: pageTitle(authStrings.menuCoupons, 1) };

export default async function CouponsPage() {
  const coupons = await getCoupons();
  return (
    <>
      <h2 className="font-head text-[28px] font-semibold text-navy">{accountPageStrings.couponsHeading}</h2>
      {coupons.length === 0 ? (
        <p className="mt-6 text-body">{accountPageStrings.noCoupons}</p>
      ) : (
        <ul className="mt-5 grid gap-5 xl:grid-cols-2">
          {coupons.map((c) => (
            <li key={c.id} className="flex overflow-hidden rounded-[8px] border border-border shadow-sm">
              <div className="flex w-[150px] shrink-0 flex-col items-center justify-center bg-total-red px-3 py-4 text-white">
                <span className="font-head text-[36px] leading-none font-semibold">{c.value}</span>
                <span className="mt-2 text-[13px]">{c.minSpend}</span>
              </div>
              <div className="flex min-w-0 flex-1 flex-col justify-center gap-3 border-l border-dashed border-border px-5 py-4">
                <p className="truncate font-head text-[20px] text-navy">{c.title}</p>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[14px] text-dim">{c.expiry}</span>
                  <button type="button" className="rounded-pill border border-total-red px-4 py-1 text-[14px] font-semibold text-total-red">
                    {accountPageStrings.useCoupon}
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
