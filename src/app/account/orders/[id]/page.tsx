import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { pageTitle } from "@/config/site";
import { authStrings } from "@/config/strings";
import { getOrderDetail } from "@/lib/account/data";
import { formatMoney } from "@/lib/money";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const orderId = Number(id);
  if (!Number.isInteger(orderId) || orderId <= 0) return { title: pageTitle(authStrings.menuOrders, 1) };
  const order = await getOrderDetail(orderId);
  return { title: pageTitle(`คำสั่งซื้อ #${order?.number ?? ""}`, 1) };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const orderId = Number(id);
  if (!Number.isInteger(orderId) || orderId <= 0) notFound();
  const order = await getOrderDetail(orderId);
  if (!order) notFound();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-head text-[22px] font-semibold text-navy sm:text-[28px]">
          คำสั่งซื้อ #{order.number}
        </h2>
        <a href="/account/orders/" className="text-[15px] font-semibold text-navy underline">
          กลับไปคำสั่งซื้อ
        </a>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-[8px] bg-page px-4 py-3 text-[15px] text-navy [overflow-wrap:anywhere] sm:px-6 sm:py-4 sm:text-[16px]">
          <p>วันที่: {order.date}</p>
          <p>สถานะ: {order.status}</p>
          <p>ชำระเงิน: {order.paymentMethodTitle}</p>
        </div>
        <div className="rounded-[8px] bg-page px-4 py-3 text-[15px] text-navy [overflow-wrap:anywhere] sm:px-6 sm:py-4 sm:text-[16px]">
          <p>
            รวม ({order.items} รายการ):{" "}
            {formatMoney({ amount: Math.round(order.total * 100), currency: "THB", minorUnit: 2 })}
          </p>
        </div>
      </div>
      {order.payKey !== null && (
        <a href={`/checkout/pay/?order=${order.id}&key=${encodeURIComponent(order.payKey)}&resume=1`} className="inline-flex h-12 w-fit items-center rounded-[8px] bg-navy px-7 text-[14px] font-semibold text-white">ชำระเงินต่อ</a>
      )}
      <ul className="flex flex-col divide-y divide-border border-y border-border sm:hidden">
        {order.lines.map((line, index) => (
          <li key={index} className="flex items-center gap-3 py-3 text-[15px] text-body">
            {line.image && (
              <span className="inline-block h-10 w-10 shrink-0 overflow-hidden rounded-[4px]">
                <img src={line.image} alt="" className="h-full w-full object-cover" />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="break-words">{line.name}</p>
              <p className="mt-0.5 text-dim">จำนวน {line.quantity}</p>
            </div>
            <span className="shrink-0 font-semibold text-navy">{formatMoney({ amount: line.total_minor, currency: "THB", minorUnit: 2 })}</span>
          </li>
        ))}
      </ul>
      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full min-w-[560px] text-left text-[16px] text-body">
          <thead>
            <tr className="font-head text-[18px] text-navy">
              <th className="px-1 py-3">สินค้า</th>
              <th className="px-1 py-3">จำนวน</th>
              <th className="px-1 py-3">รวม</th>
            </tr>
          </thead>
          <tbody>
            {order.lines.map((line, index) => (
              <tr key={index} className="border-t border-border">
                <td className="px-1 py-4">
                  {line.name}
                  {line.image && (
                    <span className="ml-2 inline-block h-8 w-8 overflow-hidden rounded-[4px] align-middle">
                      <img src={line.image} alt="" className="h-full w-full object-cover" />
                    </span>
                  )}
                </td>
                <td className="px-1 py-4">{line.quantity}</td>
                <td className="px-1 py-4">
                  {formatMoney({ amount: line.total_minor, currency: "THB", minorUnit: 2 })}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <section className="rounded-[16px] border border-border p-4 sm:p-7">
          <header className="flex items-center justify-between gap-3 border-b border-border pb-4">
            <h3 className="font-head text-[18px] font-semibold text-navy">{order.billing.title}</h3>
          </header>
          <address className="mt-5 flex flex-col gap-0.5 [overflow-wrap:anywhere] text-[15px] leading-[26px] text-body not-italic sm:text-[16px] sm:leading-[28px]">
            {order.billing.rows?.map((row) => (
              <span key={row.label}>
                <span className="font-semibold text-navy">{row.label}:</span> {row.value}
              </span>
            ))}
          </address>
        </section>
        <section className="rounded-[16px] border border-border p-4 sm:p-7">
          <header className="flex items-center justify-between gap-3 border-b border-border pb-4">
            <h3 className="font-head text-[18px] font-semibold text-navy">{order.shipping.title}</h3>
          </header>
          <address className="mt-5 flex flex-col gap-0.5 [overflow-wrap:anywhere] text-[15px] leading-[26px] text-body not-italic sm:text-[16px] sm:leading-[28px]">
            {order.shipping.rows?.map((row) => (
              <span key={row.label}>
                <span className="font-semibold text-navy">{row.label}:</span> {row.value}
              </span>
            ))}
          </address>
        </section>
      </div>
    </div>
  );
}
