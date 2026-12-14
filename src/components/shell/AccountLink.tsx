import Link from "next/link";
import { HeaderUserIcon } from "@/components/icons";
import { authStrings } from "@/config/strings";
import { getCurrentUser } from "@/lib/auth/auth-session";
import LoginModal from "@/app/login/LoginModal";

const linkClassName =
  "relative flex h-10 w-10 items-center justify-center text-ink transition-colors duration-200 hover:text-sky focus-visible:text-sky after:absolute after:-inset-0.5 after:content-[''] lg:after:hidden";

export async function AccountLink() {
  const currentUser = await getCurrentUser();
  const signedIn = currentUser.status === "signed-in";

  if (signedIn) {
    return (
      <Link
        href="/account/"
        aria-label={authStrings.accountSignedIn}
        className={linkClassName}
      >
        <HeaderUserIcon className="h-4 w-4" />
      </Link>
    );
  }

  return (
    <LoginModal
      ariaLabel={authStrings.accountSignIn}
      className={linkClassName}
    >
      <HeaderUserIcon className="h-4 w-4" />
    </LoginModal>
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
