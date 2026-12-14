import type { Coupon } from "@/config/home";
import CollectButton from "./CollectButton";

const NOTCH = "absolute left-[calc(112px-8px+0.5px)] size-4 rounded-full bg-notch";

function ClockIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

type Props = {
  card: Coupon;
  code: string;
  collectLabel: string;
  collectedLabel: string;
  redirectTo: string;
};

export default function CouponTicket({ card, code, collectLabel, collectedLabel, redirectTo }: Props) {
  return (
    <li className="coupon-ticket group/coupon relative flex min-h-[112px] overflow-hidden rounded-[20px] border border-[rgb(15_41_66/0.03)] bg-white">
      <div className="flex w-[112px] shrink-0 flex-col items-center justify-center bg-coupon px-2 text-center text-white">
        <span className="text-[30px] leading-[1.7] font-bold">{card.value}</span>
        <span className="text-[12px] leading-[1.7] font-light">{card.minSpend}</span>
      </div>
      <span aria-hidden="true" className={`${NOTCH} -top-2`} />
      <span aria-hidden="true" className={`${NOTCH} -bottom-2`} />
      <span aria-hidden="true" className="my-[13px] w-0 border-l border-dashed border-border" />
      <div className="flex min-w-0 flex-1 flex-col justify-between p-2">
        <div>
          <p className="font-head text-[18px] leading-[1.7] font-bold text-coupon-ink transition-colors duration-300 group-hover/coupon:text-coupon">{card.title}</p>
          <p className="text-sm text-dim">{card.subtitle}</p>
        </div>
        <div className="mt-1 flex items-center justify-between gap-2">
          {card.expiry ? (
            <span className="inline-flex items-center gap-1 text-[12px] text-dim">
              <ClockIcon />
              {card.expiry}
            </span>
          ) : (
            <span />
          )}
          <CollectButton
            code={code}
            label={collectLabel}
            collectedLabel={collectedLabel}
            redirectTo={redirectTo}
            ariaLabel={`${collectLabel} ${card.title}`}
            className="inline-flex h-11 items-center rounded-pill border border-coupon px-[18px] font-head text-[12px] font-semibold text-coupon transition-colors duration-300 group-hover/coupon:bg-coupon/15 lg:h-[25px]"
            collectedClassName="!border-border !text-dim !group-hover/coupon:bg-transparent"
          />
        </div>
      </div>
    </li>
  );
}
