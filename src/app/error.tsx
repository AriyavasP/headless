"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";
import { strings } from "@/config/strings";

// A failed retry remounts this page, so "a retry happened" has to outlive the instance.
let retried = false;

// `error` is never rendered: its message, stack and digest stay out of the page.
export default function ErrorPage({ reset }: { error: unknown; reset: () => void }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const retryButton = useRef<HTMLButtonElement>(null);

  // Once a retry has ended, hand focus back to the button instead of letting it fall to <body>.
  useEffect(() => {
    if (retried && !isPending) {
      retried = false;
      retryButton.current?.focus();
    }
  }, [isPending]);

  function retry() {
    if (isPending) return;
    retried = true;
    startTransition(() => {
      router.refresh();
      reset();
    });
  }

  return (
    <div className="min-h-[60vh]">
      <div
        role="alert"
        className="container-page flex flex-col items-center py-16 text-center"
      >
        <h1 className="text-title font-semibold text-navy">{strings.errorHeading}</h1>
        <p className="mt-3 text-muted">{strings.errorMessage}</p>
        <button
          ref={retryButton}
          type="button"
          aria-disabled={isPending ? "true" : undefined}
          onClick={retry}
          className="mt-6 inline-flex min-h-[50px] items-center justify-center rounded-pill bg-navy px-5 text-base font-semibold text-white aria-disabled:cursor-default"
        >
          {isPending ? strings.retryPending : strings.retry}
        </button>
      </div>
    </div>
  );
}
