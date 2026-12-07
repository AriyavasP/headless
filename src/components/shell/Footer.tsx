import { FacebookIcon, LineIcon } from "@/components/icons";
import { company, legalLinks, phoneHref, socialLinks } from "@/config/footer";
import { strings } from "@/config/strings";

const icons = { facebook: FacebookIcon, line: LineIcon };

const linkClass = "inline-flex min-h-11 items-center text-sm text-body hover:underline lg:min-h-6";
const headingClass = "font-footer text-md font-semibold leading-[1.4] text-navy";

export function Footer() {
  return (
    <footer>
      {/* As live: same container as the home page, columns 2.35 : 1 : 1 : 2.4 with a 50 px gap, 64 px (80 px) above the headings. */}
      <div className="container-home grid grid-cols-1 gap-[30px] pb-10 pt-16 lg:grid-cols-[2.35fr_1fr_1fr_2.4fr] lg:gap-x-[50px] lg:pt-20">
        <section>
          <h2 className={headingClass}>{strings.footerContactHeading}</h2>
          <p className="mt-2.5 text-sm font-semibold text-body">{company.name}</p>
          <p className="text-sm text-body">{company.address}</p>
          <p>
            <a href={phoneHref} className={linkClass}>{company.phone}</a>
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
        <section className="lg:col-span-2">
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
      <div className="container-home">
        <p className="border-t border-border py-5 text-sm text-body">{company.copyright}</p>
      </div>
    </footer>
  );
}
