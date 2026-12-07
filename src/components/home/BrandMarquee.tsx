/** The live strip of brand names under the best sellers: full width, a 1 px rule above and below, names sliding left. */
export function BrandMarquee({ names }: { names: readonly string[] }) {
  const list = (hidden: boolean) => (
    <ul
      aria-hidden={hidden || undefined}
      className="marquee-track flex shrink-0 gap-[65px] pr-[65px] text-[26px] leading-[26px] font-medium text-ink"
    >
      {names.map((name) => (
        <li key={name} className="whitespace-nowrap">
          {name}
        </li>
      ))}
    </ul>
  );

  return (
    <section
      aria-label="แบรนด์ของเรา"
      className="marquee ml-[calc(50%-50vw)] w-screen overflow-hidden border-y border-border py-[27px]"
    >
      <div className="flex w-max">
        {list(false)}
        {list(true)}
      </div>
    </section>
  );
}
