import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { pageTitle } from "@/config/site";
import { getAddressDetail } from "@/lib/account/data";
import { AddressForm } from "./AddressForm";

export async function generateMetadata({ params }: { params: Promise<{ kind: string }> }): Promise<Metadata> {
  const { kind } = await params;
  const title = kind === "shipping" ? "ที่อยู่จัดส่งสินค้า" : "ที่อยู่ในใบเสร็จ";
  return { title: pageTitle(title, 1) };
}

export default async function Page({ params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  if (kind !== "billing" && kind !== "shipping") notFound();
  const detail = await getAddressDetail(kind);
  const title = kind === "billing" ? "ที่อยู่ในใบเสร็จ" : "ที่อยู่จัดส่งสินค้า";
  return (
    <div className="flex flex-col gap-6">
      <h2 className="font-head text-[22px] font-semibold text-navy sm:text-[28px]">{title}</h2>
      <AddressForm kind={kind} detail={detail} />
    </div>
  );
}
