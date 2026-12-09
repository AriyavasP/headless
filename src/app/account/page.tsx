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
    <main className="container-page">
      <h1 className="pt-[87px] pb-[87px] text-center font-head text-[28px] font-semibold text-navy">
        {authStrings.accountTitle}
      </h1>

      <div className="mx-2.5 w-auto max-w-[520px] rounded-[24px] border border-border bg-white p-8 lg:mx-auto lg:w-full">
        <p className="text-body">
          {authStrings.greetingPrefix}{" "}
          <span className="font-medium text-ink">
            {currentUser.user.displayName}
          </span>
        </p>

        <form action={logout} className="mt-6">
          <button
            type="submit"
            className="h-[50px] rounded-[12px] bg-navy px-8 text-base font-semibold text-white"
          >
            {authStrings.logout}
          </button>
        </form>
      </div>
    </main>
  );
}
