import { Bar, SkeletonShell } from "../skeleton";

export default function Loading() {
  return (
    <SkeletonShell>
      <Bar className="h-7 w-48" />
      <ul className="mt-5 grid grid-cols-1 gap-4 xl:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <li key={i} className="flex min-h-[96px] overflow-hidden rounded-[8px] border border-border">
            <div aria-hidden="true" className="w-[92px] shrink-0 bg-border animate-pulse motion-reduce:animate-none sm:w-[124px]" />
            <div className="flex min-w-0 flex-1 flex-col justify-center gap-2.5 px-3 py-3 pr-5 sm:px-[22px] sm:py-[16px] sm:pr-[26px]">
              <Bar className="h-5 w-3/4" />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Bar className="h-4 w-24" />
                <div aria-hidden="true" className="h-[30px] w-20 rounded-pill bg-border animate-pulse motion-reduce:animate-none" />
              </div>
            </div>
          </li>
        ))}
      </ul>
    </SkeletonShell>
  );
}
