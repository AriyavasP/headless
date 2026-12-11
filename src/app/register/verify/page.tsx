import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { pageTitle } from "@/config/site";
import { emailAuthStrings } from "@/config/strings";
import { completeSignUp } from "@/app/login/password-actions";
import PasswordField from "@/app/login/PasswordField";
import { getCurrentUser } from "@/lib/auth/auth-session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: pageTitle(emailAuthStrings.setPasswordTitle, 1),
};

type VerifySearchParams = Promise<{
  id?: string | string[];
  token?: string | string[];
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

function isValidId(value: string | undefined): boolean {
  if (value === undefined || !/^\d+$/.test(value)) {
    return false;
  }

  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0;
}

function isValidToken(value: string | undefined): boolean {
  return value !== undefined && /^[a-f0-9]{40}$/.test(value);
}

export default async function VerifyPage({ searchParams }: VerifyPageProps) {
  const sp = await searchParams;
  const currentUser = await getCurrentUser();

  if (currentUser.status === "signed-in") {
    redirect("/account/");
  }

  const id = paramValue(sp.id);
  const token = paramValue(sp.token);
  const errorCode = paramValue(sp.error);
  const validLink = isValidId(id) && isValidToken(token);
  const errorMessage =
    errorCode !== undefined
      ? errorMessages[errorCode] ?? emailAuthStrings.errorFailed
      : null;

  if (!validLink && errorCode === undefined) {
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
          <input type="hidden" name="id" value={id ?? ""} />
          <input type="hidden" name="token" value={token ?? ""} />
          <div className="space-y-5">
            <div>
              <label htmlFor="password" className="sr-only">
                {emailAuthStrings.passwordLabel}
              </label>
              <PasswordField
                id="password"
                name="password"
                placeholder={emailAuthStrings.passwordLabel}
                autoComplete="new-password"
                minLength={8}
              />
            </div>

            <div>
              <label htmlFor="confirm" className="sr-only">
                {emailAuthStrings.confirmPasswordLabel}
              </label>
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
