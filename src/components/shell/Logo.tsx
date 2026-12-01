import Link from "next/link";
import { SITE_NAME } from "@/config/site";

export function Logo() {
  return (
    <Link id="site-logo" href="/" className="inline-flex min-h-11 items-center font-head text-[22px] font-bold text-navy lg:min-h-0">
      {SITE_NAME}
    </Link>
  );
}
