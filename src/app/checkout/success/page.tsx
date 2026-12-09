import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { pageTitle } from "@/config/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: pageTitle("สั่งซื้อสำเร็จ", 1),
};

type CheckoutSuccessPageProps = {
  searchParams: Promise<{
    order?: string | string[];
    pm?: string | string[];
  }>;
};

export default async function CheckoutSuccessPage({
  searchParams,
}: CheckoutSuccessPageProps) {
  const params = await searchParams;
  const order = typeof params.order === "string" ? params.order : "";
  const pm = typeof params.pm === "string" ? params.pm : "";

  if (!/^\d{1,12}$/.test(order)) {
    redirect("/");
  }

  return (
    <main className="container-home">
      <h1 className="font-head text-[28px] text-navy text-center">
        สั่งซื้อสำเร็จ
      </h1>
      <p className="text-center">หมายเลขคำสั่งซื้อ: #{order}</p>
      {pm === "bacs" ? (
        <p className="text-center">
          กรุณาโอนเงินเข้าบัญชีร้านค้า แล้วแจ้งหลักฐานการโอนกับร้าน คำสั่งซื้อจะถูกจัดส่งหลังตรวจสอบยอด
        </p>
      ) : pm === "cod" ? (
        <p className="text-center">ชำระเงินกับพนักงานจัดส่งเมื่อได้รับสินค้า</p>
      ) : null}
      <div className="text-center">
        <Link
          href="/products/"
          className="inline-block rounded-pill bg-navy px-6 py-3 text-white"
        >
          กลับไปเลือกซื้อสินค้า
        </Link>
      </div>
    </main>
  );
}
