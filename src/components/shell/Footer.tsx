import { FacebookIcon, LineIcon } from "@/components/icons";
import { company, legalLinks, socialLinks } from "@/config/footer";
import { strings } from "@/config/strings";

const icons = { facebook: FacebookIcon, line: LineIcon };

const linkClass = "inline-flex min-h-11 items-center text-sm text-body hover:underline lg:min-h-6";
const headingClass = "font-footer text-md font-semibold leading-[1.4] text-navy";

export function Footer() {
  return (
    <footer className="bg-white">
      <div className="container-page grid grid-cols-1 gap-[30px] pt-[65px] pb-6 md:pt-20 md:pb-[55px] lg:grid-cols-3">
        <section>
          <h2 className={headingClass}>{strings.footerContactHeading}</h2>
          <p className="mt-2.5 text-sm font-semibold text-body">{company.name}</p>
          <p className="text-sm text-body">{company.address}</p>
          <p>
            <a href={`tel:${company.phone.replace(/-/g, "")}`} className={linkClass}>{company.phone}</a>
          </p>
          <p>
            <a href={`mailto:${company.email}`} className={linkClass}>{company.email}</a>
          </p>
        </section>
        <section>
          <h2 className={headingClass}>{strings.footerServiceHeading}</h2>
          <ul className="mt-2.5">
            {legalLinks.map((l) => (
              <li key={l.href}>
                {/* plain <a>: next/link adds the trailing slash AC-013 forbids on /privacy/information */}
                <a href={l.href} className={linkClass}>
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2 className={headingClass}>{strings.footerFollowHeading}</h2>
          <ul className="mt-2.5 flex gap-3">
            {socialLinks.map((s) => {
              const Icon = icons[s.icon];
              return (
                <li key={s.href}>
                  <a
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={s.label}
                    className="flex h-11 w-11 items-center justify-center text-navy lg:h-8 lg:w-8"
                  >
                    <Icon className="h-6 w-6" />
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
      <div className="container-page">
        <p className="border-t border-border pt-[15px] pb-[30px] md:pt-[17px] md:pb-8 text-sm text-body">{company.copyright}</p>
      </div>
    </footer>
  );
}
