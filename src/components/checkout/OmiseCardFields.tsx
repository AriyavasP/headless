"use client";

import type { CardErrors, CardInput } from "@/lib/omise/omise-client";

const inputClass =
  "h-[50px] w-full rounded-pill border border-border bg-white px-5 text-base text-navy placeholder:text-muted focus-visible:ring-2 focus-visible:ring-navy/40";

type OmiseCardFieldsProps = {
  value: CardInput;
  errors: CardErrors;
  onChange: (field: keyof CardInput, value: string) => void;
};

export function OmiseCardFields({ value, errors, onChange }: OmiseCardFieldsProps) {
  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="omise-card-name" className="mb-2 block text-sm text-body">
          ชื่อบนบัตร
        </label>
        <input
          id="omise-card-name"
          name="cardName"
          type="text"
          autoComplete="cc-name"
          value={value.name}
          onChange={(event) => onChange("name", event.target.value)}
          aria-required="true"
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={errors.name ? "omise-card-name-error" : undefined}
          className={inputClass}
        />
        {errors.name && (
          <p id="omise-card-name-error" className="mt-1 text-sm text-sale">
            {errors.name}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="omise-card-number" className="mb-2 block text-sm text-body">
          หมายเลขบัตร
        </label>
        <input
          id="omise-card-number"
          name="cardNumber"
          type="text"
          autoComplete="cc-number"
          inputMode="numeric"
          value={value.number}
          onChange={(event) => onChange("number", event.target.value)}
          aria-required="true"
          aria-invalid={errors.number ? true : undefined}
          aria-describedby={errors.number ? "omise-card-number-error" : undefined}
          className={inputClass}
        />
        {errors.number && (
          <p id="omise-card-number-error" className="mt-1 text-sm text-sale">
            {errors.number}
          </p>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="omise-card-expiry" className="mb-2 block text-sm text-body">
            วันหมดอายุ (MM/YY)
          </label>
          <input
            id="omise-card-expiry"
            name="cardExpiry"
            type="text"
            autoComplete="cc-exp"
            inputMode="numeric"
            value={value.expiry}
            onChange={(event) => onChange("expiry", event.target.value)}
            aria-required="true"
            aria-invalid={errors.expiry ? true : undefined}
            aria-describedby={errors.expiry ? "omise-card-expiry-error" : undefined}
            className={inputClass}
          />
          {errors.expiry && (
            <p id="omise-card-expiry-error" className="mt-1 text-sm text-sale">
              {errors.expiry}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="omise-card-cvc" className="mb-2 block text-sm text-body">
            รหัสความปลอดภัย (CVC)
          </label>
          <input
            id="omise-card-cvc"
            name="cardCvc"
            type="text"
            autoComplete="cc-csc"
            inputMode="numeric"
            value={value.cvc}
            onChange={(event) => onChange("cvc", event.target.value)}
            aria-required="true"
            aria-invalid={errors.cvc ? true : undefined}
            aria-describedby={errors.cvc ? "omise-card-cvc-error" : undefined}
            className={inputClass}
          />
          {errors.cvc && (
            <p id="omise-card-cvc-error" className="mt-1 text-sm text-sale">
              {errors.cvc}
            </p>
          )}
        </div>
      </div>

      <p className="text-sm text-muted">ข้อมูลบัตรถูกส่งตรงถึง Omise และไม่ผ่านเซิร์ฟเวอร์ของเรา</p>
    </div>
  );
}
