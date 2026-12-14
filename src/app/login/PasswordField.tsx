"use client";

import { useState } from "react";

const showPasswordLabel = "แสดงรหัสผ่าน";
const hidePasswordLabel = "ซ่อนรหัสผ่าน";

type PasswordFieldProps = {
  id: string;
  name: string;
  placeholder: string;
  autoComplete: string;
  minLength?: number;
  compact?: boolean;
};

export default function PasswordField({
  id,
  name,
  placeholder,
  autoComplete,
  minLength,
  compact = false,
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <input
        id={id}
        name={name}
        type={visible ? "text" : "password"}
        autoComplete={autoComplete}
        required
        minLength={minLength}
        maxLength={256}
        placeholder=" "
        className={`peer w-full rounded-pill border border-border bg-white pl-5 pr-14 text-[17px] text-navy transition-colors duration-200 ease-out hover:border-navy/50 focus:border-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-navy/40 ${
          compact ? "h-[50px] pt-3.5" : "h-[56px] pt-4"
        }`}
      />
      <label
        htmlFor={id}
        className={`pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-[17px] text-muted transition-all duration-200 ease-out peer-focus:text-xs peer-focus:text-navy peer-[:not(:placeholder-shown)]:text-xs ${
          compact
            ? "peer-focus:top-[16px] peer-[:not(:placeholder-shown)]:top-[16px]"
            : "peer-focus:top-[18px] peer-[:not(:placeholder-shown)]:top-[18px]"
        }`}
      >
        {placeholder}
      </label>
      <button
        type="button"
        onClick={() => setVisible((current) => !current)}
        aria-label={visible ? hidePasswordLabel : showPasswordLabel}
        aria-pressed={visible}
        className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-muted transition-colors duration-200 hover:text-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-navy/40"
      >
        {visible ? <EyeOffIcon /> : <EyeIcon />}
      </button>
    </div>
  );
}

function EyeIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z" />
      <circle cx="12" cy="12" r="2.5" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <path d="M3 3l18 18" />
      <path d="M10.6 6.2A9.7 9.7 0 0 1 12 6c6 0 9.5 6 9.5 6a17.4 17.4 0 0 1-3.2 3.7" />
      <path d="M6.2 6.2C3.9 7.7 2.5 12 2.5 12S6 18 12 18c1.4 0 2.7-.3 3.8-.9" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    </svg>
  );
}
