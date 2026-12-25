import type { Metadata } from "next";
import { pageTitle } from "@/config/site";
import { accountDashboardStrings as dashboard, accountPageStrings, authStrings } from "@/config/strings";
import { getAddresses, getCoupons, getOrders, getProfile } from "@/lib/account/data";
import { getCurrentUser } from "@/lib/auth/auth-session";
import { formatMoney } from "@/lib/money";
import DashboardTiles from "./DashboardTiles";

export const metadata: Metadata = { title: pageTitle(authStrings.accountTitle, 1) };

function displayNameFromUser(user: unknown): string {
  if (typeof user === "string") return user;
  if (user && typeof user === "object") {
    if ("displayName" in user && typeof user.displayName === "string") return user.displayName;
    if ("name" in user && typeof user.name === "string") return user.name;
  }
  return "";
}

export default async function AccountPage() {
  const [orders, coupons, addresses, profile, user] = await Promise.all([
    getOrders(),
    getCoupons(),
    getAddresses(),
    getProfile(""),
    getCurrentUser(),
  ]);

  const displayName = profile.displayName || displayNameFromUser(user);
  const addressCount = addresses.filter((a) => a.rows?.some((row) => row.value.trim() !== "")).length;
  const latestOrder = orders[0];
  const shippingAddress = addresses.find((a) => a.kind === "shipping");
  const shippingEmpty = !shippingAddress?.rows?.some((row) => row.value.trim() !== "");
  const tasks: { href: string; label: string }[] = [];
  if (shippingEmpty) tasks.push({ href: "/account/addresses/shipping/", label: dashboard.addShippingAddress });
  if (profile.birthDate === null) tasks.push({ href: "/account/details/", label: dashboard.recordBirthDate });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="font-head text-[20px] font-semibold text-navy">{authStrings.greetingPrefix} {displayName}</h2>
        <p className="mt-1 text-body">{dashboard.description}</p>
      </div>

      <DashboardTiles
        tiles={[
          { href: "/account/orders/", label: authStrings.menuOrders, icon: "bag", count: String(orders.length) },
          { href: "/account/wishlist/", label: authStrings.menuWishlist, icon: "heart" },
          { href: "/account/coupons/", label: authStrings.menuCoupons, icon: "gift", count: String(coupons.length) },
          { href: "/account/addresses/", label: authStrings.menuAddresses, icon: "pin", count: `${addressCount} / 2` },
        ]}
      />

      <section className="rounded-[16px] border border-border p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-head text-[18px] font-semibold text-navy">{dashboard.latestOrder}</h3>
          {latestOrder && (
            <a href="/account/orders/" className="rounded-pill bg-slate-bg bg-[linear-gradient(var(--color-navy),var(--color-navy))] bg-[length:0%_100%] bg-left bg-no-repeat px-4 py-1.5 text-[14px] text-slate transition-[background-size,color] duration-500 ease-out hover:bg-[length:100%_100%] hover:text-white focus-visible:bg-[length:100%_100%] focus-visible:text-white motion-reduce:transition-none">
              {dashboard.viewAllOrders}
            </a>
          )}
        </div>
        {latestOrder ? (
          <>
            <dl className="mt-4 grid gap-3 text-[15px] text-body sm:grid-cols-2">
              <div>
                <dt className="text-[14px] text-muted">{accountPageStrings.ordersNumber}</dt>
                <dd className="font-semibold text-navy">{latestOrder.number}</dd>
              </div>
              <div>
                <dt className="text-[14px] text-muted">{accountPageStrings.ordersDate}</dt>
                <dd>{latestOrder.date}</dd>
              </div>
              <div>
                <dt className="text-[14px] text-muted">{accountPageStrings.ordersStatus}</dt>
                <dd>{latestOrder.status}</dd>
              </div>
              <div>
                <dt className="text-[14px] text-muted">{accountPageStrings.ordersTotal}</dt>
                <dd>{formatMoney({ amount: latestOrder.total * 100, currency: "THB", minorUnit: 2 })}</dd>
              </div>
            </dl>
            <a href={`/account/orders/${latestOrder.id}/`} className="mt-4 inline-flex min-h-11 items-center font-semibold text-navy underline">
              {accountPageStrings.ordersView}
            </a>
          </>
        ) : (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <p className="text-body">{accountPageStrings.ordersEmpty}</p>
            <a href="/" className="rounded-pill bg-slate-bg bg-[linear-gradient(var(--color-navy),var(--color-navy))] bg-[length:0%_100%] bg-left bg-no-repeat px-4 py-1.5 text-[14px] text-slate transition-[background-size,color] duration-500 ease-out hover:bg-[length:100%_100%] hover:text-white focus-visible:bg-[length:100%_100%] focus-visible:text-white motion-reduce:transition-none">
              {dashboard.shopNow}
            </a>
          </div>
        )}
      </section>

      {tasks.length > 0 && (
        <section className="rounded-[16px] border border-border p-4 sm:p-6">
          <h3 className="font-head text-[18px] font-semibold text-navy">{dashboard.nextSteps}</h3>
          <ul className="mt-3">
            {tasks.map((task) => (
              <li key={task.href} className="border-t border-border">
                <a href={task.href} className="flex min-h-11 items-center justify-between gap-3 py-3 text-navy">
                  <span>{task.label}</span>
                  <span aria-hidden="true">›</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
