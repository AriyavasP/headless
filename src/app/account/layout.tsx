import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { logout } from "@/app/login/actions";
import { authStrings } from "@/config/strings";
import { getCurrentUser } from "@/lib/auth/auth-session";
import { AccountSidebar } from "./AccountNav";

export const dynamic = "force-dynamic";

export default async function AccountLayout({ children }: { children: ReactNode }) {
  const currentUser = await getCurrentUser();
  if (currentUser.status === "anonymous") redirect("/login/?redirect=%2Faccount%2F");

  const user = currentUser.user;
  const displayName = user.displayName;
  const email = "email" in user && typeof user.email === "string" ? user.email : undefined;
  const initial = displayName.trim().slice(0, 1).toUpperCase();

  return (
    <div className="container-page pb-14">
      <div className="mx-auto max-w-[1280px]">
        <h1 className="pt-6 pb-4 text-center font-head text-[24px] font-semibold text-navy sm:pt-[60px] sm:pb-[40px] sm:text-[28px]">
          {authStrings.accountPageTitle}
        </h1>
        <div className="mt-4 grid gap-3 lg:grid-cols-[262px_1fr] lg:gap-4">
          <aside className="min-w-0 self-start rounded-[16px] border border-border bg-white">
            <div className="flex items-center gap-3 p-4 sm:p-6">
              <span
                aria-hidden="true"
                className="flex size-10 shrink-0 items-center justify-center rounded-full bg-navy font-head text-[16px] font-semibold text-white lg:size-11 lg:text-[18px]"
              >
                {initial}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-head text-[16px] font-semibold text-navy lg:text-[18px]">{displayName}</p>
                {email ? <p className="truncate text-[14px] text-muted">{email}</p> : null}
              </div>
              <form action={logout} className="lg:hidden">
                <button
                  type="submit"
                  className="min-h-11 shrink-0 px-2 text-[14px] text-muted hover:text-navy"
                >
                  {authStrings.logout}
                </button>
              </form>
            </div>
            <AccountSidebar />
            <form action={logout} className="hidden border-t border-border lg:block">
              <button
                type="submit"
                className="min-h-11 w-full px-5 text-left text-[16px] text-navy hover:text-sky sm:px-8"
              >
                {authStrings.logout}
              </button>
            </form>
          </aside>
          <section className="relative min-w-0 rounded-[16px] border border-border bg-white p-4 sm:p-6 lg:p-8">
            {children}
          </section>
        </div>
      </div>
    </div>
  );
}
