import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { pageTitle } from "@/config/site";
import { authStrings } from "@/config/strings";
import { logout } from "@/app/login/actions";
import { getCurrentUser } from "@/lib/auth/auth-session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: pageTitle(authStrings.accountTitle, 1),
};

export default async function AccountPage() {
  const currentUser = await getCurrentUser();

  if (currentUser.status === "anonymous") {
    redirect("/login/?redirect=%2Faccount%2F");
  }

  return (
    <main className="container-page py-8 lg:py-10">
      <div className="mx-auto w-full max-w-md">
        <h1 className="text-title font-semibold text-navy">
          {authStrings.accountTitle}
        </h1>

        <section className="mt-6 rounded-media border border-border bg-white p-4 lg:p-6">
          <p className="text-body">
            {authStrings.greetingPrefix}{" "}
            <span className="font-medium text-ink">
              {currentUser.user.displayName}
            </span>
          </p>

          <form action={logout} className="mt-6">
            <button
              type="submit"
              className="flex min-h-11 w-full items-center justify-center rounded-pill border border-navy bg-navy px-4 py-2 text-sm font-medium text-white transition hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-navy/40 sm:w-auto"
            >
              {authStrings.logout}
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
