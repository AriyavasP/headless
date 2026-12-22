const DOTS = 8;

// A ring of dots with a bright head and a fading tail that runs round the circle.
// `size` is the diameter of the whole ring in px. `tone` picks the colour for a light or a navy background.
// Purely decorative: the caller supplies the status text for screen readers.
export function DotSpinner({ tone = "dark", size = 32 }: { tone?: "dark" | "light"; size?: number }) {
  const colour = tone === "light" ? "bg-white" : "bg-navy";
  const dot = Math.max(2, Math.round(size / 7));
  return (
    <span
      aria-hidden="true"
      data-testid="dot-spinner"
      className="relative inline-block shrink-0"
      style={{ width: size, height: size }}
    >
      {Array.from({ length: DOTS }, (_, i) => (
        <span
          key={i}
          className={`dot-spinner-dot absolute rounded-full ${colour}`}
          style={{
            width: dot,
            height: dot,
            left: (size - dot) / 2,
            top: (size - dot) / 2,
            transform: `rotate(${(360 / DOTS) * i}deg) translateY(-${(size - dot) / 2}px)`,
            // negative delays start every dot part-way through the cycle, so the tail is already drawn
            animationDelay: `-${((DOTS - i) / DOTS) * 1}s`,
          }}
        />
      ))}
    </span>
  );
}
