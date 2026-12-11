"use client";

import type { InputHTMLAttributes } from "react";

export const floatingInputClass =
  "peer h-[50px] w-full rounded-pill border border-border bg-white px-5 pb-[3px] pt-[19px] text-[16px] leading-[20px] text-body placeholder:text-muted focus-visible:ring-2 focus-visible:ring-navy/40";

export const floatingLabelClass =
  "pointer-events-none absolute left-5 top-[7px] text-[13px] leading-4 text-navy transition-all duration-150 peer-placeholder-shown:top-[15px] peer-placeholder-shown:text-[16px] peer-placeholder-shown:leading-5 peer-focus:top-[7px] peer-focus:text-[13px] peer-focus:leading-4";

export const floatingFieldErrorClass = "mt-1 text-sm text-sale";

export type FloatingInputProps = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  type?: InputHTMLAttributes<HTMLInputElement>["type"];
  inputMode?: InputHTMLAttributes<HTMLInputElement>["inputMode"];
  autoComplete?: string;
  name?: string;
  maxLength?: number;
};

export function FloatingInput({
  id,
  label,
  value,
  onChange,
  error,
  type = "text",
  inputMode,
  autoComplete,
  name,
  maxLength,
}: FloatingInputProps) {
  const errorId = `${id}-error`;

  return (
    <div>
      <div className="relative">
        <input
          id={id}
          name={name}
          type={type}
          autoComplete={autoComplete}
          inputMode={inputMode}
          maxLength={maxLength}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder=" "
          aria-required="true"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={floatingInputClass}
        />
        <label htmlFor={id} className={floatingLabelClass}>
          {label}
        </label>
      </div>
      {error && (
        <p id={errorId} className={floatingFieldErrorClass}>
          {error}
        </p>
      )}
    </div>
  );
}
