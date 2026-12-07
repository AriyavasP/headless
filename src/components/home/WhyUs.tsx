import type { Usp } from "@/config/home";
import { strings } from "@/config/strings";
import { SectionHeading } from "./SectionHeading";

const iconProps = { "aria-hidden": true, viewBox: "0 0 24 24", fill: "currentColor", className: "mx-auto mb-[10px] h-8 w-8" } as const;

function UspIcon({ icon }: { icon: Usp["icon"] }) {
  if (icon === "truck") {
    return (
      <svg {...iconProps}>
        <path d="M2 5.500C2 4.700 2.700 4 3.500 4h10c.8 0 1.500.7 1.500 1.500V7h2.800c.5 0 .9.200 1.200.6l2.200 2.800c.2.200.3.500.3.900V15c0 .6-.4 1-1 1h-.6a2.500 2.500 0 0 1-4.800 0H9.400a2.500 2.500 0 0 1-4.800 0H3.500c-.8 0-1.500-.7-1.500-1.500v-9zM17 9v3h3.200L18.100 9zM7 17.200a1.200 1.200 0 1 0 0 2.400 1.200 1.200 0 0 0 0-2.400zm10 0a1.200 1.200 0 1 0 0 2.400 1.200 1.200 0 0 0 0-2.400z" />
      </svg>
    );
  }
  if (icon === "medkit") {
    return (
      <svg {...iconProps}>
        <path d="M9 3a2 2 0 0 0-2 2v1H4.500A2.500 2.500 0 0 0 2 8.500v9A2.500 2.500 0 0 0 4.500 20h15a2.500 2.500 0 0 0 2.500-2.500v-9A2.500 2.500 0 0 0 19.500 6H17V5a2 2 0 0 0-2-2H9zm0 2h6v1H9V5zm2 5h2v2h2v2h-2v2h-2v-2H9v-2h2v-2z" />
      </svg>
    );
  }
  return (
    <svg {...iconProps}>
      <path d="m12 1 2.200 2.100 3-.4 1 2.800 2.800 1-.4 3L22.700 12l-2.100 2.200.4 3-2.800 1-1 2.800-3-.4L12 23l-2.200-2.100-3 .4-1-2.800-2.800-1 .4-3L1.300 12l2.100-2.200-.4-3 2.800-1 1-2.800 3 .4L12 1z" />
    </svg>
  );
}

/** As live: a navy rounded block, white Prompt heading, then the points in columns (a swipe row at 360). */
export function WhyUs({ usps }: { usps: Usp[] }) {
  return (
    <section
      aria-labelledby="why-us-heading"
      className="rounded-2xl bg-navy px-4 pt-[103px] pb-[102px] text-center text-white"
    >
      <SectionHeading id="why-us-heading" title={strings.whyHeading} light />
      <ul className="mt-[52px] flex snap-x snap-mandatory gap-[30px] overflow-x-auto lg:grid lg:grid-cols-3 lg:overflow-visible">
        {usps.map((usp) => (
          <li key={usp.title} className="min-h-[127px] w-[298px] shrink-0 snap-center lg:w-auto">
            <UspIcon icon={usp.icon} />
            <h3 className="mb-[10px] font-head text-md font-semibold">{usp.title}</h3>
            <p className="text-base text-dim">{usp.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
