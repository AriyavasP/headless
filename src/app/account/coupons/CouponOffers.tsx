"use client";

import { useState } from "react";
import Link from "next/link";
import { claimCoupon } from "@/app/account/actions";
import { couponOfferCondition, couponOfferStrings } from "@/config/strings";
import type { CouponOffer } from "@/lib/auth/account-backend";

type ClaimType = "newuser" | "birthday";

function monthName(month: number | undefined): string {
  if (month === undefined || month < 1 || month > 12) return "";
  return couponOfferStrings.thaiMonths[month - 1] ?? "";
}

function OfferCard({ offer, type, title }: { offer: CouponOffer; type: ClaimType; title: string }) {
  const [pending, setPending] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [error, setError] = useState(false);

  async function handleClaim() {
    setPending(true);
    setError(false);
    try {
      const result = await claimCoupon(type);
      if (result.ok) {
        setClaimed(true);
      } else {
        setError(true);
      }
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  }

  const status = claimed ? "claimed" : offer.status;

  let reasonText: string | null = null;
  let showBirthDateLink = false;
  if (status === "ineligible") {
    if (type === "birthday" && offer.reason === "not_birth_month") {
      const month = monthName(offer.month);
      if (month) {
        reasonText = `${couponOfferStrings.birthdayMonthPrefix}${month}`;
      }
    } else if (type === "birthday" && offer.reason === "no_birth_date") {
      showBirthDateLink = true;
    } else if (offer.reason === "no_order") {
      reasonText = couponOfferStrings.reasonNoOrder;
    } else if (offer.reason === "no_email") {
      reasonText = couponOfferStrings.reasonNoEmail;
    }
  }

  return (
    <div className="rounded border border-border bg-white p-4 sm:p-5">
      <p className="font-head text-[16px] font-medium text-navy sm:text-[19px]">{title}</p>
      <p className="mt-2 text-[13px] text-dim">{couponOfferCondition(offer.amount, offer.minSpend)}</p>
      <div className="mt-3">
        {status === "claimable" && (
          <button
            type="button"
            disabled={pending}
            onClick={handleClaim}
            className="shrink-0 whitespace-nowrap rounded-pill border border-ticket-red px-4 h-[30px] font-head text-[13px] font-semibold text-ticket-red transition-colors duration-300 hover:bg-ticket-red hover:text-white focus-visible:bg-ticket-red focus-visible:text-white disabled:opacity-50"
          >
            {pending ? couponOfferStrings.claiming : couponOfferStrings.claim}
          </button>
        )}
        {status === "claimed" && <p className="text-[13px] text-dim">{couponOfferStrings.claimed}</p>}
        {status === "ineligible" && showBirthDateLink && (
          <Link href="/account/details/" className="text-[13px] text-ticket-red">
            {couponOfferStrings.birthdayNoBirthDateLink}
          </Link>
        )}
        {status === "ineligible" && !showBirthDateLink && reasonText && (
          <p className="text-[13px] text-dim">{reasonText}</p>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sale">
          {couponOfferStrings.claimFailed}
        </p>
      )}
    </div>
  );
}

export default function CouponOffers({
  offers,
}: {
  offers: { newUser: CouponOffer; birthday: CouponOffer };
}) {
  const hideNewUser =
    offers.newUser.status === "ineligible" &&
    (offers.newUser.reason === "has_order" || offers.newUser.reason === "legacy_active");

  return (
    <div className="mt-5 grid grid-cols-1 gap-4 xl:grid-cols-2">
      {!hideNewUser && (
        <OfferCard offer={offers.newUser} type="newuser" title={couponOfferStrings.newUserTitle} />
      )}
      <OfferCard offer={offers.birthday} type="birthday" title={couponOfferStrings.birthdayTitle} />
    </div>
  );
}
