"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { strings } from "@/config/strings";

// `error` is never rendered: its message, stack and digest stay out of the page.
export default function ErrorPage({ reset }: { error: unknown; reset: () => void }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function retry() {
    if (isPending) return;
    startTransition(() => {
      router.refresh();
      reset();
    });
  }

  return (
    <div className="min-h-[60vh]">
      <div
        role="alert"
        className="mx-auto flex max-w-[1280px] flex-col items-center px-4 py-16 text-center lg:px-8"
      >
        <h1 className="text-2xl font-semibold text-navy">{strings.errorHeading}</h1>
        <p className="mt-3 text-muted">{strings.errorMessage}</p>
        <button
          type="button"
          aria-disabled={isPending ? "true" : undefined}
          onClick={retry}
          className="mt-6 inline-flex min-h-11 items-center rounded-pill bg-navy px-6 font-bold text-white aria-disabled:cursor-default"
        >
          {isPending ? strings.retryPending : strings.retry}
        </button>
      </div>
    </div>
  );
}
