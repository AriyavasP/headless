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
  const errorCode = typeof sp.error === "string" ? sp.error : undefined;
  const errorMessage =
    errorCode !== undefined
      ? errorMessages[errorCode] ?? emailAuthStrings.errorFailed
      : null;
  const loginHref = `/login/?redirect=${encodeURIComponent(redirectTo)}`;

  return (
    <main className="container-page py-8 lg:py-10">
      <div className="mx-auto w-full max-w-md">
        <h1 className="text-title font-semibold text-navy">
          {emailAuthStrings.registerTitle}
        </h1>

        {errorMessage ? (
          <div
            role="alert"
            className="mt-4 rounded-media border border-border bg-sky-soft px-3 py-2 text-sm text-body"
          >
            {errorMessage}
          </div>
        ) : null}

        <form
          action={passwordSignUp}
          className="mt-6 rounded-media border border-border bg-white p-4 lg:p-6"
        >
          <input type="hidden" name="redirect" value={redirectTo} />
          <div className="space-y-4">
            <div className="space-y-1">
              <label
                htmlFor="email"
                className="block text-sm font-medium text-navy"
              >
                {emailAuthStrings.emailLabel}
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                className="min-h-11 w-full rounded-media border border-border bg-white px-3 py-2 text-sm text-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-navy/40"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="password"
                className="block text-sm font-medium text-navy"
              >
                {emailAuthStrings.passwordLabel}
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={256}
                className="min-h-11 w-full rounded-media border border-border bg-white px-3 py-2 text-sm text-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-navy/40"
              />
              <p className="text-xs text-body">
                {emailAuthStrings.passwordRequirement}
              </p>
            </div>

            <button
              type="submit"
              className="flex min-h-11 w-full items-center justify-center rounded-pill border border-border bg-white px-4 py-2 text-sm font-medium text-navy transition hover:bg-sky-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-navy/40"
            >
              {emailAuthStrings.signUpButton}
            </button>
          </div>
        </form>

        <div className="mt-4 text-sm">
          <Link
            href={loginHref}
            className="inline-flex min-h-11 items-center text-navy underline decoration-border underline-offset-4 hover:text-body"
          >
            {emailAuthStrings.loginLink}
          </Link>
        </div>
      </div>
    </main>
  );
}
