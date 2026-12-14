"use client";

import type React from "react";
import { useRouter } from "next/navigation";
import { isCouponsAccountLinked } from "@/lib/collectedCoupons";

type CollectCouponLinkProps = {
  href: string;
  ariaLabel: string;
  className: string;
  children: React.ReactNode;
};

export default function CollectCouponLink({
  href,
  ariaLabel,
  className,
  children,
}: CollectCouponLinkProps) {
  const router = useRouter();

  const handleClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (!isCouponsAccountLinked()) {
      event.preventDefault();
      router.push("/login/?redirect=%2F");
    }
  };

  return (
    <a href={href} aria-label={ariaLabel} className={className} onClick={handleClick}>
      {children}
    </a>
  );
}
