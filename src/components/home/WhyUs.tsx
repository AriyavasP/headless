import type { Usp } from "@/config/home";
import { strings } from "@/config/strings";

export function WhyUs({ usps }: { usps: Usp[] }) {
  return (
    <section aria-labelledby="why-us-heading">
      <h2 id="why-us-heading" className="text-center text-title font-semibold text-navy">
        {strings.whyHeading}
      </h2>
      <ul className="mt-[15px] grid grid-cols-1 border-y border-border lg:grid-cols-3">
        {usps.map((usp) => (
          <li
            key={usp.title}
            className="border-b border-border px-[15px] py-5 last:border-b-0 lg:border-b-0 lg:border-r lg:last:border-r-0"
          >
            <h3 className="font-head text-md font-semibold text-navy">{usp.title}</h3>
            <p className="mt-1 text-base text-body">{usp.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
