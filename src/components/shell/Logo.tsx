import Link from "next/link";
import { SITE_NAME } from "@/config/site";

// public/brand/logo.webp is 300 x 94; shown 110 px wide, the size on the live site.
export function Logo() {
  return (
    <Link id="site-logo" href="/" className="inline-flex min-h-11 items-center justify-self-center lg:min-h-0 lg:justify-self-center xl:justify-self-start">
      <img src="/brand/logo.webp" alt={SITE_NAME} width={300} height={94} className="h-auto w-[110px]" />
    </Link>
  );
}
