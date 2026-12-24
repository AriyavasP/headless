import type { Metadata } from "next";
import { pageTitle } from "@/config/site";
import { accountPageStrings, authStrings } from "@/config/strings";
import { getAddresses } from "@/lib/account/data";

export const metadata: Metadata = { title: pageTitle(authStrings.menuAddresses, 1) };

export default async function AddressesPage() {
  const addresses = await getAddresses();
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      {addresses.map((a) => (
        <section key={a.kind} className="rounded-[16px] border border-border p-4 sm:p-7">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <h2 className="font-head text-[18px] font-semibold text-navy">{a.title}</h2>
            <a href={`/account/addresses/${a.kind}/`} className="rounded-pill bg-slate-bg bg-[linear-gradient(var(--color-navy),var(--color-navy))] bg-[length:0%_100%] bg-left bg-no-repeat px-4 py-1.5 text-[14px] text-slate transition-[background-size,color] duration-500 ease-out hover:bg-[length:100%_100%] hover:text-white focus-visible:bg-[length:100%_100%] focus-visible:text-white motion-reduce:transition-none">
              {accountPageStrings.editPrefix} {a.title}
            </a>
          </header>
          <address className="mt-5 flex flex-col gap-0.5 [overflow-wrap:anywhere] text-[15px] leading-[26px] text-body not-italic sm:text-[16px] sm:leading-[28px]">
            {a.rows?.map((row) => (
              <span key={row.label}><span className="font-semibold text-navy">{row.label}:</span> {row.value}</span>
            ))}
          </address>
        </section>
      ))}
    </div>
  );
}
