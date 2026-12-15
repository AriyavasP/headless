import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { authStrings } from "@/config/strings";
import { getCurrentUser } from "@/lib/auth/auth-session";
import { AccountSidebar, AccountTabs } from "./AccountNav";

export const dynamic = "force-dynamic";

export default async function AccountLayout({ children }: { children: ReactNode }) {
  const currentUser = await getCurrentUser();
  if (currentUser.status === "anonymous") redirect("/login/?redirect=%2Faccount%2F");

  return (
    <div className="container-page pb-14">
      <h1 className="pt-[60px] pb-[40px] text-center font-head text-[28px] font-semibold text-navy">
        {authStrings.accountPageTitle}
      </h1>
      <div className="mx-auto max-w-[1280px]">
        <div className="rounded-[16px] border border-border bg-white p-4 lg:p-[18px]">
          <AccountTabs />
        </div>
        <div className="mt-4 grid gap-4 lg:grid-cols-[262px_1fr]">
          <AccountSidebar />
          <section className="relative rounded-[16px] border border-border bg-white p-6 lg:p-8">{children}</section>
        </div>
      </div>
    </div>
  );
}
