"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { getLoginModalData } from "@/app/login/modal-actions";
import LoginForm from "@/app/login/LoginForm";

type LoginModalProps = {
  ariaLabel: string;
  className: string;
  children: ReactNode;
};

type LoginModalData = {
  providers: string[];
  lostPasswordUrl: string | null;
};

export default function LoginModal({
  ariaLabel,
  className,
  children,
}: LoginModalProps) {
  const [open, setOpen] = useState(false);
  const [redirectTo, setRedirectTo] = useState("/");
  const [data, setData] = useState<LoginModalData | null>(null);
  const [loading, setLoading] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();

  const closeModal = () => {
    setOpen(false);
    if (dialogRef.current?.open) {
      dialogRef.current.close();
    }
  };

  const openModal = () => {
    setRedirectTo(window.location.pathname + window.location.search);
    setOpen(true);
    if (!data) {
      setLoading(true);
      getLoginModalData()
        .then((result) => {
          setData(result);
        })
        .catch(() => {
          setData({ providers: [], lostPasswordUrl: null });
        })
        .finally(() => {
          setLoading(false);
        });
    }
  };

  useEffect(() => {
    if (open && dialogRef.current && !dialogRef.current.open) {
      dialogRef.current.showModal();
    }
  }, [open]);

  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      closeModal();
    }
  }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleBackdropClick = (event: React.MouseEvent<HTMLDialogElement>) => {
    if (event.target === dialogRef.current) {
      closeModal();
    }
  };

  return (
    <>
      <button
        type="button"
        aria-label={ariaLabel}
        className={className}
        onClick={openModal}
      >
        {children}
      </button>

      <dialog
        ref={dialogRef}
        onClose={() => setOpen(false)}
        onClick={handleBackdropClick}
        className="m-auto w-[calc(100%-20px)] max-w-[460px] rounded-[24px] border border-border bg-white p-8 text-navy shadow-xl backdrop:bg-black/40 backdrop:backdrop-blur-sm motion-safe:open:animate-[fadeIn_0.2s_ease-out]"
      >
        {open ? (
          <div className="relative">
            <button
              type="button"
              aria-label="ปิด"
              onClick={closeModal}
              className="absolute -top-2 right-0 flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-light-grey hover:text-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-navy/40"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            </button>

            <h2 className="font-head text-[22px] font-medium text-navy">
              เข้าสู่ระบบ
            </h2>
            <div className="mt-2 h-[3px] w-9 bg-coupon" />

            {loading ? (
              <p className="mt-8 text-base text-muted">กำลังโหลด...</p>
            ) : data ? (
              <>
                <LoginForm
                  providers={data.providers}
                  redirectTo={redirectTo}
                  lostPasswordUrl={data.lostPasswordUrl}
                  idPrefix="modal-"
                />
                <div className="mt-8 text-center text-base text-body">
                  ยังไม่มีบัญชี?{" "}
                  <Link
                    href={`/register/?redirect=${encodeURIComponent(redirectTo)}`}
                    className="font-medium text-navy underline-offset-4 hover:underline"
                  >
                    สร้างบัญชีใหม่
                  </Link>
                </div>
              </>
            ) : null}
          </div>
        ) : null}
      </dialog>
    </>
  );
}
