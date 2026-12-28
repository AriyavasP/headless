import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { pageTitle } from "@/config/site";
import { emailAuthStrings } from "@/config/strings";
import { completeSignUp } from "@/app/login/password-actions";
import PasswordField from "@/app/login/PasswordField";
import { getCurrentUser } from "@/lib/auth/auth-session";
import { decodeSignup, SIGNUP_COOKIE } from "@/lib/auth/signup-access";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: pageTitle(emailAuthStrings.setPasswordTitle, 1),
};

type VerifySearchParams = Promise<{
  error?: string | string[];
}>;

type VerifyPageProps = {
  searchParams: VerifySearchParams;
};

const errorMessages: Record<string, string> = {
  invalid_token: emailAuthStrings.errorInvalidToken,
  password_mismatch: emailAuthStrings.errorPasswordMismatch,
  invalid_request: emailAuthStrings.errorInvalidRequest,
  too_many_attempts: emailAuthStrings.errorTooManyAttempts,
  unavailable: emailAuthStrings.errorUnavailable,
};

function paramValue(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" ? value : undefined;
}

export default async function VerifyPage({ searchParams }: VerifyPageProps) {
  const sp = await searchParams;
  const currentUser = await getCurrentUser();

  if (currentUser.status === "signed-in") {
    redirect("/account/");
  }

  const errorCode = paramValue(sp.error);
  const cookieStore = await cookies();
  const signup = decodeSignup(cookieStore.get(SIGNUP_COOKIE)?.value);
  const errorMessage =
    errorCode !== undefined
      ? errorMessages[errorCode] ?? emailAuthStrings.errorFailed
      : null;

  if (signup === null && errorCode !== "invalid_token") {
    return (
      <main className="container-page">
        <h1 className="pt-[87px] pb-[87px] text-center font-head text-[28px] font-semibold text-navy">
          {emailAuthStrings.setPasswordTitle}
        </h1>

        <div className="mx-2.5 w-auto max-w-[520px] rounded-[24px] border border-border bg-white p-8 lg:mx-auto lg:w-full">
          <h2 className="font-head text-[22px] font-semibold text-navy">
            {emailAuthStrings.invalidLinkTitle}
          </h2>
          <div className="mt-2 h-[3px] w-9 bg-coupon" />
          <p className="mt-6 text-base leading-7 text-body">
            {emailAuthStrings.errorInvalidToken}
          </p>
          <div className="mt-6">
            <Link href="/register/" className="text-sm text-body underline">
              {emailAuthStrings.registerLink}
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="container-page">
      <h1 className="pt-[87px] pb-[87px] text-center font-head text-[28px] font-semibold text-navy">
        {emailAuthStrings.setPasswordTitle}
      </h1>

      <div className="mx-2.5 w-auto max-w-[520px] rounded-[24px] border border-border bg-white p-8 lg:mx-auto lg:w-full">
        <h2 className="font-head text-[22px] font-semibold text-navy">
          {emailAuthStrings.setPasswordTitle}
        </h2>
        <div className="mt-2 h-[3px] w-9 bg-coupon" />
        <p className="mt-4 text-sm text-body">
          {emailAuthStrings.setPasswordDescription}
        </p>

        {errorMessage ? (
          <div
            role="alert"
            className="mt-6 rounded-[8px] border border-border bg-sky-soft px-4 py-3 text-sm text-body"
          >
            <p>{errorMessage}</p>
            {errorCode === "invalid_token" ? (
              <Link
                href="/register/"
                className="mt-2 inline-block font-semibold underline"
              >
                {emailAuthStrings.registerLink}
              </Link>
            ) : null}
          </div>
        ) : null}

        <form action={completeSignUp} className="mt-6">
          <div className="space-y-5">
            <div>
              <PasswordField
                id="password"
                name="password"
                placeholder={emailAuthStrings.passwordLabel}
                autoComplete="new-password"
                minLength={8}
              />
            </div>

            <div>
              <PasswordField
                id="confirm"
                name="confirm"
                placeholder={emailAuthStrings.confirmPasswordLabel}
                autoComplete="new-password"
                minLength={8}
              />
              <p className="mt-2 text-xs text-body">
                {emailAuthStrings.passwordRequirement}
              </p>
            </div>

            <button
              type="submit"
              className="h-[50px] w-full rounded-[12px] bg-navy text-base font-semibold text-white shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-navy/40"
            >
              {emailAuthStrings.completeSignUpButton}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
