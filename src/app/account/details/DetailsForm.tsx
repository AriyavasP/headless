"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { accountPageStrings as t } from "@/config/strings";
import type { AccountProfile } from "@/lib/account/data";
import { saveProfileAction } from "@/app/account/actions";

const input = "h-[50px] w-full rounded-pill border border-border bg-white px-5 text-[15px] text-navy outline-none focus:border-navy";
const label = "mb-2 block text-[15px] font-semibold text-navy";

function PasswordInput({ name, text }: { name: string; text: string }) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <label htmlFor={name} className={label}>{text}</label>
      <div className="relative">
        <input id={name} name={name} type={show ? "text" : "password"} autoComplete="off" className={`${input} pr-12`} />
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          aria-label={show ? t.hidePassword : t.showPassword}
          className="absolute top-0 right-4 flex h-full items-center text-dim"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" />
            <circle cx="12" cy="12" r="3" />
            {!show && <path d="M4 4l16 16" />}
          </svg>
        </button>
      </div>
    </div>
  );
}

export function DetailsForm({ profile }: { profile: AccountProfile }) {
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(false);
    setMessage(null);

    const data = new FormData(e.currentTarget);
    const next = String(data.get("new") ?? "");
    const birthDate = String(data.get("birth") ?? "");
    if (next !== String(data.get("confirm") ?? "")) {
      setError(true);
      setMessage(t.passwordMismatch);
      setPending(false);
      return;
    }

    const input = {
      firstName: String(data.get("first") ?? ""),
      lastName: String(data.get("last") ?? ""),
      displayName: String(data.get("display") ?? ""),
      email: String(data.get("email") ?? ""),
      birthDate: birthDate || null,
      currentPassword: next ? String(data.get("current") ?? "") : undefined,
      newPassword: next || undefined,
    };

    const result = await saveProfileAction(input);
    if (result.ok) {
      setMessage(t.saved);
      setError(false);
    } else {
      setMessage(result.message);
      setError(true);
    }
    setPending(false);
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <label htmlFor="first" className={label}>{t.firstName} *</label>
          <input id="first" name="first" required defaultValue={profile.firstName} className={input} />
        </div>
        <div>
          <label htmlFor="last" className={label}>{t.lastName} *</label>
          <input id="last" name="last" required defaultValue={profile.lastName} className={input} />
        </div>
      </div>
      <div>
        <label htmlFor="display" className={label}>{t.displayName} *</label>
        <input id="display" name="display" required defaultValue={profile.displayName} className={input} />
        <p className="mt-1 text-[14px] text-muted italic">{t.displayNameHint}</p>
      </div>
      <div>
        <label htmlFor="email" className={label}>{t.email} *</label>
        <input id="email" name="email" type="email" required defaultValue={profile.email} className={input} />
      </div>
      <fieldset className="flex flex-col gap-5 rounded-[4px] border border-border px-4 pt-2 pb-5 sm:px-7 sm:pb-7">
        <legend className="px-2 font-head text-[16px] text-navy">{t.changePassword}</legend>
        <PasswordInput name="current" text={t.currentPassword} />
        <PasswordInput name="new" text={t.newPassword} />
        <PasswordInput name="confirm" text={t.confirmPassword} />
      </fieldset>
      <div>
        <label htmlFor="birth" className={label}>{t.birthDate} (ไม่บังคับ)</label>
        <input id="birth" name="birth" type="date" min="1900-01-01" max={today} defaultValue={profile.birthDate ?? ""} className={input} />
        <div className="mt-3 rounded-[12px] bg-page px-4 py-3 text-[14px] text-body">
          <p className="font-semibold">{t.birthInviteTitle}</p>
          <p className="mt-1">{t.birthInviteBody}</p>
        </div>
      </div>
      {message && (
        <p role="status" className={error ? "text-sale" : "text-success"}>{message}</p>
      )}
      <div>
        <button
          type="submit"
          disabled={pending}
          className="h-[50px] rounded-pill bg-navy px-6 font-head text-[16px] font-semibold text-white disabled:opacity-50"
        >
          {pending ? "กำลังบันทึก..." : t.save}
        </button>
      </div>
    </form>
  );
}
