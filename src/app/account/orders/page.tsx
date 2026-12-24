import type { Metadata } from "next";
import { pageTitle } from "@/config/site";
import { accountPageStrings as t, authStrings } from "@/config/strings";
import { getOrders } from "@/lib/account/data";
import { formatMoney } from "@/lib/money";

export const metadata: Metadata = { title: pageTitle(authStrings.menuOrders, 1) };

export default async function OrdersPage() {
  const orders = await getOrders();
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] bg-page px-4 py-3 text-[15px] sm:px-6 sm:py-4 sm:text-[16px] text-navy">
        <p>{t.confirmEmailText}</p>
        <a href="/account/details/" className="font-semibold underline">
          {t.confirmEmailLink}
        </a>
      </div>
      {orders.length === 0 ? (
        <p className="mt-6 text-body">{t.ordersEmpty}</p>
      ) : (
        <>
          <ul className="mt-5 flex flex-col gap-3 sm:hidden">
            {orders.map((o) => (
              <li key={o.id} className="rounded-[12px] border border-border p-4 text-[15px] text-body">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-semibold text-navy">{o.number}</span>
                  <span className="text-dim">{o.status}</span>
                </div>
                <p className="mt-1">{o.date}</p>
                <p className="mt-1">{o.items} {t.ordersItems} - {formatMoney({ amount: o.total * 100, currency: "THB", minorUnit: 2 })}</p>
                <a href={`/account/orders/${o.id}/`} className="mt-3 inline-flex min-h-11 items-center font-semibold text-navy underline">{t.ordersView}</a>
              </li>
            ))}
          </ul>
          <div className="mt-6 hidden overflow-x-auto sm:block">
            <table className="w-full min-w-[560px] text-left text-[16px] text-body">
              <thead>
                <tr className="font-head text-[18px] text-navy">
                  <th className="px-1 py-3">{t.ordersNumber}</th>
                  <th className="px-1 py-3">{t.ordersDate}</th>
                  <th className="px-1 py-3">{t.ordersStatus}</th>
                  <th className="px-1 py-3">{t.ordersTotal}</th>
                  <th className="px-1 py-3">{t.ordersActions}</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id} className="border-t border-border">
                    <td className="px-1 py-4 font-semibold text-navy">{o.number}</td>
                    <td className="px-1 py-4">{o.date}</td>
                    <td className="px-1 py-4 text-dim">{o.status}</td>
                    <td className="px-1 py-4">
                      {o.items} {t.ordersItems} - {formatMoney({ amount: o.total * 100, currency: "THB", minorUnit: 2 })}
                    </td>
                    <td className="px-1 py-4">
                      <a href={`/account/orders/${o.id}/`} className="font-semibold text-navy underline">
                        {t.ordersView}
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
