import type { Faq as FaqItem } from "@/config/home";
import { strings } from "@/config/strings";
import { MinusIcon, PlusIcon } from "@/components/icons";
import { SectionHeading } from "./SectionHeading";

/** As live: one white rounded card (8 px inside) holding 48 px question rows, "Q:" in front, a small plus at the right. */
export function Faq({ faqs }: { faqs: FaqItem[] }) {
  return (
    <section aria-labelledby="faq-heading" className="md:-mb-[30px]">
      <SectionHeading id="faq-heading" title={strings.faqHeading} />
      <div className="mt-[33px] rounded-2xl bg-white p-2">
        {faqs.map((item) => (
          <details key={item.question} className="group">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-[15px] py-3 pr-3 pl-4 font-footer text-md leading-6 font-semibold text-navy [&::-webkit-details-marker]:hidden">
              <span>Q: {item.question}</span>
              <PlusIcon className="size-3 shrink-0 group-open:hidden" />
              <MinusIcon className="hidden size-3 shrink-0 group-open:block" />
            </summary>
            <p className="px-4 pb-3 text-base text-body">{item.answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
