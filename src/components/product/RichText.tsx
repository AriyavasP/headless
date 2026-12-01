import { strings } from "@/config/strings";

const HAS_TABLE = /<table[\s>]/i;

// Table cells keep normal wrapping so a wide table scrolls in the container instead of breaking every letter.
const BASE =
  "max-w-full [overflow-wrap:anywhere] [&_table]:[overflow-wrap:normal] [&_img]:max-w-full [&_img]:h-auto " +
  "[&>*+*]:mt-3 [&_ul]:list-disc [&_ol]:list-decimal [&_ul]:pl-6 [&_ol]:pl-6 " +
  "[&_h1]:text-lg [&_h2]:text-lg [&_h3]:text-lg [&_h4]:text-lg [&_h5]:text-lg [&_h6]:text-lg " +
  "[&_h1]:font-bold [&_h2]:font-bold [&_h3]:font-bold [&_h4]:font-bold [&_h5]:font-bold [&_h6]:font-bold " +
  "[&_a]:text-navy [&_a]:underline";

// Trusted owner HTML (project.md "Decisions made"): the classes only shape layout, nothing is sanitised.
// Plain function component, so client components such as CollapsibleHtml can import it too.
export function RichText({ html, className }: { html: string; className?: string }) {
  const hasTable = HAS_TABLE.test(html);
  const extra = className ? ` ${className}` : "";

  return (
    <div
      className={`${BASE}${hasTable ? " overflow-x-auto" : ""}${extra}`}
      tabIndex={hasTable ? 0 : undefined}
      role={hasTable ? "group" : undefined}
      aria-label={hasTable ? strings.tableLabel : undefined}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
