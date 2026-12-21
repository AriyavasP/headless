"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { requestPhoneOtp, verifyPhoneOtp } from "@/app/checkout/actions";

function otpErrorMessage(code: string): string {
  switch (code) {
    case "invalid_pin":
      return "รหัส OTP ไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง";
    case "otp_expired":
      return "รหัส OTP หมดอายุแล้ว กรุณาขอรหัสใหม่";
    case "rate_limited":
      return "คุณขอรหัสบ่อยเกินไป กรุณาลองใหม่อีกครั้งภายหลัง";
    case "invalid_phone":
      return "กรุณากรอกเบอร์มือถือ 10 หลักที่รับ SMS ได้";
    case "otp_unavailable":
      return "ระบบยืนยันตัวตนไม่พร้อมใช้งาน กรุณาลองใหม่อีกครั้ง";
    default:
      return "ไม่สามารถดำเนินการได้ กรุณาลองใหม่อีกครั้ง";
  }
}

export function PhoneOtpDialog({
  phone,
  onVerified,
  onClose,
}: {
  phone: string;
  onVerified: () => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const descId = useId();
  const inputId = useId();
  const errorId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const sentOnceRef = useRef(false);
  const requestingRef = useRef(false);
  const [pin, setPin] = useState("");
  const [challenge, setChallenge] = useState("");
  const [reference, setReference] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [countdown, setCountdown] = useState(0);

  async function sendOtp() {
    if (requestingRef.current) return;

    requestingRef.current = true;
    setSending(true);
    setError("");

    let result: Awaited<ReturnType<typeof requestPhoneOtp>> | null = null;
    try {
      result = await requestPhoneOtp(phone);
    } catch {
      result = null;
    } finally {
      requestingRef.current = false;
      setSending(false);
    }

    if (!result) {
      setError(otpErrorMessage("otp_unavailable"));
      return;
    }

    if (!result.ok) {
      setError(otpErrorMessage(result.code));
      return;
    }

    setChallenge("challenge" in result ? result.challenge : "");
    setReference("ref" in result ? result.ref : "");
    setPin("");
    setCountdown(60);
  }

  useEffect(() => {
    const previous =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    inputRef.current?.focus();

    return () => {
      if (dialog?.open) dialog.close();
      previous?.focus();
    };
  }, []);

  useEffect(() => {
    if (sentOnceRef.current) return;
    sentOnceRef.current = true;
    void sendOtp();
  }, []);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = window.setTimeout(() => {
      setCountdown((value) => value - 1);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [countdown]);

  async function handleVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (verifying) return;

    const trimmedPin = pin.trim();
    if (trimmedPin === "") {
      setError("กรุณากรอกรหัส OTP");
      return;
    }

    if (challenge === "") {
      setError(otpErrorMessage("otp_expired"));
      return;
    }

    setVerifying(true);
    setError("");

    let result: Awaited<ReturnType<typeof verifyPhoneOtp>> | null = null;
    try {
      result = await verifyPhoneOtp(challenge, trimmedPin);
    } catch {
      result = null;
    } finally {
      setVerifying(false);
    }

    if (!result) {
      setError(otpErrorMessage("otp_unavailable"));
      return;
    }

    if (!result.ok) {
      setError(otpErrorMessage(result.code));
      return;
    }

    onVerified();
  }

  return (
    <dialog
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Escape") {
          event.preventDefault();
          onClose();
        }
      }}
      className="m-auto w-[min(360px,calc(100vw-32px))] rounded-[8px] border border-border bg-white p-6 text-navy backdrop:bg-black/50"
    >
      <h2
        id={titleId}
        className="text-center font-head text-[18px] font-semibold leading-[1.4] text-navy"
      >
        ยืนยันเบอร์โทรศัพท์
      </h2>
      <p id={descId} className="mt-2 text-center text-[14px] leading-[1.6] text-body">
        เราส่งรหัส OTP ไปยังเบอร์โทรศัพท์ของคุณแล้ว กรุณากรอกรหัสเพื่อยืนยัน
      </p>

      <div className="mt-4 space-y-1 rounded-[12px] border border-border bg-page px-4 py-3 text-[14px] text-body">
        <p>
          เบอร์โทรศัพท์: <span className="font-semibold text-navy">{phone}</span>
        </p>
        <p>
          รหัสอ้างอิง: <span className="font-semibold text-navy">{reference || "-"}</span>
        </p>
      </div>

      <form onSubmit={handleVerify} className="mt-4">
        <label htmlFor={inputId} className="block text-[13px] font-medium text-navy">
          รหัส OTP
        </label>
        <input
          id={inputId}
          ref={inputRef}
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={8}
          value={pin}
          onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 8))}
          placeholder="รหัส 6 หลัก"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className="mt-1 h-[50px] w-full rounded-pill border border-border bg-white px-5 text-[16px] leading-[20px] text-body placeholder:text-muted focus-visible:ring-2 focus-visible:ring-navy/40"
        />
        {error && (
          <p id={errorId} role="alert" className="mt-2 text-sm text-sale">
            {error}
          </p>
        )}

        <div className="mt-4 flex flex-col gap-2.5">
          <button
            type="submit"
            disabled={verifying || sending}
            className="inline-flex h-[50px] w-full items-center justify-center rounded-pill bg-navy px-6 text-base font-semibold text-white disabled:opacity-60"
          >
            {verifying ? "กำลังยืนยัน..." : "ยืนยัน"}
          </button>
          <button
            type="button"
            onClick={() => void sendOtp()}
            disabled={sending || countdown > 0}
            className="inline-flex h-[50px] w-full items-center justify-center rounded-pill border border-navy bg-white px-6 text-base font-semibold text-navy transition-colors duration-200 hover:bg-slate-bg disabled:opacity-60"
          >
            {sending
              ? "กำลังส่งรหัส..."
              : countdown > 0
                ? `ส่งรหัสอีกครั้ง (${countdown} วินาที)`
                : "ส่งรหัสอีกครั้ง"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-[50px] w-full items-center justify-center rounded-pill border border-border bg-white px-6 text-base font-semibold text-navy transition-colors duration-200 hover:bg-slate-bg"
          >
            ยกเลิก
          </button>
        </div>
      </form>
    </dialog>
  );
}
