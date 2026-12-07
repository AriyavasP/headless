import { company, phoneHref, socialLinks } from "@/config/footer";
import { strings } from "@/config/strings";

const linkClass = "inline-flex min-h-11 items-center text-base text-link underline lg:min-h-6";

export function ContactSection() {
  return (
    <section aria-labelledby="contact-heading">
      <h2 id="contact-heading" className="text-center text-title font-semibold text-navy">
        {strings.contactHeading}
      </h2>
      <div className="mt-[15px] grid grid-cols-1 gap-[15px] md:grid-cols-2 md:gap-[30px]">
        <div>
          <p className="text-base font-semibold text-navy">{company.name}</p>
          <p className="text-base text-body">{company.address}</p>
        </div>
        <ul>
          <li>
            <a href={phoneHref} className={linkClass}>{company.phoneLabel}</a>
          </li>
          <li>
            <a href={`mailto:${company.email}`} className={linkClass}>{company.email}</a>
          </li>
          {socialLinks.map((social) => (
            <li key={social.href}>
              <a href={social.href} className={linkClass}>{social.label}</a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
