"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { getLoginModalData } from "@/app/login/modal-actions";
import LoginForm from "@/app/login/LoginForm";

type LoginModalProps = {
  ariaLabel: string;
  className: string;
  children: ReactNode;
  lineFirst?: boolean;
};

type LoginModalData = {
  providers: string[];
  lostPasswordUrl: string | null;
};

export default function LoginModal({
  ariaLabel,
  className,
  children,
  lineFirst = false,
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

  const openModal = (redirect?: string) => {
    setRedirectTo(redirect ?? window.location.pathname + window.location.search);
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
    const handler = (event: Event) => {
      const customEvent = event as CustomEvent<{ redirectTo: string; handled?: boolean }>;
      customEvent.detail.handled = true;
      openModal(customEvent.detail.redirectTo);
    };
    window.addEventListener("rea:open-login", handler);
    return () => window.removeEventListener("rea:open-login", handler);
  }, [openModal]); // eslint-disable-line react-hooks/exhaustive-deps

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
        onClick={() => openModal()}
      >
        {children}
      </button>

      <dialog
        ref={dialogRef}
        onClose={() => setOpen(false)}
        onClick={handleBackdropClick}
        className="m-auto w-[calc(100%-10px)] max-w-[500px] max-h-[calc(100dvh-20px)] overflow-y-auto overscroll-contain rounded-[24px] border-0 bg-white p-0 text-navy backdrop:bg-black/50 motion-safe:open:animate-[fadeIn_0.2s_ease-out]"
      >
        {open ? (
          <div className="relative px-5 pb-8 pt-8 sm:px-10 sm:pb-[50px]">
            <button
              type="button"
              aria-label="ปิด"
              onClick={closeModal}
              className="absolute right-3.5 top-3.5 flex h-8 w-8 items-center justify-center rounded-full text-navy transition-colors hover:bg-light-grey focus:outline-none focus-visible:ring-2 focus-visible:ring-navy/40"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-[14px] w-[14px]"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            </button>

            <h2 className="text-center font-head text-[28px] font-semibold leading-tight text-navy">
              เข้าสู่ระบบ
            </h2>
            <p className="mt-3 text-center text-base text-navy">
              กรุณากรอกข้อมูลด้านล่างเพื่อเข้าสู่ระบบ
            </p>

            {loading ? (
              <p className="mt-8 text-center text-base text-muted">
                กำลังโหลด...
              </p>
            ) : data ? (
              <LoginForm
                providers={data.providers}
                redirectTo={redirectTo}
                lostPasswordUrl={data.lostPasswordUrl}
                idPrefix="modal-"
                variant="modal"
                lineFirst={lineFirst}
              />
            ) : null}
          </div>
        ) : null}
      </dialog>
    </>
  );
}
