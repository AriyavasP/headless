"use client";

import { SendIcon } from "@/components/icons";
import { newsletter } from "@/config/footer";

const boldLink = "font-semibold text-link hover:underline";

// Look only, as there is no mailing list behind this storefront yet: submitting does nothing.
export function Newsletter() {
  return (
    <div>
      <p className="text-sm leading-6 text-body">{newsletter.text}</p>
      <form className="mt-[25px] flex flex-col gap-2.5" onSubmit={(event) => event.preventDefault()}>
        <input
          type="email"
          required
          aria-label={newsletter.emailLabel}
          placeholder={newsletter.placeholder}
          className="h-[47px] w-full rounded-pill border border-body bg-transparent px-[17px] text-[16px] text-body placeholder:text-placeholder"
        />
        <button
          type="submit"
          className="inline-flex h-[47px] w-full items-center justify-center gap-2 rounded-pill bg-navy px-[30px] font-head text-md font-semibold leading-[1.5] text-white hover:opacity-90"
        >
          <SendIcon className="size-4" />
          {newsletter.submit}
        </button>
      </form>
      <p className="mt-[15px] text-[15px] text-body">
        {newsletter.agreePrefix}{" "}
        <a data-inline href={newsletter.terms.href} className={boldLink}>{newsletter.terms.label}</a> {newsletter.and}{" "}
        <a data-inline href={newsletter.privacy.href} className={boldLink}>{newsletter.privacy.label}</a>
      </p>
    </div>
  );
}
