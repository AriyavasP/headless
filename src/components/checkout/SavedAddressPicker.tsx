"use client";

import type { ReactNode } from "react";
import type { SavedCheckoutAddress } from "@/lib/account/data";

const labelBaseClass =
  "block cursor-pointer rounded-[16px] border p-5 text-[15px] leading-[24px] focus-within:outline focus-within:outline-2 focus-within:outline-navy";

function CardShell({
  id,
  title,
  selected,
  onSelect,
  children,
}: {
  id: string;
  title: string;
  selected: boolean;
  onSelect: (id: string) => void;
  children: ReactNode;
}) {
  const cardClass = `${labelBaseClass} ${
    selected ? "border-navy bg-page" : "border-border bg-white"
  }`;

  return (
    <label className={cardClass}>
      <input
        type="radio"
        name="checkout-address"
        className="sr-only"
        checked={selected}
        onChange={() => onSelect(id)}
      />
      <div className="flex items-start justify-between gap-3">
        <span className="font-semibold text-navy">{title}</span>
        <span
          className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
            selected ? "border-navy bg-navy" : "border-border bg-white"
          }`}
        >
          {selected && <span className="h-2 w-2 rounded-full bg-white" />}
        </span>
      </div>

      {children}
    </label>
  );
}

export function SavedAddressPicker({
  addresses,
  selected,
  onSelect,
}: {
  addresses: SavedCheckoutAddress[];
  selected: string;
  onSelect: (id: string) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="เลือกที่อยู่จัดส่ง"
      className="mt-4 grid gap-3 sm:grid-cols-2"
    >
      {addresses.map((address) => {
        const isSelected = selected === address.id;
        const rows = [
          address.firstName || address.lastName
            ? {
                label: "ชื่อ",
                value: `${address.firstName} ${address.lastName}`.trim(),
              }
            : null,
          address.address1 ? { label: "ที่อยู่", value: address.address1 } : null,
          address.subdistrict
            ? { label: "แขวง / ตำบล", value: address.subdistrict }
            : null,
          address.district ? { label: "เขต / อำเภอ", value: address.district } : null,
          address.province ? { label: "จังหวัด", value: address.province } : null,
          address.postcode ? { label: "รหัสไปรษณีย์", value: address.postcode } : null,
          address.phone ? { label: "โทรศัพท์", value: address.phone } : null,
        ].filter((row): row is { label: string; value: string } => row !== null);

        return (
          <CardShell
            key={address.id}
            id={address.id}
            title={address.title}
            selected={isSelected}
            onSelect={onSelect}
          >
            <div className="mt-2 space-y-1 text-body">
              {rows.map((row) => (
                <p key={row.label}>
                  <span className="font-semibold text-navy">{row.label}:</span>{" "}
                  {row.value}
                </p>
              ))}
            </div>
          </CardShell>
        );
      })}

      <CardShell
        id="new"
        title="ใช้ที่อยู่ใหม่"
        selected={selected === "new"}
        onSelect={onSelect}
      >
        <p className="mt-2 text-body">
          กรอกที่อยู่ใหม่สำหรับคำสั่งซื้อนี้ ไม่บันทึกเข้าบัญชี
        </p>
      </CardShell>
    </div>
  );
}
