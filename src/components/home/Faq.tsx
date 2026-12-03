import type { Faq as FaqItem } from "@/config/home";
import { strings } from "@/config/strings";
import { MinusIcon, PlusIcon } from "@/components/icons";

export function Faq({ faqs }: { faqs: FaqItem[] }) {
  return (
    <section aria-labelledby="faq-heading">
      <h2 id="faq-heading" className="text-center text-title font-semibold text-navy">
        {strings.faqHeading}
      </h2>
      <div className="mx-auto mt-[15px] max-w-[800px] border-t border-border">
        {faqs.map((item) => (
          <details key={item.question} className="group border-b border-border">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-[15px] py-2.5 font-head text-md font-semibold text-navy [&::-webkit-details-marker]:hidden">
              <span>{item.question}</span>
              <PlusIcon className="size-5 shrink-0 group-open:hidden" />
              <MinusIcon className="hidden size-5 shrink-0 group-open:block" />
            </summary>
            <p className="pb-[15px] text-base text-body">{item.answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
