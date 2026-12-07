import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { pageTitle } from "@/config/site";
import { authStrings } from "@/config/strings";
import { beginLogin } from "@/app/login/actions";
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
};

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

        {providers.length === 0 ? (
          <div className="mt-6 rounded-media border border-border bg-sky-soft px-3 py-2 text-sm text-body">
            {authStrings.noProviders}
          </div>
        ) : (
          <div className="mt-6 rounded-media border border-border bg-white p-4 lg:p-6">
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
        )}
      </div>
    </main>
  );
}
