// Product carousel geometry, shared by ProductCarousel (client) and SectionSkeleton (server) so the skeleton holds the loaded size.

/** Cards per view from each minimum window width; 768 and 1024 are Tailwind's `md` and `lg`. */
export const SLIDES_PER_VIEW = [
  { minWidth: 0, slides: 2, gap: 15 },
  { minWidth: 768, slides: 3, gap: 30 },
  { minWidth: 1024, slides: 4, gap: 30 },
] as const;

/**
 * The same steps as CSS (Tailwind classes must be literal): `--per` cards per view, `--gap` between them, and the
 * `--slide-width` each slide reads. As live, cards touch the edges of the carousel and only the gap separates them.
 */
export const SLIDE_WIDTH_VARS =
  "[--per:2] [--gap:15px] md:[--per:3] md:[--gap:30px] lg:[--per:4] [--slide-width:calc((100%-(var(--per)-1)*var(--gap))/var(--per))]";
