import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { pageTitle } from "@/config/site";
import { linkStrings } from "@/config/strings";
import { confirmLink } from "@/app/login/link/actions";
import { readPendingToken } from "@/lib/auth/auth-session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: pageTitle(linkStrings.title, 1),
};

type LinkSearchParams = Promise<{
  error?: string | string[];
}>;

type LinkPageProps = {
  searchParams: LinkSearchParams;
};

const errorMessages: Record<string, string> = {
  bad_password: linkStrings.errorBadPassword,
  invalid_request: linkStrings.errorInvalidRequest,
  unavailable: linkStrings.errorUnavailable,
};

export default async function LinkAccountPage({ searchParams }: LinkPageProps) {
  const pending = await readPendingToken();

  if (!pending) {
    redirect("/login/");
  }

  const sp = await searchParams;
  const errorCode = typeof sp.error === "string" ? sp.error : undefined;
  const errorMessage =
    errorCode !== undefined ? errorMessages[errorCode] ?? null : null;

  return (
    <main className="container-page py-8 lg:py-10">
      <div className="mx-auto w-full max-w-md">
        <h1 className="text-title font-semibold text-navy">
          {linkStrings.heading}
        </h1>

        <p className="mt-4 text-sm text-body">{linkStrings.explanation}</p>

        {errorMessage ? (
          <div
            role="alert"
            className="mt-4 rounded-media border border-border bg-sky-soft px-3 py-2 text-sm text-body"
          >
            {errorMessage}
          </div>
        ) : null}

        <form
          action={confirmLink}
          className="mt-6 rounded-media border border-border bg-white p-4 lg:p-6"
        >
          <div>
            <label
              htmlFor="password"
              className="block text-sm font-medium text-navy"
            >
              {linkStrings.passwordLabel}
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              maxLength={256}
              className="mt-1 w-full rounded-media border border-border bg-white px-3 py-2 text-sm text-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-navy/40"
            />
          </div>

          <button
            type="submit"
            className="mt-4 flex min-h-11 w-full items-center justify-center rounded-pill bg-navy px-4 py-2 text-sm font-medium text-white transition hover:bg-navy/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-navy/40"
          >
            {linkStrings.submit}
          </button>
        </form>

        <Link
          href="/login/"
          className="mt-4 inline-flex text-sm font-medium text-navy underline-offset-4 hover:underline"
        >
          {linkStrings.cancel}
        </Link>
      </div>
    </main>
  );
}
