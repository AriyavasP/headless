import Link from "next/link";
import { SITE_NAME } from "@/config/site";

export function Logo() {
  return (
    <Link id="site-logo" href="/" className="text-xl font-bold text-navy">
      {SITE_NAME}
    </Link>
  );
}
