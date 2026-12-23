"use client";

import { FloatingInput } from "@/components/checkout/FloatingField";
import type { CardErrors, CardInput } from "@/lib/omise/omise-client";

type OmiseCardFieldsProps = {
  value: CardInput;
  errors: CardErrors;
  onChange: (field: keyof CardInput, value: string) => void;
};

export function OmiseCardFields({ value, errors, onChange }: OmiseCardFieldsProps) {
  return (
    <div className="space-y-3">
      <FloatingInput
        id="omise-card-name"
        name="cardName"
        label="ชื่อบนบัตร"
        type="text"
        autoComplete="cc-name"
        value={value.name}
        onChange={(nextValue) => onChange("name", nextValue)}
        error={errors.name}
      />

      <FloatingInput
        id="omise-card-number"
        name="cardNumber"
        label="หมายเลขบัตร"
        type="text"
        autoComplete="cc-number"
        inputMode="numeric"
        value={value.number}
        onChange={(nextValue) => onChange("number", nextValue)}
        error={errors.number}
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <FloatingInput
          id="omise-card-expiry"
          name="cardExpiry"
          label="วันหมดอายุ (MM/YY)"
          type="text"
          autoComplete="cc-exp"
          inputMode="numeric"
          value={value.expiry}
          onChange={(nextValue) => onChange("expiry", nextValue)}
          error={errors.expiry}
        />

        <FloatingInput
          id="omise-card-cvc"
          name="cardCvc"
          label="รหัสความปลอดภัย (CVC)"
          type="text"
          autoComplete="cc-csc"
          inputMode="numeric"
          value={value.cvc}
          onChange={(nextValue) => onChange("cvc", nextValue)}
          error={errors.cvc}
        />
      </div>

      <p className="text-sm text-muted motion-safe:animate-[pay-fade_0.4s_ease-out_both]">ข้อมูลบัตรถูกส่งตรงถึง Omise และไม่ผ่านเซิร์ฟเวอร์ของเรา</p>
    </div>
  );
}
