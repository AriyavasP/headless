// Product carousel geometry, shared by ProductCarousel (client) and SectionSkeleton (server) so the skeleton holds the loaded size.

/** Cards per view from each minimum window width; 768 and 1024 are Tailwind's `md` and `lg`. */
export const SLIDES_PER_VIEW = [
  { minWidth: 0, slides: 2 },
  { minWidth: 768, slides: 3 },
  { minWidth: 1024, slides: 4 },
] as const;

/** The same steps as CSS: sets `--slide-width` on the strip for each slide to read (Tailwind classes must be literal). */
export const SLIDE_WIDTH_VARS = "[--slide-width:50%] md:[--slide-width:calc(100%/3)] lg:[--slide-width:25%]";

/** Space under the slides for the controls row: a 15 px gap, then the 50 px "ดูทั้งหมด" pill, the tallest item in it. */
export const CONTROLS_ROW_CLASS = "mt-[15px] h-[50px]";
