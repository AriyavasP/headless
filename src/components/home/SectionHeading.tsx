type Props = {
  id: string;
  title: string;
  subtitle?: string;
  align?: "center" | "left";
  light?: boolean;
};

/** The live section heading: Prompt 600, 34 px (30 px at 360) on a 1.21 line, with an optional 15 px line 11 px below. */
export function SectionHeading({ id, title, subtitle, align = "center", light = false }: Props) {
  const text = align === "center" ? "text-center" : "text-left";
  return (
    <>
      <h2 id={id} className={`font-footer text-[30px] leading-[1.21] font-semibold lg:text-[34px] ${light ? "text-white" : "text-navy"} ${text}`}>
        {title}
      </h2>
      {subtitle && <p className={`mt-[11px] text-base text-navy ${text}`}>{subtitle}</p>}
    </>
  );
}
