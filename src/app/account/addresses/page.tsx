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
        <section key={a.kind} className="rounded-[16px] border border-border p-7">
          <header className="flex items-center justify-between gap-3 border-b border-border pb-4">
            <h2 className="font-head text-[18px] font-semibold text-navy">{a.title}</h2>
            <a href={`/account/addresses/${a.kind}/`} className="rounded-pill bg-slate-bg px-4 py-1.5 text-[14px] text-slate">
              {accountPageStrings.editPrefix} {a.title}
            </a>
          </header>
          <address className="mt-5 flex flex-col gap-0.5 text-[16px] leading-[28px] text-body not-italic">
            {a.lines.map((l, i) => (
              <span key={i}>{l}</span>
            ))}
          </address>
        </section>
      ))}
    </div>
  );
}
