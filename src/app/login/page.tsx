import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { pageTitle } from "@/config/site";
import { authStrings, emailAuthStrings } from "@/config/strings";
import { beginLogin } from "@/app/login/actions";
import { passwordSignIn } from "@/app/login/password-actions";
import { getProviders, safeRedirect } from "@/lib/auth/auth-backend";
import { getCurrentUser } from "@/lib/auth/auth-session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: pageTitle(authStrings.loginTitle, 1),
};

type LoginSearchParams = Promise<{
  error?: string | string[];
  redirect?: string | string[];
}>;

type LoginPageProps = {
  searchParams: LoginSearchParams;
};

const providerLabels: Record<string, string> = {
  google: authStrings.providerGoogle,
  line: authStrings.providerLine,
  facebook: authStrings.providerFacebook,
  mock: authStrings.providerMock,
};

const errorMessages: Record<string, string> = {
  cancelled: authStrings.errorCancelled,
  invalid_state: authStrings.errorInvalidState,
  password_required: authStrings.errorPasswordRequired,
  email_required: authStrings.errorEmailRequired,
  failed: authStrings.errorFailed,
  unavailable: authStrings.errorUnavailable,
  invalid_credentials: emailAuthStrings.errorInvalidCredentials,
  register_failed: emailAuthStrings.errorRegisterFailed,
  invalid_request: emailAuthStrings.errorInvalidRequest,
  too_many_attempts: emailAuthStrings.errorTooManyAttempts,
};

function getLostPasswordUrl(): string | null {
  const rawBase = process.env.WOOCOMMERCE_BASE_URL?.trim();
  if (!rawBase) {
    return null;
  }

  try {
    const base = new URL(rawBase);
    if (base.protocol !== "http:" && base.protocol !== "https:") {
      return null;
    }

    const basePath = base.pathname.replace(/\/+$/, "");
    return `${base.origin}${basePath}/my-account/lost-password/`;
  } catch {
    return null;
  }
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const sp = await searchParams;
  const currentUser = await getCurrentUser();

  if (currentUser.status === "signed-in") {
    redirect("/account/");
  }

  const providers = await getProviders();
  const redirectTo = safeRedirect(sp.redirect);
  const errorCode = typeof sp.error === "string" ? sp.error : undefined;
  const errorMessage =
    errorCode !== undefined
      ? errorMessages[errorCode] ?? authStrings.errorFailed
      : null;
  const registerHref = `/register/?redirect=${encodeURIComponent(redirectTo)}`;
  const lostPasswordUrl = getLostPasswordUrl();

  return (
    <main className="container-page py-8 lg:py-10">
      <div className="mx-auto w-full max-w-md">
        <h1 className="text-title font-semibold text-navy">
          {authStrings.loginTitle}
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
          action={passwordSignIn}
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
                autoComplete="current-password"
                required
                maxLength={256}
                className="min-h-11 w-full rounded-media border border-border bg-white px-3 py-2 text-sm text-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-navy/40"
              />
            </div>

            <button
              type="submit"
              className="flex min-h-11 w-full items-center justify-center rounded-pill border border-border bg-white px-4 py-2 text-sm font-medium text-navy transition hover:bg-sky-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-navy/40"
            >
              {emailAuthStrings.signInButton}
            </button>
          </div>
        </form>

        <div className="mt-4 flex flex-col gap-1 text-sm sm:flex-row sm:items-center sm:justify-between">
          <Link
            href={registerHref}
            className="inline-flex min-h-11 items-center text-navy underline decoration-border underline-offset-4 hover:text-body"
          >
            {emailAuthStrings.registerLink}
          </Link>

          {lostPasswordUrl ? (
            <a
              href={lostPasswordUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center text-navy underline decoration-border underline-offset-4 hover:text-body"
            >
              {emailAuthStrings.forgotPasswordLink}
            </a>
          ) : null}
        </div>

        {providers.length > 0 ? (
          <div className="mt-6 rounded-media border border-border bg-white p-4 lg:p-6">
            <p className="mb-3 text-sm text-body">
              {emailAuthStrings.orContinueWith}
            </p>
            <div className="space-y-3">
              {providers.map((provider) => (
                <form key={provider} action={beginLogin}>
                  <input type="hidden" name="provider" value={provider} />
                  <input type="hidden" name="redirect" value={redirectTo} />
                  <button
                    type="submit"
                    className="flex min-h-11 w-full items-center justify-center rounded-pill border border-border bg-white px-4 py-2 text-sm font-medium text-navy transition hover:bg-sky-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-navy/40"
                  >
                    {providerLabels[provider] ?? provider}
                  </button>
                </form>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </main>
  );
}
