"use client";

import { useActionState, useEffect, useRef, type ReactNode } from "react";
import { passwordSignInInline, type InlineSignInState } from "@/app/login/password-actions";

const initial: InlineSignInState = { error: null };

export default function InlineSignInForm({ className, children }: { className: string; children: ReactNode }) {
  const [state, action] = useActionState(passwordSignInInline, initial);
  const formRef = useRef<HTMLFormElement>(null);
  const typedEmail = useRef("");

  // React clears the form after every action; put the email back so only the password has to be retyped.
  useEffect(() => {
    const field = formRef.current?.elements.namedItem("email");
    if (state.error && field instanceof HTMLInputElement && typedEmail.current) {
      field.value = typedEmail.current;
    }
  }, [state]);

  return (
    <>
      {state.error ? (
        <div
          role="alert"
          className="mt-4 rounded-[8px] border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
        >
          {state.error}
        </div>
      ) : null}
      <form
        ref={formRef}
        action={(formData) => {
          typedEmail.current = String(formData.get("email") ?? "");
          action(formData);
        }}
        className={className}
      >
        {children}
      </form>
    </>
  );
}
