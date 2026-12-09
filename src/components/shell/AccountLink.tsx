import Link from "next/link";
import { HeaderUserIcon } from "@/components/icons";
import { authStrings } from "@/config/strings";
import { getCurrentUser } from "@/lib/auth/auth-session";

const linkClassName =
  "relative flex h-10 w-10 items-center justify-center text-ink after:absolute after:-inset-0.5 after:content-[''] lg:after:hidden";

export async function AccountLink() {
  const currentUser = await getCurrentUser();
  const signedIn = currentUser.status === "signed-in";

  return (
    <Link
      href={signedIn ? "/account/" : "/login/"}
      aria-label={
        signedIn ? authStrings.accountSignedIn : authStrings.accountSignIn
      }
      className={linkClassName}
    >
      <HeaderUserIcon className="h-4 w-4" />
    </Link>
  );
}

export function AccountLinkFallback() {
  return (
    <Link
      href="/login/"
      aria-label={authStrings.accountSignIn}
      className={linkClassName}
    >
      <HeaderUserIcon className="h-4 w-4" />
    </Link>
  );
}
