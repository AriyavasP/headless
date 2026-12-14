import { FacebookIcon, InstagramIcon, LineIcon, TiktokIcon } from "@/components/icons";
import { certifications, company, infiniteLinks, paymentsImage, phoneHref, serviceLinks, socialLinks } from "@/config/footer";
import { strings } from "@/config/strings";
import { FooterColumn } from "./FooterColumn";
import { Newsletter } from "./Newsletter";

const icons = { facebook: FacebookIcon, line: LineIcon, instagram: InstagramIcon, tiktok: TiktokIcon };

const linkClass = "inline-flex min-h-11 items-center text-sm text-body hover:underline lg:min-h-0 lg:leading-[1.2]";
const headingClass = "font-footer text-md font-semibold leading-[1.21] text-navy";
const contactLinkClass = "relative block w-fit text-[15px] leading-[15px] text-ink hover:underline after:absolute after:-inset-y-[15px] after:inset-x-0 after:content-[''] lg:after:hidden";

export function Footer() {
  return (
    <footer className="bg-white">
      {/* As live: same container as the home page, columns 2.35 : 1 : 1 : 2.4 with a 50 px gap, 64 px (80 px) above the headings. */}
      <div className="container-home grid grid-cols-1 gap-x-[50px] pt-[65px] lg:grid-cols-[2.35fr_1fr_1fr_2.4fr] lg:pt-20">
        <section className="pb-[13px] lg:pb-0">
          <h2 className={headingClass}>{strings.footerContactHeading}</h2>
          <p className="mt-[18px] text-sm leading-6 text-body lg:mt-[25px]">
            {company.name}
            <br />
            {company.address}{" "}
            <a data-inline href={company.mapHref} target="_blank" rel="noopener noreferrer" className="font-semibold text-link hover:underline">
              {company.mapLabel}
            </a>
          </p>
          <div className="mt-[26px]">
            <a href={phoneHref} className={`${contactLinkClass} mb-[11px]`}>{company.phoneLabel}</a>
            <a href={`mailto:${company.email}`} className={contactLinkClass}>{company.email}</a>
          </div>
          <ul className="mt-[29px] flex gap-2.5">
            {socialLinks.map((s) => {
              const Icon = icons[s.icon];
              return (
                <li key={s.href}>
                  <a
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={s.label}
                    className="relative flex size-10 items-center justify-center rounded-pill border border-navy text-navy after:absolute after:-inset-0.5 after:content-[''] lg:after:hidden"
                  >
                    <Icon className="size-3" />
                  </a>
                </li>
              );
            })}
          </ul>
          <h2 className={`${headingClass} mt-8`}>{strings.footerCertifiedHeading}</h2>
          <ul className="mt-5 flex items-center gap-[20px]">
            {certifications.map((c) => (
              <li key={c.href}>
                <a href={c.href} target="_blank" rel="noopener noreferrer" aria-label={c.label} className="flex min-h-11 items-center lg:min-h-6">
                  {/* eslint-disable-next-line @next/next/no-img-element -- fixed small badge, as the home images */}
                  <img src={c.image} alt="" width={c.width} height={c.height} loading="lazy" />
                </a>
              </li>
            ))}
          </ul>
        </section>
        <FooterColumn title={strings.footerServiceHeading}>
          <ul className="flex flex-col lg:pt-[5px] lg:gap-[18px]">
            {serviceLinks.map((l) => (
              <li key={l.label} className="text-sm leading-[1.2]">
                {/* plain <a>: next/link adds a trailing slash, the live paths have none */}
                <a href={l.href} className={linkClass}>
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </FooterColumn>
        <FooterColumn title={strings.footerInfiniteHeading}>
          <ul className="flex flex-col lg:pt-[5px] lg:gap-[18px]">
            {infiniteLinks.map((l) => (
              <li key={l.label} className="text-sm leading-[1.2]">
                <a href={l.href} className={linkClass}>
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </FooterColumn>
        <FooterColumn title={strings.footerFollowHeading}>
          <Newsletter />
        </FooterColumn>
      </div>
      <div className="container-home">
        <div className="flex flex-col items-center gap-5 border-t border-border pt-[29px] pb-[34px] lg:mt-[73px] lg:flex-row lg:justify-between lg:py-[32px]">
          <p className="text-base text-body">{company.copyright}</p>
          {/* eslint-disable-next-line @next/next/no-img-element -- fixed strip of payment logos */}
          <img src={paymentsImage.src} alt="" width={paymentsImage.width} height={paymentsImage.height} loading="lazy" className="h-auto w-full max-w-full lg:w-[305px]" />
        </div>
      </div>
    </footer>
  );
}
