import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { pageTitle } from "@/config/site";
import ClearCartOnMount from "@/components/checkout/ClearCartOnMount";
import BankTransferAccounts from "@/components/checkout/BankTransferAccounts";
import { parseOrderParam } from "@/lib/checkout/order-access";
import { readOrderKey } from "@/lib/checkout/order-access-server";
import {
  decideSuccessOutcome,
  readSuccessParams,
} from "@/lib/checkout/success-outcome";
import { getWooClient } from "@/lib/woocommerce";
import { confirmPaymentRequest } from "@/lib/woocommerce/omise-backend";
import type { BankAccount } from "@/lib/woocommerce/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: pageTitle("สั่งซื้อสำเร็จ", 1),
};

type CheckoutSuccessPageProps = {
  searchParams: Promise<{
    order?: string | string[];
    key?: string | string[];
    pm?: string | string[];
  }>;
};

export default async function CheckoutSuccessPage({
  searchParams,
}: CheckoutSuccessPageProps) {
  const params = await searchParams;
  const orderParam = parseOrderParam(params.order);
  const key = orderParam === null ? null : await readOrderKey(orderParam);
  const outcome = await decideSuccessOutcome(
    { ...params, key },
    confirmPaymentRequest
  );

  if (outcome.kind === "redirect") {
    redirect(outcome.to);
  }

  const order = readSuccessParams({ ...params, key })?.order ?? "";

  let bankAccounts: BankAccount[] = [];
  if (outcome.method === "bacs") {
    try {
      bankAccounts = (await getWooClient().getSettings()).bankAccounts;
    } catch {
      bankAccounts = [];
    }
  }

  return (
    <main className="container-home pt-[60px] pb-[80px]">
      {outcome.paid ? <ClearCartOnMount orderId={order} /> : null}
      <div className="max-w-[560px] mx-auto rounded-[20px] border border-border bg-white px-6 py-10 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-sky-soft">
          <svg
            className="h-8 w-8 text-navy"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="m5 13 4 4L19 7" />
          </svg>
        </div>
        <h1 className="font-head text-[28px] font-semibold text-navy mt-6">
          สั่งซื้อสำเร็จ
        </h1>
        <p className="text-base text-navy font-semibold mt-3">
          หมายเลขคำสั่งซื้อ: #{order}
        </p>
        {outcome.method === "other" && outcome.paid ? (
          <p className="text-base text-body mt-3 leading-7">
            ชำระเงินเรียบร้อยแล้ว เราจะจัดส่งสินค้าให้เร็วที่สุด
          </p>
        ) : outcome.method === "bacs" ? (
          <>
            <p className="text-base text-body mt-3 leading-7">
              กรุณาโอนเงินเข้าบัญชีร้านค้า แล้วแจ้งหลักฐานการโอนกับร้าน คำสั่งซื้อจะถูกจัดส่งหลังตรวจสอบยอด
            </p>
            <BankTransferAccounts accounts={bankAccounts} />
          </>
        ) : outcome.method === "cod" ? (
          <p className="text-base text-body mt-3 leading-7">
            ชำระเงินกับพนักงานจัดส่งเมื่อได้รับสินค้า
          </p>
        ) : null}
        <Link
          href="/products/"
          className="mt-8 inline-flex h-[50px] items-center rounded-pill bg-navy px-8 text-white font-semibold"
        >
          กลับไปเลือกซื้อสินค้า
        </Link>
      </div>
    </main>
  );
}
