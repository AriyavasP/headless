import { strings } from "@/config/strings";

const HAS_TABLE = /<table[\s>]/i;

// CDN hotlink protection rejects the localhost Referer, so omit it only in development.
function addDevelopmentImageReferrer(html: string): string {
  return html.replace(/<img\b[^>]*>/gi, (tag) => {
    const cdnSrc =
      /\ssrc\s*=\s*(?:"https:\/\/cdn\.1577shop\.co\.th\/[^"]*"|'https:\/\/cdn\.1577shop\.co\.th\/[^']*')/i;
    if (!cdnSrc.test(tag) || /\sreferrerpolicy(?=[\s=/>])/i.test(tag)) return tag;
    return tag.replace(/\s*\/?>$/, (end) => ` referrerpolicy="no-referrer"${end}`);
  });
}

// Table cells keep normal wrapping so a wide table scrolls in the container instead of breaking every letter.
const BASE =
  "max-w-full [overflow-wrap:anywhere] [&_table]:[overflow-wrap:normal] [&_img]:max-w-full [&_img]:h-auto " +
  "[&>*+*]:mt-3 [&_ul]:list-disc [&_ol]:list-decimal [&_ul]:pl-6 [&_ol]:pl-6 " +
  "[&_:is(h1,h2,h3,h4,h5,h6)]:leading-[1.4] [&_h1]:text-base [&_h2]:text-base [&_h3]:text-base [&_h4]:text-base [&_h5]:text-base [&_h6]:text-base " +
  "[&_h1]:font-semibold [&_h2]:font-semibold [&_h3]:font-semibold [&_h4]:font-semibold [&_h5]:font-semibold [&_h6]:font-semibold " +
  "[&_h1]:mt-[15px] [&_h2]:mt-[15px] [&_h3]:mt-[15px] [&_h4]:mt-[15px] [&_h5]:mt-[15px] [&_h6]:mt-[15px] " +
  "[&_a]:text-navy [&_a]:underline";

// Trusted owner HTML (project.md "Decisions made"): the classes only shape layout, nothing is sanitised.
// Plain function component, so client components such as CollapsibleHtml can import it too.
export function RichText({ html, className }: { html: string; className?: string }) {
  const hasTable = HAS_TABLE.test(html);
  const extra = className ? ` ${className}` : "";
  const content = process.env.NODE_ENV === "development" ? addDevelopmentImageReferrer(html) : html;

  return (
    <div
      className={`${BASE}${hasTable ? " overflow-x-auto" : ""}${extra}`}
      tabIndex={hasTable ? 0 : undefined}
      role={hasTable ? "group" : undefined}
      aria-label={hasTable ? strings.tableLabel : undefined}
      dangerouslySetInnerHTML={{ __html: content }}
    />
  );
}
