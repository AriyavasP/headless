import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { pageTitle } from "@/config/site";
import { emailAuthStrings } from "@/config/strings";
import { passwordSignUp } from "@/app/login/password-actions";
import { safeRedirect } from "@/lib/auth/auth-backend";
import { getCurrentUser } from "@/lib/auth/auth-session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: pageTitle(emailAuthStrings.registerTitle, 1),
};

type RegisterSearchParams = Promise<{
  error?: string | string[];
  redirect?: string | string[];
  sent?: string | string[];
}>;

type RegisterPageProps = {
  searchParams: RegisterSearchParams;
};

const errorMessages: Record<string, string> = {
  invalid_credentials: emailAuthStrings.errorInvalidCredentials,
  register_failed: emailAuthStrings.errorRegisterFailed,
  invalid_request: emailAuthStrings.errorInvalidRequest,
  too_many_attempts: emailAuthStrings.errorTooManyAttempts,
  unavailable: emailAuthStrings.errorUnavailable,
};

export default async function RegisterPage({ searchParams }: RegisterPageProps) {
  const sp = await searchParams;
  const currentUser = await getCurrentUser();

  if (currentUser.status === "signed-in") {
    redirect("/account/");
  }

  const redirectTo = safeRedirect(sp.redirect);
  const sent = sp.sent === "1";
  const errorCode = typeof sp.error === "string" ? sp.error : undefined;
  const errorMessage =
    errorCode !== undefined
      ? errorMessages[errorCode] ?? emailAuthStrings.errorFailed
      : null;
  const loginHref = `/login/?redirect=${encodeURIComponent(redirectTo)}`;

  return (
    <main className="container-page">
      <h1 className="pt-[87px] pb-[87px] text-center font-head text-[28px] font-semibold text-navy">
        {emailAuthStrings.registerTitle}
      </h1>

      <div className="mx-2.5 w-auto max-w-[520px] rounded-[24px] border border-border bg-white p-8 lg:mx-auto lg:w-full">
        {sent ? (
          <>
            <h2 className="font-head text-[22px] font-semibold text-navy">
              {emailAuthStrings.registerSentTitle}
            </h2>
            <div className="mt-2 h-[3px] w-9 bg-coupon" />
            <p className="mt-6 text-base leading-7 text-body">
              {emailAuthStrings.registerSentMessage}
            </p>
            <div className="mt-6">
              <Link href={loginHref} className="text-sm text-body underline">
                {emailAuthStrings.loginLink}
              </Link>
            </div>
          </>
        ) : (
          <>
            <h2 className="font-head text-[22px] font-semibold text-navy">
              {emailAuthStrings.registerTitle}
            </h2>
            <div className="mt-2 h-[3px] w-9 bg-coupon" />

            {errorMessage ? (
              <div
                role="alert"
                className="mt-6 rounded-[8px] border border-border bg-sky-soft px-4 py-3 text-sm text-body"
              >
                {errorMessage}
              </div>
            ) : null}

            <form action={passwordSignUp} className="mt-6">
              <input type="hidden" name="redirect" value={redirectTo} />
              <div className="space-y-5">
                <div>
                  <label htmlFor="email" className="sr-only">
                    {emailAuthStrings.emailLabel}
                  </label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    maxLength={254}
                    placeholder={emailAuthStrings.emailLabel}
                    className="h-[50px] w-full rounded-pill border border-border bg-white px-5 text-base text-navy placeholder:text-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-navy/40"
                  />
                </div>

                <button
                  type="submit"
                  className="h-[50px] w-full rounded-[12px] bg-navy text-base font-semibold text-white shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-navy/40"
                >
                  {emailAuthStrings.signUpButton}
                </button>
              </div>
            </form>

            <div className="mt-4">
              <Link href={loginHref} className="text-sm text-body underline">
                {emailAuthStrings.loginLink}
              </Link>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
