import Link from "next/link";
import { SITE_NAME } from "@/config/site";

export function Logo() {
  return (
    <Link id="site-logo" href="/" className="font-head text-[22px] font-bold text-navy">
      {SITE_NAME}
    </Link>
  );
}
