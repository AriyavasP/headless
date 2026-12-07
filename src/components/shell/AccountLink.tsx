import Link from "next/link";
import { UserIcon } from "@/components/icons";
import { authStrings } from "@/config/strings";
import { getCurrentUser } from "@/lib/auth/auth-session";

const linkClassName =
  "relative flex h-11 w-11 items-center justify-center text-navy lg:h-10 lg:w-10";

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
      <UserIcon className="h-6 w-6" />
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
      <UserIcon className="h-6 w-6" />
    </Link>
  );
}
