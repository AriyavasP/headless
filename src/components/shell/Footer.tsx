import { FacebookIcon, LineIcon } from "@/components/icons";
import { company, legalLinks, socialLinks } from "@/config/footer";

const icons = { facebook: FacebookIcon, line: LineIcon };

export function Footer() {
  return (
    <footer className="border-t border-border bg-white">
      <div className="mx-auto flex max-w-[1280px] flex-col gap-6 px-4 py-8 lg:flex-row lg:justify-between lg:px-8">
        <div className="flex flex-col gap-4">
          <div>
            <p className="font-bold text-navy">{company.name}</p>
            <p className="text-muted">{company.address}</p>
          </div>
          <div className="text-muted">
            <p>
              <a href={`tel:${company.phone.replace(/-/g, "")}`} className="inline-flex min-h-11 items-center text-navy underline">{company.phone}</a>
            </p>
            <p>
              <a href={`mailto:${company.email}`} className="inline-flex min-h-11 items-center text-navy underline">{company.email}</a>
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-6 lg:items-end">
          <ul className="flex gap-3">
            {socialLinks.map((s) => {
              const Icon = icons[s.icon];
              return (
                <li key={s.href}>
                  <a
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={s.label}
                    className="flex h-11 w-11 items-center justify-center text-navy"
                  >
                    <Icon className="h-6 w-6" />
                  </a>
                </li>
              );
            })}
          </ul>
          <ul className="flex flex-col gap-1 lg:flex-row lg:gap-6">
            {legalLinks.map((l) => (
              <li key={l.href}>
                {/* plain <a>: next/link adds the trailing slash AC-013 forbids on /privacy/information */}
                <a href={l.href} className="inline-flex min-h-11 items-center text-navy">
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p className="mx-auto max-w-[1280px] px-4 pb-8 text-muted lg:px-8">{company.copyright}</p>
    </footer>
  );
}
